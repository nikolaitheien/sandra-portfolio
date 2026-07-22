const container = document.querySelector<HTMLElement>("[data-admin-shell]");

if (container) {
  const initiallyAuthenticated =
    container.dataset.adminAuthenticated === "true";
  let adminModule: Promise<typeof import("./mount")> | undefined;

  const showAdmin = async (openLogin: boolean) => {
    adminModule ??= import("./mount");
    const { mountAdminShell } = await adminModule;
    mountAdminShell(container, {
      initiallyAuthenticated,
      openLogin,
    });
  };

  if (import.meta.env.DEV || initiallyAuthenticated) {
    void showAdmin(false);
  }

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyD") {
      event.preventDefault();
      void showAdmin(true);
    }
  });
}
