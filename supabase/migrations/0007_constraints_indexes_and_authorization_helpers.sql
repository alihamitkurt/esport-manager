begin;

alter table public.profiles
  add constraint profiles_username_length_check
    check (username is null or char_length(btrim(username)) between 3 and 30),
  add constraint profiles_status_check
    check (status in ('active', 'passive')),
  add constraint profiles_bio_length_check
    check (char_length(bio) <= 500);

alter table public.profile_private
  add constraint profile_private_custom_fields_array_check
    check (jsonb_typeof(custom_fields) = 'array');

alter table public.profile_social_links
  add constraint profile_social_links_platform_length_check
    check (char_length(btrim(platform)) between 1 and 30),
  add constraint profile_social_links_http_url_check
    check (
      char_length(url) <= 300
      and url ~* '^https?://'
    );

alter table public.games
  add constraint games_ranks_array_check check (jsonb_typeof(ranks) = 'array'),
  add constraint games_roles_array_check check (jsonb_typeof(roles) = 'array');

alter table public.universities
  add constraint universities_name_not_blank_check check (char_length(btrim(name)) > 0),
  add constraint universities_slug_not_blank_check check (char_length(btrim(slug)) > 0),
  add constraint universities_status_check
    check (status in ('draft', 'published', 'suspended', 'archived')),
  add constraint universities_website_http_check
    check (
      website is null
      or (
        char_length(website) <= 500
        and website ~* '^https?://'
      )
    ),
  add constraint universities_social_links_array_check
    check (jsonb_typeof(social_links) = 'array');

alter table public.university_settings
  add constraint university_settings_theme_check
    check (theme_id in ('bordo', 'kirmizi', 'mavi', 'lacivert', 'mor', 'yesil', 'zumrut', 'turuncu', 'altin', 'gri')),
  add constraint university_settings_win_points_check
    check (default_win_points between 0 and 1000),
  add constraint university_settings_draw_points_check
    check (default_draw_points between 0 and 1000),
  add constraint university_settings_loss_points_check
    check (default_loss_points between 0 and 1000),
  add constraint university_settings_preferences_object_check
    check (jsonb_typeof(preferences) = 'object');

alter table public.platform_roles
  add constraint platform_roles_role_check check (role = 'super_admin');

alter table public.university_memberships
  add constraint university_memberships_role_check
    check (role in ('member', 'university_admin')),
  add constraint university_memberships_status_check
    check (status in ('pending', 'active', 'rejected', 'left', 'suspended')),
  add constraint university_memberships_primary_active_check
    check (not is_primary or status = 'active');

alter table public.teams
  add constraint teams_name_not_blank_check check (char_length(btrim(name)) > 0),
  add constraint teams_visibility_check check (visibility in ('private', 'public')),
  add constraint teams_status_check check (status in ('draft', 'published', 'archived'));

alter table public.team_memberships
  add constraint team_memberships_role_check check (role in ('captain', 'member')),
  add constraint team_memberships_roster_status_check
    check (roster_status in ('starter', 'substitute')),
  add constraint team_memberships_status_check
    check (status in ('pending', 'invited', 'active', 'rejected', 'left', 'removed'));

alter table public.tournaments
  add constraint tournaments_scope_check check (scope in ('platform', 'university')),
  add constraint tournaments_scope_university_check
    check ((scope = 'platform' and university_id is null) or (scope = 'university' and university_id is not null)),
  add constraint tournaments_participation_mode_check
    check (participation_mode in ('individual', 'team')),
  add constraint tournaments_max_entries_check
    check (max_entries is null or max_entries > 0),
  add constraint tournaments_visibility_check check (visibility in ('private', 'public')),
  add constraint tournaments_status_check
    check (status in ('draft', 'planned', 'registration_open', 'registration_closed', 'ongoing', 'completed', 'cancelled')),
  add constraint tournaments_source_kind_check check (source_kind in ('internal', 'external')),
  add constraint tournaments_date_order_check
    check (starts_at is null or ends_at is null or ends_at >= starts_at),
  add constraint tournaments_rules_object_check check (jsonb_typeof(rules) = 'object'),
  add constraint tournaments_eligibility_object_check check (jsonb_typeof(eligibility) = 'object'),
  add constraint tournaments_prize_object_check check (jsonb_typeof(prize) = 'object');

alter table public.tournament_participants
  add constraint tournament_participants_entry_type_check
    check (entry_type in ('individual', 'team')),
  add constraint tournament_participants_entry_reference_check
    check (
      (entry_type = 'individual' and profile_id is not null and team_id is null)
      or (entry_type = 'team' and team_id is not null and profile_id is null)
    ),
  add constraint tournament_participants_status_check
    check (status in ('pending', 'approved', 'rejected', 'withdrawn', 'disqualified')),
  add constraint tournament_participants_snapshot_object_check
    check (jsonb_typeof(entry_snapshot) = 'object'),
  add constraint tournament_participants_tournament_id_unique
    unique (tournament_id, id);

alter table public.matches
  add constraint matches_tournament_id_unique unique (tournament_id, id),
  add constraint matches_status_check
    check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  add constraint matches_best_of_check
    check (best_of is null or best_of in ('Bo1', 'Bo3', 'Bo5')),
  add constraint matches_round_index_check
    check (round_index is null or round_index >= 0),
  add constraint matches_order_check check (match_order >= 0),
  add constraint matches_has_participant_check
    check (participant_a_id is not null or participant_b_id is not null),
  add constraint matches_distinct_participants_check
    check (participant_a_id is null or participant_b_id is null or participant_a_id <> participant_b_id),
  add constraint matches_participant_a_same_tournament_fk
    foreign key (tournament_id, participant_a_id)
    references public.tournament_participants (tournament_id, id)
    match simple on delete restrict,
  add constraint matches_participant_b_same_tournament_fk
    foreign key (tournament_id, participant_b_id)
    references public.tournament_participants (tournament_id, id)
    match simple on delete restrict;

alter table public.match_results
  add constraint match_results_score_a_check check (score_a is null or score_a >= 0),
  add constraint match_results_score_b_check check (score_b is null or score_b >= 0),
  add constraint match_results_status_check
    check (result_status in ('pending', 'confirmed', 'disputed'));

alter table public.external_tournament_results
  add constraint external_tournament_results_snapshot_object_check
    check (jsonb_typeof(source_snapshot) = 'object'),
  add constraint external_tournament_results_participant_same_tournament_fk
    foreign key (tournament_id, participant_id)
    references public.tournament_participants (tournament_id, id)
    match simple on delete restrict;

alter table public.events
  add constraint events_visibility_check check (visibility in ('private', 'public')),
  add constraint events_status_check check (status in ('draft', 'published', 'cancelled', 'completed')),
  add constraint events_date_order_check check (ends_at >= starts_at),
  add constraint events_capacity_check check (capacity is null or capacity > 0),
  add constraint events_registration_url_http_check
    check (
      registration_url is null
      or (
        char_length(registration_url) <= 500
        and registration_url ~* '^https?://'
      )
    );

alter table public.event_participants
  add constraint event_participants_status_check
    check (status in ('registered', 'cancelled', 'attended', 'no_show'));

alter table public.notifications
  add constraint notifications_payload_object_check
    check (jsonb_typeof(payload) = 'object');

alter table public.reports
  add constraint reports_target_type_check
    check (target_type in ('profile', 'team', 'tournament', 'event')),
  add constraint reports_exactly_one_target_check
    check (num_nonnulls(profile_id, team_id, tournament_id, event_id) = 1),
  add constraint reports_target_matches_type_check
    check (
      (target_type = 'profile' and profile_id is not null and team_id is null and tournament_id is null and event_id is null)
      or (target_type = 'team' and profile_id is null and team_id is not null and tournament_id is null and event_id is null)
      or (target_type = 'tournament' and profile_id is null and team_id is null and tournament_id is not null and event_id is null)
      or (target_type = 'event' and profile_id is null and team_id is null and tournament_id is null and event_id is not null)
    ),
  add constraint reports_status_check
    check (status in ('pending', 'reviewing', 'resolved', 'rejected')),
  add constraint reports_target_snapshot_object_check
    check (jsonb_typeof(target_snapshot) = 'object');

alter table public.audit_logs
  add constraint audit_logs_metadata_object_check
    check (jsonb_typeof(metadata) = 'object');

alter table public.reports
  add constraint reports_profile_fk foreign key (profile_id)
    references public.profiles (id) on delete restrict,
  add constraint reports_team_fk foreign key (team_id)
    references public.teams (id) on delete restrict,
  add constraint reports_tournament_fk foreign key (tournament_id)
    references public.tournaments (id) on delete restrict,
  add constraint reports_event_fk foreign key (event_id)
    references public.events (id) on delete restrict;

create unique index profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null and btrim(username) <> '';
create unique index universities_slug_lower_unique on public.universities (lower(slug));
create unique index games_name_lower_unique on public.games (lower(name));
create index games_active_name_idx on public.games (name) where is_active;
create index profile_game_accounts_profile_idx on public.profile_game_accounts (profile_id);
create index profile_game_accounts_game_idx on public.profile_game_accounts (game_id);
create index profile_game_accounts_public_idx on public.profile_game_accounts (profile_id) where is_public;
create index profile_social_links_profile_idx on public.profile_social_links (profile_id);
create index profile_social_links_public_idx on public.profile_social_links (profile_id) where is_public;
create index universities_public_idx on public.universities (status, slug);
create index university_memberships_user_status_idx on public.university_memberships (user_id, status);
create index university_memberships_university_status_idx on public.university_memberships (university_id, status);
create unique index university_memberships_single_primary_active_idx
  on public.university_memberships (user_id)
  where status = 'active' and is_primary;
create unique index teams_university_game_name_lower_unique
  on public.teams (university_id, game_id, lower(name))
  where university_id is not null and status <> 'archived';
create unique index teams_platform_game_name_lower_unique
  on public.teams (game_id, lower(name))
  where university_id is null and status <> 'archived';
create index teams_public_idx on public.teams (status, game_id, name)
  where visibility = 'public' and status = 'published';
create index teams_university_status_idx on public.teams (university_id, status);
create index team_memberships_profile_status_idx on public.team_memberships (profile_id, status);
create unique index team_memberships_one_active_captain_idx
  on public.team_memberships (team_id)
  where role = 'captain' and status = 'active';
create index tournaments_public_idx on public.tournaments (status, starts_at)
  where visibility = 'public' and status = 'published';
create index tournaments_university_status_idx on public.tournaments (university_id, status, starts_at);
create index tournaments_game_status_idx on public.tournaments (game_id, status);
create index tournament_participants_tournament_status_idx
  on public.tournament_participants (tournament_id, status);
create unique index tournament_participants_active_profile_unique
  on public.tournament_participants (tournament_id, profile_id)
  where entry_type = 'individual' and status in ('pending', 'approved');
create unique index tournament_participants_active_team_unique
  on public.tournament_participants (tournament_id, team_id)
  where entry_type = 'team' and status in ('pending', 'approved');
create unique index matches_tournament_round_order_unique
  on public.matches (tournament_id, round_index, match_order);
create index matches_tournament_status_idx on public.matches (tournament_id, status);
create index external_tournament_results_tournament_idx
  on public.external_tournament_results (tournament_id);
create index events_public_idx on public.events (starts_at)
  where visibility = 'public' and status = 'published';
create index events_university_status_idx on public.events (university_id, status, starts_at);
create index event_participants_user_status_idx on public.event_participants (user_id, status);
create index notifications_user_read_created_idx
  on public.notifications (user_id, read_at, created_at desc);
create index reports_status_created_idx on public.reports (status, created_at desc);
create index reports_assignee_status_idx on public.reports (assignee_id, status);
create index audit_logs_university_created_idx on public.audit_logs (university_id, created_at desc);
create index audit_logs_actor_created_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index legacy_id_map_batch_idx on public.legacy_id_map (import_batch);

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.platform_roles as role_row
    where role_row.user_id = auth.uid()
      and role_row.role = 'super_admin'
  );
$function$;

create or replace function public.is_university_admin(target_university_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.university_memberships as membership
    where membership.university_id = target_university_id
      and membership.user_id = auth.uid()
      and membership.role = 'university_admin'
      and membership.status = 'active'
  );
$function$;

create or replace function public.is_team_captain(target_team_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = target_team_id
      and membership.role = 'captain'
      and membership.status = 'active'
      and profile.auth_user_id = auth.uid()
      and profile.status = 'active'
      and profile.deleted_at is null
  );
$function$;

create or replace function public.is_active_team_member(target_team_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.team_memberships as membership
    join public.profiles as profile on profile.id = membership.profile_id
    where membership.team_id = target_team_id
      and membership.status = 'active'
      and profile.auth_user_id = auth.uid()
      and profile.status = 'active'
      and profile.deleted_at is null
  );
$function$;

create or replace function public.can_manage_team(target_team_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.teams as team
    where team.id = target_team_id
      and (
        public.is_super_admin()
        or (
          team.university_id is not null
          and public.is_university_admin(team.university_id)
        )
      )
  );
$function$;

create or replace function public.can_manage_tournament(target_tournament_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.tournaments as tournament
    where tournament.id = target_tournament_id
      and (
        public.is_super_admin()
        or (
          tournament.scope = 'university'
          and public.is_university_admin(tournament.university_id)
        )
      )
  );
$function$;

create or replace function public.can_manage_event(target_event_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.events as event
    where event.id = target_event_id
      and (
        public.is_super_admin()
        or (
          event.university_id is not null
          and public.is_university_admin(event.university_id)
        )
      )
  );
$function$;

create or replace function public.can_moderate_report(
  target_type text,
  target_profile_id text,
  target_team_id text,
  target_tournament_id text,
  target_event_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select case target_type
    when 'team' then exists (
      select 1 from public.teams as team
      where team.id = target_team_id
        and team.university_id is not null
        and public.is_university_admin(team.university_id)
    )
    when 'tournament' then exists (
      select 1 from public.tournaments as tournament
      where tournament.id = target_tournament_id
        and tournament.university_id is not null
        and public.is_university_admin(tournament.university_id)
    )
    when 'event' then exists (
      select 1 from public.events as event
      where event.id = target_event_id
        and event.university_id is not null
        and public.is_university_admin(event.university_id)
    )
    when 'profile' then exists (
      select 1
      from public.profiles as profile
      join public.university_memberships as membership
        on membership.user_id = profile.auth_user_id
      where profile.id = target_profile_id
        and membership.status = 'active'
        and public.is_university_admin(membership.university_id)
    )
    else false
  end;
$function$;

create or replace function public.can_manage_media(target_kind text, target_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select case target_kind
    when 'university' then exists (
      select 1 from public.universities as university
      where university.id = target_id
        and (public.is_super_admin() or public.is_university_admin(university.id))
    )
    when 'team' then public.can_manage_team(target_id) or public.is_team_captain(target_id)
    when 'tournament' then public.can_manage_tournament(target_id)
    when 'event' then public.can_manage_event(target_id)
    else false
  end;
$function$;

create or replace function public.can_upload_public_media(target_kind text, target_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select case target_kind
    when 'university' then exists (
      select 1 from public.universities as university
      where university.id = target_id
        and university.status = 'published'
        and (public.is_super_admin() or public.is_university_admin(university.id))
    )
    when 'team' then exists (
      select 1 from public.teams as team
      where team.id = target_id
        and team.visibility = 'public'
        and team.status = 'published'
        and team.archived_at is null
        and (public.can_manage_team(team.id) or public.is_team_captain(team.id))
    )
    when 'tournament' then exists (
      select 1 from public.tournaments as tournament
      where tournament.id = target_id
        and tournament.visibility = 'public'
        and tournament.status <> 'draft'
        and tournament.status <> 'cancelled'
        and tournament.archived_at is null
        and public.can_manage_tournament(tournament.id)
    )
    when 'event' then exists (
      select 1 from public.events as event
      where event.id = target_id
        and event.visibility = 'public'
        and event.status = 'published'
        and event.archived_at is null
        and public.can_manage_event(event.id)
    )
    else false
  end;
$function$;

revoke all on function public.is_super_admin() from public, anon, authenticated;
revoke all on function public.is_university_admin(text) from public, anon, authenticated;
revoke all on function public.is_team_captain(text) from public, anon, authenticated;
revoke all on function public.is_active_team_member(text) from public, anon, authenticated;
revoke all on function public.can_manage_team(text) from public, anon, authenticated;
revoke all on function public.can_manage_tournament(text) from public, anon, authenticated;
revoke all on function public.can_manage_event(text) from public, anon, authenticated;
revoke all on function public.can_moderate_report(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.can_manage_media(text, text) from public, anon, authenticated;
revoke all on function public.can_upload_public_media(text, text) from public, anon, authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.is_university_admin(text) to authenticated;
grant execute on function public.is_team_captain(text) to authenticated;
grant execute on function public.is_active_team_member(text) to authenticated;
grant execute on function public.can_manage_team(text) to authenticated;
grant execute on function public.can_manage_tournament(text) to authenticated;
grant execute on function public.can_manage_event(text) to authenticated;
grant execute on function public.can_moderate_report(text, text, text, text, text) to authenticated;
grant execute on function public.can_manage_media(text, text) to authenticated;
grant execute on function public.can_upload_public_media(text, text) to authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$function$;

revoke all on function public.touch_updated_at() from public, anon, authenticated;

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger profile_private_touch_updated_at before update on public.profile_private
  for each row execute function public.touch_updated_at();
create trigger games_touch_updated_at before update on public.games
  for each row execute function public.touch_updated_at();
create trigger profile_game_accounts_touch_updated_at before update on public.profile_game_accounts
  for each row execute function public.touch_updated_at();
create trigger profile_social_links_touch_updated_at before update on public.profile_social_links
  for each row execute function public.touch_updated_at();
create trigger universities_touch_updated_at before update on public.universities
  for each row execute function public.touch_updated_at();
create trigger university_settings_touch_updated_at before update on public.university_settings
  for each row execute function public.touch_updated_at();
create trigger teams_touch_updated_at before update on public.teams
  for each row execute function public.touch_updated_at();
create trigger team_memberships_touch_updated_at before update on public.team_memberships
  for each row execute function public.touch_updated_at();
create trigger tournaments_touch_updated_at before update on public.tournaments
  for each row execute function public.touch_updated_at();
create trigger tournament_participants_touch_updated_at before update on public.tournament_participants
  for each row execute function public.touch_updated_at();
create trigger matches_touch_updated_at before update on public.matches
  for each row execute function public.touch_updated_at();
create trigger match_results_touch_updated_at before update on public.match_results
  for each row execute function public.touch_updated_at();
create trigger events_touch_updated_at before update on public.events
  for each row execute function public.touch_updated_at();
create trigger event_participants_touch_updated_at before update on public.event_participants
  for each row execute function public.touch_updated_at();
create trigger reports_touch_updated_at before update on public.reports
  for each row execute function public.touch_updated_at();

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception 'audit_logs is append-only';
end;
$function$;

revoke all on function public.prevent_audit_log_mutation() from public, anon, authenticated;

create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

create or replace function public.assert_team_has_active_captain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_team_ids text[];
  target_team_id text;
begin
  if tg_table_name = 'teams' then
    if tg_op = 'INSERT' then
      target_team_ids := array[new.id];
    elsif tg_op = 'DELETE' then
      target_team_ids := array[old.id];
    else
      target_team_ids := array[old.id, new.id];
    end if;
  else
    if tg_op = 'INSERT' then
      target_team_ids := array[new.team_id];
    elsif tg_op = 'DELETE' then
      target_team_ids := array[old.team_id];
    else
      target_team_ids := array[old.team_id, new.team_id];
    end if;
  end if;

  foreach target_team_id in array target_team_ids loop
    if target_team_id is null or not exists (
      select 1 from public.teams as team where team.id = target_team_id
    ) then
      continue;
    end if;

    if not exists (
      select 1
      from public.team_memberships as membership
      where membership.team_id = target_team_id
        and membership.role = 'captain'
        and membership.status = 'active'
    ) then
      raise exception 'Every team must have an active captain at transaction end'
        using errcode = '23514';
    end if;
  end loop;

  return null;
end;
$function$;

revoke all on function public.assert_team_has_active_captain() from public, anon, authenticated;

create constraint trigger teams_require_active_captain
  after insert or update or delete on public.teams
  deferrable initially deferred
  for each row execute function public.assert_team_has_active_captain();
create constraint trigger memberships_require_active_captain
  after insert or update or delete on public.team_memberships
  deferrable initially deferred
  for each row execute function public.assert_team_has_active_captain();

create or replace function public.assert_match_winner_is_a_side()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_match_id text;
  side_a text;
  side_b text;
  winner text;
begin
  if tg_table_name = 'matches' then
    target_match_id := coalesce(new.id, old.id);
  else
    target_match_id := coalesce(new.match_id, old.match_id);
  end if;

  select result.winner_participant_id, match.participant_a_id, match.participant_b_id
    into winner, side_a, side_b
  from public.matches as match
  join public.match_results as result on result.match_id = match.id
  where match.id = target_match_id;

  if not found or winner is null then
    return null;
  end if;

  if winner is distinct from side_a and winner is distinct from side_b then
    raise exception 'Match winner must be one of the match participants'
      using errcode = '23514';
  end if;

  return null;
end;
$function$;

revoke all on function public.assert_match_winner_is_a_side() from public, anon, authenticated;

create constraint trigger match_results_winner_matches_sides
  after insert or update or delete on public.match_results
  deferrable initially deferred
  for each row execute function public.assert_match_winner_is_a_side();
create constraint trigger matches_winner_matches_sides
  after insert or update or delete on public.matches
  deferrable initially deferred
  for each row execute function public.assert_match_winner_is_a_side();

commit;
