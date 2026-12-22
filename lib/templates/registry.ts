import type { ComponentType } from "react";
import type { Invite } from "@/lib/types";
import type { InviteGuest } from "@/lib/guestRules";
import WeddingClassic from "@/app/i/[slug]/_designs/WeddingClassic";
import WeddingScrapbook from "@/app/i/[slug]/_designs/WeddingScrapbook";
import WeddingBlushBow from "@/app/i/[slug]/_designs/WeddingBlushBow";
import WeddingRetroAirmail from "@/app/i/[slug]/_designs/WeddingRetroAirmail";
import WeddingPastelGarden from "@/app/i/[slug]/_designs/WeddingPastelGarden";
import WeddingInkBloom from "@/app/i/[slug]/_designs/WeddingInkBloom";
import BacheloretteCoastal from "@/app/i/[slug]/_designs/BacheloretteCoastal";
import BacheloretteMartini from "@/app/i/[slug]/_designs/BacheloretteMartini";
import BacheloretteDoodle from "@/app/i/[slug]/_designs/BacheloretteDoodle";
import BirthdayDisco from "@/app/i/[slug]/_designs/BirthdayDisco";
import BirthdayCreamPink from "@/app/i/[slug]/_designs/BirthdayCreamPink";
import BirthdayRetroPolaroid from "@/app/i/[slug]/_designs/BirthdayRetroPolaroid";
import BirthdaySabine18 from "@/app/i/[slug]/_designs/BirthdaySabine18";
import ChristmasDinnerLoris from "@/app/i/[slug]/_designs/ChristmasDinnerLoris";
import WeddingSultanJana from "@/app/i/[slug]/_designs/WeddingSultanJana";

// Moved here from app/i/[slug]/_designs/registry.ts: this used to be
// "page-only" code for the invite-rendering route, but the customize page
// (app/order/[slug]) now needs to read it too — to know which fields to
// show per template — so it's genuinely cross-page now, same as
// lib/supabase.ts and lib/types.ts. The actual template *components*
// still live under app/i/[slug]/_designs/, since rendering an invite page
// really is that route's own concern; only this lookup table moved.

// Which of the common Invite fields a given template actually reads, plus
// how many photos it needs. This is what drives the customize page: it
// reads a template's fields here and renders only the matching inputs
// (and the right number of photo upload slots) instead of always showing
// every possible field regardless of template.
//
// Verified against each component's actual `invite.*` usage — not guessed —
// so this should stay in sync with reality. If a template component starts
// reading a field it didn't before (or drops one), update its entry here
// too.
export type TemplateFieldManifest = {
  host_names: boolean;
  event_date: boolean;
  venue_name: boolean;
  venue_map_url: boolean;
  photoCount: number; // 0 if the template doesn't use photos at all
  // Optional words the host writes, only for designs with a place for them
  // (they replace text the design used to make up):
  dress_code?: boolean;
  guest_message?: boolean;
  // How many "What to expect" captions (Cream & Pink: 3).
  highlights?: number;
};

// The single source of truth for "what templates exist." Anything that
// needs to know about templates (routing; the gallery; the customize/order
// flow) reads from this list instead of having its own separate knowledge
// of individual templates.
export type TemplateEntry = {
  slug: string; // must match the `slug` column on the `templates` table
  name: string;
  category: string; // matches a `categories.slug`
  // `embedded`: rendered inside a preview (homepage/template cards, the
  // dashboard's phone, the customize page) rather than opened by a guest.
  // Templates with an opening interaction (Blush Bow's bow) skip it there.
  // `guest`: set on a guest's personal link (their name, seats and reply)
  // and to SAMPLE_GUEST on demos/previews; null on the general link, where
  // templates show "RSVP through your personal invitation" instead of a form.
  component: ComponentType<{ invite: Invite; embedded?: boolean; guest?: InviteGuest | null }>;
  fields: TemplateFieldManifest;
  // The template's own dominant/paper background color. Used to wrap the
  // rendered page in a full-height container of the same color, so if the
  // page's real content is shorter than the viewport it's rendered in (e.g.
  // inside the homepage's scaled-up preview iframe), the leftover space
  // blends with the template instead of showing the site's own background.
  previewBackground: string;
  // The customize page's preview shows this template exactly as guests see
  // the live invitation (opening card, butterfly and all), instead of in
  // `embedded` mode. For designs whose opening is part of what's being sold.
  fullPreview?: boolean;
  // A one-off design made for a single host's own invite: kept out of the
  // gallery, the template pages and the order flow (it can't be bought).
  // Its invite is created by hand (see the design's file).
  private?: boolean;
  // The browser tab and link preview title, for a one-off design whose event
  // has its own name. Otherwise it's "<hosts> invite you".
  pageTitle?: string;
};

export const TEMPLATE_REGISTRY: TemplateEntry[] = [
  {
    slug: "wedding-classic",
    name: "Classic Wedding",
    category: "wedding",
    component: WeddingClassic,
    previewBackground: "#ffffff",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 3,
    },
  },
  {
    slug: "wedding-scrapbook",
    name: "Scrapbook Wedding",
    category: "wedding",
    component: WeddingScrapbook,
    previewBackground: "#EFE6D6",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 1,
    },
  },
  {
    slug: "wedding-blush-bow",
    name: "Blush Bow Wedding",
    category: "wedding",
    component: WeddingBlushBow,
    previewBackground: "#F6C9D3",
    fullPreview: true,
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 2,
      dress_code: true,
    },
  },
  {
    slug: "wedding-retro-airmail",
    name: "Retro Airmail Wedding",
    category: "wedding",
    component: WeddingRetroAirmail,
    previewBackground: "#ffffff",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 2,
    },
  },
  {
    slug: "wedding-pastel-garden",
    name: "Pastel Garden Wedding",
    category: "wedding",
    component: WeddingPastelGarden,
    previewBackground: "#f1ece3",
    fullPreview: true,
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 0,
    },
  },
  {
    slug: "wedding-ink-bloom",
    name: "Ink Bloom Wedding",
    category: "wedding",
    component: WeddingInkBloom,
    previewBackground: "#faf5eb",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 2,
      dress_code: true,
      guest_message: true,
    },
  },
  {
    slug: "bachelorette-coastal",
    name: "Coastal Bachelorette",
    category: "bachelorette",
    component: BacheloretteCoastal,
    previewBackground: "#EDE7DD",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: false,
      photoCount: 0,
    },
  },
  {
    slug: "bachelorette-martini",
    name: "Martini Bachelorette",
    category: "bachelorette",
    component: BacheloretteMartini,
    previewBackground: "#fff5e8",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: false,
      photoCount: 0,
    },
  },
  {
    slug: "bachelorette-doodle",
    name: "Doodle Bachelorette",
    category: "bachelorette",
    component: BacheloretteDoodle,
    previewBackground: "#ffffff",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: false,
      photoCount: 0,
    },
  },
  {
    slug: "birthday-disco",
    name: "Disco Birthday",
    category: "birthday",
    component: BirthdayDisco,
    previewBackground: "#fffdfb",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 1,
    },
  },
  {
    slug: "birthday-cream-pink",
    name: "Cream & Pink Birthday",
    category: "birthday",
    component: BirthdayCreamPink,
    previewBackground: "#f9f7ec",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 6,
      dress_code: true,
      highlights: 3,
    },
  },
  {
    slug: "birthday-retro-polaroid",
    name: "Retro Polaroid Birthday",
    category: "birthday",
    component: BirthdayRetroPolaroid,
    previewBackground: "#efece6",
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 1,
      dress_code: true,
    },
  },
  {
    slug: "birthday-sabine-18",
    name: "Sabine's 18th",
    category: "birthday",
    component: BirthdaySabine18,
    previewBackground: "#e6ded3",
    private: true,
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 1,
    },
  },
  {
    slug: "wedding-sultan-jana",
    name: "Sultan & Jana",
    category: "wedding",
    component: WeddingSultanJana,
    previewBackground: "#f0e8dd",
    fullPreview: true,
    private: true,
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 0,
      dress_code: true,
    },
  },
  {
    slug: "christmas-dinner-loris",
    name: "Christmas Dinner at Loris",
    category: "christmas-dinner",
    pageTitle: "Christmas Dinner at Loris",
    component: ChristmasDinnerLoris,
    previewBackground: "#F2E8DC",
    fullPreview: true,
    private: true,
    fields: {
      host_names: true,
      event_date: true,
      venue_name: true,
      venue_map_url: true,
      photoCount: 0,
      dress_code: true,
    },
  },
];

export function getTemplateBySlug(slug: string | undefined | null): TemplateEntry | undefined {
  return TEMPLATE_REGISTRY.find((t) => t.slug === slug);
}

// True for one-off designs that must not be listed or ordered (TemplateEntry.private).
export function isPrivateTemplate(slug: string | undefined | null): boolean {
  return Boolean(getTemplateBySlug(slug)?.private);
}
