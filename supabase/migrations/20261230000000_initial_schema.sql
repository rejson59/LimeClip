-- LimeClip initial schema (Phase 0)
-- Conventions: snake_case tables, camelCase in the client contracts
-- (packages/shared). Every table has RLS enabled.

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user (username is the public handle)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext not null unique check (username ~ '^[a-z0-9_]{3,32}$'),
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are readable by everyone"
  on public.profiles for select using (true);

create policy "users update their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "users insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- clips: metadata + share link policy; video lives in Storage
-- (storage_path points at the object in the `clips` bucket)
-- ---------------------------------------------------------------------------
create table public.clips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  visibility text not null default 'private'
    check (visibility in ('private', 'unlisted', 'public')),
  game text,
  duration_ms integer not null check (duration_ms > 0 and duration_ms <= 600000),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 2147483648),
  width integer not null check (width > 0 and width <= 7680),
  height integer not null check (height > 0 and height <= 4320),
  fps integer not null check (fps between 1 and 360),
  encoder text not null check (encoder in ('nvenc', 'amf', 'quicksync', 'cpu-x264')),
  codec text not null check (codec in ('h264', 'hevc', 'av1')),
  audio_tracks jsonb not null default '[]'::jsonb,
  storage_path text,
  -- share link: smart expiry (14 day TTL, sliding on view, max 3 extensions)
  share_slug text unique,
  share_expires_at timestamptz,
  share_extensions integer not null default 0 check (share_extensions between 0 and 3),
  share_revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create index clips_owner_created_idx on public.clips (owner_id, created_at desc);
create index clips_visibility_idx on public.clips (visibility);

alter table public.clips enable row level security;

create policy "clips are visible when public or unlisted, or to their owner"
  on public.clips for select
  using (
    visibility in ('public', 'unlisted')
    or auth.uid() = owner_id
  );

create policy "owners insert their clips"
  on public.clips for insert with check (auth.uid() = owner_id);

create policy "owners update their clips"
  on public.clips for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "owners delete their clips"
  on public.clips for delete using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- follows: social graph
-- ---------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

alter table public.follows enable row level security;

create policy "follows are readable by everyone"
  on public.follows for select using (true);

create policy "users follow as themselves"
  on public.follows for insert with check (auth.uid() = follower_id);

create policy "users unfollow themselves"
  on public.follows for delete using (auth.uid() = follower_id);

-- ---------------------------------------------------------------------------
-- clip_views: one row per share-link view (used for smart expiry + stats)
-- ---------------------------------------------------------------------------
create table public.clip_views (
  id bigint generated always as identity primary key,
  clip_id uuid not null references public.clips (id) on delete cascade,
  viewer_id uuid references public.profiles (id) on delete set null,
  viewed_at timestamptz not null default now()
);

create index clip_views_clip_idx on public.clip_views (clip_id, viewed_at desc);

alter table public.clip_views enable row level security;

create policy "viewers record their own views"
  on public.clip_views for insert with check (true);

create policy "owners read views of their clips"
  on public.clip_views for select
  using (
    exists (
      select 1 from public.clips c
      where c.id = clip_views.clip_id and c.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- share link policies (mirrors packages/shared/src/clip.ts)
--   TTL 14 days, each view extends by 14 days, max 3 extensions (56 days).
-- ---------------------------------------------------------------------------
create or replace function public.view_clip(p_slug text)
returns table (clip_id uuid, storage_path text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clip public.clips%rowtype;
  v_new_expiry timestamptz;
  v_cap timestamptz;
begin
  select * into v_clip
  from public.clips
  where share_slug = p_slug
  for update;

  if not found or v_clip.share_revoked
     or v_clip.share_expires_at is null
     or now() > v_clip.share_expires_at then
    return;
  end if;

  v_cap := v_clip.created_at + interval '56 days';
  if v_clip.share_extensions < 3 then
    v_new_expiry := least(v_clip.share_expires_at + interval '14 days', v_cap);
    update public.clips
       set share_expires_at = v_new_expiry,
           share_extensions = share_extensions + 1
     where id = v_clip.id;
  end if;

  insert into public.clip_views (clip_id, viewer_id)
  values (v_clip.id, auth.uid());

  return query select v_clip.id, v_clip.storage_path;
end;
$$;

-- Storage bucket for clip videos (private; served through signed URLs)
insert into storage.buckets (id, name, public, file_size_limit)
values ('clips', 'clips', false, 2147483648)
on conflict (id) do nothing;
