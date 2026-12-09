// Single guarded registrar for the offline service worker.
export async function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  const host = window.location.hostname.toLowerCase();
  const firstLabel = host.split(".")[0] ?? "";
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();
  const isLovablePreviewHost =
    /\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host) &&
    /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(firstLabel);
  const isProjectDevHost =
    /^project--[^.]+-dev\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const blocked =
    !import.meta.env.PROD ||
    inIframe ||
    isLovablePreviewHost ||
    isProjectDevHost ||
    host === "lovableproject.com" ||
    host.endsWith(".lovableproject.com") ||
    host === "lovableproject-dev.com" ||
    host.endsWith(".lovableproject-dev.com") ||
    host === "beta.lovable.dev" ||
    host.endsWith(".beta.lovable.dev") ||
    new URLSearchParams(window.location.search).get("sw") === "off";

  if (blocked) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.allSettled(
        regs
          .filter(
            (registration) =>
              registration.active?.scriptURL.endsWith("/sw.js") ||
              registration.installing?.scriptURL.endsWith("/sw.js") ||
              registration.waiting?.scriptURL.endsWith("/sw.js"),
          )
          .map((registration) => registration.unregister()),
      );
    } catch {
      // Preview and development remain usable if browser cleanup is unavailable.
    }
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    if (navigator.storage?.persist) await navigator.storage.persist();

    // Workbox's navigation cache is populated by the first online visit. Cache
    // the current route immediately so the app can reopen offline after install.
    try {
      const cache = await caches.open(`workbox-runtime-${registration.scope}`);
      const currentPage = new URL(window.location.pathname, window.location.origin).href;
      if (!(await cache.match(currentPage))) await cache.add(currentPage);
    } catch {
      // The service worker can still cache future navigations if this fails.
    }
  } catch (e) {
    console.warn("SW registration failed", e);
  }
}

export async function updateServiceWorker(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;

  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) return false;

    await registration.update();
    const waiting = registration.waiting;
    if (!waiting) return false;

    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), {
      once: true,
    });
    waiting.postMessage({ type: "SKIP_WAITING" });
    return true;
  } catch (error) {
    console.warn("Service worker update failed", error);
    return false;
  }
}
