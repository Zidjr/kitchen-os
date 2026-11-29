import { beforeEach } from "vitest";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(String(key)) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(String(key));
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
}

// Node 25+ exposes a non-functional global `localStorage` stub when `--localstorage-file`
// is absent, which can leak into jsdom without `.clear()` / `.setItem()`.
function ensureWorkingStorage(): void {
  if (typeof window === "undefined") return;
  const current = window.localStorage as Partial<Storage> | undefined;
  if (
    !current ||
    typeof current.clear !== "function" ||
    typeof current.getItem !== "function" ||
    typeof current.setItem !== "function" ||
    typeof current.removeItem !== "function"
  ) {
    const polyfill = createMemoryStorage();
    Object.defineProperty(window, "localStorage", {
      value: polyfill,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: polyfill,
      configurable: true,
      writable: true,
    });
  }
}

ensureWorkingStorage();

beforeEach(() => {
  ensureWorkingStorage();
});
