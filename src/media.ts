export const MAX_ARTWORK_BYTES = 20 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
export const MAX_MEDIA_UPLOAD_REQUEST_BYTES = MAX_AUDIO_BYTES + 1024 * 1024;
export const MAX_MEDIA_KEY_LENGTH = 512;

const SAFE_MEDIA_KEY = /^[a-z0-9][a-z0-9._/-]{0,511}$/i;

export const ARTWORK_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const AUDIO_MIME_EXTENSIONS = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/flac": "flac",
  "audio/webm": "webm",
} as const;

export type MediaKind = "artwork" | "audio";

export function isSafeMediaKey(key: string, kind?: MediaKind) {
  if (!SAFE_MEDIA_KEY.test(key)) return false;

  const segments = key.split("/");
  const prefix = segments[0];

  return (
    (prefix === "audio" || prefix === "artwork") &&
    (!kind || prefix === kind) &&
    segments.every(
      (segment) => segment !== "" && segment !== "." && segment !== "..",
    )
  );
}

export function mediaUrl(key: string) {
  return `/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}
