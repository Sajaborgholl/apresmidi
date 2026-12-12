-- Run this in the Supabase SQL Editor BEFORE deploying the code that adds the
-- shared reply link (app/i/[slug]/r/[code], the "One link for everyone" card
-- in the dashboard's Guests tab). Safe to run more than once.
--
-- Besides personal invitations, a host can turn on one link for everyone:
-- /i/<slug>/r/<code>. Guests who open it write their name in the reply form;
-- each reply creates a guest (source 'link', no phone) with that reply, so
-- they show in the guest list like everyone else.

-- --------------------------------------------------------------- invites
-- The secret in the shared reply link (null = turned off). Turning it off and
-- on again gives a new one, so an old link stops working.
alter table invites add column if not exists open_rsvp_token text unique;
-- How many people one shared-link reply may count (themselves included).
-- Keep in step with MAX_SEATS_PER_GUEST in lib/guestRules.ts.
alter table invites add column if not exists open_rsvp_seats int not null default 1;
alter table invites drop constraint if exists invites_open_rsvp_seats;
alter table invites add constraint invites_open_rsvp_seats check (open_rsvp_seats between 1 and 10);

-- ---------------------------------------------------------------- guests
-- Guests who replied through the shared link have no phone. The digits check
-- and the one-guest-per-number rule still apply whenever a phone is given.
alter table guests alter column phone drop not null;
-- Where the guest came from: added by the host, or replied through the link.
alter table guests add column if not exists source text not null default 'host';
alter table guests drop constraint if exists guests_source;
alter table guests add constraint guests_source check (source in ('host', 'link'));

-- Check: should show the new columns.
select column_name, is_nullable, column_default
from information_schema.columns
where (table_name = 'invites' and column_name in ('open_rsvp_token', 'open_rsvp_seats'))
   or (table_name = 'guests' and column_name in ('phone', 'source'))
order by table_name, column_name;
