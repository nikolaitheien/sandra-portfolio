<script lang="ts">
  import {
    ARTWORK_MIME_TYPES,
    AUDIO_MIME_EXTENSIONS,
    MAX_ARTWORK_BYTES,
    MAX_AUDIO_BYTES,
    type MediaKind,
    mediaUrl,
  } from "../../../media";
  import { AdminApiError, uploadMedia } from "../../api";

  interface Props {
    kind: MediaKind;
    label: string;
    currentKey: string;
    disabled: boolean;
    onUploaded: (key: string) => void;
  }

  let { kind, label, currentKey, disabled, onUploaded }: Props = $props();
  let input = $state<HTMLInputElement>();
  let operation = $state<"ready" | "uploading" | "error">("ready");
  let message = $state("");

  let accept = $derived(
    kind === "artwork"
      ? ARTWORK_MIME_TYPES.join(",")
      : Object.keys(AUDIO_MIME_EXTENSIONS).join(","),
  );
  let maxBytes = $derived(
    kind === "artwork" ? MAX_ARTWORK_BYTES : MAX_AUDIO_BYTES,
  );
  let help = $derived(
    kind === "artwork"
      ? "JPEG, PNG, or WebP up to 20 MB. Optimized to WebP at a maximum of 1600 × 1600."
      : "MP3, M4A, WAV, Ogg, FLAC, or WebM up to 50 MB.",
  );

  async function selectFile(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    const file = target.files?.[0];

    if (!file) return;

    message = "";

    if (file.size > maxBytes) {
      operation = "error";
      message = `${label} must be ${maxBytes / 1024 / 1024} MB or smaller.`;
      target.value = "";
      return;
    }

    operation = "uploading";

    try {
      const media = await uploadMedia(file, kind);
      onUploaded(media.key);
      operation = "ready";
      message = `${file.name} uploaded.`;
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        window.location.reload();
        return;
      }

      operation = "error";
      message =
        error instanceof Error
          ? error.message
          : `${label} could not be uploaded.`;
    } finally {
      target.value = "";
    }
  }
</script>

<section class="rounded-lg border border-white/10 bg-stone-950/60 p-3">
  <div class="flex items-center justify-between gap-3">
    <p class="text-xs font-medium text-stone-300">{label}</p>
    {#if currentKey}
      <span
        class="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[0.65rem] font-medium text-emerald-300"
      >
        Uploaded
      </span>
    {/if}
  </div>

  {#if currentKey}
    {#if kind === "artwork"}
      <img
        class="mt-3 aspect-square w-full rounded-lg bg-stone-900 object-cover"
        src={mediaUrl(currentKey)}
        alt="Current track artwork"
      />
    {:else}
      <!-- biome-ignore lint/a11y/useMediaCaption: Uploaded music does not have a separate captions track. -->
      <audio
        class="mt-3 w-full"
        controls
        preload="metadata"
        src={mediaUrl(currentKey)}
      >
        <a href={mediaUrl(currentKey)}>Listen to the current audio file</a>
      </audio>
    {/if}

    <p
      class="mt-2 truncate font-mono text-[0.65rem] text-stone-500"
      title={currentKey}
    >
      {currentKey.split("/").at(-1)}
    </p>
  {/if}

  <input
    bind:this={input}
    class="sr-only"
    type="file"
    {accept}
    disabled={disabled || operation === "uploading"}
    onchange={selectFile}
  />

  <button
    type="button"
    class="mt-3 w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:border-amber-300/50 hover:bg-amber-300/5 disabled:cursor-not-allowed disabled:opacity-45"
    disabled={disabled || operation === "uploading"}
    onclick={() => input?.click()}
  >
    {operation === "uploading"
      ? kind === "artwork"
        ? "Optimizing and uploading…"
        : "Uploading…"
      : currentKey
        ? `Replace ${label.toLowerCase()}`
        : `Upload ${label.toLowerCase()}`}
  </button>

  <p class="mt-2 text-[0.7rem] leading-4 text-stone-500">{help}</p>

  {#if message}
    <p
      class:text-red-300={operation === "error"}
      class:text-emerald-300={operation !== "error"}
      class="mt-2 text-xs leading-4"
      role={operation === "error" ? "alert" : "status"}
    >
      {message}
    </p>
  {/if}
</section>
