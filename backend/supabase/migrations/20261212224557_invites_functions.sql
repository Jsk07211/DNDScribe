-- 0.6 Invites: create_invite(), list_invites(), revoke_invite(), accept_invite()
-- (IMPLEMENTATION_DETAILS §5 "Membership rules")
--
-- The invites table has no client policies; these functions are the only way in.

-- DM only. Returns the new invite; share `code` as a link.
create function public.create_invite(
  p_book_id    uuid,
  p_role       public.member_role default 'PLAYER',
  p_expires_at timestamptz default null,
  p_max_uses   integer default null
)
returns public.invites
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invite public.invites;
begin
  if public.book_role(p_book_id) is distinct from 'DM' then
    raise exception 'Only the DM can create invites' using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  if p_role = 'DM' then
    raise exception 'Invites cannot grant DM; promote the member after they join'
      using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'Expiry must be in the future' using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  if p_max_uses is not null and p_max_uses < 1 then
    raise exception 'max_uses must be at least 1' using errcode = 'P0001', hint = 'VALIDATION';
  end if;

  -- 11-character URL-safe code from 64 random bits; retry on the (unlikely) collision.
  loop
    begin
      insert into public.invites (code, book_id, role, created_by, expires_at, max_uses)
      values (
        rtrim(translate(encode(extensions.gen_random_bytes(8), 'base64'), '+/', '-_'), '='),
        p_book_id, coalesce(p_role, 'PLAYER'), (select auth.uid()), p_expires_at, p_max_uses
      )
      returning * into v_invite;
      return v_invite;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
end;
$$;

-- DM only. All invites for the Book, newest first, including revoked and expired ones.
create function public.list_invites(p_book_id uuid)
returns setof public.invites
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.book_role(p_book_id) is distinct from 'DM' then
    raise exception 'Only the DM can list invites' using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  return query
    select * from public.invites where book_id = p_book_id order by created_at desc;
end;
$$;

-- DM only. Revoking twice is a no-op.
create function public.revoke_invite(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_book_id uuid;
begin
  select book_id into v_book_id from public.invites where code = p_code;

  -- Same error for "no such code" and "not your Book", so codes can't be probed.
  if v_book_id is null or public.book_role(v_book_id) is distinct from 'DM' then
    raise exception 'Invite not found' using errcode = 'P0001', hint = 'NOT_FOUND';
  end if;

  update public.invites set revoked_at = now()
  where code = p_code and revoked_at is null;
end;
$$;

-- Any logged-in user with a valid code. Returns the Book's ID. Existing members
-- keep their current role and don't use up the invite.
create function public.accept_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.invites;
begin
  if v_uid is null then
    raise exception 'Not logged in' using errcode = 'P0001', hint = 'FORBIDDEN';
  end if;

  select * into v_invite from public.invites where code = p_code for update;

  if not found then
    raise exception 'Invite not found' using errcode = 'P0001', hint = 'NOT_FOUND';
  end if;

  if exists (select 1 from public.book_members where book_id = v_invite.book_id and user_id = v_uid) then
    return v_invite.book_id;
  end if;

  if v_invite.revoked_at is not null then
    raise exception 'This invite has been revoked' using errcode = 'P0001', hint = 'CONFLICT';
  end if;

  if v_invite.expires_at is not null and v_invite.expires_at <= now() then
    raise exception 'This invite has expired' using errcode = 'P0001', hint = 'CONFLICT';
  end if;

  if v_invite.max_uses is not null and v_invite.uses >= v_invite.max_uses then
    raise exception 'This invite has been used up' using errcode = 'P0001', hint = 'CONFLICT';
  end if;

  insert into public.book_members (book_id, user_id, role)
  values (v_invite.book_id, v_uid, v_invite.role);

  update public.invites set uses = uses + 1 where code = p_code;

  return v_invite.book_id;
end;
$$;

revoke execute on function public.create_invite(uuid, public.member_role, timestamptz, integer) from public, anon;
revoke execute on function public.list_invites(uuid) from public, anon;
revoke execute on function public.revoke_invite(text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.create_invite(uuid, public.member_role, timestamptz, integer) to authenticated;
grant execute on function public.list_invites(uuid) to authenticated;
grant execute on function public.revoke_invite(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
