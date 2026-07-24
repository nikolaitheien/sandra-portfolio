<script lang="ts">
  import { MAX_FEATURED_TRACKS } from "../../../components/turntable/selectFeatured";
  import type { Track } from "../../../content/schema";
  import { mediaUrl } from "../../../media";

  interface Props {
    tracks: Track[];
    disabled: boolean;
    onChange: (tracks: Track[]) => void;
    onCommit: () => void;
  }

  let { tracks, disabled, onChange, onCommit }: Props = $props();

  let orderedTracks = $derived([...tracks].sort((a, b) => a.order - b.order));
  let featuredCount = $derived(tracks.filter((track) => track.featured).length);

  function toggleFeatured(track: Track, featured: boolean) {
    onChange(
      tracks.map((item) =>
        item.id === track.id ? { ...item, featured } : item,
      ),
    );
    onCommit();
  }
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">
    Featured tracks
  </legend>

  <p class="mt-2 text-xs text-stone-400">
    Choose up to {MAX_FEATURED_TRACKS} tracks to load onto the homepage turntable
    ({featuredCount}/{MAX_FEATURED_TRACKS} selected). Their order follows the
    track order set on the Tracks page.
  </p>

  <div class="mt-3 space-y-2">
    {#if orderedTracks.length === 0}
      <p class="text-xs text-stone-500">
        Add a track on the Tracks page before featuring it here.
      </p>
    {:else}
      {#each orderedTracks as track (track.id)}
        {@const atLimit = featuredCount >= MAX_FEATURED_TRACKS && !track.featured}
        <label
          class={`flex items-center gap-3 rounded-lg border border-white/10 bg-stone-950/70 p-2.5 transition ${
            atLimit ? "opacity-50" : ""
          }`}
        >
          <input
            class="h-4 w-4 shrink-0 rounded border-white/10 bg-stone-950 text-amber-300 focus:ring-2 focus:ring-amber-300/40"
            type="checkbox"
            checked={track.featured}
            disabled={disabled || atLimit}
            onchange={(event) =>
              toggleFeatured(track, event.currentTarget.checked)}
          />

          {#if track.artworkKey}
            <img
              src={mediaUrl(track.artworkKey)}
              alt=""
              class="h-9 w-9 shrink-0 rounded object-cover"
            />
          {:else}
            <span
              class="h-9 w-9 shrink-0 rounded bg-stone-800"
              aria-hidden="true"
            ></span>
          {/if}

          <span class="min-w-0 truncate text-sm text-stone-200">
            {track.title || "Untitled track"}
          </span>
        </label>
      {/each}
    {/if}
  </div>
</fieldset>
