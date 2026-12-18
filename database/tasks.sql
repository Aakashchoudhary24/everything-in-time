create table public.plate_items (
 owner_id uuid not null references auth.users(id) on delete cascade,
 id uuid not null,
 item jsonb not null,
 primary key(owner_id,id)
);
alter table public.plate_items enable row level security;
revoke all on public.plate_items from public, anon, authenticated;
grant select, insert, update on public.plate_items to authenticated;
create policy own_items on public.plate_items for all to authenticated
 using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
