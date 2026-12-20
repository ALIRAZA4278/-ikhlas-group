-- Lead tools: edit details, self-pickup, soft delete with a Deleted leads folder, email logging.
--
-- Deleting only hides a lead. Nothing in the app can remove the row: there is no delete policy on
-- applicants, so only someone with database access can clear it (see SETUP.md).

alter table public.applicants
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references public.staff_users (id) on delete set null,
  add column if not exists delete_reason text;
create index if not exists applicants_deleted_idx on public.applicants (deleted_at) where deleted_at is not null;

-- The delete columns only change through the functions below, never by a direct write.
create or replace function public.guard_deleted_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
    new.delete_reason := old.delete_reason;
  end if;
  return new;
end $$;
drop trigger if exists applicants_guard_deleted on public.applicants;
create trigger applicants_guard_deleted before update on public.applicants
  for each row execute function public.guard_deleted_columns();

-- ---------- Who sees which leads ----------
-- Deleted leads disappear for all staff here, which also hides their form, documents, history and files
-- (those policies look the lead up in this table). Officers also see leads nobody has picked up yet,
-- but only the lead itself: the form and documents open once they pick it up.
drop policy if exists applicants_staff_read on public.applicants;
create policy applicants_staff_read on public.applicants for select to authenticated
  using (
    deleted_at is null and (
      public.is_staff_any('{super_admin,manager,viewer,accounts}')
      or assigned_officer_id = public.current_staff_id()
      or (assigned_officer_id is null and public.is_staff_any('{officer}'))
    )
  );

drop policy if exists payments_staff_read on public.payments;
create policy payments_staff_read on public.payments for select to authenticated
  using (exists (select 1 from public.applicants a where a.id = applicant_id
    and (public.is_staff_any('{super_admin,manager,accounts,viewer}') or a.assigned_officer_id = public.current_staff_id())));

create or replace function public.staff_can_access(p_applicant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applicants a
    where a.id = p_applicant and a.deleted_at is null
      and (public.is_staff_any('{super_admin,manager}')
           or (public.is_staff_any('{officer}') and a.assigned_officer_id = public.current_staff_id())))
$$;

-- ---------- Edit details ----------
-- Returns true when the portal login email was changed too. That only happens before the person has ever
-- signed in (a mistyped email at sign-up). After that the login stays theirs, so staff can't take over an account.
create or replace function public.staff_update_lead(
  p_applicant uuid, p_full_name text, p_email text, p_mobile text, p_cnic text, p_city text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  o public.applicants;
  v_name text := btrim(p_full_name);
  v_email text := lower(btrim(p_email));
  v_mobile text := btrim(p_mobile);
  v_cnic text := nullif(btrim(p_cnic), '');
  v_city text := nullif(btrim(p_city), '');
  v_changes text[] := '{}';
  v_login boolean := false;
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if coalesce(length(v_name), 0) not between 2 and 120 then raise exception 'Enter the full name'; end if;
  if v_email is null or length(v_email) > 200 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Enter a valid email'; end if;
  if v_mobile is null or v_mobile !~ '^03[0-9]{9}$' then raise exception 'Mobile must look like 03XXXXXXXXX'; end if;
  if v_cnic is not null and v_cnic !~ '^[0-9]{13}$' then raise exception 'CNIC must be 13 digits'; end if;

  select * into o from public.applicants where id = p_applicant for update;
  if v_cnic is null and o.cnic is not null then raise exception 'CNIC is required. Replace it, don''t remove it.'; end if;

  if exists (select 1 from public.applicants where id <> p_applicant and lower(email) = v_email) then
    raise exception 'Another lead already uses this email. It may be in Deleted leads.';
  end if;
  if exists (select 1 from public.applicants where id <> p_applicant and mobile = v_mobile) then
    raise exception 'Another lead already uses this mobile number. It may be in Deleted leads.';
  end if;

  if v_name is distinct from o.full_name then v_changes := v_changes || ('Name: ' || o.full_name || ' → ' || v_name); end if;
  if v_email is distinct from lower(o.email) then v_changes := v_changes || ('Email: ' || o.email || ' → ' || v_email); end if;
  if v_mobile is distinct from o.mobile then v_changes := v_changes || ('Mobile: ' || o.mobile || ' → ' || v_mobile); end if;
  if v_cnic is distinct from o.cnic then v_changes := v_changes || ('CNIC: ' || coalesce(o.cnic, 'none') || ' → ' || coalesce(v_cnic, 'none')); end if;
  if v_city is distinct from o.city then v_changes := v_changes || ('City: ' || coalesce(o.city, 'none') || ' → ' || coalesce(v_city, 'none')); end if;
  if cardinality(v_changes) = 0 then return false; end if;

  if v_email is distinct from lower(o.email) and o.auth_user_id is not null
     and exists (select 1 from auth.users where id = o.auth_user_id and last_sign_in_at is null) then
    if exists (select 1 from auth.users where id <> o.auth_user_id and lower(email) = v_email) then
      raise exception 'Another account already signs in with this email';
    end if;
    update auth.users set email = v_email, updated_at = now() where id = o.auth_user_id;
    update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(v_email)), updated_at = now()
      where user_id = o.auth_user_id and provider = 'email';
    -- Links already sent to the old address must stop working.
    delete from auth.one_time_tokens where user_id = o.auth_user_id;
    update auth.users set confirmation_token = '', recovery_token = '' where id = o.auth_user_id;
    v_login := true;
  end if;

  update public.applicants set full_name = v_name, email = v_email, mobile = v_mobile, cnic = v_cnic, city = left(v_city, 80)
    where id = p_applicant;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    values (p_applicant, v_staff, 'system', 'Details edited' || chr(10) || array_to_string(v_changes, chr(10)));
  insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
    values (v_staff, 'applicant', p_applicant, 'details',
      jsonb_build_object('full_name', o.full_name, 'email', o.email, 'mobile', o.mobile, 'cnic', o.cnic, 'city', o.city)::text,
      jsonb_build_object('full_name', v_name, 'email', v_email, 'mobile', v_mobile, 'cnic', v_cnic, 'city', v_city)::text);
  return v_login;
end $$;

-- ---------- Pick up an unassigned lead ----------
create or replace function public.staff_claim_lead(p_applicant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_name text;
begin
  if v_staff is null or not public.is_staff_any('{officer,manager}') then
    raise exception 'Only admission officers and managers can pick up leads' using errcode = '42501';
  end if;
  -- The condition makes this safe when two officers click at the same moment: one update wins.
  update public.applicants set assigned_officer_id = v_staff
    where id = p_applicant and assigned_officer_id is null and deleted_at is null;
  if not found then raise exception 'Someone else has already picked up this lead'; end if;

  select name into v_name from public.staff_users where id = v_staff;
  update public.staff_users set last_assigned_at = now() where id = v_staff;
  insert into public.assignments (applicant_id, from_officer, to_officer, assigned_by) values (p_applicant, null, v_staff, v_staff);
  insert into public.lead_activities (applicant_id, staff_id, type, note) values (p_applicant, v_staff, 'system', 'Picked up by ' || v_name);
end $$;

-- ---------- Delete, list deleted, restore ----------
create or replace function public.staff_delete_leads(p_applicants uuid[], p_reason text)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_reason text := left(nullif(btrim(p_reason), ''), 300);
  v_ids uuid[];
begin
  if not public.is_staff_any('{super_admin,manager}') then
    raise exception 'Only managers can delete leads' using errcode = '42501';
  end if;
  if v_reason is null then raise exception 'Give a reason for deleting'; end if;

  with d as (
    update public.applicants set deleted_at = now(), deleted_by = v_staff, delete_reason = v_reason
    where id = any(p_applicants) and deleted_at is null returning id
  ) select coalesce(array_agg(id), '{}') into v_ids from d;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    select x, v_staff, 'system', 'Lead deleted: ' || v_reason from unnest(v_ids) x;
  insert into public.audit_log (actor_id, entity, entity_id, action, to_value)
    select v_staff, 'applicant', x, 'deleted', v_reason from unnest(v_ids) x;
  return cardinality(v_ids);
end $$;

create or replace function public.staff_restore_lead(p_applicant uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_staff uuid := public.current_staff_id();
begin
  if not public.is_staff_any('{super_admin,manager}') then
    raise exception 'Only managers can restore leads' using errcode = '42501';
  end if;
  update public.applicants set deleted_at = null, deleted_by = null, delete_reason = null
    where id = p_applicant and deleted_at is not null;
  if not found then raise exception 'This lead is not in Deleted leads'; end if;
  insert into public.lead_activities (applicant_id, staff_id, type, note) values (p_applicant, v_staff, 'system', 'Lead restored from Deleted leads');
  insert into public.audit_log (actor_id, entity, entity_id, action) values (v_staff, 'applicant', p_applicant, 'restored');
end $$;

create or replace function public.staff_deleted_leads()
returns table (
  id uuid, applicant_no text, full_name text, email text, mobile text, cnic text, city text, program public.program_code,
  stage public.stage, lead_status public.lead_status, officer text, created_at timestamptz,
  deleted_at timestamptz, deleted_by text, delete_reason text
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_staff_any('{super_admin,manager}') then
    raise exception 'Only managers can see deleted leads' using errcode = '42501';
  end if;
  return query
    select a.id, a.applicant_no, a.full_name, a.email, a.mobile, a.cnic, a.city, a.program, a.stage, a.lead_status,
           o.name, a.created_at, a.deleted_at, d.name, a.delete_reason
    from public.applicants a
    left join public.staff_users o on o.id = a.assigned_officer_id
    left join public.staff_users d on d.id = a.deleted_by
    where a.deleted_at is not null
    order by a.deleted_at desc
    limit 1000;
end $$;

-- ---------- Emails sent from the lead pop-up ----------
create or replace function public.staff_log_email(p_applicant uuid, p_template text, p_subject text, p_body text, p_provider_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_staff uuid := public.current_staff_id();
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  insert into public.email_log (applicant_id, template, status, provider_id)
    values (p_applicant, left(p_template, 60), 'sent', left(p_provider_id, 100));
  insert into public.lead_activities (applicant_id, staff_id, type, outcome, note)
    values (p_applicant, v_staff, 'email', case when p_template = 'reminder' then 'Reminder sent' else 'Email sent' end,
            left(p_subject || chr(10) || chr(10) || p_body, 4000));
  update public.applicants set last_contacted_at = now(),
    lead_status = case when lead_status = 'new' then 'attempted_contact'::public.lead_status else lead_status end
    where id = p_applicant;
end $$;

-- ---------- Existing functions, updated for deleted leads and the Spam status ----------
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
  v_closing boolean := p_lead_status in ('converted', 'not_interested', 'not_reachable', 'not_eligible', 'joined_elsewhere', 'spam');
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
    where id = any(p_applicants) and deleted_at is null and assigned_officer_id is distinct from p_officer;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    select id, v_staff, 'system', coalesce('Assigned to ' || v_name, 'Unassigned') from public.applicants
    where id = any(p_applicants) and deleted_at is null and assigned_officer_id is distinct from p_officer;

  update public.applicants set assigned_officer_id = p_officer
    where id = any(p_applicants) and deleted_at is null and assigned_officer_id is distinct from p_officer;
  get diagnostics n = row_count;

  if p_officer is not null and n > 0 then
    update public.staff_users set last_assigned_at = now() where id = p_officer;
  end if;
  return n;
end $$;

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
    where a.deleted_at is null and (p_program is null or a.program = p_program)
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
        select coalesce(nullif(lower(btrim(utm_source)), ''), nullif(lower(btrim(how_heard)), ''), 'direct / unknown') src, count(*) n,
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
revoke execute on function public.staff_update_lead(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.staff_update_lead(uuid, text, text, text, text, text) to authenticated;
revoke execute on function public.staff_claim_lead(uuid) from public, anon;
grant execute on function public.staff_claim_lead(uuid) to authenticated;
revoke execute on function public.staff_delete_leads(uuid[], text) from public, anon;
grant execute on function public.staff_delete_leads(uuid[], text) to authenticated;
revoke execute on function public.staff_restore_lead(uuid) from public, anon;
grant execute on function public.staff_restore_lead(uuid) to authenticated;
revoke execute on function public.staff_deleted_leads() from public, anon;
grant execute on function public.staff_deleted_leads() to authenticated;
revoke execute on function public.staff_log_email(uuid, text, text, text, text) from public, anon;
grant execute on function public.staff_log_email(uuid, text, text, text, text) to authenticated;
