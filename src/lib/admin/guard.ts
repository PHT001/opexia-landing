import "server-only";
import { cookies } from "next/headers";
import { loadDb } from "./db";
import { SESSION_COOKIE, readSessionToken, type SessionPayload } from "./session";
import { isStoreConfigured } from "./store";

/** Session courante (signature + expiration + révocation « déconnecter partout »). */
export async function currentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const payload = await readSessionToken(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  if (isStoreConfigured()) {
    try {
      const db = await loadDb();
      if (payload.iat < db.settings.sessionsRevokedBefore) return null;
    } catch (e) {
      console.error("[admin] lecture révocation impossible", e instanceof Error ? e.message : e);
    }
  }
  return payload;
}

/** Vérification côté serveur (défense en profondeur, en plus du proxy). */
export async function isAuthenticated(): Promise<boolean> {
  return (await currentSession()) !== null;
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Non authentifié");
  }
}

/** À appeler en tête de chaque action serveur. */
export async function requireAdmin(): Promise<SessionPayload> {
  const s = await currentSession();
  if (!s) throw new UnauthorizedError();
  return s;
}
