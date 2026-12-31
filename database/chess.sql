create table public.sky_chess (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 key text not null check(length(key) between 1 and 100),
 payload text not null,
 primary key(owner_id,key)
);
alter table public.sky_chess enable row level security;
revoke all on public.sky_chess from public,anon,authenticated;
grant select,insert,update on public.sky_chess to authenticated;
create policy chess_owner on public.sky_chess for all to authenticated
using (owner_id=(select auth.uid()) and exists(select 1 from public.eit_boards b where b.owner_id=(select auth.uid())))
with check (owner_id=(select auth.uid()) and exists(select 1 from public.eit_boards b where b.owner_id=(select auth.uid())));
