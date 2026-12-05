-- IKHLAS: all migrations combined, in order. Paste the whole file into Supabase SQL Editor and click Run (only once, on an empty project).

-- ===== 20261204000001_core_schema.sql =====
-- IKHLAS admissions: core schema
-- Applicant = lead. One row per sign-up carries both the system stage and the officer-managed lead status.

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type public.program_code as enum ('DPT', 'BSN');
create type public.stage as enum (
  'signed_up', 'portal_activated', 'form_in_progress', 'form_submitted',
  'fee_submitted', 'fee_verified', 'test_interview', 'admission_confirmed'
);
create type public.lead_status as enum (
  'new', 'attempted_contact', 'contacted', 'interested', 'follow_up_scheduled', 'converted',
  'not_interested', 'not_reachable', 'not_eligible', 'joined_elsewhere'
);
create type public.staff_role as enum ('super_admin', 'manager', 'officer', 'accounts', 'viewer');
create type public.document_status as enum ('uploaded', 'approved', 'reupload_requested');
create type public.payment_status as enum ('submitted', 'verified', 'rejected');
create type public.activity_type as enum ('call', 'whatsapp', 'email', 'walk_in', 'note', 'status_change', 'system');
create type public.academic_level as enum ('matric', 'inter', 'diploma', 'other');

-- ---------- Settings (single row) ----------
create table public.settings (
  id boolean primary key default true check (id),
  session_name text not null default '2026-27',
  applicant_prefix text not null default 'IGC-26-',
  programs jsonb not null default '[{"code":"DPT","name":"Doctor of Physical Therapy"},{"code":"BSN","name":"BS Nursing"}]',
  fees jsonb not null default '{"DPT":null,"BSN":null}',
  bank jsonb not null default '{"title":null,"bank":null,"account":null,"iban":null}',
  deadlines jsonb not null default '{}',
  test_dates jsonb not null default '{}',
  auto_assign boolean not null default true,
  reminders jsonb not null default '{"no_login_hours":24,"form_idle_days":3,"no_receipt_hours":48}',
  updated_at timestamptz not null default now()
);
insert into public.settings default values;

-- ---------- Staff ----------
create table public.staff_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  name text not null,
  email text not null unique,
  phone text,
  role public.staff_role not null default 'officer',
  programs public.program_code[] not null default '{DPT,BSN}',
  is_active boolean not null default true,
  in_round_robin boolean not null default true,
  last_assigned_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Applicants (= leads) ----------
create sequence public.applicant_no_seq;

create table public.applicants (
  id uuid primary key default gen_random_uuid(),
  applicant_no text unique,
  auth_user_id uuid unique references auth.users (id) on delete set null,
  full_name text not null,
  email text not null,
  mobile text not null,
  city text,
  cnic text check (cnic is null or cnic ~ '^\d{13}$'),
  program public.program_code not null,
  how_heard text,
  utm_source text, utm_medium text, utm_campaign text, utm_content text,
  fbclid text, gclid text, landing_page text, referrer text, device text,
  stage public.stage not null default 'signed_up',
  lead_status public.lead_status not null default 'new',
  assigned_officer_id uuid references public.staff_users (id) on delete set null,
  last_contacted_at timestamptz,
  next_follow_up_at timestamptz,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index applicants_email_key on public.applicants (lower(email));
create unique index applicants_mobile_key on public.applicants (mobile);
create index applicants_stage_idx on public.applicants (program, stage);
create index applicants_officer_idx on public.applicants (assigned_officer_id, lead_status);
create index applicants_created_idx on public.applicants (created_at desc);

-- ---------- Application form ----------
create table public.applications (
  applicant_id uuid primary key references public.applicants (id) on delete cascade,
  personal jsonb not null default '{}',
  contact jsonb not null default '{}',
  steps_completed int[] not null default '{}',
  percent_complete int not null default 0 check (percent_complete between 0 and 100),
  declaration_accepted boolean not null default false,
  submitted_at timestamptz,
  locked boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.academic_records (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  level public.academic_level not null,
  board text, board_city text, year int, roll_no text,
  marks_obtained numeric, total_marks numeric,
  percentage numeric generated always as (
    case when total_marks > 0 then round(marks_obtained * 100.0 / total_marks, 2) end
  ) stored,
  result_awaited boolean not null default false,
  unique (applicant_id, level)
);

create table public.employment_records (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  organization text, position text, duration text, responsibilities text,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  doc_type text not null,
  file_path text not null,
  status public.document_status not null default 'uploaded',
  reviewer_id uuid references public.staff_users (id),
  review_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (applicant_id, doc_type)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  fee_type text not null default 'test_fee',
  amount_due numeric, amount_paid numeric,
  transaction_id text, bank text, paid_on date,
  receipt_path text,
  status public.payment_status not null default 'submitted',
  verified_by uuid references public.staff_users (id),
  verified_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now()
);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  staff_id uuid references public.staff_users (id) on delete set null,
  type public.activity_type not null,
  outcome text,
  note text,
  follow_up_at timestamptz,
  created_at timestamptz not null default now()
);
create index lead_activities_applicant_idx on public.lead_activities (applicant_id, created_at desc);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.applicants (id) on delete cascade,
  from_officer uuid references public.staff_users (id) on delete set null,
  to_officer uuid references public.staff_users (id) on delete set null,
  assigned_by uuid references public.staff_users (id) on delete set null, -- null = system round-robin
  assigned_at timestamptz not null default now()
);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid references public.applicants (id) on delete cascade,
  template text not null,
  status text not null default 'queued',
  provider_id text,
  sent_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.staff_users (id) on delete set null,
  entity text not null,
  entity_id uuid,
  action text not null,
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);


-- ===== 20261204000002_functions_triggers.sql =====
-- Helpers, signup trigger, stage logging, round-robin assignment.

-- ---------- Role helpers (security definer so RLS policies can call them cheaply) ----------
create or replace function public.current_staff_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.staff_users where auth_user_id = auth.uid() and is_active
$$;

create or replace function public.current_staff_role()
returns public.staff_role language sql stable security definer set search_path = '' as $$
  select role from public.staff_users where auth_user_id = auth.uid() and is_active
$$;

create or replace function public.is_staff_any(roles public.staff_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = any(roles) from public.staff_users where auth_user_id = auth.uid() and is_active), false)
$$;

create or replace function public.current_applicant_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.applicants where auth_user_id = auth.uid()
$$;

create or replace function public.application_is_open(p_applicant uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not coalesce((select locked from public.applications where applicant_id = p_applicant), false)
$$;

-- ---------- updated_at ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger applicants_touch before update on public.applicants
  for each row execute function public.touch_updated_at();
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

-- ---------- Applicant number ----------
create or replace function public.set_applicant_no()
returns trigger language plpgsql set search_path = '' as $$
declare prefix text;
begin
  if new.applicant_no is null then
    select applicant_prefix into prefix from public.settings limit 1;
    new.applicant_no := coalesce(prefix, 'IGC-') || lpad(nextval('public.applicant_no_seq')::text, 4, '0');
  end if;
  return new;
end $$;

create trigger applicants_set_no before insert on public.applicants
  for each row execute function public.set_applicant_no();

-- ---------- Round-robin officer assignment ----------
create or replace function public.assign_officer(p_applicant uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_program public.program_code;
  v_officer uuid;
begin
  if not (select auto_assign from public.settings limit 1) then
    return null;
  end if;
  select program into v_program from public.applicants where id = p_applicant;

  select id into v_officer
  from public.staff_users
  where is_active and in_round_robin and role = 'officer' and v_program = any(programs)
  order by last_assigned_at nulls first, created_at
  limit 1
  for update skip locked;

  if v_officer is null then return null; end if;

  update public.applicants set assigned_officer_id = v_officer where id = p_applicant;
  update public.staff_users set last_assigned_at = now() where id = v_officer;
  insert into public.assignments (applicant_id, from_officer, to_officer, assigned_by)
    values (p_applicant, null, v_officer, null);
  return v_officer;
end $$;

-- ---------- Sign-up: auth user with kind=applicant metadata -> applicant + application rows ----------
create or replace function public.handle_new_applicant()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := new.raw_user_meta_data;
  v_id uuid;
begin
  if coalesce(m ->> 'kind', '') <> 'applicant' then
    return new;
  end if;

  insert into public.applicants (
    auth_user_id, full_name, email, mobile, city, cnic, program, how_heard,
    utm_source, utm_medium, utm_campaign, utm_content, fbclid, gclid,
    landing_page, referrer, device, consent_at
  ) values (
    new.id,
    left(m ->> 'full_name', 120),
    lower(new.email),
    m ->> 'mobile',
    left(m ->> 'city', 80),
    nullif(m ->> 'cnic', ''),
    (m ->> 'program')::public.program_code,
    left(m ->> 'how_heard', 60),
    left(m ->> 'utm_source', 200), left(m ->> 'utm_medium', 200),
    left(m ->> 'utm_campaign', 200), left(m ->> 'utm_content', 200),
    left(m ->> 'fbclid', 300), left(m ->> 'gclid', 300),
    left(m ->> 'landing_page', 500), left(m ->> 'referrer', 500), left(m ->> 'device', 20),
    now()
  ) returning id into v_id;

  insert into public.applications (applicant_id) values (v_id);
  insert into public.lead_activities (applicant_id, type, note) values (v_id, 'system', 'Signed up via Apply Now');
  perform public.assign_officer(v_id);
  return new;
end $$;

create trigger on_auth_user_created_applicant
  after insert on auth.users
  for each row execute function public.handle_new_applicant();

-- ---------- Log every stage / lead-status change ----------
create or replace function public.log_applicant_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.stage is distinct from old.stage then
    insert into public.lead_activities (applicant_id, staff_id, type, note)
      values (new.id, public.current_staff_id(), 'system', 'Stage: ' || old.stage || ' → ' || new.stage);
    insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
      values (public.current_staff_id(), 'applicant', new.id, 'stage', old.stage::text, new.stage::text);
  end if;
  if new.lead_status is distinct from old.lead_status then
    insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
      values (public.current_staff_id(), 'applicant', new.id, 'lead_status', old.lead_status::text, new.lead_status::text);
  end if;
  if new.assigned_officer_id is distinct from old.assigned_officer_id then
    insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
      values (public.current_staff_id(), 'applicant', new.id, 'assigned_officer', old.assigned_officer_id::text, new.assigned_officer_id::text);
  end if;
  return new;
end $$;

create trigger applicants_log_changes after update on public.applicants
  for each row execute function public.log_applicant_changes();

-- ---------- Guard: applicants can't change staff-controlled columns ----------
create or replace function public.guard_applicant_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- current_user is 'authenticated' only for direct client writes; security-definer RPCs run as the owner.
  if current_user = 'authenticated' and public.current_staff_id() is null then
    new.stage := old.stage;
    new.lead_status := old.lead_status;
    new.assigned_officer_id := old.assigned_officer_id;
    new.applicant_no := old.applicant_no;
    new.email := old.email;
    new.auth_user_id := old.auth_user_id;
    new.last_contacted_at := old.last_contacted_at;
    new.next_follow_up_at := old.next_follow_up_at;
    new.utm_source := old.utm_source; new.utm_medium := old.utm_medium;
    new.utm_campaign := old.utm_campaign; new.utm_content := old.utm_content;
    new.fbclid := old.fbclid; new.gclid := old.gclid;
  end if;
  return new;
end $$;

create trigger applicants_guard before update on public.applicants
  for each row execute function public.guard_applicant_columns();

-- ---------- Applicant-callable RPCs ----------
-- Called after the applicant sets their password.
create or replace function public.mark_portal_activated()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.applicants set stage = 'portal_activated'
  where auth_user_id = auth.uid() and stage = 'signed_up';
end $$;

-- Duplicate check for the Apply form. Returns only a boolean.
create or replace function public.applicant_exists(p_email text, p_mobile text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.applicants where lower(email) = lower(p_email) or mobile = p_mobile
  )
$$;

revoke execute on function public.assign_officer(uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_applicant() from public, anon, authenticated;
grant execute on function public.applicant_exists(text, text) to anon, authenticated;
grant execute on function public.mark_portal_activated() to authenticated;


-- ===== 20261204000003_rls_storage.sql =====
-- Row-level security and private storage buckets.

alter table public.settings enable row level security;
alter table public.staff_users enable row level security;
alter table public.applicants enable row level security;
alter table public.applications enable row level security;
alter table public.academic_records enable row level security;
alter table public.employment_records enable row level security;
alter table public.documents enable row level security;
alter table public.payments enable row level security;
alter table public.lead_activities enable row level security;
alter table public.assignments enable row level security;
alter table public.email_log enable row level security;
alter table public.audit_log enable row level security;

-- Settings: anyone signed in can read (fees, bank details, dates); only super_admin writes.
create policy settings_read on public.settings for select to authenticated using (true);
create policy settings_write on public.settings for update to authenticated
  using (public.is_staff_any('{super_admin}')) with check (public.is_staff_any('{super_admin}'));

-- Staff directory: staff read; super_admin manages.
create policy staff_read on public.staff_users for select to authenticated
  using (public.current_staff_id() is not null);
create policy staff_manage on public.staff_users for all to authenticated
  using (public.is_staff_any('{super_admin}')) with check (public.is_staff_any('{super_admin}'));

-- Applicants
create policy applicants_self_read on public.applicants for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy applicants_self_update on public.applicants for update to authenticated
  using (auth_user_id = (select auth.uid()) and public.application_is_open(id))
  with check (auth_user_id = (select auth.uid()));
create policy applicants_staff_read on public.applicants for select to authenticated
  using (
    public.is_staff_any('{super_admin,manager,viewer,accounts}')
    or assigned_officer_id = public.current_staff_id()
  );
create policy applicants_staff_update on public.applicants for update to authenticated
  using (public.is_staff_any('{super_admin,manager}') or assigned_officer_id = public.current_staff_id())
  with check (public.is_staff_any('{super_admin,manager}') or assigned_officer_id = public.current_staff_id());

-- Shared shape for the applicant-owned child tables
do $$
declare t text;
begin
  foreach t in array array['applications','academic_records','employment_records','documents'] loop
    execute format($f$
      create policy %1$s_self_read on public.%1$s for select to authenticated
        using (applicant_id = public.current_applicant_id());
      create policy %1$s_self_write on public.%1$s for insert to authenticated
        with check (applicant_id = public.current_applicant_id() and public.application_is_open(applicant_id));
      create policy %1$s_self_update on public.%1$s for update to authenticated
        using (applicant_id = public.current_applicant_id() and public.application_is_open(applicant_id))
        with check (applicant_id = public.current_applicant_id());
      create policy %1$s_staff_read on public.%1$s for select to authenticated
        using (exists (select 1 from public.applicants a where a.id = applicant_id
          and (public.is_staff_any('{super_admin,manager,viewer}') or a.assigned_officer_id = public.current_staff_id())));
    $f$, t);
  end loop;
end $$;

create policy academic_self_delete on public.academic_records for delete to authenticated
  using (applicant_id = public.current_applicant_id() and public.application_is_open(applicant_id));
create policy employment_self_delete on public.employment_records for delete to authenticated
  using (applicant_id = public.current_applicant_id() and public.application_is_open(applicant_id));
create policy documents_self_delete on public.documents for delete to authenticated
  using (applicant_id = public.current_applicant_id() and public.application_is_open(applicant_id) and status <> 'approved');

-- Staff review documents (approve / request re-upload)
create policy documents_staff_update on public.documents for update to authenticated
  using (exists (select 1 from public.applicants a where a.id = applicant_id
    and (public.is_staff_any('{super_admin,manager}') or a.assigned_officer_id = public.current_staff_id())));

-- Payments: applicant submits after form lock; accounts/manager verify.
create policy payments_self_read on public.payments for select to authenticated
  using (applicant_id = public.current_applicant_id());
create policy payments_self_insert on public.payments for insert to authenticated
  with check (applicant_id = public.current_applicant_id() and status = 'submitted');
create policy payments_staff_read on public.payments for select to authenticated
  using (public.is_staff_any('{super_admin,manager,accounts,viewer}')
    or exists (select 1 from public.applicants a where a.id = applicant_id and a.assigned_officer_id = public.current_staff_id()));
create policy payments_staff_update on public.payments for update to authenticated
  using (public.is_staff_any('{super_admin,manager,accounts}'));

-- Lead activities: staff only (applicants never see officer notes).
create policy activities_staff_read on public.lead_activities for select to authenticated
  using (exists (select 1 from public.applicants a where a.id = applicant_id
    and (public.is_staff_any('{super_admin,manager,viewer}') or a.assigned_officer_id = public.current_staff_id())));
create policy activities_staff_insert on public.lead_activities for insert to authenticated
  with check (staff_id = public.current_staff_id() and exists (select 1 from public.applicants a where a.id = applicant_id
    and (public.is_staff_any('{super_admin,manager}') or a.assigned_officer_id = public.current_staff_id())));

-- Assignments / email / audit: managers read; writes happen through security-definer functions or service role.
create policy assignments_read on public.assignments for select to authenticated
  using (public.is_staff_any('{super_admin,manager,viewer}'));
create policy assignments_insert on public.assignments for insert to authenticated
  with check (public.is_staff_any('{super_admin,manager}') and assigned_by = public.current_staff_id());
create policy email_log_read on public.email_log for select to authenticated
  using (public.is_staff_any('{super_admin,manager}'));
create policy audit_read on public.audit_log for select to authenticated
  using (public.is_staff_any('{super_admin,manager}'));

-- ---------- Storage: private buckets, files under {applicant_id}/... ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('photos', 'photos', false, 5242880, array['image/jpeg','image/png']),
  ('documents', 'documents', false, 5242880, array['application/pdf','image/jpeg','image/png']),
  ('receipts', 'receipts', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy storage_applicant_rw on storage.objects for all to authenticated
  using (
    bucket_id in ('photos','documents','receipts')
    and (storage.foldername(name))[1] = public.current_applicant_id()::text
  )
  with check (
    bucket_id in ('photos','documents','receipts')
    and (storage.foldername(name))[1] = public.current_applicant_id()::text
  );

create policy storage_staff_read on storage.objects for select to authenticated
  using (
    bucket_id in ('photos','documents','receipts')
    and exists (
      select 1 from public.applicants a
      where a.id::text = (storage.foldername(name))[1]
        and (public.is_staff_any('{super_admin,manager,viewer}')
             or (bucket_id = 'receipts' and public.is_staff_any('{accounts}'))
             or a.assigned_officer_id = public.current_staff_id())
    )
  );


-- ===== 20261204000004_function_grants.sql =====
-- Postgres grants EXECUTE to PUBLIC by default. Lock functions down to who actually needs them.

-- Trigger functions: never callable over the API.
revoke execute on function public.log_applicant_changes() from public, anon, authenticated;
revoke execute on function public.handle_new_applicant() from public, anon, authenticated;
revoke execute on function public.guard_applicant_columns() from public, anon, authenticated;
revoke execute on function public.set_applicant_no() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.assign_officer(uuid) from public, anon, authenticated;

-- RLS helpers: signed-in users only (policies run as the caller).
revoke execute on function public.current_staff_id() from public, anon;
revoke execute on function public.current_staff_role() from public, anon;
revoke execute on function public.is_staff_any(public.staff_role[]) from public, anon;
revoke execute on function public.current_applicant_id() from public, anon;
revoke execute on function public.application_is_open(uuid) from public, anon;
grant execute on function public.current_staff_id() to authenticated;
grant execute on function public.current_staff_role() to authenticated;
grant execute on function public.is_staff_any(public.staff_role[]) to authenticated;
grant execute on function public.current_applicant_id() to authenticated;
grant execute on function public.application_is_open(uuid) to authenticated;

revoke execute on function public.mark_portal_activated() from public, anon;
grant execute on function public.mark_portal_activated() to authenticated;

-- Intentionally public: the Apply form's duplicate check (returns a boolean only).
revoke execute on function public.applicant_exists(text, text) from public;
grant execute on function public.applicant_exists(text, text) to anon, authenticated;


-- ===== 20261204000005_form_progress.sql =====
-- Admission form: progress tracking, submission and fee receipt flow.
-- Required-field rules live here (single source of truth) and are read by the portal UI.

create or replace function public.application_progress(p_applicant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  a public.applicants;
  app public.applications;
  p jsonb; c jsonb;
  m public.academic_records; i public.academic_records;
  s1 text[] := '{}'; s2 text[] := '{}'; s3 text[] := '{}'; s4 text[] := '{}'; s5 text[] := '{}'; s6 text[] := '{}';
  req_docs text[] := array['photo','matric_certificate','matric_marksheet','cnic_copy','guardian_cnic','domicile','character_certificate'];
  have_docs text[];
  d text;
  steps int[] := '{}';
  inter_awaited boolean;
begin
  select * into a from public.applicants where id = p_applicant;
  select * into app from public.applications where applicant_id = p_applicant;
  p := coalesce(app.personal, '{}'); c := coalesce(app.contact, '{}');

  -- Step 1: program & personal
  if coalesce(a.full_name, '') = '' then s1 := array_append(s1, 'Full name'); end if;
  if coalesce(p ->> 'father_name', '') = '' then s1 := array_append(s1, 'Father''s / guardian''s name'); end if;
  if coalesce(a.cnic, '') !~ '^\d{13}$' then s1 := array_append(s1, 'CNIC / B-Form'); end if;
  if coalesce(p ->> 'dob', '') = '' then s1 := array_append(s1, 'Date of birth'); end if;
  if coalesce(p ->> 'gender', '') = '' then s1 := array_append(s1, 'Gender'); end if;
  if coalesce(p ->> 'marital_status', '') = '' then s1 := array_append(s1, 'Marital status'); end if;

  -- Step 2: contact
  if coalesce(c ->> 'permanent_address', '') = '' then s2 := array_append(s2, 'Permanent address'); end if;
  if coalesce(a.mobile, '') !~ '^03\d{9}$' then s2 := array_append(s2, 'Mobile number'); end if;

  -- Step 3: academics
  select * into m from public.academic_records where applicant_id = p_applicant and level = 'matric';
  select * into i from public.academic_records where applicant_id = p_applicant and level = 'inter';
  if m.id is null or coalesce(m.board, '') = '' or m.year is null or coalesce(m.roll_no, '') = ''
     or m.marks_obtained is null or coalesce(m.total_marks, 0) <= 0 then
    s3 := array_append(s3, 'Matric details');
  end if;
  inter_awaited := coalesce(i.result_awaited, false);
  if i.id is null or coalesce(i.board, '') = '' or coalesce(i.board_city, '') = ''
     or (not inter_awaited and (i.year is null or coalesce(i.roll_no, '') = '' or i.marks_obtained is null or coalesce(i.total_marks, 0) <= 0)) then
    s3 := array_append(s3, 'Intermediate details');
  end if;

  -- Step 4: experience (optional; complete once reviewed)
  if coalesce(p ->> '_experience_reviewed', '') <> 'true' then s4 := array_append(s4, 'Review experience section'); end if;

  -- Step 5: documents
  if not inter_awaited then
    req_docs := req_docs || array['inter_certificate','inter_marksheet','hssc_verified'];
  end if;
  -- Migration certificate: BSN if HSSC board is outside Karachi; DPT for all boards except Interior Sindh.
  if (a.program = 'BSN' and coalesce(i.board_city, 'karachi') <> 'karachi')
     or (a.program = 'DPT' and coalesce(i.board_city, 'interior_sindh') <> 'interior_sindh') then
    req_docs := array_append(req_docs, 'migration_certificate');
  end if;
  select coalesce(array_agg(doc_type), '{}') into have_docs
    from public.documents where applicant_id = p_applicant and status <> 'reupload_requested';
  foreach d in array req_docs loop
    if not d = any(have_docs) then s5 := s5 || d; end if;
  end loop;

  -- Step 6: declaration / submission
  if app.submitted_at is null then s6 := array_append(s6, 'Declaration & submit'); end if;

  if cardinality(s1) = 0 then steps := array_append(steps, 1); end if;
  if cardinality(s2) = 0 then steps := array_append(steps, 2); end if;
  if cardinality(s3) = 0 then steps := array_append(steps, 3); end if;
  if cardinality(s4) = 0 then steps := array_append(steps, 4); end if;
  if cardinality(s5) = 0 then steps := array_append(steps, 5); end if;
  if cardinality(s6) = 0 then steps := array_append(steps, 6); end if;

  return jsonb_build_object(
    'steps', to_jsonb(steps),
    'percent', round(cardinality(steps) * 100.0 / 6),
    'required_docs', to_jsonb(req_docs),
    'missing', jsonb_build_object('1', to_jsonb(s1), '2', to_jsonb(s2), '3', to_jsonb(s3),
                                  '4', to_jsonb(s4), '5', to_jsonb(s5), '6', to_jsonb(s6))
  );
end $$;

-- Called by the portal after every save. Stores progress and moves the stage to form_in_progress.
create or replace function public.refresh_my_progress()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.current_applicant_id(); r jsonb;
begin
  if v_id is null then raise exception 'not an applicant'; end if;
  r := public.application_progress(v_id);
  update public.applications
     set steps_completed = array(select jsonb_array_elements_text(r -> 'steps')::int),
         percent_complete = (r ->> 'percent')::int
   where applicant_id = v_id;
  update public.applicants set stage = 'form_in_progress'
   where id = v_id and stage in ('signed_up', 'portal_activated');
  return r;
end $$;

-- Final submit: re-checks every rule server-side, then locks the form.
create or replace function public.submit_my_application()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.current_applicant_id(); r jsonb; missing int;
begin
  if v_id is null then raise exception 'not an applicant'; end if;
  if not public.application_is_open(v_id) then
    return jsonb_build_object('ok', false, 'error', 'already_submitted');
  end if;
  r := public.application_progress(v_id);
  select count(*) into missing
    from jsonb_each(r -> 'missing') e, jsonb_array_elements_text(e.value) x
   where e.key <> '6';
  if missing > 0 then
    return jsonb_build_object('ok', false, 'error', 'incomplete', 'progress', r);
  end if;

  update public.applications
     set declaration_accepted = true, submitted_at = now(), locked = true,
         steps_completed = '{1,2,3,4,5,6}', percent_complete = 100
   where applicant_id = v_id;
  update public.applicants set stage = 'form_submitted' where id = v_id;
  return jsonb_build_object('ok', true);
end $$;

-- Fee receipts: only after submission; moves stage to fee_submitted and logs it.
create or replace function public.on_payment_submitted()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_stage public.stage;
begin
  select stage into v_stage from public.applicants where id = new.applicant_id;
  if v_stage not in ('form_submitted', 'fee_submitted') then
    raise exception 'Submit your admission form before uploading a fee receipt';
  end if;
  if exists (select 1 from public.payments where applicant_id = new.applicant_id and status = 'verified') then
    raise exception 'Payment already verified';
  end if;
  update public.applicants set stage = 'fee_submitted' where id = new.applicant_id and stage = 'form_submitted';
  insert into public.lead_activities (applicant_id, type, note)
    values (new.applicant_id, 'system', 'Fee receipt uploaded (' || coalesce(new.transaction_id, 'no txn id') || ')');
  return new;
end $$;

create trigger payments_on_submit before insert on public.payments
  for each row execute function public.on_payment_submitted();

-- Grants
revoke execute on function public.application_progress(uuid) from public, anon, authenticated;
revoke execute on function public.on_payment_submitted() from public, anon, authenticated;
revoke execute on function public.refresh_my_progress() from public, anon;
revoke execute on function public.submit_my_application() from public, anon;
grant execute on function public.refresh_my_progress() to authenticated;
grant execute on function public.submit_my_application() to authenticated;

-- Applicants may read their own progress via refresh_my_progress; staff get it through this wrapper.
create or replace function public.applicant_progress_for_staff(p_applicant uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.application_progress(p_applicant)
  where exists (select 1 from public.applicants a where a.id = p_applicant
    and (public.is_staff_any('{super_admin,manager,viewer}') or a.assigned_officer_id = public.current_staff_id()))
$$;
revoke execute on function public.applicant_progress_for_staff(uuid) from public, anon;
grant execute on function public.applicant_progress_for_staff(uuid) to authenticated;


-- ===== 20261204000006_my_progress.sql =====
-- Read-only progress for the signed-in applicant (viewing the form must not change their stage).
create or replace function public.my_progress()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.application_progress(public.current_applicant_id())
  where public.current_applicant_id() is not null
$$;
revoke execute on function public.my_progress() from public, anon;
grant execute on function public.my_progress() to authenticated;


-- ===== 20261204000007_storage_lock.sql =====
-- Lock applicant files once the application is submitted.
--
-- Before: one ALL policy let an applicant read/write/delete anything in their own folder
-- at any time, so after submission they could swap a certificate or delete their receipt
-- while the DB row still said "uploaded".
--
-- After:
--   read     own files, always
--   photos / documents   insert, update, delete only while the application is open (not locked)
--   receipts insert only after submission (locked); never overwritten;
--            deleted only if no live (submitted/verified) payment points at the file
--            (lets the client clean up when the payments insert fails)
--
-- TODO (admin build): when staff mark a document reupload_requested, allow that one doc type
-- to be replaced while locked, together with the matching documents-row update.

drop policy if exists storage_applicant_rw on storage.objects;

create policy storage_applicant_read on storage.objects for select to authenticated
  using (
    bucket_id in ('photos','documents','receipts')
    and (storage.foldername(name))[1] = public.current_applicant_id()::text
  );

create policy storage_applicant_insert on storage.objects for insert to authenticated
  with check (
    (storage.foldername(name))[1] = public.current_applicant_id()::text
    and (
      (bucket_id in ('photos','documents') and public.application_is_open(public.current_applicant_id()))
      or (bucket_id = 'receipts' and not public.application_is_open(public.current_applicant_id()))
    )
  );

create policy storage_applicant_update on storage.objects for update to authenticated
  using (
    bucket_id in ('photos','documents')
    and (storage.foldername(name))[1] = public.current_applicant_id()::text
    and public.application_is_open(public.current_applicant_id())
  )
  with check (
    bucket_id in ('photos','documents')
    and (storage.foldername(name))[1] = public.current_applicant_id()::text
    and public.application_is_open(public.current_applicant_id())
  );

create policy storage_applicant_delete on storage.objects for delete to authenticated
  using (
    (storage.foldername(name))[1] = public.current_applicant_id()::text
    and (
      (bucket_id in ('photos','documents') and public.application_is_open(public.current_applicant_id()))
      or (
        bucket_id = 'receipts'
        and not exists (
          select 1 from public.payments p
          where p.applicant_id = public.current_applicant_id()
            and p.receipt_path = 'receipts/' || name
            and p.status in ('submitted','verified')
        )
      )
    )
  );


-- ===== 20261204000008_admin_crm.sql =====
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


-- ===== 20261204000009_dashboard_sources.sql =====
-- Group lead sources case-insensitively ("instagram" from UTM and "Instagram" from the form are one source).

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


-- ===== 20261205000010_api_role_grants.sql =====
-- Newer Supabase projects no longer auto-grant table access to the API roles.
-- Restore the standard Supabase grants. RLS is ON for every public table, so row access
-- is still decided by the policies in rls_storage / admin_crm.
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;
