"use client";

import { useState } from "react";
import type { DashboardRsvp } from "../_lib/format";
import { relativeTime, relativeTimeLabel } from "../_lib/format";
import { Avatar, ReplyBadge } from "./ui";
import { Segmented } from "./ui-client";

type Filter = "all" | "coming" | "declined";

// The messages guests add to their reply, as a guestbook, newest first (by
// their latest change), filterable by their reply.
export default function MessagesBoard({ messages }: { messages: DashboardRsvp[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = messages.filter((r) => filter === "all" || (filter === "coming") === r.attending);
  const coming = messages.filter((r) => r.attending).length;

  return (
    <>
      <div className="mb-5 flex">
        <Segmented<Filter>
          label="Filter messages"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: messages.length },
            { value: "coming", label: "Coming", count: coming },
            { value: "declined", label: "Not coming", count: messages.length - coming },
          ]}
        />
      </div>
      {shown.length === 0 && (
        <p className="rounded-[20px] border border-[var(--line)] bg-white px-6 py-10 text-center text-[14px] text-[var(--ink)]/70">
          {filter === "coming" ? "No messages from guests who are coming." : "No messages from guests who aren't coming."}
        </p>
      )}
      {/* A grid read row by row, so newest first runs left to right. */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((r) => (
          <figure key={r.id} className="rounded-[20px] border border-[var(--line)] bg-white p-5 sm:p-6">
            {r.recorded_by_host ? (
              // The host's own note, from recording the reply: not a quote.
              <>
                <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-[var(--ink)]/65">Written by you</p>
                <p dir="auto" className="whitespace-pre-line break-words text-[15px] leading-relaxed text-[var(--ink)]/80">
                  {r.message}
                </p>
              </>
            ) : (
              <blockquote dir="auto" className="whitespace-pre-line break-words text-[16px] leading-relaxed text-[var(--ink)]/85">
                &ldquo;{r.message}&rdquo;
              </blockquote>
            )}
            <figcaption className="mt-5 flex items-center gap-3 border-t border-[var(--line)] pt-4">
              <Avatar name={r.guest_name} muted={!r.attending} />
              <div className="min-w-0 flex-1">
                <p dir="auto" className="truncate text-[14px] font-semibold">{r.guest_name}</p>
                <p className="text-[12px] text-[var(--ink)]/65">
                  {r.updated_at ? `Changed ${relativeTime(r.updated_at)}` : relativeTimeLabel(r.created_at)}
                </p>
              </div>
              <ReplyBadge reply={r} />
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
