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
