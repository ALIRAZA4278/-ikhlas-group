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
