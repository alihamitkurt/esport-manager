begin;

create function public.get_public_profile(p_username text)
returns table (
  profile_id text,
  username text,
  nickname text,
  avatar_path text,
  bio text,
  full_name text,
  university_name text,
  game_accounts jsonb,
  social_links jsonb
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    profile.id,
    profile.username,
    profile.nickname,
    profile.avatar_path,
    profile.bio,
    case
      when profile.show_real_name then private_profile.full_name
      else null
    end,
    case
      when profile.show_university then (
        select university.name
        from public.university_memberships as membership
        join public.universities as university
          on university.id = membership.university_id
        where membership.user_id = profile.auth_user_id
          and membership.status = 'active'
          and membership.is_primary
          and university.status = 'published'
        limit 1
      )
      else null
    end,
    case
      when profile.show_game_accounts then coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'game', coalesce(game.name, account.game_name_snapshot),
            'in_game_name', account.in_game_name,
            'rank', account.rank,
            'division', account.division,
            'lp_rr_elo', account.lp_rr_elo,
            'primary_role', account.primary_role,
            'secondary_role', account.secondary_role
          )
          order by account.created_at, account.id
        )
        from public.profile_game_accounts as account
        left join public.games as game on game.id = account.game_id
        where account.profile_id = profile.id
          and account.is_public
      ), '[]'::jsonb)
      else '[]'::jsonb
    end,
    case
      when profile.show_social_links then coalesce((
        select jsonb_agg(
          jsonb_build_object('platform', link.platform, 'url', link.url)
          order by link.created_at, link.id
        )
        from public.profile_social_links as link
        where link.profile_id = profile.id
          and link.is_public
      ), '[]'::jsonb)
      else '[]'::jsonb
    end
  from public.profiles as profile
  left join public.profile_private as private_profile
    on private_profile.profile_id = profile.id
  where lower(profile.username) = lower(p_username)
    and profile.status = 'active'
    and profile.is_public
    and profile.deleted_at is null;
$function$;

create function public.list_public_profiles(
  p_limit integer default 24,
  p_offset integer default 0
)
returns table (
  profile_id text,
  username text,
  nickname text,
  avatar_path text,
  bio text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select profile.id, profile.username, profile.nickname, profile.avatar_path, profile.bio
  from public.profiles as profile
  where profile.status = 'active'
    and profile.is_public
    and profile.deleted_at is null
  order by lower(profile.username), profile.id
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset least(greatest(coalesce(p_offset, 0), 0), 10000);
$function$;

create function public.list_public_universities()
returns table (
  university_id text,
  name text,
  slug text,
  logo_path text,
  cover_path text,
  city text,
  description text,
  website text,
  social_links jsonb,
  member_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    university.id,
    university.name,
    university.slug,
    university.logo_path,
    university.cover_path,
    university.city,
    university.description,
    university.website,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'platform', link.value ->> 'platform',
          'url', link.value ->> 'url'
        )
        order by link.ordinality
      )
      from jsonb_array_elements(university.social_links)
        with ordinality as link(value, ordinality)
      where jsonb_typeof(link.value) = 'object'
        and char_length(btrim(coalesce(link.value ->> 'platform', ''))) between 1 and 30
        and char_length(coalesce(link.value ->> 'url', '')) <= 500
        and (link.value ->> 'url') ~* '^https?://'
    ), '[]'::jsonb),
    (
      select count(*)
      from public.university_memberships as membership
      where membership.university_id = university.id
        and membership.status = 'active'
    )
  from public.universities as university
  where university.status = 'published'
  order by lower(university.name), university.id;
$function$;

create function public.get_public_university(p_slug text)
returns table (
  university_id text,
  name text,
  slug text,
  logo_path text,
  cover_path text,
  city text,
  description text,
  website text,
  social_links jsonb,
  slogan text,
  theme_id text,
  member_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    university.id,
    university.name,
    university.slug,
    university.logo_path,
    university.cover_path,
    university.city,
    university.description,
    university.website,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'platform', link.value ->> 'platform',
          'url', link.value ->> 'url'
        )
        order by link.ordinality
      )
      from jsonb_array_elements(university.social_links)
        with ordinality as link(value, ordinality)
      where jsonb_typeof(link.value) = 'object'
        and char_length(btrim(coalesce(link.value ->> 'platform', ''))) between 1 and 30
        and char_length(coalesce(link.value ->> 'url', '')) <= 500
        and (link.value ->> 'url') ~* '^https?://'
    ), '[]'::jsonb),
    settings.slogan,
    settings.theme_id,
    (
      select count(*)
      from public.university_memberships as membership
      where membership.university_id = university.id
        and membership.status = 'active'
    )
  from public.universities as university
  left join public.university_settings as settings
    on settings.university_id = university.id
  where lower(university.slug) = lower(p_slug)
    and university.status = 'published';
$function$;

create function public.list_public_teams()
returns table (
  team_id text,
  name text,
  tag text,
  description text,
  logo_path text,
  game_id text,
  game_name text,
  university_id text,
  university_name text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    team.id,
    team.name,
    team.tag,
    team.description,
    team.logo_path,
    team.game_id,
    game.name,
    university.id,
    university.name
  from public.teams as team
  join public.games as game on game.id = team.game_id
  left join public.universities as university on university.id = team.university_id
  where team.visibility = 'public'
    and team.status = 'published'
    and team.archived_at is null
    and game.is_active
    and (university.id is null or university.status = 'published')
  order by lower(team.name), team.id;
$function$;

create function public.get_public_team(p_team_id text)
returns table (
  team_id text,
  name text,
  tag text,
  description text,
  logo_path text,
  game_id text,
  game_name text,
  university_id text,
  university_name text,
  active_member_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    team.id,
    team.name,
    team.tag,
    team.description,
    team.logo_path,
    team.game_id,
    game.name,
    university.id,
    university.name,
    (
      select count(*)
      from public.team_memberships as membership
      join public.profiles as profile on profile.id = membership.profile_id
      where membership.team_id = team.id
        and membership.status = 'active'
        and profile.status = 'active'
        and profile.deleted_at is null
    )
  from public.teams as team
  join public.games as game on game.id = team.game_id
  left join public.universities as university on university.id = team.university_id
  where team.id = p_team_id
    and team.visibility = 'public'
    and team.status = 'published'
    and team.archived_at is null
    and game.is_active
    and (university.id is null or university.status = 'published');
$function$;

create function public.list_public_tournaments()
returns table (
  tournament_id text,
  name text,
  description text,
  banner_path text,
  scope text,
  university_id text,
  university_name text,
  game_id text,
  game_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  participation_mode text,
  max_entries integer,
  approved_entry_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    tournament.id,
    tournament.name,
    tournament.description,
    tournament.banner_path,
    tournament.scope,
    university.id,
    university.name,
    game.id,
    game.name,
    tournament.starts_at,
    tournament.ends_at,
    tournament.status,
    tournament.participation_mode,
    tournament.max_entries,
    (
      select count(*)
      from public.tournament_participants as entry
      where entry.tournament_id = tournament.id
        and entry.status = 'approved'
    )
  from public.tournaments as tournament
  join public.games as game on game.id = tournament.game_id
  left join public.universities as university on university.id = tournament.university_id
  where tournament.visibility = 'public'
    and tournament.status <> 'draft'
    and tournament.status <> 'cancelled'
    and tournament.archived_at is null
    and game.is_active
    and (university.id is null or university.status = 'published')
  order by tournament.starts_at nulls last, tournament.id;
$function$;

create function public.get_public_tournament(p_tournament_id text)
returns table (
  tournament_id text,
  name text,
  description text,
  banner_path text,
  scope text,
  university_id text,
  university_name text,
  game_id text,
  game_name text,
  starts_at timestamptz,
  ends_at timestamptz,
  registration_deadline timestamptz,
  status text,
  participation_mode text,
  max_entries integer,
  rules jsonb,
  prize jsonb,
  approved_entry_count bigint
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    tournament.id,
    tournament.name,
    tournament.description,
    tournament.banner_path,
    tournament.scope,
    university.id,
    university.name,
    game.id,
    game.name,
    tournament.starts_at,
    tournament.ends_at,
    tournament.registration_deadline,
    tournament.status,
    tournament.participation_mode,
    tournament.max_entries,
    tournament.rules,
    tournament.prize,
    (
      select count(*)
      from public.tournament_participants as entry
      where entry.tournament_id = tournament.id
        and entry.status = 'approved'
    )
  from public.tournaments as tournament
  join public.games as game on game.id = tournament.game_id
  left join public.universities as university on university.id = tournament.university_id
  where tournament.id = p_tournament_id
    and tournament.visibility = 'public'
    and tournament.status <> 'draft'
    and tournament.archived_at is null
    and game.is_active
    and (university.id is null or university.status = 'published');
$function$;

create function public.list_public_events()
returns table (
  event_id text,
  title text,
  description text,
  image_path text,
  starts_at timestamptz,
  ends_at timestamptz,
  location text,
  capacity integer,
  registration_url text,
  university_id text,
  university_name text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    event.id,
    event.title,
    event.description,
    event.image_path,
    event.starts_at,
    event.ends_at,
    event.location,
    event.capacity,
    event.registration_url,
    university.id,
    university.name
  from public.events as event
  left join public.universities as university on university.id = event.university_id
  where event.visibility = 'public'
    and event.status = 'published'
    and event.archived_at is null
    and (university.id is null or university.status = 'published')
  order by event.starts_at, event.id;
$function$;

revoke all on function public.get_public_profile(text) from public, anon, authenticated;
revoke all on function public.list_public_profiles(integer, integer) from public, anon, authenticated;
revoke all on function public.list_public_universities() from public, anon, authenticated;
revoke all on function public.get_public_university(text) from public, anon, authenticated;
revoke all on function public.list_public_teams() from public, anon, authenticated;
revoke all on function public.get_public_team(text) from public, anon, authenticated;
revoke all on function public.list_public_tournaments() from public, anon, authenticated;
revoke all on function public.get_public_tournament(text) from public, anon, authenticated;
revoke all on function public.list_public_events() from public, anon, authenticated;

grant execute on function public.get_public_profile(text) to anon, authenticated;
grant execute on function public.list_public_profiles(integer, integer) to anon, authenticated;
grant execute on function public.list_public_universities() to anon, authenticated;
grant execute on function public.get_public_university(text) to anon, authenticated;
grant execute on function public.list_public_teams() to anon, authenticated;
grant execute on function public.get_public_team(text) to anon, authenticated;
grant execute on function public.list_public_tournaments() to anon, authenticated;
grant execute on function public.get_public_tournament(text) to anon, authenticated;
grant execute on function public.list_public_events() to anon, authenticated;

commit;
