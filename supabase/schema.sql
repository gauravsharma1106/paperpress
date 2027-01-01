-- =========================================================================
-- PaperPress — Supabase Schema, Row Level Security (RLS) & Realtime Setup
-- Run this once in your Supabase Dashboard -> SQL Editor -> New Query
-- =========================================================================

-- 1. Cloud Saved Exam Papers (supports real-time sync between phone & PC)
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
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Cloud Saved Institution Templates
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
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Nested Question Bank Folders (Class -> Subject -> Book -> Chapter/Poem)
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
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Question Bank Items (with unique fingerprint per user to block duplicates!)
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
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. Enable Realtime replication so changes sync live between phone & PC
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
