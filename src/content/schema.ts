import { z } from "astro/zod";
import { isSafeMediaKey, MAX_MEDIA_KEY_LENGTH } from "../media";

export const CONTENT_LIMITS = {
  title: 120,
  tagline: 300,
  description: 2_000,
  aboutBody: 5_000,
  linkLabel: 100,
  linkUrl: 2_048,
  email: 254,
  tracks: 100,
  links: 20,
} as const;

export const MAX_CONTENT_DOCUMENT_BYTES = 256 * 1024;

const httpUrl = z
  .url()
  .max(CONTENT_LIMITS.linkUrl)
  .refine((value) => {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  }, "Use an HTTP or HTTPS URL.");

function mediaKey(kind: "audio" | "artwork") {
  return z
    .string()
    .min(1)
    .max(MAX_MEDIA_KEY_LENGTH)
    .refine((value) => isSafeMediaKey(value, kind), {
      message: `Choose a valid ${kind} upload.`,
    });
}

export const TrackSchema = z
  .object({
    id: z.uuid(),
    title: z.string().max(CONTENT_LIMITS.title),
    description: z.string().max(CONTENT_LIMITS.description),
    audioKey: mediaKey("audio"),
    artworkKey: mediaKey("artwork"),
    order: z.number().int().nonnegative(),
    featured: z.boolean().default(false),
  })
  .strict();

export const ContentLinkSchema = z
  .object({
    label: z.string().max(CONTENT_LIMITS.linkLabel),
    url: httpUrl,
  })
  .strict();

export const PageIntroSchema = z
  .object({
    title: z.string().max(CONTENT_LIMITS.title),
    description: z.string().max(CONTENT_LIMITS.description),
  })
  .strict();

export const SiteContentSchema = z
  .object({
    hero: z
      .object({
        title: z.string().max(CONTENT_LIMITS.title),
        tagline: z.string().max(CONTENT_LIMITS.tagline),
      })
      .strict(),
    about: z
      .object({
        title: z.string().max(CONTENT_LIMITS.title).default("About"),
        body: z.string().max(CONTENT_LIMITS.aboutBody),
      })
      .strict(),
    pages: z
      .object({
        tracks: PageIntroSchema,
        contact: PageIntroSchema,
      })
      .strict()
      .default({
        tracks: { title: "Tracks", description: "" },
        contact: { title: "Contact", description: "" },
      }),
    tracks: z.array(TrackSchema).max(CONTENT_LIMITS.tracks),
    contact: z
      .object({
        email: z.email().max(CONTENT_LIMITS.email),
        links: z.array(ContentLinkSchema).max(CONTENT_LIMITS.links),
      })
      .strict(),
  })
  .strict()
  .refine(
    (content) =>
      new TextEncoder().encode(JSON.stringify(content)).byteLength <=
      MAX_CONTENT_DOCUMENT_BYTES,
    "The complete content document is too large.",
  );

export type Track = z.infer<typeof TrackSchema>;
export type ContentLink = z.infer<typeof ContentLinkSchema>;
export type PageIntro = z.infer<typeof PageIntroSchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;
