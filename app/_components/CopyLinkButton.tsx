"use client";

import { useState } from "react";
import { Copy, Check, WhatsappLogo } from "@phosphor-icons/react";

// A labeled link row with a copy-to-clipboard button. `isPrivate` adds a
// small "don't share" note — used for the dashboard link, which (unlike
// the guest link) must not be forwarded to anyone but the owner. Shared
// between the order confirmation page and the owner dashboard.
//
// `shareText`, when passed, adds a second button that opens `wa.me` with
// that text pre-filled — no phone number, so it opens WhatsApp's own
// contact/group picker rather than messaging one specific number. Only pass
// this for links meant to be shared outward (the view-only link), never for
// the private dashboard link.
export default function CopyLinkButton({
  label,
  url,
  isPrivate,
  shareText,
}: {
  label: string;
  url: string;
  isPrivate?: boolean;
  shareText?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      setTimeout(() => setState((s) => (s === "copied" ? "idle" : s)), 2000);
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="rounded-2xl border border-black/10 p-4 text-left">
      <p className="text-[13px] font-semibold text-[var(--ink)]/65">
        {label}
        {isPrivate && <span style={{ color: "var(--blue-dark)" }}> · private, don&apos;t share</span>}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {/* Selectable, so it can still be copied by hand if copying is blocked. */}
        <span className="flex-1 select-all truncate text-[14px]">{url}</span>
        {shareText && (
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Share ${label.toLowerCase()} on WhatsApp (opens in a new tab)`}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
            style={{ background: "var(--whatsapp)", color: "var(--ink)" }}
          >
            <WhatsappLogo size={16} weight="fill" />
          </a>
        )}
        <button
          type="button"
          onClick={handleCopy}
          aria-label={state === "copied" ? `${label} copied` : `Copy ${label.toLowerCase()}`}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
          style={{ background: "var(--ink)", color: "var(--cream)" }}
        >
          {state === "copied" ? <Check size={15} weight="bold" /> : <Copy size={15} />}
          {state === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <p role="status" className="text-[12px] text-[var(--danger)] empty:hidden">
        {state === "failed" ? "Couldn't copy. Press and hold the link above to copy it." : ""}
      </p>
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? "Copied" : ""}
      </span>
    </div>
  );
}
