begin;

create table if not exists public.tournament_teams (
  id text primary key,
  tournament_id text not null references public.tournaments(id) on delete restrict,
  legacy_owner_id uuid not null references auth.users(id) on delete cascade,
  club_team_id text,
  name text not null,
  description text not null default '',
  notes text not null default '',
  captain_legacy_player_id text,
  team_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists tournament_teams_tournament_idx
  on public.tournament_teams(tournament_id) where archived_at is null;

create table if not exists public.tournament_team_members (
  id text primary key,
  tournament_team_id text not null references public.tournament_teams(id) on delete restrict,
  tournament_id text not null references public.tournaments(id) on delete restrict,
  legacy_owner_id uuid not null references auth.users(id) on delete cascade,
  legacy_player_id text not null,
  roster_status text not null check (roster_status in ('starter','substitute')),
  is_captain boolean not null default false,
  player_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique(tournament_team_id, legacy_player_id)
);

create index if not exists tournament_team_members_team_idx
  on public.tournament_team_members(tournament_team_id) where archived_at is null;

create table if not exists public.tournament_bracket_matches (
  match_id text primary key references public.matches(id) on delete restrict,
  tournament_id text not null references public.tournaments(id) on delete restrict,
  legacy_owner_id uuid not null references auth.users(id) on delete cascade,
  round_index integer not null check (round_index >= 0),
  match_order integer not null check (match_order >= 0),
  team_a_id text,
  team_b_id text,
  winner_team_id text,
  best_of text not null check (best_of in ('Bo1','Bo3','Bo5')),
  bracket_status text not null check (bracket_status in ('pending','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create index if not exists tournament_bracket_round_idx
  on public.tournament_bracket_matches(tournament_id, round_index, match_order)
  where archived_at is null;

alter table public.tournament_participants
  add column if not exists legacy_owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists legacy_managed boolean not null default false,
  add column if not exists archived_at timestamptz;

alter table public.matches
  add column if not exists legacy_owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists legacy_managed boolean not null default false,
  add column if not exists archived_at timestamptz;

alter table public.match_results
  add column if not exists legacy_owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists legacy_managed boolean not null default false,
  add column if not exists archived_at timestamptz;

alter table public.external_tournament_results
  add column if not exists legacy_owner_id uuid references auth.users(id) on delete cascade,
  add column if not exists legacy_managed boolean not null default false,
  add column if not exists archived_at timestamptz;

alter table public.tournament_teams enable row level security;
alter table public.tournament_team_members enable row level security;
alter table public.tournament_bracket_matches enable row level security;

revoke all on public.tournament_teams from public, anon, authenticated;
revoke all on public.tournament_team_members from public, anon, authenticated;
revoke all on public.tournament_bracket_matches from public, anon, authenticated;

revoke all on public.tournament_participants from public, anon, authenticated;
revoke all on public.matches from public, anon, authenticated;
revoke all on public.match_results from public, anon, authenticated;
revoke all on public.external_tournament_results from public, anon, authenticated;

create or replace function public.sync_my_legacy_tournaments(p_tournaments jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_child jsonb;
  v_member jsonb;
  v_tournament_id text;
  v_game_id text;
  v_game_name text;
  v_category text;
  v_visibility text;
  v_status text;
  v_starts_at timestamptz;
  v_saved_id text;
  v_rows integer;
  v_upserted integer := 0;
  v_skipped integer := 0;
  v_archived integer := 0;
  v_child_count integer := 0;
  v_match_order integer;
  v_scheduled_at timestamptz;
  v_score_a integer;
  v_score_b integer;
  v_participant_a text;
  v_participant_b text;
  v_team_id text;
  v_member_id text;
  v_entry_snapshot jsonb;
begin
  if v_user_id is null then
    raise exception 'An authenticated session is required' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.platform_roles as role_row
    where role_row.user_id = v_user_id and role_row.role in ('admin','super_admin')
  ) then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_tournaments) <> 'array' or jsonb_array_length(p_tournaments) > 2000 then
    raise exception 'Tournament payload must be an array with at most 2000 records' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_tournaments)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Tournament records must be objects' using errcode = '22023';
    end if;

    v_tournament_id := nullif(v_item->>'id','');
    if v_tournament_id is null or char_length(v_tournament_id) > 160 then
      raise exception 'Tournament id is missing or too long' using errcode = '22023';
    end if;

    v_game_id := nullif(v_item->>'gameId','');
    v_game_name := nullif(v_item->'gameSnapshot'->>'name','');
    select game.id into v_game_id
    from public.games as game
    where game.is_active
      and (game.id = coalesce(v_game_id,'') or lower(game.name) = lower(coalesce(v_game_name,'')))
    order by case when game.id = coalesce(v_item->>'gameId','') then 0 else 1 end
    limit 1;

    if v_game_id is null then
      raise exception 'Tournament % references an unknown or inactive game',v_tournament_id using errcode = '23503';
    end if;

    v_category := case when v_item->>'category' = 'external' then 'external' else 'internal' end;
    v_visibility := case when v_item->>'visibility' = 'public' then 'public' else 'private' end;
    v_status := case
      when v_item->>'status' in ('draft','planned','registration_open','registration_closed','ongoing','completed','cancelled')
        then v_item->>'status'
      else 'draft'
    end;

    v_starts_at := null;
    if nullif(v_item->>'date','') is not null then
      begin
        v_starts_at := ((v_item->>'date')::date + coalesce(nullif(v_item->>'startTime','')::time,time '00:00')) at time zone 'UTC';
      exception when others then
        raise exception 'Tournament % has an invalid date or start time',v_tournament_id using errcode = '22007';
      end;
    end if;

    v_saved_id := null;
    insert into public.tournaments (
      id,scope,university_id,game_id,name,description,starts_at,
      participation_mode,eligibility,prize,rules,visibility,status,
      source_kind,organizer,general_notes,created_by,legacy_owner_id,legacy_payload,archived_at
    )
    values (
      v_tournament_id,'platform',null,v_game_id,
      left(coalesce(nullif(btrim(v_item->>'name'),''),'İsimsiz turnuva'),160),
      coalesce(v_item->>'description',''),v_starts_at,
      case when v_category='external' then 'team' else 'individual' end,
      '{}'::jsonb,'{}'::jsonb,'{}'::jsonb,v_visibility,v_status,
      v_category,nullif(v_item->>'organizer',''),coalesce(v_item->>'generalNotes',''),
      v_user_id,v_user_id,v_item,null
    )
    on conflict(id) do update
      set game_id=excluded.game_id,name=excluded.name,description=excluded.description,
          starts_at=excluded.starts_at,participation_mode=excluded.participation_mode,
          visibility=excluded.visibility,status=excluded.status,source_kind=excluded.source_kind,
          organizer=excluded.organizer,general_notes=excluded.general_notes,
          legacy_payload=excluded.legacy_payload,archived_at=null,updated_at=now()
      where public.tournaments.legacy_owner_id=v_user_id
    returning id into v_saved_id;

    if v_saved_id is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    v_upserted := v_upserted + 1;

    -- Individual participants and their historical player snapshots.
    for v_child in
      select value from jsonb_array_elements(
        case when jsonb_typeof(v_item->'participants')='array' then v_item->'participants' else '[]'::jsonb end
      )
    loop
      if nullif(v_child->>'id','') is null then
        raise exception 'Tournament % contains a participant without an id',v_tournament_id using errcode='22023';
      end if;
      insert into public.tournament_participants(
        id,tournament_id,entry_type,profile_id,team_id,status,applied_at,entry_snapshot,
        legacy_owner_id,legacy_managed,archived_at
      )
      values(
        v_child->>'id',v_tournament_id,'individual',null,null,'approved',
        coalesce(nullif(v_child->>'addedAt','')::timestamptz,now()),v_child,
        v_user_id,true,null
      )
      on conflict(id) do update set
        tournament_id=excluded.tournament_id,entry_type=excluded.entry_type,
        status=excluded.status,applied_at=excluded.applied_at,entry_snapshot=excluded.entry_snapshot,
        legacy_owner_id=excluded.legacy_owner_id,legacy_managed=true,archived_at=null,updated_at=now()
      where public.tournament_participants.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Participant id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;
      v_child_count := v_child_count + 1;
    end loop;

    -- Tournament-specific team snapshots. These do not overwrite global club teams.
    for v_child in
      select value from jsonb_array_elements(
        case when jsonb_typeof(v_item->'teams')='array' then v_item->'teams' else '[]'::jsonb end
      )
    loop
      v_team_id := nullif(v_child->>'id','');
      if v_team_id is null then
        raise exception 'Tournament % contains a team without an id',v_tournament_id using errcode='22023';
      end if;

      insert into public.tournament_teams(
        id,tournament_id,legacy_owner_id,club_team_id,name,description,notes,
        captain_legacy_player_id,team_snapshot,created_at,updated_at,archived_at
      )
      values(
        v_team_id,v_tournament_id,v_user_id,nullif(v_child->>'clubTeamId',''),
        left(coalesce(nullif(btrim(v_child->>'name'),''),'İsimsiz takım'),120),
        coalesce(v_child->>'description',''),coalesce(v_child->>'notes',''),
        nullif(v_child->>'captainPlayerId',''),v_child,
        coalesce(nullif(v_child->>'createdAt','')::timestamptz,now()),
        coalesce(nullif(v_child->>'updatedAt','')::timestamptz,now()),null
      )
      on conflict(id) do update set
        tournament_id=excluded.tournament_id,club_team_id=excluded.club_team_id,
        name=excluded.name,description=excluded.description,notes=excluded.notes,
        captain_legacy_player_id=excluded.captain_legacy_player_id,
        team_snapshot=excluded.team_snapshot,updated_at=excluded.updated_at,archived_at=null
      where public.tournament_teams.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Tournament team id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;

      -- Create a stable team entry for match/bracket references.
      v_entry_snapshot := jsonb_build_object('id',v_team_id,'name',coalesce(v_child->>'name','Takım'),'team',v_child);
      insert into public.tournament_participants(
        id,tournament_id,entry_type,profile_id,team_id,status,applied_at,entry_snapshot,
        legacy_owner_id,legacy_managed,archived_at
      )
      values('team-entry:'||v_team_id,v_tournament_id,'team',null,null,'approved',
        coalesce(nullif(v_child->>'createdAt','')::timestamptz,now()),v_entry_snapshot,v_user_id,true,null)
      on conflict(id) do update set
        tournament_id=excluded.tournament_id,entry_type='team',status='approved',
        applied_at=excluded.applied_at,entry_snapshot=excluded.entry_snapshot,
        legacy_owner_id=v_user_id,legacy_managed=true,archived_at=null,updated_at=now()
      where public.tournament_participants.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Team participant id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;

      update public.tournament_team_members
      set archived_at=now(),updated_at=now()
      where tournament_team_id=v_team_id and legacy_owner_id=v_user_id and archived_at is null;

      for v_member in
        select jsonb_build_object('player_id',value,'roster_status','starter')
        from jsonb_array_elements_text(case when jsonb_typeof(v_child->'starters')='array' then v_child->'starters' else '[]'::jsonb end)
        union all
        select jsonb_build_object('player_id',value,'roster_status','substitute')
        from jsonb_array_elements_text(case when jsonb_typeof(v_child->'substitutes')='array' then v_child->'substitutes' else '[]'::jsonb end)
      loop
        v_member_id := v_team_id||':'||v_member->>'player_id';
        insert into public.tournament_team_members(
          id,tournament_team_id,tournament_id,legacy_owner_id,legacy_player_id,
          roster_status,is_captain,player_snapshot,archived_at
        )
        values(
          v_member_id,v_team_id,v_tournament_id,v_user_id,v_member->>'player_id',
          v_member->>'roster_status',(v_child->>'captainPlayerId')=v_member->>'player_id',
          coalesce((select p->'playerSnapshot' from jsonb_array_elements(
            case when jsonb_typeof(v_item->'participants')='array' then v_item->'participants' else '[]'::jsonb end
          ) p where p->>'playerId'=v_member->>'player_id' limit 1),'{}'::jsonb),null
        )
        on conflict(id) do update set
          tournament_team_id=excluded.tournament_team_id,tournament_id=excluded.tournament_id,
          roster_status=excluded.roster_status,is_captain=excluded.is_captain,
          player_snapshot=excluded.player_snapshot,updated_at=now(),archived_at=null
        where public.tournament_team_members.legacy_owner_id=v_user_id
        returning id into v_saved_id;
        if v_saved_id is null then
          raise exception 'Tournament team member id conflict in tournament %',v_tournament_id using errcode='23505';
        end if;
      end loop;
    end loop;

    -- Fixture matches and their scores.
    v_match_order := 0;
    for v_child in
      select value from jsonb_array_elements(
        case when jsonb_typeof(v_item->'matches')='array' then v_item->'matches' else '[]'::jsonb end
      )
    loop
      v_match_order := v_match_order + 1;
      v_participant_a := 'team-entry:'||coalesce(v_child->>'teamAId','');
      v_participant_b := 'team-entry:'||coalesce(v_child->>'teamBId','');
      v_scheduled_at := null;
      if nullif(v_child->>'matchDate','') is not null then
        v_scheduled_at := ((v_child->>'matchDate')::date + coalesce(nullif(v_child->>'matchTime','')::time,time '00:00')) at time zone 'UTC';
      end if;
      v_score_a := nullif(v_child->>'scoreA','')::integer;
      v_score_b := nullif(v_child->>'scoreB','')::integer;

      insert into public.matches(
        id,tournament_id,round_index,round_label,match_order,participant_a_id,participant_b_id,
        scheduled_at,status,notes,created_by,legacy_owner_id,legacy_managed,archived_at
      )
      values(
        v_child->>'id',v_tournament_id,null,nullif(v_child->>'roundLabel',''),v_match_order,
        case when v_child->>'teamAId' is null then null else v_participant_a end,
        case when v_child->>'teamBId' is null then null else v_participant_b end,
        v_scheduled_at,
        case when v_child->>'status' in ('scheduled','live','completed','cancelled') then v_child->>'status' else 'scheduled' end,
        coalesce(v_child->>'notes',''),v_user_id,v_user_id,true,null
      )
      on conflict(id) do update set
        tournament_id=excluded.tournament_id,round_label=excluded.round_label,match_order=excluded.match_order,
        participant_a_id=excluded.participant_a_id,participant_b_id=excluded.participant_b_id,
        scheduled_at=excluded.scheduled_at,status=excluded.status,notes=excluded.notes,
        legacy_owner_id=v_user_id,legacy_managed=true,updated_at=now(),archived_at=null
      where public.matches.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Fixture match id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;

      if v_score_a is not null or v_score_b is not null or v_child->>'status'='completed' then
        insert into public.match_results(
          match_id,score_a,score_b,result_status,notes,updated_at,legacy_owner_id,legacy_managed,archived_at
        )
        values(
          v_child->>'id',v_score_a,v_score_b,
          case when v_child->>'status'='completed' then 'confirmed' else 'pending' end,
          coalesce(v_child->>'notes',''),now(),v_user_id,true,null
        )
        on conflict(match_id) do update set
          score_a=excluded.score_a,score_b=excluded.score_b,result_status=excluded.result_status,
          notes=excluded.notes,updated_at=now(),legacy_owner_id=v_user_id,legacy_managed=true,archived_at=null
        where public.match_results.legacy_owner_id=v_user_id
        returning match_id into v_saved_id;
        if v_saved_id is null then
          raise exception 'Fixture result conflict in tournament %',v_tournament_id using errcode='23505';
        end if;
      end if;
    end loop;

    -- Bracket rounds are first-class rows, with their own round/order metadata.
    for v_child in
      select value from jsonb_array_elements(
        case when jsonb_typeof(v_item->'bracketRounds')='array' then v_item->'bracketRounds' else '[]'::jsonb end
      )
    loop
      v_participant_a := case when nullif(v_child->>'team1Id','') is null then null else 'team-entry:'||v_child->>'team1Id' end;
      v_participant_b := case when nullif(v_child->>'team2Id','') is null then null else 'team-entry:'||v_child->>'team2Id' end;
      v_score_a := nullif(v_child->>'score1','')::integer;
      v_score_b := nullif(v_child->>'score2','')::integer;

      insert into public.matches(
        id,tournament_id,round_index,round_label,match_order,participant_a_id,participant_b_id,
        status,notes,created_by,legacy_owner_id,legacy_managed,archived_at
      )
      values(
        v_child->>'matchId',v_tournament_id,(v_child->>'roundIndex')::integer,
        'Tur '||(coalesce((v_child->>'roundIndex')::integer,0)+1),
        coalesce((v_child->>'matchOrder')::integer,0),v_participant_a,v_participant_b,
        case when v_child->>'status'='completed' then 'completed' else 'scheduled' end,
        '',v_user_id,v_user_id,true,null
      )
      on conflict(id) do update set
        tournament_id=excluded.tournament_id,round_index=excluded.round_index,
        round_label=excluded.round_label,match_order=excluded.match_order,
        participant_a_id=excluded.participant_a_id,participant_b_id=excluded.participant_b_id,
        status=excluded.status,legacy_owner_id=v_user_id,legacy_managed=true,
        updated_at=now(),archived_at=null
      where public.matches.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Bracket match id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;

      insert into public.tournament_bracket_matches(
        match_id,tournament_id,legacy_owner_id,round_index,match_order,team_a_id,team_b_id,
        winner_team_id,best_of,bracket_status,archived_at
      )
      values(
        v_child->>'matchId',v_tournament_id,v_user_id,(v_child->>'roundIndex')::integer,
        (v_child->>'matchOrder')::integer,nullif(v_child->>'team1Id',''),nullif(v_child->>'team2Id',''),
        nullif(v_child->>'winnerId',''),
        case when v_child->>'bestOf' in ('Bo1','Bo3','Bo5') then v_child->>'bestOf' else 'Bo1' end,
        case when v_child->>'status'='completed' then 'completed' else 'pending' end,null
      )
      on conflict(match_id) do update set
        tournament_id=excluded.tournament_id,round_index=excluded.round_index,
        match_order=excluded.match_order,team_a_id=excluded.team_a_id,team_b_id=excluded.team_b_id,
        winner_team_id=excluded.winner_team_id,best_of=excluded.best_of,
        bracket_status=excluded.bracket_status,updated_at=now(),archived_at=null
      where public.tournament_bracket_matches.legacy_owner_id=v_user_id
      returning match_id into v_saved_id;
      if v_saved_id is null then
        raise exception 'Bracket metadata id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;

      if v_score_a is not null or v_score_b is not null or v_child->>'status'='completed' then
        insert into public.match_results(
          match_id,score_a,score_b,result_status,updated_at,legacy_owner_id,legacy_managed,archived_at
        )
        values(
          v_child->>'matchId',v_score_a,v_score_b,
          case when v_child->>'status'='completed' then 'confirmed' else 'pending' end,
          now(),v_user_id,true,null
        )
        on conflict(match_id) do update set
          score_a=excluded.score_a,score_b=excluded.score_b,result_status=excluded.result_status,
          updated_at=now(),legacy_owner_id=v_user_id,legacy_managed=true,archived_at=null
        where public.match_results.legacy_owner_id=v_user_id
        returning match_id into v_saved_id;
        if v_saved_id is null then
          raise exception 'Bracket result conflict in tournament %',v_tournament_id using errcode='23505';
        end if;
      end if;
    end loop;

    -- External tournament outcomes retain the original team labels and full source JSON.
    for v_child in
      select value from jsonb_array_elements(
        case when jsonb_typeof(v_item->'externalResults')='array' then v_item->'externalResults' else '[]'::jsonb end
      )
    loop
      v_team_id := coalesce(v_child->>'teamId','unknown');
      insert into public.external_tournament_results(
        id,tournament_id,participant_id,legacy_team_id,team_name_snapshot,placement,notes,
        source_snapshot,legacy_owner_id,legacy_managed,archived_at
      )
      values(
        'legacy-external:'||v_tournament_id||':'||v_team_id,v_tournament_id,
        'team-entry:'||v_team_id,v_team_id,
        coalesce((select team->>'name' from jsonb_array_elements(
          case when jsonb_typeof(v_item->'teams')='array' then v_item->'teams' else '[]'::jsonb end
        ) team where team->>'id'=v_team_id limit 1),'Silinmiş takım'),
        coalesce(v_child->>'placement',''),coalesce(v_child->>'notes',''),
        v_child,v_user_id,true,null
      )
      on conflict(id) do update set
        participant_id=excluded.participant_id,legacy_team_id=excluded.legacy_team_id,
        team_name_snapshot=excluded.team_name_snapshot,placement=excluded.placement,
        notes=excluded.notes,source_snapshot=excluded.source_snapshot,
        legacy_owner_id=v_user_id,legacy_managed=true,archived_at=null
      where public.external_tournament_results.legacy_owner_id=v_user_id
      returning id into v_saved_id;
      if v_saved_id is null then
        raise exception 'External result id conflict in tournament %',v_tournament_id using errcode='23505';
      end if;
    end loop;

    -- Archive only bridge-owned child rows; never touch native normalized records.
    update public.tournament_participants p
    set archived_at=now(),updated_at=now()
    where p.tournament_id=v_tournament_id and p.legacy_owner_id=v_user_id and p.legacy_managed
      and p.archived_at is null
      and not exists (
        select 1 from jsonb_array_elements(
          case when jsonb_typeof(v_item->'participants')='array' then v_item->'participants' else '[]'::jsonb end
        ) x where x->>'id'=p.id
      )
      and not exists (
        select 1 from jsonb_array_elements(
          case when jsonb_typeof(v_item->'teams')='array' then v_item->'teams' else '[]'::jsonb end
        ) x where 'team-entry:'||x->>'id'=p.id
      );

    update public.tournament_teams t set archived_at=now(),updated_at=now()
    where t.tournament_id=v_tournament_id and t.legacy_owner_id=v_user_id and t.archived_at is null
      and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(v_item->'teams')='array' then v_item->'teams' else '[]'::jsonb end) x where x->>'id'=t.id);

    update public.tournament_team_members m set archived_at=now(),updated_at=now()
    where m.tournament_id=v_tournament_id and m.legacy_owner_id=v_user_id and m.archived_at is null
      and not exists(select 1 from public.tournament_teams t where t.id=m.tournament_team_id and t.archived_at is null);

    update public.matches m set archived_at=now(),updated_at=now()
    where m.tournament_id=v_tournament_id and m.legacy_owner_id=v_user_id and m.legacy_managed and m.archived_at is null
      and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(v_item->'matches')='array' then v_item->'matches' else '[]'::jsonb end) x where x->>'id'=m.id)
      and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(v_item->'bracketRounds')='array' then v_item->'bracketRounds' else '[]'::jsonb end) x where x->>'matchId'=m.id);

    update public.match_results r set archived_at=now(),updated_at=now()
    where r.legacy_owner_id=v_user_id and r.legacy_managed and r.archived_at is null
      and exists(select 1 from public.matches m where m.id=r.match_id and m.tournament_id=v_tournament_id and m.archived_at is not null);

    update public.tournament_bracket_matches b set archived_at=now(),updated_at=now()
    where b.tournament_id=v_tournament_id and b.legacy_owner_id=v_user_id and b.archived_at is null
      and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(v_item->'bracketRounds')='array' then v_item->'bracketRounds' else '[]'::jsonb end) x where x->>'matchId'=b.match_id);

    update public.external_tournament_results e set archived_at=now()
    where e.tournament_id=v_tournament_id and e.legacy_owner_id=v_user_id and e.legacy_managed and e.archived_at is null
      and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(v_item->'externalResults')='array' then v_item->'externalResults' else '[]'::jsonb end) x where 'legacy-external:'||v_tournament_id||':'||coalesce(x->>'teamId','unknown')=e.id);
  end loop;

  update public.tournaments t
  set archived_at=now(),updated_at=now()
  where t.legacy_owner_id=v_user_id and t.archived_at is null
    and not exists(select 1 from jsonb_array_elements(p_tournaments) x where x->>'id'=t.id);
  get diagnostics v_archived=row_count;

  return jsonb_build_object(
    'upserted',v_upserted,'skipped_conflicts',v_skipped,'archived',v_archived,
    'child_records_synced',v_child_count
  );
end;
$function$;

revoke all on function public.sync_my_legacy_tournaments(jsonb) from public,anon;
grant execute on function public.sync_my_legacy_tournaments(jsonb) to authenticated;

commit;