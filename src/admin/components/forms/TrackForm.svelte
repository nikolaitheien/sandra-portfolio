<script lang="ts">
  import type { Track } from "../../../content/schema";

  interface Props {
    track: Track;
    index: number;
    count: number;
    disabled: boolean;
    onChange: (track: Track) => void;
    onCommit: () => void;
    onMove: (direction: -1 | 1) => void;
    onRemove: () => void;
  }

  let {
    track,
    index,
    count,
    disabled,
    onChange,
    onCommit,
    onMove,
    onRemove,
  }: Props = $props();
</script>

<article class="rounded-xl border border-white/10 bg-stone-950/70 p-4">
  <div class="mb-4 flex items-start justify-between gap-3">
    <div class="min-w-0">
      <p class="truncate text-sm font-semibold text-white">
        {track.title || `Track ${index + 1}`}
      </p>
      <p class="mt-1 truncate font-mono text-[0.65rem] text-stone-500">
        {track.id}
      </p>
    </div>

    <div class="flex shrink-0 gap-1">
      <button
        type="button"
        class="rounded-md border border-white/10 px-2 py-1 text-xs text-stone-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
        aria-label={`Move ${track.title || "track"} up`}
        disabled={disabled || index === 0}
        onclick={() => onMove(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        class="rounded-md border border-white/10 px-2 py-1 text-xs text-stone-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
        aria-label={`Move ${track.title || "track"} down`}
        disabled={disabled || index === count - 1}
        onclick={() => onMove(1)}
      >
        ↓
      </button>
      <button
        type="button"
        class="rounded-md border border-red-400/20 px-2 py-1 text-xs text-red-300 transition hover:bg-red-400/10 disabled:cursor-not-allowed disabled:opacity-35"
        {disabled}
        onclick={onRemove}
      >
        Remove
      </button>
    </div>
  </div>

  <div class="space-y-4">
    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300">Title</span>
      <input
        class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        type="text"
        value={track.title}
        {disabled}
        oninput={(event) =>
          onChange({ ...track, title: event.currentTarget.value })}
        onblur={onCommit}
      />
    </label>

    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300"
        >Description</span
      >
      <textarea
        class="min-h-24 w-full resize-y rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        value={track.description}
        {disabled}
        oninput={(event) =>
          onChange({ ...track, description: event.currentTarget.value })}
        onblur={onCommit}></textarea>
    </label>

    <div class="grid gap-4 sm:grid-cols-2">
      <label class="block">
        <span class="mb-1.5 block text-xs font-medium text-stone-300"
          >Audio key</span
        >
        <input
          class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 font-mono text-xs text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
          type="text"
          value={track.audioKey}
          placeholder="audio/track.mp3"
          required
          {disabled}
          oninput={(event) =>
            onChange({ ...track, audioKey: event.currentTarget.value })}
          onblur={onCommit}
        />
      </label>

      <label class="block">
        <span class="mb-1.5 block text-xs font-medium text-stone-300"
          >Artwork key</span
        >
        <input
          class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 font-mono text-xs text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
          type="text"
          value={track.artworkKey}
          placeholder="artwork/track.webp"
          required
          {disabled}
          oninput={(event) =>
            onChange({ ...track, artworkKey: event.currentTarget.value })}
          onblur={onCommit}
        />
      </label>
    </div>

    <p class="text-xs leading-5 text-stone-500">
      Direct media keys are temporary; the upload controls arrive in the next
      build step.
    </p>
  </div>
</article>
