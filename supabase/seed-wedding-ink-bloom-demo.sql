-- Run this AFTER seed-wedding-ink-bloom-template.sql, in the SQL Editor,
-- to create one invite so you can view the Ink Bloom template at
-- http://localhost:3000/i/amir-nour

insert into invites (
  slug, template_id, host_names, event_date, venue_name, venue_map_url,
  dress_code, guest_message, photo_urls, status
)
select
  'amir-nour',
  id,
  'Amir & Nour',
  '2027-09-18 18:00:00+00',
  '123 Anywhere Street, Any City',
  'https://maps.google.com/?q=123+Anywhere+Street',
  'Smart casual, polished but comfy',
  'We met over a spilled coffee, stayed for the conversation and never quite left. Now we''re throwing the biggest party of our lives, and it wouldn''t be the same without you. Come hungry, wear your dancing shoes and stay late.',
  array[
    '/templates/wedding-ink-bloom/demo-photo-1.jpg',
    '/templates/wedding-ink-bloom/demo-photo-2.jpg'
  ],
  'live'
from templates where slug = 'wedding-ink-bloom'
on conflict (slug) do nothing;

-- Photos: 1 beside the tulip (nearly square, 683 x 768), 2 full width.
