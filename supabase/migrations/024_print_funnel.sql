-- 024: Printed books in Dashboard → Analytics → Funnel (owner, 27 Dec 2026).
-- 1. events may also be 'print_open' = the printed checkout (/print-order/<slug>) was opened.
-- 2. analytics_funnel() (e-book path, migration 016) leaves that event out: same rows as before.
-- 3. analytics_print_funnel(): visits per book that saw the book and opened the printed checkout.
--    "Order sent / placed" come from print_orders (visit_id) in src/lib/analytics.ts.
-- Safe to run twice.

alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check
  check (name in ('visit', 'book_view', 'buy_tap', 'details', 'razorpay_open', 'print_open'));

create or replace function public.analytics_funnel(p_start timestamptz, p_end timestamptz)
returns table (
  kind          text,
  product_id    bigint,
  source        text,
  utm_campaign  text,
  utm_content   text,
  from_ad       boolean,
  step          int,
  visits        bigint
)
language sql
stable
set search_path = public
as $$
  with ev as (
    select e.visit_id, e.product_id, e.created_at,
           case e.name when 'visit' then 1 when 'book_view' then 2 when 'buy_tap' then 3
                       when 'details' then 4 when 'razorpay_open' then 5 end as step,
           e.utm_source, e.utm_campaign, e.utm_content, e.from_ad, e.referrer_host
    from public.events e
    where e.created_at >= p_start and e.created_at < p_end
      and e.name <> 'print_open'
  ),
  paid as (
    select o.visit_id, o.product_id, 6 as step
    from public.orders o
    where o.status = 'paid' and o.visit_id in (select visit_id from ev)
  ),
  visit_attr as (
    -- How the visit arrived: taken from its first event in the period.
    select distinct on (visit_id) visit_id,
           coalesce(nullif(utm_source, ''), case when from_ad then 'facebook' end, referrer_host, 'direct') as source,
           utm_campaign, utm_content, from_ad
    from ev
    order by visit_id, created_at
  ),
  visit_step as (
    select visit_id, max(step) as step
    from (select visit_id, step from ev union all select visit_id, step from paid) s
    group by visit_id
  ),
  book_step as (
    select visit_id, product_id, max(step) as step
    from (select visit_id, product_id, step from ev where product_id is not null
          union all select visit_id, product_id, step from paid where product_id is not null) s
    group by visit_id, product_id
  )
  select 'visit', null::bigint, a.source, a.utm_campaign, a.utm_content, a.from_ad, s.step, count(*)
  from visit_step s join visit_attr a using (visit_id)
  group by a.source, a.utm_campaign, a.utm_content, a.from_ad, s.step
  union all
  select 'book', b.product_id, null, null, null, null, b.step, count(*)
  from book_step b
  group by b.product_id, b.step
$$;

revoke all on function public.analytics_funnel(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.analytics_funnel(timestamptz, timestamptz) to service_role;

-- product_id null = all books together (a visit counts once).
create or replace function public.analytics_print_funnel(p_start timestamptz, p_end timestamptz)
returns table (product_id bigint, viewed bigint, opened bigint)
language sql
stable
set search_path = public
as $$
  select e.product_id,
         count(distinct e.visit_id) filter (where e.name = 'book_view'),
         count(distinct e.visit_id) filter (where e.name = 'print_open')
  from public.events e
  where e.created_at >= p_start and e.created_at < p_end
    and e.product_id is not null
    and e.name in ('book_view', 'print_open')
  group by grouping sets ((e.product_id), ())
$$;

revoke all on function public.analytics_print_funnel(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.analytics_print_funnel(timestamptz, timestamptz) to service_role;
