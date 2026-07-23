# Agent instructions

This is an Astro 7 SSR portfolio with a custom Svelte 5 CMS deployed on Cloudflare Workers. Public pages render `published` content from D1; authenticated pages render `draft`. Publishing copies the validated draft to published and invalidates the public route cache.

Read [docs/README.md](docs/README.md) before making architectural changes. It links the focused project documentation. In particular, read [docs/adding-pages.md](docs/adding-pages.md) before adding a page: a page also affects the content schema, CMS, SEO, navigation, caching, and publishing.

## Development

The project requires Node `>=22.12.0` and pnpm.

Always start Astro in background mode:

```sh
pnpm exec astro dev --background
```

Manage it with:

```sh
pnpm exec astro dev status
pnpm exec astro dev logs
pnpm exec astro dev stop
```

The local admin password is `admin`, verified through the real hash/session flow. Local Cloudflare state and secrets are gitignored.

Styling is strictly Tailwind CSS. Public content must remain server-rendered HTML. Do not add development auth bypasses, turn the site into a SPA, or move CMS content rendering to client-side fetches.

## Official documentation

Check current official documentation before version-sensitive Astro or Cloudflare work. `package.json`, `astro.config.mjs`, and `wrangler.jsonc` are the local source of truth.

- [Full Astro documentation](https://docs.astro.build/)
- [Routing and middleware](https://docs.astro.build/en/guides/routing/)
- [Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Framework components and islands](https://docs.astro.build/en/guides/framework-components/)
- [Content collections](https://docs.astro.build/en/guides/content-collections/)
- [Tailwind and styling](https://docs.astro.build/en/guides/styling/)
- [Internationalization](https://docs.astro.build/en/guides/internationalization/)
- [Route caching](https://docs.astro.build/en/guides/caching/)
- [Sessions](https://docs.astro.build/en/guides/sessions/)
- [Cloudflare adapter](https://docs.astro.build/en/guides/integrations-guide/cloudflare/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)
- [Cloudflare Images](https://developers.cloudflare.com/images/)
