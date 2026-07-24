import type { Track } from "../../content/schema";

export function selectFeaturedTracks(tracks: Track[], max = 3): Track[] {
  return [...tracks]
    .filter((track) => track.featured)
    .sort((a, b) => a.order - b.order)
    .slice(0, max);
}
