create table if not exists public.club_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  club_name text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.club_workspaces enable row level security;

drop policy if exists "Users can read their own club workspace" on public.club_workspaces;
create policy "Users can read their own club workspace"
  on public.club_workspaces for select
  to authenticated
  using (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Users can create their own club workspace" on public.club_workspaces;
create policy "Users can create their own club workspace"
  on public.club_workspaces for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Users can update their own club workspace" on public.club_workspaces;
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

grant select, insert, update on public.club_workspaces to authenticated;

create or replace function public.set_club_workspace_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_club_workspace_updated_at on public.club_workspaces;
create trigger set_club_workspace_updated_at
  before update on public.club_workspaces
  for each row execute function public.set_club_workspace_updated_at();
