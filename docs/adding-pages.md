# Adding a public SSR page

A page is a cross-cutting feature, not just a file under `src/pages`. Complete every applicable step below.

## 1. Model editable content

If the page has owner-editable content, add it to `SiteContentSchema` in `src/content/schema.ts`.

Use a page-specific object under `pages` for introductory page copy, or a top-level domain object for shared/richer structures. Keep schemas strict. Add a backward-compatible default only when it is safe for existing D1 documents, and update `seeds/local.sql`.

Follow [content-and-cms.md](content-and-cms.md) for schema changes.

## 2. Build data-source-agnostic Astro components

Public components receive typed props and render HTML. They do not query D1, call admin APIs, inspect sessions, or fetch their own content.

Use semantic HTML, one meaningful page `<h1>`, useful link text, image alt text, and Tailwind classes. Prefer Astro components for static output. Add a Svelte island only when the feature needs client runtime state.

## 3. Create the SSR route

Follow the existing pages:

```astro
---
import { env } from "cloudflare:workers";
import Layout from "../layouts/Layout.astro";
import { loadContent } from "../server/content";

const content = await loadContent(
  env.DB,
  Astro.locals.isAdmin ? "draft" : "published",
);
---
```

Pass data into shared Astro components. Do not use `client:*` merely to display CMS content, and do not return a loading shell that waits for browser JavaScript.

## 4. Supply SEO metadata

Every page using `Layout.astro` supplies:

- the site title
- a page-specific title where appropriate
- a non-empty, page-specific description

The description may use CMS content with a sensible server-rendered fallback. Confirm final HTML contains a useful `<title>`, `<meta name="description">`, and page heading.

Canonical URLs, Open Graph data, structured data, sitemap, and robots policy are not fully implemented. Add those centrally during SEO polish rather than ad hoc per page.

## 5. Add navigation and admin route identity

If the page belongs in primary navigation, update `navigation` in `src/layouts/Layout.astro`.

Update all route identity points together:

- `AdminPage` in `src/admin/types.ts`
- pathname mapping in `src/layouts/Layout.astro`
- dataset parsing in `src/admin/loader.ts`
- the route-specific label and branch in `AdminSidebar.svelte`

Unknown paths currently fall back to the home admin identity. Do not rely on that for a real editable page.

## 6. Add route-aware CMS forms

Create or reuse focused forms under `src/admin/components/forms/`. Wire them only into the matching sidebar branch.

Forms update the full in-memory draft with `onChange` and invoke `onCommit` on blur/commit. They must respect saving state, validate input, and use Tailwind. Do not add a separate content endpoint for the new page.

## 7. Add caching and publish invalidation

Add the exact public pathname to `PUBLIC_CONTENT_PATHS` in `src/server/cache.ts`.

That one allowlist controls both:

- which anonymous successful GET pages middleware may cache
- which pages the publish endpoint invalidates

Astro path invalidation is exact-match. Consider trailing slashes and dynamic paths explicitly. If route count becomes large, consult current Astro cache docs and consider shared tags rather than an unbounded list.

Never cache authenticated HTML or add API/admin/error routes to the public allowlist.

## 8. Verify the lifecycle

1. Logged out: the route renders `published` as complete HTML.
2. Logged in: it renders `draft` and mounts the correct CMS controls.
3. Editing and blurring saves the full draft.
4. Update Preview reloads and shows the saved draft.
5. Publish copies the draft and invalidates the route.
6. Logout reloads and shows only published content.
7. Navigation, sticky header, topbar, and docked sidebar remain correct.
8. The production build succeeds.

## Caching details

All route-cache policy lives in `src/middleware.ts` and `src/server/cache.ts`.

Anonymous successful GETs for exact `PUBLIC_CONTENT_PATHS` receive a 24-hour Astro cache directive. Authenticated responses and other routes opt out; admin HTML also receives `Cache-Control: private, no-store`.

Middleware preserves `Vary` and adds `Cookie` to public pages. This separation prevents draft HTML from being served publicly.

Guard cache operations with `context.cache.enabled`. It is false during `astro dev`, and unavailable invalidation can throw. D1 publishing must still work locally when no CDN cache exists.
