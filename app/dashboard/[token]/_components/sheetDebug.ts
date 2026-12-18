// TEMPORARY: finds out why panels don't appear in iPhone Safari (the page
// dims, no panel). Only on with ?debug=sheet in the address; remove this
// file, its two calls in ui-client.tsx and the "TEMPORARY" rules in
// globals.css once that's fixed.
//
// A yellow box at the top of the page (under the dimmed backdrop, still
// readable) reports where Safari puts the open panel and how it draws it.
// ?v= tries other ways to show the panel, several at once with "+":
// noanim (no animation), top (held from the top, not the bottom edge),
// vh (vh instead of dvh), clear (no dimming).

export function sheetDebugOn(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("debug") === "sheet";
}

// Before showModal, so the variant applies from the first frame.
export function sheetDebugVariant(d: HTMLDialogElement) {
  d.dataset.variant = new URLSearchParams(window.location.search).get("v") ?? "";
}

const errors: string[] = [];
let listening = false;

export function startSheetDebug(d: HTMLDialogElement) {
  if (!listening) {
    listening = true;
    window.addEventListener("error", (e) => errors.push(e.message));
    window.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
  }
  let box = document.getElementById("sheet-debug");
  if (!box) {
    box = document.createElement("pre");
    box.id = "sheet-debug";
    Object.assign(box.style, {
      position: "fixed",
      top: "0",
      left: "0",
      right: "0",
      zIndex: "2147483647",
      margin: "0",
      padding: "8px 10px",
      font: "11px/1.4 ui-monospace, Menlo, monospace",
      background: "#ffeb3b",
      color: "#000",
      whiteSpace: "pre-wrap",
      wordBreak: "break-all",
    });
    document.body.appendChild(box);
  }
  const t0 = performance.now();
  const n = (x: number) => Math.round(x);
  const tick = () => {
    const r = d.getBoundingClientRect();
    const cs = getComputedStyle(d);
    const inner = d.firstElementChild as HTMLElement | null;
    const ir = inner?.getBoundingClientRect();
    const vv = window.visualViewport;
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight - 120);
    box!.textContent = [
      `t=${n(performance.now() - t0)}ms open=${d.open} v=${d.dataset.variant || "-"}`,
      `rect top=${n(r.top)} bottom=${n(r.bottom)} h=${n(r.height)} w=${n(r.width)}`,
      `inner h=${ir ? n(ir.height) : "none"} kids=${d.childElementCount}`,
      `display=${cs.display} vis=${cs.visibility} opacity=${cs.opacity} pos=${cs.position}`,
      `transform=${cs.transform}`,
      `top=${cs.top} bottom=${cs.bottom} height=${cs.height} maxH=${cs.maxHeight} bg=${cs.backgroundColor}`,
      `anims=${
        d
          .getAnimations()
          .map((a) => `${(a as CSSAnimation).animationName}:${a.playState}@${n(Number(a.currentTime ?? -1))}`)
          .join(",") || "none"
      }`,
      `window ${innerWidth}x${innerHeight} vv=${vv ? `${n(vv.width)}x${n(vv.height)}+${n(vv.offsetTop)}` : "-"} scrollY=${n(scrollY)}`,
      `tap at bottom hits: ${hit ? `${hit.tagName}.${String(hit.className).slice(0, 40)}` : "nothing"}`,
      `focus=${document.activeElement?.tagName} motion=${matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduce" : "normal"}`,
      `ua=${navigator.userAgent.replace(/^[^(]*/, "").slice(0, 110)}`,
      `errors: ${errors.slice(-3).join(" | ") || "none"}`,
    ].join("\n");
  };
  tick();
  const id = window.setInterval(() => {
    tick();
    if (performance.now() - t0 > 20000) window.clearInterval(id);
  }, 300);
}
