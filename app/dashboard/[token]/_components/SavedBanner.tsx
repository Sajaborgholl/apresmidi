"use client";

import { useRouter, usePathname } from "next/navigation";
import { CheckCircle, X } from "@phosphor-icons/react";

// Shown on the Overview or Invitation tab after updateInvite redirects back
// with ?saved=1.
// Dismissing drops the query param so a refresh doesn't bring it back.
export default function SavedBanner({ note }: { note?: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div role="status" className="mb-6 flex items-center gap-3 rounded-2xl border border-[var(--coming)]/15 bg-[var(--coming-soft)] px-4 py-2 text-[14px]">
      <CheckCircle size={18} weight="fill" className="shrink-0 text-[var(--coming)]" />
      <p className="flex-1 py-1">
        <strong className="font-semibold">Changes saved.</strong> Guests see the updated invitation right away.
        {note && <span className="mt-0.5 block text-[13px] text-[var(--ink)]/75">{note}</span>}
      </p>
      <button
        type="button"
        onClick={() => router.replace(pathname, { scroll: false })}
        aria-label="Dismiss"
        className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-black/[0.06] active:scale-90 focus-visible:outline-2 focus-visible:outline-[var(--blue-dark)]"
      >
        <X size={14} weight="bold" />
      </button>
    </div>
  );
}
