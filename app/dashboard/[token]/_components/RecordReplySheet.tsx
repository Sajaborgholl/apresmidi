"use client";

import { greetingName } from "@/lib/shareMessage";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "@phosphor-icons/react";
import { MAX_RSVP_MESSAGE_LENGTH, MAX_SEATS_PER_GUEST } from "@/lib/guestRules";
import { MAX_LENGTH } from "@/lib/validation";
import { addRecordedReply, recordReply } from "../guestActions";
import type { DashboardGuest } from "../_lib/format";
import { fieldClass } from "./GuestForm";
import { Button } from "./ui";
import { Sheet, type Say } from "./ui-client";

// The host writes down a reply they got by phone, by message or in person:
// for a guest on the list (`guest`), or — on the shared link — someone new
// (no `guest`: the panel asks their name). It counts like any other reply and
// shows "Recorded by you".
export default function RecordReplySheet({
  token,
  guest,
  say,
  onClose,
}: {
  token: string;
  guest?: DashboardGuest;
  say: Say;
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [attending, setAttending] = useState<boolean | null>(guest?.reply ? guest.reply.attending : null);
  // Guests with a personal invitation can bring up to their seats; anyone
  // else up to the general maximum.
  const cap = guest && guest.source !== "link" ? guest.seats : MAX_SEATS_PER_GUEST;
  const [count, setCount] = useState(Math.min(cap, Math.max(1, guest?.reply?.attending ? guest.reply.guest_count : guest?.seats ?? 1)));
  const [message, setMessage] = useState(guest?.reply?.message ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const who = guest ? greetingName(guest.name) : greetingName(name) || "They";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (attending === null) return setError("Choose whether they're coming.");
    setError("");
    startTransition(async () => {
      const reply = { attending, guest_count: attending ? count : 0, message };
      const r = guest ? await recordReply(token, guest.id, reply) : await addRecordedReply(token, { ...reply, name });
      if ("error" in r) return setError(r.error);
      router.refresh();
      onClose();
      say(attending ? `Saved: ${who} is coming${count > 1 ? ` (${count})` : ""}.` : `Saved: ${who} can't make it.`);
    });
  }

  const choice = (value: boolean, label: string) => (
    <button
      type="button"
      onClick={() => setAttending(value)}
      aria-pressed={attending === value}
      className={`min-h-[44px] flex-1 rounded-full border text-[14px] font-semibold transition ${
        attending === value
          ? value
            ? "border-transparent bg-[var(--coming)] text-white"
            : "border-transparent bg-[var(--ink)] text-[var(--cream)]"
          : "border-black/15 bg-white hover:border-black/30"
      }`}
    >
      {label}
    </button>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={guest ? (guest.reply ? `Change ${who}'s reply` : `Record ${who}'s reply`) : "Add a reply"}
      description={
        guest
          ? "For a reply you got by phone, message or in person. If they reply through their link later, theirs replaces it."
          : "For someone who replied to you directly instead of through the link."
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5">
        {!guest && (
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[var(--ink)]/60">
            Their name
            <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_LENGTH.personName} required autoFocus />
          </label>
        )}

        <div>
          <p className="mb-2 text-[13px] font-semibold text-[var(--ink)]/60">Are they coming?</p>
          <div className="flex gap-2">
            {choice(true, "Coming")}
            {choice(false, "Not coming")}
          </div>
        </div>

        {attending && (
          <div>
            <p className="mb-2 text-[13px] font-semibold text-[var(--ink)]/60">
              How many are coming?{guest && guest.source !== "link" ? ` (up to ${cap})` : ""}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="One fewer"
                onClick={() => setCount((c) => Math.max(1, c - 1))}
                disabled={count <= 1}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-black/15 bg-white transition hover:border-black/30 disabled:opacity-40"
              >
                <Minus size={14} weight="bold" />
              </button>
              <span className="display w-8 text-center text-[22px] font-bold tabular-nums" aria-live="polite">
                {count}
              </span>
              <button
                type="button"
                aria-label="One more"
                onClick={() => setCount((c) => Math.min(cap, c + 1))}
                disabled={count >= cap}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-black/15 bg-white transition hover:border-black/30 disabled:opacity-40"
              >
                <Plus size={14} weight="bold" />
              </button>
            </div>
          </div>
        )}

        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[var(--ink)]/60">
          Note (optional)
          <textarea
            className={`${fieldClass} resize-y`}
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={MAX_RSVP_MESSAGE_LENGTH}
            placeholder="e.g. Told me on the phone, arriving late"
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Saving…" : "Save reply"}
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Sheet>
  );
}
