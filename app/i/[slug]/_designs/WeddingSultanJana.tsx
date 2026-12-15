"use client";
/* eslint-disable @next/next/no-img-element -- fixed, pre-sized watercolor art
   and hotel photos, placed like the sibling designs do. */

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import type { Invite } from "@/lib/types";
import { parseWallClock, wallClockDate } from "@/lib/calendar";
import type { InviteGuest } from "@/lib/guestRules";
import { useHydrated } from "@/lib/useHydrated";
import SaveTheDate from "./SaveTheDate";
import { replySummary, RsvpByInvitationNote, RsvpNameField, seatsLine, useGuestRsvp } from "./guestRsvp";

// Sultan & Jana's wedding: a private, one-off design (not in the gallery,
// can't be ordered: `private` in the registry). Their invite is created by
// hand with supabase/seed-wedding-sultan-jana.sql.
//
// Ported from the approved preview public/previews/kasbah-verse-kufi.html on
// the watercolor-riad-wedding branch (a React bundle whose source wasn't
// committed): a watercolor riad gate whose doors open onto a garden, then
// arch-shaped cards over it. The wedding page has the verse, both families,
// countdown, when/where/dress code, hotels, places to visit on a map and the
// reply. A top bar switches to a short pre-wedding page.
//
// From the invite (editable on the dashboard): the couple's names, the date,
// the venue and map link, the dress code and the reply-by date. Everything
// else is theirs alone and written here: the families' names, the Arabic,
// the pre-wedding evening, the hotels and the places.
//
// The reply is the shared guest RSVP (useGuestRsvp). The design also asks
// whether the guest is coming to the pre-wedding. That answer is saved as the
// reply's note (PRE_YES / PRE_NO), so it shows on the dashboard's Messages.

const A = "/templates/wedding-sultan-jana";

// Cormorant Garamond, Cinzel 400/600 and Hanken Grotesk come from
// app/layout.tsx. The Arabic faces, Cinzel 500 and EB Garamond's italic
// ampersand are this design's alone.
const FONTS =
  "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Reem+Kufi:wght@500&family=Noto+Naskh+Arabic:wght@400&family=Cinzel:wght@500&family=EB+Garamond:ital@1&display=swap";

// ---- Their details (fixed) -------------------------------------------------

const VERSE = "وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً";
const REQUEST_AR = "يسرهم دعوتكم لمشاركتهم فرحتهم بزفاف";
const NAMES_AR = "سلطان و جنا";
// The bride's side on the left, the groom's on the right.
const FAMILIES = [
  { en: "Faisal & Rima Alsarraj", ar: "فيصل و ريما السراج" },
  { en: "Amer & Nadine Abdeen", ar: "عامر و نادين عابدين" },
];

const DRESS_DEFAULT = "Black Tie";

// The evening before the wedding. Its venue isn't announced yet.
const PRE_WEDDING = {
  event_date: "2027-05-21T19:00",
  venue_name: null as string | null,
  venue_map_url: null as string | null,
  dress: "Chic & Elegant",
  intro: "Join us the night before the wedding for a Moroccan Evening",
};

// The pre-wedding answer, stored as the reply's note.
const PRE_YES = "Coming to the pre-wedding";
const PRE_NO = "Not coming to the pre-wedding";

const DISCOUNT_CODE = "SULTAN & Jana 2027";

type Hotel = {
  name: string;
  note: string;
  img: string;
  url: string;
  tag: string;
  // A wedding-guest discount: by email (a ready-made request) or already in
  // the booking link.
  code?: string;
  email?: string;
};

const HOTELS: Hotel[] = [
  {
    name: "Selman Marrakech",
    note: "A Moorish palace with gardens, pools and Arabian horses.",
    img: `${A}/hotel-selman.webp`,
    url: "https://www.booking.com/hotel/ma/selman-marrakech.html",
    code: DISCOUNT_CODE,
    tag: "25 min from the venue",
    email: "reservation@selman-marrakech.com",
  },
  {
    name: "Kasbah d’If",
    note: "The wedding venue itself, on the edge of the Agafay desert.",
    img: `${A}/hotel-kasbah.webp`,
    url: "https://app.mews.com/distributor/e053d357-ae5b-46fa-ac9a-b26e009c597e?mewsAvailabilityBlockId=8e12236e-d6d7-44a2-a588-b4fd00e0ed8d&mewsStart=2027-05-21&mewsEnd=2027-05-24",
    code: DISCOUNT_CODE,
    tag: "The venue",
  },
  {
    name: "La Mamounia Hotel Marrakech",
    note: "The legendary palace hotel, with gardens in the heart of the medina.",
    img: `${A}/hotel-mamounia.webp`,
    url: "https://mamounia.com/en/",
    tag: "35 min from the venue",
  },
  {
    name: "Fairmont Royal Palm Marrakech",
    note: "Golf, olive groves and views of the Atlas mountains.",
    img: `${A}/hotel-fairmont.webp`,
    url: "https://www.booking.com/hotel/ma/fairmont-royal-palm-marrakech.html",
    tag: "20 min from the venue",
  },
];

type Spot = { kind: string; name: string; lat: number; lng: number; note: string; url: string };

const SPOTS: Spot[] = [
  {
    kind: "Café",
    name: "Bacha Coffee",
    lat: 31.6310693,
    lng: -7.9924865,
    note: "Coffee house inside the Dar El Bacha palace.",
    url: "https://www.google.com/maps/search/?api=1&query=Bacha+Coffee%2C+Dar+El+Bacha%2C+Route+Sidi+Abdelaziz%2C+Marrakech",
  },
  {
    kind: "Rooftop",
    name: "Dardar Rooftop",
    lat: 31.6222367,
    lng: -7.9863969,
    note: "Sunset drinks over the medina rooftops.",
    url: "https://www.google.com/maps/search/?api=1&query=Dardar+Rooftop%2C+4+Rue+Riad+Zitoun+Lakdim%2C+Marrakech",
  },
  {
    kind: "Restaurant",
    name: "Naama",
    lat: 31.6301642,
    lng: -7.9951841,
    note: "Moroccan dining in a calm garden courtyard.",
    url: "https://www.google.com/maps/search/?api=1&query=Naama+Restaurant%2C+46+Rue+Fatima+Zahra%2C+Bab+Doukkala%2C+Marrakech",
  },
  {
    kind: "Garden",
    name: "Les Jardins du Lotus",
    lat: 31.633074,
    lng: -7.9912788,
    note: "A pink-and-green garden restaurant in Dar El Bacha.",
    url: "https://www.google.com/maps/search/?api=1&query=Les+Jardins+du+Lotus%2C+9+Derb+Sidi+Ali+Ben+Hamdouch%2C+Marrakech",
  },
];

// ---- Dates -------------------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// "Saturday 22 May 2027", read as the wall-clock date the host typed.
function longDate(eventDate: string | null | undefined): string | null {
  const t = parseWallClock(eventDate);
  if (!t) return null;
  const weekday = new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay();
  return `${DAYS[weekday]} ${t.day} ${MONTHS[t.month - 1]} ${t.year}`;
}

// "22 May 2027"
function shortDate(eventDate: string | null | undefined): string | null {
  const t = parseWallClock(eventDate);
  return t ? `${t.day} ${MONTHS[t.month - 1]} ${t.year}` : null;
}

// "6:00 PM"
function clockTime(eventDate: string | null | undefined): string | null {
  const t = parseWallClock(eventDate);
  if (!t) return null;
  return `${t.hour % 12 || 12}:${String(t.minute).padStart(2, "0")} ${t.hour < 12 ? "AM" : "PM"}`;
}

// reply_by is "YYYY-MM-DD": "5 March 2027".
function replyByText(replyBy: string | null | undefined): string | null {
  const m = replyBy?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : null;
}

// ---- Small pieces --------------------------------------------------------------

function splitNames(hostNames: string): string[] {
  return hostNames
    .split(/\s*(?:&|\band\b|\bet\b|\+)\s*/i)
    .map((n) => n.trim())
    .filter(Boolean);
}

// "Sultan & Jana", each name kept whole, the ampersand in its own style.
function HostNames({ hostNames }: { hostNames: string }) {
  const names = splitNames(hostNames);
  if (names.length < 2) return <>{hostNames}</>;
  return (
    <>
      {names.map((name, i) => (
        <span key={i}>
          {i > 0 && <em className="sj-amp"> &amp; </em>}
          <span className="sj-name">{name}</span>
        </span>
      ))}
    </>
  );
}

function Icon({ kind }: { kind: "calendar" | "pin" | "dress" | "bed" }) {
  return (
    <svg
      className="sj-dicon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "calendar" && (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 9.5h17 M8 3v4 M16 3v4" />
          <path d="M7.5 13h1.5 M11.25 13h1.5 M15 13h1.5 M7.5 16.5h1.5 M11.25 16.5h1.5" />
        </>
      )}
      {kind === "pin" && (
        <>
          <path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z" />
          <circle cx="12" cy="9.8" r="2.3" />
        </>
      )}
      {kind === "dress" && <path d="M9.5 3.5h5l-1 4 4.5 12.5H6L10.5 7.5z M9.5 3.5 8 2.5 M14.5 3.5 16 2.5 M10.5 7.5h3" />}
      {kind === "bed" && (
        <>
          <path d="M3 18.5V6.5 M3 14h18v4.5 M21 14v-2.5a3 3 0 0 0-3-3h-7.5V14" />
          <circle cx="7" cy="11" r="1.8" />
        </>
      )}
    </svg>
  );
}

// ---- Gate: the riad and its doors -------------------------------------------

const DOORS_MS = 1800; // the doors swinging open
const ZOOM_MS = 1500; // flying through them

// The painted riad (back), the two wooden doors, then the arch's front edge
// over them. The doors sit in the arch's opening on the 600 x 560 painting.
function Scene({ open, onDoorsOpened }: { open: boolean; onDoorsOpened: () => void }) {
  const doors = {
    left: `${(218 / 600) * 100}%`,
    top: `${(210 / 560) * 100}%`,
    width: `${(164 / 600) * 100}%`,
    height: `${(290 / 560) * 100}%`,
  };
  return (
    <div className="sj-scene">
      <img src={`${A}/scene-back.webp`} alt="" className="sj-layer" />
      <div className={`sj-doors${open ? " open" : ""}`} style={doors}>
        <div
          className="sj-door sj-door-l"
          onTransitionEnd={(e) => {
            e.stopPropagation();
            if (e.propertyName === "transform") onDoorsOpened();
          }}
        />
        <div className="sj-door sj-door-r" />
      </div>
      <img src={`${A}/scene-front.webp`} alt="" className="sj-layer" />
    </div>
  );
}

// Tap the doors: they swing open (onZoom once they have), the view flies
// through them and the gate fades onto the garden (onOpen).
function Gate({ hostNames, onZoom, onOpen }: { hostNames: string; onZoom: () => void; onOpen: () => void }) {
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [zooming, setZooming] = useState(false);
  const zoomed = useRef(false);
  const opened = useRef(false);

  // No scrolling the page behind the gate.
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = before;
    };
  }, []);

  function zoom() {
    if (zoomed.current) return;
    zoomed.current = true;
    setZooming(true);
    onZoom();
  }
  function finish() {
    if (opened.current) return;
    opened.current = true;
    onOpen();
  }
  function tap() {
    if (doorsOpen) return;
    setDoorsOpen(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      zoom();
      finish();
      return;
    }
    // Fallbacks in case a transitionend never arrives.
    window.setTimeout(zoom, DOORS_MS + 400);
    window.setTimeout(finish, DOORS_MS + ZOOM_MS + 1200);
  }

  return (
    <div
      className={`sj-gate${zooming ? " zooming" : ""}`}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "opacity" && zoomed.current) finish();
      }}
    >
      <div className="sj-gate-inner">
        <div className="sj-gate-text">
          <p className="sj-kicker">You are invited</p>
          <p className="sj-gate-names">
            <HostNames hostNames={hostNames} />
          </p>
        </div>
        <button type="button" className="sj-gate-btn" onClick={tap} aria-label="Open the invitation">
          <Scene open={doorsOpen} onDoorsOpened={zoom} />
        </button>
        <p className={`sj-gate-hint${doorsOpen ? " gone" : ""}`}>Tap the doors to open</p>
      </div>
    </div>
  );
}

// ---- Behind the cards: the garden, panned as the page scrolls ---------------

function useScrollProgress(): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.setProperty("--prog", p.toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return ref;
}

// The card at a line that drifts down the screen as the page scrolls glows
// warm (it used to be lit by a lantern following the scroll).
function useCardGlow(root: RefObject<HTMLDivElement | null>, on: boolean, page: string) {
  useEffect(() => {
    const el = root.current;
    if (!el || !on) return;
    let frame = 0;
    let lit: Element | null = null;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      const line = 70 + p * vh * 0.42 + 60;
      let hit: Element | null = null;
      for (const card of el.querySelectorAll(".sj-card")) {
        const r = card.getBoundingClientRect();
        if (r.top < line && r.bottom > line) {
          hit = card;
          break;
        }
      }
      if (hit !== lit) {
        lit?.classList.remove("sj-lit");
        hit?.classList.add("sj-lit");
        lit = hit;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    // Cards rise into place after they appear: check again once they have.
    const settle = window.setTimeout(schedule, 1000);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      lit?.classList.remove("sj-lit");
    };
  }, [root, on, page]);
}

// Each card rises into view the first time it's on screen.
function Rise({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`sj-rise${inView ? " in" : ""}`}>
      {children}
    </div>
  );
}

// ---- Countdown ------------------------------------------------------------------

const everySecond = (tick: () => void) => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
};
const nowSeconds = () => Math.floor(Date.now() / 1000);
const noTime = () => null;

function Countdown({ eventDate }: { eventDate: string | null }) {
  const now = useSyncExternalStore(everySecond, nowSeconds, noTime);
  const target = wallClockDate(eventDate);
  if (!target) return null;
  const left = now === null ? null : Math.max(0, Math.floor(target.getTime() / 1000) - now);
  const cells: [string, number | null][] = [
    ["Days", left === null ? null : Math.floor(left / 86400)],
    ["Hours", left === null ? null : Math.floor((left % 86400) / 3600)],
    ["Minutes", left === null ? null : Math.floor((left % 3600) / 60)],
    ["Seconds", left === null ? null : left % 60],
  ];
  return (
    <div className="sj-count" role="timer" aria-label="Countdown to the wedding">
      {cells.map(([label, n], i) => (
        <div key={label} className="sj-count-cell">
          {i > 0 && (
            <span className="sj-count-dot" aria-hidden="true">
              ◆
            </span>
          )}
          <span className="sj-count-num">{n === null ? "–" : String(n).padStart(2, "0")}</span>
          <span className="sj-count-label">{label}</span>
        </div>
      ))}
    </div>
  );
}

// ---- Where to visit: a street map with numbered pins (Leaflet) -------------

type LeafletMarker = {
  addTo(map: LeafletMap): LeafletMarker;
  on(event: string, fn: () => void): void;
  getElement(): HTMLElement | undefined;
  setZIndexOffset(n: number): void;
  getLatLng(): unknown;
};
type LeafletMap = {
  remove(): void;
  fitBounds(bounds: [number, number][], options: object): void;
  panTo(latLng: unknown, options: object): void;
};
type Leaflet = {
  map(el: HTMLElement, options: object): LeafletMap;
  tileLayer(url: string, options: object): { addTo(map: LeafletMap): void };
  divIcon(options: object): unknown;
  marker(latLng: [number, number], options: object): LeafletMarker;
  Browser: { mobile: boolean };
};

// Leaflet comes from unpkg on first use, like the approved preview: no
// dependency for one design's map.
let leafletLoading: Promise<Leaflet> | null = null;
function loadLeaflet(): Promise<Leaflet> {
  if (leafletLoading) return leafletLoading;
  leafletLoading = new Promise((resolve, reject) => {
    const w = window as unknown as { L?: Leaflet };
    if (w.L) return resolve(w.L);
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    js.async = true;
    js.onload = () => (w.L ? resolve(w.L) : reject(new Error("Leaflet missing")));
    js.onerror = () => {
      leafletLoading = null;
      reject(new Error("Leaflet failed to load"));
    };
    document.head.appendChild(js);
  });
  return leafletLoading;
}

function SpotsMap({ spots, active }: { spots: Spot[]; active: number }) {
  const box = useRef<HTMLDivElement>(null);
  const markers = useRef<LeafletMarker[]>([]);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let map: LeafletMap | null = null;
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !box.current) return;
        map = L.map(box.current, {
          zoomControl: true,
          attributionControl: true,
          scrollWheelZoom: false,
          dragging: !L.Browser.mobile,
          touchZoom: true,
          tap: false,
        });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap",
        }).addTo(map);
        const bounds: [number, number][] = [];
        spots.forEach((s, i) => {
          const icon = L.divIcon({
            className: "sj-pin",
            html: `<span><b>${i + 1}</b></span>`,
            iconSize: [26, 34],
            iconAnchor: [13, 32],
          });
          const marker = L.marker([s.lat, s.lng], { icon, title: s.name, keyboard: true }).addTo(map!);
          marker.on("click", () => window.open(s.url, "_blank", "noopener"));
          markers.current[i] = marker;
          bounds.push([s.lat, s.lng]);
        });
        map.fitBounds(bounds, { padding: [34, 34] });
        mapRef.current = map;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      mapRef.current = null;
      markers.current = [];
      map?.remove();
    };
  }, [spots]);

  // The place picked in the list: its pin grows and the map pans to it.
  useEffect(() => {
    markers.current.forEach((m, i) => {
      m.getElement?.()?.classList.toggle("on", i === active);
      m.setZIndexOffset(i === active ? 1000 : 0);
    });
    const m = markers.current[active];
    if (m && mapRef.current) mapRef.current.panTo(m.getLatLng(), { animate: true });
  }, [active]);

  return <div ref={box} className="sj-map" role="region" aria-label="Map of places to visit" />;
}

// ---- Where to stay: swipeable hotel cards -------------------------------------

function guestRateEmail(h: Hotel, hostNames: string, date: string | null): string {
  const subject = `${hostNames} wedding — guest rate (${h.code})`;
  const body = [
    `Dear ${h.name} reservations team,`,
    "",
    `I am a guest at the wedding of ${hostNames}${date ? ` on ${date}` : ""} and would like to book a room at the wedding guest rate.`,
    "",
    `Discount code: ${h.code}`,
    "Full name: [your full name]",
    "Check-in – check-out: [your dates]",
    "Number of guests: [number of guests]",
    "",
    "Thank you,",
    "[your name]",
  ].join("\n");
  return `mailto:${h.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function HotelCard({ h, hostNames, date }: { h: Hotel; hostNames: string; date: string | null }) {
  return (
    <div className="sj-hotel">
      <div className="sj-hotel-photo">
        <img src={h.img} alt={h.name} className="sj-hotel-img" loading="lazy" width={800} height={500} />
        {h.code && (
          <span className="sj-hotel-badge">
            <span aria-hidden="true">%</span>
            Wedding guest discount
          </span>
        )}
      </div>
      <strong>{h.name}</strong>
      <span className="sj-hotel-tag">{h.tag}</span>
      <span className="sj-spot-note">{h.note}</span>
      <div className="sj-hotel-actions">
        {h.email ? (
          <>
            {h.code && (
              <span className="sj-deal-note">
                {"Your discount is applied by email.\nTap below to send a ready-made request."}
              </span>
            )}
            <a href={guestRateEmail(h, hostNames, date)} className="sj-btn sj-hotel-book">
              Request guest rate
            </a>
          </>
        ) : (
          <>
            {h.code && <span className="sj-deal-note">Discount already applied through this link.</span>}
            <a href={h.url} target="_blank" rel="noopener noreferrer" className="sj-btn sj-hotel-book">
              Book now ›
            </a>
          </>
        )}
      </div>
    </div>
  );
}

function Hotels({ hostNames, date }: { hostNames: string; date: string | null }) {
  const track = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onScroll() {
    const t = track.current;
    if (!t) return;
    const slide = (t.firstElementChild as HTMLElement | null)?.offsetWidth || t.clientWidth;
    setCurrent(Math.max(0, Math.min(HOTELS.length - 1, Math.round(t.scrollLeft / (slide + 12)))));
  }
  function goTo(i: number) {
    const t = track.current;
    const slide = t?.children[i] as HTMLElement | undefined;
    if (t && slide) {
      t.scrollTo({ left: slide.offsetLeft - t.offsetLeft - (t.clientWidth - slide.offsetWidth) / 2, behavior: "smooth" });
    }
  }

  return (
    <div ref={box} className={`sj-stay-box${inView ? " in" : ""}`}>
      <div ref={track} className="sj-stay-track" onScroll={onScroll}>
        {HOTELS.map((h, i) => (
          <div
            key={h.name}
            className="sj-stay-slide"
            style={{ transitionDelay: `${Math.min(i, 2) * 120}ms` }}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${HOTELS.length}`}
          >
            <HotelCard h={h} hostNames={hostNames} date={date} />
          </div>
        ))}
      </div>
      <div className="sj-dots" role="tablist">
        {HOTELS.map((h, i) => (
          <button
            key={h.name}
            type="button"
            role="tab"
            aria-selected={i === current}
            aria-label={h.name}
            className={`sj-dot${i === current ? " on" : ""}`}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </div>
  );
}

// ---- The invitation -------------------------------------------------------------

type Section = { key: string; label: string; node: ReactNode };

export default function WeddingSultanJana({
  invite,
  embedded = false,
  guest,
}: {
  invite: Invite;
  embedded?: boolean;
  guest?: InviteGuest | null;
}) {
  // Previews skip the gate and show the cards straight away.
  const [opened, setOpened] = useState(embedded);
  const [landed, setLanded] = useState(embedded);
  const [page, setPage] = useState<"wedding" | "pre">("wedding");
  const [activeSpot, setActiveSpot] = useState(-1);
  const hydrated = useHydrated();
  const rootRef = useRef<HTMLDivElement>(null);
  const namesRef = useRef<HTMLHeadingElement>(null);
  const stageRef = useScrollProgress();
  useCardGlow(rootRef, !embedded && opened && landed, page);

  // Once the doors have opened, move focus to the couple's names.
  useEffect(() => {
    if (opened && !embedded) namesRef.current?.focus({ preventScroll: true });
  }, [opened, embedded]);

  const rsvp = useGuestRsvp(guest);
  const [preError, setPreError] = useState("");
  const preAnswer = rsvp.message === PRE_YES ? "yes" : rsvp.message === PRE_NO ? "no" : null;
  const guestToken = guest && !guest.demo ? guest.token : undefined;

  function goPage(p: "wedding" | "pre") {
    setPage(p);
    window.scrollTo({ top: 0 });
  }

  // The pre-wedding page's button: answer yes to both and go to the reply.
  function replyFromPre() {
    if (rsvp.showForm) {
      rsvp.setAttending(true);
      rsvp.setMessage(PRE_YES);
      setPreError("");
    }
    setPage("wedding");
    window.setTimeout(() => document.getElementById("rsvp")?.scrollIntoView({ behavior: "smooth" }), 80);
  }

  function send(e: FormEvent) {
    e.preventDefault();
    // Only asked of guests who are coming to the wedding.
    if (rsvp.attending === true && !preAnswer) {
      setPreError("Please tell us if you're coming to the pre-wedding.");
      return;
    }
    setPreError("");
    rsvp.submit();
  }

  const date = longDate(invite.event_date);
  const time = clockTime(invite.event_date);
  const replyBy = replyByText(invite.reply_by);
  const dress = invite.dress_code?.trim() || DRESS_DEFAULT;
  const preInvite: Invite = {
    ...invite,
    event_date: PRE_WEDDING.event_date,
    venue_name: PRE_WEDDING.venue_name,
    venue_map_url: PRE_WEDDING.venue_map_url,
  };

  const whenCard = (d: string | null, t: string | null, saveDate: ReactNode) => (
    <div className="sj-card sj-arch sj-when">
      <h2 className="sj-dlabel">
        <Icon kind="calendar" />
        When
      </h2>
      <p className="sj-when-date">{d ?? "We'll share the date very soon."}</p>
      {t && <p className="sj-when-date">at {t}</p>}
      {saveDate}
    </div>
  );

  const whereCard = (venue: string | null | undefined, mapUrl: string | null | undefined, missing: string) => (
    <div className="sj-card sj-arch sj-when sj-where">
      <h2 className="sj-dlabel">
        <Icon kind="pin" />
        Where
      </h2>
      <p className="sj-when-date">{venue || missing}</p>
      {mapUrl ? (
        <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="sj-btn sj-btn-ghost">
          View map
        </a>
      ) : (
        <span aria-hidden="true" className="sj-btn sj-btn-ghost sj-btn-ph">
          View map
        </span>
      )}
    </div>
  );

  const dressCard = (text: string) => (
    <div className="sj-card sj-arch sj-when sj-dress">
      <h2 className="sj-dlabel">
        <Icon kind="dress" />
        Dress code
      </h2>
      <p className="sj-when-date">{text}</p>
    </div>
  );

  const done = !rsvp.showForm && rsvp.saved;
  const reply = (
    <div className="sj-card sj-card-rsvp">
      <h2>Kindly reply</h2>
      {replyBy && !rsvp.saved && !rsvp.closedNoReply && <p className="sj-muted">Please reply by {replyBy}.</p>}
      {guest?.name && (
        <p className="sj-welcome">
          Dear {guest.name} · {seatsLine(guest.seats).toLowerCase()}
        </p>
      )}
      {!guest || rsvp.closedNoReply ? (
        <RsvpByInvitationNote className="sj-note" closed={Boolean(guest)} />
      ) : done && rsvp.saved ? (
        <div className="sj-thanks">
          <p>
            {rsvp.saved.attending
              ? `Thank you${rsvp.toName} — we can't wait to celebrate with you.`
              : `We'll miss you${rsvp.toName}. Thank you for letting us know.`}
            {rsvp.saved.attending && rsvp.saved.message === PRE_YES ? " See you at the pre-wedding too!" : ""}
          </p>
          {rsvp.saved.attending && <p className="sj-muted">{replySummary(rsvp.saved)}</p>}
          {rsvp.canChange && (
            <button type="button" className="sj-btn sj-btn-ghost sj-again" onClick={rsvp.edit}>
              Change my reply
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={send} className="sj-form">
          <RsvpNameField
            rsvp={rsvp}
            plain
            label="Full name"
            placeholder="Your name"
            labelClassName="sj-label"
          />
          <div className="sj-toggle-row">
            <button
              type="button"
              aria-pressed={rsvp.attending === true}
              className={`sj-toggle${rsvp.attending === true ? " active" : ""}`}
              onClick={() => rsvp.setAttending(true)}
            >
              Joyfully accept
            </button>
            <button
              type="button"
              aria-pressed={rsvp.attending === false}
              className={`sj-toggle${rsvp.attending === false ? " active" : ""}`}
              onClick={() => rsvp.setAttending(false)}
            >
              Regretfully decline
            </button>
          </div>
          <div className="sj-pre-q" role="group" aria-label="Coming to the pre-wedding?">
            <span className="sj-label">Coming to the pre-wedding?{rsvp.attending === false ? " (optional)" : ""}</span>
            <div className="sj-toggle-row">
              {(["yes", "no"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={preAnswer === a}
                  className={`sj-toggle${preAnswer === a ? " active" : ""}`}
                  onClick={() => {
                    rsvp.setMessage(a === "yes" ? PRE_YES : PRE_NO);
                    setPreError("");
                  }}
                >
                  {a === "yes" ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
          {rsvp.attending === true && rsvp.maxGuests > 1 && (
            <label>
              <span className="sj-label">
                Number of guests{rsvp.showCountLimit ? ` (up to ${rsvp.maxGuests})` : ""}
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={rsvp.maxGuests}
                value={rsvp.guestCount || ""}
                onChange={(e) => rsvp.setGuestCount(Number(e.target.value))}
              />
            </label>
          )}
          {(preError || rsvp.error) && (
            <p className="sj-error" role="alert">
              {preError || rsvp.error}
            </p>
          )}
          <button type="submit" className="sj-btn" disabled={rsvp.loading || !rsvp.ready}>
            {rsvp.loading ? "Sending…" : rsvp.changing ? "Update reply" : "Send reply"}
          </button>
          {rsvp.changing && (
            <button type="button" className="sj-btn sj-btn-ghost sj-cancel" onClick={rsvp.cancelEdit}>
              Cancel
            </button>
          )}
        </form>
      )}
    </div>
  );

  const wedding: Section[] = [
    {
      key: "welcome",
      label: "Welcome",
      node: (
        <div className="sj-card sj-card-hero">
          <p className="sj-verse-text sj-verse-kufi" lang="ar" dir="rtl">
            {VERSE}
          </p>
          <div className="sj-families">
            <div className="sj-parents">
              {FAMILIES.map((f, i) => (
                <div key={f.en} style={{ display: "contents" }}>
                  {i > 0 && <span aria-hidden="true" className="sj-parents-rule" />}
                  <div className="sj-parents-side">
                    <p className="sj-ar sj-parents-ar sj-parents-line" lang="ar" dir="rtl">
                      {f.ar}
                    </p>
                    <p className="sj-parents-line">{f.en}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="sj-ar sj-request-ar" lang="ar" dir="rtl">
              {REQUEST_AR}
            </p>
            <p className="sj-request">
              Request the pleasure of your company
              <br />
              as we celebrate the wedding of
            </p>
          </div>
          <p className="sj-ar sj-names-ar" lang="ar" dir="rtl">
            {NAMES_AR}
          </p>
          <h1 ref={namesRef} tabIndex={-1} className="sj-names">
            <HostNames hostNames={invite.host_names} />
          </h1>
          <span className="sj-divider" aria-hidden="true" />
          <p className="sj-scroll-hint">Scroll down</p>
        </div>
      ),
    },
    {
      key: "invite",
      label: "Countdown",
      node: (
        <div className="sj-card sj-arch">
          <p className="sj-lead">We can&apos;t wait to celebrate with you</p>
          <Countdown eventDate={invite.event_date} />
        </div>
      ),
    },
    {
      key: "when",
      label: "When",
      node: whenCard(
        date,
        time,
        <SaveTheDate
          invite={invite}
          triggerClassName="sj-btn sj-btn-ghost"
          triggerLabel="Save the date"
          guestToken={guestToken}
        />
      ),
    },
    { key: "where", label: "Where", node: whereCard(invite.venue_name, invite.venue_map_url, "The venue will be announced soon.") },
    { key: "dress", label: "Dress code", node: dressCard(dress) },
    {
      key: "stay",
      label: "Where to stay",
      node: (
        <div className="sj-card sj-card-explore sj-card-stay">
          <h2 className="sj-sec-head">
            <Icon kind="bed" />
            Where to stay
          </h2>
          <Hotels hostNames={invite.host_names} date={shortDate(invite.event_date)} />
        </div>
      ),
    },
    {
      key: "visit",
      label: "Where to visit",
      node: (
        <div className="sj-card sj-card-explore sj-card-visit">
          <h2 className="sj-sec-head">
            <Icon kind="pin" />
            Where to visit
          </h2>
          <SpotsMap spots={SPOTS} active={activeSpot} />
          <div className="sj-place-list">
            {SPOTS.map((s, i) => (
              <div
                key={s.name}
                className={`sj-place${i === activeSpot ? " on" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => setActiveSpot(i)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveSpot(i);
                  }
                }}
              >
                <span className="sj-place-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="sj-place-body">
                  <strong>{s.name}</strong>
                  <span className="sj-place-kind">{s.kind}</span>
                  <span className="sj-spot-note">{s.note}</span>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sj-spot-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    View on map ›
                  </a>
                </span>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    { key: "rsvp", label: "RSVP", node: reply },
  ];

  const preWedding: Section[] = [
    {
      key: "welcome",
      label: "Pre-wedding",
      node: (
        <div className="sj-card sj-card-hero">
          <p className="sj-kicker sj-pre-title">Pre-wedding celebration</p>
          <h1 className="sj-names">
            <HostNames hostNames={invite.host_names} />
          </h1>
          <p className="sj-pre-intro">{PRE_WEDDING.intro}</p>
          <span className="sj-divider" aria-hidden="true" />
          <p className="sj-scroll-hint">Scroll down</p>
        </div>
      ),
    },
    {
      key: "when",
      label: "When",
      node: whenCard(
        longDate(PRE_WEDDING.event_date),
        clockTime(PRE_WEDDING.event_date),
        <SaveTheDate
          invite={preInvite}
          category="pre-wedding"
          inlineFile
          triggerClassName="sj-btn sj-btn-ghost"
          triggerLabel="Save the date"
          guestToken={guestToken}
        />
      ),
    },
    { key: "where", label: "Where", node: whereCard(PRE_WEDDING.venue_name, PRE_WEDDING.venue_map_url, "To be announced") },
    { key: "dress", label: "Dress code", node: dressCard(PRE_WEDDING.dress) },
    {
      key: "cta",
      label: "Reply",
      node: (
        <button type="button" className="sj-btn sj-pre-cta" onClick={replyFromPre}>
          Coming to the pre-wedding
        </button>
      ),
    },
  ];

  const sections = page === "pre" ? preWedding : wedding;

  return (
    <div ref={rootRef} className={`sj-page${hydrated ? " sj-js" : ""}`} lang="en" dir="ltr">
      <style>{CSS}</style>
      <link rel="stylesheet" href={FONTS} precedence="default" />
      {opened && (
        <nav className="sj-bar with-pages" aria-label="Navigation">
          <div className="sj-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={page === "wedding"} className="sj-tab" onClick={() => goPage("wedding")}>
              Wedding
            </button>
            <button type="button" role="tab" aria-selected={page === "pre"} className="sj-tab" onClick={() => goPage("pre")}>
              Pre-wedding
            </button>
          </div>
        </nav>
      )}
      {!opened && <Gate hostNames={invite.host_names} onZoom={() => setLanded(true)} onOpen={() => setOpened(true)} />}
      <div ref={stageRef} className={`sj-stage${landed ? " landed" : ""}`} aria-hidden="true">
        <div className="sj-bg">
          <img src={`${A}/garden.webp`} alt="" />
        </div>
      </div>
      <div inert={!opened} className={`sj-flow${landed ? " landed" : ""}${opened ? " with-bar" : ""}`}>
        {sections.map((s) => (
          <section
            key={`${page}-${s.key}`}
            id={s.key === "rsvp" ? "rsvp" : undefined}
            className={`sj-panel sj-panel-${s.key}`}
            aria-label={s.label}
          >
            <Rise>{s.node}</Rise>
          </section>
        ))}
      </div>
    </div>
  );
}

// Ported from the preview's stylesheet (wr- classes renamed sj-), without
// the parts its final version no longer used (the lantern, the AR/EN switch).
const CSS = `
body { margin: 0; background: #f0e8dd; }
.sj-page {
  --terra: #8a6a4c; --terra-deep: #7d6248; --sage: #66713f; --ink: #3c2e24; --paper: #f5efe6; --card: rgba(251,247,240,.94);
  --std-paper: #faf6f0; --std-ink: #7d6248; --std-accent: #ece0d2;
  --std-script: 'Cormorant Garamond', serif; --std-sans: 'Hanken Grotesk', sans-serif;
  color: var(--ink);
  font-family: 'Cormorant Garamond', serif;
  background: #f0e8dd;
  /* the approved preview had no site CSS: the browser's own line height,
     not the site's 1.5 */
  line-height: normal;
}
/* ...nor the site's border-box sizing: rules that want it say so below */
.sj-page, .sj-page *, .sj-page *::before, .sj-page *::after { box-sizing: content-box; }
.sj-scene { position: relative; width: 100%; aspect-ratio: 600 / 560; }
.sj-layer { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }

/* The scroll runway + the one fixed screen everything happens on */
.sj-stage { position: fixed; inset: 0; overflow: hidden; z-index: 0; --prog: 0; }
.sj-bg {
  position: absolute; top: 0; left: 0; height: 100%;
  width: max(140svh, 135vw);
  transform: translateX(calc(var(--prog) * (100vw - max(140svh, 135vw))));
  will-change: transform;
}
.sj-bg img {
  width: 100%; height: 100%; object-fit: cover; display: block;
  transform: scale(1.35); transform-origin: 30% 55%;
  transition: transform 2.2s cubic-bezier(.2,.7,.2,1);
}
.sj-stage.landed .sj-bg img { transform: none; }
.sj-flow { position: relative; z-index: 1; opacity: 0; transition: opacity 1.1s ease 900ms; }
.sj-flow.landed { opacity: 1; }
.sj-panel {
  min-height: 92svh; display: flex; align-items: center; justify-content: center;
  padding: 48px 22px; box-sizing: border-box;
}
.sj-panel:first-child { min-height: 100svh; }
.sj-rise { width: 100%; display: flex; justify-content: center; }
.sj-js .sj-rise { opacity: 0; transform: translateY(26px); transition: opacity .9s ease, transform .9s ease; }
.sj-js .sj-rise.in { opacity: 1; transform: none; }

/* Cards */
.sj-card {
  width: 100%; max-width: 360px; max-height: 100%; overflow: auto; box-sizing: border-box; text-align: center;
  background: var(--card); border: 1px solid rgba(138,106,76,.35); border-radius: 180px 180px 16px 16px;
  padding: 54px 26px 34px; display: flex; flex-direction: column; align-items: center;
  box-shadow: 0 24px 50px -30px rgba(74,58,50,.55);
}
.sj-card h2 { font-weight: 500; font-size: 2.2rem; color: var(--terra); margin: 10px 0 6px; }
.sj-card p { margin: 0; font-size: 1.25rem; line-height: 1.35; }
.sj-card .sj-btn { margin-top: 20px; }
.sj-card-hero { padding: 76px 16px 40px; }
.sj-card-explore { padding-bottom: 26px; }
.sj-spot-note { font-size: 1.02rem; line-height: 1.3; opacity: .85; }
.sj-spot-link { font-family: "Hanken Grotesk", sans-serif; font-size: .72rem; letter-spacing: .08em; color: var(--terra); margin-top: 4px; text-decoration: none; }
.sj-card-rsvp { border-radius: 16px; padding-top: 34px; }

.sj-names {
  font-family: 'Cormorant Garamond', serif; font-weight: 500; color: var(--terra);
  text-transform: uppercase; letter-spacing: 0.08em; line-height: 1.08; margin: 0;
  font-size: clamp(2.2rem, 10vw, 3.4rem);
}
.sj-names:focus { outline: none; }
.sj-name { white-space: nowrap; display: inline-block; }
.sj-amp { text-transform: none; font-style: italic; font-weight: 400; letter-spacing: 0; font-size: 0.72em; display: block; margin: 2px 0; }
.sj-divider { width: 46px; height: 1px; background: var(--terra); opacity: .5; margin: 22px 0 16px; }
.sj-scroll-hint {
  font-family: 'Hanken Grotesk', sans-serif; font-size: 10px !important; letter-spacing: .26em; text-transform: uppercase; color: var(--sage);
}
.sj-scroll-hint::after {
  content: ""; display: block; width: 9px; height: 9px; margin: 10px auto 0;
  border-right: 1.5px solid var(--sage); border-bottom: 1.5px solid var(--sage); transform: rotate(45deg);
  animation: sj-bob 1.8s ease-in-out infinite;
}
@keyframes sj-bob { 0%,100% { transform: translateY(0) rotate(45deg); } 50% { transform: translateY(6px) rotate(45deg); } }

.sj-kicker {
  font-family: 'Hanken Grotesk', sans-serif; font-weight: 700; font-size: 10.5px !important; letter-spacing: 0.28em;
  text-transform: uppercase; color: var(--sage); margin: 0 0 14px !important;
}
.sj-lead { font-size: 1.5rem !important; font-style: italic; line-height: 1.35; margin: 0 0 30px !important; }
.sj-muted { opacity: 0.75; font-style: italic; font-size: 1.1rem !important; margin-top: 4px !important; }

/* Countdown */
.sj-count { display: flex; justify-content: center; align-items: flex-start; }
.sj-count-cell { position: relative; display: flex; flex-direction: column; align-items: center; min-width: 68px; }
.sj-count-dot { position: absolute; left: -5px; top: 14px; font-size: 7px; color: #b8336a; opacity: .7; }
.sj-count-num { font-size: 2.4rem; font-weight: 500; color: var(--terra); line-height: 1; font-variant-numeric: lining-nums tabular-nums; }
.sj-count-label { font-family: 'Hanken Grotesk', sans-serif; font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase; margin-top: 8px; opacity: .7; }

/* Semi-circle arch cards (same shape as the old photo frame) */
.sj-card.sj-arch {
  width: min(78vw, 320px); aspect-ratio: 3 / 4.1; max-height: none; overflow: visible;
  border-radius: 999px 999px 8px 8px; border: none;
  outline: 1.5px solid #faf6f0; outline-offset: 8px;
  padding: 0 28px 30px; justify-content: center;
  box-shadow: 0 26px 50px -24px rgba(74,58,50,.6);
}
.sj-card.sj-arch .sj-count { margin-top: 18px; }
.sj-card.sj-arch .sj-count-cell { min-width: 58px; }
.sj-card.sj-arch .sj-count-num { font-size: 2.1rem; }

/* Buttons */
.sj-btn {
  display: inline-block; font-family: 'Hanken Grotesk', sans-serif; font-weight: 700; font-size: 11px; letter-spacing: 0.2em;
  text-transform: uppercase; text-decoration: none; cursor: pointer;
  background: var(--terra); color: #faf6f0; border: 1px solid var(--terra); border-radius: 999px; padding: 14px 26px;
}
.sj-btn:disabled { opacity: .6; cursor: not-allowed; }
.sj-btn-ghost { background: transparent; color: var(--terra); }

/* RSVP */
.sj-form { display: flex; flex-direction: column; gap: 16px; margin-top: 20px; text-align: left; width: 100%; }
.sj-form label { display: flex; flex-direction: column; gap: 6px; }
.sj-label { font-family: 'Hanken Grotesk', sans-serif; font-weight: 700; font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--sage); }
.sj-form input {
  font-family: 'Cormorant Garamond', serif; font-size: 1.25rem; color: var(--ink);
  background: transparent; border: none; border-bottom: 1px solid rgba(74,58,50,.4); padding: 6px 2px; border-radius: 0;
}
.sj-form input:focus { outline: none; border-bottom-color: var(--terra); }
.sj-toggle-row { display: flex; gap: 8px; }
.sj-toggle {
  flex: 1; font-family: 'Cormorant Garamond', serif; font-size: 1.05rem; font-style: italic; cursor: pointer;
  padding: 9px 4px; border-radius: 999px; border: 1px solid rgba(138,106,76,.5); background: transparent; color: var(--terra-deep);
}
.sj-toggle.active { background: var(--terra); border-color: var(--terra); color: #faf6f0; }
.sj-form .sj-btn { align-self: center; margin-top: 4px; }
.sj-error { color: #a83232; font-size: 1rem; margin: 0; }
.sj-thanks p { font-size: 1.4rem; font-style: italic; margin: 22px 0 0; }

/* Gate */
.sj-gate {
  position: fixed; inset: 0; z-index: 50; overflow: hidden;
  background: linear-gradient(#d3dee3 0%, #ebece6 55%, #f5efe6 100%);
  display: flex; align-items: center; justify-content: center;
}
.sj-gate.zooming { opacity: 0; transition: opacity 825ms ease 675ms; pointer-events: none; }
.sj-gate-inner { width: 100%; max-width: 560px; text-align: center; direction: ltr; }
.sj-gate-text p, .sj-gate-hint { direction: inherit; }
@media (max-width: 699px) { .sj-gate-inner { max-width: none; } }
.sj-gate-text, .sj-gate-hint { transition: opacity .5s ease; }
.sj-gate.zooming .sj-gate-text { opacity: 0; }
/* names sit a little lower, in the sky just above the gate */
.sj-gate-text { position: relative; z-index: 1; transform: translateY(clamp(40px, 7svh, 70px)); }
.sj-gate-names {
  font-family: 'Cormorant Garamond', serif; font-weight: 500; color: var(--terra);
  text-transform: uppercase; letter-spacing: 0.08em; line-height: 1.05; margin: 0 auto 10px; padding: 0 20px;
  font-size: clamp(1.8rem, 8vw, 2.8rem);
}
.sj-gate-names .sj-amp { display: inline; }
.sj-gate-btn {
  display: block; width: 160%; margin-left: -30%; padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent;
  transform-origin: 50% 67.3%;
}
.sj-gate.zooming .sj-gate-btn { transform: scale(7); transition: transform 1500ms cubic-bezier(.55,0,.35,1); }
@media (min-width: 700px) { .sj-gate-btn { width: 100%; margin-left: 0; } }
.sj-gate-hint {
  font-style: italic; font-size: 1.25rem; color: var(--terra-deep); margin: 6px 0 0;
  animation: sj-pulse 2.4s ease-in-out infinite;
}
.sj-gate-hint.gone { opacity: 0; animation: none; }
@keyframes sj-pulse { 0%,100% { opacity: .55; } 50% { opacity: 1; } }

.sj-doors { position: absolute; display: flex; }
.sj-door {
  flex: 1; height: 100%;
  background:
    radial-gradient(circle, #d9a874 0 1.6px, transparent 2.2px) 0 0 / 16px 18px,
    linear-gradient(90deg, rgba(0,0,0,.18) 0 1px, transparent 1px 100%) 0 0 / 20% 100%,
    linear-gradient(#6b4f35, #5a412b);
  box-shadow: inset 0 0 0 5px #46321f, inset 0 0 0 7px rgba(217,168,116,.55), inset 0 0 22px rgba(0,0,0,.35);
  transition: transform 1800ms cubic-bezier(.5,0,.25,1);
  position: relative;
}
.sj-door::after { content: ""; position: absolute; top: 56%; width: 9px; height: 9px; border-radius: 50%; border: 2px solid #d9a874; }
.sj-door-l { transform-origin: left center; }
.sj-door-r { transform-origin: right center; }
.sj-door-l::after { right: 6px; }
.sj-door-r::after { left: 6px; }
.sj-doors.open .sj-door-l { transform: perspective(700px) rotateY(82deg); }
.sj-doors.open .sj-door-r { transform: perspective(700px) rotateY(-82deg); }

/* Parents (traditional opening) */
.sj-families { margin: 0 0 22px; }
.sj-parents { display: flex; align-items: center; justify-content: center; gap: 12px; width: 100%; }
.sj-parents p { margin: 0; text-align: center; font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: clamp(.85rem, 3.7vw, 1.05rem) !important; letter-spacing: .03em; text-transform: uppercase; color: var(--terra); line-height: 1.25; }
.sj-parents-rule { width: 1px; align-self: stretch; min-height: 34px; background: var(--terra); opacity: .4; }
.sj-request { font-style: italic; font-size: clamp(1.1rem, 4.4vw, 1.3rem) !important; line-height: 1.4; margin: 16px 0 18px !important; }
.sj-pre-title { font-size: clamp(15px, 4.4vw, 18px) !important; letter-spacing: .22em; color: var(--terra) !important; margin-bottom: 20px !important; }
.sj-pre-intro { font-style: italic; font-size: clamp(1.1rem, 4.4vw, 1.3rem) !important; margin: 16px 0 0 !important; opacity: .85; }
.sj-pre-q { display: flex; flex-direction: column; gap: 8px; }
.sj-panel-cta { min-height: 40svh; }
.sj-pre-cta { box-shadow: 0 16px 30px -18px rgba(74,58,50,.7); }

/* Top bar (after the doors open): Wedding / Pre-wedding tabs */
.sj-bar {
  position: fixed; top: 0; left: 0; right: 0; z-index: 60; pointer-events: none;
  display: flex; align-items: center; justify-content: flex-end; gap: 10px; padding: 12px 14px; direction: ltr;
}
.sj-bar > * { pointer-events: auto; }
.sj-bar.with-pages {
  justify-content: space-between;
  background: rgba(245,239,230,.92); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  box-shadow: 0 1px 0 rgba(125,98,72,.16), 0 8px 20px -16px rgba(60,40,25,.55);
}
.sj-flow.with-bar .sj-panel:first-child { padding-top: 84px; }
.sj-tabs { display: flex; gap: 4px; background: rgba(125,98,72,.1); border-radius: 999px; padding: 3px; }
.sj-tab {
  font-family: 'Hanken Grotesk', sans-serif; font-weight: 700; font-size: 11px; letter-spacing: .14em; text-transform: uppercase;
  padding: 9px 14px; border: 0; border-radius: 999px; background: transparent; color: var(--terra-deep); cursor: pointer; line-height: 1;
}
.sj-tab[aria-selected="true"] { background: var(--terra); color: #faf6f0; }
.sj-card { transition: box-shadow .8s ease, background-color .8s ease; }
.sj-card.sj-lit { background-color: rgba(255,246,228,.97); box-shadow: 0 24px 50px -30px rgba(74,58,50,.55), 0 0 60px -4px rgba(255,196,110,.75), inset -30px 0 50px -26px rgba(255,190,100,.6); }
.sj-card.sj-arch.sj-lit { box-shadow: 0 26px 50px -24px rgba(74,58,50,.6), 0 0 60px -4px rgba(255,196,110,.8), inset -30px 0 50px -26px rgba(255,190,100,.65); }
/* a little room at the sides on phones */
@media (max-width: 520px) { .sj-panel { padding-left: 34px; padding-right: 34px; } }

/* Garden behind the cards: faded so the cards stand out */
.sj-stage { background: #f3ece2; }
.sj-bg { opacity: .55; }

/* First card: everything ~12% smaller, with more room to the border */
.sj-card.sj-card-hero { padding-left: 30px; padding-right: 30px; }
.sj-card-hero .sj-parents { gap: 10px; }
.sj-card-hero .sj-parents p { font-size: clamp(.75rem, 3.25vw, .92rem) !important; }
.sj-card-hero .sj-request { font-size: clamp(.98rem, 3.9vw, 1.15rem) !important; }
.sj-card-hero .sj-names { font-size: clamp(1.95rem, 8.8vw, 3rem); }
.sj-card-hero .sj-kicker { font-size: 9.5px !important; }

/* Bilingual first card: Arabic lines in Reem Kufi, smaller, under the English */
.sj-ar { font-family: 'Reem Kufi', 'Amiri', serif !important; font-style: normal !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 500; }
.sj-card-hero { position: relative; padding-top: 30px !important; }
.sj-parents { align-items: flex-start; }
.sj-parents-side { display: flex; flex-direction: column; align-items: center; gap: 5px; }
.sj-parents .sj-parents-ar { font-size: clamp(.7rem, 3vw, .82rem) !important; line-height: 1.45 !important; font-weight: 500 !important; color: var(--terra-deep) !important; opacity: .9; }
.sj-request-ar { font-family: 'Noto Naskh Arabic', 'Amiri', serif !important; font-weight: 400 !important; font-size: clamp(.8rem, 3.3vw, .92rem) !important; line-height: 1.7 !important; color: var(--terra-deep); margin: -6px 0 16px !important; }
.sj-names-ar { font-size: clamp(1.05rem, 4.6vw, 1.35rem) !important; color: var(--terra); margin: 8px 0 0 !important; line-height: 1.4 !important; }
/* Detail labels: smaller, with a small icon beside them */
.sj-card h2.sj-dlabel { display: inline-flex; align-items: center; gap: 8px; font-size: 1.45rem; margin: 0 0 10px; }
.sj-dicon { width: 20px; height: 20px; flex: none; color: var(--terra); }

.sj-parents p.sj-parents-line { white-space: nowrap; }
.sj-card-hero .sj-parents { gap: 8px; }
.sj-card-hero .sj-parents p.sj-parents-line { font-size: clamp(.6rem, 2.75vw, .76rem) !important; letter-spacing: .02em; }
.sj-card-hero .sj-parents p.sj-parents-ar { font-size: clamp(.6rem, 2.6vw, .72rem) !important; letter-spacing: 0 !important; }
.sj-card-hero .sj-parents-rule { min-height: 30px; }

.sj-card-hero .sj-request { color: var(--terra); font-style: normal; font-size: clamp(.86rem, 3.5vw, 1rem) !important; }
.sj-card-hero .sj-names .sj-amp { display: inline; margin: 0 .12em; }
.sj-card-hero .sj-names { white-space: nowrap; font-size: clamp(1.45rem, 6.6vw, 2.15rem); }
.sj-card-hero .sj-scroll-hint { font-size: 8px !important; letter-spacing: .24em; }
.sj-card-hero .sj-scroll-hint::after { width: 7px; height: 7px; margin-top: 7px; }

/* When card: icon above a centred capital WHEN, date + time alike, small Save the date at the bottom */
.sj-card.sj-when { justify-content: flex-start; padding-bottom: 34px; padding-top: 36%; }
.sj-when > h2.sj-dlabel { margin-top: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; text-align: center; text-transform: uppercase; letter-spacing: .14em; font-size: 1.3rem; }
.sj-when > h2.sj-dlabel .sj-dicon { width: 30px; height: 30px; stroke-width: 1; }
.sj-when .sj-when-date { color: var(--terra); font-size: 1.25rem !important; font-style: normal; opacity: 1; margin: 0 !important; }
.sj-when .sj-when-date + .sj-when-date { margin-top: 2px !important; }
.sj-when > .std, .sj-when > a.sj-btn { margin-top: auto; }
.sj-where > .sj-btn { margin-top: auto !important; }
.sj-btn-ph { visibility: hidden; }
.sj-when .sj-btn { margin-top: 0; font-size: 9px; letter-spacing: .18em; padding: 9px 16px; }

/* When / Where / Dress code cards: 20% smaller, contents scaled with them */
.sj-card.sj-arch.sj-when { width: min(62.4vw, 256px); padding-left: 22px; padding-right: 22px; padding-bottom: 27px; }
.sj-when > h2.sj-dlabel { font-size: 1.04rem; gap: 8px; }
.sj-when > h2.sj-dlabel .sj-dicon { width: 24px; height: 24px; }
.sj-when .sj-when-date { font-size: 1rem !important; }
.sj-when .sj-btn { font-size: 8px; padding: 8px 13px; }

/* Countdown card: sentence like the detail cards (upright, brown, one line), smaller numbers */
.sj-panel-invite .sj-lead { font-style: normal; color: var(--terra); white-space: nowrap; font-size: clamp(.92rem, 4.2vw, 1.08rem) !important; margin-bottom: 22px !important; }
.sj-panel-invite .sj-card.sj-arch .sj-count-num { font-size: 1.7rem; }
.sj-panel-invite .sj-card.sj-arch .sj-count-cell { min-width: 60px; }
.sj-panel-invite .sj-count-label { font-size: 7.5px; letter-spacing: .14em; }
.sj-panel-invite .sj-count-dot { top: 10px; left: -4px; }

/* Countdown card: same size as the When / Where / Dress code cards */
.sj-panel-invite .sj-card.sj-arch { width: min(62.4vw, 256px); padding-left: 18px; padding-right: 18px; padding-bottom: 27px; }
.sj-panel-invite .sj-lead { font-size: clamp(.74rem, 3.4vw, .88rem) !important; margin-bottom: 16px !important; }
.sj-panel-invite .sj-card.sj-arch .sj-count { margin-top: 6px; }
.sj-panel-invite .sj-card.sj-arch .sj-count-num { font-size: 1.4rem; }
.sj-panel-invite .sj-card.sj-arch .sj-count-cell { min-width: 0; width: 25%; }
.sj-panel-invite .sj-count { width: 100%; }
.sj-panel-invite .sj-count-label { font-size: 6.5px; letter-spacing: .12em; margin-top: 6px; }
.sj-panel-invite .sj-count-dot { top: 7px; left: -3px; font-size: 5px; }

/* Countdown / When / Where / Dress code: closer together (no full-screen gap) */
.sj-panel.sj-panel-invite, .sj-panel.sj-panel-when, .sj-panel.sj-panel-where, .sj-panel.sj-panel-dress { min-height: 0; padding-top: 48px; padding-bottom: 48px; }
.sj-panel.sj-panel-invite { padding-top: 70px; }
.sj-panel.sj-panel-dress { padding-bottom: 70px; }
.sj-hotel { display: flex; flex-direction: column; align-items: center; gap: 3px; width: 100%; padding: 12px 0 18px; }
.sj-hotel + .sj-hotel { border-top: 1px dashed rgba(125,98,72,.22); padding-top: 18px; }
.sj-hotel-img { display: block; width: 100%; height: auto; aspect-ratio: 16 / 10; object-fit: cover; border-radius: 14px; margin-bottom: 8px; box-shadow: 0 10px 22px -14px rgba(74,58,50,.6); }
.sj-card .sj-hotel-book { margin-top: 12px; font-size: 9px; letter-spacing: .18em; padding: 9px 18px; text-decoration: none; }
.sj-place { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 100%; padding: 12px 0; }
.sj-place + .sj-place { border-top: 1px dashed rgba(125,98,72,.22); }

/* Visit map */
.sj-map { width: 100%; aspect-ratio: 1 / 1; border-radius: 16px; overflow: hidden; margin: 10px 0 6px; border: 1px solid rgba(138,106,76,.3); background: #efe6da; z-index: 0; box-shadow: 0 10px 22px -14px rgba(74,58,50,.6); }
.sj-map .leaflet-tile-pane { filter: sepia(.28) saturate(.8) brightness(1.02); }
.sj-map .leaflet-control-attribution { font-size: 8px; background: rgba(255,250,243,.75); }
.sj-map .leaflet-control-zoom a { color: var(--terra); }
.sj-pin { background: none; border: 0; }
.sj-pin span { display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: var(--terra); border: 2px solid #fffaf3; box-shadow: 0 3px 8px rgba(74,58,50,.45); color: #fffaf3; font: 600 12px/1 "Hanken Grotesk", sans-serif; cursor: pointer; }
.sj-pin b { transform: rotate(45deg); font-weight: 600; }
.sj-place-num { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--terra); color: #fffaf3; font: 600 11px/1 "Hanken Grotesk", sans-serif; margin-bottom: 4px; }

/* RSVP: same font as the title, sentence in title colour, contents 20% smaller */
.sj-card-rsvp h2 { font-size: 1.76rem; }
.sj-card-rsvp > .sj-muted { color: var(--terra); opacity: 1; font-style: normal; font-size: .88rem !important; }
.sj-card-rsvp .sj-form { gap: 13px; margin-top: 16px; }
.sj-card-rsvp .sj-form label { gap: 5px; }
.sj-card-rsvp .sj-label { font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: .7rem; letter-spacing: .16em; color: var(--terra); }
.sj-card-rsvp .sj-form input { font-size: 1rem; padding: 5px 2px; font-variant-numeric: lining-nums; }
.sj-card-rsvp .sj-toggle { font-size: .84rem; font-style: normal; padding: 7px 4px; }
.sj-card-rsvp .sj-btn { font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: .72rem; letter-spacing: .16em; padding: 9px 20px; }
.sj-card-rsvp .sj-error { font-size: .8rem; }
.sj-card-rsvp .sj-thanks p { font-size: 1.12rem; font-style: normal; color: var(--terra); margin-top: 18px; }

/* Pre-wedding first card: same size as the wedding first card, content centred */
.sj-card-hero:has(.sj-pre-title) { min-height: clamp(429px, calc(321px + 30vw), 465px); justify-content: flex-start; }
.sj-card-hero:has(.sj-pre-title) > .sj-pre-title { margin-top: auto !important; }
.sj-card-hero:has(.sj-pre-title) > .sj-pre-intro { margin-bottom: auto !important; }
.sj-card-hero:has(.sj-pre-title) > .sj-divider { margin-top: 0 !important; }

/* Names in sentence case (not all caps); Arabic above English */
.sj-card-hero .sj-parents p, .sj-card-hero .sj-names { text-transform: none; }
.sj-card-hero .sj-parents p.sj-parents-line { letter-spacing: .01em; }
.sj-card-hero .sj-names { letter-spacing: .02em; }
.sj-card-hero .sj-names-ar { margin: 0 0 2px !important; }

/* Arabic names the same size as the English names */
.sj-card-hero .sj-parents p.sj-parents-ar { font-size: clamp(.66rem, 3.05vw, .84rem) !important; }
.sj-card-hero .sj-names-ar { font-size: clamp(1.45rem, 6.6vw, 2.15rem) !important; line-height: 1.3 !important; }

.sj-card-hero .sj-parents p.sj-parents-line:not(.sj-parents-ar) { font-size: clamp(.66rem, 3.05vw, .84rem) !important; }

/* Arabic request line first, English under it */
.sj-card-hero .sj-request-ar { margin: 16px 0 2px !important; }
.sj-card-hero .sj-request { margin: 0 0 18px !important; }
.sj-verse-text { margin: 22px 0 22px !important; color: var(--terra); line-height: 1.5 !important; font-size: clamp(.74rem, 3.4vw, .92rem) !important; }
.sj-verse-kufi { font-family: 'Reem Kufi', 'Amiri', serif !important; font-weight: 500 !important; }
.sj-card-hero .sj-parents p.sj-parents-line:not(.sj-parents-ar), .sj-card-hero .sj-parents p.sj-parents-ar { font-size: clamp(.72rem, 3.3vw, .92rem) !important; }
.sj-card-hero .sj-request-ar { margin: 34px 0 2px !important; }
.sj-card-hero .sj-names { font-family: 'Cinzel', 'Cormorant Garamond', serif; font-weight: 500; text-transform: uppercase; letter-spacing: .06em; font-size: clamp(1.4rem, 6.4vw, 2.1rem); }
.sj-card-hero .sj-names .sj-amp { font-family: 'EB Garamond', 'Cormorant Garamond', serif; font-style: italic; font-weight: 400; text-transform: none; letter-spacing: 0; font-size: .8em; }

/* Couple's Arabic names in Amiri bold (font option B) */
.sj-card-hero .sj-names-ar { font-family: 'Amiri', serif !important; font-weight: 700 !important; }

/* Where to stay / Where to visit: two cards, headed like the detail cards */
.sj-panel.sj-panel-stay { padding-bottom: 36px; }
.sj-panel.sj-panel-visit { padding-top: 36px; }
.sj-card-stay, .sj-card-visit { padding-top: 46px; }
.sj-card h2.sj-sec-head { display: flex; flex-direction: column; align-items: center; gap: 10px; margin: 0 0 16px; font-size: 1.3rem; letter-spacing: .14em; text-transform: uppercase; }
.sj-sec-head .sj-dicon { width: 30px; height: 30px; stroke-width: 1; }
.sj-stay-box { position: relative; width: calc(100% + 52px); margin: 0 -26px; }
.sj-stay-track { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 4px 20px 6px; scroll-padding: 0 20px; scrollbar-width: none; -webkit-overflow-scrolling: touch; overscroll-behavior-x: contain; }
.sj-stay-track::-webkit-scrollbar { display: none; }
.sj-stay-slide { flex: 0 0 calc(100% - 40px); scroll-snap-align: center; opacity: 0; transform: translateY(18px); transition: opacity .7s ease, transform .7s cubic-bezier(.2,.7,.2,1); }
.sj-stay-box.in .sj-stay-slide { opacity: 1; transform: none; }
.sj-stay-slide { display: flex; }
.sj-stay-slide .sj-hotel { padding: 0 0 6px; border: 0; height: 100%; }
.sj-hotel-actions { margin-top: auto; padding-top: 4px; display: flex; flex-direction: column; align-items: center; width: 100%; }
.sj-hotel-photo { position: relative; width: 100%; margin-bottom: 10px; }
.sj-hotel-photo .sj-hotel-img { margin: 0; }
.sj-hotel-badge { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; justify-content: center; gap: 7px; font: 700 clamp(8.5px, 2.6vw, 10.5px)/1 "Cormorant Garamond", serif; letter-spacing: .12em; white-space: nowrap; text-transform: uppercase; color: #fffaf3; background: rgba(138,106,76,.94); padding: 8px 6px; border-radius: 0 0 14px 14px; }
.sj-hotel-badge > span { display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 16px; border-radius: 50%; background: #fffaf3; color: var(--terra); font-size: 10px; letter-spacing: 0; }
.sj-deal-note { display: flex; align-items: center; justify-content: center; text-align: center; box-sizing: border-box; width: 100%; min-height: 74px; margin-top: 10px; padding: 8px 10px; border-radius: 10px; background: rgba(184,120,84,.1); border: 1px solid rgba(138,106,76,.25); color: var(--terra); font-size: min(.9rem, 3.25vw); line-height: 1.35; text-wrap: balance; white-space: pre-line; padding-left: 6px !important; padding-right: 6px !important; }
.sj-stay-slide strong { font-size: 1.15rem; line-height: 1.2; }
.sj-hotel-tag { font: 600 8px/1.2 "Cormorant Garamond", serif; letter-spacing: .14em; text-transform: uppercase; color: var(--terra); margin: 2px 0 4px; }
.sj-stay-slide .sj-spot-note { font-size: .95rem; }
.sj-card-visit .sj-spot-link { font-family: "Cormorant Garamond", serif; }
.sj-card-visit .sj-spot-link { font-size: .9rem; font-weight: 600; }
.sj-dots { display: flex; justify-content: center; gap: 8px; margin-top: 12px; }
.sj-dot { all: unset; cursor: pointer; width: 7px; height: 7px; border-radius: 99px; background: rgba(138,106,76,.3); transition: width .3s, background .3s; }
.sj-dot.on { width: 20px; background: var(--terra); }
.sj-place-list { width: 100%; }
.sj-place { flex-direction: row !important; align-items: flex-start !important; gap: 12px !important; text-align: left; cursor: pointer; padding: 12px 6px !important; border-radius: 12px; transition: background .25s; -webkit-tap-highlight-color: transparent; }
.sj-place.on { background: rgba(184,120,84,.1); }
.sj-place .sj-place-num { flex: 0 0 auto; margin: 3px 0 0; }
.sj-place-body { display: flex; flex-direction: column; gap: 1px; }
.sj-place-body strong { font-size: 1.12rem; line-height: 1.2; }
.sj-place-kind { font: 600 9.5px/1.3 "Cormorant Garamond", serif; letter-spacing: .14em; text-transform: uppercase; color: var(--terra); }
.sj-place-body .sj-spot-note { font-size: .95rem; }
.sj-place-body .sj-spot-link { margin-top: 3px; }
.sj-pin.on span { background: var(--terra-deep); transform: rotate(-45deg) scale(1.25); }
@media (prefers-reduced-motion: reduce) { .sj-stay-slide { opacity: 1; transform: none; transition: none; } }

@media (prefers-reduced-motion: reduce) {
  .sj-gate-hint, .sj-scroll-hint::after { animation: none; }
  .sj-bg img { transition: none; }
}

/* Added in the port: the shared reply's extra states, in the card's style */
.sj-card-rsvp .sj-welcome { color: var(--terra); font-size: .95rem !important; margin-top: 10px !important; }
.sj-card-rsvp .sj-note { color: var(--terra); font-style: italic; font-size: 1.05rem !important; margin-top: 18px !important; }
.sj-card-rsvp .sj-form input::placeholder { color: rgba(74,58,50,.45); }
.sj-card-rsvp .sj-again { margin-top: 18px; }
.sj-card-rsvp .sj-form .sj-cancel { margin-top: 0; }
/* The site's credit line under the design: above the fixed garden */
.sj-page + p { position: relative; z-index: 1; }
`;
