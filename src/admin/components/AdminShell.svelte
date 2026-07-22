<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { logout } from "../api";
  import { OPEN_ADMIN_LOGIN_EVENT } from "../events";
  import type { AdminPage, SaveStatus } from "../types";
  import AdminSidebar from "./AdminSidebar.svelte";
  import AdminTopbar from "./AdminTopbar.svelte";
  import LoginDialog from "./LoginDialog.svelte";

  interface Props {
    initiallyAuthenticated: boolean;
    initiallyOpenLogin: boolean;
    currentPage: AdminPage;
  }

  let { initiallyAuthenticated, initiallyOpenLogin, currentPage }: Props =
    $props();
  let isAuthenticated = $state(untrack(() => initiallyAuthenticated));
  let isLoginOpen = $state(
    untrack(() => initiallyOpenLogin && !initiallyAuthenticated),
  );
  let isSidebarOpen = $state(true);
  let isLoggingOut = $state(false);
  let logoutError = $state("");
  let saveStatus = $state<SaveStatus>({
    kind: "loading",
    message: "Loading draft…",
    canUpdatePreview: false,
  });

  onMount(() => {
    const openLogin = () => {
      if (!isAuthenticated) isLoginOpen = true;
    };

    window.addEventListener(OPEN_ADMIN_LOGIN_EVENT, openLogin);
    return () => window.removeEventListener(OPEN_ADMIN_LOGIN_EVENT, openLogin);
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
        isAuthenticated = false;
        isSidebarOpen = true;
      } else {
        window.location.reload();
      }
    } catch {
      logoutError = "Couldn't log out. Try again.";
    } finally {
      isLoggingOut = false;
    }
  }
</script>

{#if isAuthenticated}
  <AdminTopbar
    status={saveStatus}
    sidebarOpen={isSidebarOpen}
    {isLoggingOut}
    {logoutError}
    onToggleSidebar={() => (isSidebarOpen = !isSidebarOpen)}
    onUpdatePreview={() => window.location.reload()}
    onLogout={logOut}
  />
  <AdminSidebar
    {currentPage}
    open={isSidebarOpen}
    onClose={() => (isSidebarOpen = false)}
    onStatusChange={(status) => (saveStatus = status)}
  />
{/if}

<LoginDialog
  open={isLoginOpen && !isAuthenticated}
  onClose={() => (isLoginOpen = false)}
  onAuthenticated={() => {
    isAuthenticated = true;
    isLoginOpen = false;
  }}
/>
