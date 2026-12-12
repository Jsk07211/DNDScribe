-- 0.5 create_book() (IMPLEMENTATION_DETAILS §5 "Membership rules")
--
-- Inserts the Book and makes the caller its DM in one transaction. Clients can't
-- insert into books directly, and RLS would hide a new Book from its creator anyway.

create function public.create_book(
  p_title       text,
  p_timezone    text default 'UTC',
  p_description text default null,
  p_system      text default null,
  p_visibility  public.visibility default 'PRIVATE'
)
returns public.books
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_book public.books;
begin
  if v_uid is null then
    raise exception 'Not logged in' using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  if p_title is null or length(trim(p_title)) = 0 then
    raise exception 'Title is required' using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'Unknown timezone: %', p_timezone using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  insert into public.books (title, description, system, visibility, timezone, created_by)
  values (trim(p_title), p_description, p_system, p_visibility, p_timezone, v_uid)
  returning * into v_book;

  insert into public.book_members (book_id, user_id, role)
  values (v_book.id, v_uid, 'DM');

  return v_book;
end;
$$;

revoke execute on function public.create_book(text, text, text, text, public.visibility) from public, anon;
grant execute on function public.create_book(text, text, text, text, public.visibility) to authenticated;
