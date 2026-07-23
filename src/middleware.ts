import { defineMiddleware } from "astro:middleware";
import { isAdminRequest } from "./server/auth";
import { isPublicContentPath } from "./server/cache";

const PUBLIC_CACHE_MAX_AGE_SECONDS = 60 * 60 * 24;
const MEDIA_CACHE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function varyOnCookie(response: Response) {
  const vary = response.headers.get("Vary");
  const fields = vary?.split(",").map((field) => field.trim().toLowerCase());

  if (!fields?.includes("cookie")) {
    response.headers.set("Vary", vary ? `${vary}, Cookie` : "Cookie");
  }
}

export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.isAdmin = await isAdminRequest(context);

  // TEMPORARY diagnostic: pinpointing why admin mode doesn't activate on the
  // first request after Cloudflare Access login. Remove once root-caused.
  const cookieHeader = context.request.headers.get("cookie") ?? "";
  const cookieMatch = cookieHeader.match(/sandra-admin=([^;]+)/);
  console.log(
    "[session-debug]",
    JSON.stringify({
      path: context.url.pathname,
      method: context.request.method,
      hasSessionCookie: Boolean(cookieMatch),
      cookiePrefix: cookieMatch?.[1]?.slice(0, 8),
      isAdmin: context.locals.isAdmin,
      cfRay: context.request.headers.get("cf-ray"),
    }),
  );

  const response = await next();
  const isMediaResponse = context.url.pathname.startsWith("/media/");
  const cacheableMedia =
    isMediaResponse &&
    context.request.method === "GET" &&
    !context.request.headers.has("Range") &&
    response.ok;
  const cacheablePage =
    !context.locals.isAdmin &&
    context.request.method === "GET" &&
    isPublicContentPath(context.url.pathname) &&
    response.ok;

  if (cacheablePage) {
    response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  }

  if (context.cache.enabled) {
    if (cacheableMedia) {
      context.cache.set({ maxAge: MEDIA_CACHE_MAX_AGE_SECONDS });
    } else if (cacheablePage) {
      context.cache.set({ maxAge: PUBLIC_CACHE_MAX_AGE_SECONDS });
      varyOnCookie(response);
    } else {
      context.cache.set(false);
    }
  }

  if (context.locals.isAdmin && !isMediaResponse) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  return response;
});
