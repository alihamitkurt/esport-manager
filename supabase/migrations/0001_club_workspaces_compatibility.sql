begin;

-- Keep this table compatible with the existing EsportsContext workspace API.
-- Do not reshape or backfill data.json in this migration.
create table public.club_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  club_name text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.club_workspaces enable row level security;

revoke all on table public.club_workspaces from public, anon, authenticated;
grant select, insert, update on table public.club_workspaces to authenticated;

create policy "Users can read their own club workspace"
  on public.club_workspaces for select
  to authenticated
  using (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Users can create their own club workspace"
  on public.club_workspaces for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Users can update their own club workspace"
  on public.club_workspaces for update
  to authenticated
  using (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create or replace function public.set_club_workspace_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

revoke all on function public.set_club_workspace_updated_at() from public, anon, authenticated;

create trigger set_club_workspace_updated_at
  before update on public.club_workspaces
  for each row execute function public.set_club_workspace_updated_at();

commit;
