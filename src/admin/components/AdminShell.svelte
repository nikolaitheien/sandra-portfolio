<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { logout } from "../api";
  import { OPEN_ADMIN_LOGIN_EVENT } from "../events";
  import type { SaveStatus } from "../types";
  import AdminSidebar from "./AdminSidebar.svelte";
  import AdminTopbar from "./AdminTopbar.svelte";
  import LoginDialog from "./LoginDialog.svelte";

  interface Props {
    initiallyAuthenticated: boolean;
    initiallyOpenLogin: boolean;
  }

  let { initiallyAuthenticated, initiallyOpenLogin }: Props = $props();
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
    canRefresh: false,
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
    const editorIsDocked = isAuthenticated && isSidebarOpen;

    body.classList.toggle("pt-12", isAuthenticated);
    body.classList.toggle("transition-[padding]", isAuthenticated);
    body.classList.toggle("duration-200", isAuthenticated);
    body.classList.toggle("ease-out", isAuthenticated);
    body.classList.toggle("motion-reduce:transition-none", isAuthenticated);
    body.classList.toggle("lg:pr-128", editorIsDocked);

    return () => {
      body.classList.remove(
        "pt-12",
        "transition-[padding]",
        "duration-200",
        "ease-out",
        "motion-reduce:transition-none",
        "lg:pr-128",
      );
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
    onRefreshPreview={() => window.location.reload()}
    onLogout={logOut}
  />
  <AdminSidebar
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
