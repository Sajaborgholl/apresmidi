import QRCode from "qrcode";
import { BASE_URL, getDashboardGuests, getDashboardInvite, getEarlierRsvps, getInviteMode, getSendingState } from "../../_lib/data";
import { summarizeGuests } from "../../_lib/format";
import GuestList, { type OpenSheet } from "../../_components/GuestList";
import GuestsTable from "../../_components/GuestsTable";
import InviteModeChooser, { InviteModeBar } from "../../_components/InviteModeChooser";
import SharedReplies from "../../_components/SharedReplies";
import { PageHeader } from "../../_components/ui";
import { eventDayPassed, formatReplyBy, replyDeadlinePassed } from "@/lib/calendar";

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
  searchParams: Promise<{ add?: string; send?: string }>;
}) {
  const { token } = await params;
  const { add, send } = await searchParams;
  const invite = await getDashboardInvite(token);
  const [guests, earlier, sending] = await Promise.all([
    getDashboardGuests(invite.id),
    getEarlierRsvps(invite.id),
    getSendingState(invite.id),
  ]);
  const { mode, code } = await getInviteMode(invite.id, guests.length);

  // Not chosen yet: only the choice.
  if (!mode) {
    return (
      <>
        <PageHeader title="Guests" subtitle="Choose how your guests get their invitation." />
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
        invite.reply_by
          ? replyDeadlinePassed(invite.reply_by)
            ? { text: `Replies closed on ${formatReplyBy(invite.reply_by)}`, cta: "Change date", href: deadlineHref, closed: true }
            : { text: `Replies close ${formatReplyBy(invite.reply_by)}`, cta: "Change date", href: deadlineHref }
          : { text: "No reply deadline", cta: "Set a date", href: deadlineHref }
      }
    />
  );

  const earlierReplies = earlier.length > 0 && (
    <details className="group mt-6 rounded-[20px] border border-[var(--line)] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="display block text-[16px] font-bold">Earlier replies ({earlier.length})</span>
          <span className="mt-0.5 block text-[13px] text-[var(--ink)]/65">From guests you&apos;ve removed, or sent through your general link before guest lists.</span>
        </span>
        <span className="text-[13px] font-semibold text-[var(--blue-dark)] group-open:hidden">Show</span>
        <span className="hidden text-[13px] font-semibold text-[var(--blue-dark)] group-open:inline">Hide</span>
      </summary>
      <div className="border-t border-[var(--line)] px-5 py-5 sm:px-6">
        <GuestsTable rsvps={earlier} fileName={`${invite.slug}-earlier-replies.csv`} />
      </div>
    </details>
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
          hostNames={invite.host_names}
          fileName={`${invite.slug}-replies.csv`}
          modeBar={modeBar}
        />
        {earlierReplies}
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
        modeBar={modeBar}
        shareMessage={invite.share_message}
        replyBy={invite.reply_by}
        closedReason={
          eventDayPassed(invite.event_date)
            ? "Your event date has passed."
            : invite.reply_by && replyDeadlinePassed(invite.reply_by)
              ? `Replies closed on ${formatReplyBy(invite.reply_by)}.`
              : null
        }
        reopenHref={!eventDayPassed(invite.event_date) && invite.reply_by && replyDeadlinePassed(invite.reply_by) ? deadlineHref : null}
        subtitle={
          total === 0 ? (
            "Add the people you're inviting. Each one gets their own invitation with their name."
          ) : (
            <>
              <span>
                {total} guest{total === 1 ? "" : "s"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-semibold text-[var(--ink)]">{seatsConfirmed}</strong> of {seatsInvited} seats confirmed
              </span>
            </>
          )
        }
      />
      {earlierReplies}
    </>
  );
}
