<script lang="ts">
  import { draggable } from "@thisux/sveltednd";
  import type { Track } from "../../content/schema";
  import VinylDisc from "./VinylDisc.svelte";

  interface Props {
    track: Track;
    prefersReducedMotion: boolean;
    onLoad: (track: Track) => void;
  }

  let { track, prefersReducedMotion, onLoad }: Props = $props();

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onLoad(track);
    }
  }
</script>

<!-- biome-ignore lint/a11y/useSemanticElements: a <button> is treated as an interactive element by sveltednd and blocks drag-start -->
<div
  role="button"
  tabindex="0"
  class="w-24 shrink-0 cursor-grab rounded-md border border-white/10 bg-surface p-2 text-left outline-none transition [-webkit-tap-highlight-color:transparent] hover:border-white/20 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing"
  use:draggable={{
    container: "tray",
    dragData: track,
    attributes: { draggingClass: "opacity-50" },
  }}
  onclick={() => onLoad(track)}
  onkeydown={handleKeydown}
>
  <VinylDisc
    artworkKey={track.artworkKey}
    title={track.title}
    spinning={false}
    {prefersReducedMotion}
    class="aspect-square w-full select-none"
  />
  <span class="mt-1 block truncate text-xs text-muted">{track.title}</span>
</div>
