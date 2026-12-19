import { NextResponse } from "next/server";
import { STATS_SITES, originAllowed, recordHit } from "@/lib/admin/stats";
import { isStoreConfigured } from "@/lib/admin/store";

/**
 * Point de collecte de la mesure d'audience (pages vues agrégées).
 * Public par nature, mais : origine vérifiée (sites clients uniquement),
 * corps borné, robots ignorés, aucune IP ni cookie enregistrés.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|facebookexternalhit|curl|wget|python|axios/i;
const hits = new Map<string, { n: number; t: number }>();

function limited(ipKey: string): boolean {
  const now = Date.now();
  const e = hits.get(ipKey);
  if (!e || now - e.t > 60_000) {
    hits.set(ipKey, { n: 1, t: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  e.n++;
  return e.n > 60;
}

function cors(origin: string | null): Record<string, string> {
  return origin ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const done = (status = 204) => new NextResponse(null, { status, headers: { ...cors(origin), "Cache-Control": "no-store" } });

  const raw = (await req.text().catch(() => "")).slice(0, 2048);
  let body: { s?: unknown; p?: unknown; r?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return done(400);
  }
  const site = typeof body.s === "string" ? body.s : "";
  if (!STATS_SITES[site] || !originAllowed(site, origin)) return new NextResponse(null, { status: 403 });
  if (BOT.test(req.headers.get("user-agent") || "")) return done();
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (limited(`${site}:${ip}`)) return done(429);
  if (!isStoreConfigured()) return done(503);

  let path = typeof body.p === "string" ? body.p : "/";
  path = path.split(/[?#]/)[0].slice(0, 160) || "/";
  if (!path.startsWith("/") || /[^\w\-./~%À-ÿ]/.test(path)) path = "/(autre)";

  let refHost: string | null = null;
  if (typeof body.r === "string" && body.r) {
    try {
      const h = new URL(body.r).hostname.replace(/^www\./, "");
      const own = STATS_SITES[site].domains.map((d) => d.replace(/^www\./, ""));
      if (h && !own.includes(h) && !h.endsWith(".vercel.app")) refHost = h.slice(0, 80);
    } catch {
      /* référent illisible */
    }
  }
  try {
    await recordHit(site, path, refHost);
  } catch (e) {
    console.error("[stats] écriture", e instanceof Error ? e.message : e);
    return done(500);
  }
  return done();
}
