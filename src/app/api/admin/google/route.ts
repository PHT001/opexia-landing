import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { allowAttempt, resetAttempts } from "@/lib/admin/credentials";
import { audit, mutateDb } from "@/lib/admin/db";
import {
  NONCE_COOKIE,
  NONCE_TTL_SECONDS,
  isGoogleConfigured,
  issueNonce,
  readNonce,
  verifyGoogleCredential,
} from "@/lib/admin/google";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/admin/session";
import { isStoreConfigured } from "@/lib/admin/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const GENERIC = "Connexion Google refusée.";

const nonceCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
  maxAge: NONCE_TTL_SECONDS,
};

function clientIp(req: Request): string {
  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function logLogin(ok: boolean, ip: string) {
  if (!isStoreConfigured()) return;
  const masked = ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 3).join(".") + ".…";
  try {
    await mutateDb((db) =>
      audit(db, ok ? "connexion" : "connexion_echec", `${ok ? "Connexion Google réussie" : "Échec de connexion Google"} · ${masked}`),
    );
  } catch {
    /* sans incidence */
  }
}

/** Délivre un nonce à usage unique (scellé dans un cookie httpOnly signé). */
export async function GET() {
  if (!isGoogleConfigured()) return NextResponse.json({ error: "Non configuré." }, { status: 503, headers: NO_STORE });
  const { nonce, cookie } = issueNonce();
  const res = NextResponse.json({ nonce }, { headers: NO_STORE });
  res.cookies.set(NONCE_COOKIE, cookie, nonceCookieOptions);
  return res;
}

/** Reçoit le jeton Google, le vérifie côté serveur, ouvre la même session que le mot de passe. */
export async function POST(req: Request) {
  if (!isGoogleConfigured()) return NextResponse.json({ error: "Non configuré." }, { status: 503, headers: NO_STORE });

  const ip = clientIp(req);
  if (!allowAttempt(ip)) {
    return NextResponse.json({ error: "Trop de tentatives. Réessaie dans 15 minutes." }, { status: 429, headers: NO_STORE });
  }

  const store = await cookies();
  const nonce = readNonce(store.get(NONCE_COOKIE)?.value);

  let credential = "";
  try {
    const body = (await req.json()) as { credential?: unknown };
    credential = typeof body.credential === "string" ? body.credential : "";
  } catch {
    /* credential vide → refus */
  }

  const ok = Boolean(nonce && credential) && (await verifyGoogleCredential(credential, nonce as string));
  if (!ok) {
    console.warn("[admin] échec de connexion Google", { ip, at: new Date().toISOString() });
    await logLogin(false, ip);
    const res = NextResponse.json({ error: GENERIC }, { status: 401, headers: NO_STORE });
    res.cookies.set(NONCE_COOKIE, "", { ...nonceCookieOptions, maxAge: 0 });
    return res;
  }

  resetAttempts(ip);
  await logLogin(true, ip);
  const token = await createSessionToken();
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  res.cookies.set(NONCE_COOKIE, "", { ...nonceCookieOptions, maxAge: 0 }); // usage unique
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
