"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getTemplateBySlug } from "@/lib/templates/registry";
import { SAMPLE_GUEST } from "@/lib/guestRules";
import type { Invite } from "@/lib/types";
import { InvitePageBody } from "@/app/i/[slug]/_lib/InvitePageBody";

// Loaded inside an <iframe> by CustomizePanel, on purpose — it's its own
// separate document, so a template's embedded <style> (which targets bare
// tags like body/input/label, assuming it's the only thing on the page)
// can never leak out and repaint the real customize page around it. This
// page has no data of its own; the parent posts the current draft invite
// into it as the person types, and it just re-renders the real template
// component with whatever it's given.
export default function CustomizePreviewPage() {
  const params = useParams<{ slug: string }>();
  const [invite, setInvite] = useState<Invite | null>(null);

  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === "preview-update") {
        setInvite(e.data.invite as Invite);
      }
      // The parent asking whether we're ready — it does this once its own
      // listener is up, in case our first "preview-ready" (below) went out
      // before it was listening. See CustomizePanel.tsx.
      if (e.data?.type === "preview-ping") {
        window.parent.postMessage({ type: "preview-ready" }, window.location.origin);
      }
    }
    window.addEventListener("message", handleMessage);

    // Tell the parent we're mounted and listening — it waits for this
    // before sending anything, so the very first draft doesn't get sent
    // into the void before this page is ready to receive it.
    window.parent.postMessage({ type: "preview-ready" }, window.location.origin);

    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const entry = getTemplateBySlug(params.slug as string);
  if (!entry || entry.private) return null;

  if (!invite) {
    return <p style={{ padding: 24, fontFamily: "sans-serif", color: "#999" }}>Loading preview…</p>;
  }

  // Templates marked fullPreview look exactly like the live invitation page:
  // same page wrapper, same opening, same motion.
  if (entry.fullPreview) {
    return <InvitePageBody invite={invite} template={entry} embedded={false} guest={SAMPLE_GUEST} />;
  }

  const TemplateComponent = entry.component;
  // A preview: no opening interaction (e.g. Blush Bow's bow) over the draft,
  // and an unnamed guest, so the host sees the RSVP form without a made-up
  // name. Each guest's name and seats appear only on their personal link.
  return <TemplateComponent invite={invite} embedded guest={SAMPLE_GUEST} />;
}
