# Architecture

## Product and status

This is a portfolio for a music producer specializing in music for games. It is also a small custom CMS for one owner.

The main architecture is complete:

- Astro 7 SSR pages
- D1-backed draft and published content
- Deferred Svelte 5 admin UI
- Cloudflare Access authentication with Astro Sessions
- Draft autosave, preview, and publishing
- R2 audio/artwork storage and Cloudflare Images artwork optimization
- Astro's Cloudflare route cache provider

The main remaining work is visual/UI design, the cassette-player experience, accessibility/SEO polish, and production deployment.

Priorities:

1. The owner can safely edit, preview, and publish all content.
2. Public pages contain complete server-rendered HTML for SEO.
3. Public JavaScript stays very small.
4. The application remains appropriate for Cloudflare's free-tier services.

## Architectural invariants

- Public content is rendered by Astro on the server. Never fetch the content document from client JavaScript to render a public page.
- D1 is the source of truth. The edge cache is only a disposable performance layer.
- `published` is public; `draft` is visible only to an authenticated admin.
- Public and preview output use the same Astro components. Do not create a separate preview renderer.
- The CMS is a deferred Svelte feature. Do not turn the public site into a Svelte SPA.
- Preserve the dynamic admin boundary in `src/admin/loader.ts`; do not statically import Svelte into the initial public path.
- Production identity is supplied by Cloudflare Access and restricted by the `ADMIN_EMAILS` allowlist. Do not add application accounts, roles, registration, password reset, or a users table without a new requirement.
- Every admin API route authenticates on the server. The keyboard shortcut is discovery UX, not security.
- Production validates the Access JWT before creating an admin session. Local development intentionally accepts any syntactically valid email on `/admin`; this branch is compiled out of production.
- Runtime server code must work on Cloudflare Workers/Web APIs. `nodejs_compat` does not imply a full Node server.
- Preserve the MPA architecture. Login, logout, preview refresh, and navigation intentionally make full document requests.

## Request and content model

D1 contains two rows with the same validated site-document shape:

- `draft`: changed by the CMS
- `published`: rendered for unauthenticated visitors

Middleware resolves the Astro session and sets `Astro.locals.isAdmin`. Each page chooses the corresponding D1 state:

```ts
const content = await loadContent(
  env.DB,
  Astro.locals.isAdmin ? "draft" : "published",
);
```

An authenticated page is the preview. Saving writes `draft`; publishing validates that draft, writes the exact normalized snapshot to `published`, and invalidates every known public page path.

```text
public GET -> edge cache -> Astro middleware -> D1 published -> Astro HTML
Access GET -> verified Access JWT -> KV admin session -> redirect
admin GET  -> Astro session -> D1 draft -> Astro HTML with no-store
draft save -> PATCH /api/content -> validated D1 draft
publish    -> POST /api/publish -> validated D1 published -> cache purge
upload     -> POST /api/media -> Images/R2 -> media key in draft document
```

## Repository map

```text
src/
  admin/
    components/             Authenticated Svelte shell, topbar, sidebar, forms
    api.ts                  Admin HTTP client
    loader.ts               Tiny public script and dynamic-import boundary
    mount.ts                First Svelte import and mount boundary
    types.ts                Admin route and status types
    validation.ts           Admin-friendly shared-schema validation
  components/               Data-source-agnostic public Astro components
  content/schema.ts         Authoritative Zod content model
  layouts/Layout.astro      Metadata, navigation, frame, admin mount data
  pages/                    SSR pages and API/media routes
  server/                   D1, Access/auth, media, cache, response boundaries
  middleware.ts             Session resolution and route-cache policy
  worker.ts                 Cloudflare fetch and scheduled cleanup entrypoint
  media.ts                  Shared media constants and URL helper
migrations/                 Versioned D1 schema; applied everywhere
seeds/local.sql             Disposable local sample content only
astro.config.mjs            Astro/Svelte/Tailwind/session/cache/adapter config
wrangler.jsonc              Cloudflare bindings and Worker configuration
worker-configuration.d.ts   Generated Cloudflare binding types
```

## Cloudflare services

Runtime bindings are imported from `cloudflare:workers`.

| Binding/API          | Service           | Purpose                              |
| -------------------- | ----------------- | ------------------------------------ |
| `DB`                 | D1                | Draft and published JSON documents   |
| `MEDIA`              | R2                | Audio and optimized artwork          |
| `SESSION`            | KV                | Astro Session storage                |
| `IMAGES`             | Images binding    | Validate, resize, and encode artwork |
| Access JWT           | Cloudflare Access | Production administrator identity    |
| `ADMIN_EMAILS`       | Worker variable   | Defense-in-depth email allowlist      |
| `ACCESS_TEAM_DOMAIN` | Worker variable   | Access token issuer and signing keys |
| `POLICY_AUD`         | Worker variable   | Access application audience          |

No production resources are assumed to exist before deployment. Do not invent resource IDs or treat local `.wrangler` state as remote state.

After changing bindings, regenerate types with `pnpm generate-types`.

The binding stubs in `wrangler.jsonc` intentionally use Wrangler automatic
provisioning. The first deployment creates the production resources and updates
the local configuration with their identifiers.

The Worker also runs a daily Cron Trigger. It compares R2 objects with media
referenced by both content states and tracks unreferenced objects in D1. An
object must remain unreferenced for seven days before deletion.

## Public JavaScript and cassette player

The initial public bundle should contain only the tiny admin loader until the cassette player is added. The admin Svelte runtime loads only after the shortcut or when authenticated SSR marks the page as admin.

Build the cassette player as one isolated Svelte 5 island. Pass it a serializable track manifest derived from the server-loaded content document. Keep CMS content separate from player runtime state such as the loaded cassette, playback position, and drag state.

Do not let the player fetch the authoritative content document. Prefer platform audio, pointer, and drag APIs before adding dependencies. Choose `client:visible` or `client:load` based on measured interaction needs.
