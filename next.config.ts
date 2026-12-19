import type { NextConfig } from "next";

const GSI = "https://accounts.google.com/gsi/";

function csp(google: boolean): string {
  const g = (v: string) => (google ? ` ${v}` : "");
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${g(GSI + "client")}`,
    `style-src 'self' 'unsafe-inline'${g(GSI + "style")}`,
    "img-src 'self' https://i.pravatar.cc data:",
    "font-src 'self'",
    `connect-src 'self'${g(GSI)}`,
    "frame-ancestors 'none'",
    `frame-src ${google ? GSI : "'none'"}`,
    "object-src 'none'",
    "media-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}

const nextConfig: NextConfig = {
  experimental: {
    // envoi de photos depuis l'admin (4 Mo max, contrôlé côté serveur)
    serverActions: { bodySizeLimit: "5mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.pravatar.cc" },
    ],
  },
  headers: async () => [
    {
      // page de connexion admin : même politique + Google Identity Services
      source: "/admin/login",
      headers: [{ key: "Content-Security-Policy", value: csp(true) }],
    },
    {
      source: "/:path((?!admin/login$).*)",
      headers: [{ key: "Content-Security-Policy", value: csp(false) }],
    },
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-XSS-Protection", value: "1; mode=block" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      ],
    },
  ],
};

export default nextConfig;
