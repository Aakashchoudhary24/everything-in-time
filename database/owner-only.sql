-- Apply once after the owner's verified account and board exist.
do $guard$
declare owner_uuid uuid;
begin
 select id into strict owner_uuid from auth.users where email_confirmed_at is not null;
 if (select count(*) from auth.users) <> 1 then raise exception 'Expected a single owner'; end if;
 if not exists(select 1 from public.eit_boards where owner_id=owner_uuid) then raise exception 'Board owner mismatch'; end if;
 execute format($fn$
 create or replace function public.sky_owner_only() returns trigger
 language plpgsql set search_path = '' as $body$
 begin
   if TG_OP = 'INSERT' or new.id is distinct from %L::uuid then
     raise exception 'Registration is closed' using errcode='42501';
   end if;
   return new;
 end;
 $body$ $fn$,owner_uuid);
 revoke all on function public.sky_owner_only() from public,anon,authenticated;
 create trigger sky_owner_only before insert or update of id,last_sign_in_at on auth.users
 for each row execute function public.sky_owner_only();
 execute format('create policy sky_board_owner on public.eit_boards as restrictive for all to authenticated using ((select auth.uid())=%L::uuid) with check ((select auth.uid())=%L::uuid)',owner_uuid,owner_uuid);
 execute format('create policy sky_item_owner on public.plate_items as restrictive for all to authenticated using ((select auth.uid())=%L::uuid) with check ((select auth.uid())=%L::uuid)',owner_uuid,owner_uuid);
end;
$guard$;
