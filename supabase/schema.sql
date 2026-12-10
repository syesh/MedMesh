-- MedMesh Supabase Schema (Auth Profiles + Workspace State Storage)
-- Hardened with least-privilege RLS policies and anti-escalation triggers.
-- Paste this into your Supabase Dashboard -> SQL Editor and click "Run".

-- 1. User Profiles linked to Supabase Auth
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default 'Hospital Operator',
  role text not null default 'Inventory Manager'
    check (role in ('System Administrator', 'Facility Manager', 'Inventory Manager')),
  facility_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

-- Prevent users from self-escalating role or reassigning facility_id via client updates
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and facility_id is not distinct from (select p.facility_id from public.profiles p where p.id = auth.uid())
  );

-- Profiles are provisioned exclusively by the signup trigger below; block arbitrary client inserts
drop policy if exists "Users can insert their own profile" on public.profiles;

-- Automatically provision a validated profile whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data ->> 'role', 'Inventory Manager');
  safe_role text;
begin
  if requested_role in ('System Administrator', 'Facility Manager', 'Inventory Manager') then
    safe_role := requested_role;
  else
    safe_role := 'Inventory Manager';
  end if;

  insert into public.profiles (id, email, full_name, role, facility_id)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    safe_role,
    case when safe_role = 'System Administrator' then null else new.raw_user_meta_data ->> 'facility_id' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Regional Supply Network State Persistence (per authenticated user)
create table if not exists public.medmesh_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  workspace_key text not null default 'default',
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.medmesh_workspaces enable row level security;

drop policy if exists "Users can read their own workspace state" on public.medmesh_workspaces;
create policy "Users can read their own workspace state"
  on public.medmesh_workspaces for select
  using (auth.uid() = user_id);

drop policy if exists "Users can upsert their own workspace state" on public.medmesh_workspaces;
create policy "Users can upsert their own workspace state"
  on public.medmesh_workspaces for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own workspace state" on public.medmesh_workspaces;
create policy "Users can update their own workspace state"
  on public.medmesh_workspaces for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
