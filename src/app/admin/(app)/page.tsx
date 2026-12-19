import type { Metadata } from "next";
import { Activity, CalendarClock, Gauge, ShieldCheck } from "lucide-react";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { SiteCard } from "@/components/admin/SiteCard";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { fmtDate, fmtTime, relDays, type Tone, toneForDays, toneForMs } from "@/lib/admin/format";
import { checkAll } from "@/lib/admin/monitor";

export const metadata: Metadata = { title: "Suivi des sites" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TONE_FG: Record<Tone, string> = {
  ok: "var(--a-green)",
  warn: "var(--a-amber)",
  bad: "var(--a-red)",
  muted: "var(--a-text-3)",
};

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone = "muted",
  delay,
}: {
  icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  hint: string;
  tone?: Tone;
  delay: number;
}) {
  return (
    <div
      className="admin-rise rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-4 shadow-[var(--a-shadow)] sm:p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center gap-2 text-[12.5px] text-[var(--a-text-2)]">
        <span style={{ color: TONE_FG[tone] }}>
          <Icon size={15} aria-hidden />
        </span>
        {label}
      </div>
      <div className="mt-2 text-[22px] font-semibold tracking-tight tabular-nums sm:text-[26px]">{value}</div>
      <div className="mt-0.5 truncate text-[12px] text-[var(--a-text-3)]">{hint}</div>
    </div>
  );
}

export default async function AdminDashboard() {
  const statuses = await checkAll(CLIENT_SITES);
  const byslug = new Map(statuses.map((s) => [s.slug, s]));

  const upCount = statuses.filter((s) => s.uptime.ok && s.uptime.data.up).length;
  const times = statuses.flatMap((s) => (s.uptime.ok ? [s.uptime.data.ms] : []));
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  const domains = statuses
    .flatMap((s) => (s.domain.ok ? [{ slug: s.slug, ...s.domain.data }] : []))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const nextDomain = domains[0];
  const certs = statuses
    .flatMap((s) => (s.ssl.ok ? [{ slug: s.slug, ...s.ssl.data }] : []))
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const nextCert = certs[0];
  const nameOf = (slug: string) => CLIENT_SITES.find((c) => c.slug === slug)?.name ?? slug;
  const checkedAt = statuses[0]?.checkedAt ?? new Date().toISOString();

  return (
    <div>
      <div className="admin-rise mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-[var(--a-blue)]">Sites clients</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">Suivi des sites</h1>
          <p className="mt-1 text-[13.5px] text-[var(--a-text-2)]">
            Contrôles en direct · vérifié à {fmtTime(checkedAt)}
          </p>
        </div>
        <RefreshButton />
      </div>

      <section aria-label="Indicateurs" className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi
          icon={Activity}
          label="En ligne"
          value={`${upCount}/${statuses.length}`}
          hint={upCount === statuses.length ? "Tous les sites répondent" : "Au moins un site ne répond pas"}
          tone={upCount === statuses.length ? "ok" : "bad"}
          delay={0}
        />
        <Kpi
          icon={Gauge}
          label="Temps de réponse moyen"
          value={avg !== null ? `${avg} ms` : "—"}
          hint="Page d'accueil, depuis le serveur"
          tone={avg !== null ? toneForMs(avg) : "muted"}
          delay={50}
        />
        <Kpi
          icon={CalendarClock}
          label="Prochain domaine à renouveler"
          value={nextDomain ? relDays(nextDomain.daysLeft) : "—"}
          hint={nextDomain ? `${nameOf(nextDomain.slug)} · ${fmtDate(nextDomain.expiresAt)}` : "RDAP indisponible"}
          tone={nextDomain ? toneForDays(nextDomain.daysLeft, 90, 21) : "muted"}
          delay={100}
        />
        <Kpi
          icon={ShieldCheck}
          label="Certificat le plus proche"
          value={nextCert ? `${nextCert.daysLeft} j` : "—"}
          hint={nextCert ? `${nameOf(nextCert.slug)} · renouvelé auto` : "TLS indisponible"}
          tone={nextCert ? toneForDays(nextCert.daysLeft, 14, 3) : "muted"}
          delay={150}
        />
      </section>

      <section aria-label="Sites" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
        {CLIENT_SITES.map((site, i) => {
          const st = byslug.get(site.slug);
          return st ? <SiteCard key={site.slug} site={site} status={st} index={i} /> : null;
        })}
      </section>

      <p className="mt-8 text-[12px] leading-relaxed text-[var(--a-text-3)]">
        Lecture seule : aucune modification de DNS, d&apos;e-mail ni de base de données n&apos;est possible depuis cet espace.
        « Non branché » = aucune source de données réelle n&apos;existe encore pour cette information.
      </p>
    </div>
  );
}
