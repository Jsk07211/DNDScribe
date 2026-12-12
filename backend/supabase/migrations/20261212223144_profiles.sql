-- 0.1 profiles + sign-up trigger (IMPLEMENTATION_DETAILS §4 `User`, §2 Auth)
--
-- One row per auth user, created and kept in sync by triggers on auth.users.
-- Discord fields come from raw_user_meta_data, which Supabase Auth refreshes on every login:
--   provider_id  -> Discord user ID
--   full_name    -> Discord username (the unique handle)
--   avatar_url   -> CDN URL of the Discord avatar

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  discord_id    text not null unique,
  username      text not null,
  avatar_url    text,
  texts_enabled boolean not null default false,
  created_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Discord fields are owned by the triggers; clients may only change their own settings.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (texts_enabled) on public.profiles to authenticated;

create policy "profiles: read own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Sign-up: create the profile.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, discord_id, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'provider_id', new.raw_user_meta_data ->> 'sub'),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Login: keep username and avatar in sync when the Discord profile changes.
create function public.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set
    username   = coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', username),
    avatar_url = new.raw_user_meta_data ->> 'avatar_url'
  where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update of raw_user_meta_data on auth.users
  for each row
  when (old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function public.handle_user_updated();

-- Trigger functions aren't meant to be called through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_updated() from public, anon, authenticated;
