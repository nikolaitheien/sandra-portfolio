<script lang="ts">
  import { onMount } from "svelte";
  import type { SiteContent } from "../../content/schema";
  import { AdminApiError, loadDraft, saveDraft } from "../api";
  import type { SaveStatus } from "../types";
  import { validateDraft } from "../validation";
  import AboutForm from "./forms/AboutForm.svelte";
  import ContactForm from "./forms/ContactForm.svelte";
  import HeroForm from "./forms/HeroForm.svelte";
  import TrackListForm from "./forms/TrackListForm.svelte";

  interface Props {
    open: boolean;
    onClose: () => void;
    onStatusChange: (status: SaveStatus) => void;
  }

  let { open, onClose, onStatusChange }: Props = $props();
  let draft = $state<SiteContent | undefined>();
  let savedSignature = $state("");
  let operation = $state<"loading" | "ready" | "saving" | "error">("loading");
  let errorMessage = $state("");
  let hasUnpreviewedChanges = $state(false);
  let saveQueued = false;
  let saveLoop: Promise<void> | undefined;

  let draftSignature = $derived(draft ? JSON.stringify(draft) : "");
  let isDirty = $derived(Boolean(draft && draftSignature !== savedSignature));
  let status = $derived.by<SaveStatus>(() => {
    if (operation === "loading") {
      return { kind: "loading", message: "Loading draft…", canRefresh: false };
    }

    if (operation === "saving") {
      return { kind: "saving", message: "Saving draft…", canRefresh: false };
    }

    if (operation === "error") {
      return { kind: "error", message: errorMessage, canRefresh: false };
    }

    if (isDirty) {
      return { kind: "dirty", message: "Unsaved changes", canRefresh: false };
    }

    if (hasUnpreviewedChanges) {
      return {
        kind: "saved",
        message: "Draft saved — refresh to preview",
        canRefresh: true,
      };
    }

    return { kind: "saved", message: "Draft is saved", canRefresh: false };
  });

  $effect(() => {
    onStatusChange(status);
  });

  $effect(() => {
    if (!isDirty) return;

    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  });

  onMount(() => {
    void fetchDraft();
  });

  async function fetchDraft() {
    operation = "loading";
    errorMessage = "";

    try {
      const content = await loadDraft();
      draft = content;
      savedSignature = JSON.stringify(content);
      hasUnpreviewedChanges = false;
      operation = "ready";
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        window.location.reload();
        return;
      }

      errorMessage =
        error instanceof Error ? error.message : "Could not load the draft.";
      operation = "error";
    }
  }

  function changed() {
    if (operation === "error") {
      operation = "ready";
      errorMessage = "";
    }
  }

  async function queueSave() {
    if (!draft || !isDirty) return;

    saveQueued = true;

    if (saveLoop) {
      await saveLoop;
      return;
    }

    saveLoop = runSaveLoop();

    try {
      await saveLoop;
    } finally {
      saveLoop = undefined;
    }
  }

  async function runSaveLoop() {
    while (saveQueued && draft) {
      saveQueued = false;
      const snapshot = $state.snapshot(draft);
      const validation = validateDraft(snapshot);

      if (!validation.success) {
        errorMessage = validation.message;
        operation = "error";
        return;
      }

      operation = "saving";
      errorMessage = "";

      try {
        const savedContent = await saveDraft(validation.content);
        savedSignature = JSON.stringify(savedContent);
        hasUnpreviewedChanges = true;
        operation = "ready";
      } catch (error) {
        if (error instanceof AdminApiError && error.status === 401) {
          window.location.reload();
          return;
        }

        errorMessage =
          error instanceof Error ? error.message : "Could not save the draft.";
        operation = "error";
        return;
      }
    }
  }
</script>

<aside
  id="admin-sidebar"
  class:translate-x-0={open}
  class:translate-x-full={!open}
  class="fixed top-12 right-0 bottom-0 z-90 flex w-full max-w-lg flex-col border-l border-white/10 bg-stone-900 text-stone-100 shadow-2xl shadow-black/40 transition-transform duration-200 motion-reduce:transition-none"
  aria-label="Content editor"
  aria-hidden={!open}
  inert={!open}
>
  <header
    class="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-5 py-4"
  >
    <div>
      <p
        class="text-xs font-semibold tracking-[0.16em] text-amber-300 uppercase"
      >
        Draft content
      </p>
      <h2 class="mt-1 text-lg font-semibold text-white">Edit the website</h2>
    </div>

    <button
      type="button"
      class="rounded-md px-2 py-1 text-xl leading-none text-stone-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
      aria-label="Close editor"
      onclick={onClose}
    >
      ×
    </button>
  </header>

  {#if operation === "loading"}
    <div class="grid flex-1 place-items-center px-6 text-sm text-stone-400">
      Loading draft…
    </div>
  {:else if !draft}
    <div class="grid flex-1 place-items-center px-6 text-center">
      <div>
        <p class="text-sm text-red-300" role="alert">{errorMessage}</p>
        <button
          type="button"
          class="mt-4 rounded-lg border border-white/15 px-4 py-2 text-sm text-white transition hover:bg-white/10"
          onclick={fetchDraft}
        >
          Try again
        </button>
      </div>
    </div>
  {:else}
    <div class="flex-1 overflow-y-auto px-5 py-5">
      <div class="space-y-5">
        <HeroForm
          hero={draft.hero}
          disabled={operation === "saving"}
          onChange={(hero) => {
            if (draft) draft.hero = hero;
            changed();
          }}
          onCommit={() => void queueSave()}
        />

        <AboutForm
          about={draft.about}
          disabled={operation === "saving"}
          onChange={(about) => {
            if (draft) draft.about = about;
            changed();
          }}
          onCommit={() => void queueSave()}
        />

        <TrackListForm
          tracks={draft.tracks}
          disabled={operation === "saving"}
          onChange={(tracks) => {
            if (draft) draft.tracks = tracks;
            changed();
          }}
          onCommit={() => void queueSave()}
        />

        <ContactForm
          contact={draft.contact}
          disabled={operation === "saving"}
          onChange={(contact) => {
            if (draft) draft.contact = contact;
            changed();
          }}
          onCommit={() => void queueSave()}
        />
      </div>
    </div>

    <footer class="shrink-0 border-t border-white/10 bg-stone-900 px-5 py-4">
      {#if operation === "error"}
        <p class="mb-3 text-xs leading-5 text-red-300" role="alert">
          {errorMessage}
        </p>
      {/if}

      <div class="flex items-center justify-between gap-4">
        <p class="text-xs text-stone-500">
          Changes save when you leave a field.
        </p>
        <button
          type="button"
          class="shrink-0 rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-stone-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
          disabled={!isDirty || operation === "saving"}
          onclick={() => void queueSave()}
        >
          {operation === "saving" ? "Saving…" : "Save draft"}
        </button>
      </div>
    </footer>
  {/if}
</aside>
