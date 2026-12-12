-- books and book_members: RLS, column grants, guard trigger, create_book (TASKS 0.4, 0.5)
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Fixtures: u1 DM, u2 PLAYER, u3 VIEWER of the private Book; u4 is a stranger.
insert into auth.users (id, raw_user_meta_data) values
  ('22222222-0000-4000-8000-000000000001', '{"provider_id":"d1","full_name":"dm"}'),
  ('22222222-0000-4000-8000-000000000002', '{"provider_id":"d2","full_name":"player"}'),
  ('22222222-0000-4000-8000-000000000003', '{"provider_id":"d3","full_name":"viewer"}'),
  ('22222222-0000-4000-8000-000000000004', '{"provider_id":"d4","full_name":"stranger"}');
insert into public.books (id, title, timezone, visibility) values
  ('22222222-b000-4000-8000-000000000001', 'Private', 'UTC', 'PRIVATE'),
  ('22222222-b000-4000-8000-000000000002', 'Public',  'UTC', 'PUBLIC'),
  ('22222222-b000-4000-8000-000000000003', 'Unlisted', 'UTC', 'UNLISTED');
insert into public.book_members (book_id, user_id, role) values
  ('22222222-b000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000001', 'DM'),
  ('22222222-b000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000002', 'PLAYER'),
  ('22222222-b000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000003', 'VIEWER'),
  ('22222222-b000-4000-8000-000000000002', '22222222-0000-4000-8000-000000000001', 'DM'),
  ('22222222-b000-4000-8000-000000000003', '22222222-0000-4000-8000-000000000001', 'DM');

-- Anonymous
set local role anon;
select results_eq($$ select title from public.books $$, $$ values ('Public') $$,
  'anonymous callers see only PUBLIC Books');
select results_eq($$ select title from public.get_book('22222222-b000-4000-8000-000000000003') $$, $$ values ('Unlisted') $$,
  'anonymous callers can fetch an UNLISTED Book by ID');

-- Stranger
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-0000-4000-8000-000000000004"}', true);

select results_eq($$ select title from public.books $$, $$ values ('Public') $$,
  'non-members see PUBLIC Books but not PRIVATE or UNLISTED ones in a list');
select is_empty($$ select * from public.get_book('22222222-b000-4000-8000-000000000001') $$,
  'non-members cannot fetch a PRIVATE Book by ID');
select is_empty($$ select 1 from public.book_members $$,
  'non-members see no memberships');

-- Player
select set_config('request.jwt.claims', '{"sub":"22222222-0000-4000-8000-000000000002"}', true);

select results_eq($$ select title from public.books order by title $$, $$ values ('Private'), ('Public') $$,
  'members see their PRIVATE Book');
select is((select count(*) from public.book_members where book_id = '22222222-b000-4000-8000-000000000001'), 3::bigint,
  'members see everyone in their Book');
select is_empty($$ update public.books set title = 'Hacked' where id = '22222222-b000-4000-8000-000000000001' returning id $$,
  'players cannot update the Book');
select throws_ok(
  $$ update public.book_members set role = 'DM' where user_id = '22222222-0000-4000-8000-000000000002' $$,
  'P0001', 'Only the DM can change roles', 'players cannot change their own role');
select lives_ok(
  $$ update public.book_members set recording_consent = true, character_name = 'Ezmerelda'
     where user_id = '22222222-0000-4000-8000-000000000002' $$,
  'players can set their own consent and character name');

-- Viewer
select set_config('request.jwt.claims', '{"sub":"22222222-0000-4000-8000-000000000003"}', true);

select is_empty(
  $$ update public.book_members set character_name = 'X' where user_id = '22222222-0000-4000-8000-000000000002' returning 1 $$,
  'viewers cannot edit other members');

-- DM
select set_config('request.jwt.claims', '{"sub":"22222222-0000-4000-8000-000000000001"}', true);

select results_eq(
  $$ update public.books set title = 'Renamed' where id = '22222222-b000-4000-8000-000000000001' returning title $$,
  $$ values ('Renamed') $$, 'DMs can update Book settings');
select throws_ok(
  $$ update public.books set discord_guild_id = '123' where id = '22222222-b000-4000-8000-000000000001' $$,
  '42501', null, 'DMs cannot set Discord IDs directly');
select throws_ok(
  $$ insert into public.books (title, timezone) values ('Direct', 'UTC') $$,
  '42501', null, 'clients cannot insert Books directly');
select throws_ok(
  $$ delete from public.books where id = '22222222-b000-4000-8000-000000000001' $$,
  '42501', null, 'clients cannot delete Books directly');
select throws_ok(
  $$ update public.book_members set recording_consent = false where user_id = '22222222-0000-4000-8000-000000000002' $$,
  'P0001', 'Only the member can change their recording consent', 'DMs cannot change another member''s consent');
select results_eq(
  $$ update public.book_members set role = 'VIEWER' where user_id = '22222222-0000-4000-8000-000000000002' returning role $$,
  $$ values ('VIEWER'::public.member_role) $$, 'DMs can change roles');
select throws_ok(
  $$ insert into public.book_members (book_id, user_id, role)
     values ('22222222-b000-4000-8000-000000000001', '22222222-0000-4000-8000-000000000004', 'PLAYER') $$,
  '42501', null, 'clients cannot add members directly');

-- create_book
select set_config('request.jwt.claims', '{"sub":"22222222-0000-4000-8000-000000000004"}', true);

create temp table new_book as select * from public.create_book('  New Campaign ', 'Europe/London');
select results_eq(
  $$ select b.title, m.role from new_book b
     join public.book_members m on m.book_id = b.id and m.user_id = auth.uid() $$,
  $$ values ('New Campaign', 'DM'::public.member_role) $$,
  'create_book trims the title and makes the caller DM');
select throws_ok($$ select public.create_book('Bad', 'Mars/Olympus') $$,
  'P0001', 'Unknown timezone: Mars/Olympus', 'create_book rejects unknown timezones');
select throws_ok($$ select public.create_book('   ') $$,
  'P0001', 'Title is required', 'create_book rejects blank titles');

set local role anon;
select throws_ok($$ select public.create_book('Anon') $$,
  '42501', null, 'anonymous callers cannot create Books');

select * from finish();
rollback;
