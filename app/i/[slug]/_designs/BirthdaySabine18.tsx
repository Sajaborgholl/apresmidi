"use client";
/* eslint-disable @next/next/no-img-element -- every <img> here is fixed,
   pre-sized collage artwork or the host's photo, placed like the siblings do. */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Invite } from "@/lib/types";
import { wallClockDate } from "@/lib/calendar";
import { MAX_RSVP_MESSAGE_LENGTH, type InviteGuest } from "@/lib/guestRules";
import { useHydrated } from "@/lib/useHydrated";
import { RsvpByInvitationNote, RsvpNameField, useGuestRsvp } from "./guestRsvp";

// Sabine's 18th — a private, one-off design (not in the gallery, can't be
// ordered: `private` in the registry). Ported from the owner's standalone
// sabine-18-party.html: a magazine-collage invitation card and a reply card,
// each a 675 x 1200 collage on textured paper, placed in % of that grid so the
// layout keeps its shape at any size. Collage pieces are from Pinterest and
// fine for a personal invitation only, never for a design that is sold.
//
// The reply card is the shared guest RSVP (useGuestRsvp): on a guest's
// personal link they answer yes/no and leave a note, which lands on the
// dashboard; on the general link it says to use the personal link instead.

const A = "/templates/birthday-sabine-18";

// Cormorant Garamond 400–600 already comes from app/layout.tsx; this design
// also needs its bold.
const CORMORANT_BOLD = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&display=swap";

const vars = (v: Record<string, number | string>) => v as CSSProperties;

// [file, x, y, width, rotate (deg), delay (ms)] on the 675 x 1200 grid.
type Piece = [file: string, x: number, y: number, w: number, r: number, d: number];

const INVITE_PIECES: Piece[] = [
  ["28-string-lights", -48, 46, 478, -30, 0],
  ["30-pale-pink-flower", 556, 26, 82, 12, 80],
  ["19-yellow-white-flower", 578, 196, 62, 0, 140],
  ["18-blue-flower", 40, 390, 82, -8, 200],
  ["21-purple-flower", 553, 438, 62, 0, 240],
  ["23-pink-flower", 20, 614, 64, 10, 280],
  ["17-blue-flower-stem", 600, 606, 62, 8, 320],
  ["24-light-pink-lily", 600, 766, 68, 0, 360],
  ["27-pink-lily", 24, 942, 62, -6, 420],
  ["16-sketched-cake", 484, 922, 168, 0, 460],
  ["20-yellow-daisy-stem", 28, 1082, 80, 0, 500],
  ["25-orange-flower", 222, 1088, 68, -10, 530],
  ["26-sunflowers-stem", 382, 1080, 62, 0, 560],
];

const REPLY_PIECES: Piece[] = [
  ["30-pale-pink-flower", 18, 26, 96, -12, 60],
  ["18-blue-flower", 34, 392, 54, 10, 120],
  ["19-yellow-white-flower", 26, 262, 52, -8, 160],
  ["23-pink-flower", 604, 296, 62, 10, 200],
  ["21-purple-flower", 8, 560, 76, 0, 240],
  ["24-light-pink-lily", 606, 684, 76, -14, 280],
  ["27-pink-lily", 10, 880, 58, -6, 320],
  ["17-blue-flower-stem", 618, 912, 50, 8, 360],
  ["20-yellow-daisy-stem", 30, 1082, 80, 0, 400],
  ["25-orange-flower", 214, 1090, 66, -10, 430],
  ["26-sunflowers-stem", 388, 1080, 62, 0, 460],
  ["16-sketched-cake", 500, 1000, 140, 0, 490],
];

// [x, y, size, twinkle offset (s)]: sparkle centres on the grid.
type Spark = [x: number, y: number, s: number, t: number];

const INVITE_SPARKS: Spark[] = [
  [66, 56, 30, 0.2], [488, 92, 22, 1.1], [313, 226, 22, 1.8], [157, 312, 18, 0.7],
  [552, 312, 22, 2.3], [648, 402, 22, 0.4], [163, 527, 14, 1.5], [95, 718, 20, 2.0],
  [578, 722, 36, 0.9], [122, 1010, 26, 1.4], [175, 1150, 14, 2.5], [340, 1166, 14, 0.5],
];

const REPLY_SPARKS: Spark[] = [
  [236, 54, 28, 0.2], [120, 470, 16, 1.1], [150, 150, 20, 1.8], [640, 226, 18, 0.7],
  [30, 470, 20, 2.3], [648, 500, 24, 0.4], [36, 760, 16, 1.5], [646, 820, 20, 2.0],
  [34, 990, 24, 0.9], [150, 1166, 16, 1.4], [330, 1170, 22, 2.5], [470, 1150, 14, 0.5],
];

// "Birthday Party" in cut-out letters: [file, height (% of card width), tilt].
const BIRTHDAY: [string, number, number][] = [
  ["03-letter-B", 10.4, -6], ["04-letter-i", 8.6, 4], ["12-letter-r", 6.6, -3], ["07-letter-T", 7.6, 5],
  ["06-letter-h", 6.8, -4], ["10-letter-D", 7.2, 3], ["11-letter-A", 7.4, -5], ["09-letter-y", 7.8, 6],
];
const PARTY: [string, number, number][] = [
  ["05-letter-P", 7.2, -5], ["14-letter-A-black", 7.6, 4], ["13-letter-R", 8.4, -3], ["08-letter-t", 7.6, 5],
  ["15-letter-y-purple", 9.2, -6],
];

const SPARK_PATH = "M0-10C.6-2.4 2.4-.6 10 0 2.4.6.6 2.4 0 10-.6 2.4-2.4.6-10 0-2.4-.6-.6-2.4 0-10Z";
const LOOP_PATH = "M22 40C14 20 58 7 104 7c48 0 88 11 86 31-2 20-46 27-94 27C48 65 10 56 12 36 14 21 44 11 76 9";
const HEART_PATH =
  "M12 20C5 15 1.5 11 2 6.8 2.4 3.6 5 1.8 7.6 2.2 9.6 2.5 11 4 12 5.8c1-1.8 2.5-3.3 4.5-3.6C19 1.8 21.6 3.6 22 6.8c.5 4.2-3 8.2-10 13.2Z";

function Sparkle() {
  return (
    <svg viewBox="-10 -10 20 20" aria-hidden="true">
      <path d={SPARK_PATH} />
    </svg>
  );
}

function Pieces({ pieces, flipFirst }: { pieces: Piece[]; flipFirst?: boolean }) {
  return (
    <>
      {flipFirst && (
        <img
          className="el flip in"
          src={`${A}/28-string-lights.webp`}
          alt=""
          style={vars({ "--x": 318, "--y": 8, "--w": 400, "--r": "26deg", "--d": 0 })}
        />
      )}
      {pieces.map(([file, x, y, w, r, d]) => (
        <img
          key={`${file}-${x}-${y}`}
          className="el in"
          src={`${A}/${file}.webp`}
          alt=""
          style={vars({ "--x": x, "--y": y, "--w": w, "--r": `${r}deg`, "--d": d })}
        />
      ))}
    </>
  );
}

function Sparks({ sparks }: { sparks: Spark[] }) {
  return (
    <>
      {sparks.map(([x, y, s, t]) => (
        <span key={`${x}-${y}`} className="spark" style={vars({ "--x": x, "--y": y, "--s": s, "--t": t })}>
          <Sparkle />
        </span>
      ))}
    </>
  );
}

// A card's animations wait until it scrolls into view (`seen`), as in the
// original. Only once the page's JavaScript runs (.s18-js), so without it
// everything simply shows.
function Page({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} className={`page ${className}${seen ? " seen" : ""}`}>
      {children}
    </section>
  );
}

// "19 December" and "7:30 pm", from the time the host typed (no timezone shift).
function eventParts(eventDate: string | null) {
  const d = wallClockDate(eventDate);
  if (!d) return null;
  return {
    day: d.toLocaleDateString("en-GB", { day: "numeric", month: "long" }),
    time: d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase(),
  };
}

// "15 December", from the dashboard's reply-by date ("YYYY-MM-DD").
function replyByText(replyBy: string | null | undefined) {
  const m = replyBy?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

function Invitation({ invite }: { invite: Invite }) {
  const when = eventParts(invite.event_date);
  const venue = invite.venue_name?.trim() || null;
  const photo = invite.photo_urls?.[0] || null;
  const name = invite.host_names.trim();

  return (
    <Page className="inv">
      <article className="card" aria-label={`${name}'s 18th birthday party invitation`}>
        <Pieces pieces={INVITE_PIECES} />

        {photo && (
          <div className="el photo in" style={vars({ "--x": 200, "--y": 292, "--w": 325, "--d": 120 })}>
            <img src={photo} alt={name} />
          </div>
        )}

        <div className="el hat in" style={vars({ "--x": 336, "--y": 186, "--w": 132, "--r": "14deg", "--d": 220 })}>
          <img src={`${A}/29-party-hat.webp`} alt="" />
        </div>

        <div className="el balloons in" style={vars({ "--x": 266.5, "--y": 667, "--w": 141, "--d": 300 })}>
          <img src={`${A}/36-silver-balloon-18.webp`} alt="18" />
        </div>

        <h1 className="letters in" aria-label="Birthday Party" style={vars({ "--d": 380 })}>
          {[BIRTHDAY, PARTY].map((word, i) => (
            <span className="word" aria-hidden="true" key={i}>
              {word.map(([file, h, r]) => (
                <img key={file} src={`${A}/${file}.webp`} alt="" style={vars({ "--h": h, "--r": `${r}deg` })} />
              ))}
            </span>
          ))}
        </h1>

        <div className="details in" style={vars({ "--d": 460 })}>
          <p className="who">{name} is turning 18!</p>
          {when && (
            <p className="when">
              {when.day}
              <span className="bar">|</span>
              {when.time}
            </p>
          )}
          {venue && (
            <p className="where">
              <svg className="pin" viewBox="0 0 24 32" aria-hidden="true">
                <path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.6 12 32 12 32s12-11.4 12-20.1C24 5.3 18.6 0 12 0Z" />
                <circle cx="12" cy="11.5" r="4.4" fill="#efe6da" />
              </svg>
              {invite.venue_map_url ? (
                <a href={invite.venue_map_url} target="_blank" rel="noopener noreferrer">
                  {venue}
                </a>
              ) : (
                <span>{venue}</span>
              )}
            </p>
          )}
        </div>

        <Sparks sparks={INVITE_SPARKS} />
      </article>
    </Page>
  );
}

function Reply({ invite, guest }: { invite: Invite; guest: InviteGuest | null }) {
  const rsvp = useGuestRsvp(guest);
  const name = invite.host_names.trim();
  const replyBy = replyByText(invite.reply_by ?? guest?.replyBy);
  const done = !rsvp.showForm && rsvp.saved;
  const noForm = !guest || rsvp.closedNoReply;

  // After sending, focus moves to "Change my reply"; after "Change my reply",
  // back to the chosen answer — so keyboard and screen-reader users follow along.
  const againRef = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const wasDone = useRef(Boolean(done));
  useEffect(() => {
    if (done && !wasDone.current) againRef.current?.focus();
    if (!done && wasDone.current) formRef.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
    wasDone.current = Boolean(done);
  }, [done]);

  const group = `s18-attending-${guest?.token ?? "preview"}`;

  return (
    <Page className="rsvp">
      <article className="card" aria-label={`Reply to ${name}'s 18th birthday party`}>
        <Pieces pieces={REPLY_PIECES} flipFirst />

        <div className="sheet">
          <h1 className="title in" aria-label="RSVP" style={vars({ "--d": 180 })}>
            <img src={`${A}/13-letter-R.webp`} alt="" style={vars({ "--h": 96, "--r": "-5deg" })} />
            <img src={`${A}/37-letter-S.webp`} alt="" style={vars({ "--h": 100, "--r": "4deg" })} />
            <img src={`${A}/38-letter-V.webp`} alt="" style={vars({ "--h": 90, "--r": "-3deg" })} />
            <img src={`${A}/05-letter-P.webp`} alt="" style={vars({ "--h": 96, "--r": "6deg" })} />
            <span className="hat" aria-hidden="true">
              <img src={`${A}/29-party-hat.webp`} alt="" />
            </span>
          </h1>

          <div className="lead in" style={vars({ "--d": 260 })}>
            {guest?.name && <p className="cap dear">Dear {guest.name.trim()},</p>}
            <h2>Dinner&rsquo;s on me!</h2>
            <p>Come hungry, leave happy, and get ready for a few surprises along the way.</p>
          </div>

          <div className="deadline">
            <div className="divider in" aria-hidden="true" style={vars({ "--d": 300 })}>
              <span />
              <Sparkle />
              <span />
            </div>
            {replyBy && (
              <div className="in" style={vars({ "--d": 340 })}>
                <p className="cap by">Please reply by {replyBy}</p>
              </div>
            )}
          </div>

          <div className="slot in" style={vars({ "--d": 400 })}>
            {noForm ? (
              <RsvpByInvitationNote className="only-note" closed={Boolean(guest)} />
            ) : (
              <>
                <div className={done ? "gone" : undefined} aria-hidden={done ? true : undefined} inert={done ? true : undefined}>
                  <form ref={formRef} onSubmit={rsvp.submit} noValidate className={rsvp.needsName ? "named" : undefined}>
                    <RsvpNameField rsvp={rsvp} plain className="notebox namebox" labelClassName="cap" placeholder="Your name" />
                    <fieldset>
                      <legend className="cap">Will you be there?</legend>
                      <div className="answers">
                        <label className="ans">
                          <input
                            type="radio"
                            name={group}
                            checked={rsvp.attending === true}
                            onChange={() => rsvp.setAttending(true)}
                          />
                          <span className="txt">Count me in!</span>
                          <svg className="loop" viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">
                            <path pathLength={1} d={LOOP_PATH} />
                          </svg>
                          <svg className="heart" viewBox="0 0 24 22" aria-hidden="true">
                            <path d={HEART_PATH} />
                          </svg>
                        </label>
                        <span className="or" aria-hidden="true">
                          or
                        </span>
                        <label className="ans">
                          <input
                            type="radio"
                            name={group}
                            checked={rsvp.attending === false}
                            onChange={() => rsvp.setAttending(false)}
                          />
                          <span className="txt">Sadly, I can&rsquo;t</span>
                          <svg className="loop" viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">
                            <path pathLength={1} d={LOOP_PATH} />
                          </svg>
                        </label>
                      </div>
                    </fieldset>

                    {/* Only for guests the host gave more than one seat. */}
                    {rsvp.attending && rsvp.maxGuests > 1 && (
                      <div className="count">
                        <span className="cap">How many of you?</span>
                        <div className="stepper">
                          <button
                            type="button"
                            aria-label="One fewer"
                            disabled={rsvp.guestCount <= 1}
                            onClick={() => rsvp.setGuestCount(rsvp.guestCount - 1)}
                          >
                            &minus;
                          </button>
                          <output aria-live="polite">{rsvp.guestCount}</output>
                          <button
                            type="button"
                            aria-label="One more"
                            disabled={rsvp.guestCount >= rsvp.maxGuests}
                            onClick={() => rsvp.setGuestCount(rsvp.guestCount + 1)}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="notebox">
                      <label className="cap" htmlFor={`${group}-note`}>
                        A note for {name} <small>(optional)</small>
                      </label>
                      <textarea
                        id={`${group}-note`}
                        rows={1}
                        maxLength={MAX_RSVP_MESSAGE_LENGTH}
                        value={rsvp.message}
                        onChange={(e) => rsvp.setMessage(e.target.value)}
                      />
                    </div>

                    <p className="error" role="alert">
                      {rsvp.error}
                    </p>
                    <button type="submit" className="send" disabled={rsvp.loading || !rsvp.ready}>
                      {rsvp.loading ? "Sending…" : rsvp.changing ? "Update my reply" : "Send my reply"}
                    </button>
                    {rsvp.changing && (
                      <button type="button" className="again cap" onClick={rsvp.cancelEdit}>
                        Keep my reply
                      </button>
                    )}
                  </form>
                </div>

                {done && rsvp.saved && (
                  <div className="thanks" role="status">
                    {rsvp.saved.attending && (
                      <div className="yay" aria-label="Yay!">
                        <img src={`${A}/09-letter-y.webp`} alt="" style={vars({ "--r": "-8deg" })} />
                        <img src={`${A}/11-letter-A.webp`} alt="" style={vars({ "--r": "5deg" })} />
                        <img src={`${A}/15-letter-y-purple.webp`} alt="" style={vars({ "--r": "-4deg" })} />
                        <span className="bang" aria-hidden="true">
                          !
                        </span>
                      </div>
                    )}
                    {/* No name here: the card already greets the guest by name above. */}
                    <h2>{rsvp.saved.attending ? "See you there!" : "I’ll miss you!"}</h2>
                    <p>
                      {rsvp.saved.attending
                        ? rsvp.saved.guest_count > 1
                          ? `${rsvp.saved.guest_count} seats are saved. Come hungry!`
                          : "Your seat is saved. Come hungry!"
                        : "Thank you for letting me know. We'll celebrate another time!"}
                    </p>
                    {rsvp.canChange && (
                      <button type="button" ref={againRef} className="again cap" onClick={rsvp.edit}>
                        Change my reply
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <Sparks sparks={REPLY_SPARKS} />
      </article>
    </Page>
  );
}

export default function BirthdaySabine18({
  invite,
  embedded = false,
  guest = null,
}: {
  invite: Invite;
  embedded?: boolean;
  guest?: InviteGuest | null;
}) {
  const hydrated = useHydrated();
  // Snapping card to card only on the real page, not inside previews.
  const cls = ["s18", hydrated ? "s18-js" : "", embedded ? "" : "s18-snap"].filter(Boolean).join(" ");
  return (
    <div className={cls}>
      <link rel="stylesheet" href={CORMORANT_BOLD} precedence="default" />
      <style>{CSS}</style>
      <Invitation invite={invite} />
      <Reply invite={invite} guest={guest} />
    </div>
  );
}

const CSS = `
.s18 {
  --ink: #4a4744;
  --pink: #c9487a;
  --ease: cubic-bezier(0.23, 1, 0.32, 1);
  background: #e6ded3; color: var(--ink);
  /* Cormorant runs small and thin: medium weight, and font-size-adjust lifts
     its x-height so it reads comfortably on phones. Upright only. */
  font-family: 'Cormorant Garamond', Garamond, Georgia, serif; font-weight: 500; font-style: normal; font-size-adjust: 0.46;
}
.s18 *, .s18 *::before, .s18 *::after { box-sizing: border-box; }
/* Card to card, gently (proximity, so the page's credit line stays reachable). */
html:has(.s18-snap) { scroll-snap-type: y proximity; }
@media (max-height: 610px) { html:has(.s18-snap) { scroll-snap-type: none; } }

.s18 .page { min-height: 100vh; display: grid; place-items: center; scroll-snap-align: center; }
.s18.s18-js .page:not(.seen), .s18.s18-js .page:not(.seen) * { animation-play-state: paused !important; }

/* The 9:16 card. 1cqw = 1/100 of its width; --u = 1/675 of it. At least
   320px wide, so landscape phones and zoomed windows stay readable. */
.s18 .card {
  position: relative; overflow: hidden; container-type: inline-size;
  width: min(100vw, max(320px, 100vh * 9 / 16)); aspect-ratio: 675 / 1200;
  background: url("${A}/01-paper-background.jpg") center / cover;
}
@media (min-width: 700px) {
  .s18 .card { width: min(560px, max(320px, 94vh * 9 / 16)); border-radius: 6px; box-shadow: 0 20px 60px rgba(60, 40, 20, 0.22); }
}
.s18 .card * { --u: calc(100cqw / 675); }
.s18 p, .s18 h1, .s18 h2 { margin: 0; }

/* One placed piece: left/top/width in % of the 675 x 1200 collage. */
.s18 .el {
  position: absolute; display: block; pointer-events: none;
  left: calc(var(--x) / 6.75 * 1%); top: calc(var(--y) / 12 * 1%);
  width: calc(var(--w) / 6.75 * 1%); height: auto; rotate: var(--r, 0deg);
}
.s18 .el img { width: 100%; height: auto; display: block; }
.s18 .flip { scale: -1 1; }
.s18 .spark { position: absolute; pointer-events: none; left: calc(var(--x) / 6.75 * 1%); top: calc(var(--y) / 12 * 1%); width: calc(var(--s) / 6.75 * 1%); translate: -50% -50%; }
.s18 .spark svg { display: block; width: 100%; overflow: visible; }
.s18 .spark path, .s18 .divider path { fill: none; stroke: var(--ink); stroke-width: 1.1; stroke-linejoin: round; }

/* ---------- Card 1: the invitation ---------- */
.s18 .photo { aspect-ratio: 325 / 400; display: grid; align-items: end; }
.s18 .photo img { width: 100%; height: 100%; object-fit: contain; object-position: center bottom; }

.s18 .letters {
  position: absolute; left: 9%; right: 13%; top: 67.6%; margin: 0;
  display: flex; align-items: center; justify-content: center; flex-wrap: nowrap;
}
.s18 .word { display: flex; align-items: center; }
.s18 .word + .word { margin-left: 3cqw; }
.s18 .letters img { height: calc(var(--h) * 1cqw); width: auto; rotate: var(--r, 0deg); margin: 0 -0.35cqw; }

.s18 .details { position: absolute; left: 0; right: 0; top: 75.4%; text-align: center; }
.s18 .who { font-size: 3.2cqw; }
.s18 .when { margin-top: 1.2cqw; font-size: 4.6cqw; font-weight: 700; letter-spacing: -0.02em; }
.s18 .when .bar { font-weight: 400; margin: 0 1.2cqw; }
.s18 .where { margin-top: 1.8cqw; font-size: 3.4cqw; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 1.1cqw; }
.s18 .where a { color: inherit; text-decoration: none; }
.s18 .where .pin { width: 0.8em; height: auto; fill: #111; flex: none; translate: 0 -0.06em; }

/* ---------- Card 2: the reply ---------- */
.s18 .sheet {
  position: absolute; left: 9%; right: 9%; top: calc(150 / 12 * 1%); height: calc(870 / 12 * 1%);
  display: flex; flex-direction: column; align-items: center; justify-content: space-between;
  text-align: center;
}
.s18 .title { position: relative; display: flex; align-items: center; justify-content: center; }
.s18 .title img { height: calc(var(--u) * var(--h)); width: auto; rotate: var(--r, 0deg); margin: 0 calc(var(--u) * -2); }
.s18 .title .hat { position: absolute; left: calc(var(--u) * -46); top: calc(var(--u) * -72); width: calc(var(--u) * 68); rotate: -18deg; pointer-events: none; }
.s18 .title .hat img { display: block; width: 100%; height: auto; }

.s18 .lead .dear { margin-bottom: calc(var(--u) * 10); }
.s18 .lead h2 { font-size: max(20px, calc(var(--u) * 44)); line-height: 1.2; font-weight: 700; letter-spacing: -0.01em; }
.s18 .lead p:not(.dear) { margin: calc(var(--u) * 12) auto 0; max-width: calc(var(--u) * 450); font-size: max(14px, calc(var(--u) * 22)); line-height: 1.6; }

.s18 .deadline { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * 20); }
.s18 .divider { display: flex; align-items: center; gap: calc(var(--u) * 12); }
.s18 .divider span { width: calc(var(--u) * 56); height: 1px; background: rgba(74, 71, 68, 0.45); }
.s18 .divider svg { width: calc(var(--u) * 16); overflow: visible; }

/* Small caps labels: uppercase, spaced out, small. */
.s18 .cap { font-size: max(11px, calc(var(--u) * 15)); font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }
.s18 .by { font-weight: 600; }

.s18 .slot { position: relative; width: 100%; }
.s18 .slot form { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * 30); }
/* The shared link's form has two more rows (name, how many): closer rows,
   so the card still breathes under the deadline. */
.s18 .slot form.named { gap: calc(var(--u) * 20); }
.s18 .slot form.named .namebox { margin-top: calc(var(--u) * 18); }
.s18 .gone { visibility: hidden; }
.s18 .only-note { margin: 0 auto; max-width: calc(var(--u) * 430); font-size: max(14px, calc(var(--u) * 22)); line-height: 1.6; }
.s18 fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.s18 legend { padding: 0; margin: 0 auto; }

/* The two answers are plain ink words; choosing one circles it by hand. */
.s18 .answers { display: flex; align-items: center; justify-content: center; gap: calc(var(--u) * 16); margin-top: calc(var(--u) * 14); }
.s18 .or { font-size: max(10px, calc(var(--u) * 14)); letter-spacing: 0.16em; text-transform: uppercase; }
.s18 .ans { position: relative; display: inline-block; padding: calc(var(--u) * 14) calc(var(--u) * 28); cursor: pointer; }
.s18 .ans input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
.s18 .ans .txt { display: block; white-space: nowrap; font-size: max(14px, calc(var(--u) * 24)); line-height: 1.3; }
.s18 .loop { opacity: 0; position: absolute; left: calc(var(--u) * -8); top: calc(var(--u) * -2); width: calc(100% + calc(var(--u) * 16)); height: calc(100% + calc(var(--u) * 4)); overflow: visible; pointer-events: none; }
.s18 .loop path { fill: none; stroke: var(--ink); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke;
  stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 450ms var(--ease); }
.s18 .heart { position: absolute; right: calc(var(--u) * 4); top: calc(var(--u) * -6); width: max(12px, calc(var(--u) * 22)); fill: var(--pink); rotate: 14deg;
  scale: 0; transition: scale 300ms var(--ease) 250ms; pointer-events: none; }
.s18 .ans input:checked ~ .loop { opacity: 1; }
.s18 .ans input:checked ~ .loop path { stroke-dashoffset: 0; }
.s18 .ans input:checked ~ .heart { scale: 1; }
.s18 .ans input:focus-visible ~ .txt { outline: 1.5px dotted var(--ink); outline-offset: calc(var(--u) * 8); }

/* Guests with more than one seat: how many are coming. */
.s18 .count { display: flex; align-items: center; justify-content: center; gap: calc(var(--u) * 18); margin: calc(var(--u) * -10) 0; }
.s18 .stepper { display: flex; align-items: center; gap: calc(var(--u) * 10); }
.s18 .stepper button { width: max(32px, calc(var(--u) * 44)); height: max(32px, calc(var(--u) * 44)); border: 1.5px solid var(--ink); border-radius: 50%;
  background: rgba(255, 252, 246, 0.45); color: var(--ink); font: inherit; font-size: max(16px, calc(var(--u) * 24)); line-height: 1; cursor: pointer; }
.s18 .stepper button:disabled { opacity: 0.35; cursor: default; }
.s18 .stepper output { min-width: 1.4em; font-size: max(16px, calc(var(--u) * 26)); font-weight: 700; }

/* The note: one thin ruled line to write on; no box when focused. */
.s18 .notebox { width: 100%; max-width: calc(var(--u) * 470); --row: max(26px, calc(var(--u) * 44)); }
.s18 .notebox label, .s18 .namebox > span { display: block; }
.s18 .notebox small { font-weight: 400; letter-spacing: 0.1em; }
.s18 textarea, .s18 .namebox input {
  display: block; width: 100%; height: calc(var(--row) + 2px); margin-top: calc(var(--u) * 6); padding: 0; border: 0; border-radius: 0; outline: none; resize: none; overflow-y: auto; scrollbar-width: none;
  background: repeating-linear-gradient(to bottom, transparent 0 calc(var(--row) - 1px), rgba(74, 71, 68, 0.35) calc(var(--row) - 1px) var(--row));
  font: inherit; font-size: max(16px, calc(var(--u) * 22)); line-height: var(--row); text-align: center; color: var(--ink);
  -webkit-tap-highlight-color: transparent; -webkit-appearance: none; appearance: none;
}
.s18 .namebox input { overflow: hidden; text-overflow: ellipsis; }
/* The placeholder only shows on the smallest cards, where the label above
   the line is hidden to keep the reply card from crowding. */
.s18 .namebox input::placeholder { color: transparent; }
.s18 textarea:focus, .s18 .namebox input:focus { outline: none; box-shadow: none; background: repeating-linear-gradient(to bottom, transparent 0 calc(var(--row) - 1.5px), var(--ink) calc(var(--row) - 1.5px) var(--row)); }

.s18 .error { margin: calc(var(--u) * -14) 0; min-height: max(14px, calc(var(--u) * 22)); font-size: max(12px, calc(var(--u) * 18)); color: #a3204f; }

/* Send: an ink-ruled paper label, like a stationery tag. */
.s18 .send {
  min-height: max(44px, calc(var(--u) * 68)); padding: 0 calc(var(--u) * 56); border-radius: 2px; cursor: pointer;
  background: rgba(255, 252, 246, 0.45); border: 1.5px solid var(--ink); outline: 1px solid rgba(74, 71, 68, 0.45); outline-offset: calc(var(--u) * -7);
  color: var(--ink); font: inherit; font-size: max(12px, calc(var(--u) * 18)); font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase;
  rotate: -1.5deg; box-shadow: 0 calc(var(--u) * 6) calc(var(--u) * 14) rgba(60, 40, 20, 0.12);
  transition: translate 180ms var(--ease), scale 140ms var(--ease), box-shadow 180ms ease;
}
.s18 .send:disabled { cursor: default; opacity: 0.7; }
.s18 .send:active:not(:disabled) { scale: 0.97; }
.s18 .send:focus-visible { outline: 1.5px dotted var(--ink); outline-offset: 6px; }

/* Thank-you, in the same space as the form. */
.s18 .thanks { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: calc(var(--u) * 16); }
.s18 .yay { display: flex; align-items: center; justify-content: center; }
.s18 .yay img { height: calc(var(--u) * 92); width: auto; margin: 0 calc(var(--u) * -3); rotate: var(--r, 0deg); }
.s18 .yay .bang { font-size: calc(var(--u) * 84); font-weight: 700; line-height: 1; margin-left: calc(var(--u) * 8); rotate: 8deg; }
.s18 .thanks h2 { font-size: max(20px, calc(var(--u) * 40)); font-weight: 700; }
.s18 .thanks p { max-width: calc(var(--u) * 430); font-size: max(14px, calc(var(--u) * 22)); line-height: 1.6; }
.s18 .again { min-height: 44px; padding: 0 calc(var(--u) * 12); border: 0; background: none; cursor: pointer; color: var(--ink);
  font: inherit; font-size: max(10px, calc(var(--u) * 12)); font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; text-decoration: underline; text-underline-offset: 4px; }
.s18 form .again { margin-top: calc(var(--u) * -22); min-height: 36px; }
.s18 .again:focus-visible { outline: 1.5px dotted var(--ink); outline-offset: 2px; }

@media (hover: hover) and (pointer: fine) {
  .s18 .send:hover:not(:disabled) { translate: 0 -2px; background: rgba(255, 252, 246, 0.8); box-shadow: 0 calc(var(--u) * 10) calc(var(--u) * 18) rgba(60, 40, 20, 0.16); }
  .s18 .ans input:not(:checked):hover ~ .loop { opacity: 0.25; }
  .s18 .ans input:not(:checked):hover ~ .loop path { stroke-dashoffset: 0; }
}

@container (max-width: 359px) {
  .s18 .or { display: none; }
  .s18 .answers { gap: 0; }
  .s18 .ans { padding-inline: 12px; }
  .s18 .lead p:not(.dear) { max-width: none; }
  .s18 .namebox > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .s18 .namebox input { margin-top: 0; }
  .s18 .slot form.named { gap: calc(var(--u) * 14); }
  .s18 .slot form.named .namebox { margin-top: calc(var(--u) * 12); }
  .s18 .namebox input::placeholder { color: var(--ink); opacity: 0.5; font-size: max(11px, calc(var(--u) * 15)); font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; }
}

/* ---------- Motion ---------- */
@keyframes s18-pop { from { opacity: 0; scale: 0.82; } to { opacity: 1; scale: 1; } }
@keyframes s18-pop-flip { from { opacity: 0; scale: -0.82 0.82; } to { opacity: 1; scale: -1 1; } }
@keyframes s18-twinkle { 0%, 100% { opacity: 1; scale: 1; } 50% { opacity: 0.35; scale: 0.7; } }
@keyframes s18-bob { 0%, 100% { translate: 0 0; } 50% { translate: 0 -1.2cqw; } }
@keyframes s18-sway { 0%, 100% { rotate: -2deg; } 50% { rotate: 3deg; } }
.s18 .in { animation: s18-pop 0.7s var(--ease) both; animation-delay: calc(var(--d, 0) * 1ms); }
.s18 .flip.in { animation-name: s18-pop-flip; }
.s18 .spark svg { animation: s18-twinkle 2.6s ease-in-out infinite; animation-delay: calc(var(--t, 0) * -1s); }
.s18 .balloons img { animation: s18-bob 4s ease-in-out infinite; }
.s18 .hat img { transform-origin: 50% 90%; animation: s18-sway 3.2s ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .s18 .in, .s18 .spark svg, .s18 .balloons img, .s18 .hat img { animation: none; }
  .s18 .loop path, .s18 .heart, .s18 .send { transition: none; }
}
`;
