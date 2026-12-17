import type { Metadata } from "next";
import QRCode from "qrcode";
import { BASE_URL, getDashboardGuests, getDashboardInvite, getInviteMode, getSendingState } from "../../_lib/data";
import { summarizeGuests } from "../../_lib/format";
import GuestList, { type OpenSheet } from "../../_components/GuestList";
import InviteModeChooser, { InviteModeBar } from "../../_components/InviteModeChooser";
import SharedReplies from "../../_components/SharedReplies";
import { PageHeader } from "../../_components/ui";
import { eventDayPassed, formatReplyBy, replyDeadlinePassed } from "@/lib/calendar";

export const metadata: Metadata = { title: "Guests" };

// The host's guest list. The host invites one of two ways, chosen here first:
//   personal — each guest gets their own link showing their name and seats
//              (added and sent from this page);
//   shared   — one link for everyone, shared by the host; guests write their
//              name and how many are coming, and each reply joins the list.
export default async function DashboardGuestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ add?: string; send?: string; guest?: string }>;
}) {
  const { token } = await params;
  const { add, send, guest } = await searchParams;
  const invite = await getDashboardInvite(token);
  const [guests, sending] = await Promise.all([getDashboardGuests(invite.id), getSendingState(invite.id)]);
  const { mode, code } = await getInviteMode(invite.id, guests.length);

  // Not chosen yet: only the choice.
  if (!mode) {
    return (
      <>
        <PageHeader title="Guests" />
        <InviteModeChooser token={token} />
      </>
    );
  }

  const deadlineHref = `/dashboard/${token}/invitation#reply-deadline`;
  const modeBar = (
    <InviteModeBar
      token={token}
      mode={mode}
      personalGuests={guests.filter((g) => g.source !== "link").length}
      linkReplies={guests.filter((g) => g.source === "link").length}
      deadline={
        // Once replies have closed the page says so in one amber message
        // (with its own "Change date"); after the event there's no deadline
        // left to set.
        eventDayPassed(invite.event_date)
          ? null
          : invite.reply_by && replyDeadlinePassed(invite.reply_by)
            ? mode === "shared"
              ? { text: `Replies closed on ${formatReplyBy(invite.reply_by)}`, cta: "Change date", href: deadlineHref, closed: true }
              : null
            : invite.reply_by
            ? { text: `Replies close ${formatReplyBy(invite.reply_by)}`, cta: "Change date", href: deadlineHref }
            : { text: "No reply deadline", cta: "Set a date", href: deadlineHref }
      }
    />
  );

  if (mode === "shared") {
    const url = code ? `${BASE_URL}/i/${invite.slug}/r/${code}` : null;
    // For printed cards, as on the Invitation tab (literal hex: --ink).
    const qrOptions = { margin: 1, color: { dark: "#2C251D", light: "#FFFFFF" } };
    const qr = url
      ? {
          svg: await QRCode.toString(url, { ...qrOptions, type: "svg" }),
          png: await QRCode.toDataURL(url, { ...qrOptions, width: 1024 }),
          fileName: `${invite.slug}-qr.png`,
        }
      : null;
    return (
      <>
        <SharedReplies
          token={token}
          guests={guests}
          url={url}
          qr={qr}
          personalLinkBase={`${BASE_URL}/i/${invite.slug}/g/`}
          event={{ hostNames: invite.host_names, category: invite.template?.category ?? null, eventDate: invite.event_date }}
          fileName={`${invite.slug}-replies.csv`}
          modeBar={modeBar}
        />
      </>
    );
  }

  const { seatsInvited, seatsConfirmed, total } = summarizeGuests(guests);
  // The Overview's "next step" links straight into a panel.
  const initialSheet: OpenSheet = add ? "add" : send === "reminder" ? "reminder" : send ? "invite" : null;

  return (
    <>
      <GuestList
        token={token}
        guests={guests}
        linkBase={`${BASE_URL}/i/${invite.slug}/g/`}
        fileName={`${invite.slug}-guests.csv`}
        sending={sending}
        event={{ hostNames: invite.host_names, category: invite.template?.category ?? null, eventDate: invite.event_date }}
        initialSheet={initialSheet}
        initialGuest={guest ?? null}
        modeBar={modeBar}
        shareMessage={invite.share_message}
        replyBy={invite.reply_by}
        closedReason={
          eventDayPassed(invite.event_date)
            ? "Your event date has passed, so nothing more can be sent. If the date is wrong, change it on the Invitation tab."
            : invite.reply_by && replyDeadlinePassed(invite.reply_by)
              ? `Replies closed on ${formatReplyBy(invite.reply_by)}. To send more, move the reply deadline on the Invitation tab.`
              : null
        }
        reopenHref={!eventDayPassed(invite.event_date) && invite.reply_by && replyDeadlinePassed(invite.reply_by) ? deadlineHref : null}
        subtitle={
          total === 0 ? undefined : (
            <>
              <span>
                {total} guest{total === 1 ? "" : "s"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold text-[var(--ink)]">{seatsConfirmed}</strong> of {seatsInvited} seat{seatsInvited === 1 ? "" : "s"} confirmed
              </span>
            </>
          )
        }
      />
    </>
  );
}
