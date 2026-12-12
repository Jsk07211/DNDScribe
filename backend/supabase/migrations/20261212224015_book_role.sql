-- 0.3 book_role(book_id) (IMPLEMENTATION_DETAILS §5)
--
-- The caller's role in a Book, or null for non-members and anonymous callers.
-- Every RLS policy goes through this. SECURITY DEFINER so policies on
-- book_members can call it without recursing into their own RLS.

create function public.book_role(p_book_id uuid)
returns public.member_role
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.book_members
  where book_id = p_book_id
    and user_id = (select auth.uid());
$$;

revoke execute on function public.book_role(uuid) from public;
grant execute on function public.book_role(uuid) to anon, authenticated;
