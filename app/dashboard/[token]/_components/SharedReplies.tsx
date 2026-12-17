"use client";

import { useMemo, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowSquareOut,
  CheckSquare,
  Copy,
  DownloadSimple,
  LinkSimple,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  QrCode,
  Trash,
  WhatsappLogo,
} from "@phosphor-icons/react";
import CopyLinkButton from "@/app/_components/CopyLinkButton";
import { MAX_LENGTH } from "@/lib/validation";
import { groupShareText } from "@/lib/shareMessage";
import type { EventInfo } from "@/lib/whatsappTemplates";
import { DuplicateTag, NoteChip } from "./guestChips";
import { updateGuest } from "../guestActions";
import { removeWithUndo } from "./removeGuests";
import { duplicateGuestIds, relativeTime, type DashboardGuest } from "../_lib/format";
import { downloadCsv, sheetDateTime, sheetText } from "../_lib/csv";
import { fieldClass } from "./GuestForm";
import RecordReplySheet from "./RecordReplySheet";
import { Avatar, Button, Card, EmptyState, PageHeader, ReplyBadge } from "./ui";
import { Menu, Segmented, Sheet, SheetActions, ToastView, useConfirm, useToast, type MenuItem } from "./ui-client";

type Filter = "all" | "coming" | "declined";

// The Guests tab when the host invites with one link for everyone: the link
// to share, then the replies that came in (each reply is a guest with
// source 'link'). Guests the host added before switching (personal links)
// are listed too, tagged, so nothing disappears.
export default function SharedReplies({
  token,
  guests,
  url,
  qr,
  personalLinkBase,
  event,
  fileName,
  modeBar,
}: {
  token: string;
  guests: DashboardGuest[];
  // The shared reply link; null only if it's missing (switch again to fix).
  url: string | null;
  // The link's QR code, for printed cards.
  qr: { svg: string; png: string; fileName: string } | null;
  // `${site}/i/${slug}/g/`, for guests with a personal link.
  personalLinkBase: string;
  // For the words shared with the link ("…'s wedding on 17 August 2027").
  event: EventInfo;
  fileName: string;
  modeBar: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [openNote, setOpenNote] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<DashboardGuest | null>(null);
  // Writing down a reply: a guest's (their id) or a new one ("new").
  const [recording, setRecording] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const { toast, show: say, dismiss } = useToast();
  const { confirm, element: confirmElement } = useConfirm();

  const replied = guests.filter((g) => g.reply);
  const coming = replied.filter((g) => g.reply?.attending);
  const declined = replied.filter((g) => !g.reply?.attending);
  const people = coming.reduce((sum, g) => sum + (g.reply?.guest_count ?? 0), 0);

  // Newest reply first; guests who haven't replied (personal ones) last.
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests
      .filter((g) => (filter === "all" ? true : filter === "coming" ? g.reply?.attending : g.reply && !g.reply.attending))
      .filter((g) => !q || g.name.toLowerCase().includes(q))
      .sort((a, b) => (b.reply?.replied_at ?? "").localeCompare(a.reply?.replied_at ?? ""));
  }, [guests, filter, query]);

  // The same name twice: likely one person who replied twice.
  const duplicates = useMemo(() => duplicateGuestIds(guests), [guests]);

  const shareText = url ? groupShareText(event, url, true) : "";
  const waiting = guests.filter((g) => !g.reply).length;

  function exportCsv() {
    downloadCsv(
      fileName,
      ["Name", "Reply", "People coming", "Message", "Replied", "Came through"],
      guests.map((g) => [
        sheetText(g.name),
        !g.reply ? "Waiting" : g.reply.attending ? "Coming" : "Not coming",
        g.reply?.attending ? g.reply.guest_count : 0,
        sheetText(g.reply?.message ?? ""),
        g.reply ? sheetDateTime(g.reply.replied_at) : "",
        g.source === "link" ? "Shared link" : "Personal invitation",
      ])
    );
  }

  async function remove(g: DashboardGuest) {
    await removeWithUndo({ token, list: [g], confirm, say, shared: true });
  }

  async function copyPersonal(g: DashboardGuest) {
    try {
      await navigator.clipboard.writeText(personalLinkBase + g.token);
      say(`${g.name}'s personal link was copied.`);
    } catch {
      say("Couldn't copy: your browser blocked it. Open their row's ⋯ menu on a computer, or ask us on WhatsApp.", true);
    }
  }

  function menuItems(g: DashboardGuest): MenuItem[] {
    const items: MenuItem[] = [
      { label: g.reply ? "Change their reply" : "Record their reply", icon: <CheckSquare size={16} />, onSelect: () => setRecording(g.id) },
      { label: "Edit guest", icon: <PencilSimple size={16} />, onSelect: () => setRenaming(g) },
    ];
    if (g.source !== "link") items.push({ label: "Copy personal link", icon: <Copy size={16} />, onSelect: () => copyPersonal(g) });
    items.push({ label: "Remove guest", icon: <Trash size={16} />, onSelect: () => remove(g), danger: true });
    return items;
  }

  return (
    <>
      <PageHeader
        title="Guests"
        subtitle={
          replied.length === 0 ? (
            "Share your link. Replies appear here as they come in."
          ) : (
            <>
              <span>
                {replied.length} repl{replied.length === 1 ? "y" : "ies"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold text-[var(--ink)]">{people}</strong> {people === 1 ? "person" : "people"} coming
              </span>
              {declined.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{declined.length} not coming</span>
                </>
              )}
              {waiting > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{waiting} waiting</span>
                </>
              )}
              {duplicates.size > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {duplicates.size} possible duplicate{duplicates.size === 1 ? "" : "s"}
                  </span>
                </>
              )}
            </>
          )
        }
      />
      {modeBar}

      {/* ---------- The link ---------- */}
      <Card
        title="Your invitation link"
        description="Send it in your WhatsApp chats and groups. Guests write their name and how many are coming."
        className="mb-6"
      >
        {url ? (
          <>
            <CopyLinkButton label="Invitation link" url={url} />
            <p className="mt-3 text-[12px] font-semibold text-[var(--ink)]/65">What your chats will see</p>
            <p dir="auto" className="mt-1 whitespace-pre-wrap break-words rounded-2xl bg-[var(--cream)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--ink)]/80">
              {shareText}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Button href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} external variant="whatsapp" icon={<WhatsappLogo size={17} weight="fill" />}>
                Share on WhatsApp
              </Button>
              <Button href={`${url}?host=1`} external icon={<ArrowSquareOut size={16} />}>
                Preview what guests see
              </Button>
            </div>
            {qr && (
              <Button variant="ghost" size="sm" onClick={() => setShowQr(true)} icon={<QrCode size={15} />} className="mt-2">
                QR code for printed cards
              </Button>
            )}
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink)]/70">
              Anyone with this link can reply, so share it only with people you&apos;re inviting.
            </p>
          </>
        ) : (
          <p className="text-[14px] text-[var(--ink)]/70">Your link isn&apos;t ready. Use “Change” above to switch again, and a new link will be made.</p>
        )}
      </Card>

      {/* ---------- Replies ---------- */}
      <section className="rounded-[20px] border border-[var(--line)] bg-white">
        <div className="flex flex-col gap-3 border-b border-[var(--line)] px-4 py-3.5 sm:px-5 md:flex-row md:items-center">
          <div className="flex items-center justify-between gap-3 md:mr-2">
            <h2 className="display text-[16px] font-bold">Replies</h2>
            <Button size="sm" variant="ghost" onClick={() => setRecording("new")} icon={<Plus size={14} weight="bold" />} className="md:hidden">
              Add a reply
            </Button>
          </div>
          {guests.length > 0 && (
            <>
              <Segmented<Filter>
                label="Filter replies"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "all", label: "All", count: guests.length },
                  { value: "coming", label: "Coming", count: coming.length },
                  { value: "declined", label: "Not coming", count: declined.length },
                ]}
              />
              <div className="flex items-center gap-1.5 md:ml-auto">
                <label className="relative w-full md:w-52">
                  <MagnifyingGlass size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-40" />
                  <input dir="auto"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search names"
                    aria-label="Search replies"
                    className="w-full rounded-full border border-black/[0.12] bg-white py-2 pl-9 pr-3.5 text-[14px] outline-none transition focus:border-[var(--blue-dark)]"
                  />
                </label>
                <Button size="sm" onClick={exportCsv} icon={<DownloadSimple size={14} />}>
                  Export
                </Button>
              </div>
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRecording("new")}
            icon={<Plus size={14} weight="bold" />}
            className={`hidden md:inline-flex ${guests.length === 0 ? "md:ml-auto" : ""}`}
          >
            Add a reply
          </Button>
        </div>

        {guests.length === 0 ? (
          <EmptyState icon={<LinkSimple size={22} />} title="No replies yet">
            Share your link above. Each guest who replies appears here with how many are coming. Someone told you directly? Use Add a reply.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<MagnifyingGlass size={20} />}
            title="No replies match"
            action={
              <Button
                size="sm"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                }}
              >
                Show all replies
              </Button>
            }
          >
            Try another filter or search.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {rows.map((g) => {
              const note = g.reply?.message;
              return (
                <li key={g.id} className="px-4 py-3 transition hover:bg-black/[0.025] sm:px-5">
                  <div className="flex items-center gap-3">
                    <Avatar name={g.name} muted={Boolean(g.reply && !g.reply.attending)} />
                    <div className="min-w-0 flex-1">
                      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span dir="auto" className="line-clamp-2 break-words text-[14px] font-semibold">{g.name}</span>
                        {duplicates.has(g.id) && <DuplicateTag />}
                      </p>
                      <p className="truncate text-[13px] text-[var(--ink)]/65">
                        {g.reply
                          ? `${g.reply.recorded_by_host ? "Recorded by you" : g.reply.changed ? "Changed" : "Replied"} ${relativeTime(g.reply.replied_at)}`
                          : "No reply yet"}
                        {/* Guests invited by name before switching to one link. */}
                        {g.source !== "link" && " · Personal invitation"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <ReplyBadge reply={g.reply} />
                      {note && <NoteChip open={openNote === g.id} onClick={() => setOpenNote(openNote === g.id ? null : g.id)} name={g.name} />}
                      <Menu label={`Actions for ${g.name}`} items={menuItems(g)} />
                    </div>
                  </div>
                  {note && openNote === g.id && (
                    <p dir="auto" className="dash-rise mt-3 whitespace-pre-line break-words rounded-2xl bg-[var(--cream)] px-4 py-3 text-[14px] leading-relaxed text-[var(--ink)]/80 md:ml-12">
                      &ldquo;{note}&rdquo;
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {renaming && <RenameSheet token={token} guest={renaming} onClose={() => setRenaming(null)} say={say} />}
      {recording && (recording === "new" || guests.some((g) => g.id === recording)) && (
        <RecordReplySheet
          token={token}
          guest={recording === "new" ? undefined : guests.find((g) => g.id === recording)}
          say={say}
          onClose={() => setRecording(null)}
        />
      )}
      {showQr && qr && (
        <Sheet open onClose={() => setShowQr(false)} title="QR code" description="For save-the-dates, table cards or a sign. Scanning it opens your invitation link.">
          <div className="flex flex-col items-center gap-4">
            <div
              className="w-56 rounded-2xl border border-[var(--line)] bg-white p-3 [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qr.svg }}
            />
            <Button href={qr.png} download={qr.fileName} icon={<DownloadSimple size={15} />}>
              Download PNG
            </Button>
          </div>
        </Sheet>
      )}
      {confirmElement}
      <ToastView toast={toast} onDismiss={dismiss} />
    </>
  );
}

function RenameSheet({
  token,
  guest,
  onClose,
  say,
}: {
  token: string;
  guest: DashboardGuest;
  onClose: () => void;
  say: (text: string, error?: boolean) => void;
}) {
  const [name, setName] = useState(guest.name);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      // Only the name changes; their number (if any) and seats stay.
      const r = await updateGuest(token, guest.id, { name, phone: guest.phone ?? "", seats: guest.seats });
      if ("error" in r) return setError(r.error);
      router.refresh();
      onClose();
      say(`Saved as ${name.trim()}.`);
    });
  }

  return (
    <Sheet open onClose={onClose} title={`Edit ${guest.name}`} description="For your list only. Their reply stays the same.">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[var(--ink)]/60">
          Name
          <input dir="auto" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_LENGTH.personName} required data-autofocus="" />
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]">
            {error}
          </p>
        )}
        <SheetActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={pending || !name.trim()}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </SheetActions>
      </form>
    </Sheet>
  );
}
