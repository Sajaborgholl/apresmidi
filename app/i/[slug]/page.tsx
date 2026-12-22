import type { Metadata } from "next";
import { repliesClosed } from "@/lib/calendar";
import { SAMPLE_GUEST } from "@/lib/guestRules";
import { InvitePageBody, loadPublicInvite } from "./_lib/invitePage";

export const dynamic = "force-dynamic";

// Only for designs with their own title; the rest keep the site's.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { template } = await loadPublicInvite(slug);
  const title = template.pageTitle;
  if (!title) return {};
  return { title, robots: { index: false, follow: false }, openGraph: { title, description: "Open the invitation." }, description: "Open the invitation." };
}

// The general (view-only) invitation link. It shows the invitation, but RSVPs
// come through each guest's personal link (/i/<slug>/g/<token>) or the
// invite's shared reply link (/i/<slug>/r/<code>), both from the host's
// dashboard — so here the templates show "RSVP through the invitation link
// you received" instead of a form. Demo invitations
// (homepage, template pages) show a sample guest so visitors see the
// personal RSVP; their replies aren't saved.
//
// ?sample=1 (the host's dashboard previews): the same sample guest, with a
// stand-in name, so the host sees what a guest's personal invitation looks
// like. Nothing a sample guest does is saved, so anyone may use it.
export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embed?: string; sample?: string }>;
}) {
  const { slug } = await params;
  // ?embed=1: this page is a preview inside another page (HeroPreview, the
  // dashboard's phone) — see TemplateEntry.component in the registry.
  const query = await searchParams;
  const embedded = query.embed === "1";
  const { invite, template } = await loadPublicInvite(slug);
  const guest = invite.is_demo
    ? SAMPLE_GUEST
    : query.sample === "1"
      ? {
          ...SAMPLE_GUEST,
          name: "Guest Name",
          seats: 2,
          replyBy: invite.reply_by ?? null,
          // The host's preview matches what guests get: a closed form once
          // replies have closed.
          closed: repliesClosed(invite.event_date, invite.reply_by),
        }
      : null;

  return (
    <InvitePageBody
      invite={invite}
      template={template}
      embedded={embedded}
      guest={guest}
    />
  );
}
