import type { Track } from "../../content/schema";

export const MAX_FEATURED_TRACKS = 3;

export function selectFeaturedTracks(
  tracks: Track[],
  max = MAX_FEATURED_TRACKS,
): Track[] {
  return [...tracks]
    .filter((track) => track.featured)
    .sort((a, b) => a.order - b.order)
    .slice(0, max);
}
