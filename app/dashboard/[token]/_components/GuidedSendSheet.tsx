"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, Info, WhatsappLogo } from "@phosphor-icons/react";
import { formatPhone } from "@/lib/guestRules";
import { shareReminder, whatsappChatUrl, greetingName } from "@/lib/shareMessage";
import { markSelfSent } from "../guestActions";
import { notYetInvited, type DashboardGuest } from "../_lib/format";
import { guestShareText, type ShareContext } from "./GuestShareSheet";
import { Button } from "./ui";
import { Sheet, type Say } from "./ui-client";

export type GuidedKind = "invite" | "reminder";

// Sending from the host's own WhatsApp to several guests: WhatsApp only lets
// a personal number open one chat at a time with the message ready, so this
// walks the host through them — Open WhatsApp, press send there, come back,
// "Sent · Next". Invitations opened here count as sent by the host;
// "Didn't send" takes that back for one guest, and Undo (at the end, or in
// the toast when stopping early) for all of them. `guests` is fixed when the
// panel opens, so the list refreshing underneath doesn't move the host's
// place.
export default function GuidedSendSheet({
  guests,
  kind,
  ctx,
  say,
  onClose,
}: {
  guests: DashboardGuest[];
  kind: GuidedKind;
  ctx: ShareContext;
  say: Say;
  onClose: () => void;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  // The current guest's chat was opened (the button turns into "Next").
  const [opened, setOpened] = useState(false);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  // Guests this panel marked "Sent by you" (Undo takes back exactly these).
  const [markedIds, setMarkedIds] = useState<string[]>([]);
  // Back from WhatsApp: the page shows again, so make Next the obvious step.
  const [back, setBack] = useState(false);

  useEffect(() => {
    if (!opened) return;
    const onShow = () => document.visibilityState === "visible" && setBack(true);
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [opened]);

  const total = guests.length;
  const finished = index >= total;
  const g = finished ? null : guests[index];
  const next = guests[index + 1];
  const noun = kind === "invite" ? "invitation" : "reminder";
  const link = g ? ctx.linkBase + g.token : "";
  const text = g ? (kind === "invite" ? guestShareText(ctx, g) : shareReminder(ctx.event, g, link)) : "";

  function advance() {
    setOpened(false);
    setBack(false);
    setIndex((i) => i + 1);
  }

  async function open(guest: DashboardGuest) {
    setOpened(true);
    setDoneIds((ids) => (ids.includes(guest.id) ? ids : [...ids, guest.id]));
    // Recorded straight away (a host rarely backs out once WhatsApp is open);
    // the end screen's Undo takes it back for all of them.
    if (kind === "invite" && notYetInvited(guest) && !markedIds.includes(guest.id)) {
      const r = await markSelfSent(ctx.token, [guest.id]);
      if ("error" in r) say(r.error, true);
      else setMarkedIds((ids) => [...ids, guest.id]);
    }
  }

  // "Didn't send": the chat opened but the host didn't press send there.
  async function didNotSend(guest: DashboardGuest) {
    setDoneIds((ids) => ids.filter((id) => id !== guest.id));
    if (markedIds.includes(guest.id)) {
      const r = await markSelfSent(ctx.token, [guest.id], false);
      if ("error" in r) say(r.error, true);
      else setMarkedIds((ids) => ids.filter((id) => id !== guest.id));
    }
    advance();
  }

  async function unmark(ids: string[]) {
    if (ids.length === 0) return true;
    const r = await markSelfSent(ctx.token, ids, false);
    if ("error" in r) {
      say(r.error, true);
      return false;
    }
    return true;
  }

  // Stop here, ✕, Esc or a tap outside. Leaving early says what was
  // recorded, with Undo, instead of leaving marks the host never saw.
  function close() {
    if (doneIds.length > 0) router.refresh();
    const marked = markedIds;
    if (!finished && marked.length > 0) {
      say(`${marked.length} marked as sent by you.`, {
        action: {
          label: "Undo",
          onClick: async () => {
            if (await unmark(marked)) router.refresh();
          },
        },
      });
    }
    onClose();
  }

  async function undoAll() {
    if (!(await unmark(markedIds))) return;
    say(`Those guests are back to not sent.`);
    router.refresh();
    onClose();
  }

  const count = doneIds.length;

  return (
    <Sheet
      open
      onClose={close}
      title={finished ? "All done" : `Send from your WhatsApp`}
      description={finished ? undefined : `${index + 1} of ${total} · You press send in WhatsApp, then come back here.`}
      footer={
        finished ? (
          <>
            {kind === "invite" && markedIds.length > 0 && (
              <Button variant="ghost" onClick={() => void undoAll()}>
                Undo: mark them not sent
              </Button>
            )}
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={close}>
              Stop here
            </Button>
            {!opened && <Button onClick={advance}>Skip this guest</Button>}
          </>
        )
      }
    >
      {/* Progress: one bar, however many guests. */}
      <div
        role="progressbar"
        aria-label="Guests done"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(index, total)}
        aria-valuetext={`${Math.min(index, total)} of ${total}`}
        className="mb-5 h-1.5 overflow-hidden rounded-full bg-black/[0.08]"
      >
        <span className="block h-full rounded-full bg-[var(--whatsapp)] transition-[width]" style={{ width: `${total ? (Math.min(index, total) / total) * 100 : 0}%` }} />
      </div>

      {finished || !g ? (
        <div className="flex flex-col items-center py-6 text-center">
          {count === 0 ? (
            <Info size={44} weight="fill" className="text-[var(--ink)]/35" />
          ) : (
            <CheckCircle size={44} weight="fill" className="text-[var(--whatsapp)]" />
          )}
          <p role="status" className="display mt-3 text-[20px] font-bold">
            {count === 0 ? "Nothing was sent" : `${count} ${noun}${count === 1 ? "" : "s"} sent from your WhatsApp`}
          </p>
          <p className="mt-1.5 max-w-[34ch] text-[14px] leading-relaxed text-[var(--ink)]/65">
            {kind === "invite" && count > 0
              ? "They're marked “Sent by you” in your list. You'll see when each guest opens and replies."
              : count > 0
                ? "You'll see their replies here as they come in."
                : "You can send them any time from the Guests list."}
          </p>
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <p dir="auto" className="display break-words text-[20px] font-bold leading-tight">{g.name}</p>
            <p className="mt-0.5 text-[13px] text-[var(--ink)]/65">
              {g.phone ? formatPhone(g.phone) : "No number"} · {g.seats} seat{g.seats === 1 ? "" : "s"}
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-[#DCF8C6] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--ink)]/85">
              {text}
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {opened ? (
              <>
                <p role="status" className={`flex items-center gap-1.5 text-[13px] font-medium ${back ? "text-[var(--coming)]" : "text-[var(--ink)]/65"}`}>
                  <CheckCircle size={16} weight="fill" className="text-[var(--whatsapp)]" />
                  {back ? `Welcome back. Sent to ${greetingName(g.name)}?` : "WhatsApp opened. Press send there, then come back."}
                </p>
                <Button variant="primary" onClick={advance} icon={<ArrowRight size={16} weight="bold" />} className="w-full" autoFocus>
                  {next ? `Sent · Next: ${greetingName(next.name)}` : "Sent · Finish"}
                </Button>
                <Button onClick={() => void didNotSend(g)} className="w-full">
                  Didn&apos;t send · {next ? "Skip" : "Finish"}
                </Button>
                <a
                  href={whatsappChatUrl(g.phone ?? "", text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-center text-[13px] font-semibold text-[var(--ink)]/65 underline underline-offset-2"
                >
                  Open WhatsApp again
                </a>
              </>
            ) : (
              <a
                href={whatsappChatUrl(g.phone ?? "", text)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void open(g)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--whatsapp)] px-4 text-[15px] font-semibold text-[var(--ink)] transition hover:opacity-90 active:scale-[0.98]"
              >
                <WhatsappLogo size={20} weight="fill" />
                Open WhatsApp for {greetingName(g.name)}
              </a>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}
