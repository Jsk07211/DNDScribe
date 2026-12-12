-- 0.7 Last-DM rule, leave_book(), delete_book() (IMPLEMENTATION_DETAILS §5 "Membership rules")

-- Every Book keeps at least one DM. Fires for direct deletes/updates, leave_book(),
-- and cascades from account deletion (the delete-account Edge Function checks first
-- so it can explain). Skipped when the Book itself is being deleted.
create function public.book_members_keep_a_dm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role <> 'DM' then
    return null;
  end if;

  if tg_op = 'UPDATE' and new.role = 'DM' and new.book_id = old.book_id then
    return null;
  end if;

  if not exists (select 1 from public.books where id = old.book_id) then
    return null;
  end if;

  if not exists (select 1 from public.book_members where book_id = old.book_id and role = 'DM') then
    raise exception 'A Book needs at least one DM. Promote someone else first, or delete the Book.'
      using errcode = 'P0001', hint = 'LAST_DM';
  end if;

  return null;
end;
$$;

revoke execute on function public.book_members_keep_a_dm() from public, anon, authenticated;

-- A constraint trigger so it can be deferred within a transaction if ever needed.
create constraint trigger book_members_keep_a_dm
  after update or delete on public.book_members
  deferrable initially immediate
  for each row execute function public.book_members_keep_a_dm();

-- Leave a Book. Raises LAST_DM if the caller is its only DM.
create function public.leave_book(p_book_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.book_members
  where book_id = p_book_id and user_id = (select auth.uid());

  if not found then
    raise exception 'You are not a member of this Book' using errcode = 'P0001', hint = 'NOT_FOUND';
  end if;
end;
$$;

-- DM only. The title must be typed back exactly (surrounding spaces ignored).
-- Everything belonging to the Book cascades. Storage cleanup arrives in M1 with ObjectStore.
create function public.delete_book(p_book_id uuid, p_confirm_title text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  if public.book_role(p_book_id) is distinct from 'DM' then
    raise exception 'Only the DM can delete the Book' using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  select title into v_title from public.books where id = p_book_id for update;

  if trim(coalesce(p_confirm_title, '')) <> trim(v_title) then
    raise exception 'The title doesn''t match' using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  delete from public.books where id = p_book_id;
end;
$$;

revoke execute on function public.leave_book(uuid) from public, anon;
revoke execute on function public.delete_book(uuid, text) from public, anon;
grant execute on function public.leave_book(uuid) to authenticated;
grant execute on function public.delete_book(uuid, text) to authenticated;
