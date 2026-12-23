export type ServiceWorkerStatus = "unsupported" | "pending" | "ready";

/**
 * Registers the generated static offline Service Worker (`sw.js`) in supported browser sessions.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerStatus> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return "unsupported";
  }
  if (!import.meta.env.PROD || import.meta.env.MODE === "test") {
    return "unsupported";
  }

  const doRegister = async (): Promise<ServiceWorkerStatus> => {
    try {
      const base = import.meta.env.BASE_URL;
      await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
      return "ready";
    } catch {
      return "pending";
    }
  };

  if (document.readyState === "complete") {
    return doRegister();
  }

  return new Promise((resolve) => {
    window.addEventListener(
      "load",
      () => {
        void doRegister().then(resolve);
      },
      { once: true },
    );
  });
}
