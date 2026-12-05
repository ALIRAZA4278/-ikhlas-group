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
