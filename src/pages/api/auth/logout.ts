import type { APIRoute } from "astro";
import { endAdminSession } from "../../../server/auth";
import { isSameOriginRequest, jsonNoStore } from "../../../server/response";

export const POST: APIRoute = async (context) => {
  if (!isSameOriginRequest(context.request)) {
    return jsonNoStore({ error: "Forbidden." }, 403);
  }

  endAdminSession(context.session);
  return jsonNoStore({ authenticated: false });
};
