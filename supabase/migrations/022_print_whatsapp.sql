-- 022: WhatsApp messages to printed-book buyers (owner, 12 Dec 2026).
--   print_confirm  = "we got your order, delivery in 5–7 days" (online paid / COD placed)
--   print_dispatch = "your book was dispatched" + courier / tracking (admin presses Save shipped)
-- Interakt UTILITY templates print_order_confirm / print_order_dispatched (src/lib/print-messages.ts).
-- Safe to run twice.

alter table public.print_orders add column if not exists confirm_msg_at timestamptz;
alter table public.print_orders add column if not exists dispatch_msg_at timestamptz;

alter table public.whatsapp_log add column if not exists print_order_id uuid references public.print_orders(id) on delete set null;
create index if not exists whatsapp_log_print_order_idx on public.whatsapp_log (print_order_id, created_at desc);

alter table public.whatsapp_log drop constraint if exists whatsapp_log_kind_check;
alter table public.whatsapp_log add constraint whatsapp_log_kind_check
  check (kind in ('pdf', 'reminder', 'reminder_admin', 'offer', 'print_confirm', 'print_dispatch'));
