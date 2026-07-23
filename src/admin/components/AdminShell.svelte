<script lang="ts">
  import { onMount, untrack } from "svelte";
  import {
    AdminApiError,
    loadPublishStatus,
    logout,
    publishDraft,
  } from "../api";
  import type { AdminPage, SaveStatus } from "../types";
  import AdminSidebar from "./AdminSidebar.svelte";
  import AdminTopbar from "./AdminTopbar.svelte";

  interface Props {
    initiallyAuthenticated: boolean;
    currentPage: AdminPage;
  }

  let { initiallyAuthenticated, currentPage }: Props = $props();
  const isAuthenticated = untrack(() => initiallyAuthenticated);
  const SIDEBAR_STORAGE_KEY = "admin-sidebar-open";

  function readStoredSidebarOpen() {
    try {
      return sessionStorage.getItem(SIDEBAR_STORAGE_KEY) !== "closed";
    } catch {
      return true;
    }
  }

  let isSidebarOpen = $state(readStoredSidebarOpen());
  let isLoggingOut = $state(false);
  let logoutError = $state("");
  let publishOperation = $state<"loading" | "ready" | "publishing" | "error">(
    "loading",
  );
  let hasUnpublishedChanges = $state(false);
  let publishError = $state("");
  let publishStatusRequest = 0;
  let draftRevision = 0;
  let saveStatus = $state<SaveStatus>({
    kind: "loading",
    message: "Loading draft…",
    canUpdatePreview: false,
  });
  let canPublish = $derived(
    hasUnpublishedChanges &&
      saveStatus.kind === "saved" &&
      !saveStatus.canUpdatePreview &&
      publishOperation !== "loading" &&
      publishOperation !== "publishing",
  );
  let publishDisabledReason = $derived.by(() => {
    if (publishOperation === "loading") return "Checking publish status…";
    if (publishOperation === "publishing") return "Publishing the draft…";
    if (saveStatus.canUpdatePreview) {
      return "Update the preview before publishing.";
    }
    if (saveStatus.kind !== "saved") {
      return "Wait until the draft is saved before publishing.";
    }
    if (!hasUnpublishedChanges) {
      return "The published site already matches the draft.";
    }
    return "Publish the current draft.";
  });

  onMount(() => {
    if (isAuthenticated) void refreshPublishStatus();
  });

  $effect(() => {
    try {
      sessionStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        isSidebarOpen ? "open" : "closed",
      );
    } catch {
      // Ignore storage errors (e.g. private browsing).
    }
  });

  $effect(() => {
    const body = document.body;
    const siteHeader =
      document.querySelector<HTMLElement>("[data-site-header]");
    const siteContent = document.querySelector<HTMLElement>(
      "[data-site-content]",
    );
    const editorIsDocked = isAuthenticated && isSidebarOpen;

    body.classList.toggle("pt-12", isAuthenticated);
    body.classList.toggle("transition-[padding]", isAuthenticated);
    body.classList.toggle("duration-200", isAuthenticated);
    body.classList.toggle("ease-out", isAuthenticated);
    body.classList.toggle("motion-reduce:transition-none", isAuthenticated);
    siteContent?.classList.toggle("lg:mr-128", editorIsDocked);
    siteHeader?.classList.toggle("top-0", !isAuthenticated);
    siteHeader?.classList.toggle("top-12", isAuthenticated);

    return () => {
      body.classList.remove(
        "pt-12",
        "transition-[padding]",
        "duration-200",
        "ease-out",
        "motion-reduce:transition-none",
      );
      siteContent?.classList.remove("lg:mr-128");
      siteHeader?.classList.remove("top-12");
      siteHeader?.classList.add("top-0");
    };
  });

  async function logOut() {
    logoutError = "";
    isLoggingOut = true;

    try {
      await logout();

      if (import.meta.env.DEV) {
        window.location.reload();
      } else {
        await fetch("/cdn-cgi/access/logout", {
          credentials: "same-origin",
        }).catch(() => {});
        window.location.assign("/");
      }
    } catch {
      logoutError = "Couldn't log out. Try again.";
    } finally {
      isLoggingOut = false;
    }
  }

  async function refreshPublishStatus() {
    const request = ++publishStatusRequest;
    publishOperation = "loading";
    publishError = "";

    try {
      const hasChanges = await loadPublishStatus();
      if (request !== publishStatusRequest) return;

      hasUnpublishedChanges = hasChanges;
      publishOperation = "ready";
    } catch (error) {
      if (request !== publishStatusRequest) return;

      if (error instanceof AdminApiError && error.status === 401) {
        window.location.reload();
        return;
      }

      hasUnpublishedChanges = true;
      publishError =
        "Couldn't check publish status. You can still publish the draft.";
      publishOperation = "error";
    }
  }

  function draftSaved() {
    draftRevision += 1;
    publishStatusRequest += 1;
    hasUnpublishedChanges = true;
    publishError = "";

    if (publishOperation !== "publishing") {
      publishOperation = "ready";
    }
  }

  async function publish() {
    if (!canPublish) return;
    if (!window.confirm("Publish this draft to the public site?")) return;

    const revisionAtStart = draftRevision;
    publishOperation = "publishing";
    publishError = "";

    try {
      await publishDraft();

      if (revisionAtStart === draftRevision) {
        hasUnpublishedChanges = false;
      }

      publishOperation = "ready";
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 401) {
        window.location.reload();
        return;
      }

      publishError =
        error instanceof Error ? error.message : "Couldn't publish the draft.";
      publishOperation = "error";
    }
  }
</script>

{#if isAuthenticated}
  <AdminTopbar
    status={saveStatus}
    sidebarOpen={isSidebarOpen}
    {isLoggingOut}
    {logoutError}
    {publishError}
    {hasUnpublishedChanges}
    isCheckingPublishStatus={publishOperation === "loading"}
    isPublishing={publishOperation === "publishing"}
    {canPublish}
    {publishDisabledReason}
    onToggleSidebar={() => (isSidebarOpen = !isSidebarOpen)}
    onUpdatePreview={() => window.location.reload()}
    onPublish={publish}
    onLogout={logOut}
  />
  <AdminSidebar
    {currentPage}
    open={isSidebarOpen}
    onClose={() => (isSidebarOpen = false)}
    onStatusChange={(status) => (saveStatus = status)}
    onDraftSaved={draftSaved}
  />
{/if}
