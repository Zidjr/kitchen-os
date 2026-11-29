import { useCallback, useEffect, useRef, useState } from "react";

export type WakeLockStatus = "active" | "unavailable" | "released";

interface WakeLockSentinelLike {
  readonly released?: boolean;
  release(): Promise<void>;
  addEventListener?(type: "release", listener: () => void): void;
  removeEventListener?(type: "release", listener: () => void): void;
}

interface NavigatorWithWakeLock {
  readonly wakeLock?: {
    request(type: "screen"): Promise<WakeLockSentinelLike>;
  };
}

export interface UseWakeLockResult {
  readonly status: WakeLockStatus;
  readonly requestWakeLock: () => Promise<void>;
}

function readInitialWakeLockStatus(): WakeLockStatus {
  if (typeof navigator === "undefined") {
    return "unavailable";
  }
  const nav = navigator as unknown as NavigatorWithWakeLock;
  return nav.wakeLock ? "released" : "unavailable";
}

async function acquireScreenWakeLock(): Promise<
  | { readonly kind: "active"; readonly sentinel: WakeLockSentinelLike }
  | { readonly kind: "unavailable" }
> {
  if (typeof navigator === "undefined") {
    return { kind: "unavailable" };
  }
  const nav = navigator as unknown as NavigatorWithWakeLock;
  if (!nav.wakeLock || typeof nav.wakeLock.request !== "function") {
    await Promise.resolve();
    return { kind: "unavailable" };
  }
  try {
    const sentinel = await nav.wakeLock.request("screen");
    return { kind: "active", sentinel };
  } catch {
    return { kind: "unavailable" };
  }
}

/**
 * Requests Screen Wake Lock on mount, re-acquires cleanly when `visibilitychange` returns to visible,
 * and falls back safely to a manual keep-awake state when unsupported or rejected.
 */
export function useWakeLock(autoRequest: boolean = true): UseWakeLockResult {
  const [status, setStatus] = useState<WakeLockStatus>(() => readInitialWakeLockStatus());
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const mountedRef = useRef(true);

  const installSentinel = useCallback(
    (
      result:
        | { readonly kind: "active"; readonly sentinel: WakeLockSentinelLike }
        | { readonly kind: "unavailable" },
      isActiveRun: () => boolean,
    ) => {
      if (!isActiveRun() || !mountedRef.current) {
        if (result.kind === "active") {
          void result.sentinel.release().catch(() => undefined);
        }
        return;
      }

      if (result.kind === "unavailable") {
        setStatus("unavailable");
        return;
      }

      const sentinel = result.sentinel;
      if (sentinelRef.current && sentinelRef.current !== sentinel) {
        void sentinelRef.current.release().catch(() => undefined);
      }

      const handleRelease = () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
        if (mountedRef.current) {
          setStatus("released");
        }
      };

      sentinel.addEventListener?.("release", handleRelease);
      sentinelRef.current = sentinel;
      setStatus("active");
    },
    [],
  );

  const requestWakeLock = useCallback(async () => {
    const result = await acquireScreenWakeLock();
    installSentinel(result, () => true);
  }, [installSentinel]);

  useEffect(() => {
    mountedRef.current = true;
    let effectActive = true;

    const runAcquire = async () => {
      const result = await acquireScreenWakeLock();
      installSentinel(result, () => effectActive);
    };

    if (autoRequest) {
      void runAcquire();
    }

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        autoRequest &&
        (sentinelRef.current === null || sentinelRef.current.released)
      ) {
        void runAcquire();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      effectActive = false;
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      const current = sentinelRef.current;
      sentinelRef.current = null;
      if (current) {
        void current.release().catch(() => undefined);
      }
    };
  }, [autoRequest, installSentinel]);

  return {
    status,
    requestWakeLock,
  };
}
