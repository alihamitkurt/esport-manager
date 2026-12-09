begin;

alter table public.profile_private
  add column if not exists university text not null default '';

create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null;

create or replace function public.save_my_player_profile(
  p_username text,
  p_avatar_url text,
  p_full_name text,
  p_university text,
  p_department text,
  p_bio text,
  p_is_public boolean,
  p_show_real_name boolean,
  p_show_university boolean,
  p_show_game_accounts boolean,
  p_show_social_links boolean,
  p_games jsonb,
  p_social_links jsonb
)
returns table(profile_id text, player_code text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_profile_id text;
  v_player_code text;
  v_username text;
  v_full_name text;
  v_university text;
  v_department text;
  v_bio text;
  v_game jsonb;
  v_social jsonb;
  v_game_name text;
  v_in_game_name text;
  v_rank text;
  v_game_id text;
  v_platform text;
  v_url text;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  v_username := pg_catalog.btrim(coalesce(p_username, ''));
  v_full_name := pg_catalog.btrim(coalesce(p_full_name, ''));
  v_university := pg_catalog.btrim(coalesce(p_university, ''));
  v_department := pg_catalog.btrim(coalesce(p_department, ''));
  v_bio := coalesce(p_bio, '');

  if v_username !~ '^[[:alnum:]_.-]{3,30}$' then
    raise exception 'Username must contain 3 to 30 valid characters'
      using errcode = '22023';
  end if;
  if pg_catalog.char_length(v_full_name) > 100
    or pg_catalog.char_length(v_university) > 120
    or pg_catalog.char_length(v_department) > 120
    or pg_catalog.char_length(v_bio) > 500 then
    raise exception 'A profile field exceeds its allowed length'
      using errcode = '22023';
  end if;
  if p_avatar_url is not null and p_avatar_url <> ''
    and (pg_catalog.char_length(p_avatar_url) > 500
      or p_avatar_url !~* '^https?://[^/?#@]+(/[^?#]*)?$') then
    raise exception 'Avatar URL must be a valid HTTP or HTTPS URL'
      using errcode = '22023';
  end if;
  if pg_catalog.jsonb_typeof(coalesce(p_games, '[]'::jsonb)) <> 'array'
    or pg_catalog.jsonb_array_length(coalesce(p_games, '[]'::jsonb)) > 8
    or pg_catalog.jsonb_typeof(coalesce(p_social_links, '[]'::jsonb)) <> 'array'
    or pg_catalog.jsonb_array_length(coalesce(p_social_links, '[]'::jsonb)) > 8 then
    raise exception 'Profile lists must be arrays with at most 8 items'
      using errcode = '22023';
  end if;

  select identity.profile_id, identity.player_code
    into v_profile_id, v_player_code
  from public.ensure_my_profile() as identity;

  update public.profiles as profile
  set username = v_username,
      nickname = coalesce(nullif(v_full_name, ''), v_username),
      avatar_path = nullif(pg_catalog.btrim(coalesce(p_avatar_url, '')), ''),
      bio = v_bio,
      is_public = coalesce(p_is_public, false),
      show_real_name = coalesce(p_show_real_name, false),
      show_university = coalesce(p_show_university, false),
      show_game_accounts = coalesce(p_show_game_accounts, false),
      show_social_links = coalesce(p_show_social_links, false),
      updated_at = pg_catalog.now()
  where profile.id = v_profile_id
    and profile.auth_user_id = v_auth_user_id
    and profile.status = 'active'
    and profile.deleted_at is null;

  if not found then
    raise exception 'Active player profile was not found'
      using errcode = 'P0001';
  end if;

  insert into public.profile_private (
    profile_id, full_name, university, department, updated_at
  )
  values (
    v_profile_id, v_full_name, v_university, v_department, pg_catalog.now()
  )
  on conflict (profile_id) do update
  set full_name = excluded.full_name,
      university = excluded.university,
      department = excluded.department,
      updated_at = pg_catalog.now();

  delete from public.profile_game_accounts as account
  where account.profile_id = v_profile_id;

  for v_game in
    select value from pg_catalog.jsonb_array_elements(coalesce(p_games, '[]'::jsonb))
  loop
    if pg_catalog.jsonb_typeof(v_game) <> 'object' then
      raise exception 'Each game account must be an object'
        using errcode = '22023';
    end if;
    v_game_name := pg_catalog.btrim(coalesce(v_game ->> 'game', ''));
    v_in_game_name := pg_catalog.btrim(coalesce(v_game ->> 'inGameName', ''));
    v_rank := pg_catalog.btrim(coalesce(v_game ->> 'rank', ''));
    if v_game_name = '' or v_in_game_name = ''
      or pg_catalog.char_length(v_game_name) > 60
      or pg_catalog.char_length(v_in_game_name) > 60
      or pg_catalog.char_length(v_rank) > 40 then
      raise exception 'Game account fields are invalid'
        using errcode = '22023';
    end if;

    select game.id into v_game_id
    from public.games as game
    where pg_catalog.lower(game.name) = pg_catalog.lower(v_game_name)
      or pg_catalog.lower(coalesce(game.short_name, '')) = pg_catalog.lower(v_game_name)
    order by case when pg_catalog.lower(game.name) = pg_catalog.lower(v_game_name) then 0 else 1 end
    limit 1;

    insert into public.profile_game_accounts (
      id, profile_id, game_id, game_name_snapshot, in_game_name, rank, is_public
    )
    values (
      'pga_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
      v_profile_id, v_game_id, v_game_name, v_in_game_name, v_rank,
      coalesce(p_is_public, false) and coalesce(p_show_game_accounts, false)
    );
  end loop;

  delete from public.profile_social_links as social
  where social.profile_id = v_profile_id;

  for v_social in
    select value from pg_catalog.jsonb_array_elements(coalesce(p_social_links, '[]'::jsonb))
  loop
    if pg_catalog.jsonb_typeof(v_social) <> 'object' then
      raise exception 'Each social link must be an object'
        using errcode = '22023';
    end if;
    v_platform := pg_catalog.btrim(coalesce(v_social ->> 'platform', ''));
    v_url := pg_catalog.btrim(coalesce(v_social ->> 'url', ''));
    if v_platform = '' or pg_catalog.char_length(v_platform) > 30
      or pg_catalog.char_length(v_url) > 300
      or v_url !~* '^https?://' then
      raise exception 'Social link fields are invalid'
        using errcode = '22023';
    end if;

    insert into public.profile_social_links (
      id, profile_id, platform, url, is_public
    )
    values (
      'psl_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
      v_profile_id, v_platform, v_url,
      coalesce(p_is_public, false) and coalesce(p_show_social_links, false)
    );
  end loop;

  return query select v_profile_id, v_player_code;
end;
$function$;

revoke all on function public.save_my_player_profile(
  text, text, text, text, text, text, boolean, boolean, boolean, boolean, boolean, jsonb, jsonb
) from public, anon;
grant execute on function public.save_my_player_profile(
  text, text, text, text, text, text, boolean, boolean, boolean, boolean, boolean, jsonb, jsonb
) to authenticated;

commit;
