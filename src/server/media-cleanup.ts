import type { SiteContent } from "../content/schema";
import { loadContent } from "./content";
import { isSafeMediaKey } from "./media";

const ORPHAN_GRACE_PERIOD_SECONDS = 60 * 60 * 24 * 7;
const D1_BATCH_SIZE = 50;
const R2_DELETE_BATCH_SIZE = 1_000;

interface OrphanRow {
  key: string;
  first_seen_at: number;
}

export interface MediaCleanupResult {
  scanned: number;
  referenced: number;
  tracked: number;
  deleted: number;
}

function referencedMediaKeys(...documents: SiteContent[]) {
  return new Set(
    documents.flatMap((document) =>
      document.tracks.flatMap((track) => [track.audioKey, track.artworkKey]),
    ),
  );
}

async function loadReferencedMediaKeys(database: D1Database) {
  const [draft, published] = await Promise.all([
    loadContent(database, "draft"),
    loadContent(database, "published"),
  ]);

  return referencedMediaKeys(draft, published);
}

async function listManagedMediaKeys(bucket: R2Bucket) {
  const keys = new Set<string>();
  let cursor: string | undefined;

  do {
    const page = await bucket.list({ cursor, limit: 1_000 });

    for (const object of page.objects) {
      if (isSafeMediaKey(object.key)) {
        keys.add(object.key);
      }
    }

    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  return keys;
}

async function runStatements(
  database: D1Database,
  statements: D1PreparedStatement[],
) {
  for (let index = 0; index < statements.length; index += D1_BATCH_SIZE) {
    await database.batch(statements.slice(index, index + D1_BATCH_SIZE));
  }
}

async function deleteObjects(bucket: R2Bucket, keys: string[]) {
  for (let index = 0; index < keys.length; index += R2_DELETE_BATCH_SIZE) {
    await bucket.delete(keys.slice(index, index + R2_DELETE_BATCH_SIZE));
  }
}

export async function cleanupOrphanedMedia(
  database: D1Database,
  bucket: R2Bucket,
  now = new Date(),
): Promise<MediaCleanupResult> {
  const initialReferences = await loadReferencedMediaKeys(database);
  const storedKeys = await listManagedMediaKeys(bucket);
  const nowSeconds = Math.floor(now.getTime() / 1_000);

  const trackingStatements = [...storedKeys].map((key) =>
    initialReferences.has(key)
      ? database.prepare("DELETE FROM media_orphans WHERE key = ?1").bind(key)
      : database
          .prepare(
            `INSERT INTO media_orphans (key, first_seen_at)
             VALUES (?1, ?2)
             ON CONFLICT(key) DO NOTHING`,
          )
          .bind(key, nowSeconds),
  );

  await runStatements(database, trackingStatements);

  const tracked = await database
    .prepare("SELECT key, first_seen_at FROM media_orphans")
    .all<OrphanRow>();
  const finalReferences = await loadReferencedMediaKeys(database);
  const cutoff = nowSeconds - ORPHAN_GRACE_PERIOD_SECONDS;
  const deletedKeys = tracked.results
    .filter(
      ({ key, first_seen_at }) =>
        storedKeys.has(key) &&
        !finalReferences.has(key) &&
        first_seen_at <= cutoff,
    )
    .map(({ key }) => key);

  await deleteObjects(bucket, deletedKeys);

  const deletedKeySet = new Set(deletedKeys);
  const staleTrackingKeys = tracked.results
    .map(({ key }) => key)
    .filter((key) => deletedKeySet.has(key) || !storedKeys.has(key));
  const cleanupStatements = staleTrackingKeys.map((key) =>
    database.prepare("DELETE FROM media_orphans WHERE key = ?1").bind(key),
  );

  await runStatements(database, cleanupStatements);

  return {
    scanned: storedKeys.size,
    referenced: [...storedKeys].filter((key) => finalReferences.has(key))
      .length,
    tracked: tracked.results.length - staleTrackingKeys.length,
    deleted: deletedKeys.length,
  };
}
