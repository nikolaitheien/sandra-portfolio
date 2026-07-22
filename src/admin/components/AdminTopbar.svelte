<script lang="ts">
  import type { SaveStatus } from "../types";

  interface Props {
    status: SaveStatus;
    sidebarOpen: boolean;
    isLoggingOut: boolean;
    logoutError: string;
    publishError: string;
    hasUnpublishedChanges: boolean;
    isCheckingPublishStatus: boolean;
    isPublishing: boolean;
    canPublish: boolean;
    publishDisabledReason: string;
    onToggleSidebar: () => void;
    onUpdatePreview: () => void;
    onPublish: () => void;
    onLogout: () => void;
  }

  let {
    status,
    sidebarOpen,
    isLoggingOut,
    logoutError,
    publishError,
    hasUnpublishedChanges,
    isCheckingPublishStatus,
    isPublishing,
    canPublish,
    publishDisabledReason,
    onToggleSidebar,
    onUpdatePreview,
    onPublish,
    onLogout,
  }: Props = $props();
</script>

<div
  class="fixed inset-x-0 top-0 z-100 flex h-12 items-center border-b border-amber-300/20 bg-stone-900/95 px-4 text-sm shadow-lg shadow-black/20 backdrop-blur"
>
  <div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
    <div class="flex min-w-0 items-center gap-3">
      <span
        class="inline-flex shrink-0 items-center gap-2 font-semibold text-amber-200"
      >
        <span class="size-2 rounded-full bg-amber-300" aria-hidden="true"
        ></span>
        Admin mode
      </span>

      <span class="hidden text-stone-600 sm:inline" aria-hidden="true">/</span>
      <span
        class:text-red-300={Boolean(logoutError || publishError) ||
          status.kind === "error"}
        class:text-amber-200={status.kind === "dirty"}
        class="hidden truncate text-stone-400 sm:inline"
        role={logoutError || publishError || status.kind === "error"
          ? "alert"
          : undefined}
      >
        {logoutError || publishError || status.message}
      </span>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      {#if status.canUpdatePreview}
        <button
          type="button"
          class="hidden rounded-md border border-amber-300/25 px-3 py-1.5 font-medium text-amber-200 transition-colors hover:border-amber-300/50 hover:bg-amber-300/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:block"
          onclick={onUpdatePreview}
        >
          Update preview
        </button>
      {/if}

      <button
        type="button"
        class="rounded-md border border-amber-300 bg-amber-300 px-3 py-1.5 font-semibold text-stone-950 transition-colors hover:border-amber-200 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/10 disabled:text-stone-500"
        disabled={!canPublish}
        title={publishDisabledReason}
        onclick={onPublish}
      >
        {isCheckingPublishStatus
          ? "Checking…"
          : isPublishing
            ? "Publishing…"
            : hasUnpublishedChanges || status.kind !== "saved"
              ? "Publish"
              : "Published"}
      </button>

      <button
        type="button"
        class="rounded-md border border-white/15 px-3 py-1.5 font-medium text-stone-200 transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        aria-expanded={sidebarOpen}
        aria-controls="admin-sidebar"
        onclick={onToggleSidebar}
      >
        {sidebarOpen ? "Close editor" : "Edit content"}
      </button>

      <button
        type="button"
        class="rounded-md border border-white/15 px-3 py-1.5 font-medium text-stone-200 transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-wait disabled:opacity-60"
        disabled={isLoggingOut}
        onclick={onLogout}
      >
        {isLoggingOut ? "Logging out…" : "Log out"}
      </button>
    </div>
  </div>
</div>
