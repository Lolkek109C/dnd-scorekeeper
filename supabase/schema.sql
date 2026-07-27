-- Run once in Supabase: Dashboard → SQL Editor → New query → Run.
create table if not exists public.quest_score_library (
  id text primary key,
  data jsonb not null default '{"folders": [], "entries": []}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.quest_score_library enable row level security;

drop policy if exists "Anyone can view the shared library" on public.quest_score_library;
create policy "Anyone can view the shared library"
on public.quest_score_library for select to anon using (true);

drop policy if exists "Anyone can create the shared library" on public.quest_score_library;
create policy "Anyone can create the shared library"
on public.quest_score_library for insert to anon with check (id = 'global');

drop policy if exists "Anyone can update the shared library" on public.quest_score_library;
create policy "Anyone can update the shared library"
on public.quest_score_library for update to anon using (id = 'global') with check (id = 'global');
