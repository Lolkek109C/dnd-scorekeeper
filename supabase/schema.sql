-- Quest Score: run this entire script once in Supabase → SQL Editor → New query → Run.
-- Before the first login enable: Authentication → Providers → Anonymous sign-ins.

create extension if not exists pgcrypto;

do $$ begin
  create type public.user_role as enum ('admin', 'master', 'user');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.game_type as enum ('campaign', 'oneshot');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 3 and 24),
  role public.user_role not null default 'user',
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_nickname_unique on public.profiles (lower(nickname));

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  type public.game_type not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  scores jsonb not null,
  total integer not null check (total >= 0),
  created_at timestamptz not null default now()
);

-- Creates a profile after anonymous sign-in. Lolkek109C becomes the initial admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare requested_nickname text := trim(coalesce(new.raw_user_meta_data ->> 'nickname', ''));
begin
  if requested_nickname !~ '^[[:alnum:]_-]{3,24}$' then raise exception 'Invalid nickname'; end if;
  insert into public.profiles (id, nickname, role) values (
    new.id, requested_nickname,
    case when lower(requested_nickname) = lower('Lolkek109C') then 'admin'::public.user_role else 'user'::public.user_role end
  );
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;
create or replace function public.is_creator() returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.profiles where id = auth.uid() and role in ('admin', 'master')) $$;

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.ratings enable row level security;

drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "Admin can update user roles" on public.profiles;
create policy "Admin can update user roles" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users can view games" on public.games;
create policy "Authenticated users can view games" on public.games for select to authenticated using (true);
drop policy if exists "Masters can create games" on public.games;
create policy "Masters can create games" on public.games for insert to authenticated with check (public.is_creator() and created_by = auth.uid());

drop policy if exists "Authenticated users can view ratings" on public.ratings;
create policy "Authenticated users can view ratings" on public.ratings for select to authenticated using (true);
drop policy if exists "Users can create their own ratings" on public.ratings;
create policy "Users can create their own ratings" on public.ratings for insert to authenticated with check (author_id = auth.uid());

drop table if exists public.quest_score_library;
