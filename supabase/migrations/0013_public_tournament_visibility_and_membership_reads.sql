begin;

create or replace function public.get_public_tournament(p_tournament_id text)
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
    and tournament.status <> 'cancelled'
    and tournament.archived_at is null
    and game.is_active
    and (university.id is null or university.status = 'published');
$function$;

revoke all on function public.get_public_tournament(text) from public, anon, authenticated;
grant execute on function public.get_public_tournament(text) to anon, authenticated;

revoke all on table public.team_memberships from public, anon, authenticated;
drop policy if exists team_memberships_select_scoped on public.team_memberships;

commit;
