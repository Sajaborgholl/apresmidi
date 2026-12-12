"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LinkSimple, WhatsappLogo } from "@phosphor-icons/react";
import CopyLinkButton from "@/app/_components/CopyLinkButton";
import { MAX_SEATS_PER_GUEST } from "@/lib/guestRules";
import { setOpenRsvp } from "../actions";
import { Button, Card } from "./ui";

// The Guests tab's second way to invite: one link for everyone, shared by the
// host from their own WhatsApp (contacts or groups). The invitation shows no
// name; guests write theirs in the reply form and are added to the list
// below with a "Shared link" tag. Personal invitations stay the way to greet
// each guest by name and reserve their seats.
export default function OpenLinkCard({
  token,
  linkBase,
  hostNames,
  code,
  seats,
}: {
  token: string;
  // `${site}/i/${slug}/r/`: the link is this plus the code.
  linkBase: string;
  hostNames: string;
  // Null while the link is off.
  code: string | null;
  seats: number;
}) {
  const [peoplePerReply, setPeoplePerReply] = useState(seats);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const url = code ? linkBase + code : null;

  function save(on: boolean, nextSeats = peoplePerReply) {
    setError("");
    startTransition(async () => {
      const r = await setOpenRsvp(token, { on, seats: nextSeats });
      if ("error" in r) {
        setError(r.error);
        setPeoplePerReply(seats);
        return;
      }
      router.refresh();
    });
  }

  const seatsPicker = (
    <label className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink)]/75">
      Each reply can count up to
      <select
        value={peoplePerReply}
        disabled={pending}
        onChange={(e) => {
          const n = Number(e.target.value);
          setPeoplePerReply(n);
          // While on, the change applies right away.
          if (code) save(true, n);
        }}
        className="rounded-full border border-black/[0.12] bg-white py-1.5 pl-3 pr-2 text-[13px] font-semibold outline-none transition focus:border-[var(--blue-dark)]"
      >
        {Array.from({ length: MAX_SEATS_PER_GUEST }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            {n} {n === 1 ? "person" : "people"}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Card
      title="One link for everyone"
      description="Send one link from your own WhatsApp, to contacts or groups. Guests write their name when they reply and appear in your list below."
      className="mb-6"
    >
      {url ? (
        <>
          <CopyLinkButton label="Shared reply link" url={url} />
          <Button
            href={`https://wa.me/?text=${encodeURIComponent(`You're invited to ${hostNames}! Open the invitation and reply here: ${url}`)}`}
            external
            icon={<WhatsappLogo size={17} weight="fill" className="text-[var(--whatsapp)]" />}
            className="mt-3 w-full"
          >
            Share on WhatsApp
          </Button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            {seatsPicker}
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => save(false)}>
              {pending ? "Saving…" : "Turn off link"}
            </Button>
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--ink)]/60">
            Anyone with this link can reply, so share it only with people you&apos;re inviting. Turning it off stops the link
            working; the replies you have stay.
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {seatsPicker}
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink)]/65">
            Unlike personal invitations, it doesn&apos;t greet guests by name.
          </p>
          <Button variant="primary" disabled={pending} onClick={() => save(true)} icon={<LinkSimple size={15} weight="bold" />} className="mt-4">
            {pending ? "Turning on…" : "Turn on shared link"}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}
    </Card>
  );
}
