-- Run this in the Supabase SQL Editor, after seed-wedding-ink-bloom-demo.sql.
-- Flags the nour-amir invite as the demo for wedding-ink-bloom, so it
-- shows a live preview on the homepage and template detail page.

update invites set is_demo = true where slug = 'nour-amir';
