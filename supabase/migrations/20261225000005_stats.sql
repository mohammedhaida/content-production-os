-- Dashboard and portal numbers, summed in the database. "security invoker": row-level security still applies.
create or replace function dashboard_stats(aid uuid, tz text default 'UTC') returns jsonb
language sql stable security invoker set search_path = public as $$
  with m as (select date_trunc('month', now() at time zone tz)::date as start),
  months as (select (m.start - make_interval(months => i))::date as d from m, generate_series(0, 11) i)
  select jsonb_build_object(
    'revenue', (select coalesce(sum(amount_cents), 0) from invoices, m where agency_id = aid and status = 'Paid' and (paid_at at time zone tz) >= m.start),
    'outstanding', (select coalesce(sum(amount_cents), 0) from invoices where agency_id = aid and status in ('Sent','Overdue')),
    'expenses', (select coalesce(sum(amount_cents), 0) from expenses, m where agency_id = aid and spent_on >= m.start and spent_on < m.start + interval '1 month'),
    'active_clients', (select count(*) from clients where agency_id = aid and stage = 'Closed - Active Client'),
    'stages', (select coalesce(jsonb_object_agg(stage, n), '{}') from (select stage, count(*) n from clients where agency_id = aid group by 1) x),
    'content', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from content_items where agency_id = aid group by 1) x),
    'months', (select jsonb_agg(jsonb_build_object('month', to_char(d, 'YYYY-MM'),
        'revenue', (select coalesce(sum(amount_cents), 0) from invoices where agency_id = aid and status = 'Paid' and date_trunc('month', paid_at at time zone tz)::date = d),
        'expenses', (select coalesce(sum(amount_cents), 0) from expenses where agency_id = aid and date_trunc('month', spent_on)::date = d)) order by d) from months))
$$;
revoke execute on function dashboard_stats(uuid, text) from public, anon;
grant execute on function dashboard_stats(uuid, text) to authenticated, service_role;
