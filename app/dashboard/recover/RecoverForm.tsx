"use client";

import { useActionState } from "react";
import { MAX_LENGTH } from "@/lib/validation";
import { requestLinks, type RecoverState } from "./actions";

const ERROR_ID = "recover-email-error";

export function RecoverForm() {
  const [state, formAction, isPending] = useActionState<RecoverState, FormData>(requestLinks, null);
  const invalid = state?.error === "email";

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-3 text-left">
      <label className="text-[13px] font-semibold opacity-70" htmlFor="recover-email">
        Your email
      </label>
      <input
        id="recover-email"
        name="email"
        type="email"
        required
        maxLength={MAX_LENGTH.email}
        placeholder="you@email.com"
        autoComplete="email"
        // React resets the form after the action; the value it resets to is
        // this one, so the typed email survives an error.
        defaultValue={state?.email ?? ""}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? ERROR_ID : undefined}
        className="w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-[14px] focus:border-[var(--blue-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)] aria-invalid:border-[#B45454]"
      />
      {invalid && (
        <p id={ERROR_ID} role="alert" className="text-[13px] font-medium text-[#B45454]">
          Please enter a valid email address.
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="mt-1 w-full rounded-full py-3.5 text-sm font-semibold transition hover:opacity-90 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
        style={{ background: "var(--ink)", color: "var(--cream)" }}
      >
        {isPending ? "Sending…" : "Email me my link"}
      </button>
    </form>
  );
}
