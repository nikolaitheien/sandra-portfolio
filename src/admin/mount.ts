import { mount } from "svelte";
import AdminShell from "./components/AdminShell.svelte";
import type { AdminPage } from "./types";

interface MountOptions {
  initiallyAuthenticated: boolean;
  currentPage: AdminPage;
}

const mountedContainers = new WeakSet<HTMLElement>();

export function mountAdminShell(container: HTMLElement, options: MountOptions) {
  if (mountedContainers.has(container)) {
    return;
  }

  mountedContainers.add(container);
  mount(AdminShell, {
    target: container,
    props: {
      initiallyAuthenticated: options.initiallyAuthenticated,
      currentPage: options.currentPage,
    },
  });
}
