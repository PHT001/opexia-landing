import { NextResponse } from "next/server";
import { loadDb } from "@/lib/admin/db";
import { isAuthenticated } from "@/lib/admin/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Export complet des données de l'admin (sauvegarde manuelle). */
export async function GET() {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const db = await loadDb();
  const name = `opexia-admin-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(db, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
