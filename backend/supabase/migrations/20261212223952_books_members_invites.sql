-- 0.2 books, book_members, invites (IMPLEMENTATION_DETAILS §4)
--
-- RLS is enabled with no policies yet, so all three tables are closed to clients
-- until 0.4 adds policies. User references point at public.profiles so PostgREST
-- can embed member profiles; profiles cascade from auth.users.

create type public.book_status as enum ('ACTIVE', 'COMPLETED', 'HIATUS', 'ABANDONED');
create type public.visibility  as enum ('PRIVATE', 'UNLISTED', 'PUBLIC');
create type public.member_role as enum ('DM', 'PLAYER', 'VIEWER');

create table public.books (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (length(trim(title)) > 0),
  description        text,
  cover_url          text,
  system             text,
  status             public.book_status not null default 'ACTIVE',
  visibility         public.visibility  not null default 'PRIVATE',
  cadence_days       integer check (cadence_days > 0),
  timezone           text not null,
  discord_guild_id   text,
  discord_channel_id text,
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now()
);

create index books_discord_guild_id_idx on public.books (discord_guild_id)
  where discord_guild_id is not null;

create table public.book_members (
  book_id           uuid not null references public.books (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  role              public.member_role not null,
  character_name    text,
  recording_consent boolean not null default false,
  joined_at         timestamptz not null default now(),
  primary key (book_id, user_id)
);

-- The Library query: "which Books am I in?"
create index book_members_user_id_idx on public.book_members (user_id);

create table public.invites (
  code       text primary key,
  book_id    uuid not null references public.books (id) on delete cascade,
  role       public.member_role not null default 'PLAYER' check (role <> 'DM'),
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz,
  max_uses   integer check (max_uses > 0),
  uses       integer not null default 0 check (uses >= 0),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index invites_book_id_idx on public.invites (book_id);

alter table public.books        enable row level security;
alter table public.book_members enable row level security;
alter table public.invites      enable row level security;
