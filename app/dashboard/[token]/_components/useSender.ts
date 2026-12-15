"use client";

import { useState, useTransition } from "react";
import { cancelQueued, sendInvitations, sendReminders, type SendResult } from "../sendActions";
import type { Confirm } from "./ui-client";

// Sending invitations and reminders, shared by the Send panel, each guest's
// row and the selection bar. The first send asks the host to confirm their
// guests expect the invitation (WhatsApp's business policy requires opt-in),
// whether it's an invitation or a reminder: `consentFor` then holds what's
// waiting on that confirmation.
type ConsentRequest = { kind: "invite" | "reminder"; ids?: string[]; count: number };
export function useSender(token: string, onNotice: (text: string, error?: boolean) => void, onSent: () => void, confirm: Confirm) {
  const [consentFor, setConsentFor] = useState<ConsentRequest | null>(null);
  const [pending, startTransition] = useTransition();

  // What happened, in words: how many are on their way, and why any were
  // left out ("3 were already reminded today").
  function report(r: SendResult, kind: "invite" | "reminder") {
    if ("error" in r) return onNotice(r.error, true);
    if ("needsConsent" in r) return;
    const why = [
      r.remindedToday ? `${r.remindedToday === 1 ? "1 was" : `${r.remindedToday} were`} already reminded today; you can remind them again tomorrow` : "",
      r.onTheWay ? `${r.onTheWay === 1 ? "1 already has a message" : `${r.onTheWay} already have messages`} on the way` : "",
    ]
      .filter(Boolean)
      .join(", and ");
    if (r.queued === 0) {
      // Not an error: nothing was wrong, there was just no one left to send to.
      return onNotice(why ? `Nothing sent: ${why}.` : "Nothing sent: there's no one to send to right now.");
    }
    const what = kind === "reminder" ? "reminder" : "invitation";
    const minutes = Math.max(1, Math.ceil((r.queued * 1.2) / 60));
    onNotice(
      `${r.queued} ${what}${r.queued === 1 ? "" : "s"} on the way${
        r.queued > 1 ? `, about ${minutes} minute${minutes === 1 ? "" : "s"} in all` : ""
      }.${why ? ` ${why.charAt(0).toUpperCase()}${why.slice(1)}.` : ""}`
    );
    onSent();
  }

  function send(ids: string[], consent = false) {
    if (ids.length === 0) return;
    startTransition(async () => {
      const r = await sendInvitations(token, ids, consent);
      if ("needsConsent" in r) {
        setConsentFor({ kind: "invite", ids, count: ids.length });
        return;
      }
      setConsentFor(null);
      report(r, "invite");
    });
  }

  // `count`: how many guests it's for, shown in the consent step (without
  // ids, everyone a reminder can go to).
  function remind(ids?: string[], consent = false, count = ids?.length ?? 0) {
    startTransition(async () => {
      const r = await sendReminders(token, ids, consent);
      if ("needsConsent" in r) {
        setConsentFor({ kind: "reminder", ids, count });
        return;
      }
      setConsentFor(null);
      report(r, "reminder");
    });
  }

  // The consent step's "Send": carries on with what was asked.
  function confirmConsent() {
    const c = consentFor;
    if (!c) return;
    if (c.kind === "invite") send(c.ids ?? [], true);
    else remind(c.ids, true, c.count);
  }

  async function stop() {
    const ok = await confirm({
      title: "Stop sending?",
      text: "Messages that haven't gone out yet won't be sent. Ones already sent can't be recalled.",
      confirmLabel: "Stop sending",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const r = await cancelQueued(token);
      onNotice("error" in r ? r.error : `Stopped ${r.cancelled} message${r.cancelled === 1 ? "" : "s"}.`, "error" in r);
    });
  }

  return { pending, send, remind, stop, consentFor, confirmConsent, cancelConsent: () => setConsentFor(null) };
}

export type Sender = ReturnType<typeof useSender>;
