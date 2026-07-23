import {
  ARTWORK_MIME_TYPES,
  AUDIO_MIME_EXTENSIONS,
  isSafeMediaKey,
  MAX_ARTWORK_BYTES,
  MAX_AUDIO_BYTES,
  type MediaKind,
} from "../media";

const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";

export interface StoredMedia {
  key: string;
  kind: MediaKind;
  contentType: string;
  size: number;
}

export class MediaUploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "MediaUploadError";
  }
}

function assertFile(file: File, kind: MediaKind) {
  if (file.size === 0) {
    throw new MediaUploadError("Choose a file that is not empty.", 400);
  }

  const limit = kind === "artwork" ? MAX_ARTWORK_BYTES : MAX_AUDIO_BYTES;

  if (file.size > limit) {
    const limitInMb = limit / 1024 / 1024;
    throw new MediaUploadError(
      `${kind === "artwork" ? "Artwork" : "Audio"} must be ${limitInMb} MB or smaller.`,
      413,
    );
  }
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

async function assertAudioSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const valid =
    (file.type === "audio/mpeg" &&
      (startsWith(bytes, [0x49, 0x44, 0x33]) ||
        (bytes[0] === 0xff &&
          bytes[1] !== undefined &&
          (bytes[1] & 0xe0) === 0xe0))) ||
    ((file.type === "audio/mp4" || file.type === "audio/x-m4a") &&
      startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) ||
    ((file.type === "audio/wav" || file.type === "audio/x-wav") &&
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      startsWith(bytes, [0x57, 0x41, 0x56, 0x45], 8)) ||
    (file.type === "audio/ogg" &&
      startsWith(bytes, [0x4f, 0x67, 0x67, 0x53])) ||
    (file.type === "audio/flac" &&
      startsWith(bytes, [0x66, 0x4c, 0x61, 0x43])) ||
    (file.type === "audio/webm" && startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]));

  if (!valid) {
    throw new MediaUploadError(
      "The selected audio does not match its file type.",
      415,
    );
  }
}

export async function storeArtwork(
  images: ImagesBinding,
  bucket: R2Bucket,
  file: File,
): Promise<StoredMedia> {
  assertFile(file, "artwork");

  if (!(ARTWORK_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new MediaUploadError(
      "Artwork must be a JPEG, PNG, or WebP image.",
      415,
    );
  }

  let info: ImageInfoResponse;

  try {
    info = await images.info(file.stream());
  } catch {
    throw new MediaUploadError(
      "The selected artwork is not a valid image.",
      400,
    );
  }

  if (info.format === "image/svg+xml") {
    throw new MediaUploadError("SVG artwork is not supported.", 415);
  }

  const key = `artwork/${crypto.randomUUID()}.webp`;
  let optimizedArtwork: ArrayBuffer;

  try {
    const transformed = await images
      .input(file.stream())
      .transform({ width: 1600, height: 1600, fit: "scale-down" })
      .output({ format: "image/webp", quality: 82, anim: false });
    const response = transformed.response();

    if (!response.ok || !response.body) {
      throw new Error(`Image transformation returned ${response.status}.`);
    }

    optimizedArtwork = await response.arrayBuffer();
  } catch (error) {
    console.error("Failed to optimize artwork.", error);
    throw new MediaUploadError("The artwork could not be optimized.", 422);
  }

  try {
    const object = await bucket.put(key, optimizedArtwork, {
      httpMetadata: {
        contentType: "image/webp",
        cacheControl: IMMUTABLE_CACHE_CONTROL,
      },
      customMetadata: {
        kind: "artwork",
        managedBy: "sandra-portfolio",
      },
    });

    return {
      key,
      kind: "artwork",
      contentType: "image/webp",
      size: object.size,
    };
  } catch (error) {
    console.error("Failed to store artwork.", error);
    throw new MediaUploadError("The artwork could not be stored.", 500);
  }
}

export async function storeAudio(
  bucket: R2Bucket,
  file: File,
): Promise<StoredMedia> {
  assertFile(file, "audio");

  const extension =
    AUDIO_MIME_EXTENSIONS[file.type as keyof typeof AUDIO_MIME_EXTENSIONS];

  if (!extension) {
    throw new MediaUploadError(
      "Audio must be MP3, M4A, WAV, Ogg, FLAC, or WebM.",
      415,
    );
  }

  await assertAudioSignature(file);

  const key = `audio/${crypto.randomUUID()}.${extension}`;

  try {
    const object = await bucket.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type,
        cacheControl: IMMUTABLE_CACHE_CONTROL,
      },
      customMetadata: {
        kind: "audio",
        managedBy: "sandra-portfolio",
      },
    });

    return {
      key,
      kind: "audio",
      contentType: file.type,
      size: object.size,
    };
  } catch (error) {
    console.error("Failed to store audio.", error);
    throw new MediaUploadError("The audio file could not be stored.", 500);
  }
}

export { isSafeMediaKey };

export function mediaResponseHeaders(object: R2Object) {
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", IMMUTABLE_CACHE_CONTROL);
  headers.set("ETag", object.httpEtag);
  headers.set("X-Content-Type-Options", "nosniff");
  return headers;
}
