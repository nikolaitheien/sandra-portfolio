# Security and media

## Authentication

Authentication is implemented by:

- `src/server/password.ts`: PBKDF2-HMAC-SHA-256 verification with constant-time comparison
- `src/server/auth.ts`: typed Astro Session helpers and reusable `requireAdmin()`
- `/api/auth/login`: same-origin JSON login and session regeneration
- `/api/auth/logout`: same-origin session destruction

There is exactly one password and no account model. The production hash is supplied only through the `ADMIN_PASSWORD_HASH` Worker secret.

There is no client session-status endpoint. Authenticated SSR writes initial state into the admin mount element; the deferred loader uses that to restore the shell after navigation.

The session cookie is HttpOnly and SameSite=Strict with a 12-hour lifetime. Its `secure` option is intentionally omitted so Astro selects local-development versus production behavior correctly.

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

Never trust browser state, the hidden shortcut, or UI visibility for authorization. `Astro.locals.isAdmin` is populated by server middleware.

The custom Worker entrypoint adds a Content Security Policy, clickjacking
protection, MIME sniffing protection, a restrictive Permissions Policy,
same-origin isolation headers, a strict referrer policy, and HSTS to every
response. Update the CSP deliberately before adding third-party scripts,
frames, fonts, images, or media.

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
