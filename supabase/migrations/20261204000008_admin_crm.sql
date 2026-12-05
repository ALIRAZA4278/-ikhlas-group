-- Admin CRM: staff account linking, lead actions, document/payment review, stage moves,
-- dashboard numbers, and the applicant re-upload path for flagged documents.
--
-- Staff writes go through these security-definer functions, which check the caller's role.
-- Direct table writes by officers are removed below so they can't touch columns
-- (stage, assigned officer) that their role shouldn't change.

-- ---------- Tighten direct staff writes ----------
drop policy if exists applicants_staff_update on public.applicants;
create policy applicants_staff_update on public.applicants for update to authenticated
  using (public.is_staff_any('{super_admin,manager}'))
  with check (public.is_staff_any('{super_admin,manager}'));

drop policy if exists documents_staff_update on public.documents;
create policy documents_staff_update on public.documents for update to authenticated
  using (public.is_staff_any('{super_admin,manager}'));

-- Accounts staff need the applicant's basic details on the payments queue (already readable),
-- and their documents are not needed. Officers see storage for their own leads (unchanged).

-- ---------- Helpers ----------
create or replace function public.staff_can_access(p_applicant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_staff_any('{super_admin,manager}')
    or exists (select 1 from public.applicants a
               where a.id = p_applicant and a.assigned_officer_id = public.current_staff_id()
                 and public.current_staff_id() is not null)
$$;

-- Links a verified sign-in to a staff_users row with the same email. Called after staff log in.
create or replace function public.link_staff_account()
returns public.staff_role language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_role public.staff_role;
begin
  if v_uid is null then return null; end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null then return null; end if;
  -- An applicant account can never become staff.
  if exists (select 1 from public.applicants where auth_user_id = v_uid) then return null; end if;

  update public.staff_users set auth_user_id = v_uid
   where lower(email) = v_email and auth_user_id is null and is_active;

  select role into v_role from public.staff_users where auth_user_id = v_uid and is_active;
  return v_role;
end $$;

-- ---------- Lead actions ----------
create or replace function public.staff_log_activity(
  p_applicant uuid,
  p_type public.activity_type,
  p_outcome text default null,
  p_note text default null,
  p_follow_up timestamptz default null,
  p_lead_status public.lead_status default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_old public.lead_status;
  v_contact boolean := p_type in ('call', 'whatsapp', 'email', 'walk_in');
  v_closing boolean := p_lead_status in ('converted', 'not_interested', 'not_reachable', 'not_eligible', 'joined_elsewhere');
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if p_type in ('system', 'status_change') then
    raise exception 'Choose call, WhatsApp, email, walk-in or note';
  end if;
  if coalesce(btrim(p_note), '') = '' and coalesce(btrim(p_outcome), '') = '' and p_lead_status is null and p_follow_up is null then
    raise exception 'Add a note, outcome, status or follow-up';
  end if;

  select lead_status into v_old from public.applicants where id = p_applicant for update;

  insert into public.lead_activities (applicant_id, staff_id, type, outcome, note, follow_up_at)
  values (p_applicant, v_staff, p_type, left(nullif(btrim(p_outcome), ''), 80), left(nullif(btrim(p_note), ''), 2000), p_follow_up);

  update public.applicants set
    last_contacted_at = case when v_contact then now() else last_contacted_at end,
    next_follow_up_at = case
      when p_follow_up is not null then p_follow_up
      when v_closing then null
      when v_contact and next_follow_up_at <= now() then null
      else next_follow_up_at end,
    lead_status = coalesce(p_lead_status,
      case when v_contact and lead_status = 'new' then 'attempted_contact'::public.lead_status else lead_status end)
  where id = p_applicant;

  if p_lead_status is not null and p_lead_status is distinct from v_old then
    insert into public.lead_activities (applicant_id, staff_id, type, note)
    values (p_applicant, v_staff, 'status_change', 'Lead status: ' || v_old || ' → ' || p_lead_status);
  end if;
end $$;

create or replace function public.staff_assign_leads(p_applicants uuid[], p_officer uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_name text;
  n int;
begin
  if not public.is_staff_any('{super_admin,manager}') then
    raise exception 'Only managers can assign leads' using errcode = '42501';
  end if;
  if p_officer is not null then
    select name into v_name from public.staff_users where id = p_officer and is_active and role in ('officer', 'manager');
    if v_name is null then raise exception 'Choose an active officer or manager'; end if;
  end if;

  insert into public.assignments (applicant_id, from_officer, to_officer, assigned_by)
    select id, assigned_officer_id, p_officer, v_staff from public.applicants
    where id = any(p_applicants) and assigned_officer_id is distinct from p_officer;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    select id, v_staff, 'system', coalesce('Assigned to ' || v_name, 'Unassigned') from public.applicants
    where id = any(p_applicants) and assigned_officer_id is distinct from p_officer;

  update public.applicants set assigned_officer_id = p_officer
    where id = any(p_applicants) and assigned_officer_id is distinct from p_officer;
  get diagnostics n = row_count;

  if p_officer is not null and n > 0 then
    update public.staff_users set last_assigned_at = now() where id = p_officer;
  end if;
  return n;
end $$;

-- ---------- Document review ----------
create or replace function public.staff_review_document(p_document uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_app uuid;
  v_type text;
begin
  select applicant_id, doc_type into v_app, v_type from public.documents where id = p_document;
  if v_app is null then raise exception 'Document not found'; end if;
  if v_staff is null or not public.staff_can_access(v_app) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if not p_approve and coalesce(btrim(p_note), '') = '' then
    raise exception 'Say what is wrong so the applicant knows what to fix';
  end if;

  update public.documents set
    status = case when p_approve then 'approved'::public.document_status else 'reupload_requested'::public.document_status end,
    reviewer_id = v_staff,
    review_note = case when p_approve then null else left(btrim(p_note), 500) end,
    reviewed_at = now()
  where id = p_document;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
  values (v_app, v_staff, 'system',
    case when p_approve then 'Document approved: ' || v_type
         else 'Re-upload requested: ' || v_type || ' (' || left(btrim(p_note), 200) || ')' end);
end $$;

-- Applicant replaces a document staff flagged, even after the form is locked.
create or replace function public.reupload_my_document(p_doc_type text, p_file_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_app uuid := public.current_applicant_id();
begin
  if v_app is null then raise exception 'Not signed in as an applicant' using errcode = '42501'; end if;
  if p_file_path !~ ('^(photos|documents)/' || v_app::text || '/[a-z_]+-[0-9]+\.(pdf|jpg|png)$')
     or split_part(split_part(p_file_path, '/', 3), '-', 1) <> p_doc_type then
    raise exception 'Invalid file path';
  end if;

  update public.documents set file_path = p_file_path, status = 'uploaded', review_note = null,
    reviewer_id = null, reviewed_at = null
  where applicant_id = v_app and doc_type = p_doc_type and status = 'reupload_requested';
  if not found then raise exception 'No re-upload was requested for this document'; end if;

  insert into public.lead_activities (applicant_id, type, note)
  values (v_app, 'system', 'Applicant re-uploaded: ' || p_doc_type);
end $$;

-- Storage: also allow uploading a flagged document type while the form is locked.
drop policy if exists storage_applicant_insert on storage.objects;
create policy storage_applicant_insert on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = public.current_applicant_id()::text
    and (
      (bucket_id in ('photos','documents') and public.application_is_open(public.current_applicant_id()))
      or (bucket_id = 'receipts' and not public.application_is_open(public.current_applicant_id()))
      or (bucket_id in ('photos','documents') and exists (
            select 1 from public.documents d
            where d.applicant_id = public.current_applicant_id()
              and d.status = 'reupload_requested'
              and d.doc_type = split_part(storage.filename(name), '-', 1)))
    )
  );

-- ---------- Payment review ----------
create or replace function public.staff_review_payment(p_payment uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_app uuid;
  v_status public.payment_status;
  v_txn text;
begin
  if not public.is_staff_any('{super_admin,manager,accounts}') then
    raise exception 'Only accounts or managers can review payments' using errcode = '42501';
  end if;
  select applicant_id, status, transaction_id into v_app, v_status, v_txn from public.payments where id = p_payment for update;
  if v_app is null then raise exception 'Payment not found'; end if;
  if v_status <> 'submitted' then raise exception 'This payment has already been reviewed'; end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then
    raise exception 'Give a reason so the applicant knows what to fix';
  end if;

  update public.payments set
    status = case when p_approve then 'verified'::public.payment_status else 'rejected'::public.payment_status end,
    verified_by = v_staff, verified_at = now(),
    reject_reason = case when p_approve then null else left(btrim(p_reason), 500) end
  where id = p_payment;

  if p_approve then
    update public.applicants set stage = 'fee_verified'
    where id = v_app and stage in ('form_submitted', 'fee_submitted');
  end if;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
  values (v_app, v_staff, 'system',
    case when p_approve then 'Payment verified (Txn ' || coalesce(v_txn, '—') || ')'
         else 'Payment rejected: ' || left(btrim(p_reason), 200) end);
end $$;

-- ---------- Staff-controlled stages ----------
create or replace function public.staff_set_stage(p_applicant uuid, p_stage public.stage)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cur public.stage;
begin
  if not public.is_staff_any('{super_admin,manager}') then
    raise exception 'Only managers can change this stage' using errcode = '42501';
  end if;
  select stage into v_cur from public.applicants where id = p_applicant for update;
  if v_cur is null then raise exception 'Lead not found'; end if;
  if not ((v_cur = 'fee_verified' and p_stage in ('test_interview', 'admission_confirmed'))
       or (v_cur = 'test_interview' and p_stage = 'admission_confirmed')) then
    raise exception 'Can''t move from % to %', v_cur, p_stage;
  end if;

  update public.applicants set stage = p_stage,
    lead_status = case when p_stage = 'admission_confirmed' then 'converted'::public.lead_status else lead_status end,
    next_follow_up_at = case when p_stage = 'admission_confirmed' then null else next_follow_up_at end
  where id = p_applicant;
end $$;

-- ---------- Dashboard ----------
-- Officers get numbers for their own leads only; everyone else sees all leads.
create or replace function public.admin_dashboard(p_program public.program_code default null, p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_role public.staff_role := public.current_staff_role();
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_days int := least(greatest(coalesce(p_days, 30), 7), 180);
  result jsonb;
begin
  if v_staff is null then raise exception 'Staff only' using errcode = '42501'; end if;

  with base as (
    select a.*, (a.created_at at time zone 'Asia/Karachi')::date as day
    from public.applicants a
    where (p_program is null or a.program = p_program)
      and (v_role <> 'officer' or a.assigned_officer_id = v_staff)
  ),
  funnel as (
    select s.stage, s.ord,
      count(b.id) filter (where b.stage >= s.stage) as total,
      count(b.id) filter (where b.stage >= s.stage and b.program = 'DPT') as dpt,
      count(b.id) filter (where b.stage >= s.stage and b.program = 'BSN') as bsn
    from unnest(enum_range(null::public.stage)) with ordinality as s(stage, ord)
    left join base b on true
    group by s.stage, s.ord
  ),
  daily as (
    select d::date as day,
      (select count(*) from base where base.day = d::date) as leads,
      (select count(*) from base where base.day = d::date and base.stage >= 'form_submitted') as submitted
    from generate_series(v_today - (v_days - 1), v_today, interval '1 day') d
  )
  select jsonb_build_object(
    'role', v_role,
    'today', v_today,
    'funnel', (select jsonb_agg(jsonb_build_object('stage', stage, 'total', total, 'DPT', dpt, 'BSN', bsn) order by ord) from funnel),
    'daily', (select jsonb_agg(jsonb_build_object('day', day, 'leads', leads, 'submitted', submitted) order by day) from daily),
    'leads_today', (select count(*) from base where day = v_today),
    'leads_7d', (select count(*) from base where day > v_today - 7),
    'leads_prev_7d', (select count(*) from base where day <= v_today - 7 and day > v_today - 14),
    'lead_status', (select coalesce(jsonb_object_agg(lead_status, n), '{}') from (select lead_status, count(*) n from base group by 1) x),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', src, 'leads', n, 'submitted', sub) order by n desc), '[]') from (
        select coalesce(nullif(utm_source, ''), nullif(how_heard, ''), 'Direct / unknown') src, count(*) n,
               count(*) filter (where stage >= 'form_submitted') sub
        from base group by 1 order by 2 desc limit 8) x),
    'queues', jsonb_build_object(
      'unassigned', (select count(*) from base where assigned_officer_id is null),
      'uncontacted_24h', (select count(*) from base where lead_status = 'new' and created_at < now() - interval '24 hours'),
      'follow_ups_due', (select count(*) from base where next_follow_up_at < (v_today + 1)::timestamp at time zone 'Asia/Karachi'),
      'payments_pending', (select count(*) from public.payments p join base on base.id = p.applicant_id where p.status = 'submitted'),
      'documents_pending', (select count(*) from public.documents d join base on base.id = d.applicant_id
                             join public.applications ap on ap.applicant_id = d.applicant_id
                             where d.status = 'uploaded' and ap.locked)
    ),
    'officers', case when v_role = 'officer' then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'assigned', x.assigned, 'contacted', x.contacted,
        'submitted', x.submitted, 'converted', x.converted, 'overdue', x.overdue) order by x.assigned desc), '[]')
      from public.staff_users s
      join lateral (
        select count(*) assigned,
          count(*) filter (where lead_status <> 'new') contacted,
          count(*) filter (where stage >= 'form_submitted') submitted,
          count(*) filter (where stage = 'admission_confirmed') converted,
          count(*) filter (where next_follow_up_at < now()) overdue
        from base where base.assigned_officer_id = s.id
      ) x on true
      where s.is_active and s.role in ('officer', 'manager')) end
  ) into result;

  return result;
end $$;

-- ---------- Grants ----------
revoke execute on function public.staff_can_access(uuid) from public, anon;
revoke execute on function public.link_staff_account() from public, anon;
revoke execute on function public.staff_log_activity(uuid, public.activity_type, text, text, timestamptz, public.lead_status) from public, anon;
revoke execute on function public.staff_assign_leads(uuid[], uuid) from public, anon;
revoke execute on function public.staff_review_document(uuid, boolean, text) from public, anon;
revoke execute on function public.reupload_my_document(text, text) from public, anon;
revoke execute on function public.staff_review_payment(uuid, boolean, text) from public, anon;
revoke execute on function public.staff_set_stage(uuid, public.stage) from public, anon;
revoke execute on function public.admin_dashboard(public.program_code, int) from public, anon;

grant execute on function public.staff_can_access(uuid) to authenticated;
grant execute on function public.link_staff_account() to authenticated;
grant execute on function public.staff_log_activity(uuid, public.activity_type, text, text, timestamptz, public.lead_status) to authenticated;
grant execute on function public.staff_assign_leads(uuid[], uuid) to authenticated;
grant execute on function public.staff_review_document(uuid, boolean, text) to authenticated;
grant execute on function public.reupload_my_document(text, text) to authenticated;
grant execute on function public.staff_review_payment(uuid, boolean, text) to authenticated;
grant execute on function public.staff_set_stage(uuid, public.stage) to authenticated;
grant execute on function public.admin_dashboard(public.program_code, int) to authenticated;
