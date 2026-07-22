<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { OPEN_ADMIN_LOGIN_EVENT } from "./events";

  interface Props {
    initiallyAuthenticated: boolean;
    initiallyOpenLogin: boolean;
  }

  let { initiallyAuthenticated, initiallyOpenLogin }: Props = $props();
  let isAuthenticated = $state(untrack(() => initiallyAuthenticated));
  let isLoginOpen = $state(
    untrack(() => initiallyOpenLogin && !initiallyAuthenticated),
  );
  let isLoggingOut = $state(false);
  let isSubmitting = $state(false);
  let logoutError = $state("");
  let loginError = $state("");
  let password = $state("");
  let dialog: HTMLDialogElement | undefined;
  let passwordInput: HTMLInputElement | undefined;

  onMount(() => {
    const openLogin = () => {
      if (!isAuthenticated) {
        isLoginOpen = true;
      }
    };

    window.addEventListener(OPEN_ADMIN_LOGIN_EVENT, openLogin);
    return () => window.removeEventListener(OPEN_ADMIN_LOGIN_EVENT, openLogin);
  });

  $effect(() => {
    document.body.classList.toggle("pt-12", isAuthenticated);
    return () => document.body.classList.remove("pt-12");
  });

  $effect(() => {
    if (isLoginOpen && !isAuthenticated) {
      password = "";
      loginError = "";

      if (dialog && !dialog.open) {
        dialog.showModal();
      }

      passwordInput?.focus();
    } else if (dialog?.open) {
      dialog.close();
    }
  });

  function closeLogin() {
    if (!isSubmitting) {
      isLoginOpen = false;
    }
  }

  function closeFromBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      closeLogin();
    }
  }

  async function submitLogin(event: SubmitEvent) {
    event.preventDefault();
    loginError = "";
    isSubmitting = true;

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        loginError =
          response.status === 401
            ? "That password didn't match."
            : "Login is unavailable right now. Please try again.";
        return;
      }

      if (import.meta.env.DEV) {
        isAuthenticated = true;
        isLoginOpen = false;
      } else {
        window.location.reload();
      }
    } catch {
      loginError = "Couldn't reach the server. Please try again.";
    } finally {
      isSubmitting = false;
    }
  }

  async function logout() {
    logoutError = "";
    isLoggingOut = true;

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      if (import.meta.env.DEV) {
        isAuthenticated = false;
      } else {
        window.location.reload();
      }
    } catch {
      logoutError = "Couldn’t log out. Try again.";
    } finally {
      isLoggingOut = false;
    }
  }
</script>

{#if isAuthenticated}
  <div
    class="fixed inset-x-0 top-0 z-[100] flex h-12 items-center border-b border-amber-300/20 bg-stone-900/95 px-4 text-sm shadow-lg shadow-black/20 backdrop-blur"
  >
    <div
      class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4"
    >
      <div class="flex min-w-0 items-center gap-3">
        <span
          class="inline-flex shrink-0 items-center gap-2 font-semibold text-amber-200"
        >
          <span class="size-2 rounded-full bg-amber-300" aria-hidden="true"
          ></span>
          Admin mode
        </span>
        <span class="truncate text-stone-400">Viewing draft</span>
        {#if logoutError}
          <span class="truncate text-red-300" role="alert">
            {logoutError}
          </span>
        {/if}
      </div>

      <button
        type="button"
        class="shrink-0 rounded-md border border-white/15 px-3 py-1.5 font-medium text-stone-200 transition-colors hover:border-white/30 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-wait disabled:opacity-60"
        disabled={isLoggingOut}
        onclick={logout}
      >
        {isLoggingOut ? "Logging out…" : "Log out"}
      </button>
    </div>
  </div>
{/if}

<dialog
  bind:this={dialog}
  class="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl border border-white/15 bg-stone-900 p-0 text-stone-100 shadow-2xl shadow-black/60 backdrop:bg-black/75 backdrop:backdrop-blur-sm"
  aria-labelledby="admin-login-title"
  oncancel={(event) => {
    event.preventDefault();
    closeLogin();
  }}
  onclick={closeFromBackdrop}
>
  <form class="p-6 sm:p-8" onsubmit={submitLogin}>
    <div class="mb-7 flex items-start justify-between gap-6">
      <div>
        <p
          class="mb-2 text-xs font-semibold tracking-[0.18em] text-amber-300 uppercase"
        >
          Private access
        </p>
        <h2
          id="admin-login-title"
          class="text-2xl font-semibold tracking-tight"
        >
          Enter admin mode
        </h2>
      </div>

      <button
        type="button"
        class="-mr-2 rounded-md px-2 py-1 text-xl leading-none text-stone-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:opacity-50"
        aria-label="Close login"
        disabled={isSubmitting}
        onclick={closeLogin}
      >
        ×
      </button>
    </div>

    <label class="mb-2 block text-sm font-medium" for="admin-password">
      Password
    </label>
    <input
      bind:this={passwordInput}
      bind:value={password}
      id="admin-password"
      class="w-full rounded-lg border border-white/15 bg-stone-950 px-3.5 py-3 text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/20"
      type="password"
      autocomplete="current-password"
      disabled={isSubmitting}
      required
    />

    <p class="mt-3 min-h-5 text-sm text-red-300" role="alert">
      {loginError}
    </p>

    <button
      type="submit"
      class="mt-3 w-full rounded-lg bg-amber-300 px-4 py-3 font-semibold text-stone-950 transition-colors hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 disabled:cursor-wait disabled:opacity-60"
      disabled={isSubmitting || password.length === 0}
    >
      {isSubmitting ? "Checking…" : "Continue"}
    </button>
  </form>
</dialog>
