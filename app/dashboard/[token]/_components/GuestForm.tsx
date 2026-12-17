"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { COUNTRY_CODES, countryForPhone, dialCodeForCountry } from "@/lib/countryCodes";
import { MAX_SEATS_PER_GUEST, checkGuest, formatPhone } from "@/lib/guestRules";
import { MAX_LENGTH } from "@/lib/validation";
import { withCountryCode } from "../_lib/guestImport";
import { Button } from "./ui";
import { SheetActions, Stepper } from "./ui-client";

export const DEFAULT_COUNTRY = "Lebanon";

// Where most guests' numbers are from, first in every country picker; then
// every country A to Z.
const COMMON_COUNTRIES = ["Lebanon", "United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "France", "United States"];
export function CountryOptions() {
  const common = COMMON_COUNTRIES.flatMap((n) => COUNTRY_CODES.filter((c) => c.name === n));
  return (
    <>
      <optgroup label="Most used">
        {common.map((c) => (
          <option key={c.name} value={c.name}>
            {c.dial} {c.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="All countries">
        {COUNTRY_CODES.filter((c) => !COMMON_COUNTRIES.includes(c.name)).map((c) => (
          <option key={c.name} value={c.name}>
            {c.dial} {c.name}
          </option>
        ))}
      </optgroup>
    </>
  );
}

export const fieldClass =
  "w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-2.5 text-[14px] outline-none transition placeholder:text-[var(--ink)]/30 focus:border-[var(--blue-dark)] focus:ring-4 focus:ring-[var(--blue)]/25";

export type GuestFields = { name: string; phone: string; seats: number };

// A guest who replied through the shared link has no number yet (null).
type InitialGuest = { name: string; phone: string | null; seats: number };

// One guest's fields, stacked for the side panel: used to add a guest and to
// edit one. `onSubmit` returns an error to show, or null when it's saved.
// A guest who replied through the shared link may stay without a number:
// for them the field is optional ("" is sent as no number).
export default function GuestForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: InitialGuest;
  submitLabel: string;
  onSubmit: (guest: GuestFields) => Promise<string | null>;
  onCancel?: () => void;
}) {
  // The country picker is there when editing too, set to the stored
  // number's country, with the rest of the number shown as hosts type it
  // ("70 123 456"), so a local number typed in is read the same way as when
  // adding a guest.
  const storedCountry = initial?.phone ? countryForPhone(initial.phone) : undefined;
  const [country, setCountry] = useState(storedCountry ?? DEFAULT_COUNTRY);
  const [name, setName] = useState(initial?.name ?? "");
  const phoneOptional = Boolean(initial) && !initial?.phone;
  const [phone, setPhone] = useState(() => {
    if (!initial?.phone) return "";
    const shown = formatPhone(initial.phone);
    // "+961 70 123 456" → "70 123 456" (the picker has the +961).
    return storedCountry ? shown.replace(/^\+\d+\s/, "") : shown;
  });
  const [seats, setSeats] = useState(initial?.seats ?? 1);
  const [error, setError] = useState("");
  // Which field the error is about, so it's marked and read out with it.
  const [errorField, setErrorField] = useState<"name" | "phone" | null>(null);
  const [pending, startTransition] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);
  const id = useId();

  function submit(e: FormEvent) {
    e.preventDefault();
    const full = withCountryCode(phone, dialCodeForCountry(country));
    const checked = checkGuest({ name, phone: full, seats }, { phoneOptional });
    if ("error" in checked) {
      setErrorField(/name/i.test(checked.error) ? "name" : /number|code|digits/i.test(checked.error) ? "phone" : null);
      return setError(checked.error);
    }
    setError("");
    setErrorField(null);
    startTransition(async () => {
      const err = await onSubmit(checked.guest);
      if (err) {
        setErrorField(/number/i.test(err) ? "phone" : null);
        return setError(err);
      }
      if (!initial) {
        setName("");
        setPhone("");
        setSeats(1);
        // Ready for the next guest.
        nameRef.current?.focus();
      }
    });
  }

  const label = "flex flex-col gap-1.5 text-[13px] font-semibold text-[var(--ink)]/60";
  const errorId = `${id}-error`;

  return (
    // noValidate: the app's own messages, in its words, instead of the
    // browser's grey bubble.
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <label className={label}>
        Name
        <input
          ref={nameRef}
          dir="auto"
          className={fieldClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_LENGTH.personName}
          placeholder="e.g. Rami Haddad, or The Haddad family"
          data-autofocus=""
          autoComplete="off"
          aria-invalid={errorField === "name" || undefined}
          aria-describedby={errorField === "name" ? errorId : undefined}
          required
        />
      </label>

      <div className={label}>
        <label htmlFor={`${id}-phone`}>WhatsApp number</label>
        <div className="flex gap-2">
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className={`${fieldClass.replace("w-full", "w-[10.5rem]")} shrink-0 truncate`}
            aria-label="Country"
          >
            <CountryOptions />
          </select>
          <input
            id={`${id}-phone`}
            dir="ltr"
            className={`${fieldClass} min-w-0`}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={MAX_LENGTH.phone}
            inputMode="tel"
            autoComplete="off"
            placeholder="70 123 456"
            aria-invalid={errorField === "phone" || undefined}
            aria-describedby={`${id}-phone-hint${errorField === "phone" ? ` ${errorId}` : ""}`}
            required={!phoneOptional}
          />
        </div>
        <span id={`${id}-phone-hint`} className="font-normal text-[var(--ink)]/65">
          {phoneOptional
            ? "Optional: they replied through your shared link. Add their number to send them WhatsApp messages."
            : "Their invitation is sent to this number."}
        </span>
      </div>

      <div className={label}>
        <span>Seats reserved</span>
        <Stepper value={seats} max={MAX_SEATS_PER_GUEST} onChange={setSeats} label="Seats reserved" unit={["seat", "seats"]} />
        <span className="font-normal text-[var(--ink)]/65">The most people this guest can confirm, themselves included.</span>
      </div>

      {error && (
        <p id={errorId} role="alert" className="rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}

      <SheetActions>
        {onCancel && <Button onClick={onCancel}>Cancel</Button>}
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </SheetActions>
    </form>
  );
}
