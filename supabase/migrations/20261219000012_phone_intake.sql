-- Phone intake: staff fill in the admission form for an applicant, move them to the next step,
-- and set a portal password. Needs 20261219000011_lead_tools.

alter table public.applicants add column if not exists must_change_password boolean not null default false;

-- Applicants can't clear the flag with a direct write.
create or replace function public.guard_deleted_columns()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
    new.delete_reason := old.delete_reason;
    new.must_change_password := old.must_change_password;
  end if;
  return new;
end $$;

-- ---------- Fill in / correct the admission form ----------
create or replace function public.staff_save_application(
  p_applicant uuid, p_program public.program_code, p_personal jsonb, p_contact jsonb, p_academics jsonb, p_employment jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  a public.applicants;
  app public.applications;
  v_personal jsonb; v_contact jsonb; r jsonb; e jsonb;
  v_changed text[] := '{}';
  v_old_acad jsonb; v_new_acad jsonb; v_old_emp jsonb; v_new_emp jsonb;
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  select * into a from public.applicants where id = p_applicant for update;
  insert into public.applications (applicant_id) values (p_applicant) on conflict do nothing;
  select * into app from public.applications where applicant_id = p_applicant for update;

  if p_program is distinct from a.program then
    if app.locked then raise exception 'The program can''t change after the form is submitted'; end if;
    update public.applicants set program = p_program where id = p_applicant;
    v_changed := v_changed || ('program (' || a.program || ' → ' || p_program || ')');
  end if;

  -- Only known fields are kept, and fields that aren't sent stay as they were.
  select coalesce(jsonb_object_agg(key, left(btrim(value), 500)), '{}') into v_personal from jsonb_each_text(coalesce(p_personal, '{}'))
    where key in ('dob','gender','marital_status','nationality','domicile','religion','blood_group','father_name','mother_name',
                  'father_profession','father_cnic','_experience_reviewed') and value is not null;
  select coalesce(jsonb_object_agg(key, left(btrim(value), 500)), '{}') into v_contact from jsonb_each_text(coalesce(p_contact, '{}'))
    where key in ('permanent_address','present_address','same_as_permanent','whatsapp','guardian_mobile',
                  'emergency_name','emergency_relation','emergency_phone') and value is not null;
  v_personal := app.personal || v_personal;
  v_contact := app.contact || v_contact;
  if v_personal is distinct from app.personal then v_changed := v_changed || 'personal details'::text; end if;
  if v_contact is distinct from app.contact then v_changed := v_changed || 'contact details'::text; end if;

  select coalesce(jsonb_agg(to_jsonb(x) - 'id' order by x.level), '[]') into v_old_acad from public.academic_records x where applicant_id = p_applicant;
  for r in select * from jsonb_array_elements(coalesce(p_academics, '[]')) loop
    if (r ->> 'marks_obtained')::numeric < 0 or (r ->> 'total_marks')::numeric <= 0
       or (r ->> 'marks_obtained')::numeric > (r ->> 'total_marks')::numeric then
      raise exception 'Marks obtained can''t be more than total marks';
    end if;
    if (r ->> 'year')::int not between 1950 and extract(year from now())::int + 1 then
      raise exception 'Check the year for the academic record';
    end if;
    insert into public.academic_records (applicant_id, level, board, board_city, year, roll_no, marks_obtained, total_marks, result_awaited)
    values (p_applicant, (r ->> 'level')::public.academic_level, left(nullif(btrim(r ->> 'board'), ''), 200), nullif(r ->> 'board_city', ''),
            (r ->> 'year')::int, left(nullif(btrim(r ->> 'roll_no'), ''), 60),
            (r ->> 'marks_obtained')::numeric, (r ->> 'total_marks')::numeric, coalesce((r ->> 'result_awaited')::boolean, false))
    on conflict (applicant_id, level) do update set board = excluded.board, board_city = excluded.board_city, year = excluded.year,
      roll_no = excluded.roll_no, marks_obtained = excluded.marks_obtained, total_marks = excluded.total_marks, result_awaited = excluded.result_awaited;
  end loop;
  select coalesce(jsonb_agg(to_jsonb(x) - 'id' order by x.level), '[]') into v_new_acad from public.academic_records x where applicant_id = p_applicant;
  if v_new_acad is distinct from v_old_acad then v_changed := v_changed || 'academic record'::text; end if;

  select coalesce(jsonb_agg(jsonb_build_object('organization', coalesce(organization, ''), 'position', coalesce("position", ''), 'duration', coalesce(duration, ''), 'responsibilities', coalesce(responsibilities, '')) order by created_at, id), '[]')
    into v_old_emp from public.employment_records where applicant_id = p_applicant;
  select coalesce(jsonb_agg(jsonb_build_object('organization', coalesce(btrim(x ->> 'organization'), ''), 'position', coalesce(btrim(x ->> 'position'), ''), 'duration', coalesce(btrim(x ->> 'duration'), ''), 'responsibilities', coalesce(btrim(x ->> 'responsibilities'), '')) order by n), '[]')
    into v_new_emp from jsonb_array_elements(coalesce(p_employment, '[]')) with ordinality as t(x, n);
  if v_new_emp is distinct from v_old_emp then
    if jsonb_array_length(v_new_emp) > 20 then raise exception 'Too many jobs listed'; end if;
    delete from public.employment_records where applicant_id = p_applicant;
    for e, r in select x, to_jsonb(n) from jsonb_array_elements(v_new_emp) with ordinality as t(x, n) loop
      insert into public.employment_records (applicant_id, organization, "position", duration, responsibilities, created_at)
      values (p_applicant, left(nullif(e ->> 'organization', ''), 200), left(nullif(e ->> 'position', ''), 200), left(nullif(e ->> 'duration', ''), 100),
              left(nullif(e ->> 'responsibilities', ''), 1000), clock_timestamp() + (r::text || ' milliseconds')::interval);
    end loop;
    v_changed := v_changed || 'work experience'::text;
  end if;

  if cardinality(v_changed) = 0 then return; end if;

  update public.applications set personal = v_personal, contact = v_contact where applicant_id = p_applicant;
  if not app.locked then
    r := public.application_progress(p_applicant);
    update public.applications set steps_completed = array(select jsonb_array_elements_text(r -> 'steps')::int), percent_complete = (r ->> 'percent')::int
      where applicant_id = p_applicant;
    update public.applicants set stage = 'form_in_progress' where id = p_applicant and stage in ('signed_up', 'portal_activated');
  end if;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    values (p_applicant, v_staff, 'system', 'Admission form updated by staff: ' || array_to_string(v_changed, ', '));
  insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
    values (v_staff, 'applicant', p_applicant, 'application',
      jsonb_build_object('personal', app.personal, 'contact', app.contact, 'academics', v_old_acad, 'employment', v_old_emp)::text,
      jsonb_build_object('personal', v_personal, 'contact', v_contact, 'academics', v_new_acad, 'employment', v_new_emp)::text);
end $$;

-- ---------- Move to the next step ----------
-- Staff working the lead can move it as far as "form submitted". Submitting follows the same rules as the
-- applicant's own button. The fee steps move when a receipt is uploaded and verified, then managers take over.
create or replace function public.staff_next_stage(p_applicant uuid)
returns public.stage language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  a public.applicants;
  r jsonb;
  v_missing text;
  v_next public.stage;
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  select * into a from public.applicants where id = p_applicant for update;
  if coalesce(a.cnic, '') !~ '^[0-9]{13}$' then raise exception 'Add the CNIC before moving to the next step'; end if;

  v_next := case a.stage when 'signed_up' then 'portal_activated' when 'portal_activated' then 'form_in_progress' when 'form_in_progress' then 'form_submitted' end;
  if v_next is null then
    raise exception '%', case a.stage
      when 'form_submitted' then 'This moves on when the fee receipt is uploaded'
      when 'fee_submitted' then 'This moves on when the payment is verified'
      else 'A manager moves this on from here' end;
  end if;

  if v_next = 'form_submitted' then
    r := public.application_progress(p_applicant);
    select string_agg(replace(x, '_', ' '), ', ') into v_missing
      from jsonb_each(r -> 'missing') e, jsonb_array_elements_text(e.value) x where e.key <> '6';
    if v_missing is not null then raise exception 'Can''t submit the form yet. Still missing: %', v_missing; end if;
    update public.applications set declaration_accepted = true, submitted_at = now(), locked = true,
      steps_completed = '{1,2,3,4,5,6}', percent_complete = 100 where applicant_id = p_applicant;
    insert into public.lead_activities (applicant_id, staff_id, type, note)
      values (p_applicant, v_staff, 'system', 'Form submitted by staff after the applicant agreed to the declaration');
  end if;
  update public.applicants set stage = v_next where id = p_applicant;
  return v_next;
end $$;

-- ---------- Portal login ----------
-- Passwords are stored hashed, so nobody can read one back. Staff see the login email and can set a new password.
create or replace function public.staff_portal_login(p_applicant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if public.current_staff_id() is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  select jsonb_build_object(
      'email', u.email,
      'last_sign_in_at', u.last_sign_in_at,
      'temporary', a.must_change_password,
      'can_set', u.id is not null and (public.is_staff_any('{super_admin}') or u.last_sign_in_at is null))
    into v
    from public.applicants a left join auth.users u on u.id = a.auth_user_id where a.id = p_applicant;
  return v;
end $$;

-- Super admin: any applicant, any time. Officers and managers: only until the person first signs in.
-- Returns the login email.
create or replace function public.staff_set_applicant_password(p_applicant uuid, p_password text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  a public.applicants;
  v_email text; v_last timestamptz;
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then raise exception 'Use 8 to 72 characters'; end if;
  select * into a from public.applicants where id = p_applicant for update;
  if a.auth_user_id is null then raise exception 'This lead has no portal account yet. They need to sign up with Apply Now first.'; end if;
  if exists (select 1 from public.staff_users where auth_user_id = a.auth_user_id) then
    raise exception 'This is a staff account' using errcode = '42501';
  end if;
  select email, last_sign_in_at into v_email, v_last from auth.users where id = a.auth_user_id for update;
  if v_last is not null and not public.is_staff_any('{super_admin}') then
    raise exception 'They already use their portal. Only a super admin can change the password now.' using errcode = '42501';
  end if;

  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
    email_confirmed_at = coalesce(email_confirmed_at, now()), confirmation_token = '', recovery_token = '', updated_at = now()
    where id = a.auth_user_id;
  delete from auth.one_time_tokens where user_id = a.auth_user_id;
  delete from auth.sessions where user_id = a.auth_user_id; -- signs them out everywhere

  update public.applicants set must_change_password = true,
    stage = case when stage = 'signed_up' then 'portal_activated'::public.stage else stage end where id = p_applicant;
  insert into public.lead_activities (applicant_id, staff_id, type, note) values (p_applicant, v_staff, 'system', 'Temporary portal password set by staff');
  insert into public.audit_log (actor_id, entity, entity_id, action) values (v_staff, 'applicant', p_applicant, 'portal_password_set');
  return v_email;
end $$;

create or replace function public.my_password_is_temporary()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select must_change_password from public.applicants where auth_user_id = auth.uid()), false)
$$;

-- Called right after the applicant saves their own password.
create or replace function public.mark_portal_activated()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.applicants set must_change_password = false,
    stage = case when stage = 'signed_up' then 'portal_activated'::public.stage else stage end
  where auth_user_id = auth.uid() and (must_change_password or stage = 'signed_up');
end $$;

-- ---------- Grants ----------
revoke execute on function public.staff_save_application(uuid, public.program_code, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.staff_save_application(uuid, public.program_code, jsonb, jsonb, jsonb, jsonb) to authenticated;
revoke execute on function public.staff_next_stage(uuid) from public, anon;
grant execute on function public.staff_next_stage(uuid) to authenticated;
revoke execute on function public.staff_portal_login(uuid) from public, anon;
grant execute on function public.staff_portal_login(uuid) to authenticated;
revoke execute on function public.staff_set_applicant_password(uuid, text) from public, anon;
grant execute on function public.staff_set_applicant_password(uuid, text) to authenticated;
revoke execute on function public.my_password_is_temporary() from public, anon;
grant execute on function public.my_password_is_temporary() to authenticated;
