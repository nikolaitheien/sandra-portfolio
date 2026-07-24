import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

import { isPublicContentPath } from "./src/server/cache";

// https://astro.build/config
export default defineConfig({
  output: "server",
  // TODO: swap for the real custom domain once it's attached (see docs/deployment.md).
  site: "https://sandra-portfolio.nikolaitheien.workers.dev",
  integrations: [
    svelte(),
    sitemap({
      // Only the public content pages belong in the sitemap — not /admin or API routes.
      filter: (page) => {
        const { pathname } = new URL(page);
        const normalized =
          pathname !== "/" && pathname.endsWith("/")
            ? pathname.slice(0, -1)
            : pathname;
        return isPublicContentPath(normalized);
      },
    }),
  ],

  session: {
    ttl: 60 * 60 * 24,
    cookie: {
      name: "sandra-admin",
      httpOnly: true,
      // Lax, not Strict: the cookie is first set on the redirect back from
      // Cloudflare Access, and browsers drop Strict cookies on the final
      // hop of a top-level navigation whose chain crossed a site boundary
      // earlier (Access's domain), even though that hop lands back on this
      // site. CSRF protection for state-changing requests is handled
      // independently via Origin-header checks (see isSameOriginRequest),
      // not via SameSite, so Lax doesn't weaken it.
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    },
  },

  cache: {
    provider: cacheCloudflare(),
  },

  // Governs script-src/style-src via an auto-generated <meta> CSP tag with
  // per-build hashes for Astro's own bundled scripts/styles (including the
  // client-hydration bootstrap that client:* directives need — without
  // this, no Svelte island hydrates in production). Doesn't run under
  // `astro dev` (build/preview only); see src/server/security.ts for the
  // dev-mode equivalent and why the header CSP leaves these two directives
  // out entirely in production.
  security: {
    csp: {
      scriptDirective: {
        resources: [
          "'self'",
          "https://challenges.cloudflare.com",
          "https://static.cloudflareinsights.com",
        ],
      },
      styleDirective: {
        resources: [
          "'self'",
          // Svelte sets reactive inline `style="..."` attributes via JS at
          // runtime (e.g. the turntable's tonearm rotation) — those can't
          // have a fixed hash, so style-src-attr needs unsafe-inline.
          // style-src-elem (actual <style> tags) stays hash-restricted.
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  adapter: cloudflare({
    imageService: "passthrough",
  }),
});
