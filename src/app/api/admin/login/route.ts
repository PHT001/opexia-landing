import { NextResponse } from "next/server";
import {
  allowAttempt,
  isAdminConfigured,
  resetAttempts,
  verifyPassword,
  verifyTotp,
} from "@/lib/admin/credentials";
import { audit, mutateDb } from "@/lib/admin/db";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/admin/session";
import { isStoreConfigured } from "@/lib/admin/store";

/** Journal de connexion (meilleur effort : n'empêche jamais la connexion). */
async function logLogin(kind: "ok" | "echec", ip: string) {
  if (!isStoreConfigured()) return;
  const masked = ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 3).join(".") + ".…";
  try {
    await mutateDb((db) => audit(db, kind === "ok" ? "connexion" : "connexion_echec", `${kind === "ok" ? "Connexion réussie" : "Échec de connexion"} · ${masked}`));
  } catch {
    /* sans incidence */
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC = "Identifiants ou code invalides.";

function clientIp(req: Request): string {
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  const started = Date.now();
  const respond = async (body: object, status: number) => {
    // durée minimale constante pour ne rien révéler par le temps de réponse
    const wait = 600 - (Date.now() - started);
    if (wait > 0) await sleep(wait);
    return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  };

  if (!isAdminConfigured()) return respond({ error: "Espace admin non configuré." }, 503);

  const ip = clientIp(req);
  if (!allowAttempt(ip)) {
    console.warn("[admin] tentatives bloquées", { ip });
    return respond({ error: "Trop de tentatives. Réessaie dans 15 minutes." }, 429);
  }

  let password = "", code = "";
  try {
    const body = (await req.json()) as { password?: unknown; code?: unknown };
    password = typeof body.password === "string" ? body.password : "";
    code = typeof body.code === "string" ? body.code.replace(/\s+/g, "") : "";
  } catch {
    return respond({ error: GENERIC }, 400);
  }

  // on évalue toujours les deux pour ne pas révéler lequel est faux
  const passOk = verifyPassword(password);
  const codeOk = passOk ? verifyTotp(code) : (verifyTotp("000000"), false);
  if (!passOk || !codeOk) {
    console.warn("[admin] échec de connexion", { ip, at: new Date().toISOString() });
    await logLogin("echec", ip);
    return respond({ error: GENERIC }, 401);
  }

  resetAttempts(ip);
  await logLogin("ok", ip);
  const token = await createSessionToken();
  const res = await respond({ ok: true }, 200);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
