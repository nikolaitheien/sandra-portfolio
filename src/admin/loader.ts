const container = document.querySelector<HTMLElement>("[data-admin-shell]");

if (container) {
  const initiallyAuthenticated =
    container.dataset.adminAuthenticated === "true";
  const page = container.dataset.adminPage;
  const currentPage = page === "tracks" || page === "contact" ? page : "home";
  let adminModule: Promise<typeof import("./mount")> | undefined;

  const showAdmin = async () => {
    adminModule ??= import("./mount");
    const { mountAdminShell } = await adminModule;
    mountAdminShell(container, {
      initiallyAuthenticated,
      currentPage,
    });
  };

  if (initiallyAuthenticated) {
    void showAdmin();
  }

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey && event.shiftKey && event.code === "KeyL") {
      event.preventDefault();

      if (initiallyAuthenticated) {
        void showAdmin();
      } else {
        const returnTo = encodeURIComponent(window.location.pathname);
        window.location.assign(`/admin?returnTo=${returnTo}`);
      }
    }
  });
}
