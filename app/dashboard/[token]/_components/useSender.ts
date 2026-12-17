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
// What a send ended in, so a panel can stay open until it's known: "sent"
// (something is on its way), "consent" (the consent step opened), or
// "nothing" (an error, or no one to send to: the toast says which).
export type SendOutcome = "sent" | "consent" | "nothing";
export function useSender(token: string, onNotice: (text: string, error?: boolean) => void, onSent: () => void, confirm: Confirm) {
  const [consentFor, setConsentFor] = useState<ConsentRequest | null>(null);
  const [pending, startTransition] = useTransition();

  // What happened, in words: how many are on their way, and why any were
  // left out ("3 were already reminded today").
  function report(r: SendResult, kind: "invite" | "reminder"): SendOutcome {
    if ("error" in r) {
      onNotice(r.error, true);
      return "nothing";
    }
    if ("needsConsent" in r) return "consent";
    const why = [
      r.remindedToday ? `${r.remindedToday === 1 ? "1 was" : `${r.remindedToday} were`} already reminded today; you can remind them again tomorrow` : "",
      r.onTheWay ? `${r.onTheWay === 1 ? "1 already has a message" : `${r.onTheWay} already have messages`} on the way` : "",
    ]
      .filter(Boolean)
      .join(", and ");
    if (r.queued === 0) {
      // Not an error: nothing was wrong, there was just no one left to send to.
      onNotice(why ? `Nothing sent: ${why}.` : "Nothing sent: there's no one to send to right now.");
      return "nothing";
    }
    const what = kind === "reminder" ? "reminder" : "invitation";
    const minutes = Math.max(1, Math.ceil((r.queued * 1.2) / 60));
    onNotice(
      `${r.queued} ${what}${r.queued === 1 ? "" : "s"} on the way${
        r.queued > 1 ? `, about ${minutes} minute${minutes === 1 ? "" : "s"} in all` : ""
      }.${why ? ` ${why.charAt(0).toUpperCase()}${why.slice(1)}.` : ""}`
    );
    onSent();
    return "sent";
  }

  // Runs a send inside the transition (so `pending` is true meanwhile) and
  // resolves with how it ended. A dropped connection is said plainly.
  function run(fn: () => Promise<SendOutcome>): Promise<SendOutcome> {
    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          resolve(await fn());
        } catch {
          onNotice("No connection. Nothing was sent. Try again.", true);
          resolve("nothing");
        }
      });
    });
  }

  function send(ids: string[], consent = false): Promise<SendOutcome> {
    if (ids.length === 0) return Promise.resolve("nothing");
    return run(async () => {
      const r = await sendInvitations(token, ids, consent);
      if ("needsConsent" in r) {
        setConsentFor({ kind: "invite", ids, count: ids.length });
        return "consent";
      }
      setConsentFor(null);
      return report(r, "invite");
    });
  }

  // `count`: how many guests it's for, shown in the consent step (without
  // ids, everyone a reminder can go to).
  function remind(ids?: string[], consent = false, count = ids?.length ?? 0): Promise<SendOutcome> {
    return run(async () => {
      const r = await sendReminders(token, ids, consent);
      if ("needsConsent" in r) {
        setConsentFor({ kind: "reminder", ids, count });
        return "consent";
      }
      setConsentFor(null);
      return report(r, "reminder");
    });
  }

  // The consent step's "Send": carries on with what was asked.
  function confirmConsent() {
    const c = consentFor;
    if (!c) return;
    if (c.kind === "invite") void send(c.ids ?? [], true);
    else void remind(c.ids, true, c.count);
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
      if ("error" in r) return onNotice(r.error, true);
      onNotice(
        r.cancelled === 0
          ? "Nothing left to stop: every message had already gone out."
          : `Stopped ${r.cancelled} message${r.cancelled === 1 ? "" : "s"}. ${r.cancelled === 1 ? "It" : "They"} won't be sent.`
      );
    });
  }

  return { pending, send, remind, stop, consentFor, confirmConsent, cancelConsent: () => setConsentFor(null) };
}

export type Sender = ReturnType<typeof useSender>;
