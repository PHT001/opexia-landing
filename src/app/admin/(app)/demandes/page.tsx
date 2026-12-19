import type { Metadata } from "next";
import { Inbox, Mail, MessageCircle, Phone, PanelTop } from "lucide-react";
import { RequestButton, RequestDelete, RequestStatus, RequestToTask } from "@/components/admin/forms/RequestForms";
import { Badge, Card, EmptyState, Notice, PageHeader, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { REQUEST_SITES } from "@/lib/admin/clients";
import { loadDb, today } from "@/lib/admin/db";
import { fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Demandes reçues" };
export const dynamic = "force-dynamic";

const ST = { nouvelle: ["Nouvelle", "blue"], en_cours: ["En cours", "warn"], traitee: ["Traitée", "ok"], archivee: ["Archivée", "muted"] } as const;
const SRC = { email: Mail, telephone: Phone, formulaire: PanelTop, whatsapp: MessageCircle, autre: Inbox } as const;

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Pilotage" title="Demandes reçues" /><StoreMissing /></>);
  const db = await loadDb();
  const { statut } = await searchParams;
  const filter = statut && statut in ST ? (statut as keyof typeof ST) : "actives";
  const t = today();
  const clients = db.clients.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const list = db.requests
    .filter((r) => (filter === "actives" ? r.status === "nouvelle" || r.status === "en_cours" : r.status === filter))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt) || b.createdAt.localeCompare(a.createdAt));
  const n = (s: string) => db.requests.filter((r) => r.status === s).length;

  return (
    <div>
      <PageHeader eyebrow="Pilotage" title="Demandes reçues" intro="Devis, questions et prises de contact, quel que soit le canal. Suivi jusqu'au traitement." actions={<RequestButton clients={clients} today={t} />} />
      <div className="mb-5">
        <Notice>
          Saisie manuelle pour l&apos;instant : les formulaires des sites envoient leurs demandes par e-mail et ne sont pas encore reliés à l&apos;admin (aucune modification faite sur les sites en production).
        </Notice>
      </div>
      <Tabs
        active={filter === "actives" ? "/admin/demandes" : `/admin/demandes?statut=${filter}`}
        items={[
          { href: "/admin/demandes", label: "À traiter", count: n("nouvelle") + n("en_cours") },
          { href: "/admin/demandes?statut=traitee", label: "Traitées", count: n("traitee") },
          { href: "/admin/demandes?statut=archivee", label: "Archivées", count: n("archivee") },
        ]}
      />
      <Card pad={false}>
        {list.length ? (
          <ul className="divide-y divide-[var(--a-border)]">
            {list.map((r) => {
              const Icon = SRC[r.source];
              const st = ST[r.status];
              const site = REQUEST_SITES.find((s) => s.slug === r.siteSlug)?.name;
              const client = db.clients.find((c) => c.id === r.clientId)?.name;
              return (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--a-panel-2)] text-[var(--a-text-2)]">
                    <Icon size={15} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-medium">{r.subject}</p>
                      <Badge tone={st[1]}>{st[0]}</Badge>
                    </div>
                    <p className="truncate text-[12.5px] text-[var(--a-text-3)]">
                      {[r.name, r.contact, site, client ? `Client : ${client}` : null, fmtDay(r.receivedAt)].filter(Boolean).join(" · ")}
                    </p>
                    {r.message ? <p className="mt-1 line-clamp-3 whitespace-pre-line text-[13px] text-[var(--a-text-2)]">{r.message}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
                    {r.status === "nouvelle" ? <RequestStatus id={r.id} status="en_cours" label="Prendre" /> : null}
                    {r.status === "nouvelle" || r.status === "en_cours" ? <RequestStatus id={r.id} status="traitee" label="Traitée" /> : null}
                    {r.status === "traitee" ? <RequestStatus id={r.id} status="archivee" label="Archiver" /> : null}
                    {r.status === "archivee" ? <RequestStatus id={r.id} status="nouvelle" label="Rouvrir" /> : null}
                    {r.status !== "archivee" ? <RequestToTask id={r.id} /> : null}
                    <RequestButton req={r} clients={clients} today={t} />
                    <RequestDelete id={r.id} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={Inbox} title={filter === "actives" ? "Aucune demande à traiter" : "Aucune demande ici"} text="Enregistre une demande reçue par e-mail, téléphone ou WhatsApp pour la suivre." action={filter === "actives" ? <RequestButton clients={clients} today={t} /> : undefined} />
        )}
      </Card>
    </div>
  );
}
