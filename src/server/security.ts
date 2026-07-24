const isDev = import.meta.env.DEV;

// Directives unrelated to script-src/style-src. In production those two are
// governed by Astro's own CSP header (security.csp in astro.config.mjs) —
// see the comment in withSecurityHeaders for why this list gets merged into
// that header rather than replacing it.
const BASE_DIRECTIVES = [
  "base-uri 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "font-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src https://challenges.cloudflare.com",
  "img-src 'self' data:",
  "manifest-src 'none'",
  "media-src 'self'",
  "object-src 'none'",
  "worker-src 'none'",
];

// `astro dev` doesn't run the security.csp feature at all (build/preview
// only) and needs inline scripts for Vite's HMR client regardless, so dev
// gets its own fully self-contained, permissive policy.
const DEV_CONTENT_SECURITY_POLICY = [
  ...BASE_DIRECTIVES,
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
].join("; ");

export function withSecurityHeaders(response: Response) {
  const securedResponse = new Response(response.body, response);

  // In production, @astrojs/cloudflare has Astro deliver its own
  // Content-Security-Policy header for SSR routes (security.csp in
  // astro.config.mjs), containing script-src/style-src with correct
  // per-build hashes for Astro's bundled scripts — including the
  // client-hydration bootstrap every client:* directive needs. Overwriting
  // that header instead of merging our own directives into it strips those
  // hashes and silently breaks hydration in production (the bug this
  // fixes) — so append to whatever Astro already set rather than replacing.
  const existingCsp = securedResponse.headers
    .get("Content-Security-Policy")
    ?.replace(/;\s*$/, "");
  const contentSecurityPolicy = isDev
    ? DEV_CONTENT_SECURITY_POLICY
    : [existingCsp, ...BASE_DIRECTIVES].filter(Boolean).join("; ");

  securedResponse.headers.set("Content-Security-Policy", contentSecurityPolicy);
  securedResponse.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  securedResponse.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  securedResponse.headers.set(
    "Permissions-Policy",
    "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  );
  securedResponse.headers.set(
    "Referrer-Policy",
    "strict-origin-when-cross-origin",
  );
  securedResponse.headers.set("Strict-Transport-Security", "max-age=31536000");
  securedResponse.headers.set("X-Content-Type-Options", "nosniff");
  securedResponse.headers.set("X-Frame-Options", "DENY");

  return securedResponse;
}
