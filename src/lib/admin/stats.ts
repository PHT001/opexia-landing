import "server-only";
import { readJson, updateJson } from "./store";

/**
 * Mesure d'audience maison, sans cookie et sans adresse IP enregistrée :
 * seuls des compteurs agrégés par jour (pages vues, pages, sites référents).
 * Un document privé par site et par mois.
 */

export type DayStats = { v: number; paths: Record<string, number>; refs: Record<string, number> };
export type MonthStats = { days: Record<string, DayStats> };

export const STATS_SITES: Record<string, { domains: string[]; project: string }> = {
  cedim: { domains: ["cedim-diag.fr", "www.cedim-diag.fr"], project: "cedim" },
  emajor: { domains: ["emajor.fr", "www.emajor.fr"], project: "emajor-site" },
  congrega: { domains: ["congrega-psychanalyse.fr", "www.congrega-psychanalyse.fr"], project: "congrega-psychanalyse" },
};

export function originAllowed(site: string, origin: string | null): boolean {
  const def = STATS_SITES[site];
  if (!def || !origin) return false;
  let host: string;
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:") return false;
    host = u.hostname;
  } catch {
    return false;
  }
  if (def.domains.includes(host)) return true;
  // aperçus Vercel du projet (ex. emajor-site-git-stats-pht001s-projects.vercel.app)
  return new RegExp(`^${def.project}-[a-z0-9-]+-pht001s-projects\\.vercel\\.app$`).test(host);
}

const key = (site: string, month: string) => `stats/${site}/${month}.json`;
const MAX_KEYS = 200;

function bump(rec: Record<string, number>, k: string) {
  if (k in rec || Object.keys(rec).length < MAX_KEYS) rec[k] = (rec[k] ?? 0) + 1;
  else rec["(autres)"] = (rec["(autres)"] ?? 0) + 1;
}

export async function recordHit(site: string, path: string, refHost: string | null): Promise<void> {
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  await updateJson<MonthStats>(key(site, day.slice(0, 7)), () => ({ days: {} }), (m) => {
    const d = (m.days[day] ??= { v: 0, paths: {}, refs: {} });
    d.v++;
    bump(d.paths, path);
    if (refHost) bump(d.refs, refHost);
  });
}

export type SiteStats = {
  days: { date: string; v: number }[];
  total: number;
  prevTotal: number;
  topPaths: [string, number][];
  topRefs: [string, number][];
  hasData: boolean;
};

/** Statistiques sur N jours (lit au plus 3 documents mensuels). */
export async function siteStats(site: string, nDays = 30): Promise<SiteStats> {
  const dates: string[] = [];
  const now = Date.now();
  for (let i = nDays * 2 - 1; i >= 0; i--) {
    dates.push(new Date(now - i * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
  }
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const docs = await Promise.all(months.map((m) => readJson<MonthStats>(key(site, m)).then((r) => r.data)));
  const all: Record<string, DayStats> = {};
  for (const d of docs) if (d) Object.assign(all, d.days);
  const recent = dates.slice(nDays);
  const before = dates.slice(0, nDays);
  const paths: Record<string, number> = {};
  const refs: Record<string, number> = {};
  for (const d of recent) {
    const s = all[d];
    if (!s) continue;
    for (const [k, n] of Object.entries(s.paths)) paths[k] = (paths[k] ?? 0) + n;
    for (const [k, n] of Object.entries(s.refs)) refs[k] = (refs[k] ?? 0) + n;
  }
  const days = recent.map((date) => ({ date, v: all[date]?.v ?? 0 }));
  const total = days.reduce((a, b) => a + b.v, 0);
  const prevTotal = before.reduce((a, d) => a + (all[d]?.v ?? 0), 0);
  const sort = (r: Record<string, number>) => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 8);
  return { days, total, prevTotal, topPaths: sort(paths), topRefs: sort(refs), hasData: Object.keys(all).length > 0 };
}
