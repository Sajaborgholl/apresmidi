"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, DotsThree, Minus, Plus, X } from "@phosphor-icons/react";
import { Button, IconButton } from "./ui";
import { sheetDebugOn, startSheetDebug } from "./sheetDebug";

// The dashboard's interactive building blocks (ui.tsx holds the static
// ones): a side panel, a "⋯" menu, filter tabs and toasts.

// ---------------------------------------------------------------- Sheet

// An open panel is a modal <dialog>: the browser draws it above everything
// and makes the rest of the page unclickable, toasts included. So each open
// panel offers a spot for the toast inside it; the latest one opened wins
// (a confirmation on top of a panel), and ToastView shows the toast there.
const toastSlots: HTMLElement[] = [];
const slotListeners = new Set<() => void>();
function subscribeToastSlots(listener: () => void) {
  slotListeners.add(listener);
  return () => {
    slotListeners.delete(listener);
  };
}
function topToastSlot(): HTMLElement | null {
  return toastSlots[toastSlots.length - 1] ?? null;
}
function changedToastSlots() {
  for (const l of slotListeners) l();
}

// A side panel on wider screens, a bottom sheet on a phone (styles:
// .dash-sheet in globals.css). A native modal <dialog>, so the browser
// handles focus trapping, Esc and the rest of the page going inert.
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "panel",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  // Pinned under the scrolling content: Cancel (or a secondary action)
  // first, the main action last, so the main action is always on the right.
  // A form's submit button goes here too, linked with its `form` attribute.
  footer?: ReactNode;
  // "dialog": a short question ("Remove Rami?"), centred and only as tall as
  // it needs on wider screens instead of a full-height side panel.
  size?: "panel" | "dialog";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // While open, toasts show inside this panel (see toastSlots).
  useEffect(() => {
    const slot = slotRef.current;
    if (!open || !slot) return;
    toastSlots.push(slot);
    changedToastSlots();
    return () => {
      const i = toastSlots.indexOf(slot);
      if (i !== -1) toastSlots.splice(i, 1);
      changedToastSlots();
    };
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      const debug = sheetDebugOn();
      // Safari before 15.4 has no showModal: the panel still opens there.
      if (typeof d.showModal === "function") d.showModal();
      else d.setAttribute("open", "");
      if (debug) startSheetDebug(d);
      // The browser focuses the first button (the ×); a field or button
      // marked data-autofocus takes the focus instead (the name field,
      // Cancel in a confirmation). Not a text field on a touch screen: its
      // keyboard would open while the panel is still sliding up, and iPhone
      // Safari then scrolls the page so the panel ends up out of view. There
      // the host taps the field when they're ready to type.
      const target = d.querySelector<HTMLElement>("[data-autofocus]");
      const opensKeyboard = target?.matches("input:not([type=checkbox]):not([type=radio]), textarea, select");
      if (target && !(opensKeyboard && window.matchMedia("(pointer: coarse)").matches)) target.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={size === "dialog" ? "dash-sheet dash-sheet-dialog" : "dash-sheet"}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself, never on its
      // content (which fills it).
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        // Fills the panel only where the panel has a set height (the side
        // panel on wider screens). Elsewhere the panel takes its content's
        // height: a content "100% of the panel" inside a panel "as tall as
        // its content" came out 0px tall in iPhone Safari 26 (the page
        // dimmed, no panel).
        <div className={`flex max-h-[inherit] flex-col ${size === "panel" ? "md:h-full" : ""}`}>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              <h2 id={titleId} className="display text-[18px] font-bold leading-tight">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-1 text-[13px] text-[var(--ink)]/70">
                  {description}
                </p>
              )}
            </div>
            <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
              <X size={18} />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--line)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 max-sm:[&>*]:flex-1">
              {footer}
            </div>
          )}
          {/* Where toasts appear while this panel is open: just above its buttons. */}
          <div
            ref={slotRef}
            aria-live="polite"
            className={`pointer-events-none absolute inset-x-0 z-10 flex justify-center px-4 ${
              footer ? "bottom-[calc(84px+env(safe-area-inset-bottom))]" : "bottom-[calc(16px+env(safe-area-inset-bottom))]"
            }`}
          />
        </div>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------- SheetActions

// A panel's buttons when they belong to a form inside it: they stay pinned to
// the bottom of the panel while the form scrolls (so they never hide behind a
// phone's keyboard). Cancel or a secondary action first, the main action
// last (on the right); the same order as a Sheet's footer.
export function SheetActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky -bottom-5 z-10 -mx-5 -mb-5 mt-2 flex flex-wrap justify-end gap-2 border-t border-[var(--line)] bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 max-sm:[&>*]:flex-1">
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- Stepper

// "− 2 +": a small whole number (seats, people coming). 44px buttons; the
// arrow keys work on the number too.
export function Stepper({
  value,
  min = 1,
  max,
  onChange,
  label,
  unit,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (n: number) => void;
  label: string;
  // "seat" / "person": read out with the number ("2 seats").
  unit: [singular: string, plural: string];
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full border border-black/15 bg-white transition hover:border-black/30 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]";
  return (
    <div className="flex items-center gap-3">
      <button type="button" aria-label="One fewer" onClick={() => set(value - 1)} disabled={value <= min} className={btn}>
        <Minus size={14} weight="bold" />
      </button>
      <span
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} ${value === 1 ? unit[0] : unit[1]}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") {
            e.preventDefault();
            set(value + 1);
          } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
            e.preventDefault();
            set(value - 1);
          } else if (e.key === "Home") {
            e.preventDefault();
            set(min);
          } else if (e.key === "End") {
            e.preventDefault();
            set(max);
          }
        }}
        className="display w-8 rounded-lg text-center text-[22px] font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue-dark)]"
      >
        {value}
      </span>
      <button type="button" aria-label="One more" onClick={() => set(value + 1)} disabled={value >= max} className={btn}>
        <Plus size={14} weight="bold" />
      </button>
      <span className="text-[13px] font-medium text-[var(--ink)]/65">{value === 1 ? unit[0] : unit[1]}</span>
    </div>
  );
}

// ---------------------------------------------------------------- Confirm

export type ConfirmOptions = { title: string; text?: ReactNode; confirmLabel: string; danger?: boolean };

// An in-app "Are you sure?" (in place of the browser's grey confirm box):
// `await confirm({...})` resolves true on the main button, false on Cancel,
// Esc or a click outside. Render `element` once somewhere in the component.
export function useConfirm() {
  const [request, setRequest] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    []
  );
  function close(ok: boolean) {
    request?.resolve(ok);
    setRequest(null);
  }
  const element = request ? (
    <Sheet
      open
      size="dialog"
      onClose={() => close(false)}
      title={request.title}
      footer={
        <>
          <Button onClick={() => close(false)} data-autofocus="">
            Cancel
          </Button>
          <Button variant={request.danger ? "danger" : "primary"} onClick={() => close(true)}>
            {request.confirmLabel}
          </Button>
        </>
      }
    >
      {request.text ? <p className="text-[14px] leading-relaxed text-[var(--ink)]/70">{request.text}</p> : <span />}
    </Sheet>
  ) : null;
  return { confirm, element };
}

export type Confirm = ReturnType<typeof useConfirm>["confirm"];

// ---------------------------------------------------------------- Menu

// `checked`: one choice of several (a sort order); shown and announced as
// the current one.
export type MenuItem =
  | { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; checked?: boolean; href?: undefined }
  | { label: string; icon?: ReactNode; href: string; danger?: boolean; checked?: undefined; onSelect?: undefined };

// A "⋯" button with a small list of actions. Arrow keys move between items,
// Esc, a click elsewhere or tabbing away closes it. It opens above the
// button when there isn't room below (or always, with `up`: a bar pinned to
// the bottom of the screen). `triggerClassName`: the "⋯"
// button's look, in place of the default (e.g. on a dark bar).
export function Menu({ label, items, up = false, triggerClassName }: { label: string; items: MenuItem[]; up?: boolean; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const [flip, setFlip] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const above = up || flip;

  function toggle() {
    if (!open) {
      // Room for the list below the button, above the phone's tab bar?
      const rect = wrap.current?.getBoundingClientRect();
      const needed = items.length * 46 + 24;
      const bottomBar = window.matchMedia("(min-width: 1024px)").matches ? 0 : 72;
      setFlip(Boolean(rect && window.innerHeight - bottomBar - rect.bottom < needed && rect.top > needed));
    }
    setOpen((o) => !o);
  }

  useEffect(() => {
    if (!open) return;
    // pointerdown, not mousedown: iPhone Safari sends no mousedown for a tap
    // on a part of the page that isn't a button or link.
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    (list.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? list.current?.querySelector<HTMLElement>("[role^=menuitem]"))?.focus();
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKey(e: KeyboardEvent) {
    const els = [...(list.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      wrap.current?.querySelector<HTMLElement>("button")?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      els[(i + 1) % els.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length]?.focus();
    }
  }

  const itemClass = (danger?: boolean) =>
    `flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium transition hover:bg-black/[0.05] focus-visible:bg-black/[0.05] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue-dark)] ${
      danger ? "text-[var(--danger)]" : "text-[var(--ink)]"
    }`;

  return (
    <div
      ref={wrap}
      className="relative"
      onKeyDown={onKey}
      // Closes when the focus moves to something else (Tab away). Not when it
      // moves to nothing: iPhone Safari doesn't focus a tapped button, so
      // tapping an item blurred the menu and closed it before the tap
      // reached the item (no item worked on the phone). Taps outside the
      // menu close it through the pointerdown listener above.
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (open && next && !wrap.current?.contains(next)) setOpen(false);
      }}
    >
      {triggerClassName ? (
        <button type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle} className={triggerClassName}>
          <DotsThree size={20} weight="bold" />
        </button>
      ) : (
        <IconButton label={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          <DotsThree size={20} weight="bold" />
        </IconButton>
      )}
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          className={`dash-pop absolute right-0 z-30 w-56 rounded-2xl ${above ? "bottom-full mb-2" : "top-full mt-1"} border border-[var(--line)] bg-white p-1.5 shadow-[0_12px_40px_rgba(28,24,19,0.14)]`}
        >
          {items.map((it) =>
            it.href !== undefined ? (
              <a
                key={it.label}
                role="menuitem"
                href={it.href}
                target="_blank"
                rel="noopener noreferrer"
                className={itemClass(it.danger)}
                onClick={() => setOpen(false)}
              >
                {it.icon}
                {it.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <button
                key={it.label}
                role={it.checked === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={it.checked}
                type="button"
                className={`${itemClass(it.danger)} ${it.checked ? "font-semibold" : ""}`}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {it.icon}
                <span className="flex-1">{it.label}</span>
                {it.checked && <Check size={16} weight="bold" aria-hidden="true" className="text-[var(--blue-dark)]" />}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Segmented

// Filter buttons with counts: a group of toggle buttons, the pressed one is
// the current filter. Wraps onto a second line when there isn't room.
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    // The tabs wrap onto a second line when there isn't room, at every
    // width, so none (e.g. "Not coming") is ever cut off or hidden.
    <div role="group" aria-label={label} className="flex max-w-full flex-wrap gap-1 self-start rounded-[22px] bg-black/[0.045] p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--blue-dark)] ${
              active ? "bg-white font-semibold text-[var(--ink)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "font-medium text-[var(--ink)]/65 hover:text-[var(--ink)]"
            }`}
          >
            {o.label}
            {o.count !== undefined && <span className={`tabular-nums ${active ? "text-[var(--ink)]/65" : "opacity-80"}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Toast

// A button in the toast ("Undo", "Mark as sent"): pressing it runs onClick
// and closes the toast.
export type ToastAction = { label: string; onClick: () => void };
export type Toast = { id: number; text: string; error?: boolean; action?: ToastAction };
export type ToastOptions = { error?: boolean; action?: ToastAction };
// `say(text)`, `say(text, true)` for an error, or `say(text, { action })`.
export type Say = (text: string, options?: boolean | ToastOptions) => void;

// One short message at a time, bottom-centre: what just happened ("Rami was
// added"). Errors stay 8 seconds and toasts with a button 10; the countdown
// pauses while the pointer is over the toast or focus is in it.
export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const show: Say = useCallback((text, options) => {
    const { error = false, action } = typeof options === "object" ? options : { error: Boolean(options) };
    setToast({ id: Date.now(), text, error, action });
  }, []);
  const dismiss = useCallback(() => setToast(null), []);
  return { toast, show, dismiss };
}

// `raised` lifts it above a bar already pinned to the bottom (the guest
// selection bar). While a panel is open, it shows inside that panel instead,
// where it can be seen and its button pressed.
export function ToastView({ toast, onDismiss, raised }: { toast: Toast | null; onDismiss: () => void; raised?: boolean }) {
  const slot = useSyncExternalStore(subscribeToastSlots, topToastSlot, () => null);
  if (slot) return toast ? createPortal(<ToastBody toast={toast} onDismiss={onDismiss} />, slot) : null;
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 transition-[bottom] ${
        raised ? "bottom-[calc(140px+env(safe-area-inset-bottom))] lg:bottom-[88px]" : "bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-8"
      }`}
    >
      {toast && <ToastBody toast={toast} onDismiss={onDismiss} />}
    </div>
  );
}

function ToastBody({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(onDismiss, toast.error ? 8000 : toast.action ? 10000 : 4500);
    return () => clearTimeout(t);
  }, [paused, toast.id, toast.error, toast.action, onDismiss]);
  return (
        <div
          key={toast.id}
          role={toast.error ? "alert" : "status"}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
          }}
          className={`dash-rise pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-[14px] font-medium shadow-[0_12px_40px_rgba(28,24,19,0.25)] ${
            toast.error ? "bg-[var(--danger)] text-white" : "bg-[var(--ink)] text-[var(--cream)]"
          }`}
        >
          <span dir="auto" className="flex-1 self-center">
            {toast.text}
          </span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                onDismiss();
              }}
              className="relative -my-1 min-h-[32px] shrink-0 rounded-full bg-white/15 px-3.5 text-[13px] font-semibold transition before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="relative -my-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-75 before:absolute before:-inset-1.5 before:content-[''] hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
          >
            <X size={14} />
          </button>
        </div>
  );
}
