-- Run once in the goal board's Supabase project.
begin;
create table if not exists public.eit_boards (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null,
  cards jsonb not null check (jsonb_typeof(cards) = 'array')
);
alter table public.eit_boards enable row level security;
revoke all on public.eit_boards from public, anon, authenticated;
grant select, insert, update on public.eit_boards to authenticated;
drop policy if exists "Only your own board" on public.eit_boards;
create policy "Only your own board" on public.eit_boards
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
commit;
