"use client";

import { useState } from "react";
import { Check, Copy, EnvelopeSimple } from "@phosphor-icons/react";
import { Sheet } from "./ui-client";
import { Button } from "./ui";

// There's no account behind the dashboard: its link is the only way back in.
// Copying it is one tap, but it must never be mistaken for the invitation
// link guests get, so the copy says what it is and what it gives access to.
export function usePrivateLinkCopy(base: string) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + base);
      setState("copied");
      setTimeout(() => setState("idle"), 2500);
    } catch {
      setState("failed");
    }
  }
  return { state, copy };
}

// On phones and tablets: the top bar's "Private link" opens this short
// explanation first (the desktop sidebar shows it permanently).
export default function PrivateLinkSheet({ open, onClose, base }: { open: boolean; onClose: () => void; base: string }) {
  const { state, copy } = usePrivateLinkCopy(base);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Your private dashboard link"
      footer={
        <>
          <Button href="/dashboard/recover" icon={<EnvelopeSimple size={16} />}>
            Email it to me
          </Button>
          <Button variant="primary" onClick={copy} icon={state === "copied" ? <Check size={16} weight="bold" /> : <Copy size={16} />}>
            {state === "copied" ? "Copied" : "Copy my private link"}
          </Button>
        </>
      }
    >
      <p className="text-[14px] leading-relaxed text-[var(--ink)]/75">
        Only for you. Anyone with this link can see and change your guest list, so never send it to guests.
      </p>
      <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink)]/75">
        Keep it somewhere safe, like your bookmarks or an email to yourself. To invite guests, use the Guests tab.
      </p>
      <p role="status" className="mt-3 text-[13px] font-medium">
        {state === "copied" && <span className="text-[var(--coming)]">Copied. Paste it somewhere only you can see.</span>}
        {state === "failed" && (
          <span className="text-[var(--danger)]">Couldn&apos;t copy. Copy the address from your browser&apos;s address bar instead.</span>
        )}
      </p>
    </Sheet>
  );
}
