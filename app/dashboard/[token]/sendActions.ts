"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rateLimit";
import { processQueue } from "@/lib/whatsappQueue";
import { MAX_NOTE_LENGTH, invitationTemplate, noteTemplate, reminderTemplate, type FilledTemplate } from "@/lib/whatsappTemplates";
import { MAX_GUESTS_PER_INVITE } from "@/lib/guestRules";
import { eventDayPassed, formatReplyBy, replyDeadlinePassed } from "@/lib/calendar";
import { REMINDER_GAP_MS } from "./_lib/format";

// Sending guests their invitations (and reminders) on WhatsApp from the
// Après-midi number, as Meta-approved templates through Kapso. Messages are
// queued here and sent by the worker (lib/whatsappQueue.ts). Authorized by the
// dashboard_token, like every dashboard action.

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// `onTheWay`: guests skipped because a message to them is already queued.
// `remindedToday`: guests skipped because they were reminded in the last day.
export type SendResult =
  | { error: string }
  | { needsConsent: true }
  | { ok: true; queued: number; onTheWay: number; remindedToday: number };

type InviteRow = {
  id: string;
  slug: string;
  host_names: string;
  event_date: string | null;
  reply_by: string | null;
  send_consent_at: string | null;
  status: string;
  templates: { category: string } | { category: string }[] | null;
};

async function liveInvite(token: string) {
  if (typeof token !== "string" || !token) return null;
  const { data } = await getSupabaseAdmin()
    .from("invites")
    .select("id, slug, host_names, event_date, reply_by, send_consent_at, status, templates(category)")
    .eq("dashboard_token", token)
    .maybeSingle();
  const invite = data as InviteRow | null;
  if (!invite || invite.status !== "live") return null;
  const rel = invite.templates;
  const category = (Array.isArray(rel) ? rel[0]?.category : rel?.category) ?? null;
  return { ...invite, category };
}

const NOT_AVAILABLE = "This dashboard link isn't working. Open it again from the message we sent you.";
// Guests can't reply after the event's day, so nothing more is sent.
const EVENT_PASSED = "Your event date has passed, so nothing more can be sent. If the date is wrong, change it on the Invitation tab.";

// Why nothing more can be sent (guests could no longer reply), or null.
function sendingClosed(invite: { event_date: string | null; reply_by: string | null }): string | null {
  if (eventDayPassed(invite.event_date)) return EVENT_PASSED;
  if (invite.reply_by && replyDeadlinePassed(invite.reply_by)) {
    return `Replies closed on ${formatReplyBy(invite.reply_by)}. To send more, move the reply deadline on the Invitation tab.`;
  }
  return null;
}
const TOO_FAST = "You've sent a lot just now — please wait a few minutes and try again.";

function cleanIds(ids: unknown): string[] {
  return Array.isArray(ids) ? [...new Set(ids.map(String))].slice(0, MAX_GUESTS_PER_INVITE) : [];
}

// A queued message: which approved template to send, its variables, and a
// readable copy for the dashboard.
function templateColumns(t: FilledTemplate) {
  return {
    body: t.preview,
    template_name: t.name,
    template_language: t.language,
    template_params: t.params,
    button_suffix: t.buttonSuffix,
  };
}

// Wakes the worker after the response is sent, so the first messages go out
// right away instead of at the next minute's run.
function kickWorker() {
  after(async () => {
    try {
      await processQueue(50_000);
    } catch (err) {
      console.error("kickWorker: failed", err);
    }
  });
}

async function guestsWithPending(inviteId: string): Promise<Set<string>> {
  const { data } = await getSupabaseAdmin()
    .from("guest_messages")
    .select("guest_id")
    .eq("invite_id", inviteId)
    .in("status", ["queued", "sending"])
    .not("guest_id", "is", null);
  return new Set((data ?? []).map((m) => m.guest_id as string));
}

// Sends (or re-sends) the invitation to these guests. The first time, the
// host confirms the guests know them and expect it (WhatsApp's business
// policy requires recipients' opt-in); `consent` records that.
export async function sendInvitations(token: string, guestIds: string[], consent = false): Promise<SendResult> {
  const invite = await liveInvite(token);
  if (!invite) return { error: NOT_AVAILABLE };
  const closedReason = sendingClosed(invite);
  if (closedReason) return { error: closedReason };
  if (!invite.send_consent_at && !consent) return { needsConsent: true };
  if (!(await rateLimit("dash-send", token, 30, 10 * 60))) return { error: TOO_FAST };

  const supabaseAdmin = getSupabaseAdmin();
  if (!invite.send_consent_at) {
    await supabaseAdmin.from("invites").update({ send_consent_at: new Date().toISOString() }).eq("id", invite.id);
  }

  const ids = cleanIds(guestIds);
  if (ids.length === 0) return { error: "Choose at least one guest." };
  const { data: guests } = await supabaseAdmin
    .from("guests")
    .select("id, name, phone, seats, token")
    .eq("invite_id", invite.id)
    .in("id", ids)
    // Guests who replied through the shared link have no number.
    .not("phone", "is", null);

  const pending = await guestsWithPending(invite.id);
  const rows = (guests ?? [])
    .filter((g) => !pending.has(g.id))
    .map((g) => ({
      invite_id: invite.id,
      guest_id: g.id,
      kind: "invite",
      to_phone: g.phone,
      ...templateColumns(
        invitationTemplate(
          { hostNames: invite.host_names, category: invite.category, eventDate: invite.event_date },
          { name: g.name, seats: g.seats },
          { siteUrl: SITE_URL, slug: invite.slug, token: g.token }
        )
      ),
    }));

  if (rows.length > 0) {
    const { error } = await supabaseAdmin.from("guest_messages").insert(rows);
    if (error) {
      console.error("sendInvitations: queue failed", error);
      return { error: "Couldn't start sending — please try again." };
    }
    kickWorker();
  }
  revalidatePath(`/dashboard/${token}/guests`);
  return { ok: true, queued: rows.length, onTheWay: (guests ?? []).filter((g) => pending.has(g.id)).length, remindedToday: 0 };
}

// A gentle reminder to guests who got their invitation but haven't replied,
// at most once a day per guest. Without ids: everyone who qualifies. Like
// invitations, the first message from the Après-midi number needs the host's
// confirmation that their guests expect it (a host who sent every invitation
// themselves hasn't given it yet).
export async function sendReminders(token: string, guestIds?: string[], consent = false): Promise<SendResult> {
  const invite = await liveInvite(token);
  if (!invite) return { error: NOT_AVAILABLE };
  const closedReason = sendingClosed(invite);
  if (closedReason) return { error: closedReason };
  if (!invite.send_consent_at && !consent) return { needsConsent: true };
  if (!(await rateLimit("dash-send", token, 30, 10 * 60))) return { error: TOO_FAST };

  const supabaseAdmin = getSupabaseAdmin();
  if (!invite.send_consent_at) {
    await supabaseAdmin.from("invites").update({ send_consent_at: new Date().toISOString() }).eq("id", invite.id);
  }
  let query = supabaseAdmin
    .from("guests")
    .select("id, name, phone, seats, token, self_sent_at, first_opened_at")
    .eq("invite_id", invite.id)
    .not("phone", "is", null);
  const ids = guestIds ? cleanIds(guestIds) : null;
  if (ids) query = query.in("id", ids);
  const [{ data: guests }, { data: replies }, { data: messages }] = await Promise.all([
    query,
    supabaseAdmin.from("rsvps").select("guest_id").eq("invite_id", invite.id).not("guest_id", "is", null),
    supabaseAdmin
      .from("guest_messages")
      .select("guest_id, kind, status, created_at, to_phone")
      .eq("invite_id", invite.id)
      .in("kind", ["invite", "reminder"]),
  ]);
  // An invitation only counts if it reached the guest's current number.
  const phoneOf = new Map((guests ?? []).map((g) => [g.id, g.phone]));

  const replied = new Set((replies ?? []).map((r) => r.guest_id as string));
  // Guests the host sent their link themselves, or who opened it: they have
  // their invitation, however it reached them.
  const invited = new Set<string>((guests ?? []).filter((g) => g.self_sent_at || g.first_opened_at).map((g) => g.id));
  const remindedRecently = new Set<string>();
  const pending = new Set<string>();
  const now = Date.now();
  for (const m of messages ?? []) {
    const id = m.guest_id as string;
    if (m.kind === "invite" && ["sent", "delivered", "read"].includes(m.status) && m.to_phone === phoneOf.get(id)) invited.add(id);
    // A failed or stopped reminder never reached them, so it doesn't count.
    if (m.kind === "reminder" && !["failed", "cancelled"].includes(m.status) && now - new Date(m.created_at).getTime() < REMINDER_GAP_MS) {
      remindedRecently.add(id);
    }
    if (m.status === "queued" || m.status === "sending") pending.add(id);
  }

  // Who reminders are for: invited, and no reply yet. Of those, anyone
  // reminded today or with a message already on its way is skipped (and
  // counted, so the host is told why); everyone else is reminded.
  const awaiting = (guests ?? []).filter((g) => invited.has(g.id) && !replied.has(g.id));
  const targets = awaiting.filter((g) => !remindedRecently.has(g.id) && !pending.has(g.id));
  const rows = targets.map((g) => ({
    invite_id: invite.id,
    guest_id: g.id,
    kind: "reminder",
    to_phone: g.phone,
    ...templateColumns(
      reminderTemplate(
        { hostNames: invite.host_names, category: invite.category, eventDate: invite.event_date },
        { name: g.name },
        { siteUrl: SITE_URL, slug: invite.slug, token: g.token }
      )
    ),
  }));

  if (rows.length > 0) {
    const { error } = await supabaseAdmin.from("guest_messages").insert(rows);
    if (error) {
      console.error("sendReminders: queue failed", error);
      return { error: "Couldn't start sending — please try again." };
    }
    kickWorker();
  }
  revalidatePath(`/dashboard/${token}/guests`);
  return {
    ok: true,
    queued: rows.length,
    remindedToday: awaiting.filter((g) => remindedRecently.has(g.id)).length,
    onTheWay: awaiting.filter((g) => !remindedRecently.has(g.id) && pending.has(g.id)).length,
  };
}

// Who gets a host's note: everyone who has their invitation except those who
// said they can't come, only those coming, or the guests the host ticked
// (still only ones who have their invitation).
export type NoteAudience = "all" | "coming" | "selected";

export type NoteResult = { error: string } | { needsConsent: true } | { ok: true; queued: number; onTheWay: number };

// A short note from the host (a time change, parking, a dress-code reminder)
// to guests who already have their invitation, as the approved
// "apresmidi_host_note" template. Notes still go out after the reply
// deadline (that's often when they're needed), but not after the event day.
export async function sendNote(
  token: string,
  rawNote: string,
  audience: NoteAudience,
  guestIds: string[] = [],
  consent = false
): Promise<NoteResult> {
  const invite = await liveInvite(token);
  if (!invite) return { error: NOT_AVAILABLE };
  if (eventDayPassed(invite.event_date)) return { error: EVENT_PASSED };
  const note = String(rawNote ?? "").replace(/\s+/g, " ").trim();
  if (!note) return { error: "Write your note first." };
  if (note.length > MAX_NOTE_LENGTH) return { error: `Notes can be up to ${MAX_NOTE_LENGTH} characters.` };
  if (!["all", "coming", "selected"].includes(audience)) return { error: "Choose who gets the note." };
  if (!invite.send_consent_at && !consent) return { needsConsent: true };
  // A few notes a day is plenty; this also stops a double tap sending twice.
  if (!(await rateLimit("dash-note", token, 5, 60 * 60))) return { error: "You've sent several notes just now — please wait a little and try again." };

  const supabaseAdmin = getSupabaseAdmin();
  if (!invite.send_consent_at) {
    await supabaseAdmin.from("invites").update({ send_consent_at: new Date().toISOString() }).eq("id", invite.id);
  }
  let query = supabaseAdmin
    .from("guests")
    .select("id, name, phone, self_sent_at, first_opened_at")
    .eq("invite_id", invite.id)
    .not("phone", "is", null);
  if (audience === "selected") {
    const ids = cleanIds(guestIds);
    if (ids.length === 0) return { error: "Tick the guests who should get the note." };
    query = query.in("id", ids);
  }
  const [{ data: guests }, { data: replies }, { data: messages }] = await Promise.all([
    query,
    supabaseAdmin.from("rsvps").select("guest_id, attending").eq("invite_id", invite.id).not("guest_id", "is", null),
    supabaseAdmin
      .from("guest_messages")
      .select("guest_id, kind, status, to_phone")
      .eq("invite_id", invite.id)
      .in("kind", ["invite", "note"]),
  ]);
  const phoneOf = new Map((guests ?? []).map((g) => [g.id, g.phone]));
  const attending = new Map((replies ?? []).map((r) => [r.guest_id as string, Boolean(r.attending)]));
  // Has their invitation: sent by the host, opened, or delivered by us to
  // their current number. Only they get notes.
  const invited = new Set<string>((guests ?? []).filter((g) => g.self_sent_at || g.first_opened_at).map((g) => g.id));
  const notePending = new Set<string>();
  for (const m of messages ?? []) {
    const id = m.guest_id as string;
    if (m.kind === "invite" && ["sent", "delivered", "read"].includes(m.status) && m.to_phone === phoneOf.get(id)) invited.add(id);
    if (m.kind === "note" && (m.status === "queued" || m.status === "sending")) notePending.add(id);
  }
  const audienceGuests = (guests ?? []).filter((g) => {
    if (!invited.has(g.id)) return false;
    if (audience === "coming") return attending.get(g.id) === true;
    if (audience === "all") return attending.get(g.id) !== false;
    return true;
  });
  const targets = audienceGuests.filter((g) => !notePending.has(g.id));
  const e = { hostNames: invite.host_names, category: invite.category, eventDate: invite.event_date };
  const rows = targets.map((g) => ({
    invite_id: invite.id,
    guest_id: g.id,
    kind: "note",
    to_phone: g.phone,
    ...templateColumns(noteTemplate(e, { name: g.name }, note)),
  }));

  if (rows.length > 0) {
    const { error } = await supabaseAdmin.from("guest_messages").insert(rows);
    if (error) {
      console.error("sendNote: queue failed", error);
      return { error: "Couldn't start sending — please try again." };
    }
    kickWorker();
  }
  revalidatePath(`/dashboard/${token}/guests`);
  return { ok: true, queued: rows.length, onTheWay: audienceGuests.length - targets.length };
}

// Stops messages that haven't gone out yet (already-sent ones can't be recalled).
export async function cancelQueued(token: string): Promise<{ error: string } | { ok: true; cancelled: number }> {
  const invite = await liveInvite(token);
  if (!invite) return { error: NOT_AVAILABLE };
  const { data, error } = await getSupabaseAdmin()
    .from("guest_messages")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("invite_id", invite.id)
    .eq("status", "queued")
    .in("kind", ["invite", "reminder"])
    .select("id");
  if (error) return { error: "Couldn't stop sending — please try again." };
  revalidatePath(`/dashboard/${token}/guests`);
  return { ok: true, cancelled: data?.length ?? 0 };
}
