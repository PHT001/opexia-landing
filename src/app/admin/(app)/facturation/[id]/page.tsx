import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { InvoiceButton, InvoiceDelete, InvoiceStatusButton, PrintButton } from "@/components/admin/forms/BillingForms";
import { Badge, Notice, StoreMissing } from "@/components/admin/kit/ui";
import { invoiceTotals, isOverdue, loadDb, today } from "@/lib/admin/db";
import { euro, fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Facture" };
export const dynamic = "force-dynamic";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  if (!isStoreConfigured()) return <StoreMissing />;
  const { id } = await params;
  if (!/^[a-z0-9]{6,32}$/.test(id)) notFound();
  const db = await loadDb();
  const inv = db.invoices.find((i) => i.id === id);
  if (!inv) notFound();
  const client = db.clients.find((c) => c.id === inv.clientId);
  const tot = invoiceTotals(inv);
  const iss = db.settings.issuer;
  const t = today();
  const late = isOverdue(inv, t);
  const clients = db.clients.map((c) => ({ id: c.id, name: c.name }));
  const issuerMissing = !iss.legalName || !iss.siret || !iss.address;

  return (
    <div>
      <div className="admin-no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/facturation" className="inline-flex items-center gap-1.5 text-[13px] text-[var(--a-text-2)] hover:text-[var(--a-text)]">
          <ArrowLeft size={14} aria-hidden /> Facturation
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          {inv.status === "brouillon" ? (
            <>
              <InvoiceDelete id={inv.id} />
              <InvoiceButton inv={inv} clients={clients} defaultVat={db.settings.defaultVatRate} today={t} />
              <InvoiceStatusButton id={inv.id} status="envoyee" label="Émettre la facture" primary confirm="Émettre la facture ? Un numéro définitif sera attribué et elle ne pourra plus être modifiée." />
            </>
          ) : null}
          {inv.status === "envoyee" ? (
            <>
              <InvoiceStatusButton id={inv.id} status="annulee" label="Annuler" confirm="Annuler cette facture ? (elle reste conservée, marquée annulée)" />
              <InvoiceStatusButton id={inv.id} status="payee" label="Marquer payée" primary />
            </>
          ) : null}
          {inv.status !== "brouillon" ? <PrintButton /> : null}
        </div>
      </div>

      {issuerMissing ? (
        <div className="admin-no-print mb-4">
          <Notice tone="warn">
            Tes informations d&apos;émetteur (raison sociale, adresse, SIRET) sont incomplètes : complète-les dans <Link href="/admin/reglages" className="font-medium text-[var(--a-blue)]">Réglages</Link> avant d&apos;envoyer une facture.
          </Notice>
        </div>
      ) : null}

      <article className="admin-rise admin-print-sheet mx-auto max-w-[820px] rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-6 shadow-[var(--a-shadow)] sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="text-[20px] font-semibold tracking-tight">{iss.legalName || "Raison sociale à compléter"}</p>
            <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--a-text-2)]">
              {[iss.address, iss.siret ? `SIRET ${iss.siret}` : "", iss.vatNumber ? `TVA ${iss.vatNumber}` : "", iss.email].filter(Boolean).join("\n")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[12px] uppercase tracking-[0.1em] text-[var(--a-text-3)]">Facture</p>
            <p className="text-[18px] font-semibold tabular-nums">{inv.number || "BROUILLON"}</p>
            <div className="mt-1 flex justify-end">
              <Badge tone={late ? "bad" : inv.status === "payee" ? "ok" : inv.status === "envoyee" ? "blue" : "muted"}>
                {late ? "En retard" : inv.status === "payee" ? `Payée le ${fmtDay(inv.paidAt)}` : inv.status === "envoyee" ? "Envoyée" : inv.status === "annulee" ? "Annulée" : "Brouillon"}
              </Badge>
            </div>
          </div>
        </header>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-[11.5px] uppercase tracking-[0.08em] text-[var(--a-text-3)]">Facturé à</p>
            <p className="mt-1 text-[14px] font-medium">{client?.company || client?.name || "Client supprimé"}</p>
            <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--a-text-2)]">
              {[client?.company ? client.name : "", client?.address, client?.siret ? `SIRET ${client.siret}` : ""].filter(Boolean).join("\n")}
            </p>
          </div>
          <div className="text-[13px] sm:text-right">
            <p><span className="text-[var(--a-text-3)]">Date d&apos;émission : </span>{fmtDay(inv.issueDate)}</p>
            <p><span className="text-[var(--a-text-3)]">Échéance : </span>{fmtDay(inv.dueDate)}</p>
          </div>
        </div>

        <table className="mt-8 w-full text-[13.5px]">
          <thead>
            <tr className="border-b border-[var(--a-border-strong)] text-left text-[12px] text-[var(--a-text-3)]">
              <th className="py-2 font-medium">Désignation</th>
              <th className="py-2 text-right font-medium">Qté</th>
              <th className="py-2 text-right font-medium">PU HT</th>
              <th className="py-2 text-right font-medium">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l, i) => (
              <tr key={i} className="border-b border-[var(--a-border)]">
                <td className="py-2.5 pr-3">{l.label}</td>
                <td className="py-2.5 text-right tabular-nums">{l.qty}</td>
                <td className="py-2.5 text-right tabular-nums">{euro(l.unitCents)}</td>
                <td className="py-2.5 text-right tabular-nums">{euro(Math.round(l.qty * l.unitCents))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 ml-auto w-full max-w-[280px] space-y-1 text-[13.5px]">
          <div className="flex justify-between"><span className="text-[var(--a-text-2)]">Total HT</span><span className="tabular-nums">{euro(tot.ht)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--a-text-2)]">TVA {inv.vatRate} %</span><span className="tabular-nums">{euro(tot.tva)}</span></div>
          <div className="flex justify-between border-t border-[var(--a-border-strong)] pt-1.5 text-[15px] font-semibold"><span>Total TTC</span><span className="tabular-nums">{euro(tot.ttc)}</span></div>
        </div>

        <footer className="mt-10 space-y-1 border-t border-[var(--a-border)] pt-4 text-[11.5px] leading-relaxed text-[var(--a-text-3)]">
          {inv.vatRate === 0 && iss.vatMention ? <p>{iss.vatMention}</p> : null}
          {inv.notes ? <p>{inv.notes}</p> : null}
          {iss.iban ? <p>Règlement par virement · IBAN {iss.iban}</p> : null}
          <p>En cas de retard de paiement : pénalités au taux légal en vigueur et indemnité forfaitaire de 40 € pour frais de recouvrement (art. L441-10 du Code de commerce).</p>
        </footer>
      </article>
    </div>
  );
}
