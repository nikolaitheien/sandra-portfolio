import { describe, expect, it } from "vitest";
import { TrackSchema } from "./schema";

const baseTrack = {
  id: "9c858901-8a57-4791-81fe-4c455b099bc9",
  title: "Test Track",
  description: "",
  audioKey: "audio/test.mp3",
  artworkKey: "artwork/test.jpg",
  order: 0,
};

describe("TrackSchema", () => {
  it("defaults featured to false when omitted", () => {
    const track = TrackSchema.parse(baseTrack);
    expect(track.featured).toBe(false);
  });

  it("accepts an explicit featured value", () => {
    const track = TrackSchema.parse({ ...baseTrack, featured: true });
    expect(track.featured).toBe(true);
  });

  it("rejects unknown fields", () => {
    expect(() => TrackSchema.parse({ ...baseTrack, bogus: true })).toThrow();
  });
});
