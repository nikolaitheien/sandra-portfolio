# Portfolio + Inline CMS — Architecture & Build Plan

## 0. Context for the assistant

This project is a **portfolio website for a music producer** who specializes in music for video games. It shows her bio, a track list with artwork, and contact info. There is one signature interactive feature: a **cassette player** the visitor can click to sample a track and drag-and-drop ("load") cassettes into.

The owner (my sister) must be able to **edit all content herself, directly on the live site** — every text field, the track list, and the artwork/audio — through a custom CMS. Editing is triggered by a hidden keyboard shortcut, happens in a right-hand sidebar, and changes go through a **preview → publish** flow that reflects on the public site within seconds (no site rebuild).

The Astro project (React + TS) is already initialized. **Do not scaffold a new project or re-explain install steps.** Start from the existing repo.

### Priorities, in order

1. **The CMS** — this is the hard, interesting part. Get the architecture right first.
2. **SEO** — public pages must ship fully-rendered HTML. No client-side content fetching on public routes.
3. **Minimal JS on public pages** — ideally only the cassette-player island + a tiny bootstrap. All CMS JS is deferred.
4. **Small, targeted interactivity** — the cassette player, nothing more.
5. **Cloudflare free tier** — Workers + D1 + R2 + KV, all within free limits. A portfolio's traffic is trivial for these.

### Non-goals / constraints

- Editing is **PC-only** and **infrequent**. Do not build mobile editing. Do not over-optimize the editing UX for speed of use; clarity and simplicity win.
- No static-site rebuild-on-publish. Publish is a data operation + cache purge, not a CI build.

---

## 1. Stack decisions & rationale

| Choice         | Decision                                                                     | Why                                                                                                                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework      | **Astro** (`output: 'server'`), React for islands                            | Astro ships zero JS by default and renders real HTML — ideal for SEO. Islands let us confine JS to exactly the cassette player (and the deferred CMS). React because it's already known here.                                       |
| Rendering mode | **SSR everywhere**, with edge caching on public routes                       | One code path, one source of truth. Public routes are cached at the edge so they're as fast as static and fully crawlable; admin routes bypass the cache to show live drafts.                                                       |
| Host           | **Cloudflare Workers** (NOT Pages)                                           | Cloudflare is folding Pages into Workers; for new projects in 2026 they recommend Workers-with-static-assets, which serves our static assets and SSR + D1 + R2 as a single deployed unit. Pages still works but is the legacy path. |
| Data           | **D1** (SQLite) for content, **R2** for audio + artwork, **KV** for sessions | All free-tier. R2 has no egress fees, which matters because we're serving audio.                                                                                                                                                    |
| ORM            | Optional **Drizzle**; raw D1 is fine given the tiny schema                   | Content is a single JSON document (see §3), so an ORM is not required. Use Drizzle only if you prefer typed queries.                                                                                                                |
| Validation     | **Zod** schema for the content document                                      | Shared between the renderer and the CMS so preview and published output can never drift in shape.                                                                                                                                   |
| Routing        | **MPA**: `/` (home), `/tracks`, `/contact` — real routes, not a SPA          | Each page is real HTML at a real URL = best SEO. A SPA would fight priorities 2 and 3.                                                                                                                                              |

### On "Path A" vs "the simpler model"

Earlier we discussed Path A (static public / SSR edit) vs a simpler SSR-with-caching model. **They are the same design once framed correctly**, so there's no conflict:

- **Public = the `published` content, served SSR and cached at the edge** → behaves like a static site.
- **Admin = the `draft` content, served SSR with caching disabled** → live editing surface.
- **Publish = copy `draft` → `published` in D1, then purge the edge cache.** No rebuild.

The edge cache is a _disposable performance layer_, never the source of truth. **Do not treat "what's in cache" as "what's published"** — Cloudflare can evict cache entries at any time regardless of TTL. D1 holds both states; the cache just mirrors `published`.

---

## 2. High-level request flow

```
                       ┌─────────────────────────────────────────┐
   Visitor (GET)  ───▶  │ middleware: is this an admin session?    │
                       │  no  → try edge cache (caches.default)    │
                       │        hit  → return cached HTML          │
                       │        miss → SSR from D1 'published',    │
                       │               cache it, return            │
                       │  yes → SSR from D1 'draft', no-store      │  ◀── admin, live preview
                       └─────────────────────────────────────────┘

   Admin save    ─── PATCH /api/content ──▶ write D1 'draft'
   Admin publish ─── POST  /api/publish ──▶ copy draft→published, purge cache keys
   Media upload  ─── PUT   /api/media   ──▶ store in R2, return key
```

Because the **same Astro components** render both states (fed the same-shaped doc as props), what she sees while editing is pixel-identical to what publishes. Keep every render component **data-source-agnostic**: it receives the content doc as props and never fetches on its own.

---

## 3. Content model (D1 + R2)

Given the scale (a portfolio), store the **entire site content as two JSON documents** — one draft, one published. This is dramatically simpler than per-field tables and is plenty robust here. If per-field version history is ever wanted, split later.

```sql
-- migrations/0001_content.sql
CREATE TABLE content (
  state      TEXT PRIMARY KEY,   -- 'draft' | 'published'
  doc        TEXT NOT NULL,      -- JSON blob, validated by Zod on read/write
  updated_at INTEGER NOT NULL
);

CREATE TABLE users (
  username   TEXT PRIMARY KEY,
  pw_hash    TEXT NOT NULL       -- argon2/scrypt hash; never plaintext
);
```

The `doc` JSON shape (define as a Zod schema in `src/content/schema.ts` and infer the TS type from it):

```ts
// src/content/schema.ts
import { z } from "zod";

export const Track = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  audioKey: z.string(), // R2 object key
  artworkKey: z.string(), // R2 object key
  order: z.number(),
});

export const SiteContent = z.object({
  hero: z.object({ title: z.string(), tagline: z.string() }),
  about: z.object({ body: z.string() }),
  tracks: z.array(Track),
  contact: z.object({
    email: z.string().email(),
    links: z.array(z.object({ label: z.string(), url: z.string().url() })),
  }),
});
export type SiteContent = z.infer<typeof SiteContent>;
```

- **Binaries (audio + artwork) live in R2**, referenced by key from the JSON. Never store binaries in D1.
- On read, `JSON.parse` then `SiteContent.parse(...)` so a malformed doc fails loudly rather than rendering garbage.
- Serve R2 media either through a Worker route (`/media/[key]`) with long cache headers, or a public R2 bucket binding. Route-through is easier to cache-control and keeps keys tidy.

---

## 4. THE CMS (the core of this build)

### 4.1 Editing surface: right-hand sidebar

Per the owner's preference and the PC-only / infrequent-editing reality:

- One **right-hand sidebar** overlay, shown only in admin mode. No inline `contentEditable`, no popovers.
- **This is the key architectural win: the public page HTML stays completely dumb** — no per-field editing wrappers, no client hooks baked into content. The sidebar is a single admin island that reads/writes the content doc via API. That keeps the islands clean and the public payload minimal.
- The sidebar is a form organized by section: **Hero**, **About**, **Tracks** (list with reorder + per-track fields + audio/artwork upload), **Contact**.
- **Optional nicety (no JS cost):** put `data-cms="hero.title"` attributes on rendered elements. Clicking an element in admin mode scrolls the sidebar to that field. The attributes are inert HTML and ship nothing extra to the public build.

### 4.2 Save / Preview / Publish flow

- **Save** → `PATCH /api/content` writes the full (validated) doc to `content` row `state='draft'`. Debounce/save-on-blur; optionally autosave.
- **Preview is implicit**: because an authenticated session renders from `draft` with caching disabled, _the admin's normal view of the site IS the preview_. She navigates the real pages and sees her draft. No separate preview mode to build.
- **Publish** → `POST /api/publish`:
  1. Copy `draft.doc` → `published.doc` in D1 (single transaction).
  2. Purge the edge cache for the known routes (there are only a few).
  3. Public visitors now get the new content on next request.
- After a save, to reflect changes in her admin view, do a lightweight re-fetch of the current route (soft reload) — the SSR re-renders from `draft`. Since editing is infrequent, a quick reload-after-save is fine and keeps the public render logic untouched.

### 4.3 Cache strategy (free-tier friendly)

Use the **Cache API (`caches.default`)** in middleware, keyed by request URL, rather than relying on `s-maxage` + page rules (which need "Cache Everything" config and are fussier). There are only ~3 public routes, so purging is trivial.

```ts
// src/middleware.ts  (sketch)
import { defineMiddleware } from "astro:middleware";
import { getSession } from "./server/session";

export const onRequest = defineMiddleware(async (ctx, next) => {
  const { env, ctx: execCtx } = ctx.locals.runtime;
  const session = await getSession(ctx, env); // reads signed HttpOnly cookie
  ctx.locals.isAdmin = Boolean(session);

  const cacheable =
    !ctx.locals.isAdmin && ctx.request.method === "GET" && !import.meta.env.DEV; // never cache in dev

  if (cacheable) {
    const cache = caches.default;
    const hit = await cache.match(ctx.request);
    if (hit) return hit;
    const res = await next();
    if (res.ok) execCtx.waitUntil(cache.put(ctx.request, res.clone()));
    return res;
  }
  // admin (or dev): always fresh, never store
  const res = await next();
  if (ctx.locals.isAdmin) res.headers.set("Cache-Control", "private, no-store");
  return res;
});
```

On publish, delete the known keys (e.g. `caches.default.delete(new Request(origin + '/'))`, `/tracks`, `/contact`). If routes ever become dynamic, switch to a KV `contentVersion` stamp included in the cache key and bump it on publish.

### 4.4 Page loaders read the right state

```ts
// in each page's frontmatter
const { env } = Astro.locals.runtime;
const state = Astro.locals.isAdmin ? "draft" : "published";
const content = await loadContent(env.DB, state); // parse + Zod validate
// ...render components with `content` as props
```

### 4.5 Auth (the `Ctrl+Shift+D` flow)

**The keyboard chord is discovery UX, not security.** The gate is server-side.

- Chord reveals a login modal (part of the deferred admin bundle — see §5).
- Modal `POST`s to `/api/auth/login`; the Worker verifies the password against `users.pw_hash` (argon2/scrypt via a WASM-friendly lib, or a simple constant-time compare against a hashed secret).
- On success, set a **signed, HttpOnly, Secure, SameSite=Strict session cookie**, backed by a KV session record (`SESSIONS` binding). Use Astro's sessions API backed by KV, or a signed JWT with short TTL + refresh.
- **Every** mutating route (`/api/content`, `/api/publish`, `/api/media`) re-validates the session server-side before doing anything. Never trust the client, never gate on the chord.

---

## 5. Zero-JS-until-admin (deferred CMS bundle)

Goal: public visitors download **no CMS JavaScript**. Only a tiny listener ships; the heavy React admin surface is fetched on demand.

- A tiny `src/admin/bootstrap.ts` is included once in the base layout. It's a few hundred bytes.
- It attaches a `keydown` listener for the chord. On match, it **dynamically imports** the admin entry — Vite/Rollup code-splits that into a separate chunk containing React, the sidebar, the auth modal, everything. That chunk is never in the initial page payload.
- In dev, it auto-mounts admin without the chord (see §6). That branch is dead-code-eliminated from production because `import.meta.env.DEV` is statically `false` in the prod build.

```ts
// src/admin/bootstrap.ts   (ships to public; tiny)
if (import.meta.env.DEV) {
  // Dev: skip the chord + auth, mount admin immediately.
  import("./mount").then((m) => m.mountDev());
} else {
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === "KeyD") {
      e.preventDefault();
      import("./mount").then((m) => m.mountAuthGate()); // heavy chunk fetched here, on demand
    }
  });
}
```

```astro
---
// src/layouts/Base.astro
---

<!-- ...head, slot, etc... -->
<script>
  import "../admin/bootstrap";
</script>
```

Result on a public page: **cassette-player island JS + the ~sub-1KB bootstrap.** Nothing else. That satisfies the "minimal JS, load CMS only in admin" requirement. (Absolute zero isn't possible — a listener must exist to catch the chord — but the heavy code is fully deferred.)

> Note on MPA navigation: because these are real page loads, admin state is re-established per navigation (the session cookie persists; the admin chunk re-imports but is browser-cached after first load). Given infrequent PC-only editing, this is fine. Only add `<ClientRouter />` (view transitions) if the re-mount feels janky — but note it ships a little JS to public pages, mildly at odds with priority 3.

---

## 6. Dev mode — must be smooth

This is a priority. The setup below gives full HMR **and** real Cloudflare bindings locally, with no deploy loop.

### 6.1 Local bindings via `platformProxy`

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";

export default defineConfig({
  output: "server",
  adapter: cloudflare({
    platformProxy: { enabled: true }, // <-- local D1/R2/KV/Cache under `astro dev`, via Miniflare
    imageService: "passthrough",
  }),
  integrations: [react()],
});
```

With this, `astro dev` exposes the same bindings you'll have in production through `Astro.locals.runtime.env` — D1, R2, KV, and the Cache API all run locally. HMR works normally on `.astro` pages, the cassette React island, and the admin React components.

### 6.2 `wrangler.jsonc` bindings

```jsonc
{
  "name": "sister-portfolio",
  "compatibility_date": "2026-07-22",
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "portfolio",
      "database_id": "<from wrangler d1 create>",
    },
  ],
  "r2_buckets": [{ "binding": "MEDIA", "bucket_name": "portfolio-media" }],
  "kv_namespaces": [
    { "binding": "SESSIONS", "id": "<from wrangler kv namespace create>" },
  ],
}
```

The Astro 6 Cloudflare adapter manages the Worker entry and static-asset wiring itself; keep `wrangler.jsonc` to bindings + name + compat date and confirm exact asset/main handling against the adapter's current docs (this part is version-sensitive).

### 6.3 Local D1 + R2 + secrets

- Create + migrate a **local** D1: `wrangler d1 migrations apply portfolio --local` (data lives under `.wrangler/`).
- **Seed local content** so dev isn't empty: a `scripts/seed.ts` (or a `0002_seed.sql`) that inserts a `draft` and `published` row with sample hero/about/tracks. Commit sample audio/artwork and push them into local R2 on seed.
- Local secrets in **`.dev.vars`** (gitignored): `SESSION_SECRET`, and a dev admin `PW_HASH`.

### 6.4 Auto-admin in dev (no chord, no login)

`bootstrap.ts` (§5) auto-mounts admin when `import.meta.env.DEV`. Pair it with a middleware shortcut so dev sessions are always "admin":

```ts
if (import.meta.env.DEV) ctx.locals.isAdmin = true; // in middleware, before the cache block
```

Both are stripped from production builds. Net effect: run `astro dev`, land on any page already in edit mode, editing writes to local D1, and reloads reflect instantly because the cache block is skipped in dev.

### 6.5 Typed bindings + scripts

```jsonc
// package.json
{
  "scripts": {
    "dev": "wrangler types && astro dev",
    "build": "astro build",
    "deploy": "astro build && wrangler deploy",
    "db:migrate:local": "wrangler d1 migrations apply portfolio --local",
    "db:migrate:remote": "wrangler d1 migrations apply portfolio --remote",
  },
}
```

`wrangler types` generates the `Env` type; wire it into `src/env.d.ts` so `Astro.locals.runtime.env` is fully typed:

```ts
// src/env.d.ts
type Runtime = import("@astrojs/cloudflare").Runtime<Env>;
declare namespace App {
  interface Locals extends Runtime {
    isAdmin: boolean;
  }
}
```

> Astro 6 runs prerendered pages in the `workerd` runtime during dev. We're fully SSR (`output: 'server'`), so this is a non-issue; if any route ever needs a Node API, use the adapter's `prerenderEnvironment: 'node'` escape hatch.

---

## 7. The cassette player (interactivity) — keep it separate from the CMS

- Build it as **one React island** (`client:visible` or `client:load`) written in React.
- **Content vs runtime state are different things — keep them apart:**
  - _Which cassettes exist, their titles, audio, artwork_ = CMS content. The player receives a **track manifest as props**, derived from the content doc (`published` in prod, `draft` in admin) — same source-agnostic pattern as everything else.
  - _Which cassette is loaded, playback position, DnD drag state_ = pure client runtime state, held in the island. Never persisted to D1.
- DnD: a small library (dnd-kit) or native HTML5 DnD. This island is the one legitimate chunk of public JS besides the bootstrap.

---

## 8. Suggested build order

1. **Bindings + schema**: `wrangler.jsonc`, D1 migration, Zod `SiteContent`, `loadContent`/`saveContent` helpers, seed script. Verify `astro dev` reads local D1.
2. **Public render**: `/`, `/tracks`, `/contact` as SSR pages rendering from `published`, components take content as props. Confirm HTML is fully rendered (view source) and no client JS ships yet.
3. **Middleware + caching**: admin detection, edge-cache public GETs, dev bypass. Confirm cold vs warm cache.
4. **Auth**: `users` table, `/api/auth/login`, KV-backed signed session, server-side guards.
5. **Deferred admin bundle**: `bootstrap.ts`, chord → auth modal → mount. Confirm public payload has no CMS JS (check the network tab / build output).
6. **Sidebar CMS**: read `draft`, edit form per section, `PATCH /api/content`, save-on-blur.
7. **Media**: `/api/media` upload to R2, `/media/[key]` serving with cache headers, wire into the Tracks editor.
8. **Publish**: `/api/publish` (copy draft→published + purge cache). End-to-end: edit → see draft → publish → public updates.
9. **Cassette player island**: manifest from content doc, DnD load, click-to-sample.
10. **Deploy to Workers**: create remote D1/R2/KV, `db:migrate:remote`, `wrangler secret put SESSION_SECRET` + admin creds, `npm run deploy`, attach custom domain.

---

## 9. Guardrails / things not to get wrong

- **Never render public content from a client-side fetch** — it silently kills SEO. Public content must be in the SSR HTML.
- **Cache is not storage.** D1 `published` is the source of truth; the edge cache is disposable and only ever mirrors it.
- **The chord is not auth.** Every mutation re-validates the session server-side.
- **One rendering path.** Public and admin render through the same components fed the same-shaped doc, so preview can't drift from published.
- **Public HTML stays dumb.** All editing lives in the sidebar island; don't sprinkle editing hooks into content markup.
- **Dev-only code must be `import.meta.env.DEV`-gated** so it's stripped from production (auto-admin, cache bypass).
- **Stay on free tier.** D1/R2/KV/Workers free limits are far above a portfolio's needs; just don't add paid-only features (e.g. Cache Tags — use `caches.default` deletes instead).
