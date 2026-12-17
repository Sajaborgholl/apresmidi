import { formatDay } from "@/lib/calendar";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowSquareOut,
  BellRinging,
  ChatCircleText,
  Check,
  CheckCircle,
  Eye,
  LinkSimple,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  Sparkle,
  WarningCircle,
  X,
} from "@phosphor-icons/react/dist/ssr";
import { getDashboardGuests, getDashboardInvite, getDashboardRsvps, getInviteMode } from "../_lib/data";
import { canRemind, inviteState, notYetInvited, relativeTimeLabel, summarizeGuests } from "../_lib/format";
import { Avatar, Button, Card, CountdownPill, EmptyState, PageHeader, ProgressBar, ReplyBadge, StatTile } from "../_components/ui";
import SavedBanner from "../_components/SavedBanner";
import { eventDayPassed, formatReplyBy, replyDeadlinePassed, wallClockDate } from "@/lib/calendar";

// `href`: where tapping the row goes (the guest's panel on the Guests tab).
type ActivityItem = { id: string; at: string; icon: ReactNode; tone: string; title: string; detail: string; href?: string };

export default async function DashboardOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const { token } = await params;
  const { saved } = await searchParams;
  const invite = await getDashboardInvite(token);
  const [guests, rsvps] = await Promise.all([getDashboardGuests(invite.id), getDashboardRsvps(invite.id)]);
  const s = summarizeGuests(guests);
  // How the host invites (Guests tab): personal links, one shared link, or
  // not chosen yet. The next step, checklist and figures follow it.
  const { mode, code } = await getInviteMode(invite.id, guests.length);
  const shared = mode === "shared";
  const base = `/dashboard/${token}`;
  const notSent = guests.filter(notYetInvited);
  const remindable = guests.filter(canRemind);
  const invited = s.total - notSent.length;
  const replied = s.accepted.length + s.declined.length;
  const notes = rsvps.filter((r) => r.message).slice(0, 3);

  // Same UTC reading as formatEventDate: the stored time is what the host typed.
  const when = wallClockDate(invite.event_date);
  const eventDay = when
    ? `${formatDay(when, { weekday: true, utc: false, year: when.getFullYear() !== new Date().getFullYear() })}, ${when
        .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        .replace(":00", "")}`
    : null;
  const eventLine = [eventDay, invite.venue_name].filter(Boolean).join(" · ");
  const guestMessages = rsvps.filter((r) => r.message && !r.recorded_by_host).length;

  // The one thing to do next, picked from where the guest list stands.
  // After the event there's nothing left to send (sending is blocked then):
  // point to what's worth keeping instead.
  const next = eventDayPassed(invite.event_date)
    ? {
        title: "Your event has passed",
        text: `${s.seatsConfirmed} seat${s.seatsConfirmed === 1 ? " was" : "s were"} confirmed. Your guest list and your guests' messages stay here.`,
        cta: guestMessages > 0 ? "Read your guests' messages" : "See your guest list",
        href: guestMessages > 0 ? `${base}/messages` : `${base}/guests`,
        icon: <ArrowRight size={16} weight="bold" />,
      }
    : invite.reply_by && replyDeadlinePassed(invite.reply_by)
      ? {
          title: "Replies have closed",
          text: `Your deadline was ${formatReplyBy(invite.reply_by)}. ${s.seatsConfirmed} seat${s.seatsConfirmed === 1 ? " is" : "s are"} confirmed. You can move the deadline on the Invitation tab.`,
          cta: "Change the deadline",
          href: `${base}/invitation#reply-deadline`,
          icon: <ArrowRight size={16} weight="bold" />,
        }
    : !mode
      ? {
          title: "Choose how to invite",
          text: "Send each guest their own invitation and see who replies, or share one link yourself. Pick what suits your event.",
          cta: "Choose how to invite",
          href: `${base}/guests`,
          icon: <ArrowRight size={16} weight="bold" />,
        }
    : shared
      ? {
          title: replied === 0 ? "Share your invitation link" : `${replied} repl${replied === 1 ? "y" : "ies"} so far`,
          text:
            replied === 0
              ? "Send it in your WhatsApp chats and groups. Guests write their name and how many are coming."
              : `${s.seatsConfirmed} ${s.seatsConfirmed === 1 ? "person is" : "people are"} coming. Keep sharing your link with anyone you haven't invited yet.`,
          cta: replied === 0 ? "Get your link" : "See replies",
          href: `${base}/guests`,
          icon: replied === 0 ? <LinkSimple size={16} weight="bold" /> : <ArrowRight size={16} weight="bold" />,
        }
    : s.total === 0
      ? { title: "Add your guests", text: "Each guest gets a personal invitation with their name and the seats you reserve for them.", cta: "Add guests", href: `${base}/guests?add=1`, icon: <Plus size={16} weight="bold" /> }
      : notSent.length > 0
        ? {
            title: `Send your invitation${notSent.length === 1 ? "" : "s"}`,
            text: `${notSent.length} guest${notSent.length === 1 ? " hasn't" : "s haven't"} received their invitation yet. We can send it on WhatsApp, or you can from your own phone.`,
            cta: `Send ${notSent.length} invitation${notSent.length === 1 ? "" : "s"}`,
            href: `${base}/guests?send=invite`,
            icon: <PaperPlaneTilt size={16} weight="bold" />,
          }
        : remindable.length > 0
          ? {
              title: `${remindable.length} guest${remindable.length === 1 ? " hasn't" : "s haven't"} replied`,
              text: "Send a gentle reminder on WhatsApp, from us or from your own phone.",
              cta: "Send reminders",
              href: `${base}/guests?send=reminder`,
              icon: <BellRinging size={16} weight="bold" />,
            }
          : s.waiting.length > 0
            ? { title: "Waiting for replies", text: `${s.waiting.length} guest${s.waiting.length === 1 ? " hasn't" : "s haven't"} replied yet. Replies appear here as they come in.`, cta: "See guests", href: `${base}/guests`, icon: <ArrowRight size={16} weight="bold" /> }
            : { title: "Everyone has replied", text: `${s.seatsConfirmed} seat${s.seatsConfirmed === 1 ? "" : "s"} confirmed. You can export the list from the Guests tab.`, cta: "See guest list", href: `${base}/guests`, icon: <ArrowRight size={16} weight="bold" /> };

  const steps = !mode
    ? [
        { label: "Choose how to invite", detail: "Not started", done: false },
        { label: "Invite your guests", detail: "Not yet", done: false },
        { label: "Collect replies", detail: "Not yet", done: false },
      ]
    : shared
      ? [
          { label: "Choose how to invite", detail: "One link", done: true },
          { label: "First reply", detail: replied > 0 ? "Done" : "No replies yet", done: replied > 0 },
          { label: "Collect replies", detail: `${replied} repl${replied === 1 ? "y" : "ies"}`, done: false },
        ]
      : [
    { label: "Add your guests", detail: s.total ? `${s.total} guest${s.total === 1 ? "" : "s"}` : "Not started", done: s.total > 0 },
    { label: "Send invitations", detail: s.total ? `${invited} of ${s.total} sent` : "Not yet", done: s.total > 0 && notSent.length === 0 },
    { label: "Collect replies", detail: s.total ? `${replied} of ${s.total} replied` : "Not yet", done: s.total > 0 && replied === s.total },
        ];
  const current = steps.findIndex((st) => !st.done);

  // Personal invitations open the guest's own panel; on a shared link, the list.
  const guestHref = (id: string) => (shared ? `${base}/guests` : `${base}/guests?guest=${id}`);
  // On a first visit (no guests, no replies) the figures and cards would only
  // be zeros and empty boxes next to the Next step card.
  const hasData = guests.length > 0 || rsvps.length > 0;

  const activity: ActivityItem[] = [
    ...guests.flatMap((g) => {
      const items: ActivityItem[] = [];
      if (g.reply) {
        items.push({
          id: `${g.id}-reply`,
          at: g.reply.replied_at,
          icon: g.reply.attending ? <Check size={13} weight="bold" /> : <X size={12} weight="bold" />,
          tone: g.reply.attending ? "bg-[var(--coming-soft)] text-[var(--coming)]" : "bg-black/[0.05] text-[var(--ink)]/65",
          title: g.name,
          detail: g.reply.attending
            ? `${g.reply.changed ? "Changed reply: now coming" : "Coming"} · ${g.reply.guest_count} ${g.reply.guest_count === 1 ? "person" : "people"}`
            : g.reply.changed
              ? "Changed reply: now not coming"
              : "Not coming",
          href: guestHref(g.id),
        });
      }
      if (g.first_opened_at && !g.reply) {
        items.push({ id: `${g.id}-open`, at: g.first_opened_at, icon: <Eye size={13} />, tone: "bg-[var(--blue)]/30 text-[var(--ink)]/70", title: g.name, detail: "Opened their invitation", href: guestHref(g.id) });
      }
      // Only a problem still worth acting on: an invitation that never
      // arrived, or a reminder to someone who still hasn't replied.
      const failures = [
        inviteState(g) === "failed" && g.delivery ? { what: "Invitation", at: g.delivery.at } : null,
        !g.reply && g.reminder?.status === "failed" ? { what: "Reminder", at: g.reminder.at } : null,
      ];
      for (const f of failures) {
        if (!f) continue;
        items.push({
          id: `${g.id}-failed-${f.what}`,
          at: f.at,
          icon: <WarningCircle size={14} weight="bold" />,
          tone: "bg-[var(--danger-soft)] text-[var(--danger)]",
          title: g.name,
          detail: `${f.what} couldn't be delivered`,
          href: guestHref(g.id),
        });
      }
      return items;
    }),
    ...(invite.paid_at
      ? [{ id: "published", at: invite.paid_at, icon: <Sparkle size={13} weight="fill" />, tone: "bg-[var(--ink)] text-[var(--cream)]", title: "Invitation published", detail: "Guests can now open it", href: `${base}/invitation` }]
      : []),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 7);

  return (
    <>
      {(saved === "1" || saved === "2") && (
        <SavedBanner note={saved === "2" ? "Your reply deadline was after the new date, so it was removed." : undefined} />
      )}

      <PageHeader
        title={invite.host_names}
        subtitle={
          eventLine ? (
            <>
              <span>{eventLine}</span>
              <CountdownPill eventDate={invite.event_date} />
            </>
          ) : undefined
        }
        actions={
          <>
            {/* Secondary on purpose: the "Next step" card below holds this
                page's one primary action. */}
            {/* What a guest really gets (a demo: nothing saves). */}
            <Button
              href={shared && code ? `/i/${invite.slug}/r/${code}?host=1` : `/i/${invite.slug}?sample=1`}
              external
              variant="ghost"
              icon={<ArrowSquareOut size={15} />}
            >
              <span className="sm:hidden">Preview</span>
              <span className="hidden sm:inline">{shared && code ? "Preview your link" : shared ? "Preview your invitation" : "Preview a guest's invitation"}</span>
            </Button>
            <Button href={`${base}/edit`} icon={<PencilSimple size={15} />}>
              Edit invitation
            </Button>
          </>
        }
      />

      {/* ---------- Next step ---------- */}
      <section className="overflow-hidden rounded-[24px] bg-[var(--ink)] text-[var(--cream)]">
        <div className="grid gap-6 p-5 sm:p-7 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:items-center md:gap-10">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--cream)]/55">Next step</p>
            <h2 className="display mt-2 text-[22px] font-bold leading-tight sm:text-[26px]">{next.title}</h2>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[var(--cream)]/70">{next.text}</p>
            <Button href={next.href} icon={next.icon} variant="light" className="mt-5">
              {next.cta}
            </Button>
          </div>
          <ol className="flex flex-col gap-1 rounded-2xl bg-white/[0.06] p-2">
            {steps.map((st, i) => (
              <li
                key={st.label}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${i === current ? "bg-white/[0.08]" : ""}`}
                aria-current={i === current ? "step" : undefined}
              >
                {st.done ? (
                  <CheckCircle size={22} weight="fill" className="shrink-0 text-[var(--blue)]" />
                ) : (
                  <span
                    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border text-[12px] font-bold ${
                      i === current ? "border-[var(--cream)] text-[var(--cream)]" : "border-[var(--cream)]/30 text-[var(--cream)]/60"
                    }`}
                  >
                    {i + 1}
                  </span>
                )}
                <span className={`flex-1 text-[14px] font-semibold ${st.done || i === current ? "" : "text-[var(--cream)]/60"}`}>
                  {st.label}
                  <span className="sr-only">{st.done ? " (done)" : i === current ? " (next step)" : ""}</span>
                </span>
                <span className="text-[13px] tabular-nums text-[var(--cream)]/55">{st.detail}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {hasData && (
      <>
      {/* ---------- Figures ---------- */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {shared ? (
          <StatTile label="People coming" value={s.seatsConfirmed} info="Everyone who's coming, counting each person, as guests wrote it in their reply." />
        ) : (
          <StatTile
            label="Seats confirmed"
            value={s.seatsConfirmed}
            suffix={`of ${s.seatsInvited}`}
            info="Everyone who's coming, counting each person. Each guest can confirm up to the seats you reserved for them."
          >
            <ProgressBar value={s.seatsConfirmed} max={s.seatsInvited} label="Seats confirmed" />
          </StatTile>
        )}
        <StatTile label="Coming" value={s.accepted.length} hint={shared ? (s.accepted.length === 1 ? "reply" : "replies") : s.accepted.length === 1 ? "guest" : "guests"} />
        <StatTile label="Not coming" value={s.declined.length} hint={shared ? (s.declined.length === 1 ? "reply" : "replies") : s.declined.length === 1 ? "guest" : "guests"} />
        {shared ? (
          <StatTile label="Replies" value={replied} hint={replied === 1 ? "reply" : "replies"} />
        ) : (
        <StatTile
          label="Waiting for a reply"
          value={s.waiting.length}
          hint={
            s.notSent.length > 0
              ? `+ ${s.notSent.length} not sent yet`
              : s.waiting.length === 1
                ? "guest"
                : "guests"
          }
        />
        )}
      </div>

      {/* ---------- Activity + notes ---------- */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Recent activity" action={s.total > 0 ? <Button href={`${base}/guests`} variant="ghost" size="sm">See guests</Button> : undefined}>
          {activity.length === 0 ? (
            <EmptyState icon={<Eye size={22} />} title="No activity yet">
              Replies, opened invitations and delivery problems will show up here.
            </EmptyState>
          ) : (
            <ol className="flex flex-col">
              {activity.map((item, i) => (
                <li key={item.id} className="relative pb-2 last:pb-0">
                  {i < activity.length - 1 && <span className="absolute bottom-0 left-[21.5px] top-10 w-px bg-[var(--line)]" aria-hidden="true" />}
                  <ActivityRow item={item} />
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title="Latest messages" action={notes.length > 0 ? <Button href={`${base}/messages`} variant="ghost" size="sm">See all</Button> : undefined}>
          {notes.length === 0 ? (
            <EmptyState icon={<ChatCircleText size={22} />} title="No messages yet">
              Messages guests add to their reply show up here.
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-3">
              {notes.map((r) => (
                <li key={r.id} className="rounded-2xl bg-[var(--cream)] p-4">
                  {r.recorded_by_host ? (
                    <p dir="auto" className="line-clamp-3 whitespace-pre-line break-words text-[14px] leading-relaxed text-[var(--ink)]/80">
                      <span className="font-semibold text-[var(--ink)]/65">Written by you: </span>
                      {r.message}
                    </p>
                  ) : (
                    <p dir="auto" className="line-clamp-3 whitespace-pre-line break-words text-[14px] leading-relaxed text-[var(--ink)]/85">&ldquo;{r.message}&rdquo;</p>
                  )}
                  <div className="mt-3 flex items-center gap-2.5">
                    <Avatar name={r.guest_name} size="sm" muted={!r.attending} />
                    <span dir="auto" className="min-w-0 flex-1 truncate text-[13px] font-semibold">{r.guest_name}</span>
                    <ReplyBadge reply={r} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      </>
      )}
    </>
  );
}

// One line of Recent activity. With an href the whole row is a link (to the
// guest's panel), so a "couldn't be delivered" row leads straight to the fix.
function ActivityRow({ item }: { item: ActivityItem }) {
  const inner = (
    <>
      <span className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${item.tone}`}>{item.icon}</span>
      <span className="block min-w-0 flex-1 pt-0.5">
        <span className="flex items-baseline justify-between gap-3">
          <span dir="auto" className="truncate text-[14px] font-semibold">
            {item.title}
          </span>
          <span className="shrink-0 text-[12px] text-[var(--ink)]/65">{relativeTimeLabel(item.at)}</span>
        </span>
        <span className="block text-[13px] text-[var(--ink)]/65">{item.detail}</span>
      </span>
    </>
  );
  const cls = "-mx-2 flex gap-3.5 rounded-xl px-2 py-1.5";
  return item.href ? (
    <Link
      href={item.href}
      className={`${cls} transition hover:bg-black/[0.035] focus-visible:outline-2 focus-visible:outline-[var(--blue-dark)]`}
    >
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
