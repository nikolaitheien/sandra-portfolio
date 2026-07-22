const container = document.querySelector<HTMLElement>("[data-admin-shell]");

if (container) {
  const initiallyAuthenticated =
    container.dataset.adminAuthenticated === "true";
  const page = container.dataset.adminPage;
  const currentPage = page === "tracks" || page === "contact" ? page : "home";
  let adminModule: Promise<typeof import("./mount")> | undefined;

  const showAdmin = async (openLogin: boolean) => {
    adminModule ??= import("./mount");
    const { mountAdminShell } = await adminModule;
    mountAdminShell(container, {
      initiallyAuthenticated,
      openLogin,
      currentPage,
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
