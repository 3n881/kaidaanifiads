-- 023: Meta Purchase for printed-book orders (owner, 22 Dec 2026).
-- COD orders send Purchase (₹449) when placed; online printed orders when paid.
-- Browser pixel + server (Conversions API) with the same event_id = print order id.
-- Meta's cookies + browser details are kept from checkout and cleared after sending
-- (same as orders, migration 010). Safe to run twice.

alter table public.print_orders add column if not exists meta_fbp text;
alter table public.print_orders add column if not exists meta_fbc text;
alter table public.print_orders add column if not exists client_ip text;
alter table public.print_orders add column if not exists client_user_agent text;
alter table public.print_orders add column if not exists meta_capi_sent_at timestamptz;
