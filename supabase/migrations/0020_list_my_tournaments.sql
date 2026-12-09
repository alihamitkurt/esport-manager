begin;

create or replace function public.list_my_tournaments()
returns table (
  tournament_id text,
  tournament_name text,
  game_name text,
  starts_at timestamptz,
  tournament_status text,
  entry_type text,
  participation_status text,
  team_name text,
  applied_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_auth_user_id uuid;
  v_profile_id text;
begin
  v_auth_user_id := auth.uid();
  if v_auth_user_id is null then
    raise exception 'An authenticated session is required'
      using errcode = '28000';
  end if;

  select identity.profile_id
    into v_profile_id
  from public.ensure_my_profile() as identity;

  if v_profile_id is null then
    raise exception 'An active player profile is required'
      using errcode = 'P0001';
  end if;

  return query
  select
    tournament.id,
    tournament.name,
    coalesce(game.name, 'Oyun bilgisi yok'),
    tournament.starts_at,
    tournament.status,
    participant.entry_type,
    participant.status,
    team.name,
    participant.applied_at
  from public.tournament_participants as participant
  join public.tournaments as tournament
    on tournament.id = participant.tournament_id
  left join public.games as game
    on game.id = tournament.game_id
  left join public.teams as team
    on team.id = participant.team_id
  where (
    participant.entry_type = 'individual'
    and participant.profile_id = v_profile_id
  ) or (
    participant.entry_type = 'team'
    and exists (
      select 1
      from public.team_memberships as membership
      where membership.team_id = participant.team_id
        and membership.profile_id = v_profile_id
        and membership.status = 'active'
    )
  )
  order by
    case
      when tournament.starts_at is not null and tournament.starts_at >= pg_catalog.now() then 0
      else 1
    end,
    tournament.starts_at asc nulls last,
    participant.applied_at desc;
end;
$function$;

revoke all on function public.list_my_tournaments() from public, anon;
grant execute on function public.list_my_tournaments() to authenticated;

commit;
