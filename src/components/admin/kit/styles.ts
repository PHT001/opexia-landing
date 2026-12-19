/** Classes partagées (utilisables côté serveur comme côté client). */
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
