-- Run this in the Supabase SQL Editor BEFORE deploying the code that adds the
-- guest Share panel (send an invitation from your own WhatsApp, or any app),
-- "Sent by you", the host's own message text and replies recorded by the
-- host. The dashboard reads these columns, so it fails without them.
-- Safe to run more than once.

-- ---------------------------------------------------------------- guests
-- When the host sent this guest their personal link themselves (their own
-- WhatsApp, the share menu, a copied link). Null: not sent that way. The
-- dashboard then counts the guest as invited: "Invite everyone not invited
-- yet" skips them, and reminders can go to them. Cleared when their number
-- changes.
alter table guests add column if not exists self_sent_at timestamptz;

-- --------------------------------------------------------------- invites
-- The host's own words for invitations they send themselves. "{name}" is
-- each guest's name and "{link}" their personal link. Null: the default text.
alter table invites add column if not exists share_message text;
alter table invites drop constraint if exists invites_share_message_length;
alter table invites add constraint invites_share_message_length
  check (share_message is null or char_length(share_message) between 1 and 1000);

-- ---------------------------------------------------------------- rsvps
-- A reply the host recorded for a guest who answered by phone or in person.
alter table rsvps add column if not exists recorded_by_host boolean not null default false;

-- Check: all three should be listed.
select table_name, column_name
  from information_schema.columns
 where (table_name, column_name) in (('guests', 'self_sent_at'), ('invites', 'share_message'), ('rsvps', 'recorded_by_host'));
