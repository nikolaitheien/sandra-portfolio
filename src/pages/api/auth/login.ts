import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { z } from "astro/zod";
import { startAdminSession } from "../../../server/auth";
import { verifyPassword } from "../../../server/password";
import { isSameOriginRequest, jsonNoStore } from "../../../server/response";

const LoginSchema = z.object({
  password: z.string().min(1).max(1024),
});

export const POST: APIRoute = async (context) => {
  if (!isSameOriginRequest(context.request)) {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  if (
    !context.request.headers.get("Content-Type")?.startsWith("application/json")
  ) {
    return jsonNoStore({ error: "Expected a JSON request body." }, 415);
  }

  let input: unknown;

  try {
    input = await context.request.json();
  } catch {
    return jsonNoStore({ error: "Invalid JSON request body." }, 400);
  }

  const parsed = LoginSchema.safeParse(input);

  if (!parsed.success) {
    return jsonNoStore({ error: "Invalid login request." }, 400);
  }

  const passwordHash = env.ADMIN_PASSWORD_HASH;

  if (!passwordHash?.startsWith("$pbkdf2-sha256$")) {
    console.error("ADMIN_PASSWORD_HASH is missing or has an invalid format.");
    return jsonNoStore({ error: "Authentication is unavailable." }, 503);
  }

  const validPassword = await verifyPassword(
    passwordHash,
    parsed.data.password,
  );

  if (!validPassword) {
    return jsonNoStore({ error: "Invalid password." }, 401);
  }

  await startAdminSession(context.session);

  return jsonNoStore({ authenticated: true });
};
