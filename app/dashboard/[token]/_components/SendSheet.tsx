"use client";

import { useState } from "react";
import { ArrowSquareOut, BellRinging, DeviceMobile, PaperPlaneTilt, UsersThree, WhatsappLogo } from "@phosphor-icons/react";
import { shareReminder, greetingName } from "@/lib/shareMessage";
import { invitationTemplate, reminderTemplate } from "@/lib/whatsappTemplates";
import { awaitingReply, canRemind, notYetInvited, remindedToday, type DashboardGuest } from "../_lib/format";
import { guestShareText, type ShareContext } from "./GuestShareSheet";
import type { GuidedKind } from "./GuidedSendSheet";
import { Button } from "./ui";
import { Sheet } from "./ui-client";
import type { Sender } from "./useSender";

export type SendMode = "invite" | "selected" | "reminder";

type EventInfo = { hostNames: string; category: string | null; eventDate: string | null };

// Who sends: the Après-midi number (automatic, in the background, with
// delivery ticks) or the host's own WhatsApp (one chat at a time, guided).
type Via = "app" | "self";

// The Send panel: pick who gets what and who sends it, see the exact
// message, send.
export default function SendSheet({
  open,
  onClose,
  initialMode,
  sender,
  guests,
  selected,
  event,
  linkBase,
  ctx,
  onGuided,
}: {
  open: boolean;
  onClose: () => void;
  initialMode: SendMode;
  sender: Sender;
  guests: DashboardGuest[];
  selected: Set<string>;
  event: EventInfo;
  linkBase: string;
  ctx: ShareContext;
  // Start sending from the host's own WhatsApp, one guest at a time.
  onGuided: (guests: DashboardGuest[], kind: GuidedKind) => void;
}) {
  const [via, setVia] = useState<Via>("app");
  const notSent = guests.filter(notYetInvited);
  const remindable = guests.filter(canRemind);
  // Waiting on a reply but reminded in the last day: left out until tomorrow.
  const remindedTodayCount = guests.filter((g) => awaitingReply(g) && remindedToday(g)).length;
  const selectedGuests = guests.filter((g) => selected.has(g.id));
  // Ticked guests split in two: those who never got it, and those who did
  // (re-sending to them is opt-in, so nobody gets it twice by accident).
  const selectedNew = selectedGuests.filter(notYetInvited).map((g) => g.id);
  // (Guests with no number, from the shared link, can't be sent anything.)
  const selectedAlready = selectedGuests.filter((g) => g.phone && !notYetInvited(g)).map((g) => g.id);
  const [resendAlready, setResendAlready] = useState(false);
  const selectedIds = resendAlready ? [...selectedNew, ...selectedAlready] : selectedNew;

  const options: { mode: SendMode; title: string; detail: string; count: number; icon: typeof PaperPlaneTilt }[] = [
    { mode: "invite", title: "Invite everyone not invited yet", detail: "Guests who haven't received their invitation, or whose last one failed.", count: notSent.length, icon: PaperPlaneTilt },
    ...(selectedGuests.length > 0
      ? [
          {
            mode: "selected" as const,
            title: "Invite the selected guests",
            detail:
              selectedAlready.length > 0
                ? `${selectedNew.length} new · ${selectedAlready.length} already invited.`
                : "Sends the invitation to the guests you ticked.",
            count: selectedIds.length,
            icon: UsersThree,
          },
        ]
      : []),
    {
      mode: "reminder",
      title: "Remind guests who haven't replied",
      detail: `Only guests who have their invitation. At most one reminder a day each.${
        remindedTodayCount > 0 ? ` · ${remindedTodayCount} reminded today` : ""
      }`,
      count: remindable.length,
      icon: BellRinging,
    },
  ];

  // Opens on the option asked for, unless nobody is in it: then on the first
  // one that has someone (e.g. everyone's invited, so reminders).
  const [mode, setMode] = useState<SendMode>(() =>
    options.find((o) => o.mode === initialMode)?.count ? initialMode : (options.find((o) => o.count > 0)?.mode ?? initialMode)
  );
  const chosen = options.find((o) => o.mode === mode) ?? options[0];

  // linkBase is `${site}/i/${slug}/g/`: split back into its parts.
  const linkMatch = linkBase.match(/^(.*)\/i\/([^/]+)\/g\/$/);
  const link = { siteUrl: linkMatch?.[1] ?? "", slug: linkMatch?.[2] ?? "" };
  const pool = chosen.mode === "reminder" ? remindable : chosen.mode === "selected" ? guests.filter((g) => selectedIds.includes(g.id)) : notSent;
  const sample = pool[0] ?? guests[0];
  const sampleGuest = { name: sample?.name ?? "Guest name", seats: sample?.seats ?? 2, token: sample?.token ?? "…" };
  const preview =
    via === "self"
      ? chosen.mode === "reminder"
        ? shareReminder(ctx.event, sampleGuest, linkBase + sampleGuest.token)
        : guestShareText(ctx, sampleGuest)
      : chosen.mode === "reminder"
        ? reminderTemplate(event, sampleGuest, { ...link, token: sampleGuest.token }).preview
        : invitationTemplate(event, sampleGuest, { ...link, token: sampleGuest.token }).preview;
  // The template preview ends with "[Button] url": shown as a button under
  // the bubble. The host's own message is plain text with the link inside.
  const [bodyText, buttonLine] = via === "self" ? [preview, undefined] : preview.split(/\n\n(?=\[)/);
  const buttonLabel = buttonLine?.match(/^\[(.+?)\]/)?.[1];

  // Stays open (showing "Sending…") until the result is known: closes once
  // something is on its way, or when the consent step takes over; on an
  // error the toast shows here and the host's choices are still set.
  async function go() {
    if (via === "self") {
      onGuided(pool, chosen.mode === "reminder" ? "reminder" : "invite");
      return;
    }
    const outcome =
      chosen.mode === "reminder"
        ? await sender.remind(undefined, false, remindable.length)
        : await sender.send(chosen.mode === "selected" ? selectedIds : notSent.map((g) => g.id));
    if (outcome !== "nothing") onClose();
  }

  const noun = chosen.mode === "reminder" ? "reminder" : "invitation";
  const first = sample ? greetingName(sample.name) : null;
  // "?host=1": looking doesn't count as the guest opening it.
  const viewHref = sample ? `${new URL(linkBase).pathname}${sample.token}?host=1` : null;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={chosen.mode === "reminder" ? "Send reminders" : "Send invitations"}
      description="Choose who gets what, and whose WhatsApp it comes from."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant={via === "self" ? "whatsapp" : "primary"}
            icon={<WhatsappLogo size={16} weight="fill" />}
            disabled={chosen.count === 0 || sender.pending || Boolean(ctx.closedReason)}
            onClick={go}
          >
            {sender.pending
              ? "Sending…"
              : chosen.count === 0
              ? "Nobody to send to"
              : via === "self"
                ? `Send ${chosen.count} from my WhatsApp`
                : `Send ${chosen.count} ${noun}${chosen.count === 1 ? "" : "s"}`}
          </Button>
        </>
      }
    >
      {ctx.closedReason && (
        <p role="status" className="mb-4 rounded-2xl bg-[var(--waiting-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--ink)]">
          {ctx.closedReason}
        </p>
      )}
      {!ctx.closedReason && !ctx.event.eventDate && (
        <p role="status" className="mb-4 rounded-2xl bg-[var(--waiting-soft)] px-3.5 py-2.5 text-[13px] text-[var(--ink)]">
          Your invitation has no date yet, so guests will read &ldquo;soon&rdquo;. Add the date with Edit invitation first.
        </p>
      )}
      <fieldset>
        <legend className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">What to send</legend>
        <div className="flex flex-col gap-2">
          {options.map((o) => {
            const active = o.mode === chosen.mode;
            const Icon = o.icon;
            return (
              <label
                key={o.mode}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--blue-dark)] ${
                  active ? "border-[var(--ink)] bg-[var(--cream)]" : "border-[var(--line)] hover:border-black/20"
                } ${o.count === 0 && !active ? "cursor-not-allowed opacity-55" : "cursor-pointer"}`}
              >
                <input
                  type="radio"
                  name="send-mode"
                  className="sr-only"
                  checked={active}
                  disabled={o.count === 0 && !active}
                  onChange={() => setMode(o.mode)}
                />
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${active ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-black/[0.05] text-[var(--ink)]/60"}`}>
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold">{o.title}</span>
                    <span className="shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[12px] font-semibold tabular-nums">{o.count}</span>
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[var(--ink)]/65">{o.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
        {chosen.mode === "selected" && selectedAlready.length > 0 && (
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl bg-[var(--cream)] px-3.5 py-3 text-[13px]">
            <input
              type="checkbox"
              checked={resendAlready}
              onChange={(e) => setResendAlready(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--ink)]"
            />
            <span>
              Also re-send to the {selectedAlready.length} already invited
              <span className="block text-[12px] text-[var(--ink)]/65">They&apos;ll get the same WhatsApp invitation a second time.</span>
            </span>
          </label>
        )}
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">Send from</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              {
                value: "app",
                title: "Après-midi's WhatsApp",
                detail: "Automatic. Guests get it from Après-midi's WhatsApp account, in your names, with delivered and read ticks.",
                icon: <PaperPlaneTilt size={16} />,
              },
              {
                value: "self",
                title: "My WhatsApp",
                detail: "From your number, with your own words. You press send for each guest.",
                icon: <DeviceMobile size={16} />,
              },
            ] as const
          ).map((o) => {
            const active = via === o.value;
            return (
              <label
                key={o.value}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--blue-dark)] ${
                  active ? "border-[var(--ink)] bg-[var(--cream)]" : "border-[var(--line)] hover:border-black/20"
                }`}
              >
                <input type="radio" name="send-via" className="sr-only" checked={active} onChange={() => setVia(o.value)} />
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    active ? (o.value === "self" ? "bg-[var(--whatsapp)] text-[var(--ink)]" : "bg-[var(--ink)] text-[var(--cream)]") : "bg-black/[0.05] text-[var(--ink)]/60"
                  }`}
                >
                  {o.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold">{o.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-[var(--ink)]/65">{o.detail}</span>
                </span>
              </label>
            );
          })}
        </div>
        {via === "self" && chosen.count > 1 && (
          <p className="mt-2 text-[12px] leading-snug text-[var(--ink)]/65">
            WhatsApp opens one chat at a time from a personal number, so we&apos;ll take you through them: open, send, come back, next.
          </p>
        )}
      </fieldset>

      <div className="mt-6">
        <p className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">What {first ?? "each guest"} will receive</p>
        <div className="rounded-2xl bg-[#ECE5DD] p-3.5">
          <div
            className={`max-w-[92%] rounded-2xl p-3.5 shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
              via === "self" ? "ml-auto rounded-tr-md bg-[#DCF8C6]" : "rounded-tl-md bg-white"
            }`}
          >
            <p dir="auto" className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
              {bodyText}
            </p>
            {buttonLabel && (
              <p className="mt-3 border-t border-black/[0.07] pt-2.5 text-center text-[14px] font-semibold text-[#027EB5]">{buttonLabel}</p>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="text-[12px] text-[var(--ink)]/65">
            {via === "self"
              ? "Each guest gets their own name and link. Edit the words from any guest's Send panel."
              : "Each guest sees their own name, seats and personal link."}
          </p>
          {viewHref && (
            <a
              href={viewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--ink)] underline underline-offset-2"
            >
              Open {first}&apos;s invitation
              <ArrowSquareOut size={12} />
            </a>
          )}
        </div>
        {chosen.count > 0 && (
          <p className="mt-3 rounded-2xl bg-[var(--cream)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--ink)]/75">
            {via === "self"
              ? "Each guest is marked “Sent by you” when you open their chat. If you didn't send one, you can undo it as you go."
              : `Messages go out one by one, about ${Math.max(1, Math.ceil((chosen.count * 1.2) / 60))} min in all. You can stop the ones not sent yet; sent ones can't be taken back.`}
          </p>
        )}
      </div>
    </Sheet>
  );
}

// Asked once, before the first message from the Après-midi number (an
// invitation, or a reminder when the host sent every invitation themselves).
export function ConsentSheet({ sender }: { sender: Sender }) {
  const [checked, setChecked] = useState(false);
  const req = sender.consentFor;
  const reminder = req?.kind === "reminder";
  const n = req?.count ?? 0;
  const what = reminder ? "reminder" : "invitation";
  return (
    <Sheet
      open={req !== null}
      onClose={sender.cancelConsent}
      title={reminder ? "Before your first reminders go out" : "Before your first invitations go out"}
      footer={
        <>
          <Button onClick={sender.cancelConsent}>Cancel</Button>
          <Button variant="primary" disabled={!checked || sender.pending} onClick={sender.confirmConsent}>
            {n > 0 ? `Send ${n} ${what}${n === 1 ? "" : "s"}` : `Send ${what}s`}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-[var(--ink)]/70">
        {reminder ? "Reminders are" : "Invitations are"} sent from the Après-midi WhatsApp number in your name. WhatsApp only
        allows messages to people who expect them, so please only send to guests who know you and expect your invitation.
      </p>
      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--line)] p-4">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--ink)]" />
        <span className="text-[14px] font-medium">These guests know me and expect {reminder ? "my invitation" : "this invitation"}.</span>
      </label>
    </Sheet>
  );
}
