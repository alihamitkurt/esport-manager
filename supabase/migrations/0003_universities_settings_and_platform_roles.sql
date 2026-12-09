begin;

create table public.universities (
  id text primary key,
  name text not null,
  slug text not null,
  logo_path text,
  cover_path text,
  city text,
  description text,
  website text,
  social_links jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.university_settings (
  university_id text primary key references public.universities (id) on delete cascade,
  slogan text not null default '',
  theme_id text not null default 'bordo',
  default_win_points integer not null default 3,
  default_draw_points integer not null default 1,
  default_loss_points integer not null default 0,
  preferences jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  reason text,
  primary key (user_id, role)
);

alter table public.universities enable row level security;
alter table public.university_settings enable row level security;
alter table public.platform_roles enable row level security;

commit;
