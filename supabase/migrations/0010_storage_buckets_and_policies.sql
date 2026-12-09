begin;

-- Only approved, intentionally public organization/competition artwork belongs here.
-- Public buckets cannot enforce profile or draft-record privacy on object downloads.
-- Entity paths are <kind>/<domain-id>/<filename>; nested filename paths are allowed.
-- User files use user/<auth-user-uuid>/<filename> and are owner-scoped.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campus-arena-public',
  'campus-arena-public',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
);

-- User avatars and all unpublished/draft media stay private.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campus-arena-private',
  'campus-arena-private',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
);

create policy campus_arena_public_assets_authenticated_read
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'campus-arena-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy campus_arena_public_assets_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'campus-arena-public'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_upload_public_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy campus_arena_public_assets_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'campus-arena-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  )
  with check (
    bucket_id = 'campus-arena-public'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
    and (metadata ->> 'mimetype') in ('image/jpeg', 'image/png', 'image/webp')
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_upload_public_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy campus_arena_public_assets_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'campus-arena-public'
    and (storage.foldername(name))[1] in ('university', 'team', 'tournament', 'event')
    and public.can_manage_media(
      (storage.foldername(name))[1],
      (storage.foldername(name))[2]
    )
  );

create policy campus_arena_private_assets_select
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'campus-arena-private'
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

create policy campus_arena_private_assets_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'campus-arena-private'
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

create policy campus_arena_private_assets_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'campus-arena-private'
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
    bucket_id = 'campus-arena-private'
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

create policy campus_arena_private_assets_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'campus-arena-private'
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
