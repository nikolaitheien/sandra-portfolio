import { describe, expect, it } from "vitest";
import type { Track } from "../../content/schema";
import { selectFeaturedTracks } from "./selectFeatured";

function track(overrides: Partial<Track> & { id: string }): Track {
  return {
    title: "Track",
    description: "",
    audioKey: "audio/a.mp3",
    artworkKey: "artwork/a.jpg",
    order: 0,
    featured: false,
    ...overrides,
  };
}

describe("selectFeaturedTracks", () => {
  it("returns an empty array when nothing is featured", () => {
    expect(selectFeaturedTracks([track({ id: "a", featured: false })])).toEqual(
      [],
    );
  });

  it("returns only featured tracks, sorted by order", () => {
    const a = track({ id: "a", order: 2, featured: true, title: "A" });
    const b = track({ id: "b", order: 0, featured: true, title: "B" });
    const c = track({ id: "c", order: 1, featured: false, title: "C" });

    expect(selectFeaturedTracks([a, b, c]).map((t) => t.title)).toEqual([
      "B",
      "A",
    ]);
  });

  it("caps the result at 3 even if more are featured", () => {
    const tracks = [0, 1, 2, 3, 4].map((order) =>
      track({ id: String(order), order, featured: true }),
    );

    expect(selectFeaturedTracks(tracks)).toHaveLength(3);
  });

  it("honors a custom max", () => {
    const tracks = [0, 1].map((order) =>
      track({ id: String(order), order, featured: true }),
    );

    expect(selectFeaturedTracks(tracks, 1)).toHaveLength(1);
  });
});
