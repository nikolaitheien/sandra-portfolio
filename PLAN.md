# Portfolio + Inline CMS — Architecture & Build Plan

## 0. Context for the assistant

This project is a **portfolio website for a music producer** who specializes in music for video games. It shows her bio, a track list with artwork, and contact info. There is one signature interactive feature: a **cassette player** the visitor can click to sample a track and drag-and-drop ("load") cassettes into.

The owner (my sister) must be able to **edit all content herself, directly on the live site** — every text field, the track list, and the artwork/audio — through a custom CMS. Editing is triggered by a hidden keyboard shortcut, happens in a right-hand sidebar, and changes go through a **preview → publish** flow that reflects on the public site within seconds (no site rebuild).

The Astro 7 project (TypeScript + Svelte 5) is already initialized. **Do not scaffold a new project or re-explain install steps.** Start from the existing repo. Styling is strictly Tailwind CSS.

This is a living plan, not a source of versioned configuration. `package.json`, `astro.config.mjs`, and `wrangler.jsonc` are the source of truth for installed versions and Cloudflare wiring. Before changing version-sensitive Astro or Cloudflare code, check the current official docs rather than copying an example from this document blindly.

### Priorities, in order

1. **The CMS** — this is the hard, interesting part. Get the architecture right first.
2. **SEO** — public pages must ship fully-rendered HTML. No client-side content fetching on public routes.
3. **Minimal JS on public pages** — ideally only the cassette-player island + a tiny admin loader. All CMS UI code is deferred.
4. **Small, targeted interactivity** — the cassette player, nothing more.
5. **Cloudflare free tier** — Workers + D1 + R2 + KV, all within free limits. A portfolio's traffic is trivial for these.

### Non-goals / constraints

- Editing is **PC-only** and **infrequent**. Do not build mobile editing. Do not over-optimize the editing UX for speed of use; clarity and simplicity win.
- No static-site rebuild-on-publish. Publish is a data operation + cache purge, not a CI build.

---

## 1. Stack decisions & rationale

| Choice         | Decision                                                                     | Why                                                                                                                                                                            |
| -------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework      | **Astro 7** (`output: 'server'`), Astro components + **Svelte 5** islands    | Astro renders real HTML with zero framework JS by default. Svelte is used only where stateful client UI is useful: the deferred admin surface and, later, the cassette player. |
| Rendering mode | **SSR everywhere**, with edge caching on public routes                       | One code path, one source of truth. Public routes are cached at the edge so they're as fast as static and fully crawlable; admin routes bypass the cache to show live drafts.  |
| Host           | **Cloudflare Workers**                                                       | The current Astro Cloudflare adapter deploys SSR and static assets as one Worker project and integrates directly with D1, R2, KV, and Cloudflare's cache.                      |
| Data           | **D1** (SQLite) for content, **R2** for audio + artwork, **KV** for sessions | These services fit the architecture and the free-tier target. Re-check current quotas before deployment rather than encoding them as application assumptions.                  |
| Media          | **Cloudflare Images binding** for one-time artwork optimization              | Artwork is resized without upscaling, encoded to WebP, and then stored in R2. The original upload is not retained; audio is stored unchanged.                                  |
| Database API   | **Raw D1 prepared statements**                                               | Content is a single JSON document (see §3), so an ORM adds little value. `loadContent` and `saveContent` are the small typed boundary around D1.                               |
| Validation     | **Zod via `astro/zod`**                                                      | Shared between the renderer and the CMS so preview and published output cannot drift in shape.                                                                                 |
| Routing        | **MPA**: `/` (home), `/tracks`, `/contact` — real routes, not a SPA          | Each page is real HTML at a real URL = best SEO. A SPA would fight priorities 2 and 3.                                                                                         |
| Styling        | **Tailwind CSS only**                                                        | Keep styling colocated and consistent. Do not introduce CSS-in-JS, component-scoped CSS, Sass, or a second styling system.                                                     |

### On "Path A" vs "the simpler model"

Earlier we discussed Path A (static public / SSR edit) vs a simpler SSR-with-caching model. **They are the same design once framed correctly**, so there's no conflict:

- **Public = the `published` content, served SSR and cached at the edge** → behaves like a static site.
- **Admin = the `draft` content, served SSR with caching disabled** → live editing surface.
- **Publish = copy `draft` → `published` in D1, then purge the edge cache.** No rebuild.

The edge cache is a _disposable performance layer_, never the source of truth. **Do not treat "what's in cache" as "what's published"** — Cloudflare can evict cache entries at any time regardless of TTL. D1 holds both states; the cache just mirrors `published`.

---

## 2. High-level request flow

```
   Public GET ──▶ Cloudflare CDN cache
                    hit  ──▶ cached SSR HTML (Worker is not invoked)
                    miss ──▶ Astro middleware ──▶ D1 `published` ──▶ SSR HTML
                                │
                                └─ `context.cache.set(...)` tells the
                                   Cloudflare cache provider what to store

   Admin GET  ──▶ Astro session in KV ──▶ D1 `draft` ──▶ fresh SSR, no-store

   Admin save    ─── PATCH /api/content ──▶ write D1 'draft'
   Admin publish ─── POST  /api/publish ──▶ copy draft→published, invalidate public paths
   Media upload  ─── POST  /api/media   ──▶ optimize artwork with Images ──▶ store in R2, return key
```

The first cache miss and all authenticated requests reach the Worker. Astro 7's cache API and the Cloudflare adapter handle the CDN protocol. In `astro dev`, the API is present but actual route caching is disabled.

Because the **same Astro components** render both states (fed the same-shaped doc as props), what she sees while editing is pixel-identical to what publishes. Keep every render component **data-source-agnostic**: it receives the content doc as props and never fetches on its own.

---

## 3. Content model (D1 + R2)

Given the scale (a portfolio), store the **entire site content as two JSON documents** — one draft, one published. This is dramatically simpler than per-field tables and is plenty robust here. If per-field version history is ever wanted, split later.

```sql
-- migrations/0001_content.sql
CREATE TABLE content (
  state TEXT PRIMARY KEY CHECK (state IN ('draft', 'published')),
  doc TEXT NOT NULL CHECK (json_valid(doc)),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
```

There is deliberately no users table: this site has one owner and one password. Authentication configuration lives in a Worker secret, not D1.

The `doc` JSON shape (define as a Zod schema in `src/content/schema.ts` and infer the TS type from it):

```ts
// src/content/schema.ts (abridged)
import { z } from "astro/zod";

export const TrackSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    description: z.string(),
    audioKey: z.string().min(1), // R2 object key
    artworkKey: z.string().min(1), // R2 object key
    order: z.number().int().nonnegative(),
  })
  .strict();

export const SiteContentSchema = z
  .object({
    hero: z.object({ title: z.string(), tagline: z.string() }).strict(),
    about: z
      .object({ title: z.string().default("About"), body: z.string() })
      .strict(),
    pages: z
      .object({
        tracks: z.object({ title: z.string(), description: z.string() }),
        contact: z.object({ title: z.string(), description: z.string() }),
      })
      .default({
        tracks: { title: "Tracks", description: "" },
        contact: { title: "Contact", description: "" },
      }),
    tracks: z.array(TrackSchema),
    contact: z
      .object({
        email: z.email(),
        links: z.array(z.object({ label: z.string(), url: z.url() }).strict()),
      })
      .strict(),
  })
  .strict();
export type SiteContent = z.infer<typeof SiteContentSchema>;
```

- **Binaries (audio + artwork) live in R2**, referenced by key from the JSON. Never store binaries in D1.
- On read, `JSON.parse` then `SiteContentSchema.parse(...)` so a malformed doc fails loudly rather than rendering garbage.
- `migrations/` is the versioned D1 schema and must be applied locally and in production. `seeds/local.sql` is disposable sample data for local development only and must never be applied to production.
- Authenticated multipart uploads go through `POST /api/media`. Artwork (JPEG, PNG, or WebP; 20 MB maximum) is validated by the Images binding, scaled down to fit within 1600 × 1600, encoded once to WebP, and stored in R2. Audio (MP3, M4A, WAV, Ogg, FLAC, or WebM; 50 MB maximum) is stored unchanged.
- Serve R2 objects through `/media/[...key]` with immutable cache headers, ETags, `HEAD`, and single byte-range support. Byte ranges are necessary for reliable audio seeking. Random object keys make replacement safe to cache forever.
- Cloudflare Images Free currently includes 5,000 unique transformations per month. This design performs one fixed transformation per artwork upload, not one per visitor request. Re-check the current quota before deployment.

---

## 4. THE CMS (the core of this build)

### 4.1 Editing surface: right-hand sidebar

Per the owner's preference and the PC-only / infrequent-editing reality:

- One fixed **right-hand sidebar**, shown only in admin mode. On desktop it docks and pushes the public page into the remaining width, keeping the site navigation usable; closing it restores the full page width. On narrower screens it remains an overlay. No inline `contentEditable`, no popovers.
- The public navigation is sticky. It sits at `top-0` normally and moves to `top-12` while the fixed admin bar is present. The header, page content, and footer share one desktop wrapper so docking the editor reduces all three to the same width.
- **This is the key architectural win: the public page HTML stays completely dumb** — no per-field editing wrappers, no client hooks baked into content. The sidebar is a single admin island that reads/writes the content doc via API. That keeps the islands clean and the public payload minimal.
- The sidebar is route-aware and only renders controls for the current page: **Home** gets Hero and About; **Tracks** gets its page title/description plus track and media controls; **Contact** gets its page title/description plus email and links. Storage keys are implementation details shown only as compact upload status, not editable CMS fields.
- **Optional nicety (no JS cost):** put `data-cms="hero.title"` attributes on rendered elements. Clicking an element in admin mode scrolls the sidebar to that field. The attributes are inert HTML and ship nothing extra to the public build.

### 4.2 Save / Preview / Publish flow

- **Save** → authenticated `PATCH /api/content` writes the full validated document to `content` row `state='draft'`. The CMS uses one save model only: fields autosave on blur, with status moving through unsaved → saving → saved. Client saves are serialized and coalesced so an older request cannot overwrite a newer edit; the server repeats authoritative Zod validation.
- **Preview is implicit**: because an authenticated session renders from `draft` with caching disabled, _the admin's normal view of the site IS the preview_. She navigates the real pages and sees her draft. No separate preview mode to build.
- **Publish** → `POST /api/publish`:
  1. Parse and validate the current draft, then write that exact snapshot to `published` with one atomic D1 upsert.
  2. Invalidate the edge cache for the known routes (there are only a few and path invalidation is exact-match).
  3. Public visitors now get the new content on next request.
- The publish button is enabled only for a fully saved draft whose refreshed preview is visible. The CMS compares the normalized draft and published documents when it mounts, so the button correctly survives page reloads and changes to **Published** when there is nothing new.
- After a save, the topbar conditionally offers **Update preview** only while the visible SSR page is behind the stored draft. It performs a full MPA reload, remounts the authenticated editor, and then disappears. Autosave itself never interrupts editing with a forced reload.

### 4.3 Cache strategy (free-tier friendly)

Use **Astro 7's route cache API** with the Cloudflare adapter's CDN cache provider. This is the current official framework layer over Cloudflare's cache headers and invalidation API, though Astro still documents adapter CDN providers as experimental. Keep cache policy in this one framework-supported layer.

`astro.config.mjs` enables the provider:

```js
import { cacheCloudflare } from "@astrojs/cloudflare/cache";

export default defineConfig({
  cache: { provider: cacheCloudflare() },
  // ...Svelte, Tailwind, and the Cloudflare adapter
});
```

Middleware makes only the three public content routes cacheable for 24 hours. Admin, API, error, and all other responses explicitly opt out:

```ts
// src/middleware.ts
import { defineMiddleware } from "astro:middleware";
import { isAdminRequest } from "./server/auth";
import { isPublicContentPath } from "./server/cache";

const PUBLIC_CACHE_MAX_AGE_SECONDS = 60 * 60 * 24;

function varyOnCookie(response: Response) {
  const vary = response.headers.get("Vary");
  const fields = vary?.split(",").map((field) => field.trim().toLowerCase());

  if (!fields?.includes("cookie")) {
    response.headers.set("Vary", vary ? `${vary}, Cookie` : "Cookie");
  }
}

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.isAdmin = await isAdminRequest(context);
  const response = await next();
  const cacheable =
    !context.locals.isAdmin &&
    context.request.method === "GET" &&
    isPublicContentPath(context.url.pathname) &&
    response.ok;

  if (cacheable) {
    context.cache.set({ maxAge: PUBLIC_CACHE_MAX_AGE_SECONDS });
    varyOnCookie(response);
  } else {
    context.cache.set(false);
  }

  if (context.locals.isAdmin) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  return response;
});
```

The real middleware merges `Vary: Cookie` safely rather than appending duplicates. On publish, invalidate each value in `PUBLIC_CONTENT_PATHS` with `await context.cache.invalidate({ path })`. Astro's Cloudflare provider automatically associates cached responses with their request path. If the site later gains many content routes, add a shared tag and invalidate that tag instead.

In `astro dev`, `context.cache.enabled` is `false`. Guard both `set()` and `invalidate()` with that flag: without a provider, `set()` warns and `invalidate()` throws. Publishing still updates local D1 in development; only the edge purge is skipped. Use a production build/preview or a deployed Worker when cache behavior itself needs testing.

### 4.4 Page loaders read the right state

```ts
// in each page's frontmatter
import { env } from "cloudflare:workers";

const state = Astro.locals.isAdmin ? "draft" : "published";
const content = await loadContent(env.DB, state); // parse + Zod validate
// ...render components with `content` as props
```

Cloudflare bindings come from `cloudflare:workers`, request metadata from `Astro.request`, and the execution context from `Astro.locals.cfContext` when needed.

### 4.5 Auth (the `Ctrl+Shift+D` flow)

**The keyboard chord is discovery UX, not security.** The gate is server-side.

- There is exactly **one password and no account/username model**. The modal therefore contains one password field.
- The chord reveals the login modal from the deferred Svelte admin bundle (see §5).
- `/api/auth/login` verifies the password against the `ADMIN_PASSWORD_HASH` binding in every environment. The stored format is PBKDF2-HMAC-SHA-256 with 600,000 iterations, a random 16-byte salt, and a 32-byte derived hash. Verification uses Web Crypto plus a constant-time byte comparison, so there is no password-hashing runtime dependency. The gitignored local `.dev.vars` uses a hash for the deliberately simple development password `admin`; production receives a strong, unrelated hash through a Cloudflare secret.
- `pnpm auth:hash-password` prompts without echo and produces the encoded production hash. Set it as the encrypted `ADMIN_PASSWORD_HASH` Cloudflare secret before deployment; never commit the value.
- On success, Astro's Sessions API regenerates the session ID and writes the typed `admin` session value to the Cloudflare adapter's default `SESSION` KV binding. The cookie is HttpOnly, Secure, SameSite=Strict, and expires after 12 hours.
- `/api/auth/logout` destroys the session. Login and logout responses are `no-store` and reject cross-origin requests; authenticated page HTML carries the initial session state to the deferred admin loader, so a separate client-side session-status endpoint is unnecessary.
- **Every** mutating route (`/api/content`, `/api/publish`, `/api/media`) re-validates the session server-side before doing anything. Never trust the client, never gate on the chord.

---

## 5. Tiny public loader + deferred Svelte admin bundle

Goal: public visitors download **no Svelte/admin UI code up front**. Only a tiny framework-free listener ships; the Svelte admin surface is fetched on demand.

- `src/admin/loader.ts` is included once by `src/layouts/Layout.astro`. “Loader” is intentional: it only discovers initial auth state, listens for `Ctrl+Shift+D`, and dynamically imports the mount module.
- `src/admin/mount.ts` is the Svelte boundary. It imports `mount` from Svelte and mounts `components/AdminShell.svelte` once. Keeping Svelte imports beyond the dynamic boundary prevents framework code from entering the initial public chunk.
- `admin/` is a feature folder. `components/AdminShell.svelte` coordinates auth and editor visibility; `AdminTopbar.svelte`, `AdminSidebar.svelte`, and `LoginDialog.svelte` own their UI; `components/forms/` contains one editor per content section; `api.ts` owns admin HTTP calls; and `validation.ts` turns the shared schema into admin-friendly errors.
- The fixed admin bar shows save/publish/error state, toggles the editor, refreshes the SSR preview after a save, publishes the validated draft, and logs out.
- When an authenticated user loads another MPA route, the server writes `data-admin-authenticated="true"` on the mount element. The loader immediately restores the admin shell; the browser can reuse the already-downloaded chunk.
- Development starts logged out and uses the same password verifier and session-backed login/logout flow as production (see §6). Only the value in the local secret differs.

```ts
// src/admin/loader.ts
const container = document.querySelector<HTMLElement>("[data-admin-shell]");

if (container) {
  const initiallyAuthenticated =
    container.dataset.adminAuthenticated === "true";
  const page = container.dataset.adminPage;
  const currentPage = page === "tracks" || page === "contact" ? page : "home";
  let adminModule: Promise<typeof import("./mount")> | undefined;

  const showAdmin = async (openLogin: boolean) => {
    adminModule ??= import("./mount");
    const { mountAdminShell } = await adminModule;
    mountAdminShell(container, {
      initiallyAuthenticated,
      openLogin,
      currentPage,
    });
  };

  if (initiallyAuthenticated) void showAdmin(false);

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyD") {
      event.preventDefault();
      void showAdmin(true);
    }
  });
}
```

```astro
<!-- src/layouts/Layout.astro -->
<div
  data-admin-shell
  data-admin-authenticated={Astro.locals.isAdmin ? "true" : "false"}
  data-admin-page={adminPage}
>
</div>
<script>
  import "../admin/loader";
</script>
```

At the step-6 checkpoint, the public loader is roughly 1 KB gzip. The deferred CMS path is roughly 39 KB gzip across the Svelte runtime and admin chunks, including the full editor and client-side schema validation. Recheck build output as the sidebar grows. The future public result is **cassette-player island JS + the tiny loader**; no admin framework code loads until the chord is used or an authenticated session is present.

> Note on MPA navigation: these are real page loads. The session persists and the admin chunk is browser-cached after first load, so this is acceptable for infrequent PC-only editing. Do not add client-side routing unless a concrete UX problem justifies its public JavaScript cost.

---

## 6. Dev mode — must be smooth

This is a priority. Astro 7's Cloudflare adapter uses the Wrangler configuration during `astro dev`, giving HMR and local Cloudflare-compatible bindings without a deploy loop.

### 6.1 Astro 7 + Cloudflare configuration

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import svelte from "@astrojs/svelte";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "server",
  integrations: [svelte()],

  session: {
    ttl: 60 * 60 * 12,
    cookie: {
      name: "sandra-admin",
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 12,
    },
  },

  cache: { provider: cacheCloudflare() },
  vite: { plugins: [tailwindcss()] },
  adapter: cloudflare({ imageService: "passthrough" }),
});
```

`secure` is intentionally left unset on the session cookie. Astro's current runtime uses a non-Secure cookie for local HTTP development and a Secure cookie in production; explicitly forcing it on would prevent the local browser from retaining the session.

During server rendering, import bindings with `import { env } from "cloudflare:workers"`. HMR works for `.astro` files and Svelte components. D1/R2/KV use local emulation and persist under the gitignored `.wrangler/` directory; the Images binding also has a local implementation that supports the resize and WebP conversion used here. Route caching itself remains disabled in dev by Astro.

### 6.2 `wrangler.jsonc` bindings

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "sandra-portfolio",
  "main": "@astrojs/cloudflare/entrypoints/server",
  "assets": { "directory": "./dist", "binding": "ASSETS" },
  "d1_databases": [{ "binding": "DB" }],
  "r2_buckets": [{ "binding": "MEDIA" }],
  "images": { "binding": "IMAGES" },
  "kv_namespaces": [{ "binding": "SESSION" }],
  "secrets": { "required": ["ADMIN_PASSWORD_HASH"] },
}
```

This excerpt omits compatibility flags/date and observability only for readability; the checked-in file is authoritative. `SESSION` is the default binding name the Cloudflare adapter expects for Astro Sessions. No remote resource IDs exist yet because nothing has been provisioned in the Cloudflare account. When deployment work begins, use the current adapter/Wrangler provisioning flow and let the real configuration—not placeholders in this plan—record the remote metadata.

### 6.3 Local D1 + R2 + secrets

- Apply the versioned schema locally with `pnpm db:migrate:local`. D1 records applied migrations and stores the local database under `.wrangler/`.
- Seed disposable local content with `pnpm db:seed:local`. `seeds/local.sql` creates draft and published placeholder documents without overwriting existing rows. Seeds are not migrations and do not go to production.
- Gitignored `.dev.vars` supplies `ADMIN_PASSWORD_HASH` locally; this project currently hashes the development-only password `admin`. The `pnpm auth:hash-password` helper deliberately enforces a stronger minimum and is used to generate the unrelated production hash. There is no separate session secret; Astro Sessions use an opaque session ID and the `SESSION` KV store.

### 6.4 Real auth flow in dev

Development starts logged out and public SSR reads `published`, exactly like production. Press `Ctrl+Shift+D` and use the password `admin`; the normal PBKDF2 verifier checks its hash from gitignored `.dev.vars`, creates an Astro session, and reloads the page so SSR switches to `draft`. That session persists across MPA navigation. Logout destroys the session and reloads back to the public `published` view, and the site stays logged out across navigation and reloads.

There is no development authentication bypass. The local password is intentionally easy because it protects only the local emulator; the production hash must be generated from a strong password with `pnpm auth:hash-password` and stored as a Cloudflare secret.

### 6.5 Typed bindings + scripts

```jsonc
// package.json
{
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview",
    "generate-types": "wrangler types",
    "auth:hash-password": "node ./scripts/hash-password.mjs",
    "db:migrate:local": "wrangler d1 migrations apply DB --local",
    "db:seed:local": "wrangler d1 execute DB --local --file=./seeds/local.sql",
  },
}
```

Run `pnpm generate-types` whenever `wrangler.jsonc` or declared secrets change. Wrangler writes the generated binding types to `worker-configuration.d.ts`. `src/env.d.ts` only extends Astro-owned application types:

```ts
// src/env.d.ts
declare namespace App {
  interface Locals {
    isAdmin: boolean;
  }
  interface SessionData {
    admin: { authenticatedAt: number };
  }
}
```

On-demand pages run in Cloudflare's `workerd` runtime. Keep runtime code on Web/Workers APIs; the password verifier already uses Web Crypto. The checked-in `nodejs_compat` flag is retained for integration/package compatibility, not as permission to assume a full Node server.

---

## 7. The cassette player (interactivity) — keep it separate from the CMS

- Build it as **one Svelte 5 island** (`client:visible` or `client:load`, chosen from the final UX).
- **Content vs runtime state are different things — keep them apart:**
  - _Which cassettes exist, their titles, audio, artwork_ = CMS content. The player receives a **track manifest as props**, derived from the content doc (`published` in prod, `draft` in admin) — same source-agnostic pattern as everything else.
  - _Which cassette is loaded, playback position, DnD drag state_ = pure client runtime state, held in the island. Never persisted to D1.
- Prefer pointer events/native platform APIs for drag-and-drop if they remain manageable; only add a small Svelte-compatible library if testing proves it necessary. This island is the one legitimate chunk of public framework JS besides the tiny admin loader.

---

## 8. Suggested build order

1. [x] **Bindings + schema**: Astro 7/Cloudflare config, `DB`/`MEDIA`/`SESSION` bindings, D1 migration, strict `astro/zod` schemas, `loadContent`/`saveContent`, and local seed. Verified through `astro dev` with local D1.
2. [x] **Public render**: `/`, `/tracks`, `/contact` as simple SSR pages rendering `published` (or `draft` for admin) through shared Astro components. Tailwind CSS only.
3. [x] **Middleware + caching**: Astro 7 cache provider, exact public-route allowlist, admin/no-store handling, and dev behavior.
4. [x] **Single-password auth**: PBKDF2 hash secret, login/logout endpoints, Astro Sessions on `SESSION` KV, same-origin checks, and reusable server-side guard.
5. [x] **Deferred Svelte admin shell**: tiny `loader.ts`, chord → one-field login modal, `mount.ts`, visible admin bar, logout, and dev-mode testing flow. Verified that Svelte stays out of the initial public bundle.
6. [x] **Sidebar CMS**: authenticated draft API, modular and route-aware Svelte sidebar/forms, editable page introductions, add/remove/reorder controls, shared-schema validation, serialized save-on-blur, unsaved-navigation warning, conditional preview refresh, docked desktop layout, and sticky navigation below the admin bar. Verified against local D1 in a real browser.
7. [x] **Media**: authenticated multipart upload, one-time WebP artwork optimization through the Images binding, audio/artwork storage in local or production R2, immutable `/media/[...key]` responses with byte-range support, and reusable upload controls in the Tracks editor.
8. [x] **Publish**: authenticated status/publish API, normalized draft comparison, validated snapshot write to `published`, guarded exact-path invalidation for `/`, `/tracks`, and `/contact`, and topbar publishing UX with preview/save safeguards and retryable errors. Verified end-to-end against local D1; production edge invalidation remains part of the deployment check because route caching is disabled in dev.
9. **Cassette player Svelte island**: manifest from content doc, DnD load, click-to-sample.
10. **Deploy to Workers**: provision remote resources using the current Wrangler/adapter flow, apply D1 migrations remotely, add initial production content deliberately, set the `ADMIN_PASSWORD_HASH` secret, deploy, verify bindings/cache/auth, and attach the custom domain. Do not run the local placeholder seed against production.

---

## 9. Guardrails / things not to get wrong

- **Never render public content from a client-side fetch** — it silently kills SEO. Public content must be in the SSR HTML.
- **Cache is not storage.** D1 `published` is the source of truth; the edge cache is disposable and only ever mirrors it.
- **The chord is not auth.** Every mutation re-validates the session server-side.
- **One rendering path.** Public and admin render through the same components fed the same-shaped doc, so preview can't drift from published.
- **Public HTML stays dumb.** All editing lives in the sidebar island; don't sprinkle editing hooks into content markup.
- **Do not add authentication bypasses for development.** Local auth uses the same hash verifier and session flow as production; only the gitignored secret value is different. Route-cache availability is determined by `context.cache.enabled`.
- **Use Astro's APIs at the framework boundary.** In Astro 7 that means `context.cache`, `context.session`, and direct `cloudflare:workers` bindings. Do not build parallel cache or session layers.
- **One owner means one secret.** Do not add accounts, usernames, a users table, registration, password reset, or roles unless the product requirements genuinely change.
- **Tailwind CSS only.** Do not introduce another styling system for Astro or Svelte components.
- **Migrations and seeds have different jobs.** Apply `migrations/` to every D1 environment; use `seeds/local.sql` only to populate disposable local development data.
- **Stay on free tier.** D1/R2/KV/Workers free limits are ample for this portfolio. Re-check current platform limits and feature availability before adding any new Cloudflare capability.
