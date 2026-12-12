"use client";
/* eslint-disable @next/next/no-img-element -- every <img> here is fixed,
   pre-sized template artwork or a customer photo, placed like the siblings do. */

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { Invite } from "@/lib/types";
import { parseWallClock, wallClockDate } from "@/lib/calendar";
import { MAX_RSVP_MESSAGE_LENGTH, type InviteGuest } from "@/lib/guestRules";
import { useHydrated } from "@/lib/useHydrated";
import { GuestWelcome, RsvpByInvitationNote, RsvpNameField, replySummary, useGuestRsvp } from "./guestRsvp";

// Ink Bloom Wedding — cloned from the owner's Canva site
// (apresmidi.my.canva.site/dahctqpr900): flat pink/yellow/green blocks, black
// ink drawings and dry-brush headings. Positions, sizes, rotations and colours
// are the source's own, in its two layouts: a 1366-unit canvas on wide screens
// and a 393-unit one on phones (--d* / --m* below). The drawings are the
// source's own artwork (public/templates/wedding-ink-bloom/, exported by the
// owner and split into one file each).
//
// Changed from the source, as the owner asked: the schedule became a countdown,
// the contact block became the RSVP form, and the kids, gift registry and
// contact details are gone. On phones the source only shrinks its whole desktop
// hero (8px text); here it's restacked so it can be read.
//
// Fonts — Canva's are paid and not on Google Fonts, so free stand-ins:
//   Six Hands Chalk -> Hurricane, roughened by an SVG filter for the dry brush
//   Roca One        -> Fraunces with its SOFT axis at 100
// --k scales Hurricane so each heading is as wide as in Six Hands Chalk.

const A = "/templates/wedding-ink-bloom";

// Fraunces with the axes this design needs. Loaded here rather than in
// app/layout.tsx because it would replace the plain Fraunces that Cream & Pink
// Birthday uses and change how that design looks.
const FRAUNCES =
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT,WONK@9..144,300..700,0..100,0..1&display=swap";

type Box = [left: number, top: number, width: number, height?: number, rotate?: number];

// A box on both canvases, as the CSS variables .ib-e reads.
function at(desktop: Box, phone: Box, more: Record<string, number> = {}): CSSProperties {
  const vars: Record<string, number> = { ...more };
  const add = (prefix: string, b: Box) =>
    (["l", "t", "w", "h", "r"] as const).forEach((key, i) => {
      const value = b[i];
      if (value !== undefined) vars[`--${prefix}${key}`] = value;
    });
  add("d", desktop);
  add("m", phone);
  return vars as CSSProperties;
}

// A font size and line height on both canvases.
const type = (size: number, line: number, mSize: number, mLine: number, k?: number): Record<string, number> => ({
  "--df": size,
  "--dlh": line,
  "--mf": mSize,
  "--mlh": mLine,
  ...(k ? { "--k": k } : {}),
});

// Scroll reveal: the same IntersectionObserver idiom as the other templates.
// Hidden only once the page's JavaScript runs (.ib-js), so the invitation
// never stays invisible without it.
function Rv({
  className = "",
  style,
  delay = 0,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  delay?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`ib-rv${inView ? " in" : ""}${className ? ` ${className}` : ""}`}
      style={{ ...style, ...(delay ? { transitionDelay: `${delay}ms` } : {}) }}
    >
      {children}
    </div>
  );
}

// One drawing. The wrapper is placed (and revealed); the drawing inside it
// does the two-pose wiggle: `tilt` degrees either way around `pivot`.
function Art({
  file,
  style,
  className = "ib-e",
  tilt,
  pivot,
  offset,
  delay,
}: {
  file: string;
  style?: CSSProperties;
  className?: string;
  tilt: number;
  pivot?: string;
  // Seconds into the cycle, so neighbours don't all jump together.
  offset?: number;
  delay?: number;
}) {
  const wiggle = {
    "--w": `${tilt}deg`,
    ...(pivot ? { "--p": pivot } : {}),
    ...(offset ? { "--o": `${-offset}s` } : {}),
  } as CSSProperties;
  return (
    <Rv className={className} style={style} delay={delay}>
      <img src={`${A}/${file}.svg`} alt="" className="ib-wiggle" style={wiggle} />
    </Rv>
  );
}

function Photo({ url, alt }: { url: string | undefined; alt: string }) {
  return url ? <img src={url} alt={alt} className="ib-photo-img" /> : <div className="ib-photo-empty">No photo yet</div>;
}

// The hero's headline. Short names share one line above "said “I do!”"; longer
// ones take a line each, as in the source. Either way the type shrinks to fit
// the space beside the cake (the sizes were set for 11 and 13 characters).
function headline(names: string): { lines: string[]; size: number; mSize: number; three: boolean } {
  const parts = names.split(/\s*(?:&|\band\b|\+)\s*/i).filter(Boolean);
  if (parts.length < 2 || names.length <= 13) {
    const scale = Math.min(1, 11 / Math.max(names.length, 1));
    return { lines: [names], size: 140 * scale, mSize: 66 * scale, three: false };
  }
  const lines = [parts[0], `& ${parts.slice(1).join(" & ")}`];
  const scale = Math.min(1, 13 / Math.max(...lines.map((line) => line.length)));
  return { lines, size: 122.67 * scale, mSize: 56 * scale, three: true };
}

// The current second, shared by everything that reads it; null on the server
// and during hydration, so both render the same (as in RibbonCountdown).
function subscribeToClock(onTick: () => void) {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}
const currentSecond = () => Math.floor(Date.now() / 1000);
const noTimeOnServer = () => null;
const pad2 = (n: number) => String(n).padStart(2, "0");

function Countdown({ eventDate }: { eventDate: string | null }) {
  const now = useSyncExternalStore(subscribeToClock, currentSecond, noTimeOnServer);
  const t = parseWallClock(eventDate);
  if (!t) return null;
  // The host's typed time on the guest's own clock. See parseWallClock.
  const target = new Date(t.year, t.month - 1, t.day, t.hour, t.minute).getTime();
  if (Number.isNaN(target)) return null;
  const left = now === null ? null : Math.max(0, Math.floor(target / 1000) - now);

  if (left === 0 && now !== null) {
    const dayOver = now * 1000 >= new Date(t.year, t.month - 1, t.day + 1).getTime();
    return (
      <section className="ib-sec ib-count ib-count-over">
        <h2 className="ib-script">{dayOver ? "We said “I do!”" : "Today’s the day!"}</h2>
      </section>
    );
  }

  const days = left === null ? null : Math.floor(left / 86400);
  const hours = left === null ? null : Math.floor(left / 3600) % 24;
  const minutes = left === null ? null : Math.floor(left / 60) % 60;
  const units: [string, string][] = [
    ["Days", days === null ? "–" : String(days)],
    ["Hours", hours === null ? "–" : pad2(hours)],
    ["Minutes", minutes === null ? "–" : pad2(minutes)],
    ["Seconds", left === null ? "–" : pad2(left % 60)],
  ];
  // Only changes once a minute, so a screen reader isn't re-read every second.
  const spoken =
    left === null
      ? "Countdown to the wedding"
      : `Countdown to the wedding: ${days} days, ${hours} hours and ${minutes} minutes to go`;

  return (
    <section className="ib-sec ib-count" aria-label={spoken}>
      <h2 className="ib-script ib-count-title" aria-hidden="true">
        Counting down <br className="ib-mb" />
        to forever
      </h2>
      <ul className="ib-units" aria-hidden="true">
        {units.map(([label, value], i) => (
          <li key={label}>
            <Rv delay={i * 60}>
              <span className="ib-frame">
                <img
                  src={`${A}/frame.svg`}
                  alt=""
                  className="ib-wiggle"
                  style={{ "--w": "1.3deg", "--p": "50% 50%", "--o": i % 2 ? "-0.5s" : "0s" } as CSSProperties}
                />
                <b className={`ib-num ib-script ib-fine${value.length > 3 ? " ib-num-long" : ""}`}>{value}</b>
              </span>
              <span className="ib-unit-label">{label}</span>
            </Rv>
          </li>
        ))}
      </ul>
    </section>
  );
}

// RSVP, in place of the source's contact block. The guest is known from their
// personal link, so there's no name field; the shared logic (save, change my
// reply) is useGuestRsvp in ./guestRsvp. On the general link, and once replies
// have closed, it just says so.
function InkRsvp({ guest }: { guest: InviteGuest | null }) {
  const rsvp = useGuestRsvp(guest);

  return (
    <section id="rsvp" className="ib-sec ib-rsvp">
      <header className="ib-band">
        <img
          src={`${A}/badge.svg`}
          alt=""
          className="ib-badge ib-wiggle"
          style={{ "--w": "9deg", "--p": "50% 50%" } as CSSProperties}
        />
        <h2 className="ib-band-title">
          We&rsquo;d love to know <br />
          if you can make it.
        </h2>
      </header>

      <div className="ib-rsvp-body">
        <div className="ib-rsvp-main">
          <p className="ib-rsvp-title">
            <span className="ib-script">Will you be there?</span>
          </p>

          {!guest || rsvp.closedNoReply ? (
            <RsvpByInvitationNote className="ib-rsvp-note" closed={Boolean(guest)} />
          ) : !rsvp.showForm && rsvp.saved ? (
            <div className="ib-done" role="status">
              <p className="ib-script ib-done-title">
                {rsvp.saved.attending ? `Yay${rsvp.toName}!` : `We'll miss you${rsvp.toName}.`}
              </p>
              <p className="ib-rsvp-note">
                {rsvp.saved.attending ? "We can't wait to celebrate with you." : "Thank you for letting us know."}{" "}
                {replySummary(rsvp.saved)}
              </p>
              {rsvp.canChange && (
                <button type="button" className="ib-link" onClick={rsvp.edit}>
                  Change my reply
                </button>
              )}
            </div>
          ) : (
            <form className="ib-form" onSubmit={rsvp.submit}>
              <RsvpNameField rsvp={rsvp} plain className="ib-name" labelClassName="ib-label" />
              <div className="ib-choices" role="group" aria-label="Will you be there?">
                {(
                  [
                    [true, "Joyfully accepts"],
                    [false, "Regretfully declines"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    className="ib-choice"
                    aria-pressed={rsvp.attending === value}
                    onClick={() => rsvp.setAttending(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {rsvp.attending && rsvp.maxGuests > 1 && (
                <div className="ib-count-field">
                  <span className="ib-label" id="ib-count-label">
                    Guests, you included{rsvp.showCountLimit && <> <small>(up to {rsvp.maxGuests})</small></>}
                  </span>
                  <div className="ib-stepper" role="group" aria-labelledby="ib-count-label">
                    <button
                      type="button"
                      aria-label="One guest fewer"
                      disabled={rsvp.guestCount <= 1}
                      onClick={() => rsvp.setGuestCount(rsvp.guestCount - 1)}
                    >
                      −
                    </button>
                    <output aria-live="polite">{rsvp.guestCount}</output>
                    <button
                      type="button"
                      aria-label="One guest more"
                      disabled={rsvp.guestCount >= rsvp.maxGuests}
                      onClick={() => rsvp.setGuestCount(rsvp.guestCount + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <label className="ib-label" htmlFor="ib-note">
                A note for the couple <small>(optional)</small>
              </label>
              <textarea
                id="ib-note"
                rows={3}
                maxLength={MAX_RSVP_MESSAGE_LENGTH}
                value={rsvp.message}
                onChange={(e) => rsvp.setMessage(e.target.value)}
              />

              {rsvp.error && (
                <p className="ib-error" role="alert">
                  {rsvp.error}
                </p>
              )}
              <button type="submit" className="ib-send" disabled={rsvp.loading || !rsvp.ready}>
                {rsvp.loading ? "Sending…" : rsvp.changing ? "Update my reply" : "Send reply"}
              </button>
              {rsvp.changing && (
                <button type="button" className="ib-link" onClick={rsvp.cancelEdit}>
                  Keep my earlier reply
                </button>
              )}
            </form>
          )}
        </div>
        <Art file="daisies" className="ib-daisies" tilt={1.5} pivot="47% 100%" />
      </div>
    </section>
  );
}

export default function WeddingInkBloom({ invite, guest = null }: { invite: Invite; guest?: InviteGuest | null }) {
  const hydrated = useHydrated();
  const names = invite.host_names;
  const title = headline(names);

  const eventDate = wallClockDate(invite.event_date);
  const date = eventDate?.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const time = eventDate?.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const venue = invite.venue_name?.trim().replace(/\.$/, "") || null;

  return (
    <div className={`ib${hydrated ? " ib-js" : ""}`}>
      <link rel="stylesheet" href={FRAUNCES} precedence="default" />
      <style>{CSS}</style>
      {/* The dry-brush edge on the script headings; gentler for smaller type. */}
      <svg width="0" height="0" className="ib-defs" aria-hidden="true">
        <filter id="ib-rough" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".09 .16" numOctaves="3" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ib-rough-m" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".14 .22" numOctaves="3" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="ib-rough-s" x="-5%" y="-20%" width="110%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency=".14 .22" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      {/* A guest's personal invitation opens with their name and seats. */}
      <GuestWelcome guest={guest} className="ib-welcome" parts={{ dear: "ib-welcome-dear", seats: "ib-welcome-seats" }} />

      {/* ---------- Hero ---------- */}
      <section className="ib-sec ib-hero">
        <Art file="ribbon" style={at([605.69, 22.47, 733.73, 723.05], [92, 14, 290, 286])} tilt={0.7} pivot="100% 0" offset={0.25} />
        <div className={`ib-hero-copy${title.three ? " ib-hero-three" : ""}`}>
          <h1
            className="ib-script ib-hero-title"
            style={
              type(
                title.size,
                title.size * (title.three ? 1.092 : 1.143),
                title.mSize,
                title.mSize * (title.three ? 1.09 : 1.18)
              ) as CSSProperties
            }
          >
            <span className="ib-rot">
              {title.lines.map((line) => (
                <span key={line} className="ib-line">
                  {line}{" "}
                </span>
              ))}
              <span className="ib-line">said “I do!”</span>
            </span>
          </h1>
          <p className="ib-when">
            {date ? (
              <>
                Celebrate our union with us on {date} at {time}
                {venue ? ", " : "."}
                {venue && <br className="ib-dk" />}
              </>
            ) : (
              <>Date coming soon{venue ? " · " : ""}</>
            )}
            {venue && `${venue}.`}
          </p>
          <a href="#rsvp" className="ib-btn">
            RSVP
          </a>
        </div>
        <Art file="cake" className="ib-cake" tilt={1.2} delay={80} />
      </section>

      {/* ---------- Photo 1 and the tulip ---------- */}
      <section className="ib-sec ib-couple">
        <div className="ib-e ib-photo" style={at([0, 0, 683, 768], [15.72, 0, 361.56, 406.556])}>
          <Photo url={invite.photo_urls?.[0]} alt={names} />
        </div>
        <Art file="tulip" style={at([807.99, 225.26, 532.44, 572.51], [62.23, 509.87, 315.05, 338.76])} tilt={1.5} pivot="58% 100%" />
        <h2
          className="ib-e ib-script"
          style={at([735.67, 72, 521.5, undefined, -2.102], [19.44, 419, 308.6, undefined, -2.102], type(103.998, 114, 61.54, 67.5, 1.34))}
        >
          <span className="ib-rot">It’s the start of forever with you</span>
        </h2>
      </section>

      {/* ---------- Their note to the guests ---------- */}
      <section className="ib-sec ib-story">
        <div className="ib-story-copy">
          <h2 className="ib-script ib-story-title">The Biggest Party of Our Lives</h2>
          {invite.guest_message && <p className="ib-story-text">{invite.guest_message}</p>}
        </div>
        {/* Wide screens place the pair on the section; phones, under the text. */}
        <div className="ib-story-art">
          <Art file="bloom" style={at([877.25, 331.27, 411.95, 462.87], [66.34, 175, 295.98, 332.56])} tilt={1.4} pivot="20% 100%" offset={0.5} />
          <Art file="doves" style={at([829.82, 87.76, 457.18, 249.54, -13.683], [32.26, 0, 328.47, 179.29, -13.683])} tilt={2.2} pivot="50% 50%" delay={80} />
        </div>
      </section>

      {/* ---------- Reception ---------- */}
      <section className="ib-sec ib-reception">
        <div className="ib-e ib-mark" style={at([684.2, 76.8, 357.7, 90.2], [192.3, 61.56, 185, 46.65])} />
        <h2 className="ib-script ib-reception-title">About the Reception</h2>
        <div className="ib-cols">
          <div className="ib-col">
            <Art file="venue" className="ib-icon ib-icon-venue" tilt={1.5} />
            <h3 className="ib-script ib-fine ib-col-title">Venue</h3>
            <p className="ib-col-text">{venue ? `We’ll be celebrating at ${venue}.` : "Venue coming soon"}</p>
            {invite.venue_map_url && (
              <a href={invite.venue_map_url} target="_blank" rel="noopener noreferrer" className="ib-map">
                Open the map
              </a>
            )}
          </div>
          {invite.dress_code && (
            <div className="ib-col">
              <Art file="attire" className="ib-icon ib-icon-attire" tilt={4} offset={0.5} delay={80} />
              <h3 className="ib-script ib-fine ib-col-title">Attire</h3>
              <p className="ib-col-text">{invite.dress_code}</p>
            </div>
          )}
        </div>
      </section>

      <Countdown eventDate={invite.event_date} />

      {/* ---------- Photo 2 ---------- */}
      <section className="ib-sec ib-photo ib-photo-wide">
        <Photo url={invite.photo_urls?.[1]} alt={names} />
      </section>

      <InkRsvp guest={guest} />
    </div>
  );
}

const CSS = `
.ib {
  container-type: inline-size; overflow-x: clip; background: #faf5eb; color: #000;
  font-family: 'Fraunces', serif; font-variation-settings: "SOFT" 100, "WONK" 0;
  -webkit-font-smoothing: antialiased;
}
.ib *, .ib *::before, .ib *::after { box-sizing: border-box; }
:where(.ib) :where(h1, h2, h3, p, ul) { margin: 0; padding: 0; font-weight: inherit; }
html:has(.ib) { scroll-behavior: smooth; }
.ib-defs { position: absolute; }

/* One canvas unit: 1366 across the page, or 393 across a phone. */
.ib-sec, .ib-welcome { --u: calc(100cqw / 1366); position: relative; }
.ib-sec { overflow: hidden; }
.ib-e {
  position: absolute; rotate: calc(var(--dr, 0) * 1deg);
  left: calc(var(--u) * var(--dl)); top: calc(var(--u) * var(--dt));
  width: calc(var(--u) * var(--dw)); height: calc(var(--u) * var(--dh));
}

/* ---------- Type ---------- */
.ib-script {
  --k: 1.2; font-family: 'Hurricane', 'Brush Script MT', 'Snell Roundhand', cursive; font-weight: 400; filter: url(#ib-rough);
  font-size: calc(var(--u) * var(--df) * var(--k)); line-height: calc(var(--u) * var(--dlh));
}
h2.ib-e.ib-script { height: auto; rotate: none; }
.ib-fine { filter: url(#ib-rough-s); }
/* The rough filter runs outside the rotation, or the letters go soft. */
.ib-rot { display: block; rotate: -2.102deg; }
.ib-line { display: block; white-space: nowrap; }
.ib-mb { display: none; }

/* ---------- Motion ---------- */
/* Two-pose wiggle: each drawing jumps between a left and a right tilt, with
   nothing in between, like a two-frame flipbook. Animating a plain variable
   (not rotate itself) keeps the drawings off the compositor, so every pose is
   drawn as sharp vector instead of a stretched bitmap. */
@keyframes ib-wiggle { 0%, 49.99% { --pose: -1; } 50%, 100% { --pose: 1; } }
.ib-wiggle {
  transform-origin: var(--p, 50% 100%); rotate: calc(var(--w) * var(--pose, 0));
  animation: ib-wiggle 1s steps(1, end) var(--o, 0s) infinite;
}
.ib-rv > .ib-wiggle { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ib-js .ib-rv { opacity: 0; translate: 0 18px; transition: opacity 0.6s cubic-bezier(0.23, 1, 0.32, 1), translate 0.6s cubic-bezier(0.23, 1, 0.32, 1); }
.ib-js .ib-rv.in { opacity: 1; translate: none; }

/* ---------- A guest's welcome ---------- */
.ib-welcome { background: #fae367; padding: calc(var(--u) * 30 + 12px) 20px; text-align: center; }
.ib-welcome-dear { font-family: 'Hurricane', 'Brush Script MT', 'Snell Roundhand', cursive; font-size: clamp(38px, 5vw, 62px); line-height: 1.1; overflow-wrap: anywhere; }
.ib-welcome-seats { margin-top: 4px; font-size: clamp(15px, 1.5vw, 19px); line-height: 1.45; font-weight: 300; }

/* ---------- Photos ---------- */
.ib-photo { background: #e9e2d6; overflow: hidden; }
.ib-photo-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.ib-photo-empty { position: absolute; inset: 0; display: grid; place-items: center; font-size: 16px; color: rgba(0, 0, 0, 0.55); }
.ib-photo-wide { height: calc(var(--u) * 768); }

/* ---------- Hero ---------- */
.ib-hero { background: #ffd5c9; min-height: calc(var(--u) * 768); }
.ib-hero-copy {
  position: relative; display: flex; flex-direction: column; align-items: flex-start;
  width: calc(var(--u) * 860); margin-left: calc(var(--u) * 84.4); padding: calc(var(--u) * 142) 0 calc(var(--u) * 70);
}
.ib-hero-three { padding-top: calc(var(--u) * 94); }
.ib-hero-title { width: calc(var(--u) * 762); }
/* The same tilt point as the source's 762-wide box. */
.ib-hero-title .ib-rot { width: max-content; min-width: 100%; }
.ib-when { width: calc(var(--u) * 740); margin-top: calc(var(--u) * 56); font-size: calc(var(--u) * 24); line-height: calc(var(--u) * 33); font-weight: 300; overflow-wrap: anywhere; }
.ib-btn {
  display: grid; place-items: center; width: calc(var(--u) * 191.4); height: calc(var(--u) * 67.7); min-height: 34px; min-width: 96px;
  margin-top: calc(var(--u) * 36); background: #ff877d; color: #faf5eb; text-decoration: none;
  font-size: max(14px, calc(var(--u) * 28)); line-height: 1; transition: scale 140ms cubic-bezier(0.23, 1, 0.32, 1);
}
.ib-btn:active { scale: 0.97; }
.ib-cake { position: absolute; left: calc(var(--u) * 873.93); top: calc(var(--u) * 135.41); width: calc(var(--u) * 362.63); height: calc(var(--u) * 594.03); }

/* ---------- Photo 1 and the tulip ---------- */
.ib-couple { background: #fae367; height: calc(var(--u) * 768); }

/* ---------- Note ---------- */
.ib-story { background: #dfed96; height: calc(var(--u) * 768); }
.ib-story-copy { display: flex; flex-direction: column; justify-content: center; height: 100%; width: calc(var(--u) * 580); margin-left: calc(var(--u) * 116.5); }
.ib-story-title { --k: 1.24; --df: 106.667; --dlh: 122; --mf: 68.31; --mlh: 78.1; }
.ib-story-text { margin-top: calc(var(--u) * 10); font-size: calc(var(--u) * 21.333); line-height: calc(var(--u) * 29); font-weight: 300; overflow-wrap: anywhere; }

/* ---------- Reception ---------- */
.ib-reception { background: #faf5eb; min-height: calc(var(--u) * 768); padding: calc(var(--u) * 57) 0 calc(var(--u) * 100); }
.ib-reception-title { --k: 1.34; --df: 96.1; --dlh: 123; --mf: 49.71; --mlh: 54; position: relative; text-align: center; white-space: nowrap; }
.ib-mark { background: #ffd5c9; }
.ib-cols { display: flex; justify-content: center; gap: calc(var(--u) * 166); margin-top: calc(var(--u) * 88.5); }
.ib-col { display: flex; flex-direction: column; align-items: center; width: calc(var(--u) * 333.67); text-align: center; }
.ib-icon { position: relative; }
.ib-icon-venue { width: calc(var(--u) * 152.9); height: calc(var(--u) * 153.8); }
.ib-icon-attire { width: calc(var(--u) * 144.23); height: calc(var(--u) * 143.33); margin: calc(var(--u) * 5) 0; }
.ib-col-title { --df: 53.333; --dlh: 74; --mf: 42.75; --mlh: 59.3; margin-top: calc(var(--u) * 21.5); }
.ib-col-text, .ib-map { font-size: calc(var(--u) * 20); line-height: calc(var(--u) * 28); overflow-wrap: anywhere; }
.ib-col-text { font-weight: 300; }
.ib-map { color: inherit; font-weight: 650; text-decoration: underline; text-underline-offset: 3px; }

/* ---------- Countdown ---------- */
.ib-count { background: #fff0a0; min-height: calc(var(--u) * 768); padding: calc(var(--u) * 104) 0 calc(var(--u) * 90); }
.ib-count-title { --df: 106.667; --dlh: 116; --mf: 64; --mlh: 76; text-align: center; }
.ib-units { list-style: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(var(--u) * 56); width: calc(var(--u) * 1128); margin: calc(var(--u) * 80) auto 0; }
.ib-frame { position: relative; display: block; aspect-ratio: 279.14 / 282.44; }
/* the source's black square, in its own proportions inside the frame */
.ib-frame::before { content: ""; position: absolute; left: 9.05%; top: 9.21%; width: 81.9%; height: 81.58%; background: #000; border-radius: calc(var(--u) * 10); }
.ib-frame img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ib-num.ib-script { position: absolute; inset: 9%; display: grid; place-items: center; padding-right: 4%; color: #faf5eb; font-size: calc(var(--u) * 112); line-height: 1; }
.ib-num-long.ib-script { font-size: calc(var(--u) * 86); }
.ib-unit-label { display: block; margin-top: calc(var(--u) * 14); text-align: center; font-size: calc(var(--u) * 24); line-height: 1.3; font-weight: 650; }
.ib-count-over { display: grid; place-items: center; padding: 0; min-height: calc(var(--u) * 560); --df: 150; --dlh: 160; --mf: 72; --mlh: 84; text-align: center; }

/* ---------- RSVP ---------- */
.ib-rsvp { background: #faf5eb; }
.ib-band { display: flex; align-items: center; gap: calc(var(--u) * 40); padding: calc(var(--u) * 64) calc(var(--u) * 76.8); background: #dfed96; }
.ib-badge { display: block; width: calc(var(--u) * 93.24); height: calc(var(--u) * 98.79); }
.ib-band-title { font-size: calc(var(--u) * 41.333); line-height: 1; font-weight: 650; }
.ib-rsvp-body { position: relative; min-height: calc(var(--u) * 560); padding: calc(var(--u) * 54) calc(var(--u) * 91) calc(var(--u) * 72); }
.ib-rsvp-main { width: calc(var(--u) * 660); max-width: 100%; font-size: max(16px, calc(var(--u) * 20)); line-height: 1.45; }
.ib-rsvp-title { position: relative; width: max-content; max-width: 100%; margin: 0 0 calc(var(--u) * 34) calc(var(--u) * -13); padding: 0 calc(var(--u) * 26) 0 calc(var(--u) * 13); }
.ib-rsvp-title::before { content: ""; position: absolute; inset: 6% 0 2%; background: #fae367; rotate: -1.777deg; }
.ib-rsvp-title .ib-script { position: relative; display: block; white-space: nowrap; font-size: calc(var(--u) * 100); line-height: calc(var(--u) * 111); }
.ib-rsvp-note { max-width: 34em; font-weight: 300; }
.ib-form { display: grid; gap: calc(var(--u) * 14 + 4px); justify-items: start; }
.ib-choices { display: flex; flex-wrap: wrap; gap: 14px; }
.ib-rsvp-main button { min-height: 48px; border: 0; border-radius: 0; font: inherit; font-variation-settings: inherit; color: #000; cursor: pointer; transition: scale 140ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms ease; }
.ib-rsvp-main button:active:not(:disabled) { scale: 0.97; }
.ib-rsvp-main .ib-choice { padding: 10px 22px; background: #fff0a0; font-weight: 650; rotate: -1.1deg; }
.ib-rsvp-main .ib-choice + .ib-choice { background: #dfed96; rotate: 0.9deg; }
.ib-rsvp-main .ib-choice[aria-pressed="true"] { background: #ff877d; }
.ib-label { font-weight: 650; }
.ib-label small { font-size: 0.85em; font-weight: 300; }
.ib-count-field { display: grid; gap: 8px; }
.ib-stepper { display: flex; align-items: center; gap: 6px; }
.ib-rsvp-main .ib-stepper button { width: 48px; background: #ffd5c9; font-size: 24px; line-height: 1; }
.ib-rsvp-main .ib-stepper button:disabled { opacity: 0.4; cursor: default; }
.ib-stepper output { min-width: 52px; text-align: center; font-size: 24px; font-weight: 650; }
.ib-name { display: grid; gap: calc(var(--u) * 14 + 4px); width: 100%; }
.ib-form textarea, .ib-name input { width: 100%; padding: 10px 14px; border: 2px solid #000; border-radius: 0; background: #fff; font: inherit; font-size: max(16px, 1em); color: #000; resize: vertical; }
.ib-error { color: #a3180c; font-weight: 650; }
.ib-rsvp-main .ib-send { padding: 10px 40px; background: #ff877d; font-weight: 650; }
.ib-rsvp-main .ib-send:disabled { opacity: 0.6; cursor: default; }
.ib-done { display: grid; gap: 12px; justify-items: start; }
.ib-done-title.ib-script { font-size: calc(var(--u) * 84); line-height: 1.1; overflow-wrap: anywhere; }
.ib-rsvp-main .ib-link { padding: 0; background: none; text-decoration: underline; text-underline-offset: 4px; }
.ib-rsvp-main :focus-visible, .ib-btn:focus-visible, .ib-map:focus-visible { outline: 3px solid #000; outline-offset: 3px; }
.ib-daisies { position: absolute; right: calc(var(--u) * 96); bottom: calc(var(--u) * -40); width: calc(var(--u) * 433.76); height: calc(var(--u) * 492.9); }

@media (hover: hover) and (pointer: fine) {
  .ib-rsvp-main button:not(:disabled):not(.ib-link):hover, .ib-btn:hover { scale: 1.03; }
  .ib-rsvp-main button:not(:disabled):active, .ib-btn:active { scale: 0.97; }
}

@container (max-width: 1000px) { .ib-script:not(.ib-fine) { filter: url(#ib-rough-m); } }

/* ---------- Phones ---------- */
@container (max-width: 640px) {
  .ib-sec, .ib-welcome { --u: calc(100cqw / 393); }
  .ib-e {
    rotate: calc(var(--mr, 0) * 1deg);
    left: calc(var(--u) * var(--ml)); top: calc(var(--u) * var(--mt));
    width: calc(var(--u) * var(--mw)); height: calc(var(--u) * var(--mh));
  }
  .ib-script { font-size: calc(var(--u) * var(--mf) * var(--k)); line-height: calc(var(--u) * var(--mlh)); }
  .ib-mb { display: inline; }
  .ib-dk { display: none; }

  .ib-hero { min-height: 0; padding-bottom: calc(var(--u) * 29); }
  .ib-hero-copy { width: auto; margin: 0 calc(var(--u) * 16); padding: calc(var(--u) * 86) 0 0; }
  .ib-hero-three { padding-top: calc(var(--u) * 83); }
  .ib-hero-title { width: calc(var(--u) * 352); }
  .ib-when { width: calc(var(--u) * 322); margin-top: calc(var(--u) * 20); font-size: calc(var(--u) * 16.5); line-height: calc(var(--u) * 23); }
  .ib-btn { width: calc(var(--u) * 122); height: calc(var(--u) * 44); min-height: 44px; margin-top: calc(var(--u) * 20); font-size: calc(var(--u) * 18); }
  .ib-cake { position: relative; left: auto; top: auto; width: calc(var(--u) * 191); height: calc(var(--u) * 313); margin: calc(var(--u) * 22) auto 0; }

  .ib-couple { height: calc(var(--u) * 831); }

  .ib-story { height: auto; padding: calc(var(--u) * 53) 0 0; }
  .ib-story-copy { display: block; height: auto; width: calc(var(--u) * 360); margin-left: calc(var(--u) * 15.72); }
  .ib-story-text { width: calc(var(--u) * 352); margin-top: calc(var(--u) * 8); font-size: calc(var(--u) * 15.5); line-height: calc(var(--u) * 21.5); }
  .ib-story-art { position: relative; height: calc(var(--u) * 489); margin-top: calc(var(--u) * 48); }

  .ib-reception { min-height: 0; padding: calc(var(--u) * 53) 0 calc(var(--u) * 62); }
  .ib-cols { flex-direction: column; align-items: center; gap: calc(var(--u) * 34); margin-top: calc(var(--u) * 36); }
  .ib-col { width: calc(var(--u) * 275); }
  .ib-icon-venue { width: calc(var(--u) * 122.56); height: calc(var(--u) * 123.28); }
  .ib-icon-attire { width: calc(var(--u) * 115.6); height: calc(var(--u) * 114.9); margin: 0; }
  .ib-col-title { margin-top: calc(var(--u) * 10); }
  .ib-col-text, .ib-map { font-size: calc(var(--u) * 16.03); line-height: calc(var(--u) * 22.4); }

  .ib-count { min-height: 0; padding: calc(var(--u) * 62) 0 calc(var(--u) * 52); }
  .ib-units { grid-template-columns: repeat(2, 1fr); gap: calc(var(--u) * 24) calc(var(--u) * 21); width: calc(var(--u) * 333); margin-top: calc(var(--u) * 22); }
  .ib-num.ib-script { font-size: calc(var(--u) * 76); }
  .ib-num-long.ib-script { font-size: calc(var(--u) * 56); }
  .ib-unit-label { margin-top: calc(var(--u) * 6); font-size: calc(var(--u) * 17); }
  .ib-count-over { min-height: calc(var(--u) * 320); padding: 0; }

  .ib-photo-wide { height: calc(var(--u) * 220.955); }

  .ib-band { display: block; padding: calc(var(--u) * 50) calc(var(--u) * 31.44) calc(var(--u) * 44); }
  .ib-badge { width: calc(var(--u) * 74.73); height: calc(var(--u) * 79.19); margin-bottom: calc(var(--u) * 18); }
  .ib-band-title { font-size: calc(var(--u) * 33.13); }
  .ib-rsvp-body { min-height: 0; padding: calc(var(--u) * 46) calc(var(--u) * 22) 0; }
  .ib-rsvp-main { width: auto; }
  .ib-rsvp-title { margin: 0 0 calc(var(--u) * 24) calc(var(--u) * -6); padding: 0 calc(var(--u) * 14) 0 calc(var(--u) * 6); }
  .ib-rsvp-title .ib-script { font-size: calc(var(--u) * 58); line-height: calc(var(--u) * 68); }
  .ib-choices { width: 100%; }
  .ib-rsvp-main .ib-choice { flex: 1 1 100%; }
  .ib-done-title.ib-script { font-size: calc(var(--u) * 56); }
  .ib-daisies { position: relative; right: auto; bottom: auto; width: calc(var(--u) * 260); height: calc(var(--u) * 295.4); margin: calc(var(--u) * 34) auto calc(var(--u) * -32); }
}

@media (prefers-reduced-motion: reduce) {
  html:has(.ib) { scroll-behavior: auto; }
  .ib-wiggle { animation: none; }
  .ib-js .ib-rv { translate: none; }
  .ib-btn, .ib-rsvp-main button { transition: none; }
}
`;
