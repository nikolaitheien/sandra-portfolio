# Development

## Versions and authoritative configuration

The project requires Node `>=22.12.0` and pnpm. `package.json`, `astro.config.mjs`, and `wrangler.jsonc` are authoritative for installed versions and Cloudflare wiring.

Do not copy Astro 6 examples or guessed Wrangler configuration. Check current official documentation before changing routing, caching, sessions, adapter behavior, or bindings.

## Local setup

```sh
pnpm install
pnpm db:migrate:local
pnpm db:seed:local
```

Always use Astro's background server mode:

```sh
pnpm exec astro dev --background
pnpm exec astro dev status
pnpm exec astro dev logs
pnpm exec astro dev stop
```

Do not leave an agent attached to a foreground dev process. If the host default Node is too old, invoke the Astro binary with Node 22 rather than weakening the engine requirement.

## Local Cloudflare state

Local D1, R2, and KV state persists under gitignored `.wrangler/`. It is disposable emulated service state, not a schema source. Never edit or commit it to implement a database change.

Migrations and seeds have distinct jobs:

- `migrations/` contains versioned D1 schema changes and is applied locally and in production.
- `seeds/local.sql` contains disposable local sample content. It uses `ON CONFLICT DO NOTHING` and must never initialize production automatically.

## Local authentication

Gitignored `.dev.vars` supplies `ADMIN_PASSWORD_HASH`. The current local password is `admin`, represented by a real PBKDF2 hash; plaintext does not appear in runtime code.

`pnpm auth:hash-password` enforces a strong minimum and is intended for the unrelated production password. `.dev.vars.example` documents the required binding without containing a usable secret.

Development uses the production authentication path:

1. Logged-out SSR reads `published`.
2. Press `Ctrl+Shift+D` and enter `admin`.
3. The normal hash verifier creates an Astro session and reloads.
4. Authenticated SSR reads `draft` across page navigation and reloads.
5. Logout destroys the session, reloads, and returns to `published`.

There is no development auth bypass or client session-status endpoint.

The session cookie intentionally leaves `secure` unset in `astro.config.mjs`. Astro uses an HTTP-compatible cookie during local development and a Secure cookie in production. Do not force `secure: true`, because local HTTP browsers would not retain the session.

## Styling and UI rules

Styling is strictly Tailwind CSS. Do not add component `<style>` blocks, CSS modules, CSS-in-JS, Sass, or a second styling system. `src/styles/global.css` only imports Tailwind.

- Preserve visible keyboard focus.
- Use native controls and semantic elements before custom ARIA widgets.
- Keep labels, button names, dialog behavior, error alerts, and loading/disabled states.
- Respect reduced-motion preferences.
- Test with and without the 48px admin topbar and 512px docked sidebar.
- Keep public mobile pages usable even though CMS editing is desktop-first.
- Do not make the public layout depend on the admin bundle having loaded.

When doing visual design, prefer shared layout/components over duplicated page styles. Preserve CMS field coverage when changing markup.

## Verification

Use checks proportionate to the change. A normal cross-cutting page/CMS change should include:

```sh
pnpm exec prettier --write <changed files>
pnpm build
git diff --check
```

Also verify relevant behavior against the background dev server:

- anonymous HTML uses published content
- `admin` succeeds through the actual hash verifier
- authenticated navigation remains in admin mode
- draft saves survive reload
- logout returns to published content
- publishing changes status from unpublished to published
- media headers/ranges work when media code changes

Astro route caching is disabled in `astro dev`. Publishing still updates local D1, but actual Cloudflare edge storage and invalidation must be verified after deployment.

Before editing, inspect `git status` and preserve unrelated user work. `.dev.vars`, `.wrangler/`, and `dist/` are local/generated and must stay uncommitted.
