-- =========================================================================
-- PaperPress — Supabase Schema, User Profiles, RLS, Realtime & Admin RPCs
-- Run this in your Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe to re-run multiple times (idempotent).
-- =========================================================================

-- 1. User Profiles table in YOUR Supabase database
--    Passwords remain securely hashed inside auth.users (never plaintext).
--    This table automatically mirrors every registered user via trigger and
--    powers the in-app Admin Panel (roles, suspension, school, activity).
create table if not exists public.paperpress_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  school_name text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_paperpress_profiles_email
  on public.paperpress_profiles (lower(email));
create index if not exists idx_paperpress_profiles_role
  on public.paperpress_profiles (role);

alter table public.paperpress_profiles enable row level security;

-- Helper function (SECURITY DEFINER avoids infinite RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.paperpress_profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;

-- Helper to check if current user is active (not suspended)
create or replace function public.is_active_user()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (
    select 1
    from public.paperpress_profiles
    where id = auth.uid()
      and status = 'suspended'
  );
$$;

-- Profiles RLS policies
drop policy if exists "Users read own profile" on public.paperpress_profiles;
create policy "Users read own profile"
  on public.paperpress_profiles
  for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile info" on public.paperpress_profiles;
create policy "Users update own profile info"
  on public.paperpress_profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.paperpress_profiles where id = auth.uid())
    and status = (select status from public.paperpress_profiles where id = auth.uid())
  );

drop policy if exists "Users insert own profile" on public.paperpress_profiles;
create policy "Users insert own profile"
  on public.paperpress_profiles
  for insert
  with check (auth.uid() = id and role = 'user' and status = 'active');

-- Trigger: auto-create profile row whenever a new user signs up
-- The VERY FIRST user to register automatically becomes 'admin'!
create or replace function public.handle_new_paperpress_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_admin boolean;
  v_role text := 'user';
begin
  select exists (select 1 from public.paperpress_profiles where role = 'admin')
    into v_has_admin;

  if not v_has_admin or lower(coalesce(new.email, '')) = 'gauravskariri@gmail.com' then
    v_role := 'admin';
  end if;

  insert into public.paperpress_profiles (
    id, email, full_name, school_name, role, status, created_at, last_seen_at, updated_at
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data->>'school_name', ''),
    v_role,
    'active',
    now(),
    now(),
    now()
  )
  on conflict (id) do update set
    email = excluded.email,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_paperpress on auth.users;
create trigger on_auth_user_created_paperpress
  after insert on auth.users
  for each row execute function public.handle_new_paperpress_user();

-- Backfill any existing auth.users rows that existed before running this script
insert into public.paperpress_profiles (id, email, full_name, school_name, role, status, created_at, last_seen_at, updated_at)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data->>'full_name', split_part(coalesce(u.email, ''), '@', 1)),
  coalesce(u.raw_user_meta_data->>'school_name', ''),
  case
    when lower(coalesce(u.email, '')) = 'gauravskariri@gmail.com' then 'admin'
    else 'user'
  end,
  'active',
  coalesce(u.created_at, now()),
  coalesce(u.last_sign_in_at, u.created_at, now()),
  now()
from auth.users u
on conflict (id) do nothing;

-- Ensure at least one admin exists if someone else signed up first
do $$
begin
  if not exists (select 1 from public.paperpress_profiles where role = 'admin') then
    update public.paperpress_profiles
    set role = 'admin'
    where id = (
      select id from public.paperpress_profiles order by created_at asc limit 1
    );
  end if;
end $$;

-- 2. Cloud Saved Exam Papers (supports real-time sync between phone & PC)
create table if not exists public.paperpress_papers (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Exam',
  mode text not null default 'standard',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_paperpress_papers_user_updated
  on public.paperpress_papers (user_id, updated_at desc);

alter table public.paperpress_papers enable row level security;

drop policy if exists "Users manage own papers" on public.paperpress_papers;
create policy "Users manage own papers"
  on public.paperpress_papers
  for all
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_admin())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_admin());

-- 3. Cloud Saved Institution Templates
create table if not exists public.paperpress_templates (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.paperpress_templates enable row level security;

drop policy if exists "Users manage own templates" on public.paperpress_templates;
create policy "Users manage own templates"
  on public.paperpress_templates
  for all
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_admin())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_admin());

-- 4. Nested Question Bank Folders (Class -> Subject -> Book -> Chapter/Poem)
create table if not exists public.paperpress_bank_folders (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  parent_id text null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.paperpress_bank_folders enable row level security;

drop policy if exists "Users manage own folders" on public.paperpress_bank_folders;
create policy "Users manage own folders"
  on public.paperpress_bank_folders
  for all
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_admin())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_admin());

-- 5. Question Bank Items (with unique fingerprint per user to block duplicates!)
create table if not exists public.paperpress_bank_items (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id text null,
  fingerprint text not null,
  subject text not null default 'General',
  grade_class text not null default 'All',
  chapter text not null default 'General',
  difficulty text not null default 'medium',
  question jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, fingerprint)
);

alter table public.paperpress_bank_items enable row level security;

drop policy if exists "Users manage own bank items" on public.paperpress_bank_items;
create policy "Users manage own bank items"
  on public.paperpress_bank_items
  for all
  using ((auth.uid() = user_id and public.is_active_user()) or public.is_admin())
  with check ((auth.uid() = user_id and public.is_active_user()) or public.is_admin());

-- =========================================================================
-- 6. ADMIN PANEL RPC FUNCTIONS (Strictly guarded by public.is_admin())
--    No service_role key needed in Vercel!
-- =========================================================================

-- Update own last_seen_at heartbeat
create or replace function public.paperpress_touch_seen()
returns void
language sql
security definer
set search_path = public
as $$
  update public.paperpress_profiles
  set last_seen_at = now()
  where id = auth.uid();
$$;

-- Admin Dashboard Stats
create or replace function public.admin_get_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.paperpress_profiles),
    'active_users', (select count(*) from public.paperpress_profiles where status = 'active'),
    'suspended_users', (select count(*) from public.paperpress_profiles where status = 'suspended'),
    'total_admins', (select count(*) from public.paperpress_profiles where role = 'admin'),
    'total_papers', (select count(*) from public.paperpress_papers),
    'total_templates', (select count(*) from public.paperpress_templates),
    'total_bank_items', (select count(*) from public.paperpress_bank_items),
    'new_users_7d', (select count(*) from public.paperpress_profiles where created_at >= now() - interval '7 days')
  ) into v_result;

  return v_result;
end;
$$;

-- Admin List All Users with Resource Counts
create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
  full_name text,
  school_name text,
  role text,
  status text,
  created_at timestamptz,
  last_seen_at timestamptz,
  paper_count bigint,
  template_count bigint,
  bank_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  return query
  select
    p.id,
    p.email,
    p.full_name,
    p.school_name,
    p.role,
    p.status,
    p.created_at,
    p.last_seen_at,
    coalesce((select count(*) from public.paperpress_papers pp where pp.user_id = p.id), 0) as paper_count,
    coalesce((select count(*) from public.paperpress_templates pt where pt.user_id = p.id), 0) as template_count,
    coalesce((select count(*) from public.paperpress_bank_items pb where pb.user_id = p.id), 0) as bank_count
  from public.paperpress_profiles p
  order by p.created_at desc;
end;
$$;

-- Admin Update User (role, status, full_name, school_name)
create or replace function public.admin_update_user(
  target_user_id uuid,
  new_role text default null,
  new_status text default null,
  new_full_name text default null,
  new_school_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  if target_user_id = auth.uid() and (new_role = 'user' or new_status = 'suspended') then
    raise exception 'You cannot demote or suspend your own admin account.';
  end if;

  if new_role is not null and new_role not in ('user', 'admin') then
    raise exception 'Invalid role';
  end if;

  if new_status is not null and new_status not in ('active', 'suspended') then
    raise exception 'Invalid status';
  end if;

  update public.paperpress_profiles
  set
    role = coalesce(new_role, role),
    status = coalesce(new_status, status),
    full_name = coalesce(new_full_name, full_name),
    school_name = coalesce(new_school_name, school_name),
    updated_at = now()
  where id = target_user_id;
end;
$$;

-- Admin Delete User (deletes from auth.users & cascades all data)
create or replace function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'You cannot delete your own admin account.';
  end if;

  delete from auth.users where id = target_user_id;
end;
$$;

-- Admin List All Papers across all users
create or replace function public.admin_list_all_papers(filter_user_id uuid default null)
returns table (
  id text,
  user_id uuid,
  owner_email text,
  owner_name text,
  title text,
  mode text,
  subject text,
  updated_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  return query
  select
    pp.id,
    pp.user_id,
    p.email as owner_email,
    p.full_name as owner_name,
    pp.title,
    pp.mode,
    coalesce(pp.data->'template'->'metadata'->>'subject', '') as subject,
    pp.updated_at,
    pp.created_at
  from public.paperpress_papers pp
  join public.paperpress_profiles p on p.id = pp.user_id
  where filter_user_id is null or pp.user_id = filter_user_id
  order by pp.updated_at desc;
end;
$$;

-- Admin Delete any paper
create or replace function public.admin_delete_paper(target_user_id uuid, target_paper_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: Admin access required';
  end if;

  delete from public.paperpress_papers
  where user_id = target_user_id and id = target_paper_id;
end;
$$;

-- Grant RPC execution rights to authenticated users (functions internally check is_admin())
grant execute on function public.paperpress_touch_seen() to authenticated;
grant execute on function public.admin_get_stats() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_update_user(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_list_all_papers(uuid) to authenticated;
grant execute on function public.admin_delete_paper(uuid, text) to authenticated;

-- 7. Enable Realtime replication so changes sync live across phone, PC & Admin Panel
do $$
begin
  alter publication supabase_realtime add table public.paperpress_profiles;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.paperpress_papers;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.paperpress_templates;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.paperpress_bank_folders;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.paperpress_bank_items;
exception when duplicate_object then null;
end $$;
