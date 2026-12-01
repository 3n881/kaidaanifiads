-- 021: consultations become free requests (owner, 1 Dec 2026).
-- No fee on the website: the visitor sends their details, the team calls,
-- and fee / time are agreed on the call. Statuses for the team:
--   new → contacted → scheduled → done   (or not_interested / cancelled)
-- The old paid statuses stay allowed (the ₹999 flow ran 28 Nov – 1 Dec).
-- Safe to run twice.

alter table public.consultation_bookings drop constraint if exists consultation_bookings_status_check;
alter table public.consultation_bookings add constraint consultation_bookings_status_check
  check (status in ('new', 'contacted', 'not_interested', 'pending_payment', 'paid', 'failed', 'scheduled', 'done', 'cancelled', 'refunded'));

alter table public.consultation_bookings drop constraint if exists consultation_bookings_amount_check;
alter table public.consultation_bookings add constraint consultation_bookings_amount_check check (amount >= 0);
alter table public.consultation_bookings alter column amount set default 0;

alter table public.consultation_bookings alter column preferred_date drop not null;
alter table public.consultation_bookings add column if not exists contacted_at timestamptz;
