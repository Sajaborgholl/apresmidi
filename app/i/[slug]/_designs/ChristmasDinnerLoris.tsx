"use client";
/* eslint-disable @next/next/no-img-element -- every <img> here is fixed,
   pre-sized artwork, placed like the siblings do. */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Invite } from "@/lib/types";
import { eventHours, formatReplyBy, parseWallClock, type WallClock } from "@/lib/calendar";
import { cleanGuestName, type InviteGuest } from "@/lib/guestRules";
import { greetingName } from "@/lib/shareMessage";
import { useHydrated } from "@/lib/useHydrated";
import SaveTheDate from "./SaveTheDate";
import { RsvpByInvitationNote, RsvpNameField, useGuestRsvp } from "./guestRsvp";

// Christmas Dinner at Loris — a private, one-off design (not in the gallery,
// can't be ordered: `private` in the registry). Its invite is created by hand
// with supabase/seed-christmas-dinner-loris.sql. Ported from the owner's
// standalone preview (previews/christmas/index.html).
//
// The restaurant's snowy facade is a gate: tapping the door zooms through it,
// then scrolling walks a waiter through the dining room while the details
// (date, time, place, dress code) change above him. The reply is the shared
// guest RSVP (useGuestRsvp): the guest's name goes on the place card, and one
// or two glasses say how many are coming.

const A = "/templates/christmas-dinner-loris";
const CATEGORY = "christmas-dinner";

// app/layout.tsx loads Cormorant Garamond up to 600; this design needs 700.
const CORMORANT_BOLD = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&display=swap";

// ---- Words from the invite -----------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const HOURS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"];
const p2 = (n: number) => String(n).padStart(2, "0");
const clock = (hour: number, minute: number) => `${hour % 12 || 12}:${p2(minute)}`;
const half = (hour: number) => (hour % 24 < 12 ? "AM" : "PM");

function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

// "6:00 – 8:00 PM"
function timeRange(t: WallClock) {
  const end = t.hour + eventHours(CATEGORY);
  const from = clock(t.hour, t.minute) + (half(t.hour) === half(end) ? "" : ` ${half(t.hour)}`);
  return `${from} – ${clock(end, t.minute)} ${half(end)}`;
}

// ---- Falling snow --------------------------------------------------------------

function Snow({ count, tint }: { count: number; tint?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    let frame = 0;
    const size = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 2.2,
      s: 0.15 + Math.random() * 0.35,
      d: Math.random() * 6.28,
    }));
    const tick = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = tint ?? "rgba(255,255,255,.95)";
      ctx.shadowColor = tint ? "rgba(0,0,0,0)" : "rgba(80,90,120,.35)";
      ctx.shadowBlur = tint ? 0 : 3;
      for (const f of flakes) {
        f.y += ((f.s * f.r) / Math.max(1, h)) * 1.2;
        f.d += 0.01;
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        ctx.beginPath();
        ctx.arc((f.x + Math.sin(f.d + t / 2400) * 0.012) * w, f.y * h, f.r, 0, 6.283);
        ctx.fill();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const watch = new ResizeObserver(size);
    watch.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [count, tint]);
  return <canvas ref={ref} className="xd-snow" aria-hidden="true" />;
}

// ---- The gate: Loris's facade --------------------------------------------------

const FACADE = { w: 900, h: 1612 };
const LAMPS = [[25, 47], [50, 47], [75, 47], [25, 79], [75, 79]];

function Gate({ date, onOpen, onGone }: { date: string | null; onOpen: () => void; onGone: () => void }) {
  const [phase, setPhase] = useState<"closed" | "opening" | "gone">("closed");
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  // The painting, measured (its layout size, whatever its zoom).
  const viewRef = useRef<HTMLDivElement>(null);
  const done = useRef({ onOpen, onGone });
  useEffect(() => {
    done.current = { onOpen, onGone };
  });

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // The page behind can't scroll until the door opens.
  const closed = phase === "closed";
  useEffect(() => {
    if (!closed) return;
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, [closed]);

  useEffect(() => {
    if (closed) return;
    const fade = window.setTimeout(() => setPhase("gone"), 2100);
    const end = window.setTimeout(() => done.current.onGone(), 2900);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(end);
    };
  }, [closed]);

  function open() {
    if (!closed) return;
    window.scrollTo(0, 0);
    setPhase("opening");
    onOpen();
  }

  // A point on the painting (%) as a point on the screen: the picture covers
  // the gate and is anchored to its bottom edge.
  const at = (px: number, py: number) => {
    if (!box) return null;
    const s = Math.max(box.w / FACADE.w, box.h / FACADE.h);
    return { x: (box.w - FACADE.w * s) / 2 + (px / 100) * FACADE.w * s, y: box.h - FACADE.h * s + (py / 100) * FACADE.h * s };
  };
  const door = at(50, 77.5);
  const origin = at(50, 81);

  return (
    <div className={`xd-gate${closed ? "" : " opening"}${phase === "gone" ? " gone" : ""}`}>
      <div ref={viewRef} className="xd-zoom" style={origin ? { transformOrigin: `${origin.x}px ${origin.y}px` } : undefined}>
        <img className="xd-facade" src={`${A}/facade.webp`} alt="Loris decorated for Christmas" fetchPriority="high" />
        {LAMPS.map(([x, y], i) => {
          const p = at(x, y);
          return p && <i key={i} className="xd-glow" style={{ left: p.x, top: p.y, animationDelay: `${i * 0.7}s` }} />;
        })}
        <div className="xd-light" />
      </div>
      <Snow count={90} />
      <div className="xd-title">
        {/* The host's company (a private design for its team dinner), above
            the title in the sky: under the date it sat on the roof. */}
        <img className="xd-logo" src={`${A}/logo.png`} alt="EDT & Partners" />
        <p className="xd-caps">You&apos;re invited to</p>
        <p className="xd-script xd-title-h">Christmas Dinner</p>
        {date && <p className="xd-title-d">{date}</p>}
      </div>
      {door && (
        <button type="button" className="xd-ring" style={{ left: door.x, top: door.y }} onClick={open} aria-label="Open the door" tabIndex={-1} />
      )}
      <button type="button" className="xd-btn xd-tapdoor" onClick={open}>
        Tap the door
      </button>
    </div>
  );
}

// ---- The room's lights ---------------------------------------------------------

// Twinkles on the tree and the staircase garland, in the same spots each time.
const TWINKLES: CSSProperties[] = (() => {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const spot = (x: number, y: number): CSSProperties => ({
    left: `${x.toFixed(2)}%`,
    top: `${y.toFixed(2)}%`,
    animationDelay: `${(rnd() * 2.4).toFixed(2)}s`,
  });
  const out: CSSProperties[] = [];
  for (let i = 0; i < 34; i++) {
    const t = 0.08 + rnd() * 0.9;
    out.push(spot(22.6 + (rnd() * 2 - 1) * (1 + t * 6.2), 35 + t * 50));
  }
  for (let j = 0; j < 22; j++) {
    const u = rnd();
    out.push(spot(31 + u * 18, 10 + u * 62 - Math.sin(u * 3.1) * 6));
  }
  return out;
})();

// Chandelier and table candles.
const CANDLES = [
  [45.4, 25.5], [47.8, 27.5], [52.3, 27.5], [54.6, 25.5], [56.3, 74.5], [57.2, 77],
  [73.2, 72.5], [74.9, 77.3], [88.1, 71.4], [92.6, 72.4], [37.5, 80.6],
];

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
const PinIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

// ---- The walk through Loris ----------------------------------------------------

function Walk({ invite, guest }: { invite: Invite; guest?: InviteGuest | null }) {
  const [stop, setStop] = useState(0);
  const walkRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const waiterRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const t = parseWallClock(invite.event_date);
  // "Loris, Pasteur Street, Gemmayzeh": the place, then its address.
  const [place, ...address] = (invite.venue_name ?? "").split(",").map((s) => s.trim());
  const dress = invite.dress_code?.trim();
  // Not to a guest whose own invitation is for one seat.
  const plusOnes = !guest || Boolean(guest.open) || guest.seats > 1;

  const cards = [
    t && {
      key: "date",
      node: (
        <>
          <p className="xd-script xd-big xd-date">{`${t.day} ${MONTHS[t.month - 1]} ${t.year}`}</p>
          {/* A new key when they walk on, so an open menu closes. */}
          <SaveTheDate
            key={stop === 0 ? "here" : "away"}
            invite={invite}
            category={CATEGORY}
            triggerClassName="xd-btn"
            triggerLabel={
              <>
                <CalendarIcon />
                Save the date
              </>
            }
            guestToken={guest && !guest.demo ? guest.token : undefined}
          />
        </>
      ),
    },
    t && {
      key: "time",
      node: (
        <>
          <p className="xd-caps">Dinner is served at</p>
          <p className="xd-script xd-big">{t.minute === 0 ? `${HOURS[t.hour % 12]} o'clock` : `${clock(t.hour, t.minute)} ${half(t.hour)}`}</p>
          <p className="xd-sub">{timeRange(t)}</p>
        </>
      ),
    },
    place && {
      key: "place",
      node: (
        <>
          <p className="xd-caps">Join us at</p>
          <p className="xd-script xd-big">{place}</p>
          {address.length > 0 && <p className="xd-sub">{address.join(", ")}</p>}
          {invite.venue_map_url && (
            <a className="xd-btn" href={invite.venue_map_url} target="_blank" rel="noopener noreferrer">
              <PinIcon />
              Google Maps
            </a>
          )}
        </>
      ),
    },
    dress && {
      key: "dress",
      node: (
        <>
          <p className="xd-caps">Dress code</p>
          <p className="xd-script xd-big">{dress}</p>
          {plusOnes && <p className="xd-sub">Plus-ones are welcome</p>}
        </>
      ),
    },
  ].filter((c) => c !== null && c !== undefined && c !== "");
  const stops = cards.length;

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function onScroll() {
      const walk = walkRef.current;
      const stage = stageRef.current;
      const room = roomRef.current;
      const waiter = waiterRef.current;
      if (!walk || !stage || !room || !waiter) return;
      const total = walk.offsetHeight - stage.offsetHeight;
      const p = Math.min(1, Math.max(0, -walk.getBoundingClientRect().top / total));
      room.style.transform = `translate3d(${(-(room.offsetWidth - stage.clientWidth) * p).toFixed(1)}px,0,0)`;
      if (!still) {
        const step = Math.sin(window.scrollY / 46);
        waiter.style.transform = `translate3d(0,${(Math.abs(step) * -7).toFixed(1)}px,0) rotate(${(step * 0.8).toFixed(2)}deg)`;
      }
      setStop(Math.max(0, Math.min(stops - 1, Math.floor(p * stops * 1.02))));
    }
    // The details sit centred in the free space above the waiter.
    function layout() {
      const waiter = waiterRef.current;
      if (waiter) menuRef.current?.style.setProperty("--xd-info", `${Math.max(180, waiter.offsetTop + waiter.offsetHeight * 0.02)}px`);
      onScroll();
    }
    layout();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", layout);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", layout);
    };
  }, [stops]);

  return (
    <section ref={walkRef} className="xd-walk">
      <div ref={stageRef} className="xd-stage">
        <div ref={roomRef} className="xd-room">
          <img src={`${A}/interior.webp`} alt="Inside Loris, decorated for Christmas" />
          {TWINKLES.map((style, i) => (
            <i key={i} className="xd-tw" style={style} />
          ))}
          {CANDLES.map(([x, y], i) => (
            <i key={i} className="xd-candle" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(i * 0.37).toFixed(2)}s` }} />
          ))}
        </div>
        <div ref={waiterRef} className="xd-waiter">
          <img src={`${A}/waiter.webp`} alt="" />
        </div>
        <div ref={menuRef} className="xd-menu">
          {cards.map((c, i) => (
            <div key={c.key} className={`xd-card${i === stop ? " on" : ""}`} inert={i !== stop}>
              {c.node}
            </div>
          ))}
        </div>
        {/* Only at the first stop: gone once they've started walking. */}
        <p className={`xd-scroll${stop === 0 ? "" : " off"}`} aria-hidden="true">
          Scroll
          <svg viewBox="0 0 12 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 1v15M1.5 11.5 6 16l4.5-4.5" />
          </svg>
        </p>
        <div className="xd-dots" aria-hidden="true">
          {cards.map((c, i) => (
            <b key={c.key} className={i === stop ? "on" : undefined} />
          ))}
        </div>
      </div>
    </section>
  );
}

// ---- The reply, at the table ---------------------------------------------------

function countText(n: number) {
  if (n === 1) return { count: "1 guest", who: "just me" };
  if (n === 2) return { count: "2 guests", who: "me & my plus-one" };
  return { count: `${n} guests`, who: "all of us" };
}

function savedText(n: number) {
  if (n === 1) return "Your seat at the table is saved.";
  if (n === 2) return "Two seats are saved for you and your plus-one.";
  return `${n} seats are saved for you.`;
}

// Gold sparks from where the glasses meet.
function sparkle(host: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 26; i++) {
    const s = document.createElement("i");
    s.className = "xd-spark";
    host.appendChild(s);
    const a = Math.random() * 6.283;
    const d = 40 + Math.random() * 90;
    s.animate(
      [
        { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
        { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 30}px) scale(.2)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.3,1)", fill: "forwards" }
    ).onfinish = () => s.remove();
  }
}

function Reply({ invite, guest }: { invite: Invite; guest?: InviteGuest | null }) {
  const rsvp = useGuestRsvp(guest);
  const [nameMissing, setNameMissing] = useState(false);
  // Keeps the form up while a reply is sent and the glasses clink, before
  // the thank-you takes its place.
  const [holding, setHolding] = useState(false);
  const [clink, setClink] = useState(false);
  const placeRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const glassesRef = useRef<HTMLDivElement>(null);

  const name = guest?.name.trim() || cleanGuestName(rsvp.name);
  const firstName = name ? greetingName(name) : "";
  const day = parseWallClock(invite.event_date)?.day;
  const count = Math.max(1, rsvp.guestCount);
  const label = countText(count);
  // A family with more than two seats: buttons under the glasses.
  const stepper = rsvp.maxGuests > 2 && !guest?.open;

  async function send(coming: boolean) {
    if (holding) return;
    if (rsvp.needsName && !name) {
      setNameMissing(true);
      placeRef.current?.animate(
        [0, -3, 3, -3, 3, 0].map((x) => ({ transform: `translate(${x - 50}%, -50%) rotate(-3deg)` })),
        { duration: 450 }
      );
      formRef.current?.querySelector<HTMLInputElement>("input[name=name]")?.focus();
      return;
    }
    setHolding(true);
    const sent = await rsvp.submit(undefined, coming);
    if (sent && coming) {
      setClink(true);
      if (glassesRef.current) sparkle(glassesRef.current);
      await new Promise((r) => window.setTimeout(r, 1100));
      setClink(false);
    }
    setHolding(false);
  }

  // Enter after typing the name only closes the keyboard: it must never send
  // a "yes" the guest didn't tap.
  function onEnter(e: { preventDefault: () => void }) {
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  const showForm = Boolean(guest) && !rsvp.closedNoReply && (rsvp.showForm || holding);
  const error = nameMissing && !name ? "Please write your name on your place card." : rsvp.error;
  const busy = holding || rsvp.loading || !rsvp.ready;

  return (
    <section className="xd-rsvp" id="rsvp">
      <p className="xd-caps xd-reveal">Your seat is waiting</p>
      <h2 className="xd-script xd-reveal">Kindly reply</h2>
      {showForm && rsvp.needsName && <p className="xd-lead xd-reveal">Write your name on your place card.</p>}
      {showForm && invite.reply_by && <p className="xd-lead">Please reply by {formatReplyBy(invite.reply_by)}.</p>}
      <div className="xd-table xd-reveal">
        <img src={`${A}/table.webp`} alt="The Christmas dinner table" loading="lazy" width={1100} height={821} />
        <div ref={placeRef} className="xd-place">
          <span className={name ? undefined : "ph"} dir="auto">
            {name || "Your name"}
          </span>
        </div>
      </div>

      {!guest || rsvp.closedNoReply ? (
        <RsvpByInvitationNote className="xd-lead xd-note" closed={Boolean(guest)} />
      ) : showForm ? (
        <form ref={formRef} noValidate onSubmit={onEnter}>
          <div className="xd-q">
            <p className="xd-caps">How many of you?</p>
            <div ref={glassesRef} className={`xd-glasses${count === 1 ? " solo" : ""}${clink ? " clink" : ""}`}>
              <button type="button" className="xd-gl l" aria-pressed={count === 1} aria-label="Just me, 1 guest" onClick={() => rsvp.setGuestCount(1)}>
                <img src={`${A}/glass-l.webp`} alt="" />
              </button>
              {rsvp.maxGuests > 1 && (
                <button
                  type="button"
                  className={`xd-gl r${count === 1 ? " off" : ""}`}
                  aria-pressed={count === 2}
                  aria-label="Me and my plus-one, 2 guests"
                  onClick={() => rsvp.setGuestCount(count === 2 ? 1 : 2)}
                >
                  <img src={`${A}/glass-r.webp`} alt="" />
                </button>
              )}
            </div>
            <div className="xd-count">
              {stepper && (
                <button type="button" aria-label="One guest fewer" disabled={count <= 1} onClick={() => rsvp.setGuestCount(count - 1)}>
                  −
                </button>
              )}
              <span aria-live="polite">
                <b>{label.count}</b> · {label.who}
              </span>
              {stepper && (
                <button type="button" aria-label="One more guest" disabled={count >= rsvp.maxGuests} onClick={() => rsvp.setGuestCount(count + 1)}>
                  +
                </button>
              )}
            </div>
          </div>
          <RsvpNameField rsvp={rsvp} plain className="xd-field" labelClassName="xd-caps" placeholder="Write it here" />
          <p className={`xd-err${error ? " on" : ""}`} role="alert">
            {error}
          </p>
          <div className="xd-actions">
            <button type="button" className="xd-btn" disabled={busy} onClick={() => send(true)}>
              {rsvp.loading ? "Sending…" : count > 1 ? "Reserve our seats" : "Reserve my seat"}
            </button>
            <button type="button" className="xd-link" disabled={busy} onClick={() => send(false)}>
              Sadly, I can&apos;t make it
            </button>
            {rsvp.changing && !holding && (
              <button type="button" className="xd-link" onClick={rsvp.cancelEdit}>
                Keep my reply as it is
              </button>
            )}
          </div>
        </form>
      ) : (
        rsvp.saved && (
          <div className="xd-thanks" role="status">
            <p className="xd-caps">
              {rsvp.saved.attending ? "Cheers" : "Thank you"}
              {firstName && `, ${firstName}`}
              {rsvp.saved.attending && "!"}
            </p>
            <p className="xd-script xd-big">{!rsvp.saved.attending ? "We'll miss you" : day ? `See you on the ${ordinal(day)}` : "See you there"}</p>
            <p className="xd-thanks-t">{rsvp.saved.attending ? savedText(rsvp.saved.guest_count) : "Have a very merry Christmas."}</p>
            {rsvp.canChange && (
              <button type="button" className="xd-link" onClick={rsvp.edit}>
                Change my reply
              </button>
            )}
          </div>
        )
      )}
    </section>
  );
}

// ---- The invitation ------------------------------------------------------------

export default function ChristmasDinnerLoris({
  invite,
  embedded = false,
  guest,
}: {
  invite: Invite;
  embedded?: boolean;
  guest?: InviteGuest | null;
}) {
  // Previews skip the gate and start inside the restaurant.
  const [opened, setOpened] = useState(embedded);
  const [gateGone, setGateGone] = useState(embedded);
  const hydrated = useHydrated();
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Through the door: move focus from the gate to the invitation.
  useEffect(() => {
    if (opened && !embedded) headingRef.current?.focus({ preventScroll: true });
  }, [opened, embedded]);

  // Fade pieces in as they're reached.
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute("data-in", "");
          seen.unobserve(e.target);
        }
      },
      { threshold: 0.15 }
    );
    rootRef.current?.querySelectorAll(".xd-reveal").forEach((el) => seen.observe(el));
    return () => seen.disconnect();
  }, []);

  const t = parseWallClock(invite.event_date);
  const place = invite.venue_name?.split(",")[0].trim();

  return (
    <div ref={rootRef} className={`xd${hydrated ? " xd-js" : ""}`}>
      <link rel="stylesheet" href={CORMORANT_BOLD} precedence="default" />
      <style>{CSS}</style>
      {!gateGone && (
        <Gate
          date={t && `${p2(t.day)} · ${p2(t.month)} · ${t.year}`}
          onOpen={() => setOpened(true)}
          onGone={() => setGateGone(true)}
        />
      )}
      <main className="xd-col" inert={!opened}>
        <h1 ref={headingRef} tabIndex={-1} className="xd-sr">
          Christmas Dinner{place ? ` at ${place}` : ""}
        </h1>
        <Walk invite={invite} guest={guest} />
        <Reply invite={invite} guest={guest} />
        <section className="xd-end">
          <Snow count={45} tint="rgba(201,154,154,.45)" />
          <p className="xd-script xd-end-h xd-reveal">Merry Christmas</p>
          {place && <p className="xd-caps xd-reveal">See you at {place}</p>}
        </section>
      </main>
    </div>
  );
}

const CSS = `
.xd {
  --cream: #FDF8F3; --paper: #FFFBF6; --wine: #6E1F2B;
  background: #F2E8DC; color: var(--wine); font-family: 'Cormorant Garamond', Georgia, serif; font-weight: 600; line-height: normal;
  -webkit-font-smoothing: antialiased; -webkit-tap-highlight-color: transparent;
}
.xd *, .xd *::before, .xd *::after { box-sizing: border-box; }
.xd p, .xd h1, .xd h2 { margin: 0; }
.xd img { max-width: none; }
.xd button { font: inherit; color: inherit; }
.xd :focus-visible { outline: 2px solid var(--wine); outline-offset: 3px; }
.xd-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.xd-col { position: relative; display: block; width: 100%; max-width: 480px; margin: 0 auto; background: var(--cream); }
.xd .xd-script { font-family: 'Pinyon Script', cursive; font-weight: 400; }
.xd .xd-caps { text-transform: uppercase; letter-spacing: .28em; font-size: 11px; font-weight: 700; }
.xd .xd-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 0; border-radius: 40px; background: var(--wine); color: var(--paper);
  font: 700 9.5px/1 'Cormorant Garamond', serif; letter-spacing: .22em; text-transform: uppercase; padding: 10px 16px; text-decoration: none; cursor: pointer; white-space: nowrap;
}
.xd .xd-btn svg { width: 12px; height: 12px; }
.xd .xd-btn:disabled, .xd .xd-link:disabled { opacity: .6; cursor: default; }

/* gate: it covers the whole screen (lvh), but the painting and the button fit
   the part iPhone Safari's bottom bar leaves visible (svh). The page is locked
   behind the gate, so that bar never slides away. */
.xd-gate { position: fixed; top: 0; left: 50%; transform: translateX(-50%); width: min(100%, 480px); height: 100vh; height: 100lvh; min-height: 100%; z-index: 40; overflow: hidden; background: var(--cream); }
.xd-zoom { position: absolute; top: 0; left: 0; right: 0; height: 100vh; height: 100svh; transform-origin: 50% 81%; }
.xd-gate.opening .xd-zoom { transition: transform 1.6s cubic-bezier(.55,0,.35,1); transform: scale(4.2); }
.xd .xd-facade { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 100%; }
.xd-glow { position: absolute; width: 70px; height: 90px; margin: -45px 0 0 -35px; border-radius: 50%; pointer-events: none;
  background: radial-gradient(closest-side, rgba(255,214,140,.55), rgba(255,214,140,0)); mix-blend-mode: soft-light; animation: xd-flick 3.2s ease-in-out infinite; }
@keyframes xd-flick { 0%,100% { opacity: .55; } 40% { opacity: 1; } 60% { opacity: .7; } }
.xd-snow { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.xd-title { position: absolute; left: 0; right: 0; top: calc(18px + env(safe-area-inset-top)); text-align: center; transition: opacity .5s; }
.xd .xd-title-h { font-size: clamp(46px, 14vw, 62px); line-height: .95; margin: 8px 0 10px; }
.xd-title-d { font-size: 14px; letter-spacing: .3em; font-weight: 700; }
.xd-logo { display: block; width: 62px; height: auto; margin: 0 auto 14px; opacity: .92; }
/* Short screens (in-app browsers, small phones): the house's roof comes up
   higher, so the logo and title get more compact to stay in the sky. */
@media (max-height: 760px) {
  .xd-title { top: calc(10px + env(safe-area-inset-top)); }
  .xd-logo { width: 50px; margin-bottom: 8px; }
  .xd .xd-title-h { font-size: clamp(38px, 11.5vw, 50px); margin: 4px 0 5px; }
  .xd-title-d { font-size: 12.5px; }
}
.xd-ring { position: absolute; width: 96px; height: 96px; margin: -48px 0 0 -48px; border-radius: 50%; border: 0; background: none; cursor: pointer; padding: 0; }
.xd-ring::before, .xd-ring::after { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1.5px solid rgba(255,236,200,.95); box-shadow: 0 0 18px rgba(255,214,140,.8); animation: xd-pulse 2.2s ease-out infinite; }
.xd-ring::after { animation-delay: 1.1s; }
@keyframes xd-pulse { 0% { transform: scale(.55); opacity: 0; } 25% { opacity: 1; } 100% { transform: scale(1.25); opacity: 0; } }
.xd .xd-tapdoor { position: absolute; left: 50%; top: calc(100vh - 24px); top: calc(100svh - 24px - env(safe-area-inset-bottom)); transform: translate(-50%, -100%); transition: opacity .4s; }
.xd-gate.opening .xd-title, .xd-gate.opening .xd-tapdoor, .xd-gate.opening .xd-ring { opacity: 0; pointer-events: none; }
.xd-light { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(circle at 50% 81%, #FFF3D6 0%, #FCE7C2 30%, var(--cream) 70%); }
.xd-gate.opening .xd-light { transition: opacity 1s ease-in .75s; opacity: 1; }
.xd-gate.gone { transition: opacity .7s ease; opacity: 0; pointer-events: none; }

/* walk */
.xd-walk { position: relative; height: 460vh; }
.xd-stage { position: sticky; top: 0; height: 100vh; height: 100svh; overflow: hidden; background: var(--cream); }
.xd-room { position: absolute; top: 0; left: 0; height: 100%; aspect-ratio: 2600 / 1103; will-change: transform; }
.xd .xd-room > img, .xd .xd-waiter > img { width: 100%; height: 100%; display: block; }
.xd-tw { position: absolute; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #FFF4D2; box-shadow: 0 0 6px 2px rgba(255,210,120,.9); animation: xd-tw 2.4s ease-in-out infinite; }
@keyframes xd-tw { 0%,100% { opacity: .15; transform: scale(.6); } 50% { opacity: 1; transform: scale(1.15); } }
.xd-candle { position: absolute; width: 26px; height: 34px; margin: -17px 0 0 -13px; border-radius: 50%; background: radial-gradient(closest-side, rgba(255,220,150,.9), rgba(255,220,150,0)); animation: xd-flick 1.8s ease-in-out infinite; }
.xd-waiter { position: absolute; left: 8%; bottom: calc(2% + env(safe-area-inset-bottom)); height: min(52%, 470px); aspect-ratio: 560 / 1049; will-change: transform; }
.xd .xd-waiter > img { filter: drop-shadow(0 8px 10px rgba(80,50,40,.12)); }
.xd-menu { position: absolute; left: 50%; top: env(safe-area-inset-top); width: min(84%, 330px); transform: translateX(-50%); height: var(--xd-info, 40%); }
.xd-card { position: absolute; left: 0; right: 0; top: 50%; text-align: center; padding: 20px 16px 18px; border-radius: 6px;
  background: radial-gradient(closest-side, rgba(255,251,246,.93), rgba(255,251,246,.82) 72%, rgba(255,251,246,0));
  opacity: 0; transform: translateY(calc(-50% + 14px)); transition: opacity .55s, transform .55s; pointer-events: none; }
.xd-card.on { opacity: 1; transform: translateY(-50%); pointer-events: auto; }
.xd .xd-card .xd-caps { font-size: 10px; letter-spacing: .3em; }
.xd .xd-card .xd-big { font-size: clamp(38px, 11vw, 46px); line-height: 1; margin: 6px 0 2px; }
.xd .xd-card .xd-date { font-size: clamp(33px, 9.6vw, 42px); white-space: nowrap; margin-bottom: 4px; }
.xd-sub { font-size: 16px; line-height: 1.25; }
.xd .xd-card .xd-btn { margin-top: 10px; }
.xd .xd-scroll { position: absolute; right: 18px; bottom: calc(12px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 7px; font-size: 14px; line-height: 1; letter-spacing: .06em; pointer-events: none; transition: opacity .4s; }
.xd .xd-scroll.off { opacity: 0; }
.xd-scroll svg { width: 10px; height: 15px; animation: xd-nudge 1.8s ease-in-out infinite; }
@keyframes xd-nudge { 0%,100% { transform: translateY(-2px); } 50% { transform: translateY(2px); } }
.xd-dots { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); display: grid; gap: 7px; }
.xd-dots b { width: 5px; height: 5px; border-radius: 50%; background: rgba(110,31,43,.25); transition: background .3s, transform .3s; }
.xd-dots b.on { background: var(--wine); transform: scale(1.3); }

/* the shared calendar menu, in this design's look */
.xd .std-menu { left: 50%; top: calc(100% + 8px); translate: -50% 0; width: 210px; min-width: 0; gap: 0; text-align: center; background: var(--paper); border: 0; border-radius: 10px; padding: 12px 10px 6px;
  box-shadow: 0 14px 34px rgba(90,40,40,.22), inset 0 0 0 1px rgba(184,146,74,.5); }
.xd .std-title { font: 700 8.5px/1.3 'Cormorant Garamond', serif; letter-spacing: .28em; text-transform: uppercase; text-align: center; color: var(--wine); opacity: .8; margin: 0 0 4px; }
.xd .std-option { font: 600 16px/1.2 'Cormorant Garamond', serif; letter-spacing: 0; text-transform: none; color: var(--wine); background: none; border: 0; border-top: 1px solid rgba(184,146,74,.3); border-radius: 0; padding: 11px 6px; }
.xd .std-title + .std-option { border-top: 0; }
.xd .std-option:hover, .xd .std-option:focus-visible { background: rgba(184,146,74,.14); color: var(--wine); }

/* reply */
.xd-rsvp { padding: 64px 0 40px; text-align: center; }
.xd .xd-rsvp h2 { font-size: 54px; line-height: 1; margin: 6px 0; }
.xd .xd-lead { font-size: 16px; margin: 0 28px; }
.xd .xd-note { margin-top: 18px; }
.xd-table { position: relative; margin: 14px 0 0; }
.xd .xd-table img { width: 100%; height: auto; display: block; }
.xd-place { position: absolute; left: 40%; top: 50.5%; width: 36%; aspect-ratio: 2.6; transform: translate(-50%, -50%) rotate(-3deg); background: var(--paper);
  border-radius: 3px; box-shadow: 0 6px 12px rgba(90,40,40,.2), inset 0 0 0 1px rgba(184,146,74,.6), inset 0 0 0 4px var(--paper), inset 0 0 0 5px rgba(184,146,74,.35);
  display: flex; align-items: center; justify-content: center; padding: 0 8px; overflow: hidden; }
.xd-place::after { content: ''; position: absolute; left: 6%; right: 6%; bottom: -1px; height: 6px; background: linear-gradient(rgba(150,110,90,0), rgba(150,110,90,.12)); }
.xd-place span { font-family: 'Pinyon Script', cursive; font-weight: 400; font-size: clamp(17px, 5.4vw, 24px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; padding: 0 4px; }
.xd-place span.ph { opacity: .35; }
.xd-field { display: block; margin: 24px 34px 0; }
.xd-field span { display: block; margin-bottom: 4px; }
.xd .xd-field input { width: 100%; border: 0; border-bottom: 1px solid rgba(110,31,43,.4); background: transparent; text-align: center; color: var(--wine);
  font: 600 19px 'Cormorant Garamond', serif; padding: 8px 4px; outline: none; border-radius: 0; }
.xd .xd-field input:focus { border-bottom-color: var(--wine); box-shadow: 0 1px 0 var(--wine); }
.xd .xd-field input::placeholder { color: rgba(110,31,43,.35); }
.xd .xd-err { font-size: 14px; margin: 0 28px; }
.xd .xd-err.on { margin-top: 8px; }
.xd-q { margin-top: 22px; }
.xd-glasses { position: relative; display: flex; justify-content: center; align-items: flex-end; gap: 4px; margin-top: 4px; height: 180px; }
.xd-gl { width: 110px; border: 0; background: none; padding: 0; cursor: pointer; transition: transform .5s cubic-bezier(.3,1.4,.5,1), opacity .35s, filter .35s; }
.xd .xd-gl img { width: 100%; height: auto; display: block; mix-blend-mode: multiply; pointer-events: none; }
.xd-gl.off { opacity: .28; filter: grayscale(.8); }
.xd-glasses.clink .xd-gl.l { transform: translateX(16px) rotate(14deg); }
.xd-glasses.clink .xd-gl.r { transform: translateX(-16px) rotate(-14deg); }
.xd-glasses.clink.solo .xd-gl.l { transform: rotate(-8deg) translateY(-8px); }
.xd-glasses.clink.solo .xd-gl.r { transform: none; }
.xd-count { display: flex; align-items: center; justify-content: center; gap: 14px; font-size: 16px; margin-top: 6px; }
.xd-count b { font-weight: 700; }
.xd .xd-count button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid rgba(110,31,43,.45); background: none; font-size: 20px; line-height: 1; cursor: pointer; }
.xd .xd-count button:disabled { opacity: .3; cursor: default; }
.xd-actions { margin-top: 20px; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.xd .xd-actions .xd-btn { font-size: 11px; padding: 15px 26px; }
.xd .xd-link { background: none; border: 0; font-size: 15px; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; opacity: .8; padding: 4px 8px; }
.xd-spark { position: absolute; left: 50%; top: 30px; width: 6px; height: 6px; border-radius: 50%; background: #E9C77A; box-shadow: 0 0 6px #F3D28A; pointer-events: none; }
.xd-thanks { padding: 18px 28px 0; animation: xd-rise .7s ease both; }
.xd .xd-thanks .xd-big { font-size: clamp(34px, 10.4vw, 44px); line-height: 1.05; margin: 4px 0 8px; white-space: nowrap; }
.xd .xd-thanks-t { font-size: 16px; margin: 0 0 14px; }
@keyframes xd-rise { from { opacity: 0; transform: translateY(14px); } }

/* ending */
.xd-end { position: relative; overflow: hidden; text-align: center; padding: 70px 0 calc(40px + env(safe-area-inset-bottom)); }
.xd .xd-end-h { font-size: clamp(44px, 13.5vw, 56px); line-height: 1; margin: 10px 0 6px; }
.xd-js .xd-reveal { opacity: 0; transform: translateY(18px); transition: opacity .9s ease, transform .9s ease; }
.xd-js .xd-reveal[data-in] { opacity: 1; transform: none; }

@media (prefers-reduced-motion: reduce) {
  .xd *, .xd *::before, .xd *::after { animation: none !important; }
  .xd-gate.opening .xd-zoom { transition: none; transform: none; }
  .xd-js .xd-reveal { transform: none; }
  .xd-gl { transition: opacity .35s; }
}
`;
