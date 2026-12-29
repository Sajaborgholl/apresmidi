-- Run this in the Supabase SQL Editor BEFORE deploying the "Send a note"
-- button (app/dashboard/[token]/sendActions.ts, sendNote). Safe to run more
-- than once.
--
-- Hosts can now send their guests a short note on WhatsApp (a time change,
-- parking, a dress-code reminder) through the Meta-approved template
-- "apresmidi_host_note". Each note is a guest_messages row of kind 'note',
-- sent by the same worker as invitations and reminders.

alter table guest_messages drop constraint if exists guest_messages_kind;
alter table guest_messages
  add constraint guest_messages_kind check (kind in ('invite', 'reminder', 'forward', 'note'));

-- Check: the constraint now lists 'note'.
select pg_get_constraintdef(oid) from pg_constraint where conname = 'guest_messages_kind';
