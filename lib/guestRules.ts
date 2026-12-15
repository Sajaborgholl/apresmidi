import { COUNTRY_CODES } from "@/lib/countryCodes";
import { MAX_LENGTH, WHATSAPP_DIGITS } from "@/lib/validation";

// Rules for a host's guest list, shared by the dashboard's forms (as input
// limits and instant checks) and the server actions that enforce them. Plain
// data and functions, so Client and Server Components can both import it.

// Keep MAX_SEATS_PER_GUEST in step with guests_seats_range in
// supabase/add-guest-list.sql.
export const MAX_SEATS_PER_GUEST = 10;
export const MAX_GUESTS_PER_INVITE = 500;
export const MAX_RSVP_MESSAGE_LENGTH = 1000;

// What a template receives for a personal invitation link: who the guest is,
// how many people they may bring (themselves included), and their reply so
// far. The token identifies them to submitGuestRsvp; it's in their own URL
// already, so handing it to their page reveals nothing new.
export type GuestReply = {
  attending: boolean;
  guest_count: number;
  message: string | null;
};

export type InviteGuest = {
  token: string;
  name: string;
  seats: number;
  reply: GuestReply | null;
  // The sample guest shown on demo invitations: replies aren't saved.
  demo?: boolean;
  // Replies have closed (the deadline or the event's day is over): no new
  // replies or changes (an earlier reply is still shown).
  closed?: boolean;
  // The host's reply deadline, "YYYY-MM-DD", shown as "Please reply by …".
  replyBy?: string | null;
  // The shared reply link (/i/<slug>/r/<code>): there's no guest yet, so the
  // form asks for their name (rsvp.needsName) and how many are coming, and
  // the first reply creates the guest. The page passes a stand-in with name
  // "" and seats MAX_SEATS_PER_GUEST (the most one reply can count).
  open?: { code: string };
};

// The guest on demo invitations (homepage, template pages) and the customize
// preview, so visitors and hosts see the RSVP form. It has no name, so no
// made-up name or greeting appears: templates skip the name parts when it's
// "". Real guests always have a name (checkGuest requires one).
// A real guest token (or shared-link code): 22 URL-safe characters. Stand-ins
// ("sample", "open", "demo") aren't, so links built from them are skipped.
export function isGuestToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{22}$/.test(token);
}

export const SAMPLE_GUEST: InviteGuest = {
  token: "sample",
  name: "",
  seats: 3,
  reply: null,
  demo: true,
};

// phone is "" only from checkGuest's `phoneOptional` (a guest who replied
// through the shared link and still has no number): stored as null.
export type GuestInput = { name: string; phone: string; seats: number };

// A guest's name as typed: inner whitespace collapsed, trimmed. Shared by the
// host's forms and the shared link's reply form.
export function cleanGuestName(raw: unknown): string {
  return String(raw ?? "").replace(/\s+/g, " ").trim();
}

// Cleans and checks one guest as typed by the host (a form row, a spreadsheet
// line or a picked contact). `phone` must already include the country code;
// formatting characters (spaces, dashes, +, parentheses) are dropped.
// Returns the cleaned guest, or the problem written for the host.
// `phoneOptional`: editing a guest who replied through the shared link, who
// may stay without a number (phone comes back as "").
export function checkGuest(
  raw: { name?: unknown; phone?: unknown; seats?: unknown },
  { phoneOptional = false }: { phoneOptional?: boolean } = {}
): { guest: GuestInput } | { error: string } {
  const name = cleanGuestName(raw.name);
  if (!name) return { error: "Add the guest's name." };
  if (name.length > MAX_LENGTH.personName) return { error: `Names can be at most ${MAX_LENGTH.personName} characters.` };

  let phone = toLatinDigits(String(raw.phone ?? "")).trim();
  // "00961…" is the same as "+961…".
  if (phone.startsWith("00")) phone = phone.slice(2);
  phone = phone.replace(/\D/g, "");
  if (phoneOptional && phone === "") {
    const seats = checkSeats(raw.seats);
    return typeof seats === "number" ? { guest: { name, phone: "", seats } } : seats;
  }
  const checked = checkPhone(phone);
  if ("error" in checked) return checked;
  phone = checked.phone;

  const seats = checkSeats(raw.seats);
  if (typeof seats !== "number") return seats;

  return { guest: { name, phone, seats } };
}

// Digits typed on an Arabic or Persian keyboard (٠١٢… / ۰۱۲…), as 0-9.
export function toLatinDigits(text: string): string {
  return text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10));
}

const TOO_SHORT = "That number looks too short. Type it as you'd dial it, e.g. 70 123 456 or 03 123 456.";
const TOO_LONG = "That number looks too long. Check it, and type it as you'd dial it, e.g. 70 123 456.";

// A full number (country code first, digits only) checked digit by digit
// after its country code: Lebanon's are 7 or 8 digits ("3 123 456",
// "70 123 456"); elsewhere 6 to 12, to catch typos without blocking real
// numbers we don't know the rules for. "+961 0…" drops the 0.
export function checkPhone(digits: string): { phone: string } | { error: string } {
  if (digits.length < WHATSAPP_DIGITS.min) return { error: TOO_SHORT };
  const code = DIAL_CODES.find((c) => digits.startsWith(c));
  if (!code) return { error: "Check the country code: this number doesn't start with one we know." };
  let rest = digits.slice(code.length);
  if (code === "961") rest = rest.replace(/^0+/, "");
  const [min, max] = code === "961" ? [7, 8] : [6, 12];
  if (rest.length < min) return { error: TOO_SHORT };
  if (rest.length > max || code.length + rest.length > WHATSAPP_DIGITS.max) return { error: TOO_LONG };
  return { phone: code + rest };
}

// Seats as typed (empty means 1), or the problem written for the host.
export function checkSeats(raw: unknown): number | { error: string } {
  const seatsText = toLatinDigits(String(raw ?? "")).trim();
  const seats = seatsText === "" ? 1 : Number(seatsText);
  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS_PER_GUEST) {
    return { error: `Seats must be a whole number from 1 to ${MAX_SEATS_PER_GUEST}.` };
  }
  return seats;
}

// "+961 70 123 456"-style display of stored digits, for the dashboard. Only
// the country code is split off reliably; the rest is grouped in threes.
export function formatPhone(digits: string): string {
  const all = String(digits ?? "").replace(/\D/g, "");
  // The longest country code it starts with: "961…" is Lebanon, not "96…".
  const code = DIAL_CODES.find((c) => all.startsWith(c) && all.length - c.length >= 6);
  if (!code) return `+${all}`;
  const rest = all.slice(code.length);
  // Ten digits read best 3-3-4 (+1 212 555 0199), nine 3-3-3; otherwise
  // threes from the end, so a short area code leads (+961 70 664 401,
  // +961 3 123 456).
  let groups: string[];
  if (rest.length === 10) groups = [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)];
  else if (rest.length === 9) groups = [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)];
  else {
    groups = [];
    for (let end = rest.length; end > 0; end -= 3) groups.unshift(rest.slice(Math.max(0, end - 3), end));
  }
  return `+${code} ${groups.join(" ")}`;
}

// Every country code, longest first, for formatPhone and checkPhone.
const DIAL_CODES = [...new Set(COUNTRY_CODES.map((c) => c.dial.replace(/\D/g, "")))].sort((a, b) => b.length - a.length);
