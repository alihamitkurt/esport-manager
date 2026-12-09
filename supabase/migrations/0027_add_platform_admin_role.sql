begin;

alter table public.platform_roles
  drop constraint if exists platform_roles_role_check;

alter table public.platform_roles
  add constraint platform_roles_role_check
  check (role in ('super_admin', 'admin'));

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.platform_roles as role_row
    where role_row.user_id = auth.uid()
      and role_row.role in ('super_admin', 'admin')
  );
$function$;

create or replace function public.is_platform_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.platform_roles as role_row
    where role_row.user_id = auth.uid()
      and role_row.role = 'super_admin'
  );
$function$;

revoke all on function public.is_platform_super_admin() from public, anon;
grant execute on function public.is_platform_super_admin() to authenticated;

commit;