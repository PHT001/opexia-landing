"use server";

import { type ActionResult, runAction } from "../action-kit";
import { CLIENT_SITES } from "../clients";
import { mutateDb } from "../db";
import { InputError, oneOf, str } from "../validate";

export async function saveDomainInfo(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const slug = oneOf(fd, "slug", CLIENT_SITES.map((c) => c.slug));
    const autoRenew = oneOf(fd, "autoRenew", ["oui", "non", "inconnu"] as const, "inconnu");
    const notes = str(fd, "notes", { max: 1500, label: "Notes", multiline: true });
    const mailboxes = str(fd, "mailboxes", { max: 2000, label: "Boîtes mail", multiline: true })
      .split(/[\n,;]+/)
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean);
    if (mailboxes.length > 40) throw new InputError("40 adresses maximum.");
    for (const m of mailboxes) if (!/^[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}$/.test(m)) throw new InputError(`Adresse invalide : ${m.slice(0, 60)}`);
    await mutateDb((db) => {
      db.domains[slug] = { autoRenew, mailboxes: [...new Set(mailboxes)], notes, updatedAt: new Date().toISOString() };
    });
  });
}
