"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type ActionResult, runAction } from "../action-kit";
import { audit, mutateDb } from "../db";
import { SESSION_COOKIE, sessionCookieOptions } from "../session";
import { InputError, email, int, str } from "../validate";

export async function saveIssuer(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const issuer = {
      legalName: str(fd, "legalName", { max: 120, label: "Raison sociale" }),
      address: str(fd, "address", { max: 300, label: "Adresse", multiline: true }),
      siret: str(fd, "siret", { max: 20, label: "SIRET" }).replace(/\s/g, ""),
      vatNumber: str(fd, "vatNumber", { max: 20, label: "N° TVA" }).replace(/\s/g, "").toUpperCase(),
      email: email(fd, "email"),
      iban: str(fd, "iban", { max: 42, label: "IBAN" }).replace(/\s/g, "").toUpperCase(),
      vatMention: str(fd, "vatMention", { max: 200, label: "Mention TVA" }),
    };
    if (issuer.siret && !/^\d{14}$/.test(issuer.siret)) throw new InputError("SIRET : 14 chiffres.");
    if (issuer.iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(issuer.iban)) throw new InputError("IBAN invalide.");
    const invoicePrefix = str(fd, "invoicePrefix", { max: 8, label: "Préfixe" }).toUpperCase() || "OPX";
    if (!/^[A-Z0-9]{1,8}$/.test(invoicePrefix)) throw new InputError("Préfixe : lettres et chiffres seulement.");
    const defaultVatRate = int(fd, "defaultVatRate", { min: 0, max: 30, label: "TVA par défaut" });
    const paymentTermsDays = int(fd, "paymentTermsDays", { min: 0, max: 120, label: "Délai de paiement" });
    await mutateDb((db) => {
      db.settings = { ...db.settings, issuer, invoicePrefix, defaultVatRate, paymentTermsDays };
      audit(db, "reglages", "Informations de facturation modifiées");
    });
    return "Enregistré.";
  });
}

/** Invalide toutes les sessions ouvertes (y compris celle-ci). */
export async function revokeAllSessions(_: ActionResult | null): Promise<ActionResult> {
  const res = await runAction(async () => {
    await mutateDb((db) => {
      db.settings.sessionsRevokedBefore = Math.floor(Date.now() / 1000) + 1;
      audit(db, "securite", "Toutes les sessions ont été déconnectées");
    });
  });
  if (res.ok) {
    (await cookies()).set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
    redirect("/admin/login");
  }
  return res;
}

export async function clearAudit(_: ActionResult | null): Promise<ActionResult> {
  return runAction(async () => {
    await mutateDb((db) => {
      db.audit = [];
      audit(db, "securite", "Journal vidé");
    });
  });
}
