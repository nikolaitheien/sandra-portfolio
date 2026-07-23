import {
  MAX_CONTENT_DOCUMENT_BYTES,
  SiteContentSchema,
  type SiteContent,
} from "../content/schema";

export const CONTENT_STATES = ["draft", "published"] as const;

export type ContentState = (typeof CONTENT_STATES)[number];

interface ContentRow {
  doc: string;
}

export async function loadContent(
  database: D1Database,
  state: ContentState,
): Promise<SiteContent> {
  const row = await database
    .prepare("SELECT doc FROM content WHERE state = ?1")
    .bind(state)
    .first<ContentRow>();

  if (!row) {
    throw new Error(`Content state "${state}" does not exist.`);
  }

  let document: unknown;

  try {
    document = JSON.parse(row.doc);
  } catch (error) {
    throw new Error(`Content state "${state}" contains invalid JSON.`, {
      cause: error,
    });
  }

  return SiteContentSchema.parse(document);
}

export async function saveContent(
  database: D1Database,
  state: ContentState,
  input: unknown,
): Promise<SiteContent> {
  const content = SiteContentSchema.parse(input);
  const serializedContent = JSON.stringify(content);

  if (
    new TextEncoder().encode(serializedContent).byteLength >
    MAX_CONTENT_DOCUMENT_BYTES
  ) {
    throw new Error(
      `Content state "${state}" exceeds the maximum document size.`,
    );
  }

  const result = await database
    .prepare(
      `INSERT INTO content (state, doc, updated_at)
       VALUES (?1, ?2, unixepoch())
       ON CONFLICT(state) DO UPDATE SET
         doc = excluded.doc,
         updated_at = excluded.updated_at`,
    )
    .bind(state, serializedContent)
    .run();

  if (!result.success) {
    throw new Error(`Failed to save content state "${state}".`);
  }

  return content;
}

export async function hasUnpublishedContent(database: D1Database) {
  const draft = await loadContent(database, "draft");
  const published = await loadContent(database, "published");

  return JSON.stringify(draft) !== JSON.stringify(published);
}

export async function publishContent(database: D1Database) {
  const draft = await loadContent(database, "draft");
  return saveContent(database, "published", draft);
}
