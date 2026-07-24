// Astro's dev server (Vite) and its client-hydration bootstrap both rely on
// inline <script> tags with no nonce/hash. Astro's own CSP hashing feature
// explicitly doesn't run in `astro dev` (only `build`/`preview`), so a strict
// script-src blocks every island from hydrating in dev. Relax only in dev.
const SCRIPT_SOURCES = import.meta.env.DEV
  ? "'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com"
  : "'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "font-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src https://challenges.cloudflare.com",
  "img-src 'self' data:",
  "media-src 'self'",
  "object-src 'none'",
  `script-src ${SCRIPT_SOURCES}`,
  "style-src 'self' 'unsafe-inline'",
].join("; ");

export function withSecurityHeaders(response: Response) {
  const securedResponse = new Response(response.body, response);

  securedResponse.headers.set(
    "Content-Security-Policy",
    CONTENT_SECURITY_POLICY,
  );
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
