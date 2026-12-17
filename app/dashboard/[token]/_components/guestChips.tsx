"use client";

import { useState } from "react";
import { ChatCircleText, Copy } from "@phosphor-icons/react";

// Small tags on a guest's row, the same on the Guests list and the shared
// link's replies.

// Tapping it says what it means (a tooltip can't be reached on a phone or by
// keyboard). Its own blue outline, so it never reads as "Waiting".
export function DuplicateTag() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="relative inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--blue-dark)]/35 bg-white px-2.5 py-[3px] text-[12px] font-semibold leading-none text-[var(--blue-dark)] transition before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] hover:bg-[var(--blue)]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
      >
        <Copy size={12} weight="bold" />
        Possible duplicate
      </button>
      {open && (
        <span role="note" className="basis-full text-[12px] leading-snug text-[var(--ink)]/75">
          Same name as another guest. If it&apos;s the same person, remove one.
        </span>
      )}
    </>
  );
}

// "Message": the guest wrote something with their reply. Opens it under the row.
export function NoteChip({ open, onClick, name }: { open: boolean; onClick: () => void; name: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`${open ? "Hide" : "Read"} ${name}'s message`}
      className="relative inline-flex items-center gap-1 rounded-full bg-[var(--blue)]/25 px-2 py-[3px] text-[12px] font-semibold leading-none text-[var(--blue-dark)] transition before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] hover:bg-[var(--blue)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
    >
      <ChatCircleText size={13} weight="fill" />
      Message
    </button>
  );
}
