-- 0.4 RLS policies for books, book_members, profiles, invites (IMPLEMENTATION_DETAILS §5)
--
-- Writes that need more than one row (create a Book, join, leave, delete) are RPCs
-- added in 0.5–0.7. Column grants limit what clients can change directly.

---------------------------------------------------------------------------
-- books
---------------------------------------------------------------------------

-- Members see their Books; anyone sees PUBLIC ones. UNLISTED Books are not readable
-- through the table (a policy can't tell "has the ID" from "listed everything"),
-- so they're fetched by ID through get_book() below.
create policy "books: members and public read"
  on public.books for select
  to anon, authenticated
  using (
    visibility = 'PUBLIC'
    or public.book_role(id) is not null
  );

create policy "books: DM update"
  on public.books for update
  to authenticated
  using (public.book_role(id) = 'DM')
  with check (public.book_role(id) = 'DM');

-- No insert (create_book) or delete (delete_book) from clients. Discord IDs are set
-- by link_discord() (M3.5) so a DM can't point a Book at someone else's server.
revoke insert, update, delete on public.books from anon, authenticated;
grant update (title, description, cover_url, system, status, visibility, cadence_days, timezone)
  on public.books to authenticated;

-- One Book by ID: members, plus anyone for UNLISTED/PUBLIC.
create function public.get_book(p_book_id uuid)
returns setof public.books
language sql
stable
security definer
set search_path = ''
as $$
  select b.*
  from public.books b
  where b.id = p_book_id
    and (b.visibility in ('UNLISTED', 'PUBLIC') or public.book_role(b.id) is not null);
$$;

revoke execute on function public.get_book(uuid) from public;
grant execute on function public.get_book(uuid) to anon, authenticated;

---------------------------------------------------------------------------
-- book_members
---------------------------------------------------------------------------

create policy "book_members: members read"
  on public.book_members for select
  to authenticated
  using (public.book_role(book_id) is not null);

-- Row access: DMs can update any member of their Book, others only their own row.
-- Which columns each may change is checked by the trigger below.
create policy "book_members: DM or self update"
  on public.book_members for update
  to authenticated
  using (public.book_role(book_id) = 'DM' or user_id = (select auth.uid()))
  with check (public.book_role(book_id) = 'DM' or user_id = (select auth.uid()));

-- DMs remove members; anyone removes themselves (leave). The last-DM rule (0.7) still applies.
create policy "book_members: DM or self delete"
  on public.book_members for delete
  to authenticated
  using (public.book_role(book_id) = 'DM' or user_id = (select auth.uid()));

revoke insert, update, delete on public.book_members from anon, authenticated;
grant update (role, character_name, recording_consent) on public.book_members to authenticated;
grant delete on public.book_members to authenticated;

-- Only DMs change roles; only the member themselves changes recording consent
-- (consent is never given on someone's behalf); character names: self or DM.
create function public.book_members_guard_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_dm boolean;
begin
  -- Service role, SECURITY DEFINER RPCs running without a user, migrations.
  if v_uid is null then
    return new;
  end if;

  v_is_dm := public.book_role(old.book_id) = 'DM';

  if new.role is distinct from old.role and not v_is_dm then
    raise exception 'Only the DM can change roles'
      using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  if new.recording_consent is distinct from old.recording_consent and old.user_id <> v_uid then
    raise exception 'Only the member can change their recording consent'
      using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  if new.character_name is distinct from old.character_name and old.user_id <> v_uid and not v_is_dm then
    raise exception 'Only the member or the DM can change the character name'
      using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  return new;
end;
$$;

revoke execute on function public.book_members_guard_update() from public, anon, authenticated;

create trigger book_members_guard_update
  before update on public.book_members
  for each row execute function public.book_members_guard_update();

---------------------------------------------------------------------------
-- profiles
---------------------------------------------------------------------------

-- Besides your own row (0.1): profiles of people who share a Book with you.
-- The subquery runs under book_members RLS, so it only sees the caller's Books.
create policy "profiles: read co-members"
  on public.profiles for select
  to authenticated
  using (
    exists (
      select 1
      from public.book_members m
      where m.user_id = profiles.id
    )
  );

---------------------------------------------------------------------------
-- invites
---------------------------------------------------------------------------

-- No client policies: managed only through create_invite / revoke_invite / accept_invite.
revoke all on public.invites from anon, authenticated;
