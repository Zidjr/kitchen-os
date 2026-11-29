import {
  calculateMealEconomics,
  deriveLoadout,
  err,
  evaluateComponentPlayability,
  evaluateMealPlayability,
  ok,
  toMealHistoryEntry,
  triggerLowBatteryShift,
  type AssemblyMeal,
  type BatchComponent,
  type BatchPrepTimeline,
  type BatchSessionRecord,
  type BatchTimelineStep,
  type Capability,
  type CurrencyCode,
  type DessertTiming,
  type Ingredient,
  type LowBatteryShiftResult,
  type MasteryProgress,
  type MealHistoryEntry,
  type MealSlot,
  type PlayabilityStatus,
  type PrepStreakState,
  type Result,
  type SavedWeeklyPlanRecord,
  type ScheduledMealEntry,
  type UserProfile,
  type WaveId,
  type WeeklyScheduleSlotEntry,
  type WorkspaceExportSnapshot,
} from "food-core";
import {
  exportWorkspaceMarkdown,
  getMasteryProgress,
  parseWorkspaceJson,
  projectRetentionDisplay,
  serializeWorkspaceJson,
  type BatchCompletionResult,
  type RetentionDisplayProjection,
  type StoragePort,
} from "storage-local";
import {
  loadWorkspaceSnapshotData,
  type WorkspaceSnapshotData,
} from "../storage/workspaceStorage.js";
import {
  applyIngredientPriceOverrides,
  ensureInitialWeeklyPlan,
  rebuildWeeklyPlanResult,
} from "./weeklyPlannerModel.js";

const PRIMARY_SLOT_PRIORITY: readonly MealSlot[] = ["DINNER", "LUNCH", "BREAKFAST"];

const portInstanceIds = new WeakMap<StoragePort, number>();
let nextPortInstanceId = 1;

/**
 * Assigns a deterministic monotonic key per StoragePort instance so views remount cleanly
 * whenever callers inject a fresh port instance in tests or previews.
 */
export function getStoragePortKey(port: StoragePort): number {
  const existing = portInstanceIds.get(port);
  if (existing !== undefined) {
    return existing;
  }
  const assigned = nextPortInstanceId;
  nextPortInstanceId += 1;
  portInstanceIds.set(port, assigned);
  return assigned;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function roundOneDecimal(n: number): number {
  return normalizeZero(Math.round(n * 10) / 10);
}

function collectMealComponentIds(meal: AssemblyMeal): readonly string[] {
  return meal.sauce_id ? [...meal.component_ids, meal.sauce_id] : [...meal.component_ids];
}

export interface RetentionWorkspaceData {
  readonly snapshot: WorkspaceSnapshotData;
  readonly streakState: PrepStreakState;
  readonly masteryMap: Readonly<Record<string, MasteryProgress>>;
  readonly batchSessions: readonly BatchSessionRecord[];
}

export interface TodayComponentChip {
  readonly id: string;
  readonly name: string;
  readonly nameAr: string;
  readonly role: BatchComponent["role"];
}

export interface WorkaroundCue {
  readonly noteEn: string;
  readonly noteAr: string;
}

export interface TodayNextMealSummary {
  readonly entry: WeeklyScheduleSlotEntry;
  readonly playabilityStatus: PlayabilityStatus;
  readonly chips: readonly TodayComponentChip[];
  readonly workaroundCues: readonly WorkaroundCue[];
  readonly proteinG: number;
  readonly fatG: number;
  readonly kcal: number;
  readonly consumeCostEgp: number;
}

export interface TodayDessertSummary {
  readonly entry: WeeklyScheduleSlotEntry;
  readonly timing: DessertTiming;
  readonly proteinG: number;
  readonly fatG: number;
  readonly kcal: number;
  readonly prepMin: number;
  readonly consumeCostEgp: number;
  readonly consumed: boolean;
}

export interface TodayViewModel {
  readonly dayIndex: number;
  readonly nextMeal: TodayNextMealSummary | null;
  readonly primarySlotsTotal: number;
  readonly primarySlotsConsumed: number;
  readonly totalSlotsToday: number;
  readonly consumedSlotsToday: number;
  readonly consumedProteinG: number;
  readonly plannedProteinG: number;
  readonly dailyProteinFloorG: number;
  readonly remainingProteinToFloorG: number;
  readonly currency: CurrencyCode;
  readonly dessert: TodayDessertSummary | null;
  readonly zenMode: boolean;
}

export interface BatchStepProjection {
  readonly step: BatchTimelineStep;
  readonly componentName: string;
  readonly componentNameAr: string;
  readonly interleavedInsideName: string | null;
  readonly interleavedInsideNameAr: string | null;
  readonly mastery: MasteryProgress;
  readonly isProCard: boolean;
  readonly workaroundCues: readonly WorkaroundCue[];
  readonly ingredientLines: readonly {
    readonly ingredientId: string;
    readonly name: string;
    readonly nameAr: string;
    readonly gramsPerServing: number;
  }[];
  readonly totalStepMin: number;
}

export interface BatchViewProjection {
  readonly waveId: WaveId;
  readonly prepDayIndex: number;
  readonly timeline: BatchPrepTimeline;
  readonly steps: readonly BatchStepProjection[];
  readonly retention: RetentionDisplayProjection;
  readonly streakState: PrepStreakState;
  readonly dessertTiming: DessertTiming;
  readonly batchSessionsCount: number;
}

export interface WorkspaceExportPayloads {
  readonly snapshot: WorkspaceExportSnapshot;
  readonly jsonText: string;
  readonly jsonFilename: string;
  readonly markdownText: string;
  readonly markdownFilename: string;
}

/**
 * Loads core workspace state plus retention streak, Level 1-3 mastery counts, and batch history.
 */
export async function loadRetentionWorkspaceData(
  port: StoragePort,
): Promise<Result<RetentionWorkspaceData>> {
  const snapRes = await loadWorkspaceSnapshotData(port);
  if (!snapRes.ok) {
    return snapRes;
  }

  const [streakRes, masteryRes, sessionsRes] = await Promise.all([
    port.getStreakState(),
    port.getMasteryMap(),
    port.listBatchSessions(),
  ]);

  if (!streakRes.ok) return streakRes;
  if (!masteryRes.ok) return masteryRes;
  if (!sessionsRes.ok) return sessionsRes;

  return ok({
    snapshot: snapRes.value,
    streakState: streakRes.value,
    masteryMap: masteryRes.value,
    batchSessions: sessionsRes.value,
  });
}

export interface ReadyRetentionWorkspace {
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly streakState: PrepStreakState;
  readonly masteryMap: Readonly<Record<string, MasteryProgress>>;
  readonly batchSessions: readonly BatchSessionRecord[];
}

/**
 * Loads workspace retention data and guarantees an initial constraint-safe weekly plan exists.
 */
export async function ensureRetentionWorkspaceReady(
  port: StoragePort,
): Promise<Result<ReadyRetentionWorkspace>> {
  const loaded = await loadRetentionWorkspaceData(port);
  if (!loaded.ok) {
    return loaded;
  }

  let snapshot = loaded.value.snapshot;
  let activePlan = snapshot.activePlan;
  if (activePlan === null) {
    const ensured = await ensureInitialWeeklyPlan({
      port,
      snapshot,
    });
    if (!ensured.ok) {
      return ensured;
    }
    activePlan = ensured.value;
    snapshot = {
      ...snapshot,
      activePlan,
    };
  }

  return ok({
    snapshot,
    activePlan,
    streakState: loaded.value.streakState,
    masteryMap: loaded.value.masteryMap,
    batchSessions: loaded.value.batchSessions,
  });
}

function resolveUserCaps(snapshot: WorkspaceSnapshotData): Result<ReadonlySet<Capability>> {
  const loadoutRes = deriveLoadout(snapshot.profile.owned_equipment_ids, snapshot.equipment);
  if (!loadoutRes.ok) {
    return loadoutRes;
  }
  return ok(new Set<Capability>(loadoutRes.value.capabilities));
}

function buildEffectiveIngredientsMap(
  snapshot: WorkspaceSnapshotData,
  activePlan: SavedWeeklyPlanRecord,
): ReadonlyMap<string, Ingredient> {
  const overridden = applyIngredientPriceOverrides(
    snapshot.ingredients,
    activePlan.price_overrides_egp,
  );
  return new Map(overridden.map((ing) => [ing.id, ing]));
}

function collectMealWorkaroundCues(
  meal: AssemblyMeal,
  componentsById: ReadonlyMap<string, BatchComponent>,
  userCaps: ReadonlySet<Capability>,
): readonly WorkaroundCue[] {
  const cues: WorkaroundCue[] = [];
  const pushCue = (noteEn: string, noteAr?: string) => {
    const trimmed = noteEn.trim();
    if (!cues.some((c) => c.noteEn === trimmed)) {
      cues.push({ noteEn: trimmed, noteAr: (noteAr ?? trimmed).trim() });
    }
  };

  for (const cap of meal.required_caps ?? []) {
    if (userCaps.has(cap)) continue;
    const match = (meal.workarounds ?? []).find(
      (w) => w.replaces_cap === cap && w.alt_caps.every((alt) => userCaps.has(alt)),
    );
    if (match) {
      pushCue(match.method_note, match.method_note_ar);
    }
  }

  for (const cid of collectMealComponentIds(meal)) {
    const comp = componentsById.get(cid);
    if (!comp) continue;
    const compRes = evaluateComponentPlayability(comp, userCaps);
    if (!compRes.ok) continue;
    for (const w of compRes.value.applied_workarounds) {
      pushCue(w.method_note, w.method_note_ar);
    }
  }

  return cues;
}

/**
 * Selects the next unconsumed savory primary meal for a day prioritizing DINNER -> LUNCH -> BREAKFAST.
 */
export function selectTodayTargetMeal(
  dayEntries: readonly WeeklyScheduleSlotEntry[],
  mealHistory: readonly MealHistoryEntry[],
  dayIndex: number,
): {
  readonly nextEntry: WeeklyScheduleSlotEntry | null;
  readonly primarySlotsTotal: number;
  readonly primarySlotsConsumed: number;
} {
  const consumedSlots = new Set(
    mealHistory.filter((h) => h.day_index === dayIndex).map((h) => h.slot),
  );
  const primaryEntries = dayEntries.filter((e) => PRIMARY_SLOT_PRIORITY.includes(e.meal.slot));
  const primarySlotsConsumed = primaryEntries.filter((e) => consumedSlots.has(e.meal.slot)).length;

  for (const slot of PRIMARY_SLOT_PRIORITY) {
    const found = primaryEntries.find((e) => e.meal.slot === slot);
    if (found && !consumedSlots.has(slot)) {
      return {
        nextEntry: found,
        primarySlotsTotal: primaryEntries.length,
        primarySlotsConsumed,
      };
    }
  }

  return {
    nextEntry: null,
    primarySlotsTotal: primaryEntries.length,
    primarySlotsConsumed,
  };
}

/**
 * Builds the pure 3-card Today Command View model for a selected day (`0..6`).
 */
export function buildTodayViewModel(
  snapshot: WorkspaceSnapshotData,
  activePlan: SavedWeeklyPlanRecord,
  dayIndex: number,
): Result<TodayViewModel> {
  if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) {
    return err("INVALID_DAY_INDEX", "dayIndex must be an integer in [0..6].", { dayIndex });
  }

  const capsRes = resolveUserCaps(snapshot);
  if (!capsRes.ok) return capsRes;
  const userCaps = capsRes.value;

  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = buildEffectiveIngredientsMap(snapshot, activePlan);
  const mealsById = new Map(snapshot.meals.map((m) => [m.id, m]));
  const dayEntries = activePlan.plan.entries
    .filter((e) => e.day_index === dayIndex)
    .map((e) => {
      const liveMeal = mealsById.get(e.meal.id);
      return liveMeal ? { ...e, meal: liveMeal } : e;
    });

  const selection = selectTodayTargetMeal(dayEntries, snapshot.mealHistory, dayIndex);
  const consumedSlotsMap = new Map<MealSlot, MealHistoryEntry>();
  for (const entry of snapshot.mealHistory) {
    if (entry.day_index === dayIndex) {
      consumedSlotsMap.set(entry.slot, entry);
    }
  }

  let consumedProteinG = 0;
  for (const [slot, hist] of consumedSlotsMap.entries()) {
    const plannedForSlot = dayEntries.find((e) => e.meal.slot === slot)?.meal;
    const mealForEcon = mealsById.get(hist.meal_id) ?? plannedForSlot;
    if (!mealForEcon) continue;
    const econRes = calculateMealEconomics(
      mealForEcon,
      componentsById,
      ingredientsById,
      snapshot.profile.currency,
    );
    if (!econRes.ok) return econRes;
    consumedProteinG += econRes.value.protein_g;
  }

  let plannedProteinG = 0;
  for (const entry of dayEntries) {
    const econRes = calculateMealEconomics(
      entry.meal,
      componentsById,
      ingredientsById,
      snapshot.profile.currency,
    );
    if (!econRes.ok) return econRes;
    plannedProteinG += econRes.value.protein_g;
  }

  let nextMeal: TodayNextMealSummary | null = null;
  if (selection.nextEntry) {
    const entry = selection.nextEntry;
    const playRes = evaluateMealPlayability(entry.meal, componentsById, userCaps);
    if (!playRes.ok) return playRes;

    const econRes = calculateMealEconomics(
      entry.meal,
      componentsById,
      ingredientsById,
      snapshot.profile.currency,
    );
    if (!econRes.ok) return econRes;

    const chips: TodayComponentChip[] = collectMealComponentIds(entry.meal).map((cid) => {
      const comp = componentsById.get(cid);
      return {
        id: cid,
        name: comp?.name ?? cid,
        nameAr: comp?.name_ar ?? comp?.name ?? cid,
        role: comp?.role ?? "PROTEIN",
      };
    });

    nextMeal = {
      entry,
      playabilityStatus: playRes.value.status,
      chips,
      workaroundCues: collectMealWorkaroundCues(entry.meal, componentsById, userCaps),
      proteinG: roundOneDecimal(econRes.value.protein_g),
      fatG: roundOneDecimal(econRes.value.fat_g),
      kcal: roundOneDecimal(econRes.value.kcal),
      consumeCostEgp: roundOneDecimal(econRes.value.consumed_cost),
    };
  }

  let dessert: TodayDessertSummary | null = null;
  const dessertEntry = dayEntries.find((e) => e.meal.slot === "DESSERT") ?? null;
  if (dessertEntry) {
    const econRes = calculateMealEconomics(
      dessertEntry.meal,
      componentsById,
      ingredientsById,
      snapshot.profile.currency,
    );
    if (!econRes.ok) return econRes;

    dessert = {
      entry: dessertEntry,
      timing: snapshot.profile.dessert_timing ?? "EVENING",
      proteinG: roundOneDecimal(econRes.value.protein_g),
      fatG: roundOneDecimal(econRes.value.fat_g),
      kcal: roundOneDecimal(econRes.value.kcal),
      prepMin: normalizeZero(dessertEntry.effective_assembly_min),
      consumeCostEgp: roundOneDecimal(econRes.value.consumed_cost),
      consumed: consumedSlotsMap.has("DESSERT"),
    };
  }

  const roundedConsumed = roundOneDecimal(consumedProteinG);
  const roundedFloor = roundOneDecimal(snapshot.profile.daily_protein_floor_g);

  return ok({
    dayIndex,
    nextMeal,
    primarySlotsTotal: selection.primarySlotsTotal,
    primarySlotsConsumed: selection.primarySlotsConsumed,
    totalSlotsToday: dayEntries.length,
    consumedSlotsToday: consumedSlotsMap.size,
    consumedProteinG: roundedConsumed,
    plannedProteinG: roundOneDecimal(plannedProteinG),
    dailyProteinFloorG: roundedFloor,
    remainingProteinToFloorG: roundOneDecimal(Math.max(0, roundedFloor - roundedConsumed)),
    currency: snapshot.profile.currency,
    dessert,
    zenMode: Boolean(snapshot.profile.zen_mode_bool),
  });
}

/**
 * Persists a one-tap "Ate This" meal checkoff idempotently via StoragePort.appendMealHistory.
 */
export async function logMealAteThis(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly meal: AssemblyMeal;
  readonly dayIndex: number;
}): Promise<
  Result<{
    readonly history: readonly MealHistoryEntry[];
    readonly duplicateIgnored: boolean;
  }>
> {
  const { port, snapshot, meal, dayIndex } = input;
  const alreadyLogged = snapshot.mealHistory.some(
    (h) => h.day_index === dayIndex && h.slot === meal.slot,
  );
  if (alreadyLogged) {
    return ok({
      history: snapshot.mealHistory,
      duplicateIgnored: true,
    });
  }

  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const entryRes = toMealHistoryEntry(meal, dayIndex, componentsById);
  if (!entryRes.ok) {
    return entryRes;
  }

  const appendRes = await port.appendMealHistory([entryRes.value]);
  if (!appendRes.ok) {
    return appendRes;
  }

  return ok({
    history: [...snapshot.mealHistory, entryRes.value],
    duplicateIgnored: false,
  });
}

/**
 * Triggers the Low-Battery emergency escape swap (`<=5m` No-Chop or Flex fallback), rebuilds
 * timelines/economics cleanly without overriding equipment/shelf-life constraints, and persists.
 */
export async function triggerTodayLowBatteryRescue(input: {
  readonly port: StoragePort;
  readonly snapshot: WorkspaceSnapshotData;
  readonly activePlan: SavedWeeklyPlanRecord;
  readonly dayIndex: number;
  readonly slot: MealSlot;
}): Promise<
  Result<{
    readonly planRecord: SavedWeeklyPlanRecord;
    readonly shiftResult: LowBatteryShiftResult;
  }>
> {
  const { port, snapshot, activePlan, dayIndex, slot } = input;
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = buildEffectiveIngredientsMap(snapshot, activePlan);
  const currentEntries: readonly ScheduledMealEntry[] = activePlan.plan.entries.map((e) => ({
    day_index: e.day_index,
    meal: e.meal,
  }));

  const shiftRes = triggerLowBatteryShift({
    target_day_index: dayIndex,
    target_slot: slot,
    current_entries: currentEntries,
    candidate_meals: snapshot.meals,
    profile: snapshot.profile,
    equipment_catalog: snapshot.equipment,
    componentsById,
    ingredientsById,
    already_have_ingredient_ids: activePlan.checked_ingredient_ids ?? [],
    apply_tolerance: true,
  });
  if (!shiftRes.ok) {
    return shiftRes;
  }

  const rebuiltRes = rebuildWeeklyPlanResult({
    entries: shiftRes.value.updated_entries,
    snapshot,
    seed: activePlan.plan.seed,
    checkedIngredientIds: activePlan.checked_ingredient_ids ?? [],
    priceOverridesEgp: activePlan.price_overrides_egp,
    enforceHardConstraints: false,
  });
  if (!rebuiltRes.ok) {
    return rebuiltRes;
  }

  const updatedRecord: SavedWeeklyPlanRecord = {
    ...activePlan,
    saved_at_iso: new Date().toISOString(),
    plan: rebuiltRes.value,
  };
  const saveRes = await port.saveWeeklyPlan(updatedRecord);
  if (!saveRes.ok) {
    return saveRes;
  }

  return ok({
    planRecord: saveRes.value,
    shiftResult: shiftRes.value,
  });
}

/**
 * Projects Wake-Locked Batch Mode timeline steps, Level 1-3 PRO_CARD mastery flags, and Zen display.
 */
export function buildBatchViewProjection(input: {
  readonly planRecord: SavedWeeklyPlanRecord;
  readonly waveId: WaveId;
  readonly snapshot: WorkspaceSnapshotData;
  readonly masteryMap: Readonly<Record<string, MasteryProgress>>;
  readonly streakState: PrepStreakState;
  readonly referenceDateIso?: string;
}): Result<BatchViewProjection> {
  const { planRecord, waveId, snapshot, masteryMap, streakState } = input;
  const refDate = input.referenceDateIso ?? new Date().toISOString();
  const capsRes = resolveUserCaps(snapshot);
  if (!capsRes.ok) return capsRes;
  const userCaps = capsRes.value;

  const timeline = planRecord.plan.wave_timelines[waveId];
  const waveInfo = planRecord.plan.waves.find((w) => w.wave === waveId);
  const componentsById = new Map(snapshot.components.map((c) => [c.id, c]));
  const ingredientsById = buildEffectiveIngredientsMap(snapshot, planRecord);

  const retentionRes = projectRetentionDisplay(streakState, snapshot.profile, refDate);
  if (!retentionRes.ok) {
    return retentionRes;
  }

  const steps: BatchStepProjection[] = timeline.steps.map((step) => {
    const comp = componentsById.get(step.component_id);
    const parent = step.interleaved_inside_component_id
      ? componentsById.get(step.interleaved_inside_component_id)
      : undefined;
    const mastery =
      masteryMap[step.component_id] ??
      getMasteryProgress(
        step.component_id,
        snapshot.profile.mastery_counts?.[step.component_id] ?? 0,
      );
    const cues: WorkaroundCue[] = [];
    if (comp) {
      const compRes = evaluateComponentPlayability(comp, userCaps);
      if (compRes.ok) {
        for (const w of compRes.value.applied_workarounds) {
          cues.push({
            noteEn: w.method_note,
            noteAr: w.method_note_ar ?? w.method_note,
          });
        }
      }
    }

    const ingredientLines = (comp?.ingredient_usages ?? []).map((u) => {
      const ing = ingredientsById.get(u.ingredient_id);
      return {
        ingredientId: u.ingredient_id,
        name: ing?.name ?? u.ingredient_id,
        nameAr: ing?.name_ar ?? ing?.name ?? u.ingredient_id,
        gramsPerServing: u.grams_per_serving,
      };
    });

    const totalStepMin = comp
      ? normalizeZero(comp.active_prep_min + comp.passive_cook_min)
      : step.duration_min;

    return {
      step,
      componentName: comp?.name ?? step.component_id,
      componentNameAr: comp?.name_ar ?? comp?.name ?? step.component_id,
      interleavedInsideName: parent ? (parent.name ?? parent.id) : null,
      interleavedInsideNameAr: parent ? (parent.name_ar ?? parent.name ?? parent.id) : null,
      mastery,
      isProCard: mastery.card_mode === "PRO_CARD",
      workaroundCues: cues,
      ingredientLines,
      totalStepMin,
    };
  });

  return ok({
    waveId,
    prepDayIndex: waveInfo?.prep_day_index ?? (waveId === "WAVE_A" ? 0 : 3),
    timeline,
    steps,
    retention: retentionRes.value,
    streakState,
    dessertTiming: snapshot.profile.dessert_timing ?? "EVENING",
    batchSessionsCount: 0,
  });
}

/**
 * Records a completed Wave batch session into StoragePort and refreshes Mastery + Streak telemetry.
 */
export async function completeBatchWaveSession(input: {
  readonly port: StoragePort;
  readonly waveId: WaveId;
  readonly componentIds: readonly string[];
  readonly completedAtIso?: string;
  readonly sessionId?: string;
}): Promise<
  Result<{
    readonly completion: BatchCompletionResult;
    readonly masteryMap: Readonly<Record<string, MasteryProgress>>;
    readonly batchSessions: readonly BatchSessionRecord[];
  }>
> {
  const completedAtIso = input.completedAtIso ?? new Date().toISOString();
  const sessionId =
    input.sessionId ??
    `batch_${input.waveId.toLowerCase()}_${completedAtIso.replace(/[^0-9A-Za-z]/g, "_")}_${Math.random().toString(36).slice(2, 7)}`;

  const recordRes = await input.port.recordBatchCompletion({
    session_id: sessionId,
    completed_at_iso: completedAtIso,
    wave: input.waveId,
    completed_component_ids: input.componentIds,
  });
  if (!recordRes.ok) {
    return recordRes;
  }

  const [masteryRes, sessionsRes] = await Promise.all([
    input.port.getMasteryMap(),
    input.port.listBatchSessions(),
  ]);
  if (!masteryRes.ok) return masteryRes;
  if (!sessionsRes.ok) return sessionsRes;

  return ok({
    completion: recordRes.value,
    masteryMap: masteryRes.value,
    batchSessions: sessionsRes.value,
  });
}

export async function toggleZenModeSetting(
  port: StoragePort,
  enabled: boolean,
): Promise<Result<UserProfile>> {
  return port.setZenMode(enabled);
}

export async function toggleDessertTimingSetting(
  port: StoragePort,
  profile: UserProfile,
  nextTiming: DessertTiming,
): Promise<Result<UserProfile>> {
  return port.saveProfile({
    ...profile,
    dessert_timing: nextTiming,
  });
}

/**
 * Builds canonical lossless JSON backup and bilingual Markdown export payloads via storage-local.
 */
export async function buildWorkspaceExportPayloads(
  port: StoragePort,
  exportedAtIso: string = new Date().toISOString(),
): Promise<Result<WorkspaceExportPayloads>> {
  const snapRes = await port.exportSnapshot(exportedAtIso);
  if (!snapRes.ok) {
    return snapRes;
  }

  const jsonRes = serializeWorkspaceJson(snapRes.value);
  if (!jsonRes.ok) {
    return jsonRes;
  }

  const mdRes = exportWorkspaceMarkdown(snapRes.value);
  if (!mdRes.ok) {
    return mdRes;
  }

  const dateSlug = exportedAtIso.slice(0, 10);
  return ok({
    snapshot: snapRes.value,
    jsonText: jsonRes.value,
    jsonFilename: `kitchen-os-backup-${dateSlug}.json`,
    markdownText: mdRes.value,
    markdownFilename: `kitchen-os-plan-${dateSlug}.md`,
  });
}

/**
 * Validates and restores a canonical workspace JSON snapshot cleanly into StoragePort.
 */
export async function restoreWorkspaceFromJson(
  port: StoragePort,
  jsonText: string,
): Promise<Result<RetentionWorkspaceData>> {
  const parsed = parseWorkspaceJson(jsonText);
  if (!parsed.ok) {
    return parsed;
  }

  const importRes = await port.importSnapshot(parsed.value);
  if (!importRes.ok) {
    return importRes;
  }

  return loadRetentionWorkspaceData(port);
}
