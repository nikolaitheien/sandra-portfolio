import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { isSafeMediaKey, mediaResponseHeaders } from "../../server/media";

interface ByteRange {
  offset: number;
  length: number;
}

export const GET: APIRoute = async ({ params, request }) => {
  const key = params.key;

  if (!key || !isSafeMediaKey(key)) {
    return new Response("Not found.", { status: 404 });
  }

  const rangeHeader = request.headers.get("Range");

  if (rangeHeader) {
    return rangedResponse(key, rangeHeader);
  }

  const object = await env.MEDIA.get(key);

  if (!object) {
    return new Response("Not found.", { status: 404 });
  }

  const headers = mediaResponseHeaders(object);

  if (etagMatches(request, object.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  headers.set("Content-Length", String(object.size));
  return new Response(object.body, { headers });
};

export const HEAD: APIRoute = async ({ params, request }) => {
  const key = params.key;

  if (!key || !isSafeMediaKey(key)) {
    return new Response(null, { status: 404 });
  }

  const object = await env.MEDIA.head(key);

  if (!object) {
    return new Response(null, { status: 404 });
  }

  const headers = mediaResponseHeaders(object);

  if (etagMatches(request, object.httpEtag)) {
    return new Response(null, { status: 304, headers });
  }

  headers.set("Content-Length", String(object.size));
  return new Response(null, { headers });
};

async function rangedResponse(key: string, rangeHeader: string) {
  const metadata = await env.MEDIA.head(key);

  if (!metadata) {
    return new Response("Not found.", { status: 404 });
  }

  const headers = mediaResponseHeaders(metadata);
  const range = parseByteRange(rangeHeader, metadata.size);

  if (!range) {
    headers.set("Content-Range", `bytes */${metadata.size}`);
    return new Response(null, { status: 416, headers });
  }

  const object = await env.MEDIA.get(key, { range });

  if (!object || !("body" in object)) {
    return new Response("Not found.", { status: 404 });
  }

  const end = range.offset + range.length - 1;
  headers.set("Content-Length", String(range.length));
  headers.set("Content-Range", `bytes ${range.offset}-${end}/${metadata.size}`);

  return new Response(object.body, { status: 206, headers });
}

function parseByteRange(value: string, size: number): ByteRange | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());

  if (!match || (!match[1] && !match[2]) || size === 0) return undefined;

  if (!match[1]) {
    const requestedLength = Number(match[2]);

    if (!Number.isSafeInteger(requestedLength) || requestedLength <= 0) {
      return undefined;
    }

    const length = Math.min(requestedLength, size);
    return { offset: size - length, length };
  }

  const offset = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;

  if (
    !Number.isSafeInteger(offset) ||
    !Number.isSafeInteger(requestedEnd) ||
    offset < 0 ||
    offset >= size ||
    requestedEnd < offset
  ) {
    return undefined;
  }

  const end = Math.min(requestedEnd, size - 1);
  return { offset, length: end - offset + 1 };
}

function etagMatches(request: Request, etag: string) {
  return request.headers
    .get("If-None-Match")
    ?.split(",")
    .some((candidate) => candidate.trim() === etag || candidate.trim() === "*");
}
