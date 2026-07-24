# Project documentation

These documents describe the application as it exists now. Source files remain authoritative when documentation and code disagree.

- [Architecture](architecture.md): product intent, invariants, request flow, repository map, Cloudflare services, and public JavaScript strategy.
- [Development](development.md): local setup, background server commands, local authentication, D1 state, styling rules, and verification.
- [Content and CMS](content-and-cms.md): schema evolution, draft/published behavior, admin feature structure, save/preview/publish UX, and form conventions.
- [Adding SSR pages](adding-pages.md): the complete page checklist covering data, rendering, SEO, navigation, CMS forms, caching, publishing, and testing.
- [Security and media](security-and-media.md): authentication, protected API requirements, media uploads, R2 delivery, byte ranges, and cache behavior.
- [Deployment](deployment.md): remaining work and the Cloudflare production checklist.
- [Writing tickets](writing-tickets.md): the What/Why issue format and its prospective voice, including for backfilled tickets.

Read only the documents relevant to the task, except for cross-cutting changes where multiple guides apply. Adding a public page always requires the adding-pages guide plus the content/CMS guide.
