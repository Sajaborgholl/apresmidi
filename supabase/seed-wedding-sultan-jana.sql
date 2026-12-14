-- Run this in Supabase: Project → SQL Editor → New query → paste → Run
-- Sultan & Jana's private wedding invitation (design: WeddingSultanJana,
-- `private` in lib/templates/registry.ts, so it's never listed or orderable).
-- Registers the design and creates their live invite. Safe to re-run.
--
-- Afterwards:
--   Invitation:  https://apresmidi.app/i/sultan-jana
--   Dashboard:   https://apresmidi.app/dashboard/<dashboard_token from the last query>
-- Add their guests on the dashboard: each guest's personal link is where they reply.
--
-- event_date is the wall-clock time stored as if it were UTC (the app's
-- convention): 22 May 2027 at 6:00 PM.

insert into templates (slug, name, category, source)
values ('wedding-sultan-jana', 'Sultan & Jana', 'wedding', 'static')
on conflict (slug) do nothing;

insert into invites (
  slug, template_id, host_names, event_date, venue_name, venue_map_url,
  dress_code, reply_by, status, dashboard_token
)
select
  'sultan-jana',
  id,
  'Sultan & Jana',
  '2027-05-22 18:00:00+00',
  'Kasbah d’If, Agafay Desert, Marrakesh',
  'https://maps.app.goo.gl/u9giNUGsanvdQbCx8',
  'Black Tie',
  '2027-03-05',
  'live',
  gen_random_uuid()::text
from templates where slug = 'wedding-sultan-jana'
on conflict (slug) do nothing;

-- Their dashboard link: https://apresmidi.app/dashboard/<dashboard_token>
select slug, status, dashboard_token from invites where slug = 'sultan-jana';
