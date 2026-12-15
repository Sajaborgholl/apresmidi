import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";

// Saves a guest's one reply (creating it, or changing the one they have).
// Used by the guest's own page (app/i/[slug]/actions.ts) and by the host
// recording a reply they got by phone or in person (the dashboard), so both
// store it the same way. `recordedByHost` marks which: a guest changing a
// reply the host recorded makes it theirs again. Seats and caps are checked
// by the callers. Returns false if it couldn't be saved.
export async function saveGuestReply(
  guest: { id: string; invite_id: string; name: string },
  reply: { attending: boolean; guest_count: number; message: string | null },
  recordedByHost: boolean
): Promise<boolean> {
  const supabaseAdmin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const { data: existing } = await supabaseAdmin.from("rsvps").select("id").eq("guest_id", guest.id).maybeSingle();

  let row: Record<string, unknown> = { ...reply, guest_name: guest.name, recorded_by_host: recordedByHost };
  const update = () => supabaseAdmin.from("rsvps").update({ ...row, updated_at: now }).eq("guest_id", guest.id);
  const save = () => (existing ? update() : supabaseAdmin.from("rsvps").insert({ ...row, invite_id: guest.invite_id, guest_id: guest.id }));
  let { error } = await save();
  // A guest's own reply must never fail because the database hasn't been
  // given rsvps.recorded_by_host yet (supabase/add-sharing-and-recorded-
  // replies.sql): save it without the mark.
  if (error && !recordedByHost && /recorded_by_host/.test(error.message ?? "")) {
    row = { ...reply, guest_name: guest.name };
    ({ error } = await save());
  }
  // Two first replies at the same moment (a double tap on two phones): the
  // other one inserted first (one reply per guest), so this one updates it.
  if (error?.code === "23505") ({ error } = await update());
  if (error) {
    console.error("saveGuestReply: failed", error);
    return false;
  }
  return true;
}
