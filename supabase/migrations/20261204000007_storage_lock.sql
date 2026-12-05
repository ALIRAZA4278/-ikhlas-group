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
