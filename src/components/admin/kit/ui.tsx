import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { Tone } from "@/lib/admin/format";

export const TONE: Record<Tone | "blue", { fg: string; bg: string }> = {
  ok: { fg: "var(--a-green)", bg: "var(--a-green-soft)" },
  warn: { fg: "var(--a-amber)", bg: "var(--a-amber-soft)" },
  bad: { fg: "var(--a-red)", bg: "var(--a-red-soft)" },
  muted: { fg: "var(--a-text-3)", bg: "var(--a-panel-2)" },
  blue: { fg: "var(--a-blue)", bg: "var(--a-blue-soft)" },
};

export function PageHeader({ eyebrow, title, intro, actions }: { eyebrow: string; title: string; intro?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="admin-rise mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-[var(--a-blue)]">{eyebrow}</p>
        <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">{title}</h1>
        {intro ? <p className="mt-1 max-w-2xl text-[13.5px] text-[var(--a-text-2)]">{intro}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ children, className = "", title, action, pad = true }: { children: React.ReactNode; className?: string; title?: React.ReactNode; action?: React.ReactNode; pad?: boolean }) {
  return (
    <section className={`admin-rise rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] shadow-[var(--a-shadow)] ${className}`}>
      {title ? (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--a-border)] px-4 py-3 sm:px-5">
          <h2 className="text-[14.5px] font-semibold tracking-tight">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className={pad ? "p-4 sm:p-5" : ""}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--a-panel-2)] text-[var(--a-text-3)]">
        <Icon size={20} aria-hidden />
      </div>
      <p className="text-[14.5px] font-medium">{title}</p>
      {text ? <p className="mt-1 max-w-sm text-[13px] text-[var(--a-text-3)]">{text}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Badge({ tone = "muted", children }: { tone?: Tone | "blue"; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium" style={{ color: t.fg, background: t.bg }}>
      {children}
    </span>
  );
}

export function Stat({ icon: Icon, label, value, hint, tone = "muted", delay = 0 }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: Tone | "blue"; delay?: number }) {
  return (
    <div className="admin-rise rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-4 shadow-[var(--a-shadow)] sm:p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center gap-2 text-[12.5px] text-[var(--a-text-2)]">
        <span style={{ color: TONE[tone].fg }}>
          <Icon size={15} aria-hidden />
        </span>
        {label}
      </div>
      <div className="mt-2 text-[22px] font-semibold tracking-tight tabular-nums sm:text-[26px]">{value}</div>
      {hint ? <div className="mt-0.5 truncate text-[12px] text-[var(--a-text-3)]">{hint}</div> : null}
    </div>
  );
}

export function Notice({ tone = "blue", children }: { tone?: Tone | "blue"; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <div className="rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed" style={{ borderColor: t.bg, background: t.bg, color: "var(--a-text)" }}>
      {children}
    </div>
  );
}

export function StoreMissing() {
  return (
    <Card>
      <p className="text-[14px] font-medium">Stockage non configuré</p>
      <p className="mt-1 text-[13px] text-[var(--a-text-2)]">
        La variable ADMIN_READ_WRITE_TOKEN (Vercel Blob privé) est absente de cet environnement : les données ne peuvent pas être lues ni enregistrées.
      </p>
    </Card>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: string; count?: number }[]; active: string }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--a-border)]">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === active ? "page" : undefined}
          className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-[13.5px] transition-colors ${
            t.href === active ? "border-[var(--a-blue)] font-medium text-[var(--a-text)]" : "border-transparent text-[var(--a-text-2)] hover:text-[var(--a-text)]"
          }`}
        >
          {t.label}
          {t.count !== undefined ? <span className="rounded-full bg-[var(--a-panel-2)] px-1.5 text-[11px] tabular-nums text-[var(--a-text-3)]">{t.count}</span> : null}
        </Link>
      ))}
    </div>
  );
}
