"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useHydrated } from "@/lib/useHydrated";
import { useRouter } from "next/navigation";
import {
  ArrowSquareOut,
  BellRinging,
  ChatText,
  Check,
  Checks,
  CheckSquare,
  DownloadSimple,
  Eye,
  LinkSimple,
  MagnifyingGlass,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  ShareNetwork,
  StopCircle,
  Trash,
  UsersThree,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { formatPhone, toLatinDigits } from "@/lib/guestRules";
import { markSelfSent, updateGuest } from "../guestActions";
import { removeWithUndo } from "./removeGuests";
import { DuplicateTag, NoteChip } from "./guestChips";
import { canRemind, duplicateGuestIds, inviteState, notYetInvited, relativeTime, type DashboardGuest, type SendingState } from "../_lib/format";
import { downloadCsv, sheetDateTime, sheetText } from "../_lib/csv";
import AddGuestsSheet from "./AddGuestsSheet";
import GuestForm from "./GuestForm";
import GuestShareSheet, { type ShareContext } from "./GuestShareSheet";
import GuidedSendSheet, { type GuidedKind } from "./GuidedSendSheet";
import RecordReplySheet from "./RecordReplySheet";
import SendSheet, { ConsentSheet, type SendMode } from "./SendSheet";
import NoteSheet from "./NoteSheet";
import { Avatar, Badge, Button, EmptyState, PageHeader, ReplyBadge } from "./ui";
import { Menu, Segmented, Sheet, ToastView, useConfirm, useToast, type MenuItem } from "./ui-client";
import { useSender } from "./useSender";

// "failed" isn't a tab: the "weren't delivered" banner's Show them sets it.
type Filter = "all" | "notsent" | "waiting" | "coming" | "declined" | "failed";
type Sort = "added" | "name" | "reply";
const SORTS: { value: Sort; label: string }[] = [
  { value: "added", label: "Order added" },
  { value: "name", label: "Name A–Z" },
  { value: "reply", label: "Latest reply" },
];

// Why a WhatsApp message didn't arrive, in words a host can act on. Meta's
// raw reason is kept in the badge's tooltip; these cover the usual codes.
// `closed`: sending has closed (deadline or event passed), so there's no
// Send again; the guest's link can still be copied from their panel.
// Why it failed, grouped by what the host can do about it:
// "held": Meta's per-guest limit on marketing messages (131049); worth one
//   more try a day later (Meta's advice: wait at least 24 hours).
// "number": not on WhatsApp or a wrong number (131026); fix the number.
// "blocked": the guest is in a Meta experiment that drops marketing messages
//   (130472); retrying won't help, only the host's own WhatsApp reaches them.
type FailKind = "held" | "number" | "blocked" | "other";
function failKind(error: string | null | undefined): FailKind {
  if (error?.includes("131049")) return "held";
  if (error?.includes("131026")) return "number";
  if (error?.includes("130472")) return "blocked";
  return "other";
}
const RETRY_AFTER_MS = 24 * 60 * 60 * 1000;
// When a held-back invitation is worth sending again (ms), or null.
function retryAt(g: DashboardGuest): number | null {
  const d = g.delivery;
  if (!d || d.status !== "failed" || failKind(d.error) !== "held") return null;
  return new Date(d.failedAt ?? d.at).getTime() + RETRY_AFTER_MS;
}
// "Wed 30 Dec, 8:12 PM", in the host's own time zone.
function formatRetry(ms: number): string {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" }).format(ms);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(ms);
  return `${day}, ${time}`;
}

// `retry`: the formatted retry time while it's still ahead, else null (the
// time only shows once the page runs in the host's browser, in their zone).
function deliveryHint(error: string | null, closed = false, retry: string | null = null): string {
  if (closed) return "WhatsApp couldn't deliver it. Sending is closed; you can copy their link from ⋯ › Send or share.";
  switch (failKind(error)) {
    case "held":
      return `WhatsApp held it back because this guest got many business messages recently. ${retry ? `Try again after ${retry}` : "Tap Send again"}, or send it from your WhatsApp.`;
    case "number":
      return "This number isn't on WhatsApp, or it's wrong. Check the number with the guest.";
    case "blocked":
      return "WhatsApp won't deliver messages from our number to this guest. Send it from your WhatsApp.";
    default:
      return "WhatsApp couldn't deliver it. Check the number, or tap Send again to send it another way.";
  }
}
export type OpenSheet = "add" | SendMode | null;

// Where a guest's WhatsApp invitation stands, as one badge. Outlined, with
// WhatsApp's own ticks, so it never looks like the (filled) reply badge.
function DeliveryBadge({ guest }: { guest: DashboardGuest }) {
  const d = guest.delivery;
  const state = inviteState(guest);
  // Opening the invitation is what matters most, however it reached them
  // (WhatsApp's own ticks stay in the guest's panel).
  if (guest.first_opened_at && (state === "sent_app" || state === "sent_self")) {
    return (
      <Badge tone="outline" icon={<Eye size={12} weight="bold" />}>
        Opened
      </Badge>
    );
  }
  // The host sent it themselves.
  if (state === "sent_self") {
    return (
      <Badge tone="outline" icon={<PaperPlaneTilt size={12} weight="bold" />}>
        Sent by you
      </Badge>
    );
  }
  // Replied through the shared link: nothing was sent to them.
  if (!d && guest.source === "link") return <Badge tone="outline" icon={<LinkSimple size={12} weight="bold" />}>Shared link</Badge>;
  if (!d) return <Badge tone="outline">Not sent</Badge>;
  const what = "Invite";
  switch (d.status) {
    case "queued":
    case "sending":
      return <Badge tone="info">Sending…</Badge>;
    case "cancelled":
      return <Badge tone="outline">Stopped</Badge>;
    case "failed":
      // The raw reason (from Meta) is for us, not the host: it stays in the tooltip.
      return (
        <Badge tone="danger" icon={<WarningCircle size={12} weight="bold" />} title={d.error ?? undefined}>
          Not delivered
        </Badge>
      );
    case "read":
      return (
        <Badge tone="outline" icon={<Checks size={13} weight="bold" className="text-[var(--blue-dark)]" />}>
          {what} read
        </Badge>
      );
    case "delivered":
      return (
        <Badge tone="outline" icon={<Checks size={13} weight="bold" />}>
          {what} delivered
        </Badge>
      );
    default:
      return (
        <Badge tone="outline" icon={<Check size={12} weight="bold" />}>
          {what} sent
        </Badge>
      );
  }
}

// A row's checkbox with a finger-sized (44px) area around it to tap; it
// looks the same.
function TapCheckbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="-m-3 flex shrink-0 cursor-pointer items-center justify-center p-3">
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-[var(--ink)]" aria-label={label} />
    </label>
  );
}

// Which filter tab a guest falls under.
function status(g: DashboardGuest): Exclude<Filter, "failed"> {
  return g.reply ? (g.reply.attending ? "coming" : "declined") : notYetInvited(g) ? "notsent" : "waiting";
}

function activityLine(g: DashboardGuest) {
  if (g.reply) return `${g.reply.recorded_by_host ? "Recorded by you" : g.reply.changed ? "Changed" : "Replied"} ${relativeTime(g.reply.replied_at)}`;
  const r = g.reminder;
  // Reminders are added to the line, so the host sees one went out.
  const reminded = r && r.status !== "failed" && r.status !== "cancelled" ? ` · reminded ${relativeTime(r.at)}` : "";
  if (g.first_opened_at) return `Opened ${relativeTime(g.last_opened_at ?? g.first_opened_at)}${reminded}`;
  if (g.self_sent_at) return `Sent by you ${relativeTime(g.self_sent_at)}${reminded}`;
  if (g.delivery && g.delivery.status !== "failed" && g.delivery.status !== "cancelled") return `Sent ${relativeTime(g.delivery.at)}${reminded}`;
  return `Added ${relativeTime(g.created_at)}`;
}

// A problem with the latest WhatsApp message to this guest, in words they
// can act on: their invitation didn't arrive, or a reminder didn't.
function problemHint(g: DashboardGuest, closed = false, now: number | null = null): string | null {
  if (inviteState(g) === "failed") {
    const at = retryAt(g);
    return deliveryHint(g.delivery?.error ?? null, closed, at !== null && now !== null && at > now ? formatRetry(at) : null);
  }
  if (!g.reply && g.reminder?.status === "failed") return "The reminder couldn't be delivered. They still have their invitation.";
  return null;
}

export default function GuestList({
  token,
  guests,
  linkBase,
  fileName,
  sending,
  event,
  subtitle,
  initialSheet,
  initialGuest,
  modeBar,
  shareMessage,
  replyBy,
  closedReason,
  reopenHref,
}: {
  token: string;
  guests: DashboardGuest[];
  // `${site}/i/${slug}/g/` — a guest's link is this plus their token.
  linkBase: string;
  fileName: string;
  sending: SendingState;
  event: { hostNames: string; category: string | null; eventDate: string | null };
  subtitle: ReactNode;
  // From ?add=1 / ?send=… links on the Overview.
  initialSheet: OpenSheet;
  // ?guest=<id> (from the Overview's activity): opens that guest's panel.
  initialGuest?: string | null;
  // "Inviting: … · Change", under the title.
  modeBar?: ReactNode;
  // The host's own invitation text for sending it themselves (null: default).
  shareMessage: string | null;
  replyBy: string | null;
  // Why nothing more can be sent (deadline or event passed), or null.
  closedReason: string | null;
  // Where to move the deadline when it's what closed sending (null after
  // the event, when nothing reopens it).
  reopenHref: string | null;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<OpenSheet>(initialSheet);
  const [editing, setEditing] = useState<DashboardGuest | null>(null);
  const [openNote, setOpenNote] = useState<string | null>(null);
  // The guest whose Share panel is open.
  const [sharing, setSharing] = useState<string | null>(initialGuest && guests.some((g) => g.id === initialGuest) ? initialGuest : null);
  // Sending from the host's own WhatsApp, one guest after another.
  const [guided, setGuided] = useState<{ guests: DashboardGuest[]; kind: GuidedKind } | null>(null);
  // The guest whose reply the host is writing down.
  const [recording, setRecording] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // "Mark as sent" is saving (so a double tap doesn't save twice).
  const [marking, setMarking] = useState(false);
  const [sort, setSort] = useState<Sort>("added");
  // The "Send a note" panel.
  const [noting, setNoting] = useState(false);
  const { toast, show: say, dismiss } = useToast();
  const { confirm, element: confirmElement } = useConfirm();
  const sender = useSender(token, say, () => setSelected(new Set()), confirm);
  const router = useRouter();
  // "View" opens the guest's page on this same site (just the path), so it
  // works wherever the dashboard runs; copied links keep the public address.
  const viewBase = new URL(linkBase).pathname;

  // The ?add / ?send link did its job once the panel is open: drop it so a
  // reload doesn't reopen the panel.
  useEffect(() => {
    if (initialSheet || initialGuest) window.history.replaceState(null, "", window.location.pathname);
  }, [initialSheet, initialGuest]);

  const duplicates = useMemo(() => duplicateGuestIds(guests), [guests]);
  // Retry times are read in the host's browser (their time zone, their clock).
  const hydrated = useHydrated();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [hydrated]);
  // "9 invitations weren't delivered. 6 can be tried again after …"
  const failedSummary = useMemo(() => {
    if (closedReason) return null;
    const failed = guests.filter((g) => inviteState(g) === "failed");
    if (failed.length === 0) return null;
    const held = failed.filter((g) => failKind(g.delivery?.error) === "held");
    const wrong = failed.filter((g) => failKind(g.delivery?.error) === "number").length;
    const own = failed.length - held.length - wrong;
    const latest = Math.max(...held.map((g) => retryAt(g) ?? 0));
    // One shared time only while none of them can go yet; otherwise each
    // guest's own line says when.
    const allWaiting = now !== null && held.every((g) => (retryAt(g) ?? 0) > now);
    const parts: string[] = [];
    if (held.length) {
      parts.push(
        allWaiting
          ? `${held.length} can be tried again after ${formatRetry(latest)}`
          : `${held.length} ${held.length === 1 ? "was" : "were"} held back by WhatsApp`
      );
    }
    if (wrong) parts.push(`${wrong} ${wrong === 1 ? "number needs" : "numbers need"} checking`);
    if (own) parts.push(`${own} need${own === 1 ? "s" : ""} to be sent from your WhatsApp`);
    const n = failed.length;
    return { title: `${n} invitation${n === 1 ? " wasn't" : "s weren't"} delivered.`, detail: parts.join(" · ") };
  }, [guests, closedReason, now]);
  const counts = useMemo(() => {
    const c = { all: guests.length, notsent: 0, waiting: 0, coming: 0, declined: 0 };
    for (const g of guests) c[status(g)]++;
    return c;
  }, [guests]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Local format works too: "03 123 456" finds +961 3 123 456.
    const qDigits = toLatinDigits(q).replace(/\D/g, "").replace(/^0+/, "");
    const shown = guests.filter((g) => {
      const matches = !q || g.name.toLowerCase().includes(q) || (qDigits !== "" && Boolean(g.phone?.includes(qDigits)));
      const inFilter = filter === "failed" ? inviteState(g) === "failed" : filter === "all" || filter === status(g);
      return inFilter && matches;
    });
    // "added" keeps the server's order (oldest first).
    if (sort === "name") return [...shown].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "reply") {
      const at = (g: DashboardGuest) => (g.reply ? new Date(g.reply.replied_at).getTime() : 0);
      return [...shown].sort((a, b) => at(b) - at(a));
    }
    return shown;
  }, [guests, filter, query, sort]);

  // Changing the filter or search keeps only the ticked guests still on
  // screen, so an action never reaches guests the host can't see.
  const view = `${filter}|${query}`;
  const [prevView, setPrevView] = useState(view);
  if (view !== prevView) {
    setPrevView(view);
    const shown = new Set(rows.map((g) => g.id));
    if ([...selected].some((id) => !shown.has(id))) setSelected(new Set([...selected].filter((id) => shown.has(id))));
  }

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allShownSelected = rows.length > 0 && rows.every((g) => selected.has(g.id));
  const toggleAllShown = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const g of rows) {
        if (allShownSelected) next.delete(g.id);
        else next.add(g.id);
      }
      return next;
    });

  // Rows being removed fade out and can't be pressed until it's done.
  const [removing, setRemoving] = useState<Set<string>>(new Set());
  async function removeList(list: DashboardGuest[]) {
    const ids = list.map((g) => g.id);
    setRemoving((prev) => new Set([...prev, ...ids]));
    await removeWithUndo({
      token,
      list,
      confirm,
      say,
      onRemoved: () =>
        setSelected((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        }),
    });
    setRemoving((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
  }
  const remove = (g: DashboardGuest) => removeList([g]);
  const removeSelected = () => removeList(guests.filter((g) => selected.has(g.id)));

  // The whole list, or just the ticked guests (the selection bar).
  function exportCsv(list: DashboardGuest[] = guests) {
    downloadCsv(
      fileName,
      ["Name", "WhatsApp", "Seats", "Reply", "People coming", "Message", "Opened", "Personal link"],
      list.map((g) => [
        sheetText(g.name),
        g.phone ? formatPhone(g.phone) : "",
        g.seats,
        g.reply ? (g.reply.attending ? "Coming" : "Not coming") : notYetInvited(g) ? "Not sent" : "Waiting",
        g.reply?.attending ? g.reply.guest_count : 0,
        sheetText(g.reply?.message ?? ""),
        g.first_opened_at ? sheetDateTime(g.first_opened_at) : "",
        linkBase + g.token,
      ])
    );
  }

  const paused = sending.pending > 0 && sending.whatsapp.startsWith("paused");
  const selectedGuests = guests.filter((g) => selected.has(g.id));
  const remindableCount = useMemo(() => guests.filter(canRemind).length, [guests]);
  // Anyone who has their invitation (so a note can go to them).
  const hasInvited = useMemo(() => guests.some((g) => g.phone && (g.reply || ["sent_app", "sent_self"].includes(inviteState(g)))), [guests]);
  // Notes stop after the event day (reopenHref is null only then).
  const eventOver = Boolean(closedReason) && reopenHref === null;
  const selectedRemindable = selectedGuests.filter(canRemind).length;

  // One button per guest, named for what they need next; it opens their
  // Share panel with every way to send. View, edit and remove are in "⋯".
  function rowAction(g: DashboardGuest) {
    const state = inviteState(g);
    // Closed (the banner above says why): the panel stays in "⋯" for copying a link.
    if (state === "sending" || closedReason) return null;
    const open = () => setSharing(g.id);
    if (state === "failed") {
      const kind = failKind(g.delivery?.error);
      // Wrong number: fixing it is the next step (a new number sends fresh).
      if (kind === "number") {
        return (
          <Button size="sm" variant="secondary" onClick={() => setEditing(g)} icon={<PencilSimple size={14} />}>
            Edit number
          </Button>
        );
      }
      return (
        <Button size="sm" variant="secondary" onClick={open} icon={<PaperPlaneTilt size={14} />}>
          {kind === "blocked" ? "Send from my WhatsApp" : "Send again"}
        </Button>
      );
    }
    if (notYetInvited(g)) {
      return (
        <Button size="sm" variant="secondary" onClick={open} icon={<PaperPlaneTilt size={14} />}>
          Send
        </Button>
      );
    }
    if (canRemind(g)) {
      return (
        <Button size="sm" variant="ghost" onClick={open} icon={<BellRinging size={14} />}>
          Remind
        </Button>
      );
    }
    return (
      <Button size="sm" variant="ghost" onClick={open} icon={<ShareNetwork size={14} />}>
        Share
      </Button>
    );
  }

  function menuItems(g: DashboardGuest): MenuItem[] {
    // "?host=1" so the host looking doesn't count as the guest opening it.
    return [
      { label: "Send or share…", icon: <PaperPlaneTilt size={16} />, onSelect: () => setSharing(g.id) },
      { label: "View their invitation", icon: <ArrowSquareOut size={16} />, href: `${viewBase}${g.token}?host=1` },
      { label: g.reply ? "Change their reply" : "Record their reply", icon: <CheckSquare size={16} />, onSelect: () => setRecording(g.id) },
      { label: "Edit guest", icon: <PencilSimple size={16} />, onSelect: () => setEditing(g) },
      { label: "Remove guest", icon: <Trash size={16} />, onSelect: () => remove(g), danger: true },
    ];
  }

  // The selection bar's "Mark as sent": for links the host already sent
  // outside the app (by hand, before using the dashboard…).
  async function markSelectedSent() {
    const ids = selectedGuests.filter(notYetInvited).map((g) => g.id);
    if (ids.length === 0 || marking) return;
    setMarking(true);
    let r: Awaited<ReturnType<typeof markSelfSent>>;
    try {
      r = await markSelfSent(token, ids);
    } catch {
      return say("No connection. Nothing was changed. Try again.", true);
    } finally {
      setMarking(false);
    }
    if ("error" in r) return say(r.error, true);
    router.refresh();
    setSelected(new Set());
    say(`${r.marked} guest${r.marked === 1 ? " is" : "s are"} marked as sent by you.`, {
      action: {
        label: "Undo",
        onClick: async () => {
          const u = await markSelfSent(token, ids, false);
          if ("error" in u) return say(u.error, true);
          router.refresh();
        },
      },
    });
  }

  const shareCtx: ShareContext = {
    token,
    linkBase,
    event: { ...event, replyBy },
    shareMessage,
    closedReason,
  };
  const sharingGuest = sharing ? guests.find((g) => g.id === sharing) ?? null : null;
  const recordingGuest = recording ? guests.find((g) => g.id === recording) ?? null : null;
  const selectedUnsent = selectedGuests.filter(notYetInvited).length;
  // Phones show one action in the selection bar; the rest go in its menu.
  const phoneAction = selectedUnsent > 0 && !closedReason ? "send" : selectedRemindable > 0 && !closedReason ? "remind" : null;

  return (
    <>
      <PageHeader
        title="Guests"
        subtitle={subtitle}
        actions={
          <>
            <Button onClick={() => setSheet("add")} icon={<Plus size={15} weight="bold" />} className="max-sm:order-last">
              Add guests
            </Button>
            {/* Named for the next step: invitations while anyone is still
                uninvited, then reminders; none when there's no one to send
                to. First on a phone, where the two can wrap. */}
            {counts.notsent > 0 ? (
              <Button variant="primary" onClick={() => setSheet("invite")} disabled={Boolean(closedReason)} icon={<PaperPlaneTilt size={15} />}>
                Send invitations
              </Button>
            ) : remindableCount > 0 ? (
              <Button variant="primary" onClick={() => setSheet("reminder")} disabled={Boolean(closedReason)} icon={<BellRinging size={15} />}>
                Send reminders
              </Button>
            ) : null}
            {/* A short update to guests who have their invitation. */}
            {hasInvited && !eventOver && (
              <Button onClick={() => setNoting(true)} icon={<ChatText size={15} />}>
                Send a note
              </Button>
            )}
          </>
        }
      />
      {modeBar}

      {closedReason && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[var(--waiting-soft)] px-4 py-3 text-[14px] text-[var(--ink)]/80">
          <WarningCircle size={18} weight="bold" className="shrink-0 text-[var(--waiting)]" />
          <span className="mr-auto min-w-0 flex-1">
            <strong className="font-semibold text-[var(--ink)]">{closedReason}</strong> Guests can still open their invitation.
          </span>
          {reopenHref && (
            <Button size="sm" href={reopenHref}>
              Change date
            </Button>
          )}
        </div>
      )}

      {failedSummary && (
        <div role="status" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-[var(--danger-soft,#FDECEC)] px-4 py-3 text-[14px] text-[var(--ink)]/80">
          <WarningCircle size={18} weight="bold" className="shrink-0 text-[var(--danger)]" />
          <span className="mr-auto min-w-0 flex-1">
            <strong className="font-semibold text-[var(--ink)]">{failedSummary.title}</strong> {failedSummary.detail}
          </span>
          <Button size="sm" onClick={() => setFilter(filter === "failed" ? "all" : "failed")}>
            {filter === "failed" ? "Show all" : "Show them"}
          </Button>
        </div>
      )}

      {sending.pending > 0 && (
        <div
          role="status"
          className={`mb-4 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-[14px] ${
            paused ? "bg-[var(--waiting-soft)] text-[var(--ink)]" : "bg-[var(--coming-soft)] text-[var(--coming)]"
          }`}
        >
          {paused ? (
            <WarningCircle size={18} weight="bold" className="text-[var(--waiting)]" />
          ) : (
            <span className="h-2 w-2 rounded-full bg-current motion-safe:animate-pulse" />
          )}
          <span className="mr-auto font-medium">
            {paused
              ? `Sending is paused on our side for a moment. ${sending.pending} message${sending.pending === 1 ? "" : "s"} will go out automatically once it's resolved. We've been alerted.`
              : `Sending… ${sending.pending} message${sending.pending === 1 ? "" : "s"} left. They go out one by one.`}
          </span>
          <Button size="sm" onClick={sender.stop} disabled={sender.pending} icon={<StopCircle size={14} />}>
            Stop sending
          </Button>
        </div>
      )}

      <section className="rounded-[20px] border border-[var(--line)] bg-white">
        {/* ---------- Toolbar ----------
            Two rows at every width: the filters (wrapping when needed, so
            all five always show), then search with sort and Export. Stays
            at the top while a long list scrolls (under the phone's top bar). */}
        {guests.length > 0 && (
          <div className="sticky top-[var(--dash-topbar,0px)] z-20 flex flex-col gap-3 rounded-t-[20px] border-b border-[var(--line)] bg-white px-4 py-3.5 sm:px-5 lg:top-0">
            <Segmented<Filter>
              label="Filter guests"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All", count: counts.all },
                { value: "notsent", label: "Not sent", count: counts.notsent },
                { value: "waiting", label: "Waiting", count: counts.waiting },
                { value: "coming", label: "Coming", count: counts.coming },
                { value: "declined", label: "Not coming", count: counts.declined },
              ]}
            />
            <div className="flex items-center gap-1.5">
              <label className="relative min-w-0 flex-1 md:max-w-sm">
                <MagnifyingGlass size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40" />
                <input dir="auto"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search guests"
                  aria-label="Search guests"
                  className="w-full rounded-full border border-black/[0.12] bg-white py-2 pl-9 pr-3.5 text-[14px] outline-none transition focus:border-[var(--blue-dark)]"
                />
              </label>
              {/* Larger screens: sort and Export side by side. */}
              <div className="ml-auto hidden items-center gap-1.5 md:flex">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  aria-label="Sort guests"
                  className="rounded-full border border-black/[0.12] bg-white py-2 pl-3 pr-2 text-[13px] font-medium outline-none transition focus:border-[var(--blue-dark)]"
                >
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={() => exportCsv()} icon={<DownloadSimple size={14} />}>
                  Export
                </Button>
              </div>
              {/* Phones: both in one small menu, so the list starts higher. */}
              <div className="md:hidden">
                <Menu
                  label="Sort and export"
                  items={[
                    ...SORTS.map((s) => ({
                      label: `Sort: ${s.label}`,
                      checked: sort === s.value,
                      onSelect: () => setSort(s.value),
                    })),
                    { label: "Export the list", icon: <DownloadSimple size={16} />, onSelect: () => exportCsv() },
                  ]}
                />
              </div>
            </div>
          </div>
        )}

        {/* ---------- Column titles (desktop) ---------- */}
        {rows.length > 0 && (
          <div className="hidden grid-cols-[20px_minmax(0,1.8fr)_56px_minmax(0,1fr)_minmax(0,1fr)_132px] items-center gap-4 border-b border-[var(--line)] px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink)]/65 md:grid">
            <TapCheckbox checked={allShownSelected} onChange={toggleAllShown} label={filter !== "all" || query ? "Select all shown" : "Select all"} />
            <span>Guest</span>
            <span className="text-center">Seats</span>
            <span>Invitation</span>
            <span>Reply</span>
            <span className="sr-only">Actions</span>
          </div>
        )}

        {/* ---------- Rows ---------- */}
        {guests.length === 0 ? (
          <EmptyState
            icon={<UsersThree size={22} />}
            title="No guests yet"
            action={
              <Button variant="primary" onClick={() => setSheet("add")} icon={<Plus size={15} weight="bold" />}>
                Add your first guest
              </Button>
            }
          >
            Add guests one by one or import a spreadsheet. Each gets a personal invitation with their name and seats.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<MagnifyingGlass size={20} />}
            title="No guests match"
            action={
              <Button
                size="sm"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
              >
                Show all guests
              </Button>
            }
          >
            Try another filter or search.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {rows.map((g) => {
              const declined = Boolean(g.reply && !g.reply.attending);
              const problem = problemHint(g, Boolean(closedReason), now);
              const note = g.reply?.message;
              return (
                <li key={g.id} aria-busy={removing.has(g.id) || undefined} className={`px-4 py-3 transition sm:px-5 ${removing.has(g.id) ? "pointer-events-none opacity-50" : ""} ${selected.has(g.id) ? "bg-[var(--blue)]/[0.12]" : "hover:bg-black/[0.025]"}`}>
                  <div className="flex items-center gap-3 md:grid md:grid-cols-[20px_minmax(0,1.8fr)_56px_minmax(0,1fr)_minmax(0,1fr)_132px] md:gap-4">
                    <TapCheckbox checked={selected.has(g.id)} onChange={() => toggle(g.id)} label={`Select ${g.name}`} />

                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar name={g.name} muted={declined} />
                      <div className="min-w-0">
                        <p dir="auto" className="line-clamp-2 break-words text-[14px] font-semibold">{g.name}</p>
                        <p className="truncate text-[13px] tabular-nums text-[var(--ink)]/65">
                          {g.phone ? formatPhone(g.phone) : "No number"}
                          <span className="md:hidden">
                            {" "}
                            · {g.seats} seat{g.seats === 1 ? "" : "s"}
                          </span>
                        </p>
                        {/* Phones: the two statuses under the name. */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 md:hidden">
                          <DeliveryBadge guest={g} />
                          {status(g) !== "notsent" && <ReplyBadge reply={g.reply} />}
                          {/* Phones: here, so the name keeps its room. */}
                          {duplicates.has(g.id) && <DuplicateTag />}
                          {note && <NoteChip open={openNote === g.id} onClick={() => setOpenNote(openNote === g.id ? null : g.id)} name={g.name} />}
                        </div>
                        {/* Larger screens: under the number, so the name keeps its room. */}
                        {duplicates.has(g.id) && (
                          <span className="mt-1 hidden flex-wrap gap-1 md:flex">
                            <DuplicateTag />
                          </span>
                        )}
                        {problem ? (
                          <p className="mt-1 text-[12px] leading-snug text-[var(--danger)] md:hidden">{problem}</p>
                        ) : (
                          <p className="mt-1 truncate text-[12px] text-[var(--ink)]/65 md:hidden">{activityLine(g)}</p>
                        )}
                      </div>
                    </div>

                    <span className="hidden text-center text-[14px] font-semibold tabular-nums md:block">{g.seats}</span>

                    <div className="hidden min-w-0 flex-col items-start gap-1 md:flex">
                      <DeliveryBadge guest={g} />
                      {problem ? (
                        <span className="text-[12px] leading-snug text-[var(--danger)]">{problem}</span>
                      ) : (
                        <span className="truncate text-[12px] text-[var(--ink)]/65">{activityLine(g)}</span>
                      )}
                    </div>

                    <div className="hidden min-w-0 flex-wrap items-center gap-1.5 md:flex">
                      {/* Nothing to wait for until their invitation is out. */}
                      {status(g) === "notsent" ? <span className="text-[13px] text-[var(--ink)]/30">—</span> : <ReplyBadge reply={g.reply} />}
                      {note && <NoteChip open={openNote === g.id} onClick={() => setOpenNote(openNote === g.id ? null : g.id)} name={g.name} />}
                    </div>

                    <div className="flex shrink-0 items-center justify-end gap-1">
                      <span className="hidden sm:inline-flex">{rowAction(g)}</span>
                      <Menu label={`Actions for ${g.name}`} items={menuItems(g)} />
                    </div>
                  </div>

                  {/* Phones: the action button gets its own line. */}
                  {rowAction(g) && <div className="mt-2.5 flex pl-[60px] sm:hidden">{rowAction(g)}</div>}

                  {note && openNote === g.id && (
                    <p dir="auto" className="dash-rise mt-3 whitespace-pre-line break-words rounded-2xl bg-[var(--cream)] px-4 py-3 text-[14px] leading-relaxed text-[var(--ink)]/80 md:ml-[68px]">
                      &ldquo;{note}&rdquo;
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------- Selection bar ---------- */}
      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6 lg:pl-[264px]">
          <div
            role="toolbar"
            aria-label="Selected guests"
            className="dash-rise flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-[var(--ink)] py-1.5 pl-3 pr-1.5 text-[var(--cream)] shadow-[0_16px_48px_rgba(28,24,19,0.3)] md:gap-1.5 md:pl-4"
          >
            <span aria-live="polite" className="whitespace-nowrap pr-1.5 text-[14px] font-semibold tabular-nums md:pr-2">
              {selected.size} selected
            </span>
            {/* Only for guests who haven't got theirs: re-sending one is in their own panel. */}
            {selectedUnsent > 0 && !closedReason && (
              <button
                type="button"
                onClick={() => setSheet("selected")}
                disabled={sender.pending}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--cream)] px-3.5 text-[13px] font-semibold text-[var(--ink)] transition hover:bg-white disabled:opacity-50"
              >
                <PaperPlaneTilt size={14} />
                Send <span className="hidden sm:inline">to</span> {selectedUnsent}
              </button>
            )}
            {selectedUnsent > 0 && (
              <button
                type="button"
                onClick={() => void markSelectedSent()}
                disabled={marking}
                className="hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-[var(--cream)] transition hover:bg-white/10 disabled:opacity-50 md:inline-flex"
              >
                <Check size={14} weight="bold" />
                {marking ? "Saving…" : "Mark as sent"}
              </button>
            )}
            {selectedRemindable > 0 && !closedReason && (
              <button
                type="button"
                onClick={() => sender.remind([...selected])}
                disabled={sender.pending}
                className={`${phoneAction === "remind" ? "inline-flex" : "hidden md:inline-flex"} min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-[var(--cream)] transition hover:bg-white/10 disabled:opacity-50`}
              >
                <BellRinging size={14} />
                Remind {selectedRemindable}
              </button>
            )}
            <button
              type="button"
              onClick={() => exportCsv(selectedGuests)}
              className="hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-[var(--cream)] transition hover:bg-white/10 md:inline-flex"
            >
              <DownloadSimple size={14} />
              Export
            </button>
            <button
              type="button"
              onClick={removeSelected}
              className="hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-[#F4B4AE] transition hover:bg-white/10 md:inline-flex"
            >
              <Trash size={14} />
              Remove
            </button>
            {/* Phones: the rest, in a menu that opens upwards. */}
            <div className="md:hidden">
              <Menu
                label="More actions"
                up
                triggerClassName="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--cream)] transition hover:bg-white/10"
                items={[
                  ...(!allShownSelected ? [{ label: `Select all ${rows.length}`, icon: <CheckSquare size={16} />, onSelect: toggleAllShown }] : []),
                  ...(selectedUnsent > 0 ? [{ label: "Mark as sent", icon: <Check size={16} weight="bold" />, onSelect: () => void markSelectedSent() }] : []),
                  ...(selectedRemindable > 0 && !closedReason && phoneAction !== "remind"
                    ? [{ label: `Remind ${selectedRemindable}`, icon: <BellRinging size={16} />, onSelect: () => sender.remind([...selected]) }]
                    : []),
                  { label: "Export", icon: <DownloadSimple size={16} />, onSelect: () => exportCsv(selectedGuests) },
                  { label: "Remove", icon: <Trash size={16} />, danger: true, onSelect: () => void removeSelected() },
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              aria-label="Clear selection"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-white/10"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ---------- Panels ---------- */}
      {sheet === "add" && <AddGuestsSheet open onClose={() => setSheet(null)} token={token} say={say} onSendInvites={() => setSheet("invite")} existing={guests} />}
      {sheet !== null && sheet !== "add" && (
        <SendSheet
          key={sheet}
          open
          onClose={() => setSheet(null)}
          initialMode={sheet === "selected" && selected.size === 0 ? "invite" : sheet}
          sender={sender}
          guests={guests}
          selected={selected}
          event={event}
          linkBase={linkBase}
          ctx={shareCtx}
          onGuided={(list, kind) => {
            setSheet(null);
            setSelected(new Set());
            setGuided({ guests: list, kind });
          }}
        />
      )}
      {recordingGuest && <RecordReplySheet token={token} guest={recordingGuest} say={say} onClose={() => setRecording(null)} />}
      {guided && <GuidedSendSheet guests={guided.guests} kind={guided.kind} ctx={shareCtx} say={say} onClose={() => setGuided(null)} />}
      {sharingGuest && <GuestShareSheet guest={sharingGuest} ctx={shareCtx} sender={sender} say={say} onClose={() => setSharing(null)} />}
      {noting && (
        <NoteSheet
          token={token}
          guests={guests}
          selected={selected}
          event={event}
          consented={sending.consented}
          say={say}
          onClose={() => setNoting(false)}
          onSent={() => setSelected(new Set())}
        />
      )}
      <ConsentSheet sender={sender} />
      {confirmElement}
      {editing && (
        <Sheet open onClose={() => setEditing(null)} title={`Edit ${editing.name}`} description="Changes apply to their personal invitation right away.">
          <GuestForm
            initial={editing}
            submitLabel="Save changes"
            onCancel={() => setEditing(null)}
            onSubmit={async (next) => {
              const r = await updateGuest(token, editing.id, next);
              if ("error" in r) return r.error;
              // The panel closes before the action's own refresh lands, so ask
              // for the updated list explicitly.
              router.refresh();
              setEditing(null);
              say(r.note ?? `${next.name} was updated.`);
              return null;
            }}
          />
        </Sheet>
      )}

      <ToastView toast={toast} onDismiss={dismiss} raised={selected.size > 0} />
    </>
  );
}
