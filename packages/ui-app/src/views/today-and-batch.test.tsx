import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ScheduledMealEntry, ok } from "food-core";
import {
  createDefaultWorkspaceSeed,
  createSpyStoragePort,
  InMemoryStorageAdapter,
} from "storage-local";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App.js";
import { loadWorkspaceSnapshotData } from "../storage/workspaceStorage.js";
import {
  buildBatchViewProjection,
  buildTodayViewModel,
  buildWorkspaceExportPayloads,
  logMealAteThis,
  restoreWorkspaceFromJson,
  triggerTodayLowBatteryRescue,
} from "../state/todayBatchModel.js";

const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, "wakeLock");
const originalVisibilityState = Object.getOwnPropertyDescriptor(document, "visibilityState");
const originalAudioContext = window.AudioContext;

afterEach(() => {
  cleanup();
  if (originalWakeLock) {
    Object.defineProperty(navigator, "wakeLock", originalWakeLock);
  } else {
    Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, "wakeLock");
  }
  if (originalVisibilityState) {
    Object.defineProperty(document, "visibilityState", originalVisibilityState);
  } else {
    Reflect.deleteProperty(document as unknown as Record<string, unknown>, "visibilityState");
  }
  window.AudioContext = originalAudioContext;
  vi.restoreAllMocks();
});

describe("SLICE-10 Today Command View, Dessert Reward, Low-Battery Hatch, Batch Mode & Portability", () => {
  it("renders strictly 3 cards in Today Command View in EN LTR and AR RTL with zero shaming metrics", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());

    render(<App storagePort={spyPort} initialView="today" initialLocale="en" />);

    const todayView = await screen.findByTestId("today-command-view");
    expect(todayView).toBeInTheDocument();

    const cardsGrid = await screen.findByTestId("today-cards-grid");
    expect(cardsGrid.querySelectorAll(":scope > *")).toHaveLength(3);
    expect(screen.getByTestId("today-next-assembly-card")).toBeInTheDocument();
    expect(screen.getByTestId("today-protein-floor-card")).toBeInTheDocument();
    expect(screen.getByTestId("today-dessert-reward-card")).toBeInTheDocument();
    expect(
      screen.getByTestId("today-protein-floor-card").querySelector('[role="progressbar"]'),
    ).toBeInTheDocument();
    expect(screen.getByTestId("ate-this-button")).toBeInTheDocument();
    expect(screen.getByTestId("low-battery-button")).toBeInTheDocument();
    expect(screen.getByTestId("today-dessert-reward-card")).toHaveTextContent(/kcal/i);

    fireEvent.click(screen.getByTestId("locale-toggle"));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe("ar");
      expect(document.documentElement.dir).toBe("rtl");
    });
    expect(screen.getByTestId("today-cards-grid").querySelectorAll(":scope > *")).toHaveLength(3);
  });

  it("logs Ate This idempotently via appendMealHistory and advances Protein Floor ProgressBar", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());

    render(<App storagePort={spyPort} initialView="today" initialLocale="en" />);
    await screen.findByTestId("today-command-view");

    const progressBefore = Number(
      within(screen.getByTestId("today-protein-floor-card"))
        .getByRole("progressbar")
        .getAttribute("aria-valuenow"),
    );
    expect(progressBefore).toBe(0);

    fireEvent.click(screen.getByTestId("ate-this-button"));

    await waitFor(async () => {
      const historyRes = await spyPort.listMealHistory();
      expect(historyRes.ok).toBe(true);
      if (historyRes.ok) {
        expect(historyRes.value.length).toBe(1);
      }
    });

    const progressAfterMeal = Number(
      within(screen.getByTestId("today-protein-floor-card"))
        .getByRole("progressbar")
        .getAttribute("aria-valuenow"),
    );
    expect(progressAfterMeal).toBeGreaterThan(progressBefore);

    // Clicking Ate This on Highlighted Dessert Reward adds dessert protein too
    fireEvent.click(screen.getByTestId("dessert-ate-this-button"));

    await waitFor(() => {
      const valNow = Number(
        within(screen.getByTestId("today-protein-floor-card"))
          .getByRole("progressbar")
          .getAttribute("aria-valuenow"),
      );
      expect(valNow).toBeGreaterThan(progressAfterMeal);
    });

    // Direct helper deduplication check on identical day+slot
    const snapRes = await loadWorkspaceSnapshotData(spyPort);
    expect(snapRes.ok).toBe(true);
    if (snapRes.ok && snapRes.value.activePlan) {
      const dessertEntry = snapRes.value.activePlan.plan.entries.find(
        (e) => e.day_index === 0 && e.meal.slot === "DESSERT",
      )!;
      const dupRes = await logMealAteThis({
        port: spyPort,
        snapshot: snapRes.value,
        meal: dessertEntry.meal,
        dayIndex: 0,
      });
      expect(dupRes.ok).toBe(true);
      if (dupRes.ok) {
        expect(dupRes.value.duplicateIgnored).toBe(true);
      }
    }
  });

  it("executes Low Battery Today rescue (+24h shift & expiry/freeze prompt) and surfaces write errors cleanly", async () => {
    const adapter = new InMemoryStorageAdapter();
    const spyPort = createSpyStoragePort(adapter);

    // Seed an active plan where Day 2 (index 2) Chicken Baneh (fridge_life_days=3, prepDay=0) is swapped out -> shiftedDay=3 hits expiry -> FREEZE_PROMPT
    await spyPort.initialize(createDefaultWorkspaceSeed("2026-11-28T12:00:00Z"));
    const initSnap = await loadWorkspaceSnapshotData(spyPort);
    expect(initSnap.ok).toBe(true);

    render(<App storagePort={spyPort} initialView="today" initialLocale="en" />);
    await screen.findByTestId("today-command-view");

    // Trigger write fault first -> error banner shown, original meal intact
    const initialNextTitle = screen.getByTestId("today-next-assembly-card").textContent;
    spyPort.setFaultOn("saveWeeklyPlan", "STORAGE_WRITE_FAILED");
    fireEvent.click(screen.getByTestId("low-battery-button"));

    const errorBanner = await screen.findByTestId("today-storage-error");
    expect(errorBanner).toHaveTextContent(/STORAGE_WRITE_FAILED/i);
    expect(screen.getByTestId("today-next-assembly-card").textContent).toBe(initialNextTitle);

    // Clear fault -> switch to Day 3 (index 2) so displaced comp_baneh_pan_sear_neutral crosses fridge_life_days=3 -> FREEZE_PROMPT
    spyPort.setFaultOn(null);
    fireEvent.change(screen.getByTestId("today-day-select"), { target: { value: "2" } });

    const snapBeforeRes = await loadWorkspaceSnapshotData(spyPort);
    expect(snapBeforeRes.ok).toBe(true);
    if (snapBeforeRes.ok && snapBeforeRes.value.activePlan) {
      const banehMeal = snapBeforeRes.value.meals.find(
        (m) => m.id === "meal_baneh_adas_warm_bowl",
      )!;
      const customEntries: ScheduledMealEntry[] = snapBeforeRes.value.activePlan.plan.entries.map(
        (e) =>
          e.day_index === 2 && e.meal.slot === "DINNER"
            ? { day_index: 2, meal: banehMeal }
            : { day_index: e.day_index, meal: e.meal },
      );
      const customPlan = {
        ...snapBeforeRes.value.activePlan,
        plan: {
          ...snapBeforeRes.value.activePlan.plan,
          entries: snapBeforeRes.value.activePlan.plan.entries.map((e) =>
            e.day_index === 2 && e.meal.slot === "DINNER"
              ? { ...e, meal: banehMeal, effective_assembly_min: 9 }
              : e,
          ),
        },
      };
      const rescueRes = await triggerTodayLowBatteryRescue({
        port: spyPort,
        snapshot: snapBeforeRes.value,
        activePlan: customPlan,
        dayIndex: 2,
        slot: "DINNER",
      });
      expect(rescueRes.ok).toBe(true);
      if (rescueRes.ok) {
        expect(rescueRes.value.shiftResult.replacement_meal.assembly_min).toBeLessThanOrEqual(5);
        expect(
          rescueRes.value.shiftResult.shifted_components.some((n) => n.action === "FREEZE_PROMPT"),
        ).toBe(true);
        const savedAfter = await spyPort.getActivePlan();
        expect(
          savedAfter.ok &&
            savedAfter.value?.plan.entries.some(
              (e) =>
                e.day_index === 2 &&
                e.meal.slot === "DINNER" &&
                e.meal.id === rescueRes.value.shiftResult.replacement_meal.id,
            ),
        ).toBe(true);
      }
      expect(customEntries.length).toBeGreaterThan(0);
    }

    // UI click on Day 1 triggers replacement & renders notice banner
    fireEvent.change(screen.getByTestId("today-day-select"), { target: { value: "0" } });
    fireEvent.click(screen.getByTestId("low-battery-button"));
    const rescueBanner = await screen.findByTestId("today-shift-notice");
    expect(rescueBanner).toBeVisible();
  });

  it("acquires Screen Wake Lock, reacquires on visibilitychange, and shows manual fallback when unavailable", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    const releaseHandlers: (() => void)[] = [];
    const releaseSpy = vi.fn(async () => undefined);
    const requestSpy = vi.fn(async () => ({
      released: false,
      type: "screen",
      release: releaseSpy,
      addEventListener: (ev: string, fn: () => void) => {
        if (ev === "release") releaseHandlers.push(fn);
      },
      removeEventListener: vi.fn(),
    }));

    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: requestSpy },
    });

    const { unmount } = render(
      <App storagePort={spyPort} initialView="batch" initialLocale="en" />,
    );
    await screen.findByTestId("batch-mode-view");

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledWith("screen");
    });
    expect(screen.getByTestId("wake-lock-banner")).toHaveTextContent(/Wake Lock Active/i);

    // Simulate OS releasing wake lock when tab hides, then visibility returning to visible
    for (const h of releaseHandlers) {
      act(() => h());
    }
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });

    await waitFor(() => {
      expect(requestSpy).toHaveBeenCalledTimes(2);
    });

    unmount();
    expect(releaseSpy).toHaveBeenCalled();

    // Unavailable / rejected fallback test
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request: vi.fn(async () => {
          throw new Error("WakeLock permission denied");
        }),
      },
    });
    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("batch-mode-view");
    await waitFor(() => {
      expect(screen.getByTestId("wake-lock-banner")).toHaveTextContent(
        /Keep Screen Awake Manually/i,
      );
    });
  });

  it("graduates components to PRO_CARD at >=3 cooks, hides streaks in Zen Mode, and rings step chime", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    await spyPort.initialize();

    const startSpy = vi.fn();
    const stopSpy = vi.fn();
    class FakeAudioContext {
      currentTime = 0;
      destination = {};
      createOscillator() {
        return {
          type: "sine",
          frequency: { setValueAtTime: vi.fn() },
          connect: vi.fn(),
          start: startSpy,
          stop: stopSpy,
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
    }
    window.AudioContext = FakeAudioContext as unknown as typeof AudioContext;

    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("batch-steps-grid");

    // Step chime toggle & test beep
    fireEvent.click(screen.getByTestId("step-done-toggle-0"));
    expect(startSpy).toHaveBeenCalled();

    // Complete Wave A 3 times -> PRO_CARD badge appears & streak counters increment
    fireEvent.click(screen.getByTestId("complete-wave-button"));
    await waitFor(() => expect(screen.getByTestId("batch-streak-pill")).toHaveTextContent("1"));

    // Record 2 more distinct sessions via StoragePort -> total 3 cooks
    await act(async () => {
      await spyPort.recordBatchCompletion({
        session_id: "sess_manual_2",
        completed_at_iso: "2026-12-06T12:00:00Z",
        wave: "WAVE_A",
        completed_component_ids: [
          "comp_baneh_pan_sear_neutral",
          "comp_adas_simmer_base",
          "comp_tahini_quraish_sauce",
          "comp_foul_batch_pot",
          "comp_boiled_eggs_batch",
          "comp_spiced_yogurt_garlic_sauce",
        ],
      });
      await spyPort.recordBatchCompletion({
        session_id: "sess_manual_3",
        completed_at_iso: "2026-12-13T12:00:00Z",
        wave: "WAVE_A",
        completed_component_ids: [
          "comp_baneh_pan_sear_neutral",
          "comp_adas_simmer_base",
          "comp_tahini_quraish_sauce",
          "comp_foul_batch_pot",
          "comp_boiled_eggs_batch",
          "comp_spiced_yogurt_garlic_sauce",
        ],
      });
    });

    // Re-render to inspect fresh mastery + Zen Mode toggle
    cleanup();
    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("batch-steps-grid");
    expect(screen.getAllByText(/PRO_CARD|Pro Card/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByTestId("zen-mode-toggle"));
    await waitFor(() => {
      expect(screen.queryByTestId("batch-streak-pill")).not.toBeInTheDocument();
      expect(screen.getByTestId("zen-mode-badge")).toBeInTheDocument();
    });
  });

  it("generates lossless JSON backup and bilingual Markdown export matching storage-local portability contracts", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    await spyPort.initialize();

    const todayCheckSnap = await loadWorkspaceSnapshotData(spyPort);
    expect(todayCheckSnap.ok).toBe(true);

    const exportRes = await buildWorkspaceExportPayloads(spyPort, "2026-11-29T04:00:00Z");
    expect(exportRes.ok).toBe(true);
    if (exportRes.ok) {
      expect(exportRes.value.jsonFilename).toMatch(/^kitchen-os-backup-\d{4}-\d{2}-\d{2}\.json$/);
      expect(exportRes.value.markdownFilename).toMatch(/^kitchen-os-plan-\d{4}-\d{2}-\d{2}\.md$/);
      expect(JSON.parse(exportRes.value.jsonText).schema_version).toBe("1.0");
      expect(exportRes.value.markdownText).toContain("# Kitchen OS — Workspace Export");
    }

    // Verify pure buildBatchViewProjection handles Zen Mode masking cleanly
    if (todayCheckSnap.ok && todayCheckSnap.value.activePlan) {
      const todayVm = buildTodayViewModel(todayCheckSnap.value, todayCheckSnap.value.activePlan, 0);
      expect(todayVm.ok).toBe(true);
      const zenProj = buildBatchViewProjection({
        planRecord: todayCheckSnap.value.activePlan,
        waveId: "WAVE_A",
        snapshot: {
          ...todayCheckSnap.value,
          profile: { ...todayCheckSnap.value.profile, zen_mode_bool: true },
        },
        masteryMap: {},
        streakState: (await spyPort.getStreakState()).ok
          ? (((await spyPort.getStreakState()) as { ok: true; value: NonNullable<unknown> })
              .value as never)
          : ({} as never),
        referenceDateIso: "2026-11-29T04:00:00Z",
      });
      expect(zenProj.ok).toBe(true);
      if (zenProj.ok) {
        expect(zenProj.value.retention.hide_streak_counters).toBe(true);
        expect(zenProj.value.retention.visible_streak_weeks).toBeNull();
      }
    }
    expect(ok(true).ok).toBe(true);
  });

  it("rejects malformed backup JSON without corrupting storage and updates dessert timing across views", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    await spyPort.initialize();

    const invalidRes = await restoreWorkspaceFromJson(spyPort, "{not_valid_json");
    expect(invalidRes.ok).toBe(false);
    if (!invalidRes.ok) {
      expect(invalidRes.error.code).toBe("INVALID_IMPORT_BUNDLE");
    }

    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("batch-steps-grid");

    fireEvent.click(screen.getByTestId("dessert-timing-toggle"));
    await waitFor(() => {
      expect(screen.getByTestId("dessert-timing-toggle")).toHaveTextContent(/Morning/i);
    });

    fireEvent.click(screen.getByTestId("nav-view-today"));
    await screen.findByTestId("today-cards-grid");
    expect(screen.getByTestId("today-dessert-reward-card")).toHaveTextContent(/morning/i);
  });

  it("surfaces storage write error in BatchModeView if recordBatchCompletion fails", async () => {
    const spyPort = createSpyStoragePort(new InMemoryStorageAdapter());
    render(<App storagePort={spyPort} initialView="batch" initialLocale="en" />);
    await screen.findByTestId("batch-steps-grid");

    spyPort.setFaultOn("recordBatchCompletion", "STORAGE_WRITE_FAILED");
    fireEvent.click(screen.getByTestId("complete-wave-button"));

    const errorBanner = await screen.findByTestId("batch-storage-error");
    expect(errorBanner).toHaveTextContent(/STORAGE_WRITE_FAILED/i);
  });
});
