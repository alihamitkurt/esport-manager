begin;

-- Cache JWT helper evaluation once per statement instead of per row.
drop policy "Users can read their own club workspace" on public.club_workspaces;
drop policy "Users can create their own club workspace" on public.club_workspaces;
drop policy "Users can update their own club workspace" on public.club_workspaces;

create policy "Users can read their own club workspace"
  on public.club_workspaces for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Users can create their own club workspace"
  on public.club_workspaces for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy "Users can update their own club workspace"
  on public.club_workspaces for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

commit;
