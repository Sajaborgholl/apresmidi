# Full UI / UX assessment prompt

Use it for one page, one area (e.g. the whole dashboard) or the whole app. Fill in the four lines in brackets and paste everything below the line into a new session.

---

```text
Assess part of my app, Après-midi, for user interface, ease of use and user experience: every page, every component and every detail, from the overall journey down to a single comma, pixel or focus ring. Nothing may be skipped. If you can't check something, say so in the report; never leave it out silently.

The app: digital invitations. A host picks a design, fills in the event, adds guests, sends each guest their personal invitation on WhatsApp (from Après-midi's number or the host's own), and follows who opened and replied. Guests open their invitation and reply. Hosts are mostly in Lebanon, often on a phone, not technical, busy, and some guests' names are in Arabic.

SCOPE: [e.g. "the whole host dashboard: app/dashboard/** and every component it uses", or one route]
WHO USES IT: [e.g. "a bride planning on her phone between errands, not technical"]
THEIR GOALS: [e.g. "get every guest their invitation, see who's coming, chase the rest, fix mistakes"]
TEST DATA: [e.g. "the Sultan & Jana invite; its dashboard link is in <file>; don't print it"]

Rules
- Assessment only: don't change any code.
- Never send a WhatsApp message, never press anything that saves, sends, removes or changes data, and never run SQL, unless I say so. Opening pages, panels, menus, tooltips and typing into fields without submitting is fine.
- Don't print private links or tokens.

STEP 1: Build the inventory first (this is what guarantees nothing is forgotten)
Read the code of every route in scope and every component, helper and server action it uses, then write a register with one line for each of these. Each line gets an ID (e.g. G-12) that findings will point to.
1. Routes and redirects: every page, layout, old URL that redirects, not-found / error / loading behaviour, and query parameters that change the page (e.g. ?send=invite).
2. Regions of each page: header, toolbars, cards, lists, footers, the sidebar, the phone top bar and bottom tab bar.
3. Overlays: every panel/sheet, dialog, confirmation, menu (⋯), dropdown, tooltip/info tip, toast and banner, and each step inside multi-step ones.
4. Controls: every button, link, icon button, tab, toggle, checkbox, radio, select, text field, file picker, copy button, and every menu item.
5. Content: every heading, label, hint, placeholder, empty-state text, error message, success message, confirmation text, badge, status word, count, date, phone number, price, tooltip text, aria-label and alt text. Copy each string exactly as written, including the ones only shown in rare states.
6. States of each component: first visit / empty, one item, typical, many (e.g. 500 guests), very long and Arabic names, missing data (no phone, no date, no venue), loading / pending, saving, success, each error branch in the code, offline / slow network, double click, permission or limit reached, deadline passed, event passed, both invitation modes (personal invitations and one shared link), and every value a status can take.
7. Data rules shown to the user: what counts as sent, opened, replied, remindable; limits (seats, guests, reminders per day, characters); what each server action can refuse and the message it returns.

STEP 2: Go through it as the user
- Open every route in the browser (dev server "invite-app") at three widths: 375px phone, 768px tablet, 1280px laptop. Also check 320px for overflow and 1440px+ for stretched layouts.
- Follow each goal from arriving to finishing; count the taps.
- Open every panel, menu, tooltip and confirmation; read every text; tab through with the keyboard; scroll to the end of every page and panel.
- States you can't reach without saving data or another account: assess them from the code and mark them "code only".

STEP 3: Check every register line against every relevant point below

A. Purpose, structure and journey
- In 5 seconds: what the page is for, where am I, what to do first.
- One clear main action per screen; secondary actions visibly quieter; no two equally loud buttons competing.
- Navigation: tab names match page titles; the current tab is marked; the back button and refresh keep the user's place (open panel, filter, scroll); links land on the right section.
- Steps and taps for each goal; anything that could be removed, merged, defaulted or remembered.
- Dead ends, loops, "what now?" moments, and anything that makes the user leave and come back.
- Hidden essentials: needed features tucked in menus, behind hover, or only on one screen size.
- Order of information: the most important first, related things together, the same order on every page.
- Overlap and duplication: two places that do the same thing differently, or show the same number differently.
- First-time vs returning use: is the empty page a helpful start, and is it fast for someone who's done it 50 times?

B. Words (every single string in the register)
- Plain words the user would say; no jargon or internal terms (token, template, queue, status, RSVP if guests wouldn't say it).
- Each button says exactly what will happen ("Send 3 invitations", not "Submit"); the button and the title of what it opens match.
- One name per thing across the whole scope (e.g. "invitation" vs "invite" vs "link"; "reply" vs "RSVP"; "Not coming" vs "Declined"). List every inconsistency.
- Numbers: plural forms ("1 guest" / "2 guests"), zero cases, counts that match what's listed.
- Dates and times: one format everywhere (day before month), relative times correct ("in 3 days", "yesterday"), time zones.
- Phone numbers, names and currency formatted consistently.
- Errors say what went wrong and how to fix it, in the user's words; no raw technical messages can reach the screen.
- Confirmations say what will happen, to whom, and whether it can be undone.
- Tone: warm, short, consistent; no blame. Grammar, spelling, capitalisation (sentence case everywhere), punctuation, apostrophes and quotes, ellipses (…), dashes, no double spaces, no trailing full stops on buttons.
- Truncation: does any text get cut ("Saja …") where the cut part matters?
- Arabic and mixed text: direction, alignment, punctuation, digits.

C. Visual design and layout (each region and component)
- Hierarchy: what the eye sees first, second, third; is that the right order?
- Spacing: consistent gaps inside and between cards; same padding for same elements; nothing cramped or floating.
- Alignment: left edges, baselines, icons with text, numbers right-aligned or tabular where compared, columns lining up with their titles.
- Typography: sizes, weights and line heights from one consistent scale; line length; headings vs body; no text smaller than 12px; numbers with tabular figures where they line up.
- Colour: one meaning per colour (success, waiting, danger, info) everywhere; text contrast at least 4.5:1 (3:1 for large text and icons); readable in sunlight; disabled states clearly disabled but still readable.
- Components: buttons, badges, chips, cards, inputs, menus, tabs and panels look and behave the same wherever they appear (size, radius, border, shadow, icon size, icon style, hover and pressed state).
- Icons: same family and weight; each matches its meaning; icon-only buttons have a visible or accessible name.
- Density and clutter: anything that could go without loss; repeated information; decoration that competes with content.
- Empty, loading and error states are designed, not blank or jumping.
- Consistency with the rest of the app and with the invitation designs' feel.

D. Responsive and phone first (each width)
- Nothing cut off, overlapping, wrapping badly, or scrolling sideways; long names, big numbers and Arabic text tested.
- Tap targets at least 44×44px with enough space between them.
- Main actions within thumb reach; nothing hidden behind the bottom tab bar, the phone top bar, the keyboard or the safe areas (notch, home bar).
- Sticky elements stick in the right place and don't cover content.
- Panels: bottom sheet on phones, side panel on larger screens; they scroll, their footer buttons stay reachable, they close by button, Escape, backdrop and back gesture.
- Tablet and laptop: no stretched lines, no huge empty areas, tables readable, nothing hidden that the phone shows (and the reverse).

E. Interaction and feedback (each control)
- Every press gives immediate feedback: pressed state, pending text ("Saving…"), disabled while working, then success or error.
- No double submits; buttons disable while saving.
- Success is confirmed where the user is looking (a toast inside an open panel, not behind it); the screen updates without a refresh.
- Destructive actions confirm once, say what's lost, and offer Undo where possible; non-destructive actions don't ask.
- Forms: labels always visible; sensible defaults; autofocus on the first field; the right keyboard on phones (tel, email, numeric); accepts common formats (local phone numbers, spaces, +); validates at the right moment; keeps what was typed after an error; Enter submits.
- Copy buttons confirm; links that leave the app say so or open in a new tab when that helps.
- Motion: short, purposeful, no layout jumps; respects reduced motion.
- Hover-only information also reachable by tap and keyboard.

F. Trust, clarity and safety
- Before any send: who receives it, from which number, what exactly they'll read, how many, and whether it can be undone.
- Before any change: what will change for guests who already have the link.
- The user can always tell the true state (sent, delivered, read, opened, replied, failed) and why something is not possible (deadline passed, no number, limit).
- Private things are marked private (the dashboard link); nothing surprising happens.

G. Accessibility (each component)
- Every control reachable and usable by keyboard, in a sensible order; focus is visible; focus moves into panels and returns when they close; Escape closes.
- Correct roles and names: buttons are buttons, links are links, tabs are tabs, dialogs are labelled, menus announce themselves; icon buttons have aria-labels; form fields have labels; errors use role="alert", status updates use aria-live.
- Colour is never the only signal; text alternatives for images and QR codes.
- Works zoomed to 200% and with larger system text.
- Language and direction set for Arabic text.

H. Speed and robustness
- First load and tab switches: speed, skeletons or blank flashes, layout shift.
- Stale data after an action, after another device changes something, after going back.
- Bad or no connection: what the user sees, and whether retrying is safe.
- Very large lists: scrolling, search and filters stay fast.
- Errors from the server reach the user as a clear message, never a crash page.

I. Cross-page consistency (do this last, across the whole scope)
- The same action, word, badge, colour, icon, date format and number format everywhere.
- Page headers, card styles, spacing and button placement follow one pattern.
- The numbers on the Overview match the Guests and Messages pages.

STEP 4: Report
1. Verdict: what works well (keep it) and the 5 changes that would help this user most.
2. Findings, grouped by page, most important first inside each page. For each:
   - ID and severity: Critical (blocks a goal, loses data or trust) / Major (confuses or slows most users) / Minor (friction) / Polish (small detail).
   - Where: page, component, element, state, screen width, and file:line; plus the register ID.
   - Problem: what the user experiences, in one or two sentences.
   - Evidence: what you saw or tested (a screenshot for anything visual) or "code only".
   - Fix: a concrete change, with the exact new wording where text is involved.
3. Cross-page consistency issues, as one table (thing, where it differs, the one version to use everywhere).
4. Coverage table: every register line with "checked live", "code only" or "not checked: why". Every line must appear.
5. Questions only I can answer (product decisions, not things you can check yourself).

Don't pad: one finding per real problem; merge duplicates; mark anything uncertain "to verify".
```
