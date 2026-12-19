import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, MapPin, Phone, StickyNote, UserRound } from "lucide-react";
import {
  AddContactButton,
  DeleteClientButton,
  EditClientButton,
  NoteComposer,
  RemoveContactButton,
  RemoveNoteButton,
} from "@/components/admin/forms/ClientForms";
import { Badge, Card, EmptyState, StoreMissing } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { invoiceTotals, isOverdue, loadDb } from "@/lib/admin/db";
import { euro, fmtDateTime, fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Fiche client" };
export const dynamic = "force-dynamic";

const INV = { brouillon: ["Brouillon", "muted"], envoyee: ["Envoyée", "blue"], payee: ["Payée", "ok"], annulee: ["Annulée", "muted"] } as const;

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isStoreConfigured()) return <StoreMissing />;
  const { id } = await params;
  if (!/^[a-z0-9]{6,32}$/.test(id)) notFound();
  const db = await loadDb();
  const c = db.clients.find((x) => x.id === id);
  if (!c) notFound();
  const sites = CLIENT_SITES.map((s) => ({ slug: s.slug, name: s.name }));
  const site = CLIENT_SITES.find((s) => s.slug === c.siteSlug);
  const invoices = db.invoices.filter((i) => i.clientId === c.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  const subs = db.subscriptions.filter((s) => s.clientId === c.id);
  const tasks = db.tasks.filter((t) => t.clientId === c.id && t.status !== "fait");
  const due = invoices.filter((i) => isOverdue(i)).reduce((a, i) => a + invoiceTotals(i).ttc, 0);
  const paid = invoices.filter((i) => i.status === "payee").reduce((a, i) => a + invoiceTotals(i).ttc, 0);

  return (
    <div>
      <Link href="/admin/clients" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-[var(--a-text-2)] hover:text-[var(--a-text)]">
        <ArrowLeft size={14} aria-hidden /> Clients
      </Link>
      <div className="admin-rise mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--a-blue-soft)] text-[18px] font-semibold text-[var(--a-blue)]">{c.name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0">
            <h1 className="truncate text-[24px] font-semibold tracking-[-0.02em]">{c.name}</h1>
            <p className="truncate text-[13px] text-[var(--a-text-2)]">{[c.company, site?.domain].filter(Boolean).join(" · ") || "Aucun site lié"}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <EditClientButton client={c} sites={sites} />
          <DeleteClientButton id={c.id} name={c.name} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <div className="space-y-4 lg:col-span-1">
          <Card title="Coordonnées">
            <dl className="space-y-2.5 text-[13.5px]">
              <Row icon={Mail} value={c.email ? <a className="text-[var(--a-blue)]" href={`mailto:${c.email}`}>{c.email}</a> : null} />
              <Row icon={Phone} value={c.phone ? <a className="text-[var(--a-blue)]" href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a> : null} />
              <Row icon={MapPin} value={c.address ? <span className="whitespace-pre-line">{c.address}</span> : null} />
              <div className="flex justify-between border-t border-[var(--a-border)] pt-2.5 text-[12.5px]"><span className="text-[var(--a-text-3)]">SIRET</span><span className="tabular-nums">{c.siret || "—"}</span></div>
              <div className="flex justify-between text-[12.5px]"><span className="text-[var(--a-text-3)]">Client depuis</span><span>{fmtDay(c.createdAt)}</span></div>
            </dl>
          </Card>
          <Card title="Contacts" action={<AddContactButton clientId={c.id} />} pad={false}>
            {c.contacts.length ? (
              <ul className="divide-y divide-[var(--a-border)]">
                {c.contacts.map((ct) => (
                  <li key={ct.id} className="flex items-start gap-3 px-4 py-2.5 sm:px-5">
                    <UserRound size={16} className="mt-0.5 shrink-0 text-[var(--a-text-3)]" aria-hidden />
                    <span className="min-w-0 flex-1 text-[13px]">
                      <span className="block font-medium">{ct.name}{ct.role ? <span className="font-normal text-[var(--a-text-3)]"> · {ct.role}</span> : null}</span>
                      {ct.email ? <a href={`mailto:${ct.email}`} className="block truncate text-[var(--a-blue)]">{ct.email}</a> : null}
                      {ct.phone ? <span className="block text-[var(--a-text-2)]">{ct.phone}</span> : null}
                    </span>
                    <RemoveContactButton clientId={c.id} contactId={ct.id} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-[13px] text-[var(--a-text-3)]">Aucun contact.</p>
            )}
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid grid-cols-3 gap-3">
            <Mini label="Encaissé" value={euro(paid)} />
            <Mini label="Impayé" value={euro(due)} tone={due ? "var(--a-red)" : undefined} />
            <Mini label="Tâches ouvertes" value={String(tasks.length)} />
          </div>
          <Card title="Notes">
            <NoteComposer clientId={c.id} />
            {c.notes.length ? (
              <ul className="mt-4 space-y-2.5">
                {c.notes.map((n) => (
                  <li key={n.id} className="group rounded-xl bg-[var(--a-panel-2)] px-3.5 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="whitespace-pre-line text-[13.5px] leading-relaxed">{n.text}</p>
                      <RemoveNoteButton clientId={c.id} noteId={n.id} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-[var(--a-text-3)]">{fmtDateTime(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={StickyNote} title="Aucune note" />
            )}
          </Card>
          <Card title="Factures & abonnements" pad={false} action={<Link href="/admin/facturation" className="text-[12.5px] font-medium text-[var(--a-blue)]">Facturation</Link>}>
            {invoices.length || subs.length ? (
              <ul className="divide-y divide-[var(--a-border)] text-[13px]">
                {subs.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <span className="truncate">Abonnement · {s.label}</span>
                    <span className="flex items-center gap-2"><span className="tabular-nums">{euro(s.amountCents)} HT/{s.period === "mensuel" ? "mois" : "an"}</span><Badge tone={s.status === "actif" ? "ok" : "muted"}>{s.status}</Badge></span>
                  </li>
                ))}
                {invoices.map((i) => {
                  const st = isOverdue(i) ? (["En retard", "bad"] as const) : INV[i.status];
                  return (
                    <li key={i.id}>
                      <Link href={`/admin/facturation/${i.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--a-panel-2)] sm:px-5">
                        <span className="truncate">{i.number || "Brouillon"} · {fmtDay(i.issueDate)}</span>
                        <span className="flex items-center gap-2"><span className="tabular-nums">{euro(invoiceTotals(i).ttc)}</span><Badge tone={st[1]}>{st[0]}</Badge></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-4 text-[13px] text-[var(--a-text-3)]">Aucune facture ni abonnement.</p>
            )}
          </Card>
          {tasks.length ? (
            <Card title="Tâches en cours" pad={false}>
              <ul className="divide-y divide-[var(--a-border)] text-[13px]">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <span className="truncate">{t.title}</span>
                    {t.dueDate ? <Badge>{fmtDay(t.dueDate)}</Badge> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Row({ icon: Icon, value }: { icon: typeof Mail; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon size={15} className="mt-0.5 shrink-0 text-[var(--a-text-3)]" aria-hidden />
      <div className="min-w-0 break-words">{value ?? <span className="text-[var(--a-text-3)]">—</span>}</div>
    </div>
  );
}

function Mini({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="admin-rise rounded-2xl border border-[var(--a-border)] bg-[var(--a-panel)] p-3.5 shadow-[var(--a-shadow)]">
      <div className="text-[12px] text-[var(--a-text-3)]">{label}</div>
      <div className="mt-1 text-[18px] font-semibold tabular-nums" style={tone ? { color: tone } : undefined}>{value}</div>
    </div>
  );
}
