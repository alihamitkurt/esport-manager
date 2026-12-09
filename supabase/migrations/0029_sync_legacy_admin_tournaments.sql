begin;

alter table public.tournaments
  add column if not exists legacy_owner_id uuid references auth.users(id) on delete set null,
  add column if not exists legacy_payload jsonb not null default '{}'::jsonb;

alter table public.tournaments
  drop constraint if exists tournaments_legacy_payload_object_check;
alter table public.tournaments
  add constraint tournaments_legacy_payload_object_check
  check (jsonb_typeof(legacy_payload) = 'object');

create index if not exists tournaments_legacy_owner_idx
  on public.tournaments (legacy_owner_id)
  where legacy_owner_id is not null;

create or replace function public.sync_my_legacy_tournaments(p_tournaments jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_tournament_id text;
  v_game_id text;
  v_game_name text;
  v_category text;
  v_visibility text;
  v_status text;
  v_starts_at timestamptz;
  v_saved_id text;
  v_upserted integer := 0;
  v_skipped integer := 0;
  v_archived integer := 0;
begin
  if v_user_id is null then
    raise exception 'An authenticated session is required' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.platform_roles as role_row
    where role_row.user_id = v_user_id and role_row.role in ('admin', 'super_admin')
  ) then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_tournaments) <> 'array' then
    raise exception 'Tournament payload must be an array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_tournaments) > 2000 then
    raise exception 'Tournament payload exceeds the allowed limit' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_tournaments)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Tournament records must be objects' using errcode = '22023';
    end if;

    v_tournament_id := nullif(v_item->>'id', '');
    if v_tournament_id is null or char_length(v_tournament_id) > 160 then
      raise exception 'Tournament id is missing or too long' using errcode = '22023';
    end if;

    v_game_id := nullif(v_item->>'gameId', '');
    v_game_name := nullif(v_item->'gameSnapshot'->>'name', '');
    select game.id into v_game_id
    from public.games as game
    where game.is_active
      and (game.id = coalesce(v_game_id, '') or lower(game.name) = lower(coalesce(v_game_name, '')))
    order by case when game.id = coalesce(v_item->>'gameId', '') then 0 else 1 end
    limit 1;

    if v_game_id is null then
      raise exception 'Tournament % references an unknown or inactive game', v_tournament_id
        using errcode = '23503';
    end if;

    v_category := case when v_item->>'category' = 'external' then 'external' else 'internal' end;
    v_visibility := case when v_item->>'visibility' = 'public' then 'public' else 'private' end;
    v_status := case
      when v_item->>'status' in ('draft', 'planned', 'registration_open', 'registration_closed', 'ongoing', 'completed', 'cancelled')
        then v_item->>'status'
      else 'draft'
    end;

    v_starts_at := null;
    if nullif(v_item->>'date', '') is not null then
      begin
        v_starts_at := (
          (v_item->>'date')::date
          + coalesce(nullif(v_item->>'startTime', '')::time, time '00:00')
        ) at time zone 'UTC';
      exception when others then
        raise exception 'Tournament % has an invalid date or start time', v_tournament_id
          using errcode = '22007';
      end;
    end if;

    v_saved_id := null;
    insert into public.tournaments (
      id, scope, university_id, game_id, name, description, starts_at,
      participation_mode, eligibility, prize, rules, visibility, status,
      source_kind, organizer, general_notes, created_by, legacy_owner_id,
      legacy_payload, archived_at
    )
    values (
      v_tournament_id, 'platform', null, v_game_id,
      left(coalesce(nullif(btrim(v_item->>'name'), ''), 'İsimsiz turnuva'), 160),
      coalesce(v_item->>'description', ''), v_starts_at,
      case when v_category = 'external' then 'team' else 'individual' end,
      '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, v_visibility, v_status,
      v_category, nullif(v_item->>'organizer', ''),
      coalesce(v_item->>'generalNotes', ''), v_user_id, v_user_id, v_item, null
    )
    on conflict (id) do update
      set game_id = excluded.game_id,
          name = excluded.name,
          description = excluded.description,
          starts_at = excluded.starts_at,
          participation_mode = excluded.participation_mode,
          visibility = excluded.visibility,
          status = excluded.status,
          source_kind = excluded.source_kind,
          organizer = excluded.organizer,
          general_notes = excluded.general_notes,
          legacy_payload = excluded.legacy_payload,
          archived_at = null,
          updated_at = now()
      where public.tournaments.legacy_owner_id = v_user_id
    returning id into v_saved_id;

    if v_saved_id is null then
      v_skipped := v_skipped + 1;
    else
      v_upserted := v_upserted + 1;
    end if;
  end loop;

  update public.tournaments as tournament
  set archived_at = now(), updated_at = now()
  where tournament.legacy_owner_id = v_user_id
    and tournament.archived_at is null
    and not exists (
      select 1 from jsonb_array_elements(p_tournaments) as incoming(value)
      where incoming.value->>'id' = tournament.id
    );
  get diagnostics v_archived = row_count;

  return jsonb_build_object(
    'upserted', v_upserted,
    'skipped_conflicts', v_skipped,
    'archived', v_archived
  );
end;
$function$;

revoke all on function public.sync_my_legacy_tournaments(jsonb) from public, anon;
grant execute on function public.sync_my_legacy_tournaments(jsonb) to authenticated;

commit;
