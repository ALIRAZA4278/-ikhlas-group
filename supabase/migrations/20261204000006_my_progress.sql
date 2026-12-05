-- Read-only progress for the signed-in applicant (viewing the form must not change their stage).
create or replace function public.my_progress()
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.application_progress(public.current_applicant_id())
  where public.current_applicant_id() is not null
$$;
revoke execute on function public.my_progress() from public, anon;
grant execute on function public.my_progress() to authenticated;
