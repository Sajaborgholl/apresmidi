"use client";

import { deleteGuests, restoreGuests } from "../guestActions";
import type { DashboardGuest } from "../_lib/format";
import type { Confirm, Say } from "./ui-client";

// Removing guests, the same way from the Guests list, the selection bar and
// the shared-link replies: the confirmation says exactly what is lost (their
// link, their reply and message), and the toast offers Undo, which puts
// everything back.

function names(list: DashboardGuest[]): string | null {
  if (list.length === 1) return list[0].name;
  if (list.length > 3) return null;
  return `${list.slice(0, -1).map((g) => g.name).join(", ")} and ${list[list.length - 1].name}`;
}

function replyText(g: DashboardGuest): string {
  if (!g.reply) return "";
  return g.reply.attending
    ? `Coming · ${g.reply.guest_count} ${g.reply.guest_count === 1 ? "person" : "people"}`
    : "Not coming";
}

export function removeConfirmText(list: DashboardGuest[], shared = false): { title: string; text: string; confirmLabel: string } {
  const named = names(list);
  const replies = list.filter((g) => g.reply).length;
  const link = shared ? "" : list.length === 1 ? "Their personal link stops working" : "Their personal links stop working";
  let lost: string;
  if (list.length === 1) {
    const g = list[0];
    lost = g.reply
      ? `${shared ? "Their" : "their"} reply (${replyText(g)})${g.reply.message ? " and message are" : " is"} deleted`
      : "";
  } else {
    lost = replies ? `${shared ? "Their" : "their"} ${replies} repl${replies === 1 ? "y is" : "ies are"} deleted` : "";
  }
  const sentence = [link, lost].filter(Boolean).join(", and ");
  return {
    title: named ? `Remove ${named}?` : `Remove ${list.length} guests?`,
    text: `${sentence ? `${sentence}. ` : ""}You can undo this right after.`,
    confirmLabel: list.length === 1 ? (shared ? "Remove" : "Remove guest") : `Remove ${list.length}`,
  };
}

export async function removeWithUndo({
  token,
  list,
  confirm,
  say,
  shared = false,
  onRemoved,
}: {
  token: string;
  list: DashboardGuest[];
  confirm: Confirm;
  say: Say;
  shared?: boolean;
  onRemoved?: () => void;
}): Promise<boolean> {
  if (list.length === 0) return false;
  const ok = await confirm({ ...removeConfirmText(list, shared), danger: true });
  if (!ok) return false;
  const r = await deleteGuests(
    token,
    list.map((g) => g.id)
  );
  if ("error" in r) {
    say(r.error, true);
    return false;
  }
  onRemoved?.();
  const who = list.length === 1 ? list[0].name : `${r.removed} guests`;
  say(`${who} ${list.length === 1 ? "was" : "were"} removed.`, {
    action: {
      label: "Undo",
      onClick: async () => {
        const u = await restoreGuests(token, r.restore);
        if ("error" in u) return say(u.error, true);
        say(list.length === 1 ? `${list[0].name} is back on your list.` : `${u.restored} guests are back on your list.`);
      },
    },
  });
  return true;
}
