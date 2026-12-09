-- Public player leaderboard derived from confirmed individual tournament results only.
create or replace function public.list_public_player_rankings(p_limit integer default 100)
returns table (
  profile_id text,
  username text,
  nickname text,
  avatar_path text,
  matches_played bigint,
  wins bigint,
  losses bigint,
  tournaments_played bigint,
  win_rate numeric
)
language sql
stable
security definer
set search_path = ''
as $function$
  with player_matches as (
    select profile.id as player_profile_id,
      profile.username as player_username,
      profile.nickname as player_nickname,
      profile.avatar_path as player_avatar,
      participant.id as participant_id,
      participant.tournament_id,
      result.winner_participant_id
    from public.profiles profile
    join public.tournament_participants participant
      on participant.profile_id = profile.id
      and participant.entry_type = 'individual'
      and participant.status = 'approved'
      and participant.archived_at is null
    join public.matches match
      on match.tournament_id = participant.tournament_id
      and (match.participant_a_id = participant.id or match.participant_b_id = participant.id)
      and match.status = 'completed'
      and match.archived_at is null
    join public.match_results result
      on result.match_id = match.id
      and result.result_status = 'confirmed'
      and result.archived_at is null
    join public.tournaments tournament
      on tournament.id = participant.tournament_id
      and tournament.visibility = 'public'
      and tournament.status not in ('draft','cancelled')
      and tournament.archived_at is null
    where profile.status = 'active'
      and profile.is_public
      and profile.deleted_at is null
  ),
  totals as (
    select player_profile_id,
      max(player_username) as player_username,
      max(player_nickname) as player_nickname,
      max(player_avatar) as player_avatar,
      count(*)::bigint as played,
      count(*) filter (where winner_participant_id = participant_id)::bigint as won,
      count(*) filter (where winner_participant_id is not null and winner_participant_id <> participant_id)::bigint as lost,
      count(distinct tournament_id)::bigint as tournaments
    from player_matches
    group by player_profile_id
  )
  select totals.player_profile_id,
    totals.player_username,
    totals.player_nickname,
    totals.player_avatar,
    totals.played,
    totals.won,
    totals.lost,
    totals.tournaments,
    round((totals.won::numeric / nullif(totals.played, 0)::numeric) * 100, 1)
  from totals
  order by totals.won desc,
    round((totals.won::numeric / nullif(totals.played, 0)::numeric) * 100, 1) desc,
    totals.played desc,
    totals.player_nickname
  limit least(greatest(coalesce(p_limit, 100), 1), 100);
$function$;

revoke all on function public.list_public_player_rankings(integer) from public;
grant execute on function public.list_public_player_rankings(integer) to anon, authenticated;
