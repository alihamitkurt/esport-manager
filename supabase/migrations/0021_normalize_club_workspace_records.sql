begin;

create table if not exists public.club_workspace_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null,
  record_id text not null,
  sort_order integer not null default 0,
  payload jsonb not null,
  updated_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, record_type, record_id),
  constraint club_workspace_records_type_check
    check (record_type in ('meta', 'game', 'player', 'club_team', 'tournament', 'invalid_tournament')),
  constraint club_workspace_records_payload_object_check
    check (pg_catalog.jsonb_typeof(payload) = 'object')
);

alter table public.club_workspace_records enable row level security;
revoke all on table public.club_workspace_records from public, anon, authenticated;
grant select, insert, update, delete on public.club_workspace_records to authenticated;

create policy club_workspace_records_admin_select
  on public.club_workspace_records for select to authenticated
  using (
    user_id = (select auth.uid())
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy club_workspace_records_admin_insert
  on public.club_workspace_records for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy club_workspace_records_admin_update
  on public.club_workspace_records for update to authenticated
  using (
    user_id = (select auth.uid())
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    user_id = (select auth.uid())
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
create policy club_workspace_records_admin_delete
  on public.club_workspace_records for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Backfill existing workspaces without changing or deleting their JSON backup.
insert into public.club_workspace_records (user_id, record_type, record_id, sort_order, payload)
select workspace.user_id, 'meta', '__meta__', 0,
  jsonb_build_object(
    'schemaVersion', coalesce(workspace.data->'schemaVersion', '1'::jsonb),
    'updatedAt', coalesce(workspace.data->'updatedAt', to_jsonb(workspace.updated_at)),
    'settings', coalesce(workspace.data->'settings', '{}'::jsonb)
  )
from public.club_workspaces as workspace
on conflict (user_id, record_type, record_id) do nothing;

insert into public.club_workspace_records (user_id, record_type, record_id, sort_order, payload)
select workspace.user_id, source.record_type,
  coalesce(nullif(item.value->>'id',''), source.record_type || '_' || item.ordinality::text),
  item.ordinality::integer - 1, item.value
from public.club_workspaces as workspace
cross join lateral (
  values
    ('game'::text, 'games'::text),
    ('player'::text, 'players'::text),
    ('club_team'::text, 'clubTeams'::text),
    ('tournament'::text, 'tournaments'::text),
    ('invalid_tournament'::text, 'invalidTournaments'::text)
) as source(record_type, json_key)
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(workspace.data->source.json_key) = 'array'
    then workspace.data->source.json_key else '[]'::jsonb end
) with ordinality as item(value, ordinality)
on conflict (user_id, record_type, record_id) do nothing;

create or replace function public.load_my_club_workspace()
returns table (user_id uuid, club_name text, data jsonb, updated_at timestamptz)
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_workspace public.club_workspaces%rowtype;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'An authenticated session is required' using errcode = '28000';
  end if;
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select workspace.* into v_workspace
  from public.club_workspaces as workspace
  where workspace.user_id = v_user_id;

  if not found then
    return;
  end if;

  return query
  select
    v_workspace.user_id,
    v_workspace.club_name,
    jsonb_build_object(
      'schemaVersion', coalesce(meta.payload->'schemaVersion', v_workspace.data->'schemaVersion', '1'::jsonb),
      'updatedAt', coalesce(meta.payload->'updatedAt', v_workspace.data->'updatedAt', to_jsonb(v_workspace.updated_at)),
      'settings', coalesce(meta.payload->'settings', v_workspace.data->'settings', '{}'::jsonb),
      'games', coalesce((
        select jsonb_agg(record.payload order by record.sort_order, record.record_id)
        from public.club_workspace_records as record
        where record.user_id = v_user_id and record.record_type = 'game'
      ), '[]'::jsonb),
      'players', coalesce((
        select jsonb_agg(record.payload order by record.sort_order, record.record_id)
        from public.club_workspace_records as record
        where record.user_id = v_user_id and record.record_type = 'player'
      ), '[]'::jsonb),
      'clubTeams', coalesce((
        select jsonb_agg(record.payload order by record.sort_order, record.record_id)
        from public.club_workspace_records as record
        where record.user_id = v_user_id and record.record_type = 'club_team'
      ), '[]'::jsonb),
      'tournaments', coalesce((
        select jsonb_agg(record.payload order by record.sort_order, record.record_id)
        from public.club_workspace_records as record
        where record.user_id = v_user_id and record.record_type = 'tournament'
      ), '[]'::jsonb),
      'invalidTournaments', coalesce((
        select jsonb_agg(record.payload order by record.sort_order, record.record_id)
        from public.club_workspace_records as record
        where record.user_id = v_user_id and record.record_type = 'invalid_tournament'
      ), '[]'::jsonb)
    ),
    v_workspace.updated_at;
end;
$function$;

create or replace function public.save_my_club_workspace(p_club_name text, p_data jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_now timestamptz := pg_catalog.now();
  v_key text;
  v_type text;
  v_item jsonb;
  v_index integer;
  v_record_id text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'An authenticated session is required' using errcode = '28000';
  end if;
  if (auth.jwt() -> 'app_metadata' ->> 'role') is distinct from 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if pg_catalog.jsonb_typeof(p_data) <> 'object'
    or pg_catalog.jsonb_typeof(p_data->'settings') <> 'object'
    or pg_catalog.char_length(coalesce(p_club_name, '')) not between 1 and 120 then
    raise exception 'Workspace payload is invalid' using errcode = '22023';
  end if;

  foreach v_key in array array['games','players','clubTeams','tournaments','invalidTournaments'] loop
    if p_data ? v_key and pg_catalog.jsonb_typeof(p_data->v_key) <> 'array' then
      raise exception 'Workspace collection % must be an array', v_key using errcode = '22023';
    end if;
  end loop;

  insert into public.club_workspaces (user_id, club_name, data, updated_at)
  values (v_user_id, pg_catalog.btrim(p_club_name), p_data, v_now)
  on conflict (user_id) do update
    set club_name = excluded.club_name,
        data = excluded.data,
        updated_at = excluded.updated_at;

  delete from public.club_workspace_records where user_id = v_user_id;

  insert into public.club_workspace_records (user_id, record_type, record_id, sort_order, payload, updated_at)
  values (
    v_user_id, 'meta', '__meta__', 0,
    jsonb_build_object(
      'schemaVersion', coalesce(p_data->'schemaVersion', '1'::jsonb),
      'updatedAt', coalesce(p_data->'updatedAt', to_jsonb(v_now)),
      'settings', p_data->'settings'
    ),
    v_now
  );

  foreach v_key in array array['games','players','clubTeams','tournaments','invalidTournaments'] loop
    v_type := case v_key
      when 'games' then 'game'
      when 'players' then 'player'
      when 'clubTeams' then 'club_team'
      when 'tournaments' then 'tournament'
      else 'invalid_tournament'
    end;
    v_index := 0;
    for v_item in
      select value from pg_catalog.jsonb_array_elements(coalesce(p_data->v_key, '[]'::jsonb))
    loop
      v_index := v_index + 1;
      if pg_catalog.jsonb_typeof(v_item) <> 'object' then
        raise exception 'Workspace collection % contains an invalid record', v_key using errcode = '22023';
      end if;
      v_record_id := coalesce(nullif(v_item->>'id',''), v_type || '_' || v_index::text);
      if pg_catalog.char_length(v_record_id) > 160 then
        raise exception 'Workspace record id is too long' using errcode = '22023';
      end if;
      insert into public.club_workspace_records (user_id, record_type, record_id, sort_order, payload, updated_at)
      values (v_user_id, v_type, v_record_id, v_index - 1, v_item, v_now);
    end loop;
  end loop;
end;
$function$;

revoke all on function public.load_my_club_workspace() from public, anon;
revoke all on function public.save_my_club_workspace(text, jsonb) from public, anon;
grant execute on function public.load_my_club_workspace() to authenticated;
grant execute on function public.save_my_club_workspace(text, jsonb) to authenticated;

commit;
