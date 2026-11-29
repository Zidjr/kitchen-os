import { useCallback, useEffect, useRef, useState } from "react";

export type TactileCueName = "gearToggle" | "stepComplete" | "timerBell" | "dessertUnlock";

export const TACTILE_CUE_MAX_DURATION_MS: Readonly<Record<TactileCueName, number>> = {
  gearToggle: 65,
  stepComplete: 180,
  timerBell: 420,
  dessertUnlock: 480,
};

const MUTE_STORAGE_KEY = "kitchen-os:audio-muted";

interface AudioContextCtor {
  new (): AudioContext;
}

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function readStoredMute(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeStoredMute(muted: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function synthesizeCue(ctx: AudioContext, cue: TactileCueName): void {
  const now = ctx.currentTime;

  if (cue === "gearToggle") {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1200, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
    return;
  }

  if (cue === "stepComplete") {
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.125);
    });
    return;
  }

  if (cue === "timerBell") {
    const freqs = [880, 1318.5];
    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);
    });
    return;
  }

  // dessertUnlock: soft rising major-ninth arpeggio <= 480ms
  const arpeggio = [523.25, 659.25, 783.99, 1174.66];
  arpeggio.forEach((freq, idx) => {
    const start = now + idx * 0.06;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1800, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.09, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.29);
  });
}

export interface TactileAudioHandle {
  readonly muted: boolean;
  readonly unlocked: boolean;
  readonly toggleMute: () => void;
  readonly setMuted: (next: boolean) => void;
  readonly playCue: (cue: TactileCueName) => boolean;
}

/**
 * Gesture-unlocked procedural Web Audio hook.
 * Never constructs an AudioContext on mount; unlocks strictly inside a user tap/click handler,
 * recovers from iOS interrupted state on visibilitychange, and caps every cue under 500ms.
 */
export function useTactileAudio(): TactileAudioHandle {
  const [muted, setMutedState] = useState<boolean>(() => readStoredMute());
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && ctxRef.current?.state === "suspended") {
        void ctxRef.current.resume().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const setMuted = useCallback((next: boolean) => {
    setMutedState(next);
    writeStoredMute(next);
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((prev) => {
      const next = !prev;
      writeStoredMute(next);
      return next;
    });
  }, []);

  const playCue = useCallback(
    (cue: TactileCueName): boolean => {
      if (muted) {
        return false;
      }
      const Ctor = getAudioContextCtor();
      if (!Ctor) {
        return false;
      }
      try {
        if (!ctxRef.current) {
          ctxRef.current = new Ctor();
          setUnlocked(true);
        }
        const ctx = ctxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        synthesizeCue(ctx, cue);
        return true;
      } catch {
        return false;
      }
    },
    [muted],
  );

  return {
    muted,
    unlocked,
    toggleMute,
    setMuted,
    playCue,
  };
}
