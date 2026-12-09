begin;

-- No objects currently exist in either bucket. Refuse to rename if this changes,
-- so files are never orphaned by a bucket identifier change.
do $$
begin
  if exists (
    select 1 from storage.objects
    where bucket_id in ('campus-arena-public', 'campus-arena-private')
  ) then
    raise exception 'Storage buckets are not empty; migrate object rows before renaming';
  end if;
end;
$$;

drop policy if exists campus_arena_public_assets_authenticated_read on storage.objects;
drop policy if exists campus_arena_public_assets_insert on storage.objects;
drop policy if exists campus_arena_public_assets_update on storage.objects;
drop policy if exists campus_arena_public_assets_delete on storage.objects;
drop policy if exists campus_arena_private_assets_select on storage.objects;
drop policy if exists campus_arena_private_assets_insert on storage.objects;
drop policy if exists campus_arena_private_assets_update on storage.objects;
drop policy if exists campus_arena_private_assets_delete on storage.objects;

update storage.buckets
set id = 'esport-manager-public',
    name = 'esport-manager-public'
where id = 'campus-arena-public';

update storage.buckets
set id = 'esport-manager-private',
    name = 'esport-manager-private'
where id = 'campus-arena-private';

create policy esport_manager_public_assets_authenticated_read
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'esport-manager-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy esport_manager_public_assets_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'esport-manager-public'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_upload_public_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy esport_manager_public_assets_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'esport-manager-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  )
  with check (
    bucket_id = 'esport-manager-public'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_upload_public_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy esport_manager_public_assets_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'esport-manager-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy esport_manager_private_assets_select
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'esport-manager-private'
    and (
      (
        (storage.foldername(name))[1] = 'user'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
        and public.can_manage_media(
          (storage.foldername(name))[1],
          (storage.foldername(name))[2]
        )
      )
    )
  );

create policy esport_manager_private_assets_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'esport-manager-private'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (
      (
        (storage.foldername(name))[1] = 'user'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
        and public.can_manage_media(
          (storage.foldername(name))[1],
          (storage.foldername(name))[2]
        )
      )
    )
  );

create policy esport_manager_private_assets_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'esport-manager-private'
    and (
      (
        (storage.foldername(name))[1] = 'user'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
        and public.can_manage_media(
          (storage.foldername(name))[1],
          (storage.foldername(name))[2]
        )
      )
    )
  )
  with check (
    bucket_id = 'esport-manager-private'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (
      (
        (storage.foldername(name))[1] = 'user'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
        and public.can_manage_media(
          (storage.foldername(name))[1],
          (storage.foldername(name))[2]
        )
      )
    )
  );

create policy esport_manager_private_assets_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'esport-manager-private'
    and (
      (
        (storage.foldername(name))[1] = 'user'
        and (storage.foldername(name))[2] = (select auth.uid())::text
      )
      or (
        (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
        and public.can_manage_media(
          (storage.foldername(name))[1],
          (storage.foldername(name))[2]
        )
      )
    )
  );

commit;
