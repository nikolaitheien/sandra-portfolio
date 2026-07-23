<script lang="ts">
  import { AdminApiError, login } from "../api";

  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();
  let isSubmitting = $state(false);
  let loginError = $state("");
  let password = $state("");
  let dialog: HTMLDialogElement | undefined;
  let passwordInput: HTMLInputElement | undefined;

  $effect(() => {
    if (open) {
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
    if (!isSubmitting) onClose();
  }

  function closeFromBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) closeLogin();
  }

  async function submitLogin(event: SubmitEvent) {
    event.preventDefault();
    loginError = "";
    isSubmitting = true;

    try {
      await login(password);
      window.location.reload();
    } catch (error) {
      loginError =
        error instanceof AdminApiError && error.status === 401
          ? "That password didn't match."
          : "Login is unavailable right now. Please try again.";
    } finally {
      isSubmitting = false;
    }
  }
</script>

<!-- biome-ignore lint/a11y/useKeyWithClickEvents: The native dialog handles Escape through oncancel; onclick only detects backdrop clicks. -->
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
