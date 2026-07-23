# Deployment and remaining work

## Remaining product work

The core application architecture is complete. Main remaining areas:

- final visual/UI design across the public site and CMS
- the cassette-player Svelte island and interaction design
- accessibility review and keyboard/screen-reader testing
- centralized SEO polish: canonical URL, Open Graph, structured data, sitemap, and robots policy
- production Cloudflare provisioning and deployment

Preserve the existing SSR/CMS/cache architecture while completing these areas.

## Production deployment checklist

Production resources have not been provisioned. Consult current Astro Cloudflare adapter and Wrangler documentation before deployment.

1. Authenticate Wrangler with the intended Cloudflare account.
2. Deploy through Wrangler automatic provisioning for the declared D1, R2, KV,
   and Images binding stubs.
3. Review the real resource metadata Wrangler writes to `wrangler.jsonc`; never
   add placeholder IDs.
4. Regenerate binding types if configuration changed.
5. Apply all D1 migrations remotely.
6. Initialize production `draft` and `published` deliberately. Never run `seeds/local.sql` remotely.
7. Attach the custom domain that will host the public site.
8. Create a Cloudflare Access self-hosted application protecting only
   `/admin`, with email one-time PIN enabled.
9. Add both administrator emails to the Access Allow policy and to the
   comma-separated `ADMIN_EMAILS` value in `wrangler.jsonc`.
10. Copy the Access team domain into `ACCESS_TEAM_DOMAIN` and the application's
    audience tag into `POLICY_AUD` in the Worker dashboard. `keep_vars` preserves
    these dashboard values across Wrangler deployments.
11. Build and deploy the Worker/assets.
12. Verify bindings, SSR, Access authentication, draft isolation, uploads,
    media byte ranges, publishing, and cache invalidation.
13. Invoke or observe the scheduled cleanup after migrations are applied and
    confirm that its log reports a successful scan.
14. Complete canonical/social/sitemap metadata against the real origin.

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
- no `.dev.vars`, local seed data, or local resource identifiers were deployed

Actual Cloudflare edge behavior cannot be proven by `astro dev`; test it on the deployed Worker.
