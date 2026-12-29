import { formatDay } from "@/lib/calendar";

// Pure types and helpers shared by the dashboard's server pages and its
// client components. Kept apart from data.ts, which imports the
// service-role Supabase client and must never reach the browser.

export type DashboardInvite = {
  id: string;
  slug: string;
  host_names: string;
  event_date: string | null;
  venue_name: string | null;
  venue_map_url: string | null;
  dress_code: string | null;
  guest_message: string | null;
  highlights: string[] | null;
  // The reply deadline, "YYYY-MM-DD" (null: none).
  reply_by: string | null;
  photo_urls: string[] | null;
  paid_at: string | null;
  template: { slug: string; name: string; category: string } | null;
  // The host's own words for invitations they send themselves ("{name}",
  // "{link}"). Null: the default text (lib/shareMessage.ts).
  share_message: string | null;
};

export type DashboardRsvp = {
  id: string;
  guest_name: string;
  attending: boolean;
  guest_count: number | null;
  message: string | null;
  created_at: string;
  // Set when the reply was changed later.
  updated_at?: string | null;
  // Written down by the host (the guest answered by phone or in person):
  // the note is the host's, not the guest's.
  recorded_by_host?: boolean;
};

// One WhatsApp message sent from the Après-midi number, as the dashboard
// shows it.
export type WhatsappMessage = {
  status: "queued" | "sending" | "sent" | "delivered" | "read" | "failed" | "cancelled";
  error: string | null;
  at: string;
  // When WhatsApp refused it (failed messages only): the retry time counts from here.
  failedAt?: string | null;
};

// One guest on the host's list, with their personal-link token (the dashboard
// builds and copies their link) and their reply, if any.
export type DashboardGuest = {
  id: string;
  name: string;
  // Null for a guest who replied through the shared link (and whose number
  // the host hasn't added): nothing can be sent to them on WhatsApp.
  phone: string | null;
  // "host": added by the host. "link": replied through the shared link.
  source: "host" | "link";
  seats: number;
  token: string;
  first_opened_at: string | null;
  last_opened_at: string | null;
  open_count: number;
  created_at: string;
  // When the host sent them their link themselves (their own WhatsApp, the
  // share menu, a copied link). Null: not sent that way.
  self_sent_at: string | null;
  // The invitation sent from the Après-midi number, if any: the latest
  // attempt to the guest's current number. Reminders never change it, so a
  // failed reminder can't make an invited guest look "not invited".
  delivery: WhatsappMessage | null;
  // The latest reminder sent the same way, if any (not stopped ones).
  reminder: WhatsappMessage | null;
  reply: {
    attending: boolean;
    guest_count: number;
    message: string | null;
    replied_at: string;
    changed: boolean;
    // Recorded by the host (the guest answered by phone or in person).
    recorded_by_host: boolean;
  } | null;
};

// Where WhatsApp sending stands for this invitation.
export type SendingState = {
  consented: boolean;
  // Messages still waiting to go out.
  pending: number;
  // The Après-midi number: "connected", "disconnected", "need_scan"…
  whatsapp: string;
};

// Where a guest's invitation stands, the one reading every screen uses:
//   sending   — queued or going out from the Après-midi number
//   sent_app  — the Après-midi number sent it (sent, delivered or read)
//   sent_self — the host sent their link themselves, or the guest opened it
//               (so they have it, however it reached them)
//   failed    — the Après-midi number couldn't deliver it
//   shared    — they replied through the shared link (nothing to send)
//   not_sent  — nothing yet (or the last message was stopped)
export type InviteState = "sending" | "sent_app" | "sent_self" | "failed" | "shared" | "not_sent";

export function inviteState(g: DashboardGuest): InviteState {
  const s = g.delivery?.status;
  if (s === "queued" || s === "sending") return "sending";
  if (s === "sent" || s === "delivered" || s === "read") return "sent_app";
  if (g.self_sent_at || g.first_opened_at) return "sent_self";
  if (s === "failed") return "failed";
  if (g.source === "link") return "shared";
  return "not_sent";
}

// Guests whose name appears more than once (case and spaces aside): likely
// one person added twice, or who replied twice through the shared link.
// Flagged so the host can remove one; never merged.
export function duplicateGuestIds(guests: { id: string; name: string }[]): Set<string> {
  const key = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();
  const seen = new Map<string, number>();
  for (const g of guests) seen.set(key(g.name), (seen.get(key(g.name)) ?? 0) + 1);
  return new Set(guests.filter((g) => (seen.get(key(g.name)) ?? 0) > 1).map((g) => g.id));
}

// Guests who haven't been sent their invitation yet (nothing sent, or the
// last attempt failed or was stopped). Never a guest with no number: they
// came through the shared link and have the invitation already.
export function notYetInvited(g: DashboardGuest) {
  if (!g.phone) return false;
  const state = inviteState(g);
  return state === "not_sent" || state === "failed";
}

// At most one reminder a day per guest (sendActions.ts, REMINDER_GAP_MS).
export const REMINDER_GAP_MS = 24 * 60 * 60 * 1000;

// A reminder went out (or is going out) to them in the last day, so another
// can't be sent yet. A failed one doesn't count: they never got it.
export function remindedToday(g: DashboardGuest) {
  const r = g.reminder;
  return Boolean(r && r.status !== "failed" && r.status !== "cancelled" && Date.now() - new Date(r.at).getTime() < REMINDER_GAP_MS);
}

// Guests who have their invitation (sent by the Après-midi number or by the
// host) and haven't replied: the ones reminders are for.
export function awaitingReply(g: DashboardGuest) {
  const state = inviteState(g);
  return !g.reply && Boolean(g.phone) && (state === "sent_app" || state === "sent_self");
}

// Guests a reminder can go to right now: awaiting their reply, and not
// already reminded today (sendReminders applies the same rule).
export function canRemind(g: DashboardGuest) {
  return awaitingReply(g) && !remindedToday(g);
}

export function summarizeGuests(guests: DashboardGuest[]) {
  const seatsInvited = guests.reduce((sum, g) => sum + g.seats, 0);
  const accepted = guests.filter((g) => g.reply?.attending);
  const declined = guests.filter((g) => g.reply && !g.reply.attending);
  // Same split as the Guests tab's filters: "waiting" only counts guests whose
  // invitation is out; the ones never sent anything are "notSent".
  const notSent = guests.filter((g) => !g.reply && notYetInvited(g));
  const waiting = guests.filter((g) => !g.reply && !notYetInvited(g));
  const seatsConfirmed = accepted.reduce((sum, g) => sum + (g.reply?.guest_count ?? 0), 0);
  return { seatsInvited, accepted, declined, waiting, notSent, seatsConfirmed, total: guests.length };
}

export function summarizeRsvps(rsvps: DashboardRsvp[]) {
  const accepted = rsvps.filter((r) => r.attending);
  const declined = rsvps.filter((r) => !r.attending);
  // Headcount of confirmed attendees, not just number of RSVP responses —
  // someone who accepted "+1" contributes 2 here, not 1.
  const headcount = accepted.reduce((sum, r) => sum + (r.guest_count ?? 1), 0);
  return { accepted, declined, headcount, total: rsvps.length };
}

// "just now", "5 min ago", "2 hours ago", "yesterday", "3 days ago", then the
// date ("5 Dec", with the year when it isn't this year). Lowercase, for the
// middle of a sentence ("Replied 5 min ago"); relativeTimeLabel starts with a
// capital for a time on its own.
export function relativeTime(iso: string, now = Date.now()): string {
  const then = new Date(iso);
  const minutes = Math.floor((now - then.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDay(then, { short: true, utc: false, year: then.getFullYear() !== new Date(now).getFullYear() });
}

export function relativeTimeLabel(iso: string, now = Date.now()): string {
  const t = relativeTime(iso, now);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// Whole calendar days from today to the event (negative once it's past),
// or null when the host hasn't set a date.
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  // The event's calendar day is read in UTC (see formatEventDate below);
  // today's is the server's, which is close enough for a day count.
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const e = new Date(iso);
  const eventDay = Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate());
  return Math.round((eventDay - today) / 86400000);
}

// event_date is stored from a naive datetime-local string, which Postgres
// reads as UTC — so it's formatted in UTC too, to show exactly the time the
// host typed rather than shifting it by the server's timezone.
export function formatEventDate(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: formatDay(d, { weekday: true, year: true }),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }),
  };
}
