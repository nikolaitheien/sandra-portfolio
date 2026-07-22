import { defineMiddleware } from "astro:middleware";
import { isPublicContentPath } from "./server/cache";

const PUBLIC_CACHE_MAX_AGE_SECONDS = 60 * 60 * 24;

function varyOnCookie(response: Response) {
  const vary = response.headers.get("Vary");
  const fields = vary?.split(",").map((field) => field.trim().toLowerCase());

  if (!fields?.includes("cookie")) {
    response.headers.set("Vary", vary ? `${vary}, Cookie` : "Cookie");
  }
}

export const onRequest = defineMiddleware(async (context, next) => {
  // Step 4 will replace the production branch with verified session detection.
  context.locals.isAdmin = import.meta.env.DEV;

  const response = await next();
  const cacheable =
    !context.locals.isAdmin &&
    context.request.method === "GET" &&
    isPublicContentPath(context.url.pathname) &&
    response.ok;

  if (cacheable) {
    context.cache.set({ maxAge: PUBLIC_CACHE_MAX_AGE_SECONDS });
    varyOnCookie(response);
  } else {
    context.cache.set(false);
  }

  if (context.locals.isAdmin) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  return response;
});
