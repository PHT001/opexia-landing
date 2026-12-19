import { NextResponse } from "next/server";
import { CLIENT_SITES } from "@/lib/admin/clients";
import { isAuthenticated } from "@/lib/admin/guard";
import { checkAll } from "@/lib/admin/monitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }
  const statuses = await checkAll(CLIENT_SITES);
  return NextResponse.json({ statuses }, { headers: { "Cache-Control": "no-store" } });
}
