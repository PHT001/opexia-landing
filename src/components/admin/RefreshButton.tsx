"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(() => router.refresh())}
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-lg border border-[var(--a-border-strong)] bg-[var(--a-panel)] px-3 py-1.5 text-[13px] font-medium text-[var(--a-text)] shadow-[var(--a-shadow)] transition-colors hover:bg-[var(--a-panel-2)] disabled:opacity-60"
    >
      <RefreshCw size={14} className={pending ? "admin-spin" : undefined} aria-hidden />
      {pending ? "Vérification…" : "Revérifier"}
    </button>
  );
}
