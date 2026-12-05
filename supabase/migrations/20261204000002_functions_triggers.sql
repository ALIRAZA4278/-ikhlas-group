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
