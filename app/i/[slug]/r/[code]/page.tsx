import type { Metadata } from "next";
import { isOpenLink } from "@/lib/guests";
import { repliesClosed } from "@/lib/calendar";
import { MAX_SEATS_PER_GUEST } from "@/lib/guestRules";
import { InvitePageBody, loadPublicInvite } from "../../_lib/invitePage";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string; code: string }>;

// The invite's shared reply link, for hosts who invite "without names" (the
// dashboard's Guests tab): one link they send to everyone from their own
// WhatsApp. The invitation shows no name; the reply form asks for the guest's
// name and how many are coming, and the first reply adds them to the host's
// guest list (submitOpenRsvp).
//
// If the host switched to personal invitations (or the code is old), the
// link still opens the invitation, view-only, rather than an error page.

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const { invite, template } = await loadPublicInvite(slug);
  const title = template.pageTitle ?? `${invite.host_names} invite you`;
  return {
    title,
    description: "Open the invitation and RSVP.",
    robots: { index: false, follow: false },
    openGraph: { title, description: "Open the invitation and RSVP." },
  };
}

export default async function SharedReplyPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ host?: string; embed?: string }>;
}) {
  const { slug, code } = await params;
  // The host previewing from their dashboard: the form works as a demo.
  const query = await searchParams;
  const hostPreview = query.host === "1";
  // ?embed=1: inside the dashboard's phone preview (no preview banner there).
  const embedded = query.embed === "1";
  const { invite, template } = await loadPublicInvite(slug);
  const open = !invite.is_demo && (await isOpenLink(invite.id, code));
  if (!open) return <InvitePageBody invite={invite} template={template} embedded={embedded} guest={null} />;

  const closed = repliesClosed(invite.event_date, invite.reply_by);

  // A stand-in guest with no name: templates skip their greetings, and
  // useGuestRsvp asks for the name and how many are coming (guest.open).
  return (
    <>
      <InvitePageBody
        invite={invite}
        template={template}
        embedded={embedded}
        guest={{
          token: "open",
          name: "",
          seats: MAX_SEATS_PER_GUEST,
          reply: null,
          closed,
          replyBy: invite.reply_by ?? null,
          open: { code },
          demo: hostPreview || undefined,
        }}
      />
      {hostPreview && !embedded && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: "50%",
            bottom: "calc(16px + env(safe-area-inset-bottom))",
            transform: "translateX(-50%)",
            zIndex: 2147483000,
            maxWidth: "calc(100vw - 32px)",
            padding: "10px 16px",
            borderRadius: 999,
            background: "#2C251D",
            color: "#FBF8F1",
            font: "600 13px/1.35 Inter, system-ui, sans-serif",
            textAlign: "center",
            boxShadow: "0 12px 40px rgba(28,24,19,0.3)",
          }}
        >
          Preview of what your guests see. Replies here aren&apos;t saved.
        </div>
      )}
    </>
  );
}
