import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import {
  type AccessJwtClaims,
  AccessVerificationUnavailableError,
  verifyAccessJwt,
} from "../server/access";
import { isAdminRequest, startAdminSession } from "../server/auth";
import { isPublicContentPath, PUBLIC_CONTENT_PATHS } from "../server/cache";
import { isSameOriginRequest } from "../server/response";

interface AuthenticationEnv {
  ACCESS_TEAM_DOMAIN?: string;
  ADMIN_EMAILS?: string;
  POLICY_AUD?: string;
}

function authenticationEnv() {
  return env as Env & AuthenticationEnv;
}

function noStoreResponse(body: BodyInit | null, status: number) {
  return new Response(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}

function redirectTo(path: string) {
  return new Response(null, {
    status: 303,
    headers: {
      "Cache-Control": "private, no-store",
      Location: path,
    },
  });
}

function returnPath(request: Request) {
  const candidate = new URL(request.url).searchParams.get("returnTo");
  return candidate && isPublicContentPath(candidate) ? candidate : "/";
}

function allowedAdminEmails(value: string | undefined) {
  return new Set(
    value
      ?.split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

function accessToken(request: Request) {
  return request.headers.get("Cf-Access-Jwt-Assertion");
}

function developmentLoginPage(returnTo: string, error = "") {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width">
    <title>Local admin login</title>
  </head>
  <body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0a09;color:#fafaf9;font:16px system-ui,sans-serif">
    <main style="width:min(28rem,calc(100% - 2rem));padding:2rem;border:1px solid #ffffff26;border-radius:1rem;background:#1c1917">
      <p style="color:#fcd34d;font-size:.75rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase">Local development</p>
      <h1 style="margin:.5rem 0 1.5rem">Enter admin mode</h1>
      <form method="post">
        <input type="hidden" name="returnTo" value="${returnTo}">
        <label for="email" style="display:block;margin-bottom:.5rem">Development email</label>
        <input id="email" name="email" type="email" autocomplete="email" required autofocus style="box-sizing:border-box;width:100%;padding:.8rem;border:1px solid #ffffff33;border-radius:.5rem;background:#0c0a09;color:#fff">
        <p role="alert" style="min-height:1.25rem;color:#fca5a5">${error}</p>
        <button type="submit" style="width:100%;padding:.8rem;border:0;border-radius:.5rem;background:#fcd34d;color:#1c1917;font-weight:700;cursor:pointer">Continue</button>
      </form>
    </main>
  </body>
</html>`;
}

export const GET: APIRoute = async (context) => {
  const destination = returnPath(context.request);

  if (await isAdminRequest(context)) {
    return redirectTo(destination);
  }

  if (import.meta.env.DEV) {
    return noStoreResponse(developmentLoginPage(destination), 200);
  }

  const { ACCESS_TEAM_DOMAIN, ADMIN_EMAILS, POLICY_AUD } = authenticationEnv();

  if (!ACCESS_TEAM_DOMAIN || !POLICY_AUD) {
    console.error(
      "ACCESS_TEAM_DOMAIN and POLICY_AUD must be configured for Cloudflare Access.",
    );
    return noStoreResponse("Authentication is not configured.", 503);
  }

  const token = accessToken(context.request);

  if (!token) {
    return noStoreResponse(
      "Cloudflare Access authentication is required.",
      403,
    );
  }

  let claims: AccessJwtClaims | undefined;

  try {
    claims = await verifyAccessJwt(token, ACCESS_TEAM_DOMAIN, POLICY_AUD);
  } catch (error) {
    if (error instanceof AccessVerificationUnavailableError) {
      console.error("Cloudflare Access verification is unavailable.", error);
      return noStoreResponse("Authentication is temporarily unavailable.", 503);
    }

    throw error;
  }

  const email = claims?.email?.toLowerCase();
  const allowedEmails = allowedAdminEmails(ADMIN_EMAILS);

  if (!email || !allowedEmails.has(email)) {
    return noStoreResponse("This email is not authorized.", 403);
  }

  await startAdminSession(context.session, email);

  // TEMPORARY diagnostic: see middleware.ts. Remove once root-caused.
  console.log(
    "[session-debug] created session",
    JSON.stringify({
      sessionIdPrefix: context.session?.sessionID?.slice(0, 8),
      destination,
      cfRay: context.request.headers.get("cf-ray"),
    }),
  );

  if (context.cache.enabled) {
    try {
      for (const path of PUBLIC_CONTENT_PATHS) {
        await context.cache.invalidate({ path });
      }
    } catch (error) {
      console.error("Failed to invalidate cache after admin login.", error);
    }
  }

  return redirectTo(destination);
};

export const POST: APIRoute = async (context) => {
  if (!import.meta.env.DEV) {
    return noStoreResponse("Method not allowed.", 405);
  }

  if (!isSameOriginRequest(context.request)) {
    return noStoreResponse("Forbidden.", 403);
  }

  const destination = returnPath(context.request);
  let form: FormData;

  try {
    form = await context.request.formData();
  } catch {
    return noStoreResponse(
      developmentLoginPage(destination, "The login request was invalid."),
      400,
    );
  }

  const email = form.get("email");
  const requestedReturnTo = form.get("returnTo");
  const validEmail =
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!validEmail) {
    return noStoreResponse(
      developmentLoginPage(destination, "Enter a valid development email."),
      400,
    );
  }

  await startAdminSession(context.session, email.toLowerCase());
  return redirectTo(
    typeof requestedReturnTo === "string" &&
      isPublicContentPath(requestedReturnTo)
      ? requestedReturnTo
      : destination,
  );
};
