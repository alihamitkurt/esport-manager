create or replace function public.get_public_tournament_competition(p_tournament_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', team.id,
        'name', team.name,
        'roster_count', (
          select count(*) from public.tournament_team_members member
          where member.tournament_team_id=team.id and member.archived_at is null
        )
      ) order by team.name)
      from public.tournament_teams team
      where team.tournament_id=tournament.id and team.archived_at is null
    ),'[]'::jsonb),
    'fixtures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', match.id,
        'round_label', match.round_label,
        'team_a_name', coalesce(a.entry_snapshot #>> '{team,name}',a.entry_snapshot #>> '{team,name}','Katılımcı'),
        'team_b_name', coalesce(b.entry_snapshot #>> '{team,name}',b.entry_snapshot #>> '{team,name}','Katılımcı'),
        'scheduled_at', match.scheduled_at,
        'status', match.status,
        'score_a', result.score_a,
        'score_b', result.score_b
      ) order by match.scheduled_at nulls last, match.match_order)
      from public.matches match
      left join public.tournament_participants a
        on a.id=match.participant_a_id and a.tournament_id=match.tournament_id and a.archived_at is null
      left join public.tournament_participants b
        on b.id=match.participant_b_id and b.tournament_id=match.tournament_id and b.archived_at is null
      left join public.match_results result on result.match_id=match.id and result.archived_at is null and result.result_status='confirmed'
      where match.tournament_id=tournament.id and match.archived_at is null
        and match.round_index is null and match.status<>'cancelled'
    ),'[]'::jsonb),
    'bracket', coalesce((
      select jsonb_agg(jsonb_build_object(
        'match_id', bracket.match_id,
        'round_index', bracket.round_index,
        'match_order', bracket.match_order,
        'team_a_name', coalesce(team_a.name,'Bekleniyor'),
        'team_b_name', coalesce(team_b.name,'Bekleniyor'),
        'winner_team_name', winner.name,
        'best_of', bracket.best_of,
        'status', bracket.bracket_status,
        'score_a', result.score_a,
        'score_b', result.score_b
      ) order by bracket.round_index,bracket.match_order)
      from public.tournament_bracket_matches bracket
      left join public.tournament_teams team_a
        on team_a.id=bracket.team_a_id and team_a.tournament_id=bracket.tournament_id and team_a.archived_at is null
      left join public.tournament_teams team_b
        on team_b.id=bracket.team_b_id and team_b.tournament_id=bracket.tournament_id and team_b.archived_at is null
      left join public.tournament_teams winner
        on winner.id=bracket.winner_team_id and winner.tournament_id=bracket.tournament_id and winner.archived_at is null
      left join public.match_results result on result.match_id=bracket.match_id and result.archived_at is null and result.result_status='confirmed'
      where bracket.tournament_id=tournament.id and bracket.archived_at is null
    ),'[]'::jsonb),
    'external_results', coalesce((
      select jsonb_agg(jsonb_build_object(
        'team_name', result.team_name_snapshot,
        'placement', result.placement
      ) order by result.placement)
      from public.external_tournament_results result
      where result.tournament_id=tournament.id and result.archived_at is null
    ),'[]'::jsonb)
  )
  from public.tournaments tournament
  join public.games game on game.id=tournament.game_id and game.is_active
  left join public.universities university on university.id=tournament.university_id
  where tournament.id=p_tournament_id
    and tournament.visibility='public'
    and tournament.status not in ('draft','cancelled')
    and tournament.archived_at is null
    and (university.id is null or university.status='published');
$function$;

revoke all on function public.get_public_tournament_competition(text) from public;
grant execute on function public.get_public_tournament_competition(text) to anon,authenticated;