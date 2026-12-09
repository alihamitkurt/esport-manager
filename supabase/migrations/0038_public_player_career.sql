-- Public career summaries are derived only from confirmed results in public tournaments.
create or replace function public.get_public_player_career(p_username text)
returns table (
  matches_played bigint,
  wins bigint,
  losses bigint,
  tournaments_played bigint,
  win_rate numeric,
  achievements jsonb
)
language sql
stable
security definer
set search_path = ''
as $function$
  with target_profile as (
    select profile.id
    from public.profiles profile
    where lower(profile.username) = lower(btrim(p_username))
      and profile.status = 'active'
      and profile.is_public
      and profile.deleted_at is null
    limit 1
  ),
  player_matches as (
    select participant.id as participant_id,
      participant.tournament_id,
      result.winner_participant_id
    from target_profile target
    join public.tournament_participants participant
      on participant.profile_id = target.id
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
  ),
  totals as (
    select count(*)::bigint as played,
      count(*) filter (where winner_participant_id = participant_id)::bigint as won,
      count(*) filter (where winner_participant_id is not null and winner_participant_id <> participant_id)::bigint as lost,
      count(distinct tournament_id)::bigint as tournaments
    from player_matches
  )
  select totals.played, totals.won, totals.lost, totals.tournaments,
    case when totals.played = 0 then 0::numeric
      else round((totals.won::numeric / totals.played::numeric) * 100, 1)
    end,
    coalesce((
      select jsonb_agg(jsonb_build_object('id', achievement.id, 'title', achievement.title, 'description', achievement.description))
      from (values
        ('first_win'::text, 'İlk zafer'::text, 'İlk onaylı maç galibiyetini kazandın.'::text, totals.won >= 1),
        ('five_wins'::text, 'Beş zafer'::text, 'Beş onaylı maç galibiyetine ulaştın.'::text, totals.won >= 5),
        ('ten_matches'::text, 'Tecrübeli oyuncu'::text, 'On onaylı maçta mücadele ettin.'::text, totals.played >= 10),
        ('three_tournaments'::text, 'Turnuva müdavimi'::text, 'Üç farklı açık turnuvada yer aldın.'::text, totals.tournaments >= 3)
      ) as achievement(id,title,description,unlocked)
      where achievement.unlocked
    ), '[]'::jsonb)
  from totals
  where exists (select 1 from target_profile);
$function$;

revoke all on function public.get_public_player_career(text) from public;
grant execute on function public.get_public_player_career(text) to anon, authenticated;
