<script lang="ts">
  import type { Track } from "../../content/schema";
  import { mediaUrl } from "../../media";

  interface Props {
    loadedTrack: Track | null;
    isPlaying: boolean;
    volume: number;
    prefersReducedMotion: boolean;
    platterEl?: HTMLElement;
    onTogglePlay: () => void;
    onVolumeChange: (value: number) => void;
  }

  let {
    loadedTrack,
    isPlaying,
    volume,
    prefersReducedMotion,
    platterEl = $bindable(),
    onTogglePlay,
    onVolumeChange,
  }: Props = $props();
</script>

<div class="flex flex-col items-center gap-4">
  <div class="relative h-56 w-56 sm:h-64 sm:w-64">
    <div
      bind:this={platterEl}
      class="absolute inset-0 rounded-full border-4 border-white/10 bg-surface"
    >
      {#if loadedTrack}
        <img
          src={mediaUrl(loadedTrack.artworkKey)}
          alt={`${loadedTrack.title} artwork`}
          class={`h-full w-full rounded-full object-cover ${
            isPlaying && !prefersReducedMotion ? "animate-spin-slow" : ""
          }`}
        />
      {:else}
        <p
          class="flex h-full w-full items-center justify-center text-center text-xs text-subtle"
        >
          Drag a record here
        </p>
      {/if}
    </div>

    <div
      class={`absolute -top-2 right-2 h-24 w-3 origin-top-right rounded-full bg-foreground/80 transition-transform duration-500 ${
        loadedTrack ? "rotate-25" : "rotate-0"
      }`}
      aria-hidden="true"
    ></div>
  </div>

  <div class="flex items-center gap-3">
    {#if loadedTrack}
      <button
        type="button"
        class="rounded-full border border-white/10 bg-surface px-4 py-2 text-sm font-medium text-foreground transition hover:border-accent"
        onclick={onTogglePlay}
      >
        {isPlaying ? "Pause" : "Play"}
      </button>

      <label class="flex items-center gap-2 text-xs text-muted">
        Volume
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          oninput={(event) =>
            onVolumeChange(Number(event.currentTarget.value))}
        />
      </label>
    {:else}
      <p class="text-xs text-subtle">Nothing loaded yet</p>
    {/if}
  </div>

  <div aria-live="polite" class="sr-only">
    {#if loadedTrack}
      {isPlaying ? `Now playing: ${loadedTrack.title}` : `Loaded: ${loadedTrack.title}`}
    {/if}
  </div>

  {#if loadedTrack}
    <div class="text-center">
      <p class="font-display text-lg font-semibold text-foreground">
        {loadedTrack.title}
      </p>
      {#if loadedTrack.description}
        <p class="mt-1 text-sm text-muted">{loadedTrack.description}</p>
      {/if}
    </div>
  {/if}
</div>
