"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowsClockwise, CalendarBlank, Check, CheckCircle, LinkSimple, Minus, Plus, UserCircle } from "@phosphor-icons/react";
import { setInviteMode, type InviteMode } from "../actions";
import { Button } from "./ui";
import { Sheet } from "./ui-client";

// How the host invites, chosen once in the Guests tab (and changeable):
//   personal — "Send each guest their own invitation": a personal link per
//              guest, sent by Après-midi or by the host, tracked
//   shared   — "Share one link yourself": guests write their name and how
//              many are coming
// InviteModeChooser is the first-visit choice; InviteModeBar sits under the
// page title afterwards, with a "Change" that explains what switching does.

const OPTIONS: {
  mode: InviteMode;
  title: string;
  kicker: string;
  points: string[];
  note: string;
  bestFor: string;
}[] = [
  {
    mode: "personal",
    title: "Send each guest their own invitation",
    kicker: "We send it on WhatsApp, or you do",
    points: [
      "Each guest sees their name and their seats",
      "See who opened it and who replied",
      "Remind the ones who haven't replied",
    ],
    note: "Needs each guest's WhatsApp number. Add them one by one, from your contacts or from Excel.",
    bestFor: "Weddings, dinners, anything with seats",
  },
  {
    mode: "shared",
    title: "Share one link yourself",
    kicker: "No guest list needed",
    points: ["Post it in any chat, group or story", "Guests write their name and how many are coming", "Ready right away"],
    note: "We can't tell who got it, so there are no reminders, and anyone with the link can reply.",
    bestFor: "Casual parties and big groups",
  },
];

export const MODE_LABEL: Record<InviteMode, string> = {
  personal: "Personal invitations",
  shared: "One shared link",
};

// A tiny picture of what the guest sees with each option.
function Mock({ mode }: { mode: InviteMode }) {
  return (
    <div aria-hidden="true" className="rounded-2xl border border-[var(--line)] bg-[var(--cream)] px-4 py-3.5">
      {mode === "personal" ? (
        <div className="text-center">
          <p className="display text-[17px] font-bold">Dear Rami,</p>
          <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--ink)]/55">2 seats are reserved for you</p>
          <div className="mx-auto mt-3 flex max-w-[180px] gap-1.5">
            <span className="flex-1 rounded-full bg-[var(--ink)] py-1 text-[12px] font-semibold text-[var(--cream)]">Coming</span>
            <span className="flex-1 rounded-full border border-black/15 bg-white py-1 text-[12px] font-semibold">Can&apos;t come</span>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-[200px]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--ink)]/55">Your name</p>
          <div className="mt-1 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[12px] text-[var(--ink)]/45">Maya Khoury</div>
          <p className="mt-2.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--ink)]/55">How many of you?</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-black/15 bg-white">
              <Minus size={10} weight="bold" />
            </span>
            <span className="w-4 text-center text-[13px] font-bold tabular-nums">3</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-black/15 bg-white">
              <Plus size={10} weight="bold" />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function useSaveMode(token: string) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  function save(mode: InviteMode, after?: () => void) {
    setError("");
    startTransition(async () => {
      const r = await setInviteMode(token, mode);
      if ("error" in r) return setError(r.error);
      after?.();
      router.refresh();
    });
  }
  return { save, error, pending };
}

export default function InviteModeChooser({ token }: { token: string }) {
  const [picked, setPicked] = useState<InviteMode | null>(null);
  const { save, error, pending } = useSaveMode(token);

  return (
    <section className="rounded-[20px] border border-[var(--line)] bg-white px-5 py-6 sm:px-8 sm:py-8">
      <h2 className="display text-[22px] font-bold leading-tight sm:text-[24px]">How do you want to invite your guests?</h2>
      <p className="mt-1.5 text-[14px] text-[var(--ink)]/65">Pick one. You can change it later.</p>

      <div role="radiogroup" aria-label="How to invite your guests" className="mt-6 grid gap-4 md:grid-cols-2">
        {OPTIONS.map((o) => {
          const active = picked === o.mode;
          return (
            <label
              key={o.mode}
              className={`relative flex cursor-pointer flex-col gap-4 rounded-[18px] border-2 p-4 transition sm:p-5 ${
                active ? "border-[var(--ink)] bg-[var(--cream)]/40" : "border-[var(--line)] hover:border-black/25"
              } has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[var(--blue)]/40`}
            >
              <input type="radio" name="invite-mode" value={o.mode} checked={active} onChange={() => setPicked(o.mode)} className="sr-only" />
              <span
                aria-hidden="true"
                className={`absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                  active ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--cream)]" : "border-black/20 bg-white"
                }`}
              >
                {active && <Check size={13} weight="bold" />}
              </span>
              <span className="pr-8">
                <span className="block text-[12px] font-semibold uppercase tracking-[0.08em] text-[var(--ink)]/55">{o.kicker}</span>
                <span className="display mt-0.5 block text-[18px] font-bold leading-tight">{o.title}</span>
              </span>
              <Mock mode={o.mode} />
              <ul className="flex flex-col gap-2 text-[14px]">
                {o.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <CheckCircle size={18} weight="fill" className="mt-px shrink-0 text-[var(--coming)]" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <span className="mt-auto flex flex-col gap-2">
                <span className="text-[13px] leading-snug text-[var(--ink)]/60">{o.note}</span>
                <span className="self-start rounded-full bg-black/[0.05] px-2.5 py-1 text-[12px] font-semibold text-[var(--ink)]/75">
                  Best for: {o.bestFor}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        <Button variant="primary" disabled={!picked || pending} onClick={() => picked && save(picked)}>
          {pending
            ? "Saving…"
            : picked === "personal"
              ? "Continue with personal invitations"
              : picked === "shared"
                ? "Continue with one link"
                : "Choose an option above"}
        </Button>
      </div>
    </section>
  );
}

// "Inviting: Personal invitations · Change", under the Guests title.
export function InviteModeBar({
  token,
  mode,
  personalGuests,
  linkReplies,
  deadline,
}: {
  token: string;
  mode: InviteMode;
  // "Replies close Friday, March 5 · Change" (or "No reply deadline · Set
  // one"), linking to the Invitation tab's deadline card.
  // null: no deadline row (replies have closed, which the page says once
  // already, or the event has passed).
  deadline: { text: string; cta: string; href: string; closed?: boolean } | null;
  // Guests added by the host, and replies that came through the shared link:
  // what switching keeps (and the confirmation says so).
  personalGuests: number;
  linkReplies: number;
}) {
  const [confirming, setConfirming] = useState(false);
  const { save, error, pending } = useSaveMode(token);
  const next: InviteMode = mode === "personal" ? "shared" : "personal";
  const Icon = mode === "personal" ? UserCircle : LinkSimple;

  const points: ReactNode[] =
    next === "shared"
      ? [
          "You'll get one link to share in your own chats and groups.",
          "Guests write their name and how many are coming.",
          "We can't tell who got the link, so there are no reminders.",
          personalGuests > 0 &&
            `${personalGuests === 1 ? "The 1 guest you added keeps their" : `The ${personalGuests} guests you added keep their`} personal link. Everyone stays in your list.`,
        ]
      : [
          "You'll add each guest and send them their own invitation.",
          "Your shared link will stop taking replies. It will still show the invitation.",
          linkReplies > 0 && `The ${linkReplies} repl${linkReplies === 1 ? "y" : "ies"} you got through it stay in your list.`,
          "If you switch back later, you'll get a new link.",
        ];

  return (
    <>
      {/* Each line keeps its button on the right, even on a phone. */}
      <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Icon size={20} className="shrink-0 text-[var(--ink)]/60" />
          <p className="min-w-0 flex-1 text-[14px] leading-snug text-[var(--ink)]/70">
            Inviting: <strong className="font-semibold text-[var(--ink)]">{MODE_LABEL[mode]}</strong>
          </p>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} icon={<ArrowsClockwise size={14} />} className="-mr-2">
            Change
          </Button>
        </div>
        {deadline && (
          <div className="flex items-center gap-3 border-t border-[var(--line)] pt-2">
            <CalendarBlank size={20} className={`shrink-0 ${deadline.closed ? "text-[var(--waiting)]" : "text-[var(--ink)]/60"}`} />
            <p className={`min-w-0 flex-1 text-[14px] leading-snug ${deadline.closed ? "font-semibold text-[var(--ink)]" : "text-[var(--ink)]/70"}`}>{deadline.text}</p>
            <Button size="sm" variant="ghost" href={deadline.href} className="-mr-2">
              {deadline.cta}
            </Button>
          </div>
        )}
      </div>

      {confirming && (
        <Sheet
          open
          onClose={() => setConfirming(false)}
          title={`Switch to ${next === "shared" ? "one shared link" : "personal invitations"}?`}
          description={next === "shared" ? "Share one link yourself, no guest list." : "Send each guest their own invitation."}
          footer={
            <>
              <Button onClick={() => setConfirming(false)}>Cancel</Button>
              <Button variant="primary" disabled={pending} onClick={() => save(next, () => setConfirming(false))}>
                {pending ? "Switching…" : next === "shared" ? "Switch to one shared link" : "Switch to personal invitations"}
              </Button>
            </>
          }
        >
          <ul className="flex flex-col gap-3 text-[14px] leading-relaxed text-[var(--ink)]/80">
            {points.filter(Boolean).map((p, i) => (
              <li key={i} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ink)]/40" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="mt-4 text-[13px] font-medium text-[var(--danger)]">
              {error}
            </p>
          )}
        </Sheet>
      )}
    </>
  );
}
