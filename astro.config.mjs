import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, sessionDrivers } from "astro/config";

// https://astro.build/config
export default defineConfig({
  output: "server",
  integrations: [svelte()],

  session: {
    // R2 is strongly consistent for read-after-write, unlike KV, which can
    // take up to 60s to propagate a write across Cloudflare colos — that
    // gap made freshly-created admin sessions invisible to the very next
    // request when it landed on a different colo than the login request.
    driver: sessionDrivers.cloudflareR2Binding({ binding: "SESSION" }),
    ttl: 60 * 60 * 24,
    cookie: {
      name: "sandra-admin",
      httpOnly: true,
      sameSite: "strict",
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
