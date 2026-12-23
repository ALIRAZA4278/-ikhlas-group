-- Admissions dashboard: date range filter (presets, all time, custom dates).
-- The chosen range (by sign-up date, Asia/Karachi) now applies to the KPIs, funnel, lead status, sources,
-- officer performance and the daily chart. Work queues (unassigned, follow-ups due, payments/documents to
-- review, overdue) always cover every lead, because they are today's to-do list.
-- p_days still works for older callers; p_from/p_to take priority. p_from null + p_all = true means all time.

drop function if exists public.admin_dashboard(public.program_code, int);

create or replace function public.admin_dashboard(
  p_program public.program_code default null,
  p_days int default 30,
  p_from date default null,
  p_to date default null,
  p_all boolean default false
)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_staff uuid := public.current_staff_id();
  v_role public.staff_role := public.current_staff_role();
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_from date;
  v_to date;
  v_chart_from date;
  result jsonb;
begin
  if v_staff is null then raise exception 'Staff only' using errcode = '42501'; end if;

  v_to := least(coalesce(p_to, v_today), v_today);
  if p_all then
    select coalesce(min((a.created_at at time zone 'Asia/Karachi')::date), v_today) into v_from
    from public.applicants a where a.deleted_at is null;
  elsif p_from is not null then
    v_from := p_from;
  else
    v_from := v_to - (least(greatest(coalesce(p_days, 30), 1), 366) - 1);
  end if;
  if v_from > v_to then v_from := v_to; end if;
  -- The bar chart shows at most one year of days (the numbers above it still cover the whole range).
  v_chart_from := greatest(v_from, v_to - 365);

  with base_all as (
    select a.*, (a.created_at at time zone 'Asia/Karachi')::date as day
    from public.applicants a
    where a.deleted_at is null and (p_program is null or a.program = p_program)
      and (v_role <> 'officer' or a.assigned_officer_id = v_staff)
  ),
  base as (
    select * from base_all where day between v_from and v_to
  ),
  funnel as (
    select s.stage, s.ord,
      count(b.id) filter (where b.stage >= s.stage) as total,
      count(b.id) filter (where b.stage >= s.stage and b.program = 'DPT') as dpt,
      count(b.id) filter (where b.stage >= s.stage and b.program = 'BSN') as bsn
    from unnest(enum_range(null::public.stage)) with ordinality as s(stage, ord)
    left join base b on true
    group by s.stage, s.ord
  ),
  daily as (
    select d::date as day,
      (select count(*) from base where base.day = d::date) as leads,
      (select count(*) from base where base.day = d::date and base.stage >= 'form_submitted') as submitted
    from generate_series(v_chart_from, v_to, interval '1 day') d
  )
  select jsonb_build_object(
    'role', v_role,
    'today', v_today,
    'from', v_from,
    'to', v_to,
    'funnel', (select jsonb_agg(jsonb_build_object('stage', stage, 'total', total, 'DPT', dpt, 'BSN', bsn) order by ord) from funnel),
    'daily', (select jsonb_agg(jsonb_build_object('day', day, 'leads', leads, 'submitted', submitted) order by day) from daily),
    'leads_today', (select count(*) from base_all where day = v_today),
    'leads_7d', (select count(*) from base_all where day > v_today - 7),
    'leads_prev_7d', (select count(*) from base_all where day <= v_today - 7 and day > v_today - 14),
    'lead_status', (select coalesce(jsonb_object_agg(lead_status, n), '{}') from (select lead_status, count(*) n from base group by 1) x),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', src, 'leads', n, 'submitted', sub) order by n desc), '[]') from (
        select coalesce(nullif(lower(btrim(utm_source)), ''), nullif(lower(btrim(how_heard)), ''), 'direct / unknown') src, count(*) n,
               count(*) filter (where stage >= 'form_submitted') sub
        from base group by 1 order by 2 desc limit 8) x),
    'queues', jsonb_build_object(
      'unassigned', (select count(*) from base_all where assigned_officer_id is null),
      'uncontacted_24h', (select count(*) from base_all where lead_status = 'new' and created_at < now() - interval '24 hours'),
      'follow_ups_due', (select count(*) from base_all where next_follow_up_at < (v_today + 1)::timestamp at time zone 'Asia/Karachi'),
      'payments_pending', (select count(*) from public.payments p join base_all on base_all.id = p.applicant_id where p.status = 'submitted'),
      'documents_pending', (select count(*) from public.documents d join base_all on base_all.id = d.applicant_id
                             join public.applications ap on ap.applicant_id = d.applicant_id
                             where d.status = 'uploaded' and ap.locked)
    ),
    'officers', case when v_role = 'officer' then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'assigned', x.assigned, 'contacted', x.contacted,
        'submitted', x.submitted, 'converted', x.converted, 'overdue', x.overdue) order by x.assigned desc), '[]')
      from public.staff_users s
      join lateral (
        select count(*) filter (where base_all.day between v_from and v_to) assigned,
          count(*) filter (where base_all.day between v_from and v_to and lead_status <> 'new') contacted,
          count(*) filter (where base_all.day between v_from and v_to and stage >= 'form_submitted') submitted,
          count(*) filter (where base_all.day between v_from and v_to and stage = 'admission_confirmed') converted,
          count(*) filter (where next_follow_up_at < now()) overdue
        from base_all where base_all.assigned_officer_id = s.id
      ) x on true
      where s.is_active and s.role in ('officer', 'manager')) end
  ) into result;

  return result;
end $$;

revoke execute on function public.admin_dashboard(public.program_code, int, date, date, boolean) from public, anon;
grant execute on function public.admin_dashboard(public.program_code, int, date, date, boolean) to authenticated;
