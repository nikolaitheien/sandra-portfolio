# TODO

## .assetsignore

No hand-authored `.assetsignore` exists (only an auto-generated one under
`dist/client`). Unclear if any source files/folders should be excluded from
upload as static assets.

## OpenGraph tags

No `og:*` (or Twitter card) meta tags found anywhere in `src`. Links shared on
social/Discord/etc. currently have no preview image, title, or description.

## Privacy-friendly analytics

No analytics wired up at all. Want basic, non-invasive traffic/usage data —
useful to the developer and to the music producer — not full event tracking.
Cloudflare Web Analytics was floated as an option (works against the
`*.workers.dev` domain today, no custom domain required). Partytown was floated
for any future case where a third-party analytics script needs to run off the
main thread. Nothing decided.

## JSON-LD

No structured data (`application/ld+json`, schema.org) anywhere in `src`. No
rich results eligibility for search engines currently.

## llms.txt / AI crawler context

No `llms.txt` (or equivalent) exists to give AI crawlers/assistants context
about the site for generative engine optimization (GEO).
