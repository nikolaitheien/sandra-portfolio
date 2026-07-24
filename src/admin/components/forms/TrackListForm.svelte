<script lang="ts">
  import { CONTENT_LIMITS, type Track } from "../../../content/schema";
  import TrackForm from "./TrackForm.svelte";

  interface Props {
    tracks: Track[];
    disabled: boolean;
    onChange: (tracks: Track[]) => void;
    onCommit: () => void;
  }

  let { tracks, disabled, onChange, onCommit }: Props = $props();
  let orderedTracks = $derived([...tracks].sort((a, b) => a.order - b.order));

  function normalize(nextTracks: Track[]) {
    return nextTracks.map((track, order) => ({ ...track, order }));
  }

  function addTrack() {
    onChange(
      normalize([
        ...orderedTracks,
        {
          id: crypto.randomUUID(),
          title: "Untitled track",
          description: "",
          audioKey: "",
          artworkKey: "",
          order: orderedTracks.length,
          featured: false,
        },
      ]),
    );
  }

  function updateTrack(index: number, track: Track) {
    const nextTracks = [...orderedTracks];
    nextTracks[index] = track;
    onChange(normalize(nextTracks));
  }

  function moveTrack(index: number, direction: -1 | 1) {
    const target = index + direction;

    if (target < 0 || target >= orderedTracks.length) return;

    const nextTracks = [...orderedTracks];
    const currentTrack = nextTracks[index];
    const targetTrack = nextTracks[target];

    if (!currentTrack || !targetTrack) return;

    nextTracks[index] = targetTrack;
    nextTracks[target] = currentTrack;
    onChange(normalize(nextTracks));
    onCommit();
  }

  function removeTrack(index: number) {
    const track = orderedTracks[index];

    if (
      !track ||
      !window.confirm(
        `Remove “${track.title || "Untitled track"}” from the draft?`,
      )
    ) {
      return;
    }

    onChange(
      normalize(orderedTracks.filter((_, itemIndex) => itemIndex !== index)),
    );
    onCommit();
  }
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">Tracks</legend>

  <div class="mt-2 space-y-3">
    {#if orderedTracks.length === 0}
      <div
        class="rounded-lg border border-dashed border-white/10 px-4 py-8 text-center"
      >
        <p class="text-sm text-stone-300">No tracks in the draft yet.</p>
        <p class="mt-1 text-xs text-stone-500">
          Add one, then upload its song and artwork.
        </p>
      </div>
    {:else}
      {#each orderedTracks as track, index (track.id)}
        <TrackForm
          {track}
          {index}
          count={orderedTracks.length}
          {disabled}
          onChange={(value) => updateTrack(index, value)}
          {onCommit}
          onMove={(direction) => moveTrack(index, direction)}
          onRemove={() => removeTrack(index)}
        />
      {/each}
    {/if}

    <button
      type="button"
      class="w-full rounded-lg border border-dashed border-amber-300/30 px-4 py-3 text-sm font-medium text-amber-200 transition hover:border-amber-300/60 hover:bg-amber-300/5 disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled || tracks.length >= CONTENT_LIMITS.tracks}
      onclick={addTrack}
    >
      {tracks.length >= CONTENT_LIMITS.tracks
        ? `Maximum of ${CONTENT_LIMITS.tracks} tracks reached`
        : "Add track"}
    </button>
  </div>
</fieldset>
