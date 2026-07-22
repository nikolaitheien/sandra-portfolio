CREATE TABLE content (
  state TEXT PRIMARY KEY CHECK (state IN ('draft', 'published')),
  doc TEXT NOT NULL CHECK (json_valid(doc)),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
