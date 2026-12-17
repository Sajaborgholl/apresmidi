"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Polls by re-running the current Server Component's data fetch on an
// interval (router.refresh()) — no new API route or client-side fetch
// endpoint needed. Used by: the order confirmation page (waiting on a
// draft to flip to paid) and the owner dashboard (picking up new RSVPs
// without a manual reload).
// Skips while the tab is hidden or the device is offline (nothing to show,
// and it would only fail), and refreshes at once when the host comes back.
export default function AutoRefresh({ intervalMs = 5000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const ready = () => document.visibilityState === "visible" && navigator.onLine;
    const id = setInterval(() => {
      if (ready()) router.refresh();
    }, intervalMs);
    const onBack = () => {
      if (ready()) router.refresh();
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("online", onBack);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("online", onBack);
    };
  }, [router, intervalMs]);

  return null;
}
