import "server-only";
import { revalidatePath } from "next/cache";
import { UnauthorizedError, requireAdmin } from "./guard";
import { StoreUnavailableError } from "./store";
import { InputError } from "./validate";

export type ActionResult = { ok: true; message?: string; at: number } | { ok: false; error: string; at: number };

/** Enveloppe commune : authentification serveur, erreurs propres, rafraîchissement. */
export async function runAction(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    await requireAdmin();
    const message = (await fn()) || undefined;
    revalidatePath("/admin", "layout");
    return { ok: true, message, at: Date.now() };
  } catch (e) {
    if (e instanceof UnauthorizedError) return { ok: false, error: "Session expirée : reconnecte-toi.", at: Date.now() };
    if (e instanceof InputError) return { ok: false, error: e.message, at: Date.now() };
    if (e instanceof StoreUnavailableError) return { ok: false, error: e.message, at: Date.now() };
    console.error("[admin] action", e instanceof Error ? e.message : e);
    return { ok: false, error: e instanceof Error && e.message.length < 140 ? e.message : "Erreur inattendue.", at: Date.now() };
  }
}
