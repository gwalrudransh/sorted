-- Run this once in the Supabase SQL editor (after schema.sql).
-- Adds: AI call logging (observability) and a vector + keyword search index (RAG).

create extension if not exists vector;

-- ---------- AI observability ----------
create table if not exists public.ai_calls (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null,
  model       text not null,
  tokens_in   int  not null default 0,
  tokens_out  int  not null default 0,
  latency_ms  int  not null default 0,
  ok          boolean not null default true,
  error       text,
  created_at  timestamptz not null default now()
);
alter table public.ai_calls enable row level security;
drop policy if exists "own ai_calls select" on public.ai_calls;
drop policy if exists "own ai_calls insert" on public.ai_calls;
create policy "own ai_calls select" on public.ai_calls for select using (auth.uid() = user_id);
create policy "own ai_calls insert" on public.ai_calls for insert with check (auth.uid() = user_id);
create index if not exists ai_calls_user_time on public.ai_calls (user_id, created_at desc);

-- ---------- RAG: chunks with embeddings + full-text ----------
create table if not exists public.chunks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  source_id   uuid not null references public.sources(id) on delete cascade,
  content     text not null,
  embedding   vector(768),
  fts         tsvector generated always as (to_tsvector('english', content)) stored,
  created_at  timestamptz not null default now()
);
alter table public.chunks enable row level security;
drop policy if exists "own chunks" on public.chunks;
create policy "own chunks" on public.chunks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists chunks_embedding_idx on public.chunks using hnsw (embedding vector_cosine_ops);
create index if not exists chunks_fts_idx on public.chunks using gin (fts);
create index if not exists chunks_source_idx on public.chunks (source_id);

-- Hybrid search: meaning (vector) + keywords (full text), merged with reciprocal rank fusion.
create or replace function public.match_chunks(query_text text, query_embedding vector(768), match_count int default 8)
returns table (id uuid, source_id uuid, title text, content text, score double precision)
language sql stable
as $$
  with semantic as (
    select c.id, row_number() over (order by c.embedding <=> query_embedding) as rk
    from public.chunks c
    where c.embedding is not null
    order by c.embedding <=> query_embedding
    limit 20
  ),
  keyword as (
    select c.id, row_number() over (order by ts_rank_cd(c.fts, websearch_to_tsquery('english', query_text)) desc) as rk
    from public.chunks c
    where c.fts @@ websearch_to_tsquery('english', query_text)
    limit 20
  ),
  fused as (
    select coalesce(s.id, k.id) as id,
           coalesce(1.0 / (60 + s.rk), 0) + coalesce(1.0 / (60 + k.rk), 0) as score
    from semantic s full outer join keyword k on s.id = k.id
  )
  select c.id, c.source_id, so.title, c.content, f.score
  from fused f
  join public.chunks c on c.id = f.id
  left join public.sources so on so.id = c.source_id
  order by f.score desc
  limit match_count;
$$;
