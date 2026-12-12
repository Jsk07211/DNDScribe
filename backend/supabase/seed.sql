-- Local demo data, loaded by `pnpm supabase db reset` (IMPLEMENTATION_DETAILS §1).
--
-- Seeded users can't log in (they have no real Discord account). To see the demo
-- Book as yourself: log in with Discord, then call
--   supabase.rpc('accept_invite', { p_code: 'demo-strahd' })
-- and it appears in your Library as a PLAYER.

-- Users: profiles are created by the sign-up trigger from raw_user_meta_data.
-- Empty-string token columns keep GoTrue happy when it lists users in Studio.
insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'demo-dm@example.com', now(),
   '{"provider":"discord","providers":["discord"]}',
   '{"provider_id":"100000000000000001","full_name":"demo_dm","avatar_url":null}',
   now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'demo-ranger@example.com', now(),
   '{"provider":"discord","providers":["discord"]}',
   '{"provider_id":"100000000000000002","full_name":"demo_ranger","avatar_url":null}',
   now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', 'a0000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
   'demo-bard@example.com', now(),
   '{"provider":"discord","providers":["discord"]}',
   '{"provider_id":"100000000000000003","full_name":"demo_bard","avatar_url":null}',
   now(), now(), '', '', '', '');

insert into public.books (id, title, description, system, timezone, created_by) values
  ('b0000000-0000-4000-8000-000000000001', 'Curse of Strahd',
   'Mists, a gothic castle, and a party in over its head.', '5e', 'America/New_York',
   'a0000000-0000-4000-8000-000000000001');

insert into public.book_members (book_id, user_id, role, character_name, recording_consent) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'DM',     null,      true),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'PLAYER', 'Ezmerelda', true),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'VIEWER', null,      false);

-- Fixed, never-expiring invite so your real account can join the demo Book.
insert into public.invites (code, book_id, role, created_by) values
  ('demo-strahd', 'b0000000-0000-4000-8000-000000000001', 'PLAYER', 'a0000000-0000-4000-8000-000000000001');
