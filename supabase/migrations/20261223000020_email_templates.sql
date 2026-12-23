-- Editable email templates.
-- System templates (key is set) are the emails the CRM sends itself: the stage reminders, "portal is ready" and the
-- automatic "we tried to contact you" email. Admins can edit their wording or switch them off, but not delete them.
-- Custom templates (key is null) are extra ready-made emails staff can pick in a lead's Email tab.
-- Placeholders filled in per student: {first_name} {full_name} {applicant_no} {program} {email} {portal_link}
-- {percent} {officer_name} {whatsapp}

create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  key text unique check (key ~ '^[a-z_]{3,40}$'),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  subject text not null check (char_length(btrim(subject)) between 1 and 150),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  is_active boolean not null default true,
  updated_by uuid references public.staff_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.email_templates enable row level security;

drop policy if exists email_templates_staff_read on public.email_templates;
create policy email_templates_staff_read on public.email_templates
  for select to authenticated using (public.current_staff_id() is not null);

drop policy if exists email_templates_admin_insert on public.email_templates;
create policy email_templates_admin_insert on public.email_templates
  for insert to authenticated with check (public.is_staff_any('{super_admin}') and key is null);

drop policy if exists email_templates_admin_update on public.email_templates;
create policy email_templates_admin_update on public.email_templates
  for update to authenticated using (public.is_staff_any('{super_admin}')) with check (public.is_staff_any('{super_admin}'));

drop policy if exists email_templates_admin_delete on public.email_templates;
create policy email_templates_admin_delete on public.email_templates
  for delete to authenticated using (public.is_staff_any('{super_admin}') and key is null);

grant select, insert, update, delete on public.email_templates to authenticated;
grant all on public.email_templates to service_role;

-- System keys can't be changed or added from the app (only the wording and on/off switch).
create or replace function public.email_templates_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.key is distinct from old.key then
    raise exception 'A system template''s key can''t be changed';
  end if;
  new.updated_at := now();
  new.updated_by := public.current_staff_id();
  return new;
end $$;

drop trigger if exists email_templates_guard on public.email_templates;
create trigger email_templates_guard before insert or update on public.email_templates
  for each row execute function public.email_templates_guard();

insert into public.email_templates (key, name, subject, body) values
('attempted_contact', 'Automatic: we tried to contact you',
 'We tried to reach you about your IKHLAS application',
 E'Assalam-o-Alaikum {first_name},\n\nOur admission team tried to call you about your application for {program}, but we couldn''t get through.\n\nPlease call or WhatsApp us on {whatsapp} at a time that suits you, or simply reply to this email. You can also continue your admission form any time here:\n{portal_link}\n\nYour applicant number is {applicant_no}.\n\nIKHLAS Admissions'),
('reminder_signed_up', 'Reminder: portal not opened yet',
 'Finish setting up your IKHLAS admission portal',
 E'Assalam-o-Alaikum {first_name},\n\nYou signed up for {program} but haven''t opened your admission portal yet. Enter this email address here and we''ll send you a login link:\n{portal_link}?mode=link\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions'),
('reminder_form_not_started', 'Reminder: form not started',
 'Your IKHLAS admission form isn''t finished yet',
 E'Assalam-o-Alaikum {first_name},\n\nYou haven''t started your admission form for {program} yet. You can fill it in here, and your answers save as you go:\n{portal_link}\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions'),
('reminder_form_in_progress', 'Reminder: form partly filled',
 'Your IKHLAS admission form isn''t finished yet',
 E'Assalam-o-Alaikum {first_name},\n\nYour admission form for {program} is {percent}% complete. Your answers are saved, so you can carry on where you stopped:\n{portal_link}\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions'),
('reminder_form_submitted', 'Reminder: fee receipt pending',
 'Your IKHLAS application is waiting for the fee receipt',
 E'Assalam-o-Alaikum {first_name},\n\nWe''ve received your admission form for {program}. The next step is to pay the fee and upload your receipt. The amount and bank details are in your portal:\n{portal_link}\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions'),
('reminder_general', 'Reminder: general (later stages)',
 'Your IKHLAS application',
 E'Assalam-o-Alaikum {first_name},\n\nThis is a reminder about your application for {program}. You can see its current status and any next steps in your portal:\n{portal_link}\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions'),
('portal_ready', 'Portal login ready (staff set a password)',
 'Your IKHLAS admission portal is ready',
 E'Assalam-o-Alaikum {first_name},\n\nYour admission portal is ready. Sign in here:\n{portal_link}\n\nYour login email: {email}\nYour password: use the temporary password our admission team gave you. You''ll choose your own when you sign in.\n\nDon''t have the password? Set a new one here:\n{portal_link}?mode=reset\n\nYour applicant number is {applicant_no}. If you need help, reply to this email or WhatsApp us on {whatsapp}.\n\nIKHLAS Admissions')
on conflict (key) do nothing;
