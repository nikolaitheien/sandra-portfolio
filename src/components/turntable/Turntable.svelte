<script lang="ts">
  import { type DragDropState, draggable, droppable } from "@thisux/sveltednd";
  import type { Track } from "../../content/schema";
  import Tonearm from "./Tonearm.svelte";
  import VinylDisc from "./VinylDisc.svelte";

  interface Props {
    loadedTrack: Track | null;
    isPlaying: boolean;
    volume: number;
    prefersReducedMotion: boolean;
    onTogglePlay: () => void;
    onVolumeChange: (value: number) => void;
    onDropTrack: (track: Track) => void;
  }

  let {
    loadedTrack,
    isPlaying,
    volume,
    prefersReducedMotion,
    onTogglePlay,
    onVolumeChange,
    onDropTrack,
  }: Props = $props();

  let isDragOver = $state(false);

  function handlePlatterDrop(state: DragDropState<Track>) {
    isDragOver = false;
    if (state.draggedItem) onDropTrack(state.draggedItem);
  }
</script>

<div class="flex flex-col items-center gap-4">
  <div
    class="flex items-stretch gap-3 rounded-3xl bg-chassis p-4 shadow-[0_6px_0_var(--color-chassis-shadow),0_18px_28px_-12px_rgba(0,0,0,0.65)] sm:gap-4 sm:p-5"
  >
    <div class="relative h-48 w-48 shrink-0 sm:h-56 sm:w-56">
      <!--
        Tonearm renders BEFORE the droppable platter div on purpose (with
        z-10 to stay visually on top regardless of DOM order): the sveltednd
        library's drop-indicator feature can force `position: relative` onto
        the droppable node's *next* sibling, which would fight the tonearm's
        `position: absolute` and throw it out of place. Keeping the platter
        div last means it has no next sibling to hijack instead.
      -->
      <Tonearm resting={isPlaying} {prefersReducedMotion} />

      <div
        class={`h-full w-full overflow-hidden rounded-full bg-vinyl ring-4 transition-shadow ${
          isDragOver ? "ring-accent" : "ring-black/30"
        }`}
        use:droppable={{
          container: "platter",
          callbacks: {
            onDrop: handlePlatterDrop,
            onDragEnter: () => (isDragOver = true),
            onDragLeave: () => (isDragOver = false),
          },
        }}
      >
        {#if loadedTrack}
          <div
            class="h-full w-full cursor-grab active:cursor-grabbing"
            use:draggable={{
              container: "platter",
              dragData: loadedTrack,
              attributes: { draggingClass: "opacity-50" },
            }}
          >
            <VinylDisc
              artworkKey={loadedTrack.artworkKey}
              title={loadedTrack.title}
              spinning={isPlaying}
              {prefersReducedMotion}
              class="h-full w-full"
            />
          </div>
        {:else}
          <p
            class="flex h-full w-full items-center justify-center text-center text-xs text-subtle"
          >
            Drag a record here
          </p>
        {/if}
      </div>
    </div>

    <div
      class="flex w-14 shrink-0 flex-col items-center justify-between sm:w-16"
    >
      <button
        type="button"
        class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-chassis-shadow text-foreground shadow-[inset_0_1px_2px_rgba(255,255,255,0.15),inset_0_-2px_3px_rgba(0,0,0,0.4)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        onclick={onTogglePlay}
        disabled={!loadedTrack}
        aria-label={isPlaying ? "Pause" : "Play"}
      >
        {#if isPlaying}
          <span class="flex gap-1" aria-hidden="true">
            <span class="h-3.5 w-1 rounded-xs bg-current"></span>
            <span class="h-3.5 w-1 rounded-xs bg-current"></span>
          </span>
        {:else}
          <span
            class="ml-0.5 h-0 w-0 border-y-6 border-l-9 border-y-transparent border-l-current"
            aria-hidden="true"
          ></span>
        {/if}
      </button>

      <label
        class="flex flex-1 flex-col items-center gap-2 py-3 text-[0.6rem] tracking-widest text-subtle uppercase"
      >
        Vol
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          oninput={(event) =>
            onVolumeChange(Number(event.currentTarget.value))}
          class="turntable-fader accent-accent"
        />
      </label>

      <span
        class={`h-2 w-2 shrink-0 rounded-full transition-shadow ${
          isPlaying ? "bg-accent shadow-[0_0_6px_var(--color-accent)]" : "bg-black/40"
        }`}
        aria-hidden="true"
      ></span>
    </div>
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
  {:else}
    <p class="text-xs text-subtle">Nothing loaded yet</p>
  {/if}
</div>

<style>
  .turntable-fader {
    writing-mode: vertical-lr;
    direction: rtl;
    appearance: none;
    -webkit-appearance: slider-vertical;
    width: 6px;
    height: 6rem;
    border-radius: 999px;
    background: var(--color-chassis-shadow);
    box-shadow:
      inset 0 1px 2px rgba(0, 0, 0, 0.5),
      inset 0 -1px 1px rgba(255, 255, 255, 0.08);
  }

  .turntable-fader::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 10px;
    border-radius: 2px;
    background: var(--color-accent);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  }

  .turntable-fader::-moz-range-thumb {
    width: 16px;
    height: 10px;
    border: none;
    border-radius: 2px;
    background: var(--color-accent);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  }
</style>
