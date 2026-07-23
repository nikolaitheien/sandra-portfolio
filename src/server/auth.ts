import type { APIContext } from "astro";
import { z } from "astro/zod";
import { isSameOriginRequest, jsonNoStore } from "./response";

const AdminSessionSchema = z.object({
  authenticatedAt: z.number().int().nonnegative(),
  email: z.string().optional(),
});

type Session = APIContext["session"];

export async function getAdminSession(session: Session) {
  if (!session) {
    return undefined;
  }

  const result = AdminSessionSchema.safeParse(await session.get("admin"));
  return result.success ? result.data : undefined;
}

export async function isAdminRequest(context: APIContext) {
  return Boolean(await getAdminSession(context.session));
}

export async function startAdminSession(session: Session, email?: string) {
  if (!session) {
    throw new Error("Session storage is unavailable.");
  }

  await session.regenerate();
  session.set("admin", {
    authenticatedAt: Date.now(),
    email,
  });
}

export function endAdminSession(session: Session) {
  session?.destroy();
}

export async function requireAdmin(context: APIContext) {
  if (!isSameOriginRequest(context.request)) {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  if (!(await isAdminRequest(context))) {
    return jsonNoStore({ error: "Authentication required." }, 401);
  }

  return undefined;
}
