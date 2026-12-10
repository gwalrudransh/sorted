-- Sorted database schema. Paste this into Supabase → SQL Editor → Run.
-- Every table uses Row Level Security so each user can only ever see their own data.

create table if not exists public.sources (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('email','pdf','note','message')),
  title       text not null,
  content     text not null,           -- extracted plain text, used to show the original
  summary     text,
  file_name   text,
  created_at  timestamptz not null default now()
);

create table if not exists public.items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  source_id     uuid references public.sources(id) on delete set null,
  kind          text not null check (kind in ('deadline','task','bill','appointment','reply','promise','job')),
  title         text not null,
  due_date      date,
  due_time      time,
  status        text not null default 'suggested' check (status in ('suggested','active','done','dismissed')),
  confidence    text not null default 'medium' check (confidence in ('high','medium','low')),
  source_quote  text,
  note          text,
  amount        text,
  company       text,
  role          text,
  job_stage     text check (job_stage in ('applied','assessment','interview','offer','rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create index if not exists items_user_status_due on public.items (user_id, status, due_date);
create index if not exists sources_user_created on public.sources (user_id, created_at desc);

alter table public.sources enable row level security;
alter table public.items   enable row level security;

drop policy if exists "own sources" on public.sources;
create policy "own sources" on public.sources
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists items_touch on public.items;
create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();
