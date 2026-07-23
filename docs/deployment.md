# Deployment and remaining work

## Remaining product work

The core application architecture is complete. Main remaining areas:

- final visual/UI design across the public site and CMS
- the cassette-player Svelte island and interaction design
- accessibility review and keyboard/screen-reader testing
- centralized SEO polish: canonical URL, Open Graph, structured data, sitemap, and robots policy
- production-domain configuration and launch hardening

Preserve the existing SSR/CMS/cache architecture while completing these areas.

## Deployment status

The Workers preview is provisioned at
`sandra-portfolio.nikolaitheien.workers.dev`. Its D1, R2, KV, Images, assets,
and Cron bindings are recorded in `wrangler.jsonc`; its D1 migrations and
minimal preview content have been applied.

Cloudflare Access must target only `/admin`. Public portfolio routes remain
anonymous, while `/admin` validates Access and creates the application's
KV-backed session. The Access and application sessions both last 24 hours.

Cloudflare Workers Builds deploys pushes to `main` from the GitHub repository.
The build command is `pnpm build` and the deploy command is
`pnpm exec wrangler deploy`.

D1 migrations are intentionally not part of the ordinary deploy command.
Before deploying code that depends on a new migration, apply it explicitly:

```sh
pnpm exec wrangler d1 migrations apply DB --remote
```

## Remaining launch checklist

1. Attach the custom domain that will host the public site.
2. Update the Access application hostname while preserving its `/admin` path,
   One-time PIN identity provider, email policy, audience, and 24-hour session.
3. Replace temporary preview content with the intended launch content.
4. Verify bindings, SSR, Access authentication, draft isolation, uploads,
   media byte ranges, publishing, and cache invalidation.
5. Invoke or observe the scheduled cleanup and confirm that its log reports a
   successful scan.
6. Complete canonical/social/sitemap metadata against the real origin.
7. Set the production Discord webhook secret:
   `wrangler secret put DISCORD_WEBHOOK_URL` (never a `vars` entry —
   holding the URL is enough to post messages, so it's a credential, not
   config).
8. Currently set to a test webhook. When Sandra is ready to start
   receiving contact-form notifications herself, she creates her own
   (ideally private) server + channel + webhook, and whoever holds that
   URL runs `wrangler secret put DISCORD_WEBHOOK_URL` again with her
   value. Rotate (regenerate) a webhook immediately if its URL is ever
   exposed publicly, since anyone holding it can post into that channel.

Never commit production secrets or assume `.wrangler` resources correspond to remote resources.

## Production verification

Verify at least:

- anonymous pages contain published content in their initial HTML
- `/admin` is intercepted by Access for unapproved or logged-out visitors
- an approved Access email creates the KV-backed application session
- a forged or incorrectly signed Access header is rejected
- logout clears both the Astro session and the Cloudflare Access session
- authenticated pages are no-store and show only draft content
- logging out returns to published content
- uploads reach the correct R2 bucket and artwork is optimized
- audio supports HEAD, ETag, and byte-range requests
- publishing updates D1 and invalidates `/`, `/tracks`, and `/contact`
- a subsequent anonymous request receives the new published content
- static assets and public SSR responses have the intended cache headers
- public content query strings redirect to the clean canonical path
- security headers are present without blocking the admin bundle or media
- the R2 cleanup Cron scans successfully and retains referenced objects
- no `.dev.vars`, local seed data, or local-only resource identifiers were deployed

Actual Cloudflare edge behavior cannot be proven by `astro dev`; test it on the deployed Worker.
