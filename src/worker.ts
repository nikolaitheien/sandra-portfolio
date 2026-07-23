import { handle } from "@astrojs/cloudflare/handler";
import { isPublicContentPath } from "./server/cache";
import { cleanupOrphanedMedia } from "./server/media-cleanup";
import { withSecurityHeaders } from "./server/security";

function normalizePublicContentUrl(request: Request) {
  if (request.method !== "GET" && request.method !== "HEAD") return;

  const url = new URL(request.url);

  if (!isPublicContentPath(url.pathname) || !url.search) return;

  url.search = "";
  return Response.redirect(url, 308);
}

export default {
  async fetch(request, env, context) {
    const response =
      normalizePublicContentUrl(request) ??
      (await handle(request, env, context));

    return withSecurityHeaders(response);
  },

  async scheduled(_controller, env) {
    try {
      const result = await cleanupOrphanedMedia(env.DB, env.MEDIA);
      console.info("Completed scheduled R2 orphan cleanup.", result);
    } catch (error) {
      console.error("Scheduled R2 orphan cleanup failed.", error);
      throw error;
    }
  },
} satisfies ExportedHandler<Env>;
