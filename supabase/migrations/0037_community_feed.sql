-- Community feed: public posts, comments and reactions with profile ownership enforced by RLS.
create table if not exists public.community_posts (
  id text primary key,
  author_profile_id text not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.community_post_comments (
  id text primary key,
  post_id text not null references public.community_posts(id) on delete cascade,
  author_profile_id text not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.community_post_reactions (
  post_id text not null references public.community_posts(id) on delete cascade,
  profile_id text not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, profile_id)
);

create index if not exists community_posts_feed_idx
  on public.community_posts (created_at desc) where deleted_at is null;
create index if not exists community_posts_author_idx
  on public.community_posts (author_profile_id, created_at desc);
create index if not exists community_comments_post_idx
  on public.community_post_comments (post_id, created_at asc) where deleted_at is null;
create index if not exists community_reactions_profile_idx
  on public.community_post_reactions (profile_id, post_id);

alter table public.community_posts enable row level security;
alter table public.community_post_comments enable row level security;
alter table public.community_post_reactions enable row level security;

grant select on public.community_posts, public.community_post_comments, public.community_post_reactions to anon, authenticated;
grant insert, update, delete on public.community_posts to authenticated;
grant insert, delete on public.community_post_comments, public.community_post_reactions to authenticated;

drop policy if exists community_posts_read_public on public.community_posts;
create policy community_posts_read_public on public.community_posts
for select to anon, authenticated
using (
  deleted_at is null and exists (
    select 1 from public.profiles author
    where author.id = community_posts.author_profile_id
      and author.is_public = true and author.deleted_at is null
  )
  or exists (
    select 1 from public.profiles owner
    where owner.id = community_posts.author_profile_id and owner.auth_user_id = (select auth.uid())
  )
);

drop policy if exists community_posts_insert_own on public.community_posts;
create policy community_posts_insert_own on public.community_posts
for insert to authenticated
with check (
  deleted_at is null and exists (
    select 1 from public.profiles owner
    where owner.id = community_posts.author_profile_id
      and owner.auth_user_id = (select auth.uid())
      and owner.is_public = true and owner.deleted_at is null
  )
);

drop policy if exists community_posts_update_own on public.community_posts;
create policy community_posts_update_own on public.community_posts
for update to authenticated
using (exists (
  select 1 from public.profiles owner
  where owner.id = community_posts.author_profile_id and owner.auth_user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.profiles owner
  where owner.id = community_posts.author_profile_id and owner.auth_user_id = (select auth.uid())
));

drop policy if exists community_posts_delete_own on public.community_posts;
create policy community_posts_delete_own on public.community_posts
for delete to authenticated
using (exists (
  select 1 from public.profiles owner
  where owner.id = community_posts.author_profile_id and owner.auth_user_id = (select auth.uid())
));

drop policy if exists community_comments_read_public on public.community_post_comments;
create policy community_comments_read_public on public.community_post_comments
for select to anon, authenticated
using (
  deleted_at is null and exists (
    select 1 from public.community_posts post
    join public.profiles author on author.id = post.author_profile_id
    where post.id = community_post_comments.post_id
      and post.deleted_at is null and author.is_public = true and author.deleted_at is null
  )
);

drop policy if exists community_comments_insert_own on public.community_post_comments;
create policy community_comments_insert_own on public.community_post_comments
for insert to authenticated
with check (
  deleted_at is null
  and exists (
    select 1 from public.profiles owner
    where owner.id = community_post_comments.author_profile_id
      and owner.auth_user_id = (select auth.uid())
      and owner.is_public = true and owner.deleted_at is null
  )
  and exists (
    select 1 from public.community_posts post
    join public.profiles author on author.id = post.author_profile_id
    where post.id = community_post_comments.post_id
      and post.deleted_at is null and author.is_public = true and author.deleted_at is null
  )
);

drop policy if exists community_reactions_read_public on public.community_post_reactions;
create policy community_reactions_read_public on public.community_post_reactions
for select to anon, authenticated
using (exists (
  select 1 from public.community_posts post
  join public.profiles author on author.id = post.author_profile_id
  where post.id = community_post_reactions.post_id
    and post.deleted_at is null and author.is_public = true and author.deleted_at is null
));

drop policy if exists community_reactions_insert_own on public.community_post_reactions;
create policy community_reactions_insert_own on public.community_post_reactions
for insert to authenticated
with check (
  exists (
    select 1 from public.profiles owner
    where owner.id = community_post_reactions.profile_id
      and owner.auth_user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.community_posts post
    join public.profiles author on author.id = post.author_profile_id
    where post.id = community_post_reactions.post_id
      and post.deleted_at is null and author.is_public = true and author.deleted_at is null
  )
);

drop policy if exists community_reactions_delete_own on public.community_post_reactions;
create policy community_reactions_delete_own on public.community_post_reactions
for delete to authenticated
using (exists (
  select 1 from public.profiles owner
  where owner.id = community_post_reactions.profile_id and owner.auth_user_id = (select auth.uid())
));
