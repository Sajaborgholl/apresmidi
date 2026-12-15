"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowClockwise } from "@phosphor-icons/react";

// The live invitation on a real phone-sized screen, scaled down — same idea
// as the customize page's preview, so the template renders its true mobile
// layout. A soft placeholder shows until the page inside has loaded; if it
// hasn't after a while (offline, a slow connection), a way to try again.
const PHONE = { width: 390, height: 844 };
const GIVE_UP_MS = 10000;

export default function PhonePreview({ src, scale = 0.66 }: { src: string; scale?: number }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumped by "Reload preview" to load the page again from scratch.
  const [attempt, setAttempt] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The page can finish loading before React attaches onLoad: catch that
    // on the next frame.
    const check = requestAnimationFrame(() => {
      try {
        const doc = frame.current?.contentDocument;
        if (doc && doc.readyState === "complete" && doc.URL !== "about:blank") setLoaded(true);
      } catch {
        // Another origin: onLoad will tell.
      }
    });
    // The preview loads only once it's on screen (loading="lazy"), so the
    // clock starts then, not when the page opens.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || timer) return;
      timer = setTimeout(() => setFailed(true), GIVE_UP_MS);
    });
    if (box.current) watch.observe(box.current);
    return () => {
      cancelAnimationFrame(check);
      watch.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [attempt]);

  const showFailed = failed && !loaded;

  return (
    <div
      ref={box}
      className="relative mx-auto overflow-hidden rounded-[34px] border-[7px] border-[var(--ink)] bg-[var(--cream)] shadow-[0_24px_60px_rgba(28,24,19,0.18)]"
      style={{ width: PHONE.width * scale + 14, height: PHONE.height * scale + 14 }}
    >
      {!loaded && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-[13px] text-[var(--ink)]/70">
          {showFailed ? (
            <>
              <p>The preview didn&apos;t load.</p>
              <button
                type="button"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 text-[13px] font-semibold text-[var(--ink)] transition hover:border-black/30"
              >
                <ArrowClockwise size={14} />
                Reload preview
              </button>
            </>
          ) : (
            <>
              <span className="h-6 w-6 rounded-full border-2 border-[var(--ink)]/15 border-t-[var(--ink)]/50 motion-safe:animate-spin" />
              Loading your invitation…
            </>
          )}
        </div>
      )}
      <iframe
        key={attempt}
        ref={frame}
        src={src}
        title="Live preview of your invitation"
        loading="lazy"
        onLoad={() => setLoaded(true)}
        style={{
          width: PHONE.width,
          height: PHONE.height,
          transform: `scale(${scale})`,
          transformOrigin: "0 0",
          border: "none",
          opacity: loaded ? 1 : 0,
          transition: "opacity 0.3s",
        }}
      />
    </div>
  );
}
