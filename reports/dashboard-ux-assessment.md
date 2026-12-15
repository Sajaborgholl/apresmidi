# Host dashboard: full UI / UX assessment

**Date:** 15 December 2026.
**Method:** [docs/prompts/ux-assessment-full.md](../docs/prompts/ux-assessment-full.md).
**Scope:** every page, panel, menu, control and string of the host dashboard:
- `app/dashboard/**`, and the components and actions it uses;
- the recover page;
- the edit screen (`CustomizePanel` in edit mode);
- the guest previews it embeds.

**How it was checked:**
- **Live:** the Sultan & Jana invitation (personal invitations mode) at 320, 375, 768 and 1280px. I opened every page, panel and menu but saved nothing and sent nothing.
- **Code:** all ~35 files were read, in four parts in parallel. Every Major and Critical code finding below was re-checked against the code before it went into this report.
- **Not reachable live**, so judged from code ("code only"): shared-link mode, a closed deadline, a passed event, an empty list, errors, and slow or offline connections.

Severity: **Critical** (blocks a goal or risks data or trust) · **Major** (confuses or slows most hosts) · **Minor** (friction) · **Polish** (detail).

---

## 1. Verdict

**What works well, keep it:**
- The "Next step" card on the Overview: one clear thing to do, worded for the exact situation.
- Personal invitations: each guest's panel gathers every way to send in one place.
- The sending engine and its safety rules: consent before the first send, one reminder a day, stop sending.
- The import preview, which checks everything before adding.
- Plain, warm wording on most screens.
- Phone-first panels: bottom sheets on phones, side panels on larger screens.
- No page scrolls sideways at 320px.

**The 5 changes that would help hosts most:**
1. **Make the phone's "Copy link" button safe** (S-01). It copies the private dashboard link, and it's the most visible button on every phone screen. A host who taps it to share the invitation hands their guest list to everyone.
2. **Make "sent" and "reminded" tell the truth** (SD-01 to SD-05):
   - a failed reminder turns a guest back into "not invited";
   - reminder counts ignore the one-a-day rule;
   - "38 skipped" is wrong;
   - hosts who sent everything themselves can't send reminders.
3. **Stop actions from reaching guests the host can't see** (G-01): ticked guests stay selected after the filter changes, and Remove deletes them. Also fix the phone selection bar, which hides Remove and the close button off-screen (G-02).
4. **Accept phone numbers the way Lebanese hosts type them, and reject typos** (A-01 to A-03):
   - editing a guest treats "70 123 456" as a foreign number;
   - "70 12" is accepted;
   - Arabic digits fail.
5. **Make Arabic work end to end** (X-01, X-02):
   - CSV exports open as garbage in Excel (no BOM);
   - no text has `dir="auto"`, so Arabic names and notes sit on the wrong side with their quote marks flipped.

Also high on the list:
- a branded "this link doesn't work" page instead of the bare black 404 (S-02);
- loading feedback between tabs (S-03);
- one name for "Messages / notes" (N-01).

**I broke one thing in the last round:** the new first-name greeting turns "The Haddad family" into "The", giving "Hi The!" and "Record The's reply" (SD-14).

---

## 2. Findings by page

### Shell: navigation, top bar, tab bar, sidebar, errors, loading

- **S-01 · Critical** · `Sidebar.tsx:116-133`, live at 375px.
  - **Problem:** on phones the top bar's "Copy link" copies the **private dashboard link**. The label doesn't say so, the "don't forward it" warning exists only on desktop, and the lock icon reads as "secure". Hosts who want to share their invitation will copy this.
  - **Fix:**
    - Rename the button "My private link", with a Copy icon and at least 44px tall.
    - Tapping it opens a small panel:
      - title "Your private dashboard link";
      - text "Only for you. Anyone with this link can see and change your guest list, so never send it to guests.";
      - buttons "Copy my private link" and "Email it to me".
- **S-02 · Major** · `_lib/data.ts:24`, no `not-found.tsx` anywhere. Seen live.
  - **Problem:** a cut, old or mistyped dashboard link shows Next.js's plain black "404 This page could not be found.", with no branding and no way to get the link back. A brief database error shows the same page.
  - **Fix:** add `app/dashboard/[token]/not-found.tsx`:
    - title "This dashboard link doesn't work";
    - text "The link may be incomplete. WhatsApp sometimes cuts long links. Open it again from your email, or we'll send it to you.";
    - buttons "Email me my dashboard link" (to /dashboard/recover) and "Message us on WhatsApp".
  - Also make real database errors throw, so the error page shows instead of a 404.
- **S-03 · Major** · no `loading.tsx`, no pending tab state.
  - **Problem:** tapping a tab waits on 4–6 database queries with nothing on screen, and the tab highlight only moves once the page arrives. On mobile data it feels dead, so hosts tap again.
  - **Fix:** `(panel)/loading.tsx` with a skeleton (header, tiles, cards), and an instant pending tab with `useLinkStatus`.
- **S-04 · Major** · `app/layout.tsx:25`.
  - **Problem:** every dashboard page loads ~23 Google font families, all the designs' fonts, as a render-blocking stylesheet.
  - **Fix:** load only Inter and Space Grotesk for the dashboard, recover and error pages, and keep the design fonts on /i and /order. To verify in the network panel.
- **S-05 · Major** · `ui.tsx:24` (`whatsapp` button), `app/error.tsx:52`.
  - **Problem:** white text on WhatsApp green #25D366 is about 2:1, unreadable in sunlight. It's used on shared mode's "Share on WhatsApp".
  - **Fix:** use ink text on the green (about 7.6:1).
- **S-06 · Minor** · `app/error.tsx`.
  - **Problem:** a server error loses the sidebar, and "Back to the homepage" takes the host out of their dashboard. The "Reference" text is 11px at opacity 40.
  - **Fix:** `(panel)/error.tsx`, which keeps the sidebar:
    - title "We couldn't load this page";
    - text "Check your connection and try again. Your guest list is safe.";
    - button "Try again";
    - reference text at 12px, opacity 60.
- **S-07 · Minor** · `Sidebar.tsx:143,157-161`. Seen live.
  - **Problem:** the Messages badge (phone: blue at 9.5px, 3.5:1 contrast; desktop: a grey pill) shows the total number of notes forever. It looks like an unread count that never clears.
  - **Fix:** count only new notes, or drop the badge. Use at least 11px.
- **S-08 · Minor** · `Sidebar.tsx:42-50,127`.
  - **Problem:** the aria-label overrides the visible "Copied", so screen readers never hear it. A failed copy does nothing.
  - **Fix:** announce the result; on failure, "Couldn't copy. Copy the address from your browser's address bar instead."
- **S-09 · Minor** · `AutoRefresh.tsx:14-16`.
  - **Problem:** refreshes every 15s even when the tab is hidden or the phone is offline, using mobile data.
  - **Fix:** skip when `document.hidden` or offline, and refresh on `visibilitychange` and `online`.
- **S-10 · Minor (to verify)** · `globals.css` (`--dash-topbar: 53px`).
  - **Problem:** with larger system text the top bar grows, and the Guests toolbar slides under it.
  - **Fix:** give the top bar a fixed height, or measure it.
- **S-11 · Polish** · `(panel)/layout.tsx:11`.
  - **Problem:** every tab has the same browser title.
  - **Fix:** "Guests · Après-midi", "Overview · Après-midi", and so on.
- **S-12 · Polish** · `Sidebar.tsx:67`. Seen live.
  - **Problem:** the desktop sidebar card says "Sultan & Jana / Sultan & Jana · In 158 days", and the countdown appears again in the page header.
  - **Fix:** show the design name only if it differs from the host names; show the countdown once.
- **S-13 · Polish** · `ui.tsx:268`.
  - **Problem:** the countdown says "In 1 day" and "1 day ago".
  - **Fix:** "Tomorrow" / "Yesterday".

### Overview (`(panel)/page.tsx`)

- **O-01 · Minor** · `:150-153,177`. Seen live.
  - **Problem:** recent activity shows the same kind of reply three ways: "Is coming · 1 person", "Is coming · 1" (no unit, for earlier replies) and "Can't make it". Tiles and badges say "Coming" / "Not coming".
  - **Fix:** "Coming · 1 person", "Not coming", "Changed reply: now coming · 3 people".
- **O-02 · Minor** · live.
  - **Problem:** activity and Latest notes include replies from **removed** guests (Earlier replies) with no mark, so the same note can show twice. Sultan & Jana shows "Coming to the pre-wedding" twice.
  - **Fix:** tag these "Earlier reply", or leave them out of Latest notes.
- **O-03 · Minor** · `:76`.
  - **Problem:** "Change the deadline" lands at the top of the Invitation tab.
  - **Fix:** link to `/invitation#reply-deadline`.
- **O-04 · Minor** · `:83`.
  - **Problem:** the button "Choose" doesn't say what it does.
  - **Fix:** "Choose how to invite".
- **O-05 · Minor** · `:67-68`.
  - **Problem:** after the event, "Read your guests' notes" shows even when there are no notes, and leads to an empty page.
  - **Fix:** when there are none, show "See your guest list".
- **O-06 · Minor** · `:129`.
  - **Problem:** in shared mode the step "Share your link" stays "Not yet" until someone replies, even after the host has shared it.
  - **Fix:** step "First reply", with detail "No replies yet" / "Done".
- **O-07 · Minor** · `:238-250`.
  - **Problem:** a step's "done" is shown only by an icon, and "—" means nothing to a screen reader.
  - **Fix:** sr-only "Done" / "Next step", and show "Not yet" instead of "—".
- **O-08 · Minor** · `:258-336`.
  - **Problem:** on a first visit, four "0" tiles and two empty cards compete with the Next step card.
  - **Fix:** hide them until there are guests or replies.
- **O-09 · Minor** · `:260,271`.
  - **Problem:** in shared mode, "People coming" sits next to "Coming", whose hint says "guests" although it counts replies. The hint "counting everyone" repeats the info tip.
  - **Fix:** hint "reply/replies"; drop "counting everyone".
- **O-10 · Minor** · `:159-168`.
  - **Problem:** activity rows can't be tapped, so a "couldn't be delivered" row is a dead end.
  - **Fix:** link each row to the guest, or to the Guests tab.
- **O-11 · Minor** · `ui.tsx:138`.
  - **Problem:** the header subtitle is ink at 60% on cream, about 4.0:1, which fails AA.
  - **Fix:** use 70%.
- **O-12 · Polish** · live.
  - **Problem:** on phones the ghost link "Preview a guest's invitation" is indented by its padding and sits above the "Edit invitation" button.
  - **Fix:** put both on one row, or left-align the link with the button.
- **O-13 · Polish** · `:104`.
  - **Problem:** "Send to {n}".
  - **Fix:** "Send {n} invitation(s)".
- **O-14 · Polish** · `:74` vs `:118`.
  - **Problem:** one state says "Invitation tab", another "Guests page".
  - **Fix:** say "tab" in both.
- **O-15 · Polish** · `:180`.
  - **Problem:** "Invitation published / Your invitation went live" says the same thing twice.
  - **Fix:** detail "Guests can now open it".
- **O-16 · Polish** · `:55-58`.
  - **Problem:** the event line has no time, and no year for an event next year.
  - **Fix:** add both.
- **O-17 · Polish** · `:206-211`.
  - **Problem:** in shared mode with no link yet, "Preview your link" opens the sample invitation.
  - **Fix:** choose the label from the page it actually opens.
- **O-18 · Polish** · live.
  - **Problem:** "See guests" and "See all" sit lower than their card titles.

### Guests: list, toolbar, rows, selection

- **G-01 · Major** · `GuestList.tsx:211,254-306`.
  - **Problem:** ticked guests stay selected after the filter or search changes. "{n} selected", Remove, Export and Mark as sent then act on guests no longer on screen, and the confirmation only says "Remove 5 guests?".
  - **Fix:**
    - Clear or prune the selection to the visible rows when the filter or search changes.
    - Name the guests when there are 3 or fewer: "Remove Rami, Jana and Maya?".
    - Otherwise: "Remove 5 guests? (2 aren't shown by your current filter)".
- **G-02 · Major** · live at 375px.
  - **Problem:** the selection bar is wider than the screen (539px of content in 343px). "Export", "Remove" and the close × are cut off behind a sideways scroll, and the scrollbar shows. It got worse when I added "Select all" in the last round.
  - **Fix:** on phones keep "{n} selected", the main action and ×, and move Mark as sent, Export and Remove into a "More" menu. Or use two rows.
- **G-03 · Major** · `GuestList.tsx:320`.
  - **Problem:** the export's "Opened" column is raw UTC ("2026-12-15T10:22:33.000Z").
  - **Fix:** a day-first local date and time.
  - Also rename columns to match the screen:
    - "Coming" → "People coming";
    - "Message" → "Note";
    - unsent guests' Reply → "Not sent" instead of "Waiting".
- **G-04 · Minor** · `GuestList.tsx` closed state + `page.tsx:121-128`.
  - **Problem:** once the deadline passes, the mode bar says "Replies closed on …" in red with "Change date", and the amber banner right below says the same with a second "Change date". After the event, the bar can still say "No reply deadline · Set a date".
  - **Fix:** one message, in amber; hide the deadline row after the event.
- **G-05 · Minor** · `GuestList.tsx:601-605`.
  - **Problem:** when sending is closed, a failed row still says "tap Send again", but that button is hidden.
  - **Fix:** "WhatsApp couldn't deliver it. Sending is closed; you can copy their link from ⋯ › Send or share."
- **G-06 · Minor** · `GuestList.tsx:92,129`.
  - **Problem:** why a message failed, and what "Possible duplicate" means, are only in hover tooltips, which phones and keyboards can't reach. "Possible duplicate" uses the same amber as "Waiting".
  - **Fix:** make the tag a button that shows "Same name as another guest. If it's the same person, remove one."; give it its own colour.
- **G-07 · Minor** · `GuestList.tsx:579`.
  - **Problem:** long names are cut with "…" and the full name can't be read.
  - **Fix:** `line-clamp-2` or a `title`.
- **G-08 · Minor** · `GuestList.tsx:416-429,550-560`.
  - **Problem:** with 0 guests there are three buttons: "Add guests", a disabled primary "Send invitations", and "Add your first guest". The subtitle repeats the empty-state text. When everyone has replied, the primary "Send invitations" has nobody to send to.
  - **Fix:** hide the send button in both cases; drop the subtitle when there are 0 guests.
- **G-09 · Minor** · `GuestList.tsx:561-564`.
  - **Problem:** "No guests match" has no way out.
  - **Fix:** a "Show all guests" button.
- **G-10 · Minor** · `GuestList.tsx:280-305,372-391`.
  - **Problem:** Remove has no pending state (a double tap removes twice). "Mark as sent" has no try/catch, so offline it sticks on "Saving…".
  - **Fix:** fade and disable the row while it's being removed; on failure, "No connection. Nothing was changed. Try again."
- **G-11 · Minor** · `GuestList.tsx:648`.
  - **Problem:** the selection bar has no role or label, and "{n} selected" isn't announced.
  - **Fix:** `role="toolbar" aria-label="Selected guests"`, and announce the count.
- **G-12 · Minor** · `ui-client.tsx` Menu.
  - **Problem:** the phone sort menu marks the current sort only with an icon.
  - **Fix:** `menuitemradio` with `aria-checked`.
- **G-13 · Minor** · `page.tsx:65`.
  - **Problem:** Earlier replies says "…or sent through your general link before guest lists.", which is history the host won't understand.
  - **Fix:** "Replies from guests you've removed, and from before you had a guest list."
- **G-14 · Minor** · `GuestsTable.tsx:30-41,69-76`.
  - **Problem:** Earlier replies' "Export" ignores the filter and search. "No replies match" gives no hint.
  - **Fix:** "Export all", or export only what's shown; add "Try another name or clear the filter."
- **G-15 · Minor** · live at 320px.
  - **Problem:** the primary "Send reminders" wraps under the secondary "Add guests". The search placeholder is cut to "Search name or numb", and the top bar name to "Sultan & J…".
  - **Fix:** put the primary first, or full width, and shorten the placeholder to "Search guests".
- **G-16 · Polish** · `page.tsx:139`.
  - **Problem:** "0 of 1 seats confirmed".
  - **Fix:** singular for 1.
- **G-17 · Polish** · the paused banner.
  - **Problem:** "Sending is paused on our side" is red, which reads as the host's fault.
  - **Fix:** amber.

### Adding and editing guests (`AddGuestsSheet`, `GuestForm`, `guestImport`, `guestActions`)

- **A-01 · Major** · `GuestForm.tsx:37,47`. Seen live.
  - **Problem:** Edit guest has no country picker and shows the number raw ("+96170664401"). If the host types a local "70 123 456", it's silently saved as a foreign number and later fails to deliver.
  - **Fix:** show the country picker when editing too, preselected from the stored number; show the number formatted.
- **A-02 · Major** · `guestImport.ts:19`, `guestRules.ts:93`.
  - **Problem:** typos pass the check. "70 12" becomes +961 7012, which is accepted. Gulf numbers typed locally (9 digits) are taken as international and stored wrong.
  - **Fix:**
    - Check the length per country. For Lebanon: 7 digits starting with 3, or 8 digits starting 70/71/76/78/79/81.
    - Treat a number as "already has a code" only if it starts with a known dial code.
    - Error: "That number looks too short. Type it as you'd dial it, e.g. 70 123 456 or 03 123 456."
- **A-03 · Major (to verify)** · `guestImport.ts:15`, `guestRules.ts:88`, search.
  - **Problem:** Arabic-Indic digits (٠-٩, ۰-۹) from Arabic keyboards and contacts are thrown away. Valid numbers fail, and search finds nothing.
  - **Fix:** convert them to 0-9 first.
- **A-04 · Major** · `AddGuestsSheet.tsx:116-118,146`, `guestActions.ts:111-126`.
  - **Problem:** the import preview counts numbers already on the list, and numbers repeated in the file, as "ready". "48 of 50 ready" then becomes "45 added". A repeat inside the file is reported as "already on your list".
  - **Fix:**
    - Flag them in the preview: "Already on your list (as Rami Haddad)" and "Same number as row 12".
    - Server reason for in-file repeats: "This number appears twice in your file."
- **A-05 · Major (to verify)** · `guestImport.ts:202`.
  - **Problem:** a CSV saved by Excel on Arabic Windows (Windows-1256) imports Arabic names as "���", and the preview accepts them.
  - **Fix:** decode it again as Windows-1256, or warn: "Arabic names in this file look broken. In Excel choose Save as › Excel workbook (.xlsx), or CSV UTF-8, and try again."
- **A-06 · Minor** · live at 1280px; `GuestForm.tsx:74`.
  - **Problem:** when the panel opens, focus goes to the tabs or the ×, not Name. After "Add guest", focus stays on the button, so the host taps Name again for every guest.
  - **Fix:** focus Name after the panel opens and after each add.
- **A-07 · Minor** · live (`labels` empty).
  - **Problem:** the "WhatsApp number" field has no linked label. Helper text and errors aren't linked to fields (`aria-describedby`, `aria-invalid`). `required` shows the browser's own grey bubble, in the phone's language, before the app's error.
  - **Fix:** link the label, add `noValidate`, and link the hints and errors.
- **A-08 · Minor** · live.
  - **Problem:** the country picker is cut to "+961 Le…" even at 1280px; the list is alphabetical, with Lebanon in the middle. On the contacts tab, "Numbers without a country code are from" sits at the very bottom, after the instructions and the file picker. With the Android picker the numbers are already converted by then.
  - **Fix:** a wider picker or "🇱🇧 +961"; Lebanon, UAE, Saudi Arabia, Qatar, Kuwait, France and the US first; put the picker above the pick and upload buttons.
- **A-09 · Minor** · `AddGuestsSheet.tsx:183,194-200`.
  - **Problem:** preview numbers aren't Excel row numbers, and problem rows don't show the number that failed. A contact with no number gets the long phone error.
  - **Fix:** "Row 4" plus the raw number; "No WhatsApp number".
- **A-10 · Minor** · `AddGuestsSheet.tsx:125-129`.
  - **Problem:** skip reasons are lowercased into the toast, giving "(enter a full whatsapp number with the country code (e.g. …))".
  - **Fix:** short reasons: "no number", "already on your list", "list full".
- **A-11 · Minor** · `guestActions.ts:110-112`.
  - **Problem:** an import can push the list past 500 when there are shared-link guests with no number. The preview doesn't warn about room.
  - **Fix:** count every guest, and show "Your list has room for {n} more."
- **A-12 · Minor** · `guestActions.ts:167-169`.
  - **Problem:** editing a guest someone else just removed says "Couldn't save this guest — please try again.", and retrying can't work.
  - **Fix:** "This guest isn't on your list anymore."
- **A-13 · Minor** · `AddGuestsSheet.tsx:79-80,112`.
  - **Problem:** two errors are dead ends.
  - **Fix:**
    - "Couldn't open your contacts. Try again, or upload a contacts file (.vcf)."
    - "We couldn't find any guests in that file. Put names in the first column and WhatsApp numbers in the second, or use the Excel template."
- **A-14 · Minor (to verify)** · `guestImport.ts:107`.
  - **Problem:** Excel can shorten long numbers to "9.61707E+10", which become the wrong digits without any warning.
  - **Fix:** flag the row: "Excel shortened this number. Format the column as Text and save again."
- **A-15 · Minor** · live.
  - **Problem:** the contacts tab's "Here, export your contacts…" is unclear, and the panel's height jumps when switching tabs.
  - **Fix:** "On this device, export your contacts as a file and choose it below…"
- **A-16 · Minor** · `GuestForm.tsx:116-131`.
  - **Problem:** the seat buttons are 36px, and the group has 10 tab stops with no arrow keys. On phones, "9 10" sit alone on a second line.
  - **Fix:** 44px buttons with a roving tabindex, or a − / + stepper like Record reply.
- **A-17 · Polish** · live.
  - **Problem:** "Edit guest" doesn't name the guest, while Record reply does ("Record Saja's reply").
  - **Fix:** "Edit Saja Borghol".
- **A-18 · Polish** · `guestActions.ts:198`.
  - **Problem:** "{name} had replied for 4; their reply is now 2 to match the seats."
  - **Fix:** "…had replied for 4 people; their reply is now 2, to match their seats."

### Record a reply (`RecordReplySheet`)

- **R-01 · Minor** · live.
  - **Problem:** "Save reply" is active before Coming or Not coming is picked; it only errors after the tap.
  - **Fix:** disable it until one is chosen.
- **R-02 · Minor** · `RecordReplySheet.tsx:107-127`.
  - **Problem:** the − / + buttons are 40px, and the counter shows even when only 1 seat is possible.
  - **Fix:** 44px; when there's 1 seat, show "1 seat" instead.
- **R-03 · Polish** · toast.
  - **Problem:** "Saved: Saja is coming (3)." and "Saved: Saja can't make it.".
  - **Fix:** "Saved: Saja Borghol is coming, 3 people." and "Saved: Saja Borghol is not coming."

### How to invite: chooser and switch panel (`InviteModeChooser`)

- **M-01 · Minor** · live, `guests/page.tsx:48`.
  - **Problem:** the switch panel says "Your 1 guest keeps their personal link" while the list says "2 guests", because guests who came through the shared link aren't counted.
  - **Fix:** "The 1 guest you added keeps their personal link. Everyone stays in your list."
- **M-02 · Polish** · `InviteModeChooser.tsx:222,245`.
  - **Problem:** the buttons "Switch" and "Change how" are vague, and the chooser's heading repeats the page subtitle.
  - **Fix:** "Switch to one shared link" / "Switch to personal invitations"; "Change"; drop the subtitle.

### Sending: bulk panel, guest panel, guided flow (`SendSheet`, `GuestShareSheet`, `GuidedSendSheet`, `useSender`, `sendActions`, `format.ts`)

- **SD-01 · Major** · `format.ts:92-99` + `data.ts:78-81`.
  - **Problem:** a guest's state follows their **latest** message, which can be a reminder. A failed reminder makes the guest "not delivered":
    - they count as not invited;
    - "Invite everyone not invited yet" includes them;
    - their panel says "Send Saja their invitation".
    - After a successful reminder, "Sent by Après-midi 2h ago" reads as the invitation.
  - **Fix:** base the state on the invitation message, and show reminders separately: "Invitation sent 3d ago · reminded 2h ago · not opened yet"; "Reminder couldn't be delivered".
- **SD-02 · Major** · `format.ts:124-127`, `SendSheet.tsx:50,145`, `GuestShareSheet.tsx:284-291`.
  - **Problem:** reminder counts ignore the one-a-day rule. The button says "Send 12 reminders" and 3 go out, or the host gets a red "Nothing to send". "Remind from Après-midi" is offered an hour after the last reminder, then fails.
  - **Fix:** leave out guests reminded in the last 24 hours. Add "· {k} reminded today" to the option. On the guest's row: "Reminded 3h ago. You can remind again tomorrow."
- **SD-03 · Major** · `sendActions.ts:224`, `useSender.ts:25`.
  - **Problem:** "Remind everyone" reports every guest with a number who wasn't queued as skipped, e.g. "2 reminders on the way. 38 skipped (already on the way)."
  - **Fix:** count only the eligible guests, and say why: "3 were already reminded today; you can remind them again tomorrow."
- **SD-04 · Major** · `useSender.ts:46`, `sendActions.ts:161`.
  - **Problem:** a host who sent every invitation from their own phone never gave consent. "Send reminders" (from Après-midi) then answers "Send the invitations first; reminders can follow.", which is wrong and a dead end.
  - **Fix:** show the consent panel for reminders too.
- **SD-05 · Major** · `GuestShareSheet.tsx:228-237,347-399`.
  - **Problem:** the guest panel never shows what Après-midi will send. The only message shown is the host's own text, right under "Send from Après-midi", so hosts think their words go out. "Send again from Après-midi" re-sends with one tap and no confirmation.
  - **Fix:**
    - Add the detail "Sends our standard message: “Dear Saja Borghol, here is your invitation…”" with a "See message" option.
    - Rename the card "Your message (when you send it yourself)".
    - Confirm a re-send:
      - title "Send Saja's invitation again?";
      - text "They'll get the same WhatsApp message a second time. It can't be taken back.";
      - button "Send again".
- **SD-06 · Major** · `GuidedSendSheet.tsx:64-73,113-116`.
  - **Problem:** in the one-by-one flow, a guest is marked "Sent by you" as soon as WhatsApp opens. "Skip" doesn't undo that, and "Stop here", ×, Escape and tapping outside leave the marks with no summary and no undo.
  - **Fix:**
    - After opening, show the buttons "Sent · Next: {name}" and "Didn't send · Skip"; Skip unmarks the guest.
    - On stopping early, show the toast "{n} marked as sent by you." with Undo.
- **SD-07 · Major** · `SendSheet.tsx:249-281`.
  - **Problem:** the panel never says whether a send can be stopped or undone.
  - **Fix:**
    - From Après-midi: "Messages go out one by one, about {m} min in all. You can stop the ones not sent yet; sent ones can't be taken back."
    - From my WhatsApp: "Each guest is marked “Sent by you” when you open their chat. You can undo at the end."
- **SD-08 · Major** · `GuestShareSheet.tsx:174`, `shareMessage.ts:25-27`.
  - **Problem:** the editable message starts with the names, event and date written in as plain text. Saving it, even unchanged, freezes them, so after the host changes the date, self-sent messages still carry the old one.
  - **Fix:** use `{hosts}`, `{event}` and `{date}` placeholders; save nothing when the text equals the default; warn if a saved message mentions an old date.
- **SD-09 · Major (to verify)** · `GuidedSendSheet.tsx:122-129`.
  - **Problem:** the progress bar has one segment per guest; with about 90 or more guests it overflows a phone screen.
  - **Fix:** one progress bar with `role="progressbar"`.
- **SD-10 · Minor** · `SendSheet.tsx:130`. Seen live.
  - **Problem:** opened from "Send reminders", the panel is still titled "Send invitations".
  - **Fix:** "Send reminders" in reminder mode.
- **SD-11 · Minor** · `SendSheet.tsx:116-118`.
  - **Problem:** the panel closes before the result is known, so errors and the consent panel arrive after it's gone, and Cancel in the consent panel loses the host's choices.
  - **Fix:** show "Sending…" and close only on success.
- **SD-12 · Minor** · `SendSheet.tsx:144`.
  - **Problem:** "Start with Saja · 12" is unclear.
  - **Fix:** "Send 12 from my WhatsApp".
- **SD-13 · Minor** · `useSender.ts:19`.
  - **Problem:** "Nothing to send: those guests already have a invitation on its way…": wrong article, plural for a single guest, and a red error style.
  - **Fix:** "Nothing sent: Saja was already reminded today. You can remind them again tomorrow.", in the neutral style.
- **SD-14 · Major (introduced in my last round)** · `shareMessage.ts:17-21`.
  - **Problem:** greetingName takes the first word. The form's own example "The Haddad family" gives "Hi The!" in WhatsApp texts, "Record The's reply" and "Saved: The is coming". It also breaks "Dr. Rami", "Abou Elie", "Um Karim", "Sheikh …" and "عائلة …".
  - **Fix:**
    - Use the full name in the host's own screens.
    - In greetings, keep titles and kunyas with the next word.
    - Use the whole name when it contains "family" / "عائلة" or starts with "The".
- **SD-15 · Minor** · `GuestShareSheet.tsx`.
  - **Problems:**
    - "Send", "Remind" and "Mark as sent" don't disable while working, so double taps misfire.
    - When sending is closed, the red reason repeats on 3–4 rows, and "Mark as sent" is still offered.
    - "Not sent yet" and "Sending…" show a check icon.
  - **Fix:** a pending state; one closed banner at the top; a clock icon for those two.
- **SD-16 · Minor** · `GuestShareSheet.tsx:134`.
  - **Problem:** "Coming · 3 · replied 2h ago" is unclear, and after a week the line reads "replied 5 Mar".
  - **Fix:** "Coming, 3 people · replied 2h ago"; "on 5 Mar" for older dates.
- **SD-17 · Minor** · `shareMessage.ts:42-45`.
  - **Problem:** the reminder sent from the host's own WhatsApp is never shown and can't be edited.
  - **Fix:** show it under "Remind {name}", with Edit.
- **SD-18 · Minor** · `GuestShareSheet.tsx:205`, `CopyLinkButton.tsx`.
  - **Problem:** a blocked copy has no fallback. CopyLinkButton says nothing on failure, and its success is only an icon change that isn't announced.
  - **Fix:** "Couldn't copy. Press and hold the message below to copy it."; a visible "Copied" label, announced.
- **SD-19 · Minor** · `GuestShareSheet.tsx:351-370`.
  - **Problem:** the message editor has no autofocus and no counter, so typing silently stops at 1000 characters. Nothing says the link comes back if `{link}` is removed.
  - **Fix:** autofocus; "{n}/1000"; "If you remove {link}, it's added at the end."
- **SD-20 · Minor** · `GuidedSendSheet.tsx:133-186`.
  - **Problems:**
    - The end screen says "3 invitations opened in your WhatsApp", which clashes with the guest status "Opened".
    - "Nothing was sent" has a green check.
    - Focus is lost when the button changes, and "Welcome back" isn't announced.
  - **Fix:** "3 invitations sent from your WhatsApp"; a neutral icon for "Nothing was sent"; move focus to "Next" and announce the status.
- **SD-21 · Minor** · `SendSheet.tsx:162-168,220-226`.
  - **Problem:** keyboard focus on the send options is invisible.
  - **Fix:** a focus ring on the option card.
- **SD-22 · Minor** · `sendActions.ts:49,55`, `guests/page.tsx:122-125`.
  - **Problem:** three different "sending is closed" wordings, each naming the fix in a different place.
  - **Fix, one wording:**
    - "Replies closed on {Friday 5 March}. To send more, move the reply deadline on the Invitation tab."
    - "Your event date has passed, so nothing more can be sent. If the date is wrong, change it on the Invitation tab."
- **SD-23 · Polish** · wording.
  - "Après-midi's WhatsApp" detail → "Automatic. Guests get it from Après-midi's WhatsApp account, in your names, with delivered and read ticks."
  - Consent "please only add guests" → "please only send to guests who know you and expect your invitation."
  - "Stopped 0 messages." → "Nothing left to stop: every message had already gone out."
  - Options with 0 people look disabled but can still be picked.
  - With no event date, guests read "…their wedding soon": warn in the panel.
  - Next WhatsApp template version: "RSVP" → "reply"; "you haven't replied yet" sounds like blame.

### Shared-link mode (`SharedReplies`), code only

- **SR-01 · Minor** · `SharedReplies.tsx:85`, `invitation/page.tsx:32-34`.
  - **Problem:** the group share text "You're invited to Jad & Mariana!" reads as being invited to the people, and the host can't see it before WhatsApp opens.
  - **Fix:** "You're invited to Jad & Mariana's wedding on 17 August 2027! Open the invitation and reply here: {link}", shown above the button.
- **SR-02 · Minor** · `SharedReplies.tsx:145-154,210-212`.
  - **Problem:** the counts and words don't match:
    - the subtitle says "{n} replies" while the "All" tab counts guests;
    - "can't make it" vs "Not coming";
    - "people coming" vs "seats confirmed" in personal mode;
    - possible duplicates are added into the count without warning.
  - **Fix:** use "Not coming"; add "· {k} waiting" and "· {d} possible duplicates" to the subtitle.
- **SR-03 · Minor** · `SharedReplies.tsx:264,280-290`.
  - **Problem:** the duplicate explanation is hover-only; the note button is icon-only and about 25px.
  - **Fix:** reuse the "Note" chip and the duplicate button from the Guests list.
- **SR-04 · Polish** · row menu.
  - **Problem:** "Remove" / "Edit name" here vs "Remove guest" / "Edit guest" in personal mode.

### Notes ("Messages" tab: `messages/page.tsx`, `MessagesBoard`)

- **N-01 · Minor (product decision)** · live.
  - **Problem:** the same thing has two names. The tab, title and empty state say "Messages"; the subtitle, filter, Overview card and row chip say "notes". The Overview's empty text says "Messages guests add…". "Messages" can also be read as the WhatsApp messages the app sends.
  - **Fix:** "Notes" everywhere:
    - tab "Notes";
    - title "Notes from your guests";
    - empty state "No notes yet" / "When guests reply, they can add a note for you. Each one shows up here."
- **N-02 · Major** · `data.ts:142-149`, `MessagesBoard.tsx:36`.
  - **Problem:** a note the host typed in Record reply ("Told me on the phone…") is quoted under the guest's name as one of the "notes from your guests", and counted in the badge. The Overview does the same.
  - **Fix:** load `recorded_by_host`, drop the quote marks on those notes, and caption them "Your note".
- **N-03 · Minor** · `MessagesBoard.tsx:33-46`.
  - **Problem:** a filter with no results shows a blank area.
  - **Fix:** "No notes from guests who are coming" or "…who aren't coming".
- **N-04 · Minor** · `MessagesBoard.tsx:41`, `data.ts`.
  - **Problem:** a changed note keeps the first reply's time and place, while the Guests tab says "Changed 2h ago".
  - **Fix:** sort and show by the latest change.
- **N-05 · Minor** · live (desktop).
  - **Problem:** the filter's grey bar stretches across the whole page, unlike on Guests.
- **N-06 · Polish** · `MessagesBoard.tsx:33`.
  - **Problem:** on wide screens the columns fill top to bottom, so newest-first order runs down column 1 and then jumps.
  - **Fix:** a row-ordered grid.
- **N-07 · Polish** · `messages/page.tsx:21`.
  - **Problem:** missing comma.
  - **Fix:** "When guests reply to your invitation, they can add a note."

### Invitation tab (`invitation/page.tsx`, `ReplyDeadlineCard`, `PhonePreview`)

- **IN-01 · Major** · `invitation/page.tsx:67`. Seen live.
  - **Problem:** "View invitation" always opens `/i/slug`, the view-only page that tells people to use their personal link. The Overview's "Preview a guest's invitation" opens the named sample instead. In shared mode it looks as if replies are broken.
  - **Fix:**
    - Personal mode: "Preview a guest's invitation" → `?sample=1`.
    - Shared mode: "Open your invitation link" → `/r/code?host=1`.
    - Keep "Open view-only link" separate.
- **IN-02 · Major** · `ReplyDeadlineCard.tsx:54-70`. Seen live.
  - **Problem:** the saved deadline appears only inside the date field, as "03/05/2027", which a day-first reader takes as 3 May. The "Reply by" label is hidden.
  - **Fix:** a visible label, and under the field:
    - when set: "Guests see: Please reply by Friday 5 March.";
    - when not: "No deadline: guests can reply until your event day."
- **IN-03 · Major (to verify)** · `ReplyDeadlineCard.tsx:39-45`.
  - **Problem:** saving with no connection throws and nothing catches it, so the host gets the error page or no feedback.
  - **Fix:** catch it and show "Couldn't save. Check your connection and try again."
- **IN-04 · Major (to verify)** · `PhonePreview.tsx:17-37`.
  - **Problem:** the preview can stay on "Loading your invitation…" forever (onLoad missed before hydration, or offline). Live, it was blank for a moment with no spinner visible.
  - **Fix:** check the iframe after mount; after 10s, "The preview didn't load." with "Reload preview".
- **IN-05 · Major** · `invitation/page.tsx:188-206`.
  - **Problem:** in personal mode the full-width "Share view-only link on WhatsApp" makes it easy to send everyone a link they can't reply from, and the QR text points to "your shared reply link", which this host doesn't have.
  - **Fix:** a smaller button; text "Guests who scan it can see your invitation, but can't reply from it."
- **IN-06 · Minor** · `ReplyDeadlineCard.tsx:60-86`.
  - **Problems:**
    - After the event, every date fails with "…on or before your event day."
    - The red "Replies closed…" gives no next step.
    - Remove says "Saved." and has no "Removing…".
    - "Saved." is never announced.
  - **Fix:**
    - After the event: "Your event has passed, so replies are closed."
    - Deadline passed: "Replies closed on Friday 5 March. Choose a later date, or remove the deadline, to let guests reply again."
    - After Remove: "Deadline removed. Guests can reply until your event day."
    - Add `role="status"`.
- **IN-07 · Minor** · `ReplyDeadlineCard.tsx:26`; preview src.
  - **Problem:** the date field and the preview keep the old deadline after a refresh or a save elsewhere.
  - **Fix:** `key={reply_by}` on the card; `&v={reply_by}` on the iframe.
- **IN-08 · Minor** · `i/[slug]/page.tsx:33`.
  - **Problem:** the sample preview always shows an open reply form, even after replies close.
  - **Fix:** pass `closed`.
- **IN-09 · Minor** · `invitation/page.tsx:92-130`. Seen live.
  - **Problems:**
    - The Details card doesn't show the host names, the main words on the invitation.
    - "Design" repeats the header.
    - Its hint wraps to 4–5 lines in the label column on phones.
    - "Photos: Not set" shows for a design whose edit form has no photo field.
  - **Fix:** a "Names" row; the hint under the value; hide "Photos" when the design has none.
- **IN-10 · Minor** · `invitation/page.tsx:158-161,198-201`.
  - **Problem:** the QR code has no text alternative. "Download PNG" is rebuilt on every 15s refresh, and may open instead of downloading on iPhone.
  - **Fix:** `role="img" aria-label="QR code for your invitation link"`; rename to "Download QR code".
- **IN-11 · Polish** · live.
  - **Problem:** on phones the preview is at the very bottom, after the QR. The embedded invitation shows its own scrollbars inside the phone frame.
- **IN-12 · Polish** · nav vs title.
  - **Problem:** the nav says "Invitation" and the title "Your invitation"; the page subtitle repeats the design name.
- **IN-13 · Polish** · `SavedBanner.tsx`.
  - **Problem:** no `role="status"`; a 28px close button; teal instead of the green used for success elsewhere.
- **IN-14 · Minor (code only)** · `actions.ts:85-103`.
  - **Problem:** moving the event earlier can leave the deadline after it.
  - **Fix:** clamp or clear it, and say so in the saved banner.

### Edit screen (`/dashboard/[token]/edit`, `CustomizePanel` in edit mode)

- **E-01 · Major (to verify)** · `CustomizePanel.tsx:142-147,333-335`.
  - **Problem:** the phone's back gesture or browser Back loses unsaved edits silently. Only the on-screen link asks first.
  - **Fix:** guard history navigation as well.
- **E-02 · Minor** · live.
  - **Problem:** labels aren't linked to their fields, so screen readers hear the placeholders ("Alex & Jordan").
  - **Fix:** `htmlFor` / `id`.
- **E-03 · Minor** · live.
  - **Problem:** "Everything updates on the left as you type." is wrong on phones, where the preview is behind a button.
  - **Fix:** phone: "Tap Preview to see your changes."; desktop: "Your changes show in the preview as you type."
- **E-04 · Minor** · `edit/page.tsx:9`, `CustomizePanel.tsx:393,473,492`.
  - **Problem:** this screen says "invite" while the dashboard says "invitation", and nothing says the link stays the same.
  - **Fix:** "Edit your invitation" / "Editing your live invitation. Guests see your changes as soon as you save. Your link stays the same."
- **E-05 · Minor** · `CustomizePanel.tsx:334`.
  - **Problem:** leaving uses the browser's grey confirm box.
  - **Fix:** an in-app confirm: "Leave without saving?" / "Your changes won't be saved." / "Keep editing" / "Leave".
- **E-06 · Minor** · `CustomizePanel.tsx:418-451`.
  - **Problem:** the phone preview isn't a real dialog: no label, no focus trap, and Escape doesn't close it.
- **E-07 · Polish** · live.
  - **Problems:**
    - Tan inputs here, white inputs elsewhere.
    - The date shows as "05/22/2027 06:00 PM", month first.
    - "Save changes" works with nothing changed.

### Recover page (`/dashboard/recover`)

- **RC-01 · Major** · `recover/page.tsx:71-75`.
  - **Problem:** after sending, the page is a dead end: no other email, no contact. A host who ordered with a mistyped email is stuck.
  - **Fix:** "If this email has an invitation with us, we've sent your dashboard link to it. It can take a few minutes, so check your spam folder too. Didn't get it? [Try another email] or [Message us on WhatsApp]."
- **RC-02 · Minor** · `:97-103`.
  - **Problem:** nothing shows the request is being sent, and double taps use up the limit of 3 an hour.
  - **Fix:** "Sending…" and a disabled button.
- **RC-03 · Minor** · `:25,93-96`.
  - **Problem:** after an error the typed email is gone, and the error isn't announced or linked to the field.
- **RC-04 · Polish** · `:108`.
  - **Problem:** "Back to Après-midi" is at 60% opacity, about 4.1:1.

### Across the whole dashboard

- **X-01 · Major** · `_lib/csv.ts:19-20`.
  - **Problem:** CSV exports have no UTF-8 BOM, so Excel on Windows shows Arabic names and notes as garbage ("Ù…Ø­Ù…Ø¯"). This affects all three exports.
  - **Fix:** start the file with `﻿`.
- **X-02 · Minor** · nowhere in `app/dashboard` is `dir` set.
  - **Problem:** Arabic names and notes are drawn left-to-right: quote marks land on the wrong side and punctuation flips in toasts. Multi-line notes collapse into one line, and long URLs overflow cards.
  - **Fix:** `dir="auto"` on names, notes and inputs; `whitespace-pre-line break-words` on notes; `<bdi>` around names in sentences.
- **X-03 · Minor** · `format.ts:150-160`.
  - **Problem:** relative times are abbreviated and lowercase ("5m ago", "3d ago", "just now"); after a week the date has no year; the server's time zone is used (to verify).
  - **Fix:** "Just now", "5 min ago", "2 hours ago", "Yesterday", "3 days ago"; add the year when it isn't this year.
- **X-04 · Minor** · `ui-client.tsx:269-287`.
  - **Problem:** the filter buttons are announced as "tabs" but have no tab panels or arrow keys, and they're about 30px tall.
  - **Fix:** toggle buttons with `aria-pressed`, at least 40px.
- **X-05 · Minor** · the UI kit.
  - **Problem:** tap targets are under 44px: small buttons 34px, icon buttons 36px, info "ⓘ" ~22px, toast close ~18px, toast action ~28px, banner close 28px, seat buttons 36px, the selection bar's buttons 36px.
  - **Fix:** at least a 44px hit area.
- **X-06 · Minor** · focus.
  - **Problem:** menu items show focus only as a 5% grey background; the recover field removes its outline; custom buttons use the browser's own ring instead of the kit's blue ring.
  - **Fix:** one focus ring everywhere.
- **X-07 · Minor** · `ui-client.tsx:312`.
  - **Problem:** toasts with "Undo" vanish after 8s, even while hovered or focused.
  - **Fix:** pause on hover or focus; give action toasts at least 10s.
- **X-08 · Minor (to verify)** · `ui-client.tsx:213`.
  - **Problem:** menus always open downward and can sit under the phone tab bar; Tab leaves the menu open.
- **X-09 · Minor** · footers.
  - **Problem:** footer buttons vary:
    - primary on the left with Cancel (Record reply, Edit guest);
    - Cancel on the left, primary on the right (switch mode, confirmations);
    - primary only, no Cancel (Add guest).
    - Some actions are inline in the body and scroll away behind the keyboard.
  - **Fix:** one footer pattern, pinned.
- **X-10 · Minor** · error wording.
  - **Problem:** the same rule is worded several ways:
    - the 500 limit three ways;
    - "Names can be at most 100 characters." vs "Please keep the name under 100 characters." (100 itself is allowed);
    - "Add the guest's name." vs "Please write their name.";
    - "Couldn't…" vs "We couldn't…";
    - "Please reopen your dashboard link." vs "Your guest list isn't available right now…"
  - **Fix:** one wording for each:
    - "Your list is full (500 guests). Remove someone to add more."
    - "Names can be up to 100 characters."
    - "Add their name."
    - "This dashboard link isn't working. Open it again from the message we sent you."
    - "Photo 2 is too large. Please choose one under 5 MB."
- **X-11 · Polish** · small details.
  - Disabled buttons at opacity 40 (about 2:1).
  - Links that open a new tab don't say so.
  - Panel descriptions aren't linked with `aria-describedby`.
  - The progress bar has no text value.
  - Font sizes off the scale: 9.5, 11, 13.5 and 14.5px.
  - "About Seats confirmed" → "About seats confirmed".
  - A one-line confirmation opens as a full-height side panel on desktop, with focus starting on the ×.

---

## 3. Consistency: one version to use everywhere

| Thing | Where it differs | Use everywhere |
|---|---|---|
| Notes | "Messages" tab, title and empty state; "notes" in the subtitle, filter, Overview and chip; "Message" in the export | **Notes** |
| Not coming | "Not coming" (filters, badges); "Can't make it" (Overview, toasts, shared mode); "Can't come" (chooser mock); "can't make it" (shared subtitle) | **Not coming** |
| Coming | "Is coming · 1 person", "Is coming · 1", "Coming · 1", "Coming (3)" | **Coming · 3 people** |
| Invitation | "Invite sent / delivered / read" badges; "Edit your invite", "Editing your live invite" (edit screen); "This invite can't be edited" | **invitation** |
| Links | "Your invitation link", "Invitation link", "View-only link", "general link", "shared reply link", "one link", "shared link"; phone "Copy link" = dashboard | **invitation link** (shared, can reply) · **view-only link** (can't reply) · **private dashboard link** (host only) |
| Reply / RSVP | WhatsApp templates say "RSVP"; the app says "reply" | **reply** (templates at their next Meta approval) |
| Preview | "View invitation" (Invitation tab) vs "Preview a guest's invitation" (Overview) open different pages | **Preview a guest's invitation** (sample) + **Open view-only link** |
| Rows / lines | "rows" (Spreadsheet tab), "Lines with a problem" (preview) | **rows** |
| Seats | "Seats reserved" (form) vs "Number of seats" (template) vs "Seats" (column) | **Seats** |
| Relative time | "5m ago", "3d ago", "34 days ago", "just now" | **5 min ago · 3 days ago · Just now** |
| Sending closed | three wordings, naming the fix in different places | SD-22 |
| Limits and errors | many wordings per rule | X-10 |
| Footers | three button orders, inline or pinned | X-09 |
| WhatsApp button | green variant (Guests) vs secondary with a green icon (Invitation); white on green fails contrast | one variant, ink on green |
| Success colour | green (`--coming`) vs teal (SavedBanner) | green |
| Tab names | "Invitation" vs "Your invitation"; "Guests page" vs "Invitation tab" | match the nav; always "tab" |

---

## 4. Coverage

| Area | Item | Checked |
|---|---|---|
| **Routes** | Overview | live 320/375/768/1280 + code |
| | Guests | live 320/375/768/1280 + code |
| | Messages | live 375/1280 + code |
| | Invitation | live 375/1280 + code |
| | /event, /share redirects | code only |
| | /edit | live 375 (nothing saved) + code |
| | /dashboard/recover | live 375 (nothing submitted) + code |
| | bad token | live (black 404) |
| | server error | code only (app/error.tsx) |
| | loading | code only (no loading state exists) |
| | `?add`, `?send=invite`, `?send=reminder`, `?saved=1` | live (`?send=invite`) + code |
| **Shell** | phone top bar, bottom tab bar | live + code |
| | desktop sidebar, privacy note | live + code |
| | AutoRefresh | code only |
| | fonts | code only |
| **Overview** | header, preview and edit links | live + code |
| | Next step card | live (remindable state) + code (all 10 states) |
| | steps | live + code |
| | stat tiles, info tips | live + code |
| | Recent activity | live + code |
| | Latest notes | live + code |
| | first visit, shared mode, after event | code only |
| **Guests** | header and buttons | live + code |
| | mode/deadline bar | live + code |
| | closed banner | code only |
| | sending/paused banner | code only |
| | filters, search | live + code |
| | sort and export (desktop select, phone menu) | live + code |
| | column titles | live + code |
| | rows, badges, duplicate tag, Note chip, activity line | live + code |
| | failure hints | code only |
| | row menu | live + code |
| | remove confirmations | code only (not pressed) |
| | selection bar | live 375 + code |
| | empty / no match | code only |
| | Earlier replies table | live (collapsed) + code |
| | CSV export | code only (not downloaded) |
| **Panels** | Add guests: One guest | live 375/1280 + code |
| | Add guests: From contacts | live 375 + code |
| | Add guests: Spreadsheet | live 375 + code |
| | import preview, import errors | code only |
| | Edit guest | live 375 + code |
| | Record reply | live 375 + code |
| | Switch mode | live 375 + code |
| | Mode chooser (no mode) | code only |
| | Send panel | live 1280 (earlier today) + code |
| | Consent panel | code only |
| | Guest Share panel | live 375 (earlier today) + code |
| | Message editor | code only |
| | Guided send | code only (not opened: opening WhatsApp marks guests as sent) |
| | Stop-sending confirm | code only |
| **Shared mode** | link card, QR panel, replies, add a reply, rename, remove | code only (the test invitation is in personal mode) |
| **Messages** | header, filters, note cards | live + code |
| | empty / zero filter | code only |
| **Invitation** | header buttons | live + code |
| | Details card | live + code |
| | Reply deadline | live (set) + code (unset, passed, after event, errors) |
| | view-only link card, QR | live + code |
| | phone preview | live + code |
| | saved banner | code only |
| | shared-mode link card | code only |
| **Edit** | form, phone preview button, back link | live 375 + code |
| | leave guards | code only |
| | save errors | code only |
| **Recover** | form | live |
| | `?error`, `?sent` | code only |
| **All of it** | strings | every string in the code was read (four registers) |
| | Arabic, very long lists (500), slow or offline network, 200% zoom, screen reader | code only; nothing tested on a real device |
| | keyboard | partly live (focus in Add guests) + code |

---

## 5. Questions only you can answer

1. **"Messages" or "Notes"** for the tab (N-01)? I recommend "Notes".
2. **The phone "Copy link" button** (S-01): keep the dashboard link one tap away, behind an explanation, or remove it from the phone top bar and rely on the email?
3. **Reminders for hosts who sent everything themselves** (SD-04): should they be able to send reminders from Après-midi's number? That needs consent at that point.
4. **Guided sending** (SD-06): should a guest count as "sent" when WhatsApp opens (today), or only when the host confirms "Sent"?
5. **Replies from removed guests** (O-02): should they appear in the Overview's activity and notes at all?
6. **Phone checks per country** (A-02): strict for Lebanon only, or for every country? Strict checks could block real numbers we don't know the rules for.
