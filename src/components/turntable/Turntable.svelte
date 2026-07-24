<script lang="ts">
  import type { Track } from "../../content/schema";
  import { mediaUrl } from "../../media";
  import Deck from "./Deck.svelte";
  import Record from "./Record.svelte";
  import { selectFeaturedTracks } from "./selectFeatured";

  interface Props {
    tracks: Track[];
  }

  let { tracks }: Props = $props();

  const featuredTracks = selectFeaturedTracks(tracks);

  let loadedTrackId = $state<string | null>(null);
  let isPlaying = $state(false);
  let volume = $state(0.8);
  let prefersReducedMotion = $state(false);
  let platterEl = $state<HTMLElement>();
  let audioEl: HTMLAudioElement | undefined = $state();

  const loadedTrack = $derived(
    featuredTracks.find((track) => track.id === loadedTrackId) ?? null,
  );

  $effect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotion = query.matches;

    const listener = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
    };

    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  });

  $effect(() => {
    if (audioEl) {
      audioEl.volume = volume;
    }
  });

  $effect(() => {
    if (!audioEl || !loadedTrack) return;

    audioEl.load();
    audioEl
      .play()
      .then(() => {
        isPlaying = true;
      })
      .catch(() => {
        isPlaying = false;
      });
  });

  function loadTrack(track: Track) {
    loadedTrackId = track.id;
  }

  function togglePlay() {
    if (!audioEl) return;

    if (isPlaying) {
      audioEl.pause();
    } else {
      audioEl.play().catch(() => {});
    }
  }
</script>

{#if featuredTracks.length > 0}
  <section
    class="border-t border-white/10 pt-12"
    aria-labelledby="featured-tracks-heading"
  >
    <h2
      class="mb-6 font-display text-2xl font-semibold"
      id="featured-tracks-heading"
    >
      Featured Tracks
    </h2>

    <div
      class="flex flex-col items-center gap-10 sm:flex-row sm:items-end sm:justify-center"
    >
      <Deck
        {loadedTrack}
        {isPlaying}
        {volume}
        {prefersReducedMotion}
        bind:platterEl
        onTogglePlay={togglePlay}
        onVolumeChange={(value) => (volume = value)}
      />

      <div class="flex gap-3">
        {#each featuredTracks as track (track.id)}
          <Record
            {track}
            isLoaded={track.id === loadedTrackId}
            getDropZoneRect={() => platterEl?.getBoundingClientRect() ?? null}
            onLoad={loadTrack}
          />
        {/each}
      </div>
    </div>

    {#if loadedTrack}
      <!-- svelte-ignore a11y_media_has_caption -->
      <!-- biome-ignore lint/a11y/useMediaCaption: Published music does not have a separate captions track. -->
      <audio
        bind:this={audioEl}
        src={mediaUrl(loadedTrack.audioKey)}
        onplay={() => (isPlaying = true)}
        onpause={() => (isPlaying = false)}
        onended={() => (isPlaying = false)}
        class="hidden"
      ></audio>
    {/if}
  </section>
{/if}
