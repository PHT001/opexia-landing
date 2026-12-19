import type { Metadata } from "next";
import { CheckCircle2, Download, XCircle } from "lucide-react";
import { ClearAuditButton, IssuerForm, RevokeSessionsButton } from "@/components/admin/forms/SettingsForms";
import { btn } from "@/components/admin/kit/styles";
import { Badge, Card, PageHeader, StoreMissing } from "@/components/admin/kit/ui";
import { publishEnabled } from "@/lib/admin/content";
import { loadDb } from "@/lib/admin/db";
import { fmtDateTime } from "@/lib/admin/format";
import { currentSession } from "@/lib/admin/guard";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Réglages" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
  connexion: "Connexion",
  connexion_echec: "Échec",
  securite: "Sécurité",
  client: "Client",
  facture: "Facture",
  abonnement: "Abonnement",
  tache: "Tâche",
  demande: "Demande",
  contenu: "Contenu",
  reglages: "Réglages",
};

export default async function SettingsPage() {
  const session = await currentSession();
  const storeOk = isStoreConfigured();
  const db = storeOk ? await loadDb() : null;
  const checks = [
    { label: "Mot de passe (haché scrypt)", ok: Boolean(process.env.ADMIN_PASSWORD_HASH) },
    { label: "Double authentification TOTP", ok: Boolean(process.env.ADMIN_TOTP_SECRET) },
    { label: "Secret de session (≥ 32 caractères)", ok: (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32 },
    { label: "Stockage privé (Vercel Blob)", ok: storeOk },
    { label: "Jeton Vercel (suivi + aperçus)", ok: Boolean(process.env.ADMIN_VERCEL_TOKEN) },
  ];

  return (
    <div>
      <PageHeader eyebrow="Réglages" title="Réglages" intro="Sécurité de l'espace, accès, informations de facturation et données." />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <Card title="Sécurité">
          <ul className="space-y-2">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center justify-between gap-3 text-[13.5px]">
                <span>{c.label}</span>
                {c.ok ? <CheckCircle2 size={16} className="text-[var(--a-green)]" aria-label="actif" /> : <XCircle size={16} className="text-[var(--a-red)]" aria-label="absent" />}
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 border-t border-[var(--a-border)] pt-4 text-[12.5px] text-[var(--a-text-2)]">
            <p>Pages et API protégées côté serveur, requêtes d&apos;écriture limitées à la même origine (anti-CSRF), 5 essais de connexion par 15 min, session de 8 h en cookie sécurisé.</p>
            {session ? <p>Session actuelle ouverte le {fmtDateTime(new Date(session.iat * 1000).toISOString())}, expire le {fmtDateTime(new Date(session.exp * 1000).toISOString())}.</p> : null}
          </div>
        </Card>

        <Card title="Accès">
          <p className="text-[13.5px] text-[var(--a-text-2)]">Un seul compte administrateur (mot de passe + code à 6 chiffres de l&apos;application d&apos;authentification). En cas de doute (appareil perdu, session oubliée), coupe toutes les sessions ouvertes.</p>
          <div className="mt-4">{storeOk ? <RevokeSessionsButton /> : null}</div>
          <p className="mt-4 text-[12.5px] text-[var(--a-text-3)]">
            Changer le mot de passe ou le code 2FA : remplacer ADMIN_PASSWORD_HASH / ADMIN_TOTP_SECRET dans les variables Vercel (aucun secret n&apos;est modifiable depuis cette page).
          </p>
        </Card>

        <Card title="Informations de facturation" className="lg:col-span-2">
          {db ? <IssuerForm settings={db.settings} /> : <StoreMissing />}
        </Card>

        <Card title="Journal d'activité" pad={false} action={db?.audit.length ? <ClearAuditButton /> : undefined}>
          {db?.audit.length ? (
            <ul className="max-h-[360px] divide-y divide-[var(--a-border)] overflow-y-auto">
              {db.audit.slice(0, 80).map((e, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-2 sm:px-5">
                  <Badge tone={e.kind === "connexion_echec" ? "bad" : e.kind === "connexion" || e.kind === "securite" ? "blue" : "muted"}>{KIND[e.kind] ?? e.kind}</Badge>
                  <span className="min-w-0 flex-1 truncate text-[13px]">{e.detail}</span>
                  <span className="shrink-0 text-[11.5px] tabular-nums text-[var(--a-text-3)]">{fmtDateTime(e.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-4 text-[13px] text-[var(--a-text-3)]">Aucune entrée pour l&apos;instant.</p>
          )}
        </Card>

        <Card title="Données & publication">
          <div className="space-y-4 text-[13.5px]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">Sauvegarde</p>
                <p className="text-[12.5px] text-[var(--a-text-2)]">Clients, factures, tâches, demandes, réglages : stockage privé Vercel Blob (accès par jeton uniquement, jamais dans le dépôt).</p>
              </div>
              {storeOk ? (
                <a href="/api/admin/export" className={btn.ghost}>
                  <Download size={14} aria-hidden /> Exporter
                </a>
              ) : null}
            </div>
            <div className="flex items-start justify-between gap-3 border-t border-[var(--a-border)] pt-4">
              <div>
                <p className="font-medium">Mise en ligne des contenus</p>
                <p className="text-[12.5px] text-[var(--a-text-2)]">Les modifications de textes et photos créent uniquement des aperçus. La mise en ligne sur les sites clients reste verrouillée tant qu&apos;elle n&apos;est pas validée.</p>
              </div>
              <Badge tone={publishEnabled() ? "warn" : "muted"}>{publishEnabled() ? "Déverrouillée" : "Verrouillée"}</Badge>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
