-- Staff upload or replace an applicant's photo and documents (at any point) and fee receipts (once the form
-- is submitted), for leads they work.
-- The replaced file stays in storage and its path goes to audit_log, so a mistake can be undone.

drop policy if exists storage_staff_insert on storage.objects;
create policy storage_staff_insert on storage.objects for insert to authenticated
  with check (
    bucket_id in ('photos','documents','receipts')
    and exists (
      select 1 from public.applicants a
      where a.id::text = (storage.foldername(name))[1] and public.staff_can_access(a.id)
    )
  );

create or replace function public.staff_save_document(p_applicant uuid, p_doc_type text, p_file_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_old text;
  v_locked boolean;
  r jsonb;
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if p_doc_type is null or p_doc_type not in ('photo','matric_certificate','matric_marksheet','inter_certificate','inter_marksheet','hssc_verified',
      'cnic_copy','guardian_cnic','domicile','character_certificate','migration_certificate','experience_certificate','other_document') then
    raise exception 'Unknown document type';
  end if;
  if p_file_path is null or p_file_path !~ (case when p_doc_type = 'photo' then '^photos/' else '^documents/' end
       || p_applicant::text || '/' || p_doc_type || '-[0-9]+[.]' || case when p_doc_type = 'photo' then '(jpg|png)$' else '(pdf|jpg|png)$' end)
     or not exists (select 1 from storage.objects o where o.bucket_id || '/' || o.name = p_file_path) then
    raise exception 'The file didn''t upload. Please try again';
  end if;

  perform 1 from public.applicants where id = p_applicant for update;
  insert into public.applications (applicant_id) values (p_applicant) on conflict do nothing;
  select locked into v_locked from public.applications where applicant_id = p_applicant;
  select file_path into v_old from public.documents where applicant_id = p_applicant and doc_type = p_doc_type;

  insert into public.documents (applicant_id, doc_type, file_path, status) values (p_applicant, p_doc_type, p_file_path, 'uploaded')
  on conflict (applicant_id, doc_type) do update set file_path = excluded.file_path, status = 'uploaded',
    review_note = null, reviewer_id = null, reviewed_at = null, created_at = now();

  if not v_locked then
    r := public.application_progress(p_applicant);
    update public.applications set steps_completed = array(select jsonb_array_elements_text(r -> 'steps')::int), percent_complete = (r ->> 'percent')::int
      where applicant_id = p_applicant;
    update public.applicants set stage = 'form_in_progress' where id = p_applicant and stage in ('signed_up', 'portal_activated');
  end if;

  insert into public.lead_activities (applicant_id, staff_id, type, note)
    values (p_applicant, v_staff, 'system', case when v_old is null then 'Document uploaded by staff: ' else 'Document replaced by staff: ' end || replace(p_doc_type, '_', ' '));
  insert into public.audit_log (actor_id, entity, entity_id, action, from_value, to_value)
    values (v_staff, 'applicant', p_applicant, 'document:' || p_doc_type, v_old, p_file_path);
end $$;

revoke execute on function public.staff_save_document(uuid, text, text) from public, anon;
grant execute on function public.staff_save_document(uuid, text, text) to authenticated;

-- ---------- Fee receipts ----------
-- Same as before, but the history now shows which staff member uploaded it (null for the applicant).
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
  insert into public.lead_activities (applicant_id, staff_id, type, note)
    values (new.applicant_id, public.current_staff_id(), 'system', 'Fee receipt uploaded (' || coalesce(new.transaction_id, 'no txn id') || ')');
  return new;
end $$;

-- A receipt still waiting is closed as "replaced" and a new row is added, never overwritten: whoever has the
-- old one open can't approve it by accident. Verifying stays with accounts and managers.
create or replace function public.staff_save_receipt(
  p_applicant uuid, p_file_path text, p_transaction_id text, p_amount numeric, p_paid_on date, p_bank text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_stage public.stage;
  v_txn text := left(nullif(btrim(p_transaction_id), ''), 80);
begin
  if v_staff is null or not public.staff_can_access(p_applicant) then
    raise exception 'You do not have access to this lead' using errcode = '42501';
  end if;
  if v_txn is null then raise exception 'Enter the transaction ID'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then raise exception 'Enter the amount paid'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Asia/Karachi')::date then raise exception 'Check the payment date'; end if;
  if p_file_path is null or p_file_path !~ ('^receipts/' || p_applicant::text || '/receipt-[0-9]+[.](pdf|jpg|png)$')
     or not exists (select 1 from storage.objects o where o.bucket_id || '/' || o.name = p_file_path) then
    raise exception 'The file didn''t upload. Please try again';
  end if;

  select stage into v_stage from public.applicants where id = p_applicant for update;
  if v_stage < 'form_submitted' then raise exception 'Submit the admission form before uploading a fee receipt'; end if;
  if v_stage > 'fee_submitted' or exists (select 1 from public.payments where applicant_id = p_applicant and status = 'verified') then
    raise exception 'The fee is already verified';
  end if;

  update public.payments set status = 'rejected', verified_by = v_staff, verified_at = now(), reject_reason = 'Replaced with a new receipt by admissions'
    where applicant_id = p_applicant and status = 'submitted';
  insert into public.payments (applicant_id, amount_paid, transaction_id, bank, paid_on, receipt_path, status)
    values (p_applicant, p_amount, v_txn, left(nullif(btrim(p_bank), ''), 80), p_paid_on, p_file_path, 'submitted');
  insert into public.audit_log (actor_id, entity, entity_id, action, to_value)
    values (v_staff, 'applicant', p_applicant, 'receipt_uploaded', p_file_path);
end $$;

revoke execute on function public.staff_save_receipt(uuid, text, text, numeric, date, text) from public, anon;
grant execute on function public.staff_save_receipt(uuid, text, text, numeric, date, text) to authenticated;
