-- Run this in Supabase: Project → SQL Editor → New query → paste → Run
-- Christmas Dinner at Loris: a private invitation (design:
-- ChristmasDinnerLoris, `private` in lib/templates/registry.ts, so it's never
-- listed or orderable). Registers the design and creates the live invite.
-- Safe to re-run. Deploy the design first: until then the invitation link
-- shows the default wedding design.
--
-- BEFORE RUNNING: replace HOST NAME with who is inviting. Guests see it in
-- the message and link preview ("<host> invite you", "<host>'s Christmas
-- dinner").
--
-- Afterwards:
--   Invitation:  https://apresmidi.app/i/christmas-dinner-loris
--   Dashboard:   https://apresmidi.app/dashboard/<dashboard_token from the last query>
--
-- event_date is the wall-clock time stored as if it were UTC (the app's
-- convention): 27 December 2026 at 6:00 PM.

insert into templates (slug, name, category, source)
values ('christmas-dinner-loris', 'Christmas Dinner at Loris', 'christmas-dinner', 'static')
on conflict (slug) do nothing;

insert into invites (
  slug, template_id, host_names, event_date, venue_name, venue_map_url,
  dress_code, status, dashboard_token
)
select
  'christmas-dinner-loris',
  id,
  'HOST NAME',
  '2026-12-27 18:00:00+00',
  'Loris, Pasteur Street, Gemmayzeh',
  'https://maps.app.goo.gl/AegYpsK24hqNB9aw5',
  'Smart casual',
  'live',
  gen_random_uuid()::text
from templates where slug = 'christmas-dinner-loris'
on conflict (slug) do nothing;

-- The dashboard link: https://apresmidi.app/dashboard/<dashboard_token>
select slug, status, dashboard_token from invites where slug = 'christmas-dinner-loris';
