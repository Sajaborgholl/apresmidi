-- Run this in the Supabase SQL Editor BEFORE deploying the code that adds the
-- choice of how to invite (the dashboard's Guests tab) and the shared reply
-- link (app/i/[slug]/r/[code]). Safe to run more than once.
--
-- A host invites guests one of two ways:
--   'personal' — each guest gets their own link with their name on it
--                (/i/<slug>/g/<token>), as before;
--   'shared'   — one link for everyone (/i/<slug>/r/<code>): guests write
--                their name and how many are coming, and each reply adds
--                them to the guest list (source 'link', no phone).

-- --------------------------------------------------------------- invites
-- How the host invites (null: not chosen yet; the Guests tab asks).
alter table invites add column if not exists invite_mode text;
alter table invites drop constraint if exists invites_invite_mode;
alter table invites add constraint invites_invite_mode check (invite_mode is null or invite_mode in ('personal', 'shared'));
-- Invites that already have guests keep inviting them personally.
update invites set invite_mode = 'personal'
 where invite_mode is null and exists (select 1 from guests where guests.invite_id = invites.id);

-- The secret in the shared reply link, set while invite_mode is 'shared'.
-- Switching to personal clears it, so the old link stops taking replies.
alter table invites add column if not exists open_rsvp_token text unique;
-- From an earlier draft of this file; no longer used.
alter table invites drop constraint if exists invites_open_rsvp_seats;
alter table invites drop column if exists open_rsvp_seats;

-- ---------------------------------------------------------------- guests
-- Guests who replied through the shared link have no phone. The digits check
-- and the one-guest-per-number rule still apply whenever a phone is given.
alter table guests alter column phone drop not null;
-- Where the guest came from: added by the host, or replied through the link.
alter table guests add column if not exists source text not null default 'host';
alter table guests drop constraint if exists guests_source;
alter table guests add constraint guests_source check (source in ('host', 'link'));

-- Check: should show the new columns.
select table_name, column_name, is_nullable, column_default
from information_schema.columns
where (table_name = 'invites' and column_name in ('invite_mode', 'open_rsvp_token'))
   or (table_name = 'guests' and column_name in ('phone', 'source'))
order by table_name, column_name;
