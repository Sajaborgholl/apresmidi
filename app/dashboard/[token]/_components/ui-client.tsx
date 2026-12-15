"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DotsThree, X } from "@phosphor-icons/react";
import { Button, IconButton } from "./ui";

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
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  // Pinned under the scrolling content (the main action).
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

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
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dash-sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself, never on its
      // content (which fills it).
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="flex h-full max-h-[inherit] flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              <h2 id={titleId} className="display text-[18px] font-bold leading-tight">
                {title}
              </h2>
              {description && <p className="mt-1 text-[13px] text-[var(--ink)]/65">{description}</p>}
            </div>
            <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
              <X size={18} />
            </IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--line)] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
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
      onClose={() => close(false)}
      title={request.title}
      footer={
        <>
          <Button onClick={() => close(false)}>Cancel</Button>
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

export type MenuItem =
  | { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; href?: undefined }
  | { label: string; icon?: ReactNode; href: string; danger?: boolean; onSelect?: undefined };

// A "⋯" button with a small list of actions. Arrow keys move between items,
// Esc or a click elsewhere closes it. `up`: opens above the button (for a
// bar pinned to the bottom of the screen). `triggerClassName`: the "⋯"
// button's look, in place of the default (e.g. on a dark bar).
export function Menu({ label, items, up = false, triggerClassName }: { label: string; items: MenuItem[]; up?: boolean; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    list.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function onKey(e: KeyboardEvent) {
    const els = [...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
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
    `flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium outline-none transition hover:bg-black/[0.05] focus-visible:bg-black/[0.05] ${
      danger ? "text-[var(--danger)]" : "text-[var(--ink)]"
    }`;

  return (
    <div ref={wrap} className="relative" onKeyDown={onKey}>
      {triggerClassName ? (
        <button type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={triggerClassName}>
          <DotsThree size={20} weight="bold" />
        </button>
      ) : (
        <IconButton label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <DotsThree size={20} weight="bold" />
        </IconButton>
      )}
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          className={`dash-pop absolute right-0 z-30 w-52 rounded-2xl ${up ? "bottom-full mb-2" : "top-full mt-1"} border border-[var(--line)] bg-white p-1.5 shadow-[0_12px_40px_rgba(28,24,19,0.14)]`}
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
              </a>
            ) : (
              <button
                key={it.label}
                role="menuitem"
                type="button"
                className={itemClass(it.danger)}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {it.icon}
                {it.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Segmented

// Filter tabs with counts. Scrolls sideways on a narrow screen rather than
// wrapping.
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
    <div role="tablist" aria-label={label} className="flex max-w-full flex-wrap gap-1 self-start rounded-[20px] bg-black/[0.045] p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] transition ${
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
// added"). Errors, and toasts with a button, stay a little longer.
export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show: Say = useCallback((text, options) => {
    const { error = false, action } = typeof options === "object" ? options : { error: Boolean(options) };
    if (timer.current) clearTimeout(timer.current);
    const t = { id: Date.now(), text, error, action };
    setToast(t);
    timer.current = setTimeout(() => setToast((cur) => (cur?.id === t.id ? null : cur)), error ? 8000 : action ? 8000 : 4500);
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
  return (
        <div
          key={toast.id}
          role={toast.error ? "alert" : "status"}
          className={`dash-rise pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-[14px] font-medium shadow-[0_12px_40px_rgba(28,24,19,0.25)] ${
            toast.error ? "bg-[var(--danger)] text-white" : "bg-[var(--ink)] text-[var(--cream)]"
          }`}
        >
          <span className="flex-1">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                onDismiss();
              }}
              className="-my-1 shrink-0 rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold transition hover:bg-white/25"
            >
              {toast.action.label}
            </button>
          )}
          <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-mr-1 shrink-0 rounded-full p-0.5 opacity-70 hover:opacity-100">
            <X size={14} />
          </button>
        </div>
  );
}
