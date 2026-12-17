"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { parseWallClock } from "@/lib/calendar";
import { getSupabaseAdmin } from "@/lib/supabase";
import { rateLimit } from "@/lib/rateLimit";
import { newGuestToken } from "@/lib/guests";
import { DEFAULT_SHARE_MESSAGE, SHARE_MESSAGE_MAX } from "@/lib/shareMessage";
import { getTemplateBySlug } from "@/lib/templates/registry";
import type { FormState } from "@/lib/types";
import { readInviteFields } from "@/lib/inviteFields";
import { PhotoError, missingPhotoSlots, uploadInvitePhotos } from "@/lib/invitePhotos";

// Saves the dashboard's "Edit invitation" screen (the customize page reused
// in edit mode). Authorized by the dashboard_token alone, same as every
// dashboard page, and only for invites that are 'live'.
//
// Only invite *content* columns are written. The slug is deliberately never
// touched, even when host names change, so the guest link the host already
// shared keeps working; status/token/owner_email/paid_at are off limits too.
//
// Same shape as createOrder: fits useActionState, redirects on success, and
// RETURNS { error } on failure so the edit screen keeps the host's changes
// and shows the message above the form.
// `returnTo` is the dashboard tab the host opened the editor from, so saving
// lands them back where they were.
export type EditReturnTo = "overview" | "invitation";

export async function updateInvite(token: string, returnTo: EditReturnTo, _prevState: FormState, formData: FormData): Promise<FormState> {
  let deadlineCleared = false;
  try {
    deadlineCleared = await saveInviteChanges(token, formData);
  } catch (err) {
    if (err instanceof EditInputError || err instanceof PhotoError) {
      return { error: err.message };
    }
    console.error("updateInvite: failed", err);
    return { error: "Something went wrong saving your changes — please try again." };
  }

  // Outside the try: redirect() works by throwing, and must not be caught.
  // saved=2: saved, and the reply deadline was removed (it was after the new date).
  redirect(`/dashboard/${token}${returnTo === "invitation" ? "/invitation" : ""}?saved=${deadlineCleared ? 2 : 1}`);
}

// Something wrong with what the host submitted; its message is shown as-is.
class EditInputError extends Error {}

// Returns true when the reply deadline was removed because the event moved
// to before it.
async function saveInviteChanges(token: string, formData: FormData): Promise<boolean> {
  const supabaseAdmin = getSupabaseAdmin();

  const { data: invite } = await supabaseAdmin
    .from("invites")
    .select("id, slug, status, photo_urls, reply_by, templates(slug)")
    .eq("dashboard_token", token)
    .maybeSingle();

  if (!invite || invite.status !== "live") {
    throw new EditInputError("This dashboard link isn't working. Open it again from the message we sent you.");
  }

  // Same size/format rules as a new order: lib/inviteFields.ts.
  const read = readInviteFields(formData);
  if ("error" in read) {
    throw new EditInputError(read.error);
  }
  const { hostNames, eventDate, venueName, venueMapUrl, dressCode, guestMessage, highlights } = read.fields;

  const rel = invite.templates as { slug: string } | { slug: string }[] | null;
  const templateSlug = Array.isArray(rel) ? rel[0]?.slug : rel?.slug;
  const fields = getTemplateBySlug(templateSlug)?.fields;

  if (fields?.host_names && !hostNames) {
    throw new EditInputError("Please enter the host names.");
  }
  // Same rules as a new order: a date, and every photo slot filled (a new
  // file or the one already saved).
  if (fields?.event_date && !eventDate) {
    throw new EditInputError("Please choose the event date and time.");
  }
  const missing = missingPhotoSlots(formData, fields?.photoCount ?? 0, invite.photo_urls ?? []);
  if (missing.length > 0) {
    throw new EditInputError(`Please add ${missing.length === 1 ? "the missing photo" : "all the photos"} (photo ${missing.join(", ")}).`);
  }

  const update: Record<string, unknown> = {};
  // Only fields this template's manifest actually shows are written, so a
  // field the form never rendered (and so never submitted) can't be wiped.
  if (fields?.host_names) update.host_names = hostNames;
  if (fields?.event_date) update.event_date = eventDate;
  // A reply deadline can't be after the event's day: moving the event
  // earlier than it removes it (the host is told on the next screen).
  let deadlineCleared = false;
  const day = fields?.event_date ? parseWallClock(eventDate) : null;
  if (day && invite.reply_by) {
    const eventDay = `${day.year}-${String(day.month).padStart(2, "0")}-${String(day.day).padStart(2, "0")}`;
    if (String(invite.reply_by).slice(0, 10) > eventDay) {
      update.reply_by = null;
      deadlineCleared = true;
    }
  }
  if (fields?.venue_name) update.venue_name = venueName;
  if (fields?.venue_map_url) update.venue_map_url = venueMapUrl;
  if (fields?.dress_code) update.dress_code = dressCode;
  if (fields?.guest_message) update.guest_message = guestMessage;
  if (fields?.highlights) update.highlights = highlights;
  if (fields && fields.photoCount > 0) {
    const photoUrls = await uploadInvitePhotos(supabaseAdmin, formData, invite.slug, fields.photoCount, {
      existing: invite.photo_urls ?? [],
      versioned: true,
    });
    update.photo_urls = photoUrls;
  }

  const { error } = await supabaseAdmin.from("invites").update(update).eq("id", invite.id);
  if (error) {
    throw new Error(`Could not save your changes: ${error.message}`);
  }
  return deadlineCleared;
}

// The host's reply deadline (the Invitation tab): replies close after that
// day, and sending stops. `date` is "YYYY-MM-DD", or null to remove it. It
// can't be in the past, nor after the event's day.
export async function setReplyDeadline(token: string, date: string | null): Promise<{ error: string } | { ok: true }> {
  if (typeof token !== "string" || !token) return { error: "This dashboard link isn't working. Open it again from the message we sent you." };
  const supabaseAdmin = getSupabaseAdmin();
  const { data: invite } = await supabaseAdmin
    .from("invites")
    .select("id, status, event_date")
    .eq("dashboard_token", token)
    .maybeSingle();
  if (!invite || invite.status !== "live") return { error: "This dashboard link isn't working. Open it again from the message we sent you." };

  let value: string | null = null;
  if (date) {
    const m = String(date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const day = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
    if (!m || Number.isNaN(day) || new Date(day).toISOString().slice(0, 10) !== date) {
      return { error: "Please choose a valid date." };
    }
    const now = new Date();
    if (day < Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) {
      return { error: "The deadline can't be in the past." };
    }
    const event = parseWallClock(invite.event_date);
    if (event && day > Date.UTC(event.year, event.month - 1, event.day)) {
      return { error: "The deadline must be on or before your event day." };
    }
    value = date;
  }

  const { error } = await supabaseAdmin.from("invites").update({ reply_by: value }).eq("id", invite.id);
  if (error) {
    console.error("setReplyDeadline: failed", error);
    return { error: "Couldn't save the deadline — please try again." };
  }
  revalidatePath(`/dashboard/${token}`, "layout");
  return { ok: true };
}

// The host's own words for invitations they send themselves (the guest
// Share panel): "{name}" and "{link}" are filled per guest. Null or empty
// goes back to the default text (lib/shareMessage.ts).
export async function setShareMessage(token: string, text: string | null): Promise<{ error: string } | { ok: true }> {
  if (typeof token !== "string" || !token) return { error: "This dashboard link isn't working. Open it again from the message we sent you." };
  const value = typeof text === "string" ? text.trim() : "";
  if (value.length > SHARE_MESSAGE_MAX) return { error: `Please keep your message under ${SHARE_MESSAGE_MAX} characters.` };
  if (!(await rateLimit("dash-share-message", token, 30, 10 * 60))) {
    return { error: "That's a lot of changes at once — please wait a minute and try again." };
  }
  const supabaseAdmin = getSupabaseAdmin();
  const { data: invite } = await supabaseAdmin.from("invites").select("id, status").eq("dashboard_token", token).maybeSingle();
  if (!invite || invite.status !== "live") return { error: "This dashboard link isn't working. Open it again from the message we sent you." };

  // The suggested text itself isn't stored, so it keeps up with any change.
  const stored = value && value !== DEFAULT_SHARE_MESSAGE ? value : null;
  const { error } = await supabaseAdmin.from("invites").update({ share_message: stored }).eq("id", invite.id);
  if (error) {
    console.error("setShareMessage: failed", error);
    return { error: "Couldn't save your message — please try again." };
  }
  revalidatePath(`/dashboard/${token}`, "layout");
  return { ok: true };
}

// The Guests tab's choice of how to invite: 'personal' (each guest gets
// their own link with their name) or 'shared' (one link for everyone; guests
// write their name and how many are coming). Choosing 'shared' creates the
// link if there isn't one; choosing 'personal' clears it, so the old shared
// link stops taking replies (it still opens the invitation, view-only).
// Guests and replies already there stay either way.
export type InviteMode = "personal" | "shared";

export async function setInviteMode(
  token: string,
  mode: InviteMode
): Promise<{ error: string } | { ok: true; code: string | null }> {
  if (typeof token !== "string" || !token) return { error: "This dashboard link isn't working. Open it again from the message we sent you." };
  if (mode !== "personal" && mode !== "shared") return { error: "Please choose one of the two options." };
  if (!(await rateLimit("dash-invite-mode", token, 30, 10 * 60))) {
    return { error: "That's a lot of changes at once — please wait a minute and try again." };
  }
  const supabaseAdmin = getSupabaseAdmin();
  const { data: invite } = await supabaseAdmin
    .from("invites")
    .select("id, status, open_rsvp_token")
    .eq("dashboard_token", token)
    .maybeSingle();
  if (!invite || invite.status !== "live") return { error: "This dashboard link isn't working. Open it again from the message we sent you." };

  const code = mode === "shared" ? (invite.open_rsvp_token ?? newGuestToken()) : null;
  const { error } = await supabaseAdmin
    .from("invites")
    .update({ invite_mode: mode, open_rsvp_token: code })
    .eq("id", invite.id);
  if (error) {
    console.error("setInviteMode: failed", error);
    return { error: "Couldn't save your choice — please try again." };
  }
  revalidatePath(`/dashboard/${token}`, "layout");
  return { ok: true, code };
}
