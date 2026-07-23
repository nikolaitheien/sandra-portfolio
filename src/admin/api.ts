import type { SiteContent } from "../content/schema";
import type { MediaKind } from "../media";

interface ContentResponse {
  content: SiteContent;
}

interface ErrorResponse {
  error?: string;
}

export interface UploadedMedia {
  key: string;
  kind: MediaKind;
  contentType: string;
  size: number;
}

interface MediaResponse {
  media: UploadedMedia;
}

interface PublishStatusResponse {
  hasUnpublishedChanges: boolean;
}

export class AdminApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

async function requestContent(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...init,
  });
  const payload = (await response.json().catch(() => undefined)) as
    | ContentResponse
    | ErrorResponse
    | undefined;

  if (!response.ok) {
    const message =
      payload && "error" in payload && payload.error
        ? payload.error
        : "The CMS request failed.";

    throw new AdminApiError(message, response.status);
  }

  if (!payload || !("content" in payload)) {
    throw new AdminApiError("The CMS returned an invalid response.", 500);
  }

  return payload.content;
}

async function requestAdmin(url: string, init: RequestInit) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...init,
  });
  const payload = (await response.json().catch(() => undefined)) as
    | ErrorResponse
    | undefined;

  if (!response.ok) {
    throw new AdminApiError(
      payload?.error ?? "The admin request failed.",
      response.status,
    );
  }
}

async function requestPublishStatus(init?: RequestInit) {
  const response = await fetch("/api/publish", {
    credentials: "same-origin",
    ...init,
  });
  const payload = (await response.json().catch(() => undefined)) as
    | PublishStatusResponse
    | ErrorResponse
    | undefined;

  if (!response.ok) {
    throw new AdminApiError(
      payload && "error" in payload && payload.error
        ? payload.error
        : "The publishing request failed.",
      response.status,
    );
  }

  if (!payload || !("hasUnpublishedChanges" in payload)) {
    throw new AdminApiError(
      "The publishing request returned an invalid response.",
      500,
    );
  }

  return payload.hasUnpublishedChanges;
}

export function loadDraft() {
  return requestContent("/api/content");
}

export function saveDraft(content: SiteContent) {
  return requestContent("/api/content", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });
}

export function loadPublishStatus() {
  return requestPublishStatus();
}

export function publishDraft() {
  return requestPublishStatus({ method: "POST" });
}

export async function uploadMedia(file: File, kind: MediaKind) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("kind", kind);

  const response = await fetch("/api/media", {
    method: "POST",
    credentials: "same-origin",
    body: formData,
  });
  const payload = (await response.json().catch(() => undefined)) as
    | MediaResponse
    | ErrorResponse
    | undefined;

  if (!response.ok) {
    throw new AdminApiError(
      payload && "error" in payload && payload.error
        ? payload.error
        : "The media upload failed.",
      response.status,
    );
  }

  if (!payload || !("media" in payload)) {
    throw new AdminApiError(
      "The media upload returned an invalid response.",
      500,
    );
  }

  return payload.media;
}

export function login(password: string) {
  return requestAdmin("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

export function logout() {
  return requestAdmin("/api/auth/logout", { method: "POST" });
}
