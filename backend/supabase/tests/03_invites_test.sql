-- invites: create/list/revoke/accept (TASKS 0.6)
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- Fixtures: u1 DM, u2 PLAYER; u3, u4, u5 outsiders.
insert into auth.users (id, raw_user_meta_data) values
  ('33333333-0000-4000-8000-000000000001', '{"provider_id":"d1","full_name":"dm"}'),
  ('33333333-0000-4000-8000-000000000002', '{"provider_id":"d2","full_name":"player"}'),
  ('33333333-0000-4000-8000-000000000003', '{"provider_id":"d3","full_name":"u3"}'),
  ('33333333-0000-4000-8000-000000000004', '{"provider_id":"d4","full_name":"u4"}'),
  ('33333333-0000-4000-8000-000000000005', '{"provider_id":"d5","full_name":"u5"}');
insert into public.books (id, title, timezone) values ('33333333-b000-4000-8000-000000000001', 'Book', 'UTC');
insert into public.book_members (book_id, user_id, role) values
  ('33333333-b000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000001', 'DM'),
  ('33333333-b000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000002', 'PLAYER');
insert into public.invites (code, book_id, role, max_uses) values
  ('one-use',  '33333333-b000-4000-8000-000000000001', 'PLAYER', 1),
  ('viewer',   '33333333-b000-4000-8000-000000000001', 'VIEWER', null);
insert into public.invites (code, book_id, expires_at) values
  ('expired',  '33333333-b000-4000-8000-000000000001', now() - interval '1 day');
insert into public.invites (code, book_id, revoked_at) values
  ('revoked',  '33333333-b000-4000-8000-000000000001', now());

set local role authenticated;

-- DM
select set_config('request.jwt.claims', '{"sub":"33333333-0000-4000-8000-000000000001"}', true);

select matches((public.create_invite('33333333-b000-4000-8000-000000000001')).code, '^[A-Za-z0-9_-]{11}$',
  'DMs can create an invite with an 11-character URL-safe code');
select throws_ok($$ select public.create_invite('33333333-b000-4000-8000-000000000001', 'DM') $$,
  'P0001', 'Invites cannot grant DM; promote the member after they join', 'invites can never grant DM');
select is((select count(*) from public.list_invites('33333333-b000-4000-8000-000000000001')), 5::bigint,
  'DMs can list all invites for their Book');

-- Player
select set_config('request.jwt.claims', '{"sub":"33333333-0000-4000-8000-000000000002"}', true);

select throws_ok($$ select public.create_invite('33333333-b000-4000-8000-000000000001') $$,
  'P0001', 'Only the DM can create invites', 'players cannot create invites');
select throws_ok($$ select public.list_invites('33333333-b000-4000-8000-000000000001') $$,
  'P0001', 'Only the DM can list invites', 'players cannot list invites');
select throws_ok($$ select public.revoke_invite('viewer') $$,
  'P0001', 'Invite not found', 'players cannot revoke invites');
select throws_ok($$ select * from public.invites $$,
  '42501', null, 'nobody can read the invites table directly');

-- Outsiders accepting
select set_config('request.jwt.claims', '{"sub":"33333333-0000-4000-8000-000000000003"}', true);

select is(public.accept_invite('one-use'), '33333333-b000-4000-8000-000000000001'::uuid,
  'a valid code adds the caller and returns the Book ID');
select results_eq($$ select role from public.book_members where user_id = auth.uid() $$,
  $$ values ('PLAYER'::public.member_role) $$, 'the new member gets the invite''s role');
select lives_ok($$ select public.accept_invite('one-use') $$,
  'accepting again as a member is a no-op, even when the invite is used up');

select set_config('request.jwt.claims', '{"sub":"33333333-0000-4000-8000-000000000004"}', true);

select throws_ok($$ select public.accept_invite('one-use') $$,
  'P0001', 'This invite has been used up', 'used-up invites are rejected');
select throws_ok($$ select public.accept_invite('expired') $$,
  'P0001', 'This invite has expired', 'expired invites are rejected');
select throws_ok($$ select public.accept_invite('revoked') $$,
  'P0001', 'This invite has been revoked', 'revoked invites are rejected');
select throws_ok($$ select public.accept_invite('no-such-code') $$,
  'P0001', 'Invite not found', 'unknown codes are rejected');

reset role;
select is((select uses from public.invites where code = 'one-use'), 1,
  'uses counts only new members');

select * from finish();
rollback;
