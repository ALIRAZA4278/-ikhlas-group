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
