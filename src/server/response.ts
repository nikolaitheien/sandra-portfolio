export function jsonNoStore(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}

export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("Origin");
  return origin === null || origin === new URL(request.url).origin;
}
