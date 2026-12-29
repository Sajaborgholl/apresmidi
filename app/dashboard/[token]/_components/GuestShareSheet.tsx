"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise,
  BellRinging,
  CheckCircle,
  Clock,
  Copy,
  PaperPlaneTilt,
  PencilSimple,
  ShareNetwork,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { formatPhone } from "@/lib/guestRules";
import { SHARE_MESSAGE_MAX, defaultShareMessage, shareMessage, shareReminder, whatsappChatUrl, greetingName } from "@/lib/shareMessage";
import { invitationTemplate, type EventInfo } from "@/lib/whatsappTemplates";
import { useHydrated } from "@/lib/useHydrated";
import { setShareMessage } from "../actions";
import { markSelfSent } from "../guestActions";
import { awaitingReply, inviteState, notYetInvited, relativeTime, remindedToday, type DashboardGuest } from "../_lib/format";
import { fieldClass } from "./GuestForm";
import { Button } from "./ui";
import { Sheet, useConfirm, type Say } from "./ui-client";
import type { Sender } from "./useSender";

// Everything the Share panel and the one-by-one sender need about the event
// and the host's settings.
export type ShareContext = {
  token: string;
  // `${site}/i/${slug}/g/` — a guest's link is this plus their token.
  linkBase: string;
  event: EventInfo & { replyBy: string | null };
  // The host's own invitation text (null: the default).
  shareMessage: string | null;
  // Why nothing more can be sent (deadline or event passed), or null.
  closedReason: string | null;
};

// Why the Après-midi number couldn't deliver it, in words a host can act on.
// Meta's raw reason stays in the guest row's badge tooltip.
function panelDeliveryHint(error: string | null): string {
  if (error?.includes("131026")) return "This number isn't on WhatsApp, or it's wrong. Check the number with the guest.";
  if (error?.includes("131049")) return "WhatsApp held it back because this guest got many business messages recently. Try again after a day, or send it from your WhatsApp below.";
  if (error?.includes("130472")) return "WhatsApp won't deliver messages from our number to this guest. Send it from your WhatsApp below.";
  return "WhatsApp couldn't deliver it. Check the number, or send it another way below.";
}

// A guest's invitation text with their personal link, as the host sends it.
export function guestShareText(ctx: ShareContext, g: Pick<DashboardGuest, "name" | "token">) {
  return shareMessage(ctx.shareMessage, ctx.event, g, ctx.linkBase + g.token);
}

// Marks the guest as sent by the host, with Undo in the toast. Only for
// guests who didn't have their invitation yet: sending it again changes
// nothing in the list.
export function useMarkSent(token: string, say: Say) {
  const router = useRouter();
  return async function mark(g: DashboardGuest) {
    if (!notYetInvited(g)) return;
    const first = greetingName(g.name);
    let r: Awaited<ReturnType<typeof markSelfSent>>;
    try {
      r = await markSelfSent(token, [g.id]);
    } catch {
      return say("No connection. Nothing was changed. Try again.", true);
    }
    if ("error" in r) return say(r.error, true);
    router.refresh();
    say(`${first} is marked as sent by you.`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const u = await markSelfSent(token, [g.id], false);
          if ("error" in u) return say(u.error, true);
          router.refresh();
        },
      },
    });
  };
}

// One way to send, as a large tappable row. An `href` makes it a link
// (WhatsApp opens in a new tab or the app). `disabled`: true greys it out
// (the reason is said once, at the top of the panel); a string also says
// why, in place of the detail.
function Way({
  icon,
  title,
  detail,
  onClick,
  href,
  disabled,
  tone,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  onClick?: () => void;
  href?: string;
  disabled?: string | boolean | null;
  tone?: "whatsapp" | "ink";
}) {
  const body = (
    <>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          tone === "whatsapp" ? "bg-[var(--whatsapp)] text-[var(--ink)]" : tone === "ink" ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-black/[0.05] text-[var(--ink)]/70"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className={`mt-0.5 block text-[13px] leading-snug ${typeof disabled === "string" ? "text-[var(--ink)]/80" : "text-[var(--ink)]/65"}`}>
          {typeof disabled === "string" ? disabled : detail}
        </span>
      </span>
    </>
  );
  const cls = `flex w-full items-center gap-3.5 rounded-2xl border border-[var(--line)] bg-white p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)] ${
    disabled ? "cursor-not-allowed opacity-55" : "hover:border-black/25 active:scale-[0.99]"
  }`;
  if (href && !disabled) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={onClick} className={cls}>
        {body}
      </a>
    );
  }
  return (
    <button type="button" onClick={disabled ? undefined : onClick} aria-disabled={Boolean(disabled)} className={cls}>
      {body}
    </button>
  );
}

// The guest's invitation as it stands, in one line.
function statusLine(g: DashboardGuest): { text: string; tone: "ok" | "danger" | "muted" } {
  const state = inviteState(g);
  const d = g.delivery;
  if (g.reply) {
    const replied = g.reply.attending ? `Coming, ${g.reply.guest_count} ${g.reply.guest_count === 1 ? "person" : "people"}` : "Not coming";
    return { text: `${replied} · replied ${relativeTime(g.reply.replied_at)}`, tone: "ok" };
  }
  if (state === "sending") return { text: "Sending from Après-midi…", tone: "muted" };
  // Whether they opened it matters most; WhatsApp's own read tick next.
  const opened = g.first_opened_at ? `opened ${relativeTime(g.last_opened_at ?? g.first_opened_at)}` : null;
  // A reminder is told apart from the invitation itself.
  const r = g.reminder;
  const reminded =
    r && (r.status === "queued" || r.status === "sending")
      ? " · reminder on its way"
      : r && r.status !== "failed" && r.status !== "cancelled"
        ? ` · reminded ${relativeTime(r.at)}`
        : "";
  if (state === "sent_app" && d) {
    const after = opened ?? (d.status === "read" ? "read on WhatsApp, not opened yet" : "not opened yet");
    return { text: `Invitation sent by Après-midi ${relativeTime(d.at)}${reminded} · ${after}`, tone: "ok" };
  }
  if (state === "sent_self") {
    if (g.self_sent_at) return { text: `Invitation sent by you ${relativeTime(g.self_sent_at)}${reminded} · ${opened ?? "not opened yet"}`, tone: "ok" };
    return { text: `Has their invitation${reminded} · ${opened}`, tone: "ok" };
  }
  if (state === "failed") return { text: "Couldn't be delivered on WhatsApp", tone: "danger" };
  return { text: "Not sent yet", tone: "muted" };
}

// One guest's "Share" panel: every way to get them their personal
// invitation (or a reminder) — from the Après-midi number, from the host's
// own WhatsApp, through any app on their phone, or as copied text — and the
// host's message, editable once for every guest.
export default function GuestShareSheet({
  guest: g,
  ctx,
  sender,
  say,
  onClose,
}: {
  guest: DashboardGuest;
  ctx: ShareContext;
  sender: Sender;
  say: Say;
  onClose: () => void;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const canShare = hydrated && typeof navigator !== "undefined" && typeof navigator.share === "function";
  const markSent = useMarkSent(ctx.token, say);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(ctx.shareMessage ?? defaultShareMessage());
  // The text in use: the host's latest save shows at once, before the
  // dashboard refreshes.
  const [custom, setCustom] = useState(ctx.shareMessage);
  const [saveError, setSaveError] = useState("");
  const [pending, startTransition] = useTransition();

  const first = greetingName(g.name);
  const state = inviteState(g);
  const status = statusLine(g);
  const link = ctx.linkBase + g.token;
  const inviteText = shareMessage(custom, ctx.event, g, link);
  const reminderText = shareReminder(ctx.event, g, link);
  // The reminder section shows for anyone waiting on a reply; sending one
  // from Après-midi waits a day after the last.
  const remind = awaitingReply(g);
  const remindWait =
    remindedToday(g) && g.reminder
      ? `Reminded ${relativeTime(g.reminder.at)}. You can remind again tomorrow.`
      : null;
  const { confirm, element: confirmElement } = useConfirm();
  const [showTemplate, setShowTemplate] = useState(false);
  // What the Après-midi number sends: our approved message, not the host's
  // words (those are for sending it themselves).
  const linkParts = ctx.linkBase.match(/^(.*)\/i\/([^/]+)\/g\/$/);
  const templateText = invitationTemplate(ctx.event, g, {
    siteUrl: linkParts?.[1] ?? "",
    slug: linkParts?.[2] ?? "",
    token: g.token,
  }).preview.split(/\n\n(?=\[)/)[0];
  const alreadyHasIt = state === "sent_app" || state === "sent_self";
  const noNumber = g.phone ? null : "No WhatsApp number. Add one with Edit guest.";
  // Sending has closed: said once in a banner at the top; the ways to send
  // are greyed out (copying the message still works).
  const closed = Boolean(ctx.closedReason);
  // While something is being sent or saved, nothing else can be pressed.
  const busy = sender.pending;

  async function shareVia(text: string, isInvite: boolean) {
    try {
      await navigator.share({ text });
      // Resolves only when they picked an app and finished; cancelling rejects.
      if (isInvite) await markSent(g);
    } catch {
      // Cancelled, or the browser refused: nothing was sent.
    }
  }

  async function copy(text: string, isInvite: boolean) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return say("Couldn't copy. Press and hold the message below to copy it.", true);
    }
    if (isInvite && notYetInvited(g)) {
      say(`${first}'s invitation was copied. Paste it anywhere.`, { action: { label: "Mark as sent", onClick: () => void markSent(g) } });
    } else {
      say("Copied. Paste it anywhere.");
    }
  }

  function saveMessage(value: string | null) {
    // The suggested text unchanged: nothing to keep (it stays up to date).
    if (value?.trim() === defaultShareMessage()) value = null;
    setSaveError("");
    startTransition(async () => {
      const r = await setShareMessage(ctx.token, value);
      if ("error" in r) return setSaveError(r.error);
      const next = value?.trim() ? value.trim() : null;
      setCustom(next);
      setDraft(next ?? defaultShareMessage());
      setEditing(false);
      router.refresh();
      say(next ? "Your message is saved for every guest." : "Back to the suggested message.");
    });
  }

  const sendFromApp = (
    <Way
      tone="ink"
      icon={<PaperPlaneTilt size={18} />}
      title={alreadyHasIt ? "Send again from Après-midi" : "Send from Après-midi"}
      detail="Sends our standard WhatsApp message for you, with delivered and read ticks."
      disabled={closed || busy || (noNumber ?? (state === "sending" ? "It's on its way." : null))}
      onClick={async () => {
        if (alreadyHasIt) {
          const ok = await confirm({
            title: `Send ${first}'s invitation again?`,
            text: "They'll get the same WhatsApp message a second time. It can't be taken back.",
            confirmLabel: "Send again",
          });
          if (!ok) return;
        }
        void sender.send([g.id]);
      }}
    />
  );
  const templatePreview = (
    <div className="-mt-1 px-1">
      <button
        type="button"
        onClick={() => setShowTemplate((v) => !v)}
        aria-expanded={showTemplate}
        className="relative text-[12px] font-semibold text-[var(--ink)]/75 underline underline-offset-2 before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
      >
        {showTemplate ? "Hide the message" : "See the message Après-midi sends"}
      </button>
      {showTemplate && (
        <p dir="auto" className="mt-2 whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-white p-3 text-[13px] leading-relaxed shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
          {templateText}
        </p>
      )}
    </div>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={g.name}
      description={[g.phone ? formatPhone(g.phone) : "No number", `${g.seats} seat${g.seats === 1 ? "" : "s"}`].join(" · ")}
      footer={
        closed ? undefined : notYetInvited(g) ? (
          <Button onClick={() => void markSent(g)} icon={<CheckCircle size={15} />}>
            Mark as sent
          </Button>
        ) : state === "sent_self" && g.self_sent_at && !g.reply ? (
          <Button
            variant="ghost"
            onClick={async () => {
              const r = await markSelfSent(ctx.token, [g.id], false);
              if ("error" in r) return say(r.error, true);
              router.refresh();
              say(`${first} is back to not sent.`);
            }}
            icon={<ArrowCounterClockwise size={15} />}
          >
            Mark as not sent
          </Button>
        ) : undefined
      }
    >
      <p
        className={`mb-5 flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[13px] font-medium ${
          status.tone === "danger"
            ? "bg-[var(--danger-soft)] text-[var(--danger)]"
            : status.tone === "ok"
              ? "bg-[var(--coming-soft)] text-[var(--coming)]"
              : "bg-black/[0.04] text-[var(--ink)]/70"
        }`}
      >
        {status.tone === "danger" ? (
          <WarningCircle size={16} weight="bold" />
        ) : status.tone === "ok" ? (
          <CheckCircle size={16} weight="fill" />
        ) : (
          <Clock size={16} />
        )}
        <span>{status.text}</span>
      </p>
      {ctx.closedReason && (
        <p role="status" className="-mt-3 mb-5 rounded-2xl bg-[var(--waiting-soft)] px-3.5 py-2.5 text-[13px] leading-snug text-[var(--ink)]">
          {ctx.closedReason} You can still copy {first}&apos;s message and link below.
        </p>
      )}
      {state === "failed" && <p className="-mt-3 mb-5 text-[13px] leading-snug text-[var(--danger)]">{panelDeliveryHint(g.delivery?.error ?? null)}</p>}
      {!g.reply && g.reminder?.status === "failed" && state !== "failed" && (
        <p className="-mt-3 mb-5 text-[13px] leading-snug text-[var(--danger)]">
          The last reminder couldn&apos;t be delivered. They still have their invitation.
        </p>
      )}
      {confirmElement}

      {remind && (
        <section className="mb-6">
          <h3 className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">Remind {first}</h3>
          <div className="flex flex-col gap-2">
            <Way
              tone="ink"
              icon={<BellRinging size={18} />}
              title="Remind from Après-midi"
              detail="A short WhatsApp reminder. At most one a day."
              disabled={closed || busy || remindWait}
              onClick={() => void sender.remind([g.id])}
            />
            <Way
              tone="whatsapp"
              icon={<WhatsappLogo size={20} weight="fill" />}
              title="Remind from my WhatsApp"
              detail={`Opens your WhatsApp on ${first}'s chat, with a reminder ready.`}
              disabled={closed || noNumber}
              href={g.phone ? whatsappChatUrl(g.phone, reminderText) : undefined}
            />
            {canShare && (
              <Way
                icon={<ShareNetwork size={18} />}
                title="Remind with another app"
                detail="Instagram, Messages, Telegram, email…"
                disabled={closed}
                onClick={() => void shareVia(reminderText, false)}
              />
            )}
          </div>
          {/* What the host sends from their own phone: shown, so they know
              what goes out, and copyable. */}
          <div className="mt-3 rounded-2xl bg-[var(--cream)] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] font-semibold text-[var(--ink)]/65">The reminder from your WhatsApp</p>
              <Button size="sm" variant="ghost" onClick={() => void copy(reminderText, false)} icon={<Copy size={14} />} className="-mr-2">
                Copy
              </Button>
            </div>
            <p dir="auto" className="mt-1 select-text whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--ink)]/80">
              {reminderText}
            </p>
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2.5 text-[13px] font-semibold text-[var(--ink)]/65">
          {notYetInvited(g) || state === "not_sent" ? `Send ${first} their invitation` : `Send ${first}'s invitation again`}
        </h3>
        <div className="flex flex-col gap-2">
          {sendFromApp}
          {templatePreview}
          <Way
            tone="whatsapp"
            icon={<WhatsappLogo size={20} weight="fill" />}
            title="From my WhatsApp"
            detail={`Opens your WhatsApp on ${first}'s chat with the message ready. You press send.`}
            disabled={closed || noNumber}
            href={g.phone ? whatsappChatUrl(g.phone, inviteText) : undefined}
            onClick={() => void markSent(g)}
          />
          {canShare && (
            <Way
              icon={<ShareNetwork size={18} />}
              title="Share with another app"
              detail="Instagram, Messages, Telegram, email… You pick the app and the person."
              disabled={closed}
              onClick={() => void shareVia(inviteText, true)}
            />
          )}
          <Way
            icon={<Copy size={18} />}
            title="Copy message and link"
            detail="Paste it anywhere yourself."
            onClick={() => void copy(inviteText, true)}
          />
        </div>
      </section>

      {/* The host's words, sent with the link from their own phone. */}
      <section className="mt-6 rounded-2xl bg-[var(--cream)] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[13px] font-semibold text-[var(--ink)]/65">Your invitation text (when you send it yourself)</h3>
          {!editing && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} icon={<PencilSimple size={14} />}>
              Edit
            </Button>
          )}
        </div>
        {editing ? (
          <div className="mt-2 flex flex-col gap-2.5">
            <textarea
              dir="auto"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={5}
              maxLength={SHARE_MESSAGE_MAX}
              className={`${fieldClass} resize-y leading-relaxed`}
              aria-label="Your invitation text"
              aria-describedby="share-message-count"
              autoFocus
            />
            <p id="share-message-count" className="-mt-1 text-right text-[12px] tabular-nums text-[var(--ink)]/65" aria-live="polite">
              {draft.length}/{SHARE_MESSAGE_MAX}
            </p>
            <p className="text-[12px] leading-snug text-[var(--ink)]/65">
              <strong className="font-semibold text-[var(--ink)]">{"{name}"}</strong> becomes each guest&apos;s first name (both names for a couple),{" "}
              <strong className="font-semibold text-[var(--ink)]">{"{link}"}</strong> their personal link (added at the end if you remove it),{" "}
              <strong className="font-semibold text-[var(--ink)]">{"{hosts}"}</strong>, <strong className="font-semibold text-[var(--ink)]">{"{event}"}</strong> and{" "}
              <strong className="font-semibold text-[var(--ink)]">{"{date}"}</strong> your names, the kind of event and its date, always up to date. Used for every
              guest you send to yourself; Après-midi&apos;s WhatsApp messages keep their own wording.
            </p>
            {saveError && (
              <p role="alert" className="text-[13px] font-medium text-[var(--danger)]">
                {saveError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" disabled={pending || !draft.trim()} onClick={() => saveMessage(draft)}>
                {pending ? "Saving…" : "Save for every guest"}
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setDraft(custom ?? defaultShareMessage());
                  setSaveError("");
                }}
              >
                Cancel
              </Button>
              {custom && (
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => saveMessage(null)}>
                  Use the suggested message
                </Button>
              )}
            </div>
          </div>
        ) : (
          <p dir="auto" className="mt-1.5 select-text whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[var(--ink)]/80">
            {inviteText}
          </p>
        )}
      </section>
    </Sheet>
  );
}
