import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { MAX_MEDIA_UPLOAD_REQUEST_BYTES, type MediaKind } from "../../media";
import { requireAdmin } from "../../server/auth";
import { MediaUploadError, storeArtwork, storeAudio } from "../../server/media";
import { jsonNoStore } from "../../server/response";

export const POST: APIRoute = async (context) => {
  const authError = await requireAdmin(context);

  if (authError) {
    return authError;
  }

  if (
    !context.request.headers
      .get("Content-Type")
      ?.startsWith("multipart/form-data")
  ) {
    return jsonNoStore({ error: "Expected a multipart form upload." }, 415);
  }

  const declaredLength = Number(context.request.headers.get("Content-Length"));

  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_MEDIA_UPLOAD_REQUEST_BYTES
  ) {
    return jsonNoStore({ error: "The upload is too large." }, 413);
  }

  let formData: FormData;

  try {
    formData = await context.request.formData();
  } catch {
    return jsonNoStore({ error: "The upload could not be read." }, 400);
  }

  const file = formData.get("file");
  const kind = formData.get("kind");

  if (!(file instanceof File)) {
    return jsonNoStore({ error: "Choose a file to upload." }, 400);
  }

  if (kind !== "artwork" && kind !== "audio") {
    return jsonNoStore({ error: "Choose a valid media type." }, 400);
  }

  try {
    const media = await storeMedia(kind, file);
    return jsonNoStore({ media }, 201);
  } catch (error) {
    if (error instanceof MediaUploadError) {
      return jsonNoStore({ error: error.message }, error.status);
    }

    console.error("Unexpected media upload failure.", error);
    return jsonNoStore({ error: "The file could not be uploaded." }, 500);
  }
};

function storeMedia(kind: MediaKind, file: File) {
  return kind === "artwork"
    ? storeArtwork(env.IMAGES, env.MEDIA, file)
    : storeAudio(env.MEDIA, file);
}
