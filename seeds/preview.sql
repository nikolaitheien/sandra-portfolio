-- Minimal content for the workers.dev preview.
-- This is intentionally generic and must not be used as launch content.

INSERT INTO content (state, doc, updated_at)
VALUES (
  'draft',
  '{"hero":{"title":"Sandra","tagline":"Cloudflare preview"},"about":{"title":"About","body":"Temporary preview content. Edit this through the CMS."},"pages":{"tracks":{"title":"Tracks","description":"No tracks have been uploaded yet."},"contact":{"title":"Contact","description":"Temporary preview page."}},"tracks":[],"contact":{"email":"preview@example.com","links":[]}}',
  unixepoch()
)
ON CONFLICT(state) DO NOTHING;

INSERT INTO content (state, doc, updated_at)
SELECT 'published', doc, updated_at
FROM content
WHERE state = 'draft'
ON CONFLICT(state) DO NOTHING;
