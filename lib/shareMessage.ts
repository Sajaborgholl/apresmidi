import { formatReplyBy } from "@/lib/calendar";
import { dateText, eventNoun, type EventInfo } from "@/lib/whatsappTemplates";

// The words that go with a guest's personal link when the host sends it
// themselves (their own WhatsApp, the share menu, a copied link) — unlike
// lib/whatsappTemplates.ts, which Meta approves for the Après-midi number.
// The host can rewrite the invitation once (invites.share_message); "{name}"
// becomes each guest's name and "{link}" their personal link. Plain
// functions: the dashboard's browser code uses them.

export const SHARE_MESSAGE_MAX = 1000;

// The suggested text, with this event's words already in it, so what the
// host edits reads like a real message.
export function defaultShareMessage(e: EventInfo): string {
  return `Hi {name}! You're invited to ${e.hostNames}'s ${eventNoun(e.category)} ${dateText(e.eventDate)}. Here's your personal invitation, with all the details and where to reply: {link}`;
}

// Fills one guest's message. The link always goes in, even if the host's
// text dropped "{link}".
export function fillShareMessage(template: string, guest: { name: string }, link: string): string {
  const firstName = guest.name.trim();
  let text = template.replace(/\{name\}/gi, firstName);
  text = /\{link\}/i.test(text) ? text.replace(/\{link\}/gi, link) : `${text.trimEnd()} ${link}`;
  return text;
}

export function shareMessage(custom: string | null, e: EventInfo, guest: { name: string }, link: string): string {
  return fillShareMessage(custom?.trim() || defaultShareMessage(e), guest, link);
}

// A nudge for a guest who hasn't replied, from the host's own phone.
export function shareReminder(e: EventInfo & { replyBy: string | null }, guest: { name: string }, link: string): string {
  const by = e.replyBy ? ` by ${formatReplyBy(e.replyBy)}` : "";
  return `Hi ${guest.name.trim()}! Just a reminder to reply to ${e.hostNames}'s invitation${by}. It only takes a moment: ${link}`;
}

// WhatsApp's "open a chat with this message" address. `digits` is the
// guest's number as stored (country code, digits only).
export function whatsappChatUrl(digits: string, text: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
