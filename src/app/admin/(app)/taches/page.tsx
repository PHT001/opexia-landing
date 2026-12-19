import type { Metadata } from "next";
import { CheckSquare, Clock, Wrench } from "lucide-react";
import { TaskButton, TaskDelete, TaskStart, TaskToggle } from "@/components/admin/forms/TaskForms";
import { Badge, Card, EmptyState, PageHeader, Stat, StoreMissing, Tabs } from "@/components/admin/kit/ui";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { type Task, loadDb, today } from "@/lib/admin/db";
import { fmtDay } from "@/lib/admin/format";
import { isStoreConfigured } from "@/lib/admin/store";

export const metadata: Metadata = { title: "Tâches & interventions" };
export const dynamic = "force-dynamic";

const PRIO = { haute: ["Haute", "bad"], normale: ["", "muted"], basse: ["Basse", "muted"] } as const;

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  if (!isStoreConfigured()) return (<><PageHeader eyebrow="Pilotage" title="Tâches & interventions" /><StoreMissing /></>);
  const db = await loadDb();
  const { vue } = await searchParams;
  const view = vue === "interventions" || vue === "faites" ? vue : "ouvertes";
  const t = today();
  const clients = db.clients.map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const sites = CLIENT_SITES.map((s) => ({ slug: s.slug, name: s.name }));
  const cName = (id: string) => db.clients.find((c) => c.id === id)?.name;
  const sName = (slug: string) => CLIENT_SITES.find((s) => s.slug === slug)?.name;

  const open = db.tasks.filter((x) => x.status !== "fait");
  const late = open.filter((x) => x.dueDate && x.dueDate < t);
  const month = t.slice(0, 7);
  const interMonth = db.tasks.filter((x) => x.kind === "intervention" && x.status === "fait" && x.doneAt.slice(0, 7) === month);
  const minutes = interMonth.reduce((a, x) => a + x.durationMin, 0);

  const byDue = (a: Task, b: Task) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.createdAt.localeCompare(b.createdAt);
  const list =
    view === "ouvertes"
      ? [...open].sort(byDue)
      : view === "interventions"
        ? db.tasks.filter((x) => x.kind === "intervention").sort((a, b) => (b.doneAt || b.createdAt).localeCompare(a.doneAt || a.createdAt))
        : db.tasks.filter((x) => x.status === "fait").sort((a, b) => b.doneAt.localeCompare(a.doneAt));

  return (
    <div>
      <PageHeader eyebrow="Pilotage" title="Tâches & interventions" intro="Ce qu'il reste à faire, et le journal des interventions réalisées sur les sites." actions={<TaskButton clients={clients} sites={sites} />} />
      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat icon={CheckSquare} label="Ouvertes" value={String(open.length)} hint={`${open.filter((x) => x.status === "en_cours").length} en cours`} />
        <Stat icon={Clock} label="En retard" value={String(late.length)} tone={late.length ? "bad" : "ok"} hint={late.length ? "Échéance dépassée" : "Rien en retard"} delay={50} />
        <Stat icon={Wrench} label="Interventions ce mois" value={String(interMonth.length)} tone="blue" hint="Terminées" delay={100} />
        <Stat icon={Clock} label="Temps passé ce mois" value={minutes ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}` : "0 h"} hint="Interventions terminées" delay={150} />
      </section>
      <Tabs
        active={view === "ouvertes" ? "/admin/taches" : `/admin/taches?vue=${view}`}
        items={[
          { href: "/admin/taches", label: "À faire", count: open.length },
          { href: "/admin/taches?vue=interventions", label: "Interventions", count: db.tasks.filter((x) => x.kind === "intervention").length },
          { href: "/admin/taches?vue=faites", label: "Terminées", count: db.tasks.length - open.length },
        ]}
      />
      <Card pad={false}>
        {list.length ? (
          <ul className="divide-y divide-[var(--a-border)]">
            {list.map((x) => {
              const ctx = [x.kind === "intervention" ? "Intervention" : null, cName(x.clientId), sName(x.siteSlug), x.durationMin ? `${x.durationMin} min` : null].filter(Boolean).join(" · ");
              const lateX = x.status !== "fait" && x.dueDate && x.dueDate < t;
              return (
                <li key={x.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <div className="pt-0.5"><TaskToggle task={x} /></div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[14px] ${x.status === "fait" ? "text-[var(--a-text-3)] line-through" : "font-medium"}`}>{x.title}</p>
                    {ctx ? <p className="truncate text-[12.5px] text-[var(--a-text-3)]">{ctx}</p> : null}
                    {x.details ? <p className="mt-1 line-clamp-2 whitespace-pre-line text-[12.5px] text-[var(--a-text-2)]">{x.details}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {x.status === "en_cours" ? <Badge tone="blue">En cours</Badge> : null}
                    {PRIO[x.priority][0] ? <Badge tone={PRIO[x.priority][1]}>{PRIO[x.priority][0]}</Badge> : null}
                    {x.status === "fait" && x.doneAt ? <Badge tone="ok">Fait le {fmtDay(x.doneAt)}</Badge> : x.dueDate ? <Badge tone={lateX ? "bad" : x.dueDate === t ? "warn" : "muted"}>{fmtDay(x.dueDate)}</Badge> : null}
                    {x.status === "a_faire" ? <TaskStart id={x.id} /> : null}
                    <TaskButton task={x} clients={clients} sites={sites} />
                    <TaskDelete id={x.id} title={x.title} />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={CheckSquare} title={view === "ouvertes" ? "Aucune tâche ouverte" : "Rien ici pour l'instant"} text="Ajoute une tâche (à faire) ou une intervention (travail réalisé, avec le temps passé)." action={<TaskButton clients={clients} sites={sites} />} />
        )}
      </Card>
    </div>
  );
}
