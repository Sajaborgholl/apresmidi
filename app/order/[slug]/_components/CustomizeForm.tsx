import { useState } from "react";
import { Image as ImageIcon } from "@phosphor-icons/react";
import type { TemplateFieldManifest } from "@/lib/templates/registry";
import { ALLOWED_PHOTO_TYPES, MAX_PHOTO_SIZE_MB } from "@/lib/types";
import { MAX_LENGTH } from "@/lib/validation";
import { formatDay, wallClockDate } from "@/lib/calendar";

const MAX_PHOTO_SIZE_BYTES = MAX_PHOTO_SIZE_MB * 1024 * 1024;

// Plain-string values for every possible field. CustomizeForm only reads
// the ones a given template's manifest actually turns on — the rest are
// simply ignored/not rendered.
// (The host's email isn't here: it's asked for, confirmed and verified in a
// dialog at "Continue to payment" — EmailVerifyDialog.tsx.)
export type CustomizeValues = {
  host_names: string;
  event_date: string;
  venue_name: string;
  venue_map_url: string;
  dress_code: string;
  guest_message: string;
  highlight_1: string;
  highlight_2: string;
  highlight_3: string;
};

export const EMPTY_VALUES: CustomizeValues = {
  host_names: "",
  event_date: "",
  venue_name: "",
  venue_map_url: "",
  dress_code: "",
  guest_message: "",
  highlight_1: "",
  highlight_2: "",
  highlight_3: "",
};

// No width baked in here — composed with the actual width utility at each
// call site instead, since a fixed-width field (the country code select)
// combined with this via a template literal would otherwise have both
// `w-full` and `w-24` in its class list, an ordering-dependent conflict
// that isn't guaranteed to resolve to the narrower one.
const inputFieldClass =
  "rounded-xl border-[1.5px] border-black/15 px-3.5 py-2.5 text-[14.5px] text-[var(--ink)] outline-none transition focus:border-[var(--blue-dark)] focus:bg-white";
const labelClass = "mb-1.5 block text-[12.5px] font-semibold text-[var(--ink)]/65";
const hintClass = "mt-1 text-[11px] text-[var(--ink)]/45";
// For the groups (several inputs under one heading): a fieldset and legend
// instead of a label, with the browser's own fieldset look taken off.
const fieldsetClass = "m-0 min-w-0 border-0 p-0";

// Every field's id, so each visible label is tied to its input and a screen
// reader reads the label, not the placeholder.
const fieldId = (name: string) => `customize-${name}`;

// "Saturday 22 May 2027 at 6:00 PM": the date field shows it month first
// ("05/22/2027 06:00 PM"), which reads wrong outside the US. Written out the
// way the dashboard writes it, from the typed numbers (no timezone shift).
function dateInWords(value: string): string | null {
  const d = wallClockDate(value);
  if (!d) return null;
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${formatDay(d, { weekday: true, year: true, utc: false })} at ${time}`;
}

// Renders only the inputs a given template's field manifest (step 1) says
// it actually uses — e.g. Bachelorette shows no photo pickers at all, while
// Classic shows every field plus 3 photo slots. Controlled (value + onChange) so the live preview reacts
// instantly to typing — still has real `name` attributes too, so
// submitting this as a normal form keeps working via FormData.
export default function CustomizeForm({
  fields,
  category,
  values,
  onValueChange,
  photoPreviews,
  onPhotoChange,
  edit = false,
}: {
  fields: TemplateFieldManifest;
  category: string;
  values: CustomizeValues;
  onValueChange: (name: keyof CustomizeValues, value: string) => void;
  photoPreviews: (string | undefined)[];
  onPhotoChange: (index: number, file: File | null) => void;
  // Editing a live invitation from the dashboard: white fields, like the
  // dashboard's own forms, and the date written out under its field.
  edit?: boolean;
}) {
  const inputClass = `w-full ${inputFieldClass} ${edit ? "bg-white" : "bg-[var(--cream)]"}`;
  const eventDateWords = edit ? dateInWords(values.event_date) : null;
  // Birthdays and bachelorettes are celebrating one person, unlike a
  // wedding's two hosts — so the field asks for (and previews) a single
  // name instead of a "Name & Name" pair.
  const isSingleHost = category === "birthday" || category === "bachelorette";
  // Local to this component — CustomizePanel only needs to know about
  // valid selections (it drives the live preview + the real upload), not
  // rejected ones.
  const [photoErrors, setPhotoErrors] = useState<(string | undefined)[]>([]);

  function handlePhotoInputChange(index: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;

    // The server re-checks the real format from the file's bytes; this is
    // just so a host hears about it here, not as a failed submission.
    const error = !file
      ? undefined
      : !(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)
        ? "Please use a JPG, PNG or WebP photo."
        : file.size > MAX_PHOTO_SIZE_BYTES
          ? `That photo is too large — please choose one under ${MAX_PHOTO_SIZE_MB}MB.`
          : undefined;

    if (error) {
      setPhotoErrors((prev) => {
        const next = [...prev];
        next[index] = error;
        return next;
      });
      // Clears the input's own file list too, not just our preview state —
      // otherwise the rejected file would still ride along when the real
      // <form> is submitted, since that reads straight from the browser's
      // native FormData rather than from onPhotoChange's argument.
      e.target.value = "";
      onPhotoChange(index, null);
      return;
    }

    setPhotoErrors((prev) => {
      const next = [...prev];
      next[index] = undefined;
      return next;
    });
    onPhotoChange(index, file);
  }

  return (
    <div className="flex flex-col gap-5">
      {fields.host_names && (
        <div>
          <label htmlFor={fieldId("host_names")} className={labelClass}>
            {isSingleHost ? "Host name *" : "Host names *"}
          </label>
          <input
            id={fieldId("host_names")}
            name="host_names"
            maxLength={MAX_LENGTH.hostNames}
            required
            placeholder={isSingleHost ? "Alex" : "Alex & Jordan"}
            value={values.host_names}
            onChange={(e) => onValueChange("host_names", e.target.value)}
            className={inputClass}
          />
        </div>
      )}

      {fields.event_date && (
        <div>
          <label htmlFor={fieldId("event_date")} className={labelClass}>
            Event date &amp; time *
          </label>
          <input
            id={fieldId("event_date")}
            name="event_date"
            type="datetime-local"
            required
            value={values.event_date}
            onChange={(e) => onValueChange("event_date", e.target.value)}
            aria-describedby={eventDateWords ? `${fieldId("event_date")}-words` : undefined}
            className={inputClass}
          />
          {eventDateWords && (
            <p id={`${fieldId("event_date")}-words`} className="mt-1 text-[12px] font-medium text-[var(--ink)]/60">
              {eventDateWords}
            </p>
          )}
        </div>
      )}

      {fields.venue_name && (
        <div>
          <label htmlFor={fieldId("venue_name")} className={labelClass}>
            Venue name
          </label>
          <input
            id={fieldId("venue_name")}
            name="venue_name"
            maxLength={MAX_LENGTH.venueName}
            placeholder="The Grand Hall"
            value={values.venue_name}
            onChange={(e) => onValueChange("venue_name", e.target.value)}
            className={inputClass}
          />
        </div>
      )}

      {fields.venue_map_url && (
        <div>
          <label htmlFor={fieldId("venue_map_url")} className={labelClass}>
            Venue map link
          </label>
          <input
            id={fieldId("venue_map_url")}
            name="venue_map_url"
            maxLength={MAX_LENGTH.venueMapUrl}
            // Text, not type="url": the browser would reject a pasted
            // "maps.app.goo.gl/…" without https://, which the server accepts
            // and completes (lib/validation.ts).
            type="text"
            inputMode="url"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="https://maps.google.com/..."
            aria-describedby={`${fieldId("venue_map_url")}-hint`}
            value={values.venue_map_url}
            onChange={(e) => onValueChange("venue_map_url", e.target.value)}
            className={inputClass}
          />
          <p id={`${fieldId("venue_map_url")}-hint`} className={hintClass}>
            A Google Maps, Apple Maps or Waze link.
          </p>
        </div>
      )}

      {/* Optional words, only on designs with a place for them. Empty ones
          leave that spot out of the invitation. */}
      {fields.dress_code && (
        <div>
          <label htmlFor={fieldId("dress_code")} className={labelClass}>
            Dress code
          </label>
          <input
            id={fieldId("dress_code")}
            name="dress_code"
            maxLength={MAX_LENGTH.dressCode}
            placeholder="e.g. Cocktail attire"
            aria-describedby={`${fieldId("dress_code")}-hint`}
            value={values.dress_code}
            onChange={(e) => onValueChange("dress_code", e.target.value)}
            className={inputClass}
          />
          <p id={`${fieldId("dress_code")}-hint`} className={hintClass}>
            Optional. Leave it empty to hide it.
          </p>
        </div>
      )}

      {fields.guest_message && (
        <div>
          <label htmlFor={fieldId("guest_message")} className={labelClass}>
            A note for your guests
          </label>
          <textarea
            id={fieldId("guest_message")}
            name="guest_message"
            maxLength={MAX_LENGTH.guestMessage}
            rows={3}
            placeholder="A few words for the people you're inviting"
            aria-describedby={`${fieldId("guest_message")}-hint`}
            value={values.guest_message}
            onChange={(e) => onValueChange("guest_message", e.target.value)}
            className={`${inputClass} resize-y`}
          />
          <p id={`${fieldId("guest_message")}-hint`} className={hintClass}>
            Optional. Leave it empty to hide it.
          </p>
        </div>
      )}

      {(fields.highlights ?? 0) > 0 && (
        <fieldset className={fieldsetClass} aria-describedby={`${fieldId("highlights")}-hint`}>
          <legend className={labelClass}>What to expect</legend>
          <div className="flex flex-col gap-2">
            {(["highlight_1", "highlight_2", "highlight_3"] as const).slice(0, fields.highlights).map((key, i) => (
              <input
                key={key}
                id={fieldId(key)}
                name={key}
                maxLength={MAX_LENGTH.highlight}
                placeholder={["e.g. Dinner and drinks", "e.g. Games and prizes", "e.g. Dancing all night"][i]}
                value={values[key]}
                onChange={(e) => onValueChange(key, e.target.value)}
                className={inputClass}
                aria-label={`What to expect ${i + 1}`}
              />
            ))}
          </div>
          <p id={`${fieldId("highlights")}-hint`} className={hintClass}>
            Optional. Shown under your photos; empty lines are hidden.
          </p>
        </fieldset>
      )}

      {fields.photoCount > 0 && (
        <fieldset className={fieldsetClass} aria-describedby={`${fieldId("photos")}-hint`}>
          <legend className={labelClass}>Photos *</legend>
          <p id={`${fieldId("photos")}-hint`} className="mb-2 -mt-1 text-[11px] text-[var(--ink)]/45">
            {fields.photoCount === 1 ? "A photo is needed" : `All ${fields.photoCount} photos are needed`}. JPG, PNG or
            WebP, max {MAX_PHOTO_SIZE_MB}MB per photo.
          </p>
          <div className="grid grid-cols-3 gap-2.5">
            {Array.from({ length: fields.photoCount }, (_, i) => {
              const preview = photoPreviews[i];
              const inputId = `photo-input-${i}`;
              return (
                <div key={i} className="flex flex-col gap-1">
                  <label
                    htmlFor={inputId}
                    className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border-[1.5px] border-dashed border-black/25 bg-[var(--cream)] text-[11px] text-[var(--ink)]/45 transition hover:border-[var(--blue-dark)] hover:text-[var(--blue-dark)]"
                  >
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt={`Photo ${i + 1}`} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <>
                        <ImageIcon size={20} weight="light" />
                        Photo {i + 1}
                      </>
                    )}
                    <input
                      id={inputId}
                      name={`photo_${i + 1}`}
                      type="file"
                      accept={ALLOWED_PHOTO_TYPES.join(",")}
                      onChange={(e) => handlePhotoInputChange(i, e)}
                      className="absolute h-0 w-0 opacity-0"
                    />
                  </label>
                  {photoErrors[i] && (
                    <p className="text-[10px] font-medium leading-tight" style={{ color: "#B23" }}>
                      {photoErrors[i]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}
