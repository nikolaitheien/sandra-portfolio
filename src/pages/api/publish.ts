import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { requireAdmin } from "../../server/auth";
import { PUBLIC_CONTENT_PATHS } from "../../server/cache";
import { hasUnpublishedContent, publishContent } from "../../server/content";
import { jsonNoStore } from "../../server/response";

export const GET: APIRoute = async (context) => {
  const authError = await requireAdmin(context);

  if (authError) {
    return authError;
  }

  try {
    const hasUnpublishedChanges = await hasUnpublishedContent(env.DB);
    return jsonNoStore({ hasUnpublishedChanges });
  } catch (error) {
    console.error("Failed to compare draft and published content.", error);
    return jsonNoStore(
      { error: "Could not check the publishing status." },
      500,
    );
  }
};

export const POST: APIRoute = async (context) => {
  const authError = await requireAdmin(context);

  if (authError) {
    return authError;
  }

  try {
    await publishContent(env.DB);
  } catch (error) {
    console.error("Failed to publish content.", error);
    return jsonNoStore({ error: "Could not publish the draft." }, 500);
  }

  if (context.cache.enabled) {
    try {
      for (const path of PUBLIC_CONTENT_PATHS) {
        await context.cache.invalidate({ path });
      }
    } catch (error) {
      console.error(
        "Published content, but failed to invalidate cache.",
        error,
      );
      return jsonNoStore(
        {
          error:
            "The draft was published, but cached pages could not be cleared. Publish again to retry.",
        },
        502,
      );
    }
  }

  return jsonNoStore({ hasUnpublishedChanges: false });
};
