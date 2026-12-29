"use client";

import { useState, useTransition } from "react";
import { ChatText, UsersThree, CheckCircle, UserCheck } from "@phosphor-icons/react";
import { MAX_NOTE_LENGTH, noteTemplate } from "@/lib/whatsappTemplates";
import { greetingName } from "@/lib/shareMessage";
import { inviteState, type DashboardGuest } from "../_lib/format";
import { sendNote, type NoteAudience } from "../sendActions";
import { Button } from "./ui";
import { Sheet, type Say } from "./ui-client";

// "Send a note": a short message from the host (a time change, parking, a
// dress-code reminder) to guests who already have their invitation, from the
// Après-midi number as the Meta-approved "apresmidi_host_note" template. The
// host writes one paragraph; each guest gets it with their own name.

// Has their invitation: we delivered it, the host sent it, they opened it or
// replied. Only they can get a note.
function hasInvitation(g: DashboardGuest) {
  if (!g.phone) return false;
  if (g.reply) return true;
  const s = inviteState(g);
  return s === "sent_app" || s === "sent_self";
}

export default function NoteSheet({
  token,
  guests,
  selected,
  event,
  consented,
  say,
  onClose,
  onSent,
}: {
  token: string;
  guests: DashboardGuest[];
  selected: Set<string>;
  event: { hostNames: string; category: string | null; eventDate: string | null };
  // The host already confirmed their guests expect messages from us.
  consented: boolean;
  say: Say;
  onClose: () => void;
  onSent: () => void;
}) {
  const [note, setNote] = useState("");
  const [needsConsent, setNeedsConsent] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [pending, startTransition] = useTransition();

  const invited = guests.filter(hasInvitation);
  const pools: Record<NoteAudience, DashboardGuest[]> = {
    all: invited.filter((g) => !(g.reply && !g.reply.attending)),
    coming: invited.filter((g) => g.reply?.attending),
    selected: invited.filter((g) => selected.has(g.id)),
  };
  const options: { value: NoteAudience; title: string; detail: string; icon: typeof UsersThree }[] = [
    { value: "all", title: "Everyone invited", detail: "Guests who have their invitation, except those who said they can't come.", icon: UsersThree },
    { value: "coming", title: "Only guests coming", detail: "Guests who replied that they're coming.", icon: UserCheck },
    ...(selected.size > 0
      ? [{ value: "selected" as const, title: "The guests you ticked", detail: "Only the ticked guests who have their invitation.", icon: CheckCircle }]
      : []),
  ];
  const [audience, setAudience] = useState<NoteAudience>(selected.size > 0 ? "selected" : "all");
  const pool = pools[audience];
  const count = pool.length;

  const text = note.replace(/\s+/g, " ").trim();
  const sample = pool[0] ?? invited[0];
  const preview = noteTemplate(event, { name: sample?.name ?? "Rami" }, text || "Your note will appear here.").preview;
  const [body, footer] = preview.split(/\n\n(?=Sent with Après-midi$)/);
  const tooLong = text.length > MAX_NOTE_LENGTH;
  const askConsent = needsConsent || !consented;

  function send() {
    startTransition(async () => {
      try {
        const r = await sendNote(token, text, audience, audience === "selected" ? [...selected] : [], agreed);
        if ("error" in r) return say(r.error, true);
        if ("needsConsent" in r) return setNeedsConsent(true);
        if (r.queued === 0) {
          say(r.onTheWay ? "Nothing sent: those guests already have a note on its way." : "Nothing sent: no one in this group has their invitation yet.");
          return;
        }
        say(`${r.queued} note${r.queued === 1 ? "" : "s"} on the way.${r.onTheWay ? ` ${r.onTheWay} already had one on its way.` : ""}`);
        onSent();
        onClose();
      } catch {
        say("No connection. Nothing was sent. Try again.", true);
      }
    });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Send a note"
      description="A short update to your guests on WhatsApp: a time change, parking, a reminder."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            icon={<ChatText size={16} />}
            disabled={!text || tooLong || count === 0 || pending || (askConsent && !agreed)}
            onClick={send}
          >
            {pending ? "Sending…" : count === 0 ? "Nobody to send to" : `Send to ${count} guest${count === 1 ? "" : "s"}`}
          </Button>
        </>
      }
    >
      <label htmlFor="host-note" className="mb-2 block text-[13px] font-semibold text-[var(--ink)]/65">
        Your note
      </label>
      <textarea
        id="host-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={4}
        dir="auto"
        placeholder="e.g. The ceremony now starts at 7:30 PM instead of 7:00 PM."
        className="w-full resize-y rounded-2xl border border-black/[0.12] bg-white px-3.5 py-3 text-[15px] leading-relaxed outline-none transition focus:border-[var(--blue-dark)]"
      />
      <div className="mt-1 flex justify-between gap-3 text-[12px] text-[var(--ink)]/65">
        <span>One paragraph: line breaks become spaces.</span>
        <span className={`tabular-nums ${tooLong ? "font-semibold text-[var(--danger)]" : ""}`}>
          {text.length}/{MAX_NOTE_LENGTH}
        </span>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">Who gets it</legend>
        <div className="flex flex-col gap-2">
          {options.map((o) => {
            const active = o.value === audience;
            const n = pools[o.value].length;
            const Icon = o.icon;
            return (
              <label
                key={o.value}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--blue-dark)] ${
                  active ? "border-[var(--ink)] bg-[var(--cream)]" : "border-[var(--line)] hover:border-black/20"
                }`}
              >
                <input type="radio" name="note-audience" className="sr-only" checked={active} onChange={() => setAudience(o.value)} />
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${active ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-black/[0.05] text-[var(--ink)]/60"}`}>
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold">{o.title}</span>
                    <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[12px] font-semibold tabular-nums">{n}</span>
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[var(--ink)]/65">{o.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6">
        <p className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">What {sample ? greetingName(sample.name) : "each guest"} will receive</p>
        <div className="rounded-2xl bg-[#ECE5DD] p-3.5">
          <div className="max-w-[92%] rounded-2xl rounded-tl-md bg-white p-3.5 shadow-[0_1px_1px_rgba(0,0,0,0.08)]">
            <p dir="auto" className={`whitespace-pre-wrap break-words text-[14px] leading-relaxed ${text ? "" : "text-[var(--ink)]/55"}`}>
              {body}
            </p>
            {footer && <p className="mt-2 text-[12px] text-[var(--ink)]/50">{footer}</p>}
          </div>
        </div>
        <p className="mt-2 text-[12px] text-[var(--ink)]/65">From Après-midi&apos;s WhatsApp, in your names. Each guest sees their own name.</p>
      </div>

      {askConsent && (
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--line)] p-4">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--ink)]" />
          <span className="text-[14px] font-medium">These guests know me and expect messages about my event.</span>
        </label>
      )}
    </Sheet>
  );
}
