import Image from "next/image";
import {
  ArrowUpRight,
  Ban,
  Globe,
  Inbox,
  LineChart,
  Mail,
  Rocket,
  ShieldCheck,
  Timer,
} from "lucide-react";
import type { ClientSite, DataSource } from "@/lib/admin/clients";
import type { SiteStatus } from "@/lib/admin/monitor";
import {
  type Tone,
  fmtDate,
  fmtDateTime,
  relAgo,
  relDays,
  toneForDays,
  toneForMs,
} from "@/lib/admin/format";

const TONE: Record<Tone, { fg: string; bg: string }> = {
  ok: { fg: "var(--a-green)", bg: "var(--a-green-soft)" },
  warn: { fg: "var(--a-amber)", bg: "var(--a-amber-soft)" },
  bad: { fg: "var(--a-red)", bg: "var(--a-red-soft)" },
  muted: { fg: "var(--a-text-3)", bg: "var(--a-panel-2)" },
};

function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium tabular-nums"
      style={{ color: t.fg, background: t.bg }}
    >
      {children}
    </span>
  );
}

function Row({
  icon: Icon,
  label,
  children,
  sub,
}: {
  icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  label: string;
  children: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 text-[var(--a-text-3)]">
        <Icon size={15} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-[13px] text-[var(--a-text-2)]">{label}</span>
          <span className="text-right text-[13px] font-medium">{children}</span>
        </div>
        {sub && <div className="mt-0.5 text-[12px] leading-snug text-[var(--a-text-3)]">{sub}</div>}
      </div>
    </div>
  );
}

function SourceRow({
  icon,
  label,
  source,
}: {
  icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  label: string;
  source: DataSource;
}) {
  return (
    <Row
      icon={icon}
      label={label}
      sub={source.note}
    >
      {source.state === "exclu" ? (
        <Pill tone="muted">
          <Ban size={11} aria-hidden /> masqué
        </Pill>
      ) : source.state === "non_branche" ? (
        <Pill tone="muted">non branché</Pill>
      ) : (
        <Pill tone="ok">branché</Pill>
      )}
    </Row>
  );
}

function Err({ msg }: { msg: string }) {
  return <Pill tone={msg.startsWith("non branché") ? "muted" : "bad"}>{msg}</Pill>;
}

export function SiteCard({ site, status, index }: { site: ClientSite; status: SiteStatus; index: number }) {
  const up = status.uptime.ok && status.uptime.data.up;
  const headTone: Tone = !status.uptime.ok ? "bad" : up ? toneForMs(status.uptime.data.ms) : "bad";
  const headTone2: Tone = up && headTone === "bad" ? "warn" : headTone;

  return (
    <article
      id={site.slug}
      className="admin-rise flex scroll-mt-24 flex-col rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] shadow-[var(--a-shadow)] transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-[var(--a-border-strong)]"
      style={{ animationDelay: `${80 + index * 70}ms` }}
    >
      {/* En-tête */}
      <header className="flex items-center gap-3.5 border-b border-[var(--a-border)] p-5">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--a-border)]"
          style={{ background: site.logoBg }}
        >
          <Image
            src={site.logo}
            alt={`Logo ${site.name}`}
            width={48}
            height={48}
            unoptimized
            className={site.slug === "cedim" ? "h-auto w-10 object-contain" : "h-12 w-12 object-cover"}
          />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15.5px] font-semibold tracking-tight" title={site.name}>{site.name}</h2>
          <p className="truncate text-[12px] text-[var(--a-text-3)]">{site.tagline}</p>
          <a
            href={`https://${site.domain}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 inline-flex max-w-full items-center gap-0.5 text-[12.5px] text-[var(--a-text-2)] transition-colors hover:text-[var(--a-blue)]"
          >
            <span className="truncate">{site.domain}</span>
            <ArrowUpRight size={12} className="shrink-0" aria-hidden />
          </a>
        </div>
        <div className="shrink-0 self-start">
          {status.uptime.ok ? (
            <Pill tone={headTone2}>
              <span
                className="admin-dot inline-block h-1.5 w-1.5 rounded-full"
                style={{ background: "currentColor" }}
                aria-hidden
              />
              {up ? "En ligne" : `HTTP ${status.uptime.data.status}`}
            </Pill>
          ) : (
            <Pill tone="bad">Hors ligne</Pill>
          )}
        </div>
      </header>

      {/* Détails */}
      <div className="flex-1 divide-y divide-[var(--a-border)] px-5">
        <Row icon={Timer} label="Temps de réponse" sub={status.uptime.ok ? `HTTP ${status.uptime.data.status} · page d'accueil complète` : undefined}>
          {status.uptime.ok ? (
            <Pill tone={toneForMs(status.uptime.data.ms)}>{status.uptime.data.ms} ms</Pill>
          ) : (
            <Err msg={status.uptime.error} />
          )}
        </Row>

        <Row
          icon={Globe}
          label="Domaine"
          sub={
            status.domain.ok
              ? `Échéance ${fmtDate(status.domain.data.expiresAt)} · ${status.domain.data.registrar ?? site.registrar}`
              : undefined
          }
        >
          {status.domain.ok ? (
            <Pill tone={toneForDays(status.domain.data.daysLeft, 90, 21)}>{relDays(status.domain.data.daysLeft)}</Pill>
          ) : (
            <Err msg={status.domain.error} />
          )}
        </Row>

        <Row
          icon={ShieldCheck}
          label="Certificat SSL"
          sub={
            status.ssl.ok
              ? `${status.ssl.data.issuer} · expire le ${fmtDate(status.ssl.data.validTo)} (renouvellement auto Vercel)`
              : undefined
          }
        >
          {status.ssl.ok ? (
            <Pill tone={toneForDays(status.ssl.data.daysLeft, 14, 3)}>valide · {status.ssl.data.daysLeft} j</Pill>
          ) : (
            <Err msg={status.ssl.error} />
          )}
        </Row>

        <Row
          icon={Rocket}
          label="Dernier déploiement"
          sub={
            status.deploy.ok
              ? `${fmtDateTime(status.deploy.data.createdAt)} · ${status.deploy.data.source}${
                  status.deploy.data.commit ? ` · « ${status.deploy.data.commit} »` : ""
                }`
              : undefined
          }
        >
          {status.deploy.ok ? (
            <Pill tone={status.deploy.data.state === "READY" ? "ok" : status.deploy.data.state === "ERROR" ? "bad" : "warn"}>
              {relAgo(status.deploy.data.createdAt)}
            </Pill>
          ) : (
            <Err msg={status.deploy.error} />
          )}
        </Row>

        <Row
          icon={Mail}
          label="E-mails du domaine"
          sub={status.dns.ok && status.dns.data.mx.length ? `MX : ${status.dns.data.mx[0]}` : "Lecture seule, aucun réglage DNS modifiable ici."}
        >
          {status.dns.ok ? (
            <Pill tone={status.dns.data.mailProvider ? "ok" : "muted"}>
              {status.dns.data.mailProvider ?? "aucun MX"}
            </Pill>
          ) : (
            <Err msg={status.dns.error} />
          )}
        </Row>

        <SourceRow icon={LineChart} label="Visites" source={site.sources.visits} />
        <SourceRow icon={Inbox} label="Demandes reçues" source={site.sources.contacts} />
      </div>

      {/* Liens */}
      <footer className="flex flex-wrap gap-1.5 border-t border-[var(--a-border)] p-4">
        {site.links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--a-text-2)] transition-colors hover:border-[var(--a-blue)] hover:text-[var(--a-blue)]"
          >
            {l.label}
            <ArrowUpRight size={12} aria-hidden />
          </a>
        ))}
      </footer>
    </article>
  );
}
