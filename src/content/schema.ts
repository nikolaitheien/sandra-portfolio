import { z } from "astro/zod";

export const TrackSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    description: z.string(),
    audioKey: z.string().min(1),
    artworkKey: z.string().min(1),
    order: z.number().int().nonnegative(),
  })
  .strict();

export const ContentLinkSchema = z
  .object({
    label: z.string(),
    url: z.url(),
  })
  .strict();

export const SiteContentSchema = z
  .object({
    hero: z
      .object({
        title: z.string(),
        tagline: z.string(),
      })
      .strict(),
    about: z
      .object({
        body: z.string(),
      })
      .strict(),
    tracks: z.array(TrackSchema),
    contact: z
      .object({
        email: z.email(),
        links: z.array(ContentLinkSchema),
      })
      .strict(),
  })
  .strict();

export type Track = z.infer<typeof TrackSchema>;
export type ContentLink = z.infer<typeof ContentLinkSchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;
