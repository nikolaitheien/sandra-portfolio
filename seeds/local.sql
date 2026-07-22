INSERT INTO content (state, doc, updated_at)
VALUES (
  'draft',
  '{"hero":{"title":"Sandra","tagline":"Music for games and interactive worlds"},"about":{"title":"About","body":"This is placeholder content for local development."},"pages":{"tracks":{"title":"Tracks","description":""},"contact":{"title":"Contact","description":""}},"tracks":[],"contact":{"email":"hello@example.com","links":[]}}',
  unixepoch()
)
ON CONFLICT(state) DO NOTHING;

INSERT INTO content (state, doc, updated_at)
SELECT 'published', doc, updated_at
FROM content
WHERE state = 'draft'
ON CONFLICT(state) DO NOTHING;
