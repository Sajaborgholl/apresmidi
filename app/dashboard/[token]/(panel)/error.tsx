"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { BUSINESS_WHATSAPP_NUMBER } from "@/lib/contact";
import { Button } from "../_components/ui";

// A dashboard tab that couldn't load (usually a dropped connection). Shown
// inside the dashboard, so the sidebar and tab bar stay and the host can try
// again or go to another tab. The reference matches the server log entry.
export default function DashboardTabError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[20px] border border-[var(--line)] bg-white px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--waiting-soft)] text-[var(--waiting)]">
        <WarningCircle size={24} weight="fill" />
      </span>
      <h1 className="display text-[20px] font-bold">We couldn&apos;t load this page</h1>
      <p className="text-[14px] leading-relaxed text-[var(--ink)]/70">Check your connection and try again. Your guest list is safe.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button variant="primary" icon={<ArrowClockwise size={16} weight="bold" />} onClick={() => retry()}>
          Try again
        </Button>
        <Button href={`https://wa.me/${BUSINESS_WHATSAPP_NUMBER}`} external>
          Message us
        </Button>
      </div>
      {error.digest && <p className="mt-3 text-[12px] text-[var(--ink)]/55">Reference: {error.digest}</p>}
    </div>
  );
}
