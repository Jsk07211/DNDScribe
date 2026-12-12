-- Last-DM rule, leave_book, delete_book (TASKS 0.7)
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Fixtures: u1 sole DM of Book 1, u2 PLAYER; u3 outsider. Book 2 has two DMs (u1, u2).
insert into auth.users (id, raw_user_meta_data) values
  ('44444444-0000-4000-8000-000000000001', '{"provider_id":"d1","full_name":"dm"}'),
  ('44444444-0000-4000-8000-000000000002', '{"provider_id":"d2","full_name":"player"}'),
  ('44444444-0000-4000-8000-000000000003', '{"provider_id":"d3","full_name":"outsider"}');
insert into public.books (id, title, timezone) values
  ('44444444-b000-4000-8000-000000000001', 'Strahd', 'UTC'),
  ('44444444-b000-4000-8000-000000000002', 'Two DMs', 'UTC');
insert into public.book_members (book_id, user_id, role) values
  ('44444444-b000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000001', 'DM'),
  ('44444444-b000-4000-8000-000000000001', '44444444-0000-4000-8000-000000000002', 'PLAYER'),
  ('44444444-b000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000001', 'DM'),
  ('44444444-b000-4000-8000-000000000002', '44444444-0000-4000-8000-000000000002', 'DM');
insert into public.invites (code, book_id) values ('strahd', '44444444-b000-4000-8000-000000000001');

-- Account deletion (as postgres, like the delete-account Edge Function)
select throws_ok($$ delete from auth.users where id = '44444444-0000-4000-8000-000000000001' $$,
  'P0001', 'A Book needs at least one DM. Promote someone else first, or delete the Book.',
  'the last DM''s account cannot be deleted');

set local role authenticated;

-- Sole DM
select set_config('request.jwt.claims', '{"sub":"44444444-0000-4000-8000-000000000001"}', true);

select throws_ok($$ select public.leave_book('44444444-b000-4000-8000-000000000001') $$,
  'P0001', 'A Book needs at least one DM. Promote someone else first, or delete the Book.',
  'the last DM cannot leave');
select throws_ok(
  $$ update public.book_members set role = 'PLAYER'
     where book_id = '44444444-b000-4000-8000-000000000001' and user_id = auth.uid() $$,
  'P0001', 'A Book needs at least one DM. Promote someone else first, or delete the Book.',
  'the last DM cannot demote themselves');
select throws_ok(
  $$ delete from public.book_members
     where book_id = '44444444-b000-4000-8000-000000000001' and user_id = auth.uid() $$,
  'P0001', 'A Book needs at least one DM. Promote someone else first, or delete the Book.',
  'the last DM cannot delete their membership directly');
select lives_ok($$ select public.leave_book('44444444-b000-4000-8000-000000000002') $$,
  'a DM can leave when another DM remains');
select lives_ok(
  $$ delete from public.book_members
     where book_id = '44444444-b000-4000-8000-000000000001' and user_id = '44444444-0000-4000-8000-000000000002' $$,
  'DMs can remove a player');

-- Player / outsider
select set_config('request.jwt.claims', '{"sub":"44444444-0000-4000-8000-000000000002"}', true);

select throws_ok($$ select public.leave_book('44444444-b000-4000-8000-000000000001') $$,
  'P0001', 'You are not a member of this Book', 'leaving a Book you are not in is NOT_FOUND');
select throws_ok($$ select public.delete_book('44444444-b000-4000-8000-000000000001', 'Strahd') $$,
  'P0001', 'Only the DM can delete the Book', 'non-DMs cannot delete the Book');

select set_config('request.jwt.claims', '{"sub":"44444444-0000-4000-8000-000000000003"}', true);
select public.accept_invite('strahd');
select lives_ok($$ select public.leave_book('44444444-b000-4000-8000-000000000001') $$,
  'a player can leave');

-- delete_book
select set_config('request.jwt.claims', '{"sub":"44444444-0000-4000-8000-000000000001"}', true);

select throws_ok($$ select public.delete_book('44444444-b000-4000-8000-000000000001', 'strahd') $$,
  'P0001', 'The title doesn''t match', 'delete_book needs the exact title');
select lives_ok($$ select public.delete_book('44444444-b000-4000-8000-000000000001', '  Strahd ') $$,
  'the DM can delete the Book with the title typed back');

reset role;
select is_empty($$ select 1 from public.book_members where book_id = '44444444-b000-4000-8000-000000000001' $$,
  'deleting a Book removes its members (the last-DM rule does not block it)');
select is_empty($$ select 1 from public.invites where book_id = '44444444-b000-4000-8000-000000000001' $$,
  'deleting a Book removes its invites');

select * from finish();
rollback;
