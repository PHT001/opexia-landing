import type { Metadata } from "next";
import { BarChart3, Eye, Link2, TrendingDown, TrendingUp } from "lucide-react";
import { Badge, Card, EmptyState, Notice, PageHeader, Stat, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { fmtDay } from "@/lib/admin/format";
import { siteStats } from "@/lib/admin/stats";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Statistiques" };
export const dynamic = "force-dynamic";

/** État d'installation de la mesure sur chaque site (mis à jour à la main, rien d'automatique). */
const INSTALL: Record<string, { state: "apercu" | "non"; note: string }> = {
  cedim: { state: "non", note: "Mesure non installée sur le site." },
  emajor: { state: "apercu", note: "Installée sur une branche d'aperçu uniquement (pas en production)." },
  congrega: { state: "non", note: "Mesure non installée sur le site." },
};

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ site?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Sites" title="Statistiques" /><StoreMissing /></>);
  const { site: q } = await searchParams;
  const site = CLIENT_SITES.find((s) => s.slug === q) ?? CLIENT_SITES[0];
  const all = await Promise.all(CLIENT_SITES.map((s) => siteStats(s.slug, 30).catch(() => null)));
  const st = all[CLIENT_SITES.indexOf(site)];
  const install = INSTALL[site.slug];
  const max = st ? Math.max(1, ...st.days.map((d) => d.v)) : 1;
  const delta = st && st.prevTotal ? Math.round(((st.total - st.prevTotal) / st.prevTotal) * 100) : null;

  return (
    <div>
      <PageHeader eyebrow="Sites" title="Statistiques" intro="Visites des sites clients sur 30 jours. Mesure sans cookie ni adresse IP : uniquement des compteurs de pages vues." />
      <Tabs
        active={`/admin/statistiques?site=${site.slug}`}
        items={CLIENT_SITES.map((s, i) => ({ href: `/admin/statistiques?site=${s.slug}`, label: s.name, count: all[i]?.total ?? 0 }))}
      />

      {st && st.hasData ? (
        <>
          <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
            <Stat icon={Eye} label="Pages vues (30 j)" value={st.total.toLocaleString("fr-FR")} tone="blue" hint={`${Math.round(st.total / 30)} par jour en moyenne`} />
            <Stat icon={delta !== null && delta < 0 ? TrendingDown : TrendingUp} label="Évolution" value={delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta} %`} tone={delta === null ? "muted" : delta < 0 ? "warn" : "ok"} hint="Par rapport aux 30 jours précédents" delay={50} />
            <Stat icon={Link2} label="Sites référents" value={String(st.topRefs.length)} hint={st.topRefs[0] ? `En tête : ${st.topRefs[0][0]}` : "Aucun"} delay={100} />
          </section>
          <Card title={`Pages vues par jour · ${site.domain}`} className="mb-5">
            <div className="flex h-[180px] items-end gap-[3px]" role="img" aria-label={`Pages vues par jour sur 30 jours, total ${st.total}`}>
              {st.days.map((d) => (
                <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${fmtDay(d.date)} : ${d.v}`}>
                  <div className="w-full rounded-t-[3px] bg-[var(--a-blue)] opacity-80 transition-opacity group-hover:opacity-100" style={{ height: `${Math.max(d.v ? 3 : 0, (d.v / max) * 100)}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[11.5px] text-[var(--a-text-3)]">
              <span>{fmtDay(st.days[0].date)}</span>
              <span>Max {max} / jour</span>
              <span>{fmtDay(st.days[st.days.length - 1].date)}</span>
            </div>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <TopList title="Pages les plus vues" rows={st.topPaths} total={st.total} />
            <TopList title="Provenance (sites référents)" rows={st.topRefs} total={st.topRefs.reduce((a, r) => a + r[1], 0)} empty="Accès directs ou moteurs sans référent." />
          </div>
        </>
      ) : (
        <Card>
          <EmptyState
            icon={BarChart3}
            title={install.state === "apercu" ? "En attente des premières visites" : "Mesure non branchée"}
            text={install.state === "apercu" ? "La mesure est installée sur l'aperçu du site : les visites de l'aperçu apparaîtront ici." : "Aucune donnée réelle n'existe encore pour ce site : rien n'est inventé."}
          />
        </Card>
      )}

      <div className="mt-5">
        <Notice tone={install.state === "apercu" ? "warn" : "blue"}>
          <span className="font-medium">{site.name} : </span>
          {install.note} Activer la mesure en production demande d&apos;ajouter une ligne de script sur le site, après validation.
          {install.state === "apercu" ? <Badge tone="warn">aperçu seulement</Badge> : null}
        </Notice>
      </div>
    </div>
  );
}

function TopList({ title, rows, total, empty = "Aucune donnée." }: { title: string; rows: [string, number][]; total: number; empty?: string }) {
  return (
    <Card title={title} pad={false}>
      {rows.length ? (
        <ul className="divide-y divide-[var(--a-border)]">
          {rows.map(([k, n]) => (
            <li key={k} className="relative px-4 py-2 sm:px-5">
              <div className="absolute inset-y-1 left-0 rounded-r bg-[var(--a-blue-soft)]" style={{ width: `${Math.round((n / Math.max(1, total)) * 100)}%` }} />
              <div className="relative flex items-center justify-between gap-3 text-[13px]">
                <span className="truncate font-mono text-[12.5px]">{k}</span>
                <span className="tabular-nums text-[var(--a-text-2)]">{n}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-[13px] text-[var(--a-text-3)]">{empty}</p>
      )}
    </Card>
  );
}
