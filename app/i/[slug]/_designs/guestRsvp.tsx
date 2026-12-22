"use client";

import { useEffect, useState, type FormEvent } from "react";
import { resumeOpenRsvp, submitGuestRsvp, submitOpenRsvp } from "../actions";
import { useHydrated } from "@/lib/useHydrated";
import { formatReplyBy } from "@/lib/calendar";
import { cleanGuestName, MAX_RSVP_MESSAGE_LENGTH, type GuestReply, type InviteGuest } from "@/lib/guestRules";
import { MAX_LENGTH } from "@/lib/validation";

// The RSVP logic every template shares. Replies come from a guest's personal
// link, or from the invite's shared reply link (guest.open, below). Each template keeps its own markup and styling and
// reads everything it needs from this hook:
//
//   const rsvp = useGuestRsvp(guest);
//   - no guest (the view-only link), or replies closed with nothing saved
//     (rsvp.closedNoReply): render <RsvpByInvitationNote closed=… />
//   - rsvp.showForm: the form — <RsvpNameField rsvp={rsvp} /> first, accept/decline (rsvp.attending), a guest
//     count from 1 to rsvp.maxGuests, optionally a note (rsvp.message)
//   - otherwise the saved reply (rsvp.saved) with a "Change my reply"
//     button calling rsvp.edit(), shown only while rsvp.canChange
//
// A guest has one reply; submitting again updates it. The sample guest on
// demo invitations "saves" locally only.
//
// On the shared reply link (guest.open) there's no guest yet: rsvp.needsName
// is true and every template shows <RsvpNameField rsvp={rsvp} /> in its form.
// The first reply creates the guest (submitOpenRsvp); this browser keeps
// their token, so later changes, and coming back to the link, are theirs.
const openKey = (code: string) => `apresmidi-open-reply-${code}`;

export function useGuestRsvp(guest: InviteGuest | null | undefined) {
  const initial = guest?.reply ?? null;
  // After the event's day, nothing can be sent or changed.
  const closed = Boolean(guest?.closed);
  const [saved, setSaved] = useState<GuestReply | null>(initial);
  const [editing, setEditing] = useState(!initial && !closed);
  const maxGuests = guest?.seats ?? 1;
  // Nothing is pre-chosen: a guest must pick "coming" or "not coming", so
  // nobody sends a "yes" by accident.
  const [attending, setAttending] = useState<boolean | null>(initial ? initial.attending : null);
  // Starts at the seats the host reserved (a couple or family usually comes
  // together), never above them even if the host lowered them since. On the
  // shared link the guest says how many they are, so it starts at 1.
  const [guestCount, setGuestCountRaw] = useState(
    Math.min(maxGuests, initial && initial.attending ? initial.guest_count : guest?.open ? 1 : maxGuests)
  );
  const [message, setMessage] = useState(initial?.message ?? "");
  const [loading, setLoading] = useState(false);
  // Until the page's JavaScript runs, a Send tap would do a plain browser
  // submit: the page reloads and the reply is lost. Templates disable Send
  // until then (rsvp.ready).
  const ready = useHydrated();
  const [error, setError] = useState("");

  // The shared reply link: the name they write, and (once they've replied)
  // the guest their reply created.
  const openCode = guest?.open?.code ?? null;
  const [name, setNameRaw] = useState("");
  const [joinedToken, setJoinedToken] = useState<string | null>(null);
  const needsName = Boolean(openCode) && !joinedToken;

  // Back on the shared link from the same browser: show their earlier reply.
  const demo = Boolean(guest?.demo);
  useEffect(() => {
    if (!openCode || demo) return;
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(openKey(openCode));
    } catch {
      return;
    }
    if (!stored) return;
    let cancelled = false;
    resumeOpenRsvp({ code: openCode, token: stored }).then((found) => {
      if (cancelled) return;
      if (!found) {
        try {
          window.localStorage.removeItem(openKey(openCode));
        } catch {}
        return;
      }
      setJoinedToken(found.token);
      setNameRaw(found.name);
      if (found.reply) {
        setSaved(found.reply);
        setAttending(found.reply.attending);
        setGuestCountRaw(Math.min(found.seats, found.reply.attending ? Math.max(1, found.reply.guest_count) : 1));
        setMessage(found.reply.message ?? "");
        setEditing(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [openCode, demo]);

  // Never above the guest's seats. The minimum of 1 is applied on submit, so a
  // number box can be cleared to type a new value without snapping back to 1.
  const setGuestCount = (n: number) => setGuestCountRaw(Math.min(maxGuests, Math.max(0, Math.floor(n) || 0)));

  // `answer`: for designs whose buttons answer and send in one tap (Christmas
  // Dinner); the others pick first, then send. Resolves to whether it was saved.
  async function submit(e?: FormEvent, answer: boolean | null = attending): Promise<boolean> {
    e?.preventDefault();
    if (!guest || loading || closed) return false;
    if (needsName && !cleanGuestName(name)) {
      setError("Please write your name.");
      return false;
    }
    if (answer === null) {
      setError("Please choose whether you're coming.");
      return false;
    }
    setAttending(answer);
    const reply: GuestReply = {
      attending: answer,
      guest_count: answer ? Math.min(maxGuests, Math.max(1, guestCount)) : 0,
      message: message.trim() || null,
    };
    if (guest.demo) {
      setSaved(reply);
      setEditing(false);
      if (openCode) setJoinedToken("demo");
      return true;
    }
    setLoading(true);
    setError("");
    let result: Awaited<ReturnType<typeof submitOpenRsvp>>;
    try {
      result =
        needsName && openCode
          ? await submitOpenRsvp({ code: openCode, name, ...reply })
          : await submitGuestRsvp({ token: joinedToken ?? guest.token, ...reply });
    } catch {
      // No connection, or the server didn't answer: never leave the button
      // stuck on "Sending…".
      result = { error: "Something went wrong — please check your connection and try again." };
    } finally {
      setLoading(false);
    }
    if (result.error) {
      setError(result.error);
      return false;
    }
    const newToken = "token" in result && typeof result.token === "string" ? result.token : null;
    if (openCode && newToken) {
      setJoinedToken(newToken);
      try {
        window.localStorage.setItem(openKey(openCode), newToken);
      } catch {}
    }
    setSaved(result.reply ?? reply);
    setEditing(false);
    return true;
  }

  function edit() {
    if (closed) return;
    if (saved) {
      setAttending(saved.attending);
      setGuestCountRaw(Math.min(maxGuests, saved.attending ? Math.max(1, saved.guest_count) : openCode ? 1 : maxGuests));
      setMessage(saved.message ?? "");
    }
    setError("");
    setEditing(true);
  }

  return {
    guest: guest ?? null,
    // ", Rami Haddad" for friendly lines (`Yay${rsvp.toName}!`), or "" for
    // the customize preview's unnamed guest ("Yay!"). The full name: a first
    // word would turn "The Haddad Family" into "Yay, The!".
    toName: guest?.name.trim()
      ? `, ${guest.name.trim()}`
      : joinedToken && cleanGuestName(name)
        ? `, ${cleanGuestName(name)}`
        : "",
    // The shared reply link, before their first reply: ask for their name.
    needsName,
    name,
    setName: (value: string) => {
      setNameRaw(value);
      setError("");
    },
    showForm: Boolean(guest) && editing && !closed,
    // Replies have closed and this guest never replied: show the closed note.
    closedNoReply: closed && saved === null,
    // Whether to offer "Change my reply".
    canChange: !closed,
    // True while changing an existing reply (to offer "Cancel").
    changing: editing && saved !== null,
    cancelEdit: () => setEditing(false),
    saved,
    attending,
    // Picking an answer clears "Please choose whether you're coming."
    setAttending: (value: boolean) => {
      setAttending(value);
      setError("");
    },
    guestCount,
    setGuestCount,
    maxGuests,
    // Whether to show "(up to N)" by the guest count. Not on the shared
    // link: there's no limit the host chose, only a ceiling.
    showCountLimit: !openCode,
    message,
    setMessage,
    loading,
    ready,
    error,
    submit,
    edit,
  };
}

export function seatsLine(seats: number): string {
  return seats === 1 ? "A seat is reserved for you" : `${seats} seats are reserved for you`;
}

export function replySummary(reply: GuestReply): string {
  if (!reply.attending) return "You've replied that you can't make it.";
  return reply.guest_count === 1 ? "You're coming." : `You're coming, ${reply.guest_count} of you.`;
}

// The personal greeting near the top of a guest's invitation. Templates pass
// a class (and their own child classes via `parts`) to style it in their look.
// None for the customize preview's unnamed guest.
export function GuestWelcome({
  guest,
  className,
  parts = {},
}: {
  guest: InviteGuest | null | undefined;
  className: string;
  parts?: { dear?: string; seats?: string };
}) {
  if (!guest) return null;
  // The shared link has no name to greet, but its guests still need the deadline.
  if (!guest.name) {
    if (!guest.open || !guest.replyBy || guest.closed || guest.reply) return null;
    return (
      <div className={className}>
        <p className={parts.seats}>Please reply by {formatReplyBy(guest.replyBy)}</p>
      </div>
    );
  }
  return (
    <div className={className}>
      <p className={parts.dear}>Dear {guest.name},</p>
      <p className={parts.seats}>
        You&rsquo;re warmly invited &middot; {seatsLine(guest.seats).toLowerCase()}
      </p>
      {/* The host's deadline, while it's still open and they haven't replied. */}
      {guest.replyBy && !guest.closed && !guest.reply && (
        <p className={parts.seats}>Please reply by {formatReplyBy(guest.replyBy)}</p>
      )}
    </div>
  );
}

// "Your name", on the shared reply link only (renders nothing elsewhere).
// Every template puts it first in its form. By default it looks exactly like
// RsvpNoteField (the template's font and colours, just enough shape to read
// as a field). `plain`: no built-in look at all, for templates that style
// their own fields, with their own classes on the parts (`labelClassName`
// on the label text, `inputClassName` on the input).
export function RsvpNameField({
  rsvp,
  label = "Your name",
  className,
  labelClassName,
  inputClassName,
  plain = false,
  placeholder,
}: {
  rsvp: { needsName: boolean; name: string; setName: (n: string) => void };
  label?: string;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  plain?: boolean;
  // Shown inside the empty field (for tight layouts that hide the label
  // visually with `labelClassName`).
  placeholder?: string;
}) {
  if (!rsvp.needsName) return null;
  return (
    <label
      className={className}
      style={plain ? undefined : { display: "flex", flexDirection: "column", gap: 6, width: "100%", textAlign: "left" }}
    >
      <span className={labelClassName} style={plain ? undefined : { fontSize: "0.85em", opacity: 0.8 }}>
        {label}
      </span>
      <input
        type="text"
        name="name"
        autoComplete="name"
        autoCapitalize="words"
        enterKeyHint="next"
        maxLength={MAX_LENGTH.personName}
        placeholder={placeholder}
        value={rsvp.name}
        onChange={(e) => rsvp.setName(e.target.value)}
        className={inputClassName}
        style={plain ? undefined : FIELD_STYLE}
      />
    </label>
  );
}

const FIELD_STYLE = {
  width: "100%",
  boxSizing: "border-box",
  font: "inherit",
  fontSize: 16,
  color: "inherit",
  background: "rgba(255,255,255,0.6)",
  border: "1px solid currentColor",
  borderRadius: 12,
  padding: "10px 12px",
  opacity: 0.9,
} as const;

// The optional note for the hosts, shown in every template's form (it lands
// on the dashboard's Messages tab). Unstyled on purpose: it takes the
// template's own font and colours, with just enough shape to read as a field.
export function RsvpNoteField({
  rsvp,
  label = "A note for the hosts",
  className,
  rows = 3,
}: {
  rsvp: { message: string; setMessage: (m: string) => void };
  label?: string;
  className?: string;
  // Fewer on a fixed-size page (the Coastal flip-book).
  rows?: number;
}) {
  return (
    <label className={className} style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%", textAlign: "left" }}>
      <span style={{ fontSize: "0.85em", opacity: 0.8 }}>
        {label} <span style={{ opacity: 0.7 }}>(optional)</span>
      </span>
      <textarea
        rows={rows}
        maxLength={MAX_RSVP_MESSAGE_LENGTH}
        value={rsvp.message}
        onChange={(e) => rsvp.setMessage(e.target.value)}
        style={{
          width: "100%",
          boxSizing: "border-box",
          font: "inherit",
          fontSize: 16,
          color: "inherit",
          background: "rgba(255,255,255,0.6)",
          border: "1px solid currentColor",
          borderRadius: 12,
          padding: "10px 12px",
          resize: "vertical",
          opacity: 0.9,
        }}
      />
    </label>
  );
}

// Shown in place of the RSVP form on the general invitation link, and on a
// personal link once replies have closed (`closed`).
export function RsvpByInvitationNote({ className, closed }: { className: string; closed?: boolean }) {
  return (
    <p className={className}>
      {closed ? "Replies have closed." : "To reply, use the personal invitation link the hosts sent you."}
    </p>
  );
}
