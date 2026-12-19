import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink, Globe2, Mail, ShieldCheck } from "lucide-react";
import { DomainInfoButton } from "@/components/admin/forms/DomainForms";
import { RefreshButton } from "@/components/admin/RefreshButton";
import { Badge, Card, Notice, PageHeader } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { loadDb } from "@/lib/admin/db";
import { fmtDate, fmtDay, relDays, toneForDays } from "@/lib/admin/format";
import { checkAll, checkMailAuth } from "@/lib/admin/monitor";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Domaines & mails" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function DomainsPage() {
  const storeOk = isStoreConfigured();
  const [statuses, auth, db] = await Promise.all([
    checkAll(CLIENT_SITES),
    Promise.all(CLIENT_SITES.map((s) => checkMailAuth(s.domain))),
    storeOk ? loadDb().catch(() => null) : Promise.resolve(null),
  ]);

  return (
    <div>
      <PageHeader eyebrow="Sites" title="Domaines & mails" intro="Échéances des noms de domaine, certificats, messagerie et protection anti-usurpation (SPF / DMARC). Lecture seule sur les DNS." actions={<RefreshButton />} />
      <div className="space-y-4">
        {CLIENT_SITES.map((site, i) => {
          const st = statuses[i];
          const a = auth[i];
          const info = db?.domains[site.slug];
          const dTone = st.domain.ok ? toneForDays(st.domain.data.daysLeft, 90, 21) : "muted";
          return (
            <Card key={site.slug}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--a-border)]" style={{ background: site.logoBg }}>
                    <Image src={site.logo} alt="" width={40} height={40} className={site.slug === "cedim" ? "h-auto w-8 object-contain" : "h-10 w-10 object-cover"} />
                  </div>
                  <div>
                    <p className="text-[15px] font-semibold">{site.domain}</p>
                    <p className="text-[12.5px] text-[var(--a-text-3)]">{site.name} · registrar {st.domain.ok && st.domain.data.registrar ? st.domain.data.registrar : site.registrar}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {site.registrarUrl ? (
                    <a href={site.registrarUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--a-text-2)] hover:bg-[var(--a-panel-2)]">
                      {site.registrar} <ExternalLink size={12} aria-hidden />
                    </a>
                  ) : null}
                  {storeOk ? <DomainInfoButton slug={site.slug} domain={site.domain} info={info} /> : null}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Cell icon={Globe2} label="Nom de domaine">
                  {st.domain.ok ? (
                    <>
                      <Badge tone={dTone}>{relDays(st.domain.data.daysLeft)}</Badge>
                      <span className="mt-1 block text-[12px] text-[var(--a-text-3)]">Échéance {fmtDate(st.domain.data.expiresAt)}</span>
                    </>
                  ) : (
                    <span className="text-[12.5px] text-[var(--a-text-3)]">Indisponible ({st.domain.error})</span>
                  )}
                  <span className="mt-1 block text-[12px] text-[var(--a-text-3)]">
                    Renouvellement auto : {info ? (info.autoRenew === "oui" ? "oui" : info.autoRenew === "non" ? "non" : "non vérifié") : "non vérifié"}
                  </span>
                </Cell>
                <Cell icon={ShieldCheck} label="Certificat SSL">
                  {st.ssl.ok ? (
                    <>
                      <Badge tone={toneForDays(st.ssl.data.daysLeft, 14, 3)}>{st.ssl.data.daysLeft} j restants</Badge>
                      <span className="mt-1 block text-[12px] text-[var(--a-text-3)]">{st.ssl.data.issuer} · renouvelé automatiquement</span>
                    </>
                  ) : (
                    <span className="text-[12.5px] text-[var(--a-red)]">Erreur ({st.ssl.error})</span>
                  )}
                </Cell>
                <Cell icon={Mail} label="Messagerie (MX)">
                  {st.dns.ok ? (
                    st.dns.data.mx.length ? (
                      <>
                        <span className="text-[13px] font-medium">{st.dns.data.mailProvider}</span>
                        <span className="mt-1 block truncate text-[12px] text-[var(--a-text-3)]">{st.dns.data.mx[0]}</span>
                      </>
                    ) : (
                      <Badge tone="warn">Aucun serveur mail</Badge>
                    )
                  ) : (
                    <span className="text-[12.5px] text-[var(--a-text-3)]">Indisponible</span>
                  )}
                </Cell>
                <Cell icon={ShieldCheck} label="Anti-usurpation">
                  {a.ok ? (
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={a.data.spf ? "ok" : "bad"}>SPF {a.data.spf ? "présent" : "absent"}</Badge>
                      <Badge tone={!a.data.dmarc ? "bad" : a.data.dmarcPolicy === "none" ? "warn" : "ok"}>
                        DMARC {a.data.dmarc ? `p=${a.data.dmarcPolicy ?? "?"}` : "absent"}
                      </Badge>
                    </div>
                  ) : (
                    <span className="text-[12.5px] text-[var(--a-text-3)]">Indisponible</span>
                  )}
                </Cell>
              </div>

              {info && (info.mailboxes.length || info.notes) ? (
                <div className="mt-4 grid gap-3 border-t border-[var(--a-border)] pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[12px] font-medium text-[var(--a-text-2)]">Boîtes mail ({info.mailboxes.length})</p>
                    <p className="mt-1 text-[13px] leading-relaxed">{info.mailboxes.join(", ") || "—"}</p>
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-[var(--a-text-2)]">Notes</p>
                    <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed">{info.notes || "—"}</p>
                    <p className="mt-1 text-[11.5px] text-[var(--a-text-3)]">Mis à jour le {fmtDay(info.updatedAt)}</p>
                  </div>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>
      <div className="mt-6">
        <Notice>
          SPF et DMARC protègent le domaine contre l&apos;envoi d&apos;e-mails frauduleux en son nom. « p=none » = surveillance seulement. Aucune modification DNS n&apos;est faite depuis l&apos;admin.
        </Notice>
      </div>
    </div>
  );
}

function Cell({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-[var(--a-panel-2)] p-3">
      <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-medium text-[var(--a-text-2)]">
        <Icon size={13} aria-hidden /> {label}
      </p>
      {children}
    </div>
  );
}
