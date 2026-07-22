import { mount } from "svelte";
import AdminShell from "./components/AdminShell.svelte";
import { OPEN_ADMIN_LOGIN_EVENT } from "./events";

interface MountOptions {
  initiallyAuthenticated: boolean;
  openLogin: boolean;
}

const mountedContainers = new WeakSet<HTMLElement>();

export function mountAdminShell(container: HTMLElement, options: MountOptions) {
  if (mountedContainers.has(container)) {
    if (options.openLogin) {
      window.dispatchEvent(new Event(OPEN_ADMIN_LOGIN_EVENT));
    }

    return;
  }

  mountedContainers.add(container);
  mount(AdminShell, {
    target: container,
    props: {
      initiallyAuthenticated: options.initiallyAuthenticated,
      initiallyOpenLogin: options.openLogin,
    },
  });
}
