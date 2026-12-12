"use server";

import { getSupabaseAdmin } from "@/lib/supabase";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getInviteGuest, isGuestToken, newGuestToken } from "@/lib/guests";
import { cleanGuestName, MAX_GUESTS_PER_INVITE, MAX_RSVP_MESSAGE_LENGTH, MAX_SEATS_PER_GUEST, type GuestReply, type InviteGuest } from "@/lib/guestRules";
import { MAX_LENGTH } from "@/lib/validation";
import { repliesClosed } from "@/lib/calendar";

export type GuestRsvpInput = {
  token: string;
  attending: boolean;
  guest_count: number;
  message?: string | null;
};

// The only way an RSVP gets saved: from a guest's personal link. The guest
// is identified by the token in that link, so their name and their seat
// allowance come from the host's guest list — never from what the browser
// sends. Each guest has one reply, which they can change any time.
//
// Returns { error } instead of throwing, with messages written for guests;
// templates show them as-is.
export async function submitGuestRsvp(input: GuestRsvpInput): Promise<{ error: string | null; reply?: GuestReply }> {
  const token = input?.token;
  if (!isGuestToken(token)) {
    return { error: "This invitation link isn't valid." };
  }

  // Per connection, generous on purpose: a family replying from the same
  // Wi-Fi, or many guests behind one mobile-carrier IP, must get through.
  if (!(await rateLimit("rsvp", await clientIp(), 30, 10 * 60))) {
    return { error: "Too many responses right now — please try again in a few minutes." };
  }
  // Per guest: a few changes of mind are fine; a script hammering one link isn't.
  if (!(await rateLimit("rsvp-guest", token, 20, 60 * 60))) {
    return { error: "You've changed your reply a lot just now — please try again later." };
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: guest } = await supabaseAdmin
    .from("guests")
    .select("id, invite_id, name, seats, source, invites(status, is_demo, event_date, reply_by)")
    .eq("token", token)
    .maybeSingle();

  type InviteRow = { status: string; is_demo: boolean | null; event_date: string | null; reply_by: string | null };
  const rel = guest?.invites as InviteRow | InviteRow[] | null | undefined;
  const invite = Array.isArray(rel) ? rel[0] : rel;
  // Same visibility rule as the guest page: live invites (and demo rows).
  if (!guest || !invite || (!invite.is_demo && invite.status !== "live")) {
    return { error: "This invitation isn't accepting RSVPs." };
  }
  if (!invite.is_demo && repliesClosed(invite.event_date, invite.reply_by)) {
    return { error: "Replies have closed." };
  }

  const attending = input.attending === true;
  const requested = Math.floor(Number(input.guest_count));
  // A guest who replied through the shared link chooses their own number.
  const fromLink = guest.source === "link";
  const cap = fromLink ? MAX_SEATS_PER_GUEST : guest.seats;
  // Accepting is at least the guest themself, at most their seats; a decline is 0.
  const guestCount = attending ? Math.min(cap, Math.max(1, Number.isFinite(requested) ? requested : 1)) : 0;
  const message = String(input.message ?? "").trim().slice(0, MAX_RSVP_MESSAGE_LENGTH) || null;
  const now = new Date().toISOString();

  const { data: existing } = await supabaseAdmin.from("rsvps").select("id").eq("guest_id", guest.id).maybeSingle();

  const row = { attending, guest_count: guestCount, message, guest_name: guest.name };
  const update = () => supabaseAdmin.from("rsvps").update({ ...row, updated_at: now }).eq("guest_id", guest.id);
  let { error } = existing
    ? await update()
    : await supabaseAdmin.from("rsvps").insert({ ...row, invite_id: guest.invite_id, guest_id: guest.id });
  // Two first replies at the same moment (a double tap on two phones): the
  // other one inserted first (one reply per guest), so this one updates it.
  if (error?.code === "23505") ({ error } = await update());

  if (error) {
    console.error("submitGuestRsvp: save failed", error);
    return { error: "Something went wrong — please try again." };
  }
  // Their seats are what they said, so the host's totals match.
  if (fromLink) await supabaseAdmin.from("guests").update({ seats: Math.max(1, guestCount) }).eq("id", guest.id);

  return { error: null, reply: { attending, guest_count: guestCount, message } };
}

// "Opened" for the host's dashboard. Fire-and-forget from the guest's page;
// rate-limited so a script can't inflate the count.
export async function markGuestOpened(token: string): Promise<void> {
  if (!isGuestToken(token)) return;
  if (!(await rateLimit("guest-open", token, 30, 60 * 60))) return;
  const { error } = await getSupabaseAdmin().rpc("record_guest_open", { p_token: token });
  if (error) console.error("markGuestOpened: failed", error);
}

export type OpenRsvpInput = {
  code: string;
  name: string;
  attending: boolean;
  guest_count: number;
  message?: string | null;
};

type OpenInvite = { id: string; status: string; event_date: string | null; reply_by: string | null; invite_mode: string | null };

// The invite behind a shared reply link, only while the host invites that way
// and the invite is live.
async function findOpenInvite(code: string): Promise<OpenInvite | null> {
  if (!isGuestToken(code)) return null;
  const { data } = await getSupabaseAdmin()
    .from("invites")
    .select("id, status, event_date, reply_by, invite_mode")
    .eq("open_rsvp_token", code)
    .maybeSingle();
  return data && data.status === "live" && data.invite_mode === "shared" ? data : null;
}

// A reply through the shared reply link (/i/<slug>/r/<code>): there's no
// guest yet, so this creates one from the name they wrote (source 'link',
// no phone, seats = how many they said are coming) with their reply. Returns the new guest's
// token: the browser keeps it, and later changes go through submitGuestRsvp
// like any personal link.
export async function submitOpenRsvp(
  input: OpenRsvpInput
): Promise<{ error: string | null; token?: string; reply?: GuestReply }> {
  const code = input?.code;
  if (!isGuestToken(code)) return { error: "This invitation link isn't valid." };

  // Per connection (a family on one Wi-Fi may each reply), and per link so a
  // script can't fill a guest list.
  if (!(await rateLimit("open-rsvp", await clientIp(), 15, 10 * 60))) {
    return { error: "Too many responses right now — please try again in a few minutes." };
  }
  if (!(await rateLimit("open-rsvp-link", code, 150, 60 * 60))) {
    return { error: "Too many responses right now — please try again in a few minutes." };
  }

  const invite = await findOpenInvite(code);
  if (!invite) return { error: "This invitation isn't accepting replies through this link anymore." };
  if (repliesClosed(invite.event_date, invite.reply_by)) return { error: "Replies have closed." };

  const name = cleanGuestName(input.name);
  if (!name) return { error: "Please write your name." };
  if (name.length > MAX_LENGTH.personName) return { error: `Please keep your name under ${MAX_LENGTH.personName} characters.` };

  const supabaseAdmin = getSupabaseAdmin();
  const { count } = await supabaseAdmin
    .from("guests")
    .select("id", { count: "exact", head: true })
    .eq("invite_id", invite.id);
  if ((count ?? 0) >= MAX_GUESTS_PER_INVITE) {
    return { error: "This invitation can't take more replies. Please contact the host." };
  }

  const attending = input.attending === true;
  const requested = Math.floor(Number(input.guest_count));
  const guestCount = attending ? Math.min(MAX_SEATS_PER_GUEST, Math.max(1, Number.isFinite(requested) ? requested : 1)) : 0;
  const seats = Math.max(1, guestCount);
  const message = String(input.message ?? "").trim().slice(0, MAX_RSVP_MESSAGE_LENGTH) || null;
  const token = newGuestToken();

  const { data: guest, error: guestError } = await supabaseAdmin
    .from("guests")
    .insert({ invite_id: invite.id, name, phone: null, seats, token, source: "link" })
    .select("id")
    .single();
  if (guestError || !guest) {
    console.error("submitOpenRsvp: guest insert failed", guestError);
    return { error: "Something went wrong — please try again." };
  }

  const { error } = await supabaseAdmin.from("rsvps").insert({
    invite_id: invite.id,
    guest_id: guest.id,
    guest_name: name,
    attending,
    guest_count: guestCount,
    message,
  });
  if (error) {
    console.error("submitOpenRsvp: reply insert failed", error);
    // Don't leave a guest with no reply behind.
    await supabaseAdmin.from("guests").delete().eq("id", guest.id);
    return { error: "Something went wrong — please try again." };
  }

  return { error: null, token, reply: { attending, guest_count: guestCount, message } };
}

// Someone back on the shared link from the same browser: the guest their
// earlier reply created (the token their browser kept), with that reply, so
// they see it and can change it. Null if the link is off or the guest was
// removed — then they simply reply again.
export async function resumeOpenRsvp(input: { code: string; token: string }): Promise<(InviteGuest & { name: string }) | null> {
  if (!isGuestToken(input?.code) || !isGuestToken(input?.token)) return null;
  if (!(await rateLimit("open-rsvp-resume", await clientIp(), 60, 10 * 60))) return null;
  const invite = await findOpenInvite(input.code);
  if (!invite) return null;
  return getInviteGuest(invite.id, input.token);
}
