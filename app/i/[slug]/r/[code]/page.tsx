import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOpenLink } from "@/lib/guests";
import { repliesClosed } from "@/lib/calendar";
import { InvitePageBody, loadPublicInvite } from "../../_lib/invitePage";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string; code: string }>;

// The invite's shared reply link: one link the host can send to everyone
// (from their own WhatsApp, to contacts or groups). The invitation shows no
// name; the reply form asks for the guest's name, and the first reply adds
// them to the host's guest list (submitOpenRsvp). The host turns it on and
// off in the dashboard's Guests tab; turned off, or an old code, it's a 404.

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const { invite } = await loadPublicInvite(slug);
  return {
    title: `${invite.host_names} invite you`,
    description: "Open the invitation and RSVP.",
    robots: { index: false, follow: false },
    openGraph: { title: `${invite.host_names} invite you`, description: "Open the invitation and RSVP." },
  };
}

export default async function SharedReplyPage({ params }: { params: Params }) {
  const { slug, code } = await params;
  const { invite, template } = await loadPublicInvite(slug);
  if (invite.is_demo) notFound();
  const link = await getOpenLink(invite.id, code);
  if (!link) notFound();

  const closed = repliesClosed(invite.event_date, invite.reply_by);

  // A stand-in guest with no name: templates skip their greetings, and
  // useGuestRsvp asks for the name (guest.open).
  return (
    <InvitePageBody
      invite={invite}
      template={template}
      embedded={false}
      guest={{ token: "open", name: "", seats: link.seats, reply: null, closed, replyBy: invite.reply_by ?? null, open: { code } }}
    />
  );
}
