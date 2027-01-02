import { parseWallClock } from "@/lib/calendar";

// The WhatsApp templates guests and hosts receive through Kapso (WhatsApp's
// official API), all in English. Messages a business starts must be templates
// Meta approved beforehand; the variable parts ({{guest_name}}…) are filled
// per message.
//
// This file is the one source for their wording: scripts/kapso-templates.ts
// submits exactly these definitions for approval, the queue fills the same
// variables when sending, and the dashboard's "See message" preview renders
// them — so what hosts preview is what guests get. Plain data and functions,
// no secrets: client components import it too.
//
// Changing wording here means submitting a new template version to Meta
// (approved templates can't be edited): give it a new name (bump
// TEMPLATE_VERSION for all of them, or a suffix for one, like
// "invitation_v2"), run the submit script, and wait for approval before
// deploying.

export const TEMPLATE_VERSION = 1;

export type TemplateKind = "invite" | "reminder" | "note";

export type TemplateDefinition = {
  kind: TemplateKind;
  // Meta template name and language code.
  name: string;
  language: "en";
  body: string;
  footer?: string;
  // A link button to the guest's invitation.
  button?: { text: string };
  // One sample value per variable, required by Meta's review.
  examples: Record<string, string>;
};

const tname = (base: string) => `apresmidi_${base}${TEMPLATE_VERSION > 1 ? `_v${TEMPLATE_VERSION}` : ""}`;

const EXAMPLES = {
  guest_name: "Rami & family",
  host_names: "Jad & Mariana",
  event: "wedding",
  date_text: "on 17 August 2027",
  seats_text: "3 seats are reserved for you",
};

// Worded as a notification ("here is your invitation"): Meta classed the
// first version ("would love for you to join…") as Marketing.
// Current version, approved by Meta as Utility (Dec 2026): worded as a
// booking-style confirmation ("your invitation details… are ready", "confirm
// your attendance"). Utility isn't held back by WhatsApp's per-guest
// marketing limit (error 131049) and reaches US (+1) numbers, which receive
// no marketing templates at all. The previous apresmidi_invitation_v2
// ("Dear…, Here is your invitation…") stays approved as Marketing in Meta.
const INVITE = `Hello {{guest_name}},

Your invitation details from {{host_names}} for their {{event}} {{date_text}} are ready. {{seats_text}}.

Use the button below to view the details and confirm your attendance.`;

// Also factual: Meta classed the first version ("a gentle reminder… they'd
// love to know if you can make it") as Marketing.
// Approved by Meta as Utility (Jan 2027); the previous apresmidi_reminder_v2
// ("you haven't replied yet…") was reclassified as Marketing.
const REMINDER = `Hello {{guest_name}},

Your attendance confirmation for the {{event}} of {{host_names}} {{date_text}} is still pending.

Use the button below to view your invitation details and confirm.`;

// A short note the host writes to guests who have their invitation (a time
// change, parking, a reminder about the dress code). The host's words are the
// {{note}} variable, kept to one paragraph (Meta flattens line breaks in
// variables). Approved by Meta as Utility.
const NOTE = `Hello {{guest_name}},

Here's a note from {{host_names}} about their {{event}}:

{{note}}

Thank you, and see you there.`;

// The longest note a host can write (Meta caps the whole message at 1,024
// characters; this leaves room for the names around it).
export const MAX_NOTE_LENGTH = 500;

const FOOTER = "Sent with Après-midi";

export const TEMPLATES: TemplateDefinition[] = [
  { kind: "invite", name: tname("invitation_u"), language: "en", body: INVITE, footer: FOOTER, button: { text: "View details" }, examples: EXAMPLES },
  { kind: "reminder", name: tname("reminder_u"), language: "en", body: REMINDER, footer: FOOTER, button: { text: "Confirm attendance" }, examples: EXAMPLES },
  {
    kind: "note",
    name: tname("host_note"),
    language: "en",
    body: NOTE,
    footer: FOOTER,
    examples: { guest_name: "Rami Haddad", host_names: "Sultan & Jana", event: "wedding", note: "The ceremony now starts at 7:30 PM instead of 7:00 PM." },
  },
];

export function templateFor(kind: TemplateKind): TemplateDefinition {
  return TEMPLATES.find((t) => t.kind === kind)!;
}

// The variable names a template's body uses, in order of first appearance.
export function templateVariables(body: string): string[] {
  return [...new Set([...body.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];
}

// ---------------------------------------------------------------- values

const EVENT: Record<string, string> = { wedding: "wedding", bachelorette: "bachelorette party", birthday: "birthday celebration", "christmas-dinner": "Christmas dinner" };

// Meta rejects variable values with line breaks, tabs or more than four
// spaces in a row, and empty ones; long values are cut.
export function cleanParam(value: string, max = 200): string {
  const s = String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
  const cut = s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
  return cut || "—";
}

// The event's noun in messages: "wedding", "birthday celebration"…
export function eventNoun(category: string | null): string {
  return EVENT[category ?? ""] ?? "celebration";
}

// The stored time is what the host typed (see lib/calendar.ts), so the date
// is built from those numbers rather than shifted by any timezone.
// "on 22 May 2027", or "soon" when there's no date.
export function dateText(eventDate: string | null): string {
  const t = parseWallClock(eventDate);
  if (!t) return "soon";
  const d = new Date(Date.UTC(t.year, t.month - 1, t.day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return `on ${d}`;
}
function seatsText(n: number) {
  return n === 1 ? "1 seat is reserved for you" : `${n} seats are reserved for you`;
}

export type EventInfo = { hostNames: string; category: string | null; eventDate: string | null };

// Every variable any template might use, for one guest; each template picks
// the ones its body has.
function allValues(e: EventInfo, extra: Record<string, string>): Record<string, string> {
  return {
    host_names: e.hostNames,
    event: eventNoun(e.category),
    date_text: dateText(e.eventDate),
    ...extra,
  };
}

export type FilledTemplate = {
  name: string;
  language: "en";
  params: Record<string, string>;
  // The variable end of the button's address ("" when there's no button).
  buttonSuffix: string;
  // A readable copy of the message, for the dashboard and logs.
  preview: string;
};

function fill(t: TemplateDefinition, values: Record<string, string>, buttonSuffix = "", buttonUrl = ""): FilledTemplate {
  const params: Record<string, string> = {};
  for (const key of templateVariables(t.body)) {
    params[key] = cleanParam(values[key] ?? "", key === "note" ? MAX_NOTE_LENGTH : 200);
  }
  const text = t.body.replace(/\{\{(\w+)\}\}/g, (_, k: string) => params[k] ?? "");
  return {
    name: t.name,
    language: t.language,
    params,
    buttonSuffix,
    preview: `${text}${t.footer ? `\n\n${t.footer}` : ""}${t.button ? `\n\n[${t.button.text}] ${buttonUrl}` : ""}`,
  };
}

export function invitationTemplate(
  e: EventInfo,
  g: { name: string; seats: number },
  link: { siteUrl: string; slug: string; token: string }
): FilledTemplate {
  const suffix = `${link.slug}/g/${link.token}`;
  return fill(
    templateFor("invite"),
    allValues(e, { guest_name: g.name, seats_text: seatsText(g.seats) }),
    suffix,
    `${link.siteUrl}/i/${suffix}`
  );
}

export function reminderTemplate(
  e: EventInfo,
  g: { name: string },
  link: { siteUrl: string; slug: string; token: string }
): FilledTemplate {
  const suffix = `${link.slug}/g/${link.token}`;
  return fill(templateFor("reminder"), allValues(e, { guest_name: g.name }), suffix, `${link.siteUrl}/i/${suffix}`);
}

// The host's note as guests get it. `note` is flattened to one paragraph.
export function noteTemplate(e: EventInfo, g: { name: string }, note: string): FilledTemplate {
  return fill(templateFor("note"), allValues(e, { guest_name: g.name, note }));
}

// ------------------------------------------------------- Meta review request
// The body scripts/kapso-templates.ts sends to Kapso to submit one template
// for Meta's approval. Category UTILITY: transactional messages to people who
// expect them. Meta may re-classify; the script reports what it decides.
export function templateRequest(t: TemplateDefinition, siteUrl: string) {
  const site = siteUrl.replace(/\/+$/, "");
  const vars = templateVariables(t.body);
  return {
    name: t.name,
    language: t.language,
    category: "UTILITY",
    parameter_format: "NAMED",
    components: [
      {
        type: "BODY",
        text: t.body,
        example: { body_text_named_params: vars.map((param_name) => ({ param_name, example: t.examples[param_name] ?? "example" })) },
      },
      ...(t.footer ? [{ type: "FOOTER", text: t.footer }] : []),
      ...(t.button
        ? [
            {
              type: "BUTTONS",
              buttons: [
                { type: "URL", text: t.button.text, url: `${site}/i/{{1}}`, example: [`${site}/i/jad-mariana/g/sAmPlEtOkEn1234567890A`] },
              ],
            },
          ]
        : []),
    ],
  };
}
