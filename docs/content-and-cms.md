# Content and CMS

## Content model

`src/content/schema.ts` is the authoritative content shape. Import Zod through Astro:

```ts
import { z } from "astro/zod";
```

Infer TypeScript types from the schemas and do not add a second schema library.

The schema also owns the practical CMS limits for text, links, track count, and
the complete serialized document. Contact links allow only HTTP and HTTPS URLs,
and stored media keys must match their expected R2 prefix.

D1 intentionally has one `content` table with two rows: `draft` and `published`. Binaries never belong in D1; content stores only R2 media keys.

`src/server/content.ts` is the database boundary:

- `loadContent()` parses JSON and validates it.
- `saveContent()` validates before an atomic upsert.
- `hasUnpublishedContent()` compares normalized documents.
- `publishContent()` validates the draft and writes the published snapshot.

## Changing the content shape

1. Update `src/content/schema.ts` first.
2. Decide how stored documents remain valid. Use a schema default only when it is genuinely safe; otherwise add a data migration.
3. Update `seeds/local.sql` for fresh local environments.
4. Update every public Astro component consuming the field.
5. Update the relevant Svelte form and `AdminSidebar` wiring.
6. Confirm the complete document still round-trips through `PATCH /api/content`.
7. Test an existing stored document and a fresh seed when compatibility matters.

Keep schemas strict. Do not make a field optional merely to avoid updating its consumers.

## Admin feature structure

The CMS is contained in `src/admin/`:

- `loader.ts` is tiny framework-free browser code. It reads SSR authentication state, listens for `Ctrl+Shift+D`, and dynamically imports `mount.ts`.
- `mount.ts` is the first Svelte import and mounts one shell per container.
- `AdminShell.svelte` coordinates the authenticated pushed layout, publish state, and logout.
- `AdminTopbar.svelte` owns status, preview, publish, editor toggle, and logout controls.
- `AdminSidebar.svelte` owns the in-memory full draft and serialized save loop.
- `components/forms/` contains focused section editors.
- `api.ts` is the admin HTTP client.
- `validation.ts` turns shared-schema errors into useful CMS messages.

Do not statically import the admin shell or Svelte from the public layout/loader
path. Public visitors should not download the CMS runtime. The shortcut sends
logged-out visitors through `/admin` and Cloudflare Access before the admin
bundle is imported.

## Form conventions

Admin forms should:

- receive typed values and callbacks as props
- update the in-memory full document through `onChange`
- call `onCommit` at the established blur/commit boundary
- respect the disabled state during saves
- use shared/admin validation rather than silently coercing invalid input
- use Tailwind only

The CMS saves one complete validated document. Do not create per-field endpoints.

`AdminSidebar` is route-aware:

- Home: Hero and About
- Tracks: page introduction, tracks, artwork, and audio
- Contact: page introduction, email, and links

Only show forms belonging to the current public route.

## Save, preview, and publish UX

There is one save model:

- edits become dirty in memory
- leaving/committing a field queues autosave
- saves are serialized and coalesced so an older request cannot overwrite a newer edit
- the server repeats authoritative schema validation
- successful saves offer `Update preview`
- preview refresh is a full MPA reload so SSR renders the stored draft
- publish stays disabled until the draft is saved and the refreshed preview is visible

Do not add a competing manual-save button without a new requirement. Do not force a reload immediately after autosave, because that interrupts editing.

Publishing uses authenticated `GET`/`POST /api/publish`:

- GET reports whether normalized draft and published documents differ.
- POST validates and writes the draft snapshot to published.
- It then invalidates every exact path in `PUBLIC_CONTENT_PATHS` when caching is enabled.
- A successful write followed by a purge failure is reported as a retryable partial failure.

The desktop sidebar docks right and pushes the whole public wrapper. The sticky public header is `top-0` normally and `top-12` below the admin bar. Keep header, main, and footer in the same pushed wrapper. Narrow screens may overlay the editor.
