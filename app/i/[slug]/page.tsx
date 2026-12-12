import { SAMPLE_GUEST } from "@/lib/guestRules";
import { InvitePageBody, loadPublicInvite } from "./_lib/invitePage";

export const dynamic = "force-dynamic";

// The general (view-only) invitation link. It shows the invitation, but RSVPs
// come through each guest's personal link (/i/<slug>/g/<token>) or the
// invite's shared reply link (/i/<slug>/r/<code>), both from the host's
// dashboard — so here the templates show "RSVP through the invitation link
// you received" instead of a form. Demo invitations
// (homepage, template pages) show a sample guest so visitors see the
// personal RSVP; their replies aren't saved.
export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const { slug } = await params;
  // ?embed=1: this page is a preview inside another page (HeroPreview, the
  // dashboard's phone) — see TemplateEntry.component in the registry.
  const embedded = (await searchParams).embed === "1";
  const { invite, template } = await loadPublicInvite(slug);

  return (
    <InvitePageBody
      invite={invite}
      template={template}
      embedded={embedded}
      guest={invite.is_demo ? SAMPLE_GUEST : null}
    />
  );
}
