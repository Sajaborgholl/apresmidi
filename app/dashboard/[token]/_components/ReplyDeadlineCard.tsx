"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck } from "@phosphor-icons/react";
import { formatReplyBy } from "@/lib/calendar";
import { setReplyDeadline } from "../actions";
import { Button, Card } from "./ui";

// The Invitation tab's "Reply deadline": an optional date after which the
// reply form closes and nothing more is sent. Guests see "Please reply by …"
// on their invitation until then.
export default function ReplyDeadlineCard({
  token,
  replyBy,
  maxDate,
  closedText,
  eventPassed,
}: {
  token: string;
  // Saved deadline, "YYYY-MM-DD", or null.
  replyBy: string | null;
  // The event's day ("YYYY-MM-DD"): the latest a deadline can be.
  maxDate: string | null;
  // "Replies closed on …" when the saved deadline is over, else null.
  closedText: string | null;
  // The event's day is over: replies are closed whatever the deadline.
  eventPassed?: boolean;
}) {
  const [value, setValue] = useState(replyBy ?? "");
  const [error, setError] = useState("");
  // What the last save did, in words ("" until then).
  const [saved, setSaved] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // Today in the host's own calendar, for the picker's lower limit.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  function save(date: string | null) {
    setError("");
    setSaved("");
    startTransition(async () => {
      try {
        const r = await setReplyDeadline(token, date);
        if ("error" in r) return setError(r.error);
      } catch {
        // Offline, or the request didn't get through: nothing was saved.
        return setError("Couldn't save. Check your connection and try again.");
      }
      if (!date) setValue("");
      setSaved(date ? "Saved." : "Deadline removed. Guests can reply until your event day.");
      router.refresh();
    });
  }

  if (eventPassed) {
    return (
      <Card title="Reply deadline">
        <p className="text-[14px] text-[var(--ink)]/75">
          Your event has passed, so replies are closed. If the date is wrong, change it with Edit invitation.
        </p>
      </Card>
    );
  }

  return (
    <Card
      title="Reply deadline"
      description="Optional. Guests see “Please reply by …”, and replies close after that day."
    >
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="reply-by" className="w-full text-[13px] font-semibold text-[var(--ink)]/65">
          Reply by
        </label>
        <span className="relative">
          <CalendarCheck size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            id="reply-by"
            type="date"
            value={value}
            min={today}
            // "today" is the viewer's own date, which can differ from the server's.
            suppressHydrationWarning
            max={maxDate ?? undefined}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved("");
            }}
            className="rounded-full border border-black/[0.12] bg-white py-2 pl-9 pr-3.5 text-[14px] outline-none transition focus:border-[var(--blue-dark)]"
          />
        </span>
        <Button size="sm" variant="primary" disabled={pending || !value || value === replyBy} onClick={() => save(value)}>
          {pending ? "Saving…" : "Save"}
        </Button>
        {replyBy && (
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => save(null)}>
            Remove
          </Button>
        )}
      </div>
      {/* The saved deadline in words, as guests read it: the date field alone
          shows it in the browser's own format (03/05/2027 reads as 3 May to
          some and 5 March to others). */}
      {!closedText && (
        <p className="mt-3 text-[13px] text-[var(--ink)]/75">
          {replyBy ? (
            <>
              Guests see: <span className="font-semibold text-[var(--ink)]">Please reply by {formatReplyBy(replyBy)}.</span>
            </>
          ) : (
            "No deadline: guests can reply until your event day."
          )}
        </p>
      )}
      {closedText && <p className="mt-3 rounded-2xl bg-[var(--waiting-soft)] px-3.5 py-2.5 text-[13px] text-[var(--ink)]">{closedText}</p>}
      {error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}
      <p role="status" className="text-[13px] font-medium text-[var(--coming)]">
        {error ? "" : saved}
      </p>
    </Card>
  );
}
