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

  vite: {
    plugins: [tailwindcss()],
  },

  adapter: cloudflare({
    imageService: "passthrough",
  }),
});
