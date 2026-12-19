import { NextResponse } from "next/server";
import { CONTENT_SOURCES, currentImage, loadSchema } from "@/lib/admin/content";
import { loadDb } from "@/lib/admin/db";
import { isAuthenticated } from "@/lib/admin/guard";
import { readBinary } from "@/lib/admin/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Image d'un champ : version brouillon (stockage privé) ou version actuelle du site. */
export async function GET(req: Request) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const u = new URL(req.url);
  const site = u.searchParams.get("site") ?? "";
  const fieldId = u.searchParams.get("field") ?? "";
  const which = u.searchParams.get("v") === "draft" ? "draft" : "current";
  if (!CONTENT_SOURCES[site]) return NextResponse.json({ error: "Site inconnu" }, { status: 404 });
  const schema = await loadSchema(site);
  const field = schema?.fields.find((f) => f.id === fieldId && f.kind === "image");
  if (!field) return NextResponse.json({ error: "Champ inconnu" }, { status: 404 });

  const headers = { "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" };
  if (which === "draft") {
    const key = (await loadDb()).content[site]?.images[fieldId]?.key;
    const blob = key ? await readBinary(key) : null;
    if (!blob) return NextResponse.json({ error: "Aucun brouillon" }, { status: 404 });
    return new NextResponse(blob.body, { headers: { ...headers, "Content-Type": blob.contentType } });
  }
  try {
    const img = await currentImage(site, field.file);
    if (!img) return NextResponse.json({ error: "Image introuvable" }, { status: 404 });
    return new NextResponse(new Uint8Array(img.body), { headers: { ...headers, "Content-Type": img.mime } });
  } catch {
    return NextResponse.json({ error: "Source indisponible" }, { status: 502 });
  }
}
