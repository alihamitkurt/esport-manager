begin;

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
    v_workspace.updated_at
  from (select 1) as anchor
  left join lateral (
    select record.payload
    from public.club_workspace_records as record
    where record.user_id = v_user_id
      and record.record_type = 'meta'
    order by record.sort_order, record.record_id
    limit 1
  ) as meta on true;
end;
$function$;

revoke all on function public.load_my_club_workspace() from public, anon;
grant execute on function public.load_my_club_workspace() to authenticated;

commit;