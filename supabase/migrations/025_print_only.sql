-- 025: "E-book ON/OFF" switch per book in Dashboard → Products (owner, 2 Jan 2027).
-- print_only = true: visitors see and can order only the printed copy of this book;
-- its e-book is hidden and can't be bought. Nothing is deleted, past buyers keep theirs.
-- Replaces the list in src/lib/store-mode.ts; starts with the same three books.
-- Safe to run twice: the three books are only set when the column is first created.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'print_only'
  ) then
    alter table public.products add column print_only boolean not null default false;
    update public.products set print_only = true where id in (4, 16, 32);
  end if;
end $$;
notify pgrst, 'reload schema';
