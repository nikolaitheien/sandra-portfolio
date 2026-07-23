# Security and media

## Authentication

Authentication is implemented by:

- Cloudflare Access: production identity and email one-time PIN
- `src/server/access.ts`: RS256 signature, issuer, audience, expiry, and email validation
- `src/server/auth.ts`: typed Astro Session helpers and reusable `requireAdmin()`
- `/admin`: Access-authenticated session bootstrap and local-development login
- `/api/auth/logout`: same-origin session destruction

Production has no application password. Access must protect `/admin`, and the
Worker independently validates the `Cf-Access-Jwt-Assertion` token before
creating an admin session. The signed email must also appear in the
comma-separated `ADMIN_EMAILS` Worker variable.

`ACCESS_TEAM_DOMAIN` and `POLICY_AUD` are plain Worker variables copied from the
Access application. Wrangler uses `keep_vars` so dashboard-configured values
survive later deployments.

Local development cannot receive Cloudflare Access headers. Its `/admin` form
accepts any syntactically valid email only when `import.meta.env.DEV` is true,
then creates the same Astro session used in production. Production POSTs to
`/admin` return `405`, and there is no password verifier or password API.

Production logout destroys the Astro session and then navigates through
`/cdn-cgi/access/logout` so the Cloudflare Access authorization cookie is also
cleared. Local logout only needs to destroy the Astro session.

There is no client session-status endpoint. Authenticated SSR writes initial state into the admin mount element; the deferred loader uses that to restore the shell after navigation.

The session cookie is HttpOnly and SameSite=Strict with a 24-hour lifetime,
matching the Cloudflare Access application session. Its `secure` option is
intentionally omitted so Astro selects local-development versus production
behavior correctly.

## Protected API rules

For every new admin or mutating endpoint:

1. Call `requireAdmin(context)` before reading or mutating protected data.
2. Enforce same-origin requests; `requireAdmin` already does this for protected routes.
3. Validate `Content-Type` before parsing.
4. Parse untrusted input safely.
5. Validate with Zod or a narrow explicit validator.
6. Return `jsonNoStore()` responses.
7. Log detailed failures server-side and return restrained user-facing messages.
8. Treat a `401` in the admin client as an expired session and reload into public mode.

Never trust browser state, an unverified Access header, the hidden shortcut, or
UI visibility for authorization. `Astro.locals.isAdmin` is populated by server
middleware from the validated Astro session.

The custom Worker entrypoint adds a Content Security Policy, clickjacking
protection, MIME sniffing protection, a restrictive Permissions Policy,
same-origin isolation headers, a strict referrer policy, and HSTS to every
response. Update the CSP deliberately before adding third-party scripts,
frames, fonts, images, or media.

## Public contact form

`src/pages/contact.astro` handles its own `POST` inline (no separate API
route, no `requireAdmin`) — it is intentionally the one unauthenticated
mutating endpoint in the app. It still applies the same discipline as
protected routes minus authentication: `isSameOriginRequest` rejects
cross-origin submissions (on top of Astro's own built-in form CSRF check),
a hidden honeypot field silently no-ops instead of erroring for bot
traffic, and input is validated with the `ContactFormSchema` Zod schema
in `src/server/contactForm.ts` before anything is sent.

A request with `Accept: application/json` gets a JSON response (used by
the form's progressive-enhancement script); anything else gets the full
page re-rendered with the same state, so the form still works with
JavaScript disabled. Submissions notify via a Discord webhook
(`src/server/discord.ts`), not email — a plain `fetch()` POST to a
per-channel webhook URL, no bot or OAuth involved. The URL is treated as
a credential (`DISCORD_WEBHOOK_URL`, see `docs/deployment.md`) since
anyone holding it can post into that channel, though it grants no read
access to it. A failed send is caught, logged server-side, and shown to
the visitor as a generic message; the
mailto link in `ContactDetails.astro` remains as a fallback regardless.

## Media upload pipeline

Uploads are authenticated multipart requests to `POST /api/media`.

Artwork:

- accepts JPEG, PNG, or WebP up to 20 MB
- is validated by the Cloudflare Images binding
- is resized without upscaling to fit within 1600 × 1600
- is encoded once as WebP at quality 82
- is stored under a random `artwork/*.webp` R2 key

Audio:

- accepts MP3, M4A, WAV, Ogg, FLAC, or WebM up to 50 MB
- verifies that the leading file signature matches the declared audio type
- is stored unchanged under a random `audio/*` R2 key

The content document stores only media keys, never binaries or upload URLs. Use `mediaUrl()` to turn a stored key into a public route.

## Media delivery

`/media/[...key]` validates keys and supports:

- GET and HEAD
- immutable cache headers
- ETags and conditional responses
- one byte range and 416 responses
- `Accept-Ranges` and correct content lengths
- `X-Content-Type-Options: nosniff`

Byte ranges are necessary for reliable audio seeking. Range responses bypass Astro route caching and read the requested range from R2.

Random immutable keys mean replacing media creates a new object. A daily
scheduled cleanup compares the bucket with both `draft` and `published`, stores
the first unreferenced observation in `media_orphans`, and deletes only objects
that remain unreferenced for seven days. Re-referencing an object during that
window clears its orphan marker.

Middleware may cache successful non-range media GETs for one year. Do not reuse a key for different bytes.

Public content URLs do not use query parameters. Requests containing a query
string are permanently redirected to the clean path before Astro cache lookup,
which prevents unbounded query-string cache variants. Public HTML uses browser
revalidation while retaining its separate 24-hour Cloudflare edge TTL.
