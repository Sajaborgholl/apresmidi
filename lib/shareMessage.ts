import { formatReplyBy } from "@/lib/calendar";
import { dateText, eventNoun, type EventInfo } from "@/lib/whatsappTemplates";

// The words that go with a guest's personal link when the host sends it
// themselves (their own WhatsApp, the share menu, a copied link) — unlike
// lib/whatsappTemplates.ts, which Meta approves for the Après-midi number.
// The host can rewrite the invitation once (invites.share_message); "{name}"
// becomes each guest's first name (greetingName), "{link}" their personal
// link, and "{hosts}", "{event}" and "{date}" the event's own words. Plain
// functions: the dashboard's browser code uses them.

export const SHARE_MESSAGE_MAX = 1000;

// How to greet a guest: their first name ("Saja Borghol" → "Saja"), or the
// whole name when it's more than one person ("Rami & Lina", "Rami and
// Lina", "رامي و لينا", "the Haddads, Saads", "The Haddad family"). A
// title, kunya or "Abd" keeps the word after it ("Dr. Rami", "Abou Elie",
// "Um Karim", "Abdel Karim"). The same name every screen uses when it talks
// about a guest.
const KEEPS_NEXT_WORD = new Set([
  "dr", "mr", "mrs", "ms", "miss", "prof", "sheikh", "sheikha", "father", "fr", "sister", "aunt", "auntie", "uncle",
  "abou", "abu", "um", "umm", "em", "abd", "abdel", "abdul", "abdal",
  "أبو", "ابو", "أم", "ام", "عبد", "د", "الدكتور", "الشيخ",
]);
export function greetingName(name: string): string {
  const n = String(name ?? "").trim().replace(/\s+/g, " ");
  if (/&|,|\+|\band\b|\sو\s/i.test(n)) return n;
  if (/\bfamily\b|عائلة|^the\s/i.test(n)) return n;
  const words = n.split(" ");
  const first = (words[0] ?? "").replace(/\.$/, "").toLowerCase();
  if (KEEPS_NEXT_WORD.has(first) && words.length > 1) return `${words[0]} ${words[1]}`;
  return words[0] || n;
}

// The suggested text. The event's names, kind and date are placeholders,
// filled in when each message is made, so changing the date later reaches
// every message (unlike words typed in by hand).
export const DEFAULT_SHARE_MESSAGE =
  "Hi {name}! You're invited to {hosts}'s {event} {date}. Here's your personal invitation, with all the details and where to reply: {link}";
export function defaultShareMessage(): string {
  return DEFAULT_SHARE_MESSAGE;
}

// Fills one guest's message. The link always goes in, even if the host's
// text dropped "{link}".
export function fillShareMessage(template: string, e: EventInfo, guest: { name: string }, link: string): string {
  let text = template
    .replace(/\{name\}/gi, greetingName(guest.name))
    .replace(/\{hosts\}/gi, e.hostNames)
    .replace(/\{event\}/gi, eventNoun(e.category))
    .replace(/\{date\}/gi, dateText(e.eventDate));
  text = /\{link\}/i.test(text) ? text.replace(/\{link\}/gi, link) : `${text.trimEnd()} ${link}`;
  return text;
}

export function shareMessage(custom: string | null, e: EventInfo, guest: { name: string }, link: string): string {
  return fillShareMessage(custom?.trim() || DEFAULT_SHARE_MESSAGE, e, guest, link);
}

// A nudge for a guest who hasn't replied, from the host's own phone.
export function shareReminder(e: EventInfo & { replyBy: string | null }, guest: { name: string }, link: string): string {
  const by = e.replyBy ? ` by ${formatReplyBy(e.replyBy)}` : "";
  return `Hi ${greetingName(guest.name)}! Just a reminder to reply to ${e.hostNames}'s invitation${by}. It only takes a moment: ${link}`;
}

// The words for a group chat or a post: "You're invited to Jad & Mariana's
// wedding on 17 August 2027! Open the invitation and reply here: {link}".
// `canReply`: the shared reply link (or false for the view-only link).
export function groupShareText(e: EventInfo, link: string, canReply: boolean): string {
  return `You're invited to ${e.hostNames}'s ${eventNoun(e.category)} ${dateText(e.eventDate)}! ${
    canReply ? "Open the invitation and reply here" : "See the invitation"
  }: ${link}`;
}

// WhatsApp's "open a chat with this message" address. `digits` is the
// guest's number as stored (country code, digits only).
export function whatsappChatUrl(digits: string, text: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
