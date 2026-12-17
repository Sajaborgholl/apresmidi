import type { Metadata } from "next";
import { ChatCircleText } from "@phosphor-icons/react/dist/ssr";
import { getDashboardInvite, getDashboardRsvps } from "../../_lib/data";
import { Card, EmptyState, PageHeader } from "../../_components/ui";
import MessagesBoard from "../../_components/MessagesBoard";

export const metadata: Metadata = { title: "Messages" };

export default async function DashboardMessagesPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await getDashboardInvite(token);
  // Newest first, by when each was last changed.
  const latest = (r: { created_at: string; updated_at?: string | null }) => new Date(r.updated_at ?? r.created_at).getTime();
  const messages = (await getDashboardRsvps(invite.id)).filter((r) => r.message).sort((a, b) => latest(b) - latest(a));
  // Messages the host wrote down while recording a reply aren't from guests.
  const fromGuests = messages.filter((r) => !r.recorded_by_host).length;
  const yours = messages.length - fromGuests;

  return (
    <>
      <PageHeader
        title="Messages"
        subtitle={
          messages.length > 0
            ? [
                fromGuests > 0 ? `${fromGuests} message${fromGuests === 1 ? "" : "s"} from your guests` : "",
                yours > 0 ? `${yours} written by you` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : "Messages your guests add to their reply"
        }
      />

      {messages.length === 0 ? (
        <Card>
          <EmptyState icon={<ChatCircleText size={22} />} title="No messages yet">
            When guests reply to your invitation, they can add a message. Each one shows up here.
          </EmptyState>
        </Card>
      ) : (
        <MessagesBoard messages={messages} />
      )}
    </>
  );
}
