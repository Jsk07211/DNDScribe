-- profiles: sign-up/sync triggers and RLS (TASKS 0.1, 0.4)
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

-- Fixtures (as postgres). u1 and u2 share a Book; u3 shares nothing.
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-0000-4000-8000-000000000001', '{"provider_id":"d1","full_name":"alice","avatar_url":"https://cdn/a.png"}'),
  ('11111111-0000-4000-8000-000000000002', '{"provider_id":"d2","full_name":"bob"}'),
  ('11111111-0000-4000-8000-000000000003', '{"provider_id":"d3","full_name":"carol"}');
insert into public.books (id, title, timezone) values ('11111111-b000-4000-8000-000000000001', 'Shared', 'UTC');
insert into public.book_members (book_id, user_id, role) values
  ('11111111-b000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 'DM'),
  ('11111111-b000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002', 'PLAYER');

-- Triggers
select results_eq(
  $$ select discord_id, username, avatar_url, texts_enabled from public.profiles
     where id = '11111111-0000-4000-8000-000000000001' $$,
  $$ values ('d1', 'alice', 'https://cdn/a.png', false) $$,
  'sign-up creates the profile from Discord metadata'
);

update auth.users
set raw_user_meta_data = raw_user_meta_data || '{"full_name":"alice2","avatar_url":"https://cdn/b.png"}'
where id = '11111111-0000-4000-8000-000000000001';

select results_eq(
  $$ select username, avatar_url from public.profiles where id = '11111111-0000-4000-8000-000000000001' $$,
  $$ values ('alice2', 'https://cdn/b.png') $$,
  'a metadata change on login syncs username and avatar'
);

-- Stranger: only their own row
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-4000-8000-000000000003"}', true);

select results_eq(
  $$ select username from public.profiles $$,
  $$ values ('carol') $$,
  'a user with no shared Books sees only their own profile'
);

-- Co-member: self + people in the same Book
select set_config('request.jwt.claims', '{"sub":"11111111-0000-4000-8000-000000000002"}', true);

select results_eq(
  $$ select username from public.profiles order by username $$,
  $$ values ('alice2'), ('bob') $$,
  'co-members can read each other''s profiles'
);

select lives_ok(
  $$ update public.profiles set texts_enabled = true where id = '11111111-0000-4000-8000-000000000002' $$,
  'a user can change their own texts_enabled'
);

select throws_ok(
  $$ update public.profiles set username = 'mallory' where id = '11111111-0000-4000-8000-000000000002' $$,
  '42501', null,
  'a user cannot change their own Discord fields'
);

select is_empty(
  $$ update public.profiles set texts_enabled = true where id = '11111111-0000-4000-8000-000000000001' returning id $$,
  'a user cannot update someone else''s profile'
);

select throws_ok(
  $$ insert into public.profiles (id, discord_id, username) values (gen_random_uuid(), 'x', 'x') $$,
  '42501', null,
  'clients cannot insert profiles'
);

select throws_ok(
  $$ delete from public.profiles $$,
  '42501', null,
  'clients cannot delete profiles'
);

-- Anonymous
set local role anon;
select is_empty($$ select 1 from public.profiles $$, 'anonymous callers see no profiles');

select * from finish();
rollback;
