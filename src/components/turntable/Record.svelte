<script lang="ts">
  import type { Track } from "../../content/schema";
  import { mediaUrl } from "../../media";

  interface Props {
    track: Track;
    isLoaded: boolean;
    getDropZoneRect: () => DOMRect | null;
    onLoad: (track: Track) => void;
  }

  let { track, isLoaded, getDropZoneRect, onLoad }: Props = $props();

  const LONG_PRESS_MS = 400;
  const DRAG_THRESHOLD_PX = 8;

  let rootEl: HTMLButtonElement | undefined = $state();
  let offset = $state({ x: 0, y: 0 });
  let dragging = $state(false);
  let overDropZone = $state(false);

  let longPressTimer: ReturnType<typeof setTimeout> | undefined;
  let startX = 0;
  let startY = 0;
  let startedAsMouse = false;
  let moved = false;

  function cancelLongPress() {
    if (longPressTimer !== undefined) {
      clearTimeout(longPressTimer);
      longPressTimer = undefined;
    }
  }

  function beginDrag() {
    dragging = true;
  }

  function handlePointerDown(event: PointerEvent) {
    startX = event.clientX;
    startY = event.clientY;
    moved = false;
    startedAsMouse = event.pointerType === "mouse";
    offset = { x: 0, y: 0 };
    rootEl?.setPointerCapture(event.pointerId);

    if (startedAsMouse) {
      beginDrag();
    } else {
      longPressTimer = setTimeout(beginDrag, LONG_PRESS_MS);
    }
  }

  function handlePointerMove(event: PointerEvent) {
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      moved = true;

      if (!startedAsMouse && !dragging) {
        cancelLongPress();
      }
    }

    if (!dragging) return;

    offset = { x: dx, y: dy };

    const zone = getDropZoneRect();
    overDropZone = zone
      ? event.clientX >= zone.left &&
        event.clientX <= zone.right &&
        event.clientY >= zone.top &&
        event.clientY <= zone.bottom
      : false;
  }

  function handlePointerUp(event: PointerEvent) {
    cancelLongPress();
    rootEl?.releasePointerCapture(event.pointerId);

    if (dragging && overDropZone) {
      onLoad(track);
    } else if (!dragging && !moved) {
      onLoad(track);
    }

    dragging = false;
    overDropZone = false;
    offset = { x: 0, y: 0 };
  }

  function handlePointerCancel() {
    cancelLongPress();
    dragging = false;
    overDropZone = false;
    offset = { x: 0, y: 0 };
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onLoad(track);
    }
  }
</script>

<button
  bind:this={rootEl}
  type="button"
  class={`w-24 shrink-0 touch-none rounded-md border border-white/10 bg-surface p-2 text-left transition ${
    dragging ? "z-10 scale-110 shadow-xl" : ""
  } ${isLoaded ? "border-accent" : ""}`}
  style={dragging
    ? `transform: translate(${offset.x}px, ${offset.y}px) scale(1.1);`
    : ""}
  onpointerdown={handlePointerDown}
  onpointermove={handlePointerMove}
  onpointerup={handlePointerUp}
  onpointercancel={handlePointerCancel}
  onkeydown={handleKeydown}
  aria-pressed={isLoaded}
>
  <img
    src={mediaUrl(track.artworkKey)}
    alt={`${track.title} artwork`}
    class="aspect-square w-full rounded object-cover"
  />
  <span class="mt-1 block truncate text-xs text-muted">{track.title}</span>
</button>
