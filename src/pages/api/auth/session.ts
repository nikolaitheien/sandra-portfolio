import type { APIRoute } from "astro";
import { getAdminSession } from "../../../server/auth";
import { jsonNoStore } from "../../../server/response";

export const GET: APIRoute = async (context) => {
  if (import.meta.env.DEV) {
    return jsonNoStore({ authenticated: true });
  }

  const admin = await getAdminSession(context.session);

  return jsonNoStore({ authenticated: Boolean(admin) });
};
