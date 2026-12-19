import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";

/* ───── Allowed origins for CSRF protection ───── */
const ALLOWED_ORIGINS = new Set([
  "https://opexia-agency.com",
  "https://www.opexia-agency.com",
]);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  // Allow localhost in development
  if (
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/localhost(:\d+)?$/.test(origin)
  ) {
    return true;
  }
  return false;
}

function adminHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

/* ───── Espace admin (/admin, /api/admin) ───── */
async function adminGuard(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/admin");
  const isLoginPage = pathname === "/admin/login";
  const isLoginApi = pathname === "/api/admin/login" || pathname === "/api/admin/google";

  if (isApi) {
    if (!["GET", "POST"].includes(request.method)) {
      return adminHeaders(NextResponse.json({ error: "Méthode non autorisée" }, { status: 405 }));
    }
    if (request.method === "POST") {
      // CSRF : même origine uniquement (fonctionne sur la prod et les previews)
      const origin = request.headers.get("origin");
      if (!origin || origin !== request.nextUrl.origin) {
        return adminHeaders(NextResponse.json({ error: "Origine non autorisée" }, { status: 403 }));
      }
      if (!request.headers.get("content-type")?.includes("application/json")) {
        return adminHeaders(NextResponse.json({ error: "Content-Type invalide" }, { status: 415 }));
      }
    }
  }

  if (isLoginPage || isLoginApi) return adminHeaders(NextResponse.next());

  const authed = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!authed) {
    if (isApi) {
      return adminHeaders(NextResponse.json({ error: "Non authentifié" }, { status: 401 }));
    }
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return adminHeaders(NextResponse.redirect(url));
  }
  return adminHeaders(NextResponse.next());
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin")) {
    return adminGuard(request);
  }

  /* ───── API routes protection ───── */
  if (pathname.startsWith("/api/")) {
    // Block non-GET/POST methods
    if (!["GET", "POST"].includes(request.method)) {
      return NextResponse.json(
        { error: "Méthode non autorisée" },
        { status: 405 }
      );
    }

    // Webhook endpoints authenticate themselves with a secret header
    // and bypass the Origin/CSRF check (server-to-server callers don't send Origin)
    const isWebhook =
      pathname === "/api/send-guide" ||
      pathname === "/api/cal-webhook" ||
      pathname === "/api/stats/collect" ||
      pathname.startsWith("/api/bank/");

    // CSRF: validate Origin on all POST requests except webhooks
    if (request.method === "POST" && !isWebhook) {
      const origin = request.headers.get("origin");
      if (!isAllowedOrigin(origin)) {
        return NextResponse.json(
          { error: "Origine non autorisée" },
          { status: 403 }
        );
      }

      // Validate Content-Type
      const contentType = request.headers.get("content-type");
      if (!contentType?.includes("application/json")) {
        return NextResponse.json(
          { error: "Content-Type invalide" },
          { status: 415 }
        );
      }
    }

    // Add security headers to API responses
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/admin", "/admin/:path*"],
};
