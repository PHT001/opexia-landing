"use client";

import { Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

export type ActionResult = { ok: true; message?: string; at: number } | { ok: false; error: string; at: number };
export type FormAction = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

export const inputCls =
  "w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-panel-2)] px-3 py-2 text-[14px] text-[var(--a-text)] outline-none transition-colors placeholder:text-[var(--a-text-3)] focus:border-[var(--a-blue)] focus:bg-[var(--a-panel)]";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--a-blue)] px-3.5 py-2 text-[13.5px] font-medium text-white shadow-sm transition hover:brightness-110 disabled:opacity-60",
  ghost:
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--a-border-strong)] bg-[var(--a-panel)] px-3 py-1.5 text-[13px] font-medium text-[var(--a-text)] transition-colors hover:bg-[var(--a-panel-2)] disabled:opacity-60",
  subtle:
    "inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium text-[var(--a-text-2)] transition-colors hover:bg-[var(--a-panel-2)] hover:text-[var(--a-text)] disabled:opacity-60",
  danger:
    "inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium text-[var(--a-red)] transition-colors hover:bg-[var(--a-red-soft)] disabled:opacity-60",
};

export function SubmitButton({ children, className = btn.primary, pendingLabel = "Enregistrement…" }: { children: React.ReactNode; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? <Loader2 size={14} className="admin-spin" aria-hidden /> : null}
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Formulaire relié à une action serveur, avec message d'erreur / succès. */
export function ActionForm({
  action,
  children,
  onSuccess,
  className = "space-y-3.5",
  resetOnSuccess = false,
  showSuccess = false,
  id,
}: {
  id?: string;
  action: FormAction;
  children: React.ReactNode;
  onSuccess?: () => void;
  className?: string;
  resetOnSuccess?: boolean;
  showSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef<number>(0);
  useEffect(() => {
    if (state?.ok && state.at !== last.current) {
      last.current = state.at;
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, onSuccess, resetOnSuccess]);
  return (
    <form ref={ref} id={id} action={formAction} className={className}>
      {children}
      {state && !state.ok ? (
        <p role="alert" className="rounded-lg bg-[var(--a-red-soft)] px-3 py-2 text-[13px] text-[var(--a-red)]">
          {state.error}
        </p>
      ) : null}
      {state?.ok && showSuccess && state.message ? (
        <p role="status" className="rounded-lg bg-[var(--a-green-soft)] px-3 py-2 text-[13px] text-[var(--a-green)]">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** Bouton qui ouvre une fenêtre (dialog natif) contenant un formulaire. */
export function DialogButton({
  label,
  title,
  icon = "plus",
  triggerClass = btn.primary,
  children,
  wide = false,
}: {
  label: string;
  title: string;
  icon?: "plus" | "none";
  triggerClass?: string;
  wide?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => {
    ref.current?.close();
    setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        className={triggerClass}
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => ref.current?.showModal());
        }}
      >
        {icon === "plus" ? <Plus size={14} aria-hidden /> : null}
        {label}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        className={`admin-dialog m-auto w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-0 text-[var(--a-text)] shadow-2xl`}
      >
        {open ? (
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
              <button type="button" onClick={close} className={btn.subtle} aria-label="Fermer">
                <X size={16} aria-hidden />
              </button>
            </div>
            {children(close)}
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** Petit bouton d'action (statut, suppression…) avec confirmation optionnelle. */
export function InlineAction({
  action,
  fields,
  label,
  confirm,
  className = btn.subtle,
  icon,
  title,
}: {
  action: FormAction;
  fields: Record<string, string>;
  label?: string;
  confirm?: string;
  className?: string;
  icon?: "trash" | "check";
  title?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className="inline"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <InlineSubmit className={className} title={title ?? label}>
        {icon === "trash" ? <Trash2 size={14} aria-hidden /> : null}
        {icon === "check" ? <Check size={13} strokeWidth={3} aria-hidden /> : null}
        {label ? <span>{label}</span> : null}
      </InlineSubmit>
      {state && !state.ok ? (
        <span role="alert" className="ml-2 text-[12px] text-[var(--a-red)]">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}

function InlineSubmit({ children, className, title }: { children: React.ReactNode; className: string; title?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} title={title} aria-label={title}>
      {pending ? <Loader2 size={14} className="admin-spin" aria-hidden /> : children}
    </button>
  );
}

export function Field({ label, children, hint, className = "" }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[12.5px] font-medium text-[var(--a-text-2)]">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11.5px] text-[var(--a-text-3)]">{hint}</span> : null}
    </label>
  );
}

export function FormActions({ onCancel, submit = "Enregistrer" }: { onCancel?: () => void; submit?: string }) {
  return (
    <div className="flex justify-end gap-2 pt-1">
      {onCancel ? (
        <button type="button" onClick={onCancel} className={btn.ghost}>
          Annuler
        </button>
      ) : null}
      <SubmitButton>{submit}</SubmitButton>
    </div>
  );
}
