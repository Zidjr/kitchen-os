import {
  err,
  ok,
  type BatchSessionRecord,
  type MasteryCardMode,
  type MasteryLevel,
  type MasteryProgress,
  type PrepStreakState,
  type Result,
  type UserProfile,
} from "food-core";
import type { BatchCompletionInput } from "./port.js";

const MS_PER_DAY = 86_400_000;
const STRICT_ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/;
const ISO_WEEK_KEY_RE = /^(\d{4})-W(\d{2})$/;

export interface RetentionApplyResult {
  readonly streak_state: PrepStreakState;
  readonly mastery_counts: Readonly<Record<string, number>>;
  readonly seen_session_ids: ReadonlySet<string>;
  readonly duplicate_ignored: boolean;
}

export interface RetentionDisplayProjection {
  readonly zen_mode: boolean;
  readonly hide_streak_counters: boolean;
  readonly visible_streak_weeks: number | null;
  readonly visible_freezes_remaining: number | null;
  readonly mastery_map: Readonly<Record<string, MasteryProgress>>;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parseUtcCalendarDate(dateIso: string): Result<{
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly utcMs: number;
}> {
  if (typeof dateIso !== "string") {
    return err("INVALID_DATE_KEY", "Date value must be a string");
  }
  const match = STRICT_ISO_DATE_RE.exec(dateIso);
  if (!match) {
    return err("INVALID_DATE_KEY", `Invalid ISO date format "${dateIso}"`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return err("INVALID_DATE_KEY", `Out-of-range calendar date "${dateIso}"`);
  }

  const baseDateMs = Date.UTC(year, month - 1, day);
  const checkDate = new Date(baseDateMs);
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return err("INVALID_DATE_KEY", `Non-existent calendar date "${dateIso}"`);
  }

  if (match[4] === undefined) {
    return ok({ year, month, day, utcMs: baseDateMs });
  }

  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const tz = match[7] ?? "Z";
  if (hour > 23 || minute > 59 || second > 59) {
    return err("INVALID_DATE_KEY", `Invalid time component in "${dateIso}"`);
  }

  let offsetMs = 0;
  if (tz !== "Z") {
    const sign = tz[0] === "+" ? 1 : -1;
    const tzHours = Number(tz.slice(1, 3));
    const tzMinutes = Number(tz.slice(4, 6));
    if (tzHours > 23 || tzMinutes > 59) {
      return err("INVALID_DATE_KEY", `Invalid timezone offset "${tz}" in "${dateIso}"`);
    }
    offsetMs = sign * (tzHours * 60 + tzMinutes) * 60_000;
  }

  const utcTimestampMs = Date.UTC(year, month - 1, day, hour, minute, second) - offsetMs;
  const utcDate = new Date(utcTimestampMs);
  const utcYear = utcDate.getUTCFullYear();
  const utcMonth = utcDate.getUTCMonth() + 1;
  const utcDay = utcDate.getUTCDate();
  return ok({
    year: utcYear,
    month: utcMonth,
    day: utcDay,
    utcMs: Date.UTC(utcYear, utcMonth - 1, utcDay),
  });
}

function isoWeekMondayFromParts(utcMs: number): number {
  const d = new Date(utcMs);
  const isoDay = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  return utcMs - (isoDay - 1) * MS_PER_DAY;
}

function weekKeyFromUtcMs(utcMs: number): string {
  const mondayMs = isoWeekMondayFromParts(utcMs);
  const thursday = new Date(mondayMs + 3 * MS_PER_DAY);
  const isoYear = thursday.getUTCFullYear();
  const jan4Ms = Date.UTC(isoYear, 0, 4);
  const week1MondayMs = isoWeekMondayFromParts(jan4Ms);
  const weekNum = Math.floor((mondayMs - week1MondayMs) / (7 * MS_PER_DAY)) + 1;
  return `${isoYear}-W${pad2(weekNum)}`;
}

function parseIsoWeekMondayMs(weekKey: string): Result<number> {
  const match = ISO_WEEK_KEY_RE.exec(weekKey);
  if (!match) {
    return err("INVALID_DATE_KEY", `Invalid ISO week key "${weekKey}"`);
  }
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (week < 1 || week > 53) {
    return err("INVALID_DATE_KEY", `Out-of-range ISO week "${weekKey}"`);
  }
  const jan4Ms = Date.UTC(year, 0, 4);
  const week1MondayMs = isoWeekMondayFromParts(jan4Ms);
  const targetMondayMs = week1MondayMs + (week - 1) * 7 * MS_PER_DAY;
  if (weekKeyFromUtcMs(targetMondayMs) !== weekKey) {
    return err("INVALID_DATE_KEY", `ISO week "${weekKey}" does not exist in year ${year}`);
  }
  return ok(targetMondayMs);
}

function addWeeksToKey(weekKey: string, deltaWeeks: number): Result<string> {
  const mondayRes = parseIsoWeekMondayMs(weekKey);
  if (!mondayRes.ok) {
    return mondayRes;
  }
  return ok(weekKeyFromUtcMs(mondayRes.value + deltaWeeks * 7 * MS_PER_DAY));
}

function monthOfMondayMs(mondayMs: number): string {
  const thursday = new Date(mondayMs + 3 * MS_PER_DAY);
  return `${thursday.getUTCFullYear()}-${pad2(thursday.getUTCMonth() + 1)}`;
}

/**
 * Converts a UTC ISO-8601 date or timestamp into its canonical `"YYYY-Www"` key.
 */
export function toIsoWeekKey(dateIso: string): Result<string> {
  const parsed = parseUtcCalendarDate(dateIso);
  if (!parsed.ok) {
    return parsed;
  }
  return ok(weekKeyFromUtcMs(parsed.value.utcMs));
}

/**
 * Extracts `"YYYY-MM"` (UTC) from a validated ISO-8601 date or timestamp.
 */
export function toCalendarMonthKey(dateIso: string): Result<string> {
  const parsed = parseUtcCalendarDate(dateIso);
  if (!parsed.ok) {
    return parsed;
  }
  return ok(`${parsed.value.year}-${pad2(parsed.value.month)}`);
}

/**
 * Computes signed whole-week difference (`toWeekKey - fromWeekKey`).
 */
export function isoWeekDiff(fromWeekKey: string, toWeekKey: string): Result<number> {
  const fromRes = parseIsoWeekMondayMs(fromWeekKey);
  if (!fromRes.ok) {
    return fromRes;
  }
  const toRes = parseIsoWeekMondayMs(toWeekKey);
  if (!toRes.ok) {
    return toRes;
  }
  return ok(Math.round((toRes.value - fromRes.value) / (7 * MS_PER_DAY)));
}

/**
 * Maps an ISO week to the calendar month (`YYYY-MM`) of its ISO Thursday.
 */
export function getIsoWeekMonth(weekKey: string): Result<string> {
  const mondayRes = parseIsoWeekMondayMs(weekKey);
  if (!mondayRes.ok) {
    return mondayRes;
  }
  return ok(monthOfMondayMs(mondayRes.value));
}

/**
 * Validates that an explicit `"YYYY-Www"` key is structurally and calendar-valid.
 */
export function validateIsoWeekKey(weekKey: string): Result<string> {
  const parsed = parseIsoWeekMondayMs(weekKey);
  return parsed.ok ? ok(weekKey) : parsed;
}

/**
 * Computes Level 1-3 card mastery tier from cook completions (3+ -> Mastered Pro Card).
 */
export function getMasteryProgress(targetId: string, rawCookCount: number): MasteryProgress {
  const cookCount = Number.isFinite(rawCookCount) ? Math.max(0, Math.floor(rawCookCount)) : 0;
  let level: MasteryLevel;
  let cardMode: MasteryCardMode;
  let isMastered: boolean;
  let remaining: number;

  if (cookCount >= 3) {
    level = 3;
    cardMode = "PRO_CARD";
    isMastered = true;
    remaining = 0;
  } else if (cookCount === 2) {
    level = 2;
    cardMode = "ASSISTED_QUICK";
    isMastered = false;
    remaining = 1;
  } else {
    level = 1;
    cardMode = "GUIDED_FULL";
    isMastered = false;
    remaining = Math.max(0, 3 - cookCount);
  }

  return {
    target_id: targetId,
    cook_count: cookCount,
    level,
    is_mastered: isMastered,
    card_mode: cardMode,
    remaining_to_mastery: remaining,
  };
}

/**
 * Maps a raw `{ [componentId]: count }` dictionary into sorted `MasteryProgress` entries.
 */
export function computeMasteryMap(
  counts: Readonly<Record<string, number>>,
): Readonly<Record<string, MasteryProgress>> {
  const result: Record<string, MasteryProgress> = {};
  const sortedIds = Object.keys(counts).sort(compareAscii);
  for (const id of sortedIds) {
    result[id] = getMasteryProgress(id, counts[id] ?? 0);
  }
  return result;
}

/**
 * Builds the baseline zero-streak state with 1 free monthly Streak Freeze available.
 */
export function createInitialStreakState(): PrepStreakState {
  return {
    current_streak_weeks: 0,
    longest_streak_weeks: 0,
    last_prep_week_key: null,
    active_freeze_month: null,
    freezes_remaining_in_month: 1,
    last_freeze_used_week_key: null,
    completed_prep_week_keys: [],
  };
}

function freezeAvailableForMissedMonth(state: PrepStreakState, missedMonth: string): number {
  if (state.active_freeze_month === null || missedMonth > state.active_freeze_month) {
    return 1;
  }
  if (missedMonth === state.active_freeze_month) {
    return state.freezes_remaining_in_month;
  }
  // If missedMonth predates active_freeze_month, check if a freeze was already recorded in missedMonth.
  if (state.last_freeze_used_week_key !== null) {
    const usedMonthRes = getIsoWeekMonth(state.last_freeze_used_week_key);
    if (usedMonthRes.ok && usedMonthRes.value === missedMonth) {
      return 0;
    }
  }
  return state.freezes_remaining_in_month;
}

function advanceForwardWeekStep(state: PrepStreakState, weekKey: string): Result<PrepStreakState> {
  const eventMonthRes = getIsoWeekMonth(weekKey);
  if (!eventMonthRes.ok) {
    return eventMonthRes;
  }
  const eventMonth = eventMonthRes.value;

  let currentStreak = state.current_streak_weeks;
  let lastPrepWeek = state.last_prep_week_key;
  let lastFreezeUsedWeek = state.last_freeze_used_week_key;
  let usedFreezeMonth: string | null = null;

  if (lastPrepWeek === null) {
    currentStreak = 1;
    lastPrepWeek = weekKey;
  } else {
    const diffRes = isoWeekDiff(lastPrepWeek, weekKey);
    if (!diffRes.ok) {
      return diffRes;
    }
    const diff = diffRes.value;
    if (diff === 1) {
      currentStreak += 1;
      lastPrepWeek = weekKey;
    } else if (diff === 2) {
      const missedWeekRes = addWeeksToKey(lastPrepWeek, 1);
      if (!missedWeekRes.ok) {
        return missedWeekRes;
      }
      const missedMonthRes = getIsoWeekMonth(missedWeekRes.value);
      if (!missedMonthRes.ok) {
        return missedMonthRes;
      }
      const missedMonth = missedMonthRes.value;
      if (freezeAvailableForMissedMonth(state, missedMonth) > 0) {
        currentStreak += 1;
        lastFreezeUsedWeek = missedWeekRes.value;
        usedFreezeMonth = missedMonth;
      } else {
        currentStreak = 1;
      }
      lastPrepWeek = weekKey;
    } else if (diff >= 3) {
      currentStreak = 1;
      lastPrepWeek = weekKey;
    }
  }

  let activeFreezeMonth = state.active_freeze_month;
  let freezesRemaining = state.freezes_remaining_in_month;
  if (activeFreezeMonth === null || eventMonth > activeFreezeMonth) {
    activeFreezeMonth = eventMonth;
    freezesRemaining = usedFreezeMonth === eventMonth ? 0 : 1;
  } else if (usedFreezeMonth === activeFreezeMonth) {
    freezesRemaining = 0;
  }

  const completedWeeks = [...new Set([...state.completed_prep_week_keys, weekKey])].sort(
    compareAscii,
  );

  return ok({
    current_streak_weeks: currentStreak,
    longest_streak_weeks: Math.max(state.longest_streak_weeks, currentStreak),
    last_prep_week_key: lastPrepWeek,
    active_freeze_month: activeFreezeMonth,
    freezes_remaining_in_month: freezesRemaining,
    last_freeze_used_week_key: lastFreezeUsedWeek,
    completed_prep_week_keys: completedWeeks,
  });
}

/**
 * Evaluates current streak & monthly freeze rollover at a passive observation date without logging a session.
 * Idempotent across repeated evaluations on the same date or unresolved `diff === 2` grace window.
 */
export function evaluateStreakAtDate(
  state: PrepStreakState,
  referenceDateIso: string,
): Result<PrepStreakState> {
  const refWeekRes = toIsoWeekKey(referenceDateIso);
  if (!refWeekRes.ok) {
    return refWeekRes;
  }
  const refWeek = refWeekRes.value;
  const refMonthRes = getIsoWeekMonth(refWeek);
  if (!refMonthRes.ok) {
    return refMonthRes;
  }
  const refMonth = refMonthRes.value;

  const rolledFreezes =
    state.active_freeze_month === null || refMonth > state.active_freeze_month
      ? 1
      : state.freezes_remaining_in_month;
  const rolledMonth =
    state.active_freeze_month === null || refMonth > state.active_freeze_month
      ? refMonth
      : state.active_freeze_month;

  if (state.last_prep_week_key === null) {
    return ok({
      ...state,
      active_freeze_month: rolledMonth,
      freezes_remaining_in_month: rolledFreezes,
    });
  }

  const diffRes = isoWeekDiff(state.last_prep_week_key, refWeek);
  if (!diffRes.ok) {
    return diffRes;
  }
  const diff = diffRes.value;

  if (diff === 2) {
    const missedWeekRes = addWeeksToKey(state.last_prep_week_key, 1);
    if (!missedWeekRes.ok) {
      return missedWeekRes;
    }
    const missedMonthRes = getIsoWeekMonth(missedWeekRes.value);
    if (!missedMonthRes.ok) {
      return missedMonthRes;
    }
    const missedMonth = missedMonthRes.value;
    const avail = freezeAvailableForMissedMonth(state, missedMonth);
    if (avail > 0) {
      // Preserve prior missedMonth freeze state until resolved by a new cook or >=2-week expiration.
      if (missedMonth < refMonth) {
        return ok({
          ...state,
          active_freeze_month: missedMonth,
          freezes_remaining_in_month: avail,
        });
      }
      return ok({
        ...state,
        active_freeze_month: rolledMonth,
        freezes_remaining_in_month: rolledFreezes,
      });
    }
    return ok({
      ...state,
      current_streak_weeks: 0,
      active_freeze_month: rolledMonth,
      freezes_remaining_in_month: rolledFreezes,
    });
  }

  const currentStreak = diff >= 3 ? 0 : state.current_streak_weeks;
  return ok({
    ...state,
    current_streak_weeks: currentStreak,
    active_freeze_month: rolledMonth,
    freezes_remaining_in_month: rolledFreezes,
  });
}

/**
 * Resolves a batch completion input into a canonical `BatchSessionRecord` with validated ISO week.
 */
export function resolveBatchSessionRecord(
  session: BatchCompletionInput,
): Result<BatchSessionRecord> {
  const derivedRes = toIsoWeekKey(session.completed_at_iso);
  if (!derivedRes.ok) {
    return derivedRes;
  }
  const isoWeekKey = session.iso_week_key ?? derivedRes.value;
  const weekValid = parseIsoWeekMondayMs(isoWeekKey);
  if (!weekValid.ok) {
    return weekValid;
  }
  return ok({
    ...session,
    iso_week_key: isoWeekKey,
    completed_component_ids: [...session.completed_component_ids],
  });
}

/**
 * Advances forgiving weekly prep streak, monthly freeze usage, and monotonic Level 1-3 mastery counts.
 * Replays chronological week timeline cleanly when a backdated week (`diff < 0`) is inserted.
 */
export function applyBatchSessionRetention(
  state: PrepStreakState,
  masteryCounts: Readonly<Record<string, number>>,
  seenSessionIds: ReadonlySet<string>,
  rawSession: BatchCompletionInput,
): Result<RetentionApplyResult> {
  if (seenSessionIds.has(rawSession.session_id)) {
    return ok({
      streak_state: state,
      mastery_counts: masteryCounts,
      seen_session_ids: seenSessionIds,
      duplicate_ignored: true,
    });
  }

  const resolvedRes = resolveBatchSessionRecord(rawSession);
  if (!resolvedRes.ok) {
    return resolvedRes;
  }
  const session = resolvedRes.value;

  const nextCounts: Record<string, number> = { ...masteryCounts };
  const uniqueComponents = [...new Set(session.completed_component_ids)].sort(compareAscii);
  for (const cid of uniqueComponents) {
    nextCounts[cid] = (nextCounts[cid] ?? 0) + 1;
  }

  const nextSeen = new Set(seenSessionIds);
  nextSeen.add(session.session_id);

  let nextState: PrepStreakState;
  if (state.last_prep_week_key !== null) {
    const diffRes = isoWeekDiff(state.last_prep_week_key, session.iso_week_key);
    if (!diffRes.ok) {
      return diffRes;
    }
    if (diffRes.value < 0) {
      if (state.completed_prep_week_keys.includes(session.iso_week_key)) {
        nextState = state;
      } else {
        const allWeeks = [
          ...new Set([...state.completed_prep_week_keys, session.iso_week_key]),
        ].sort(compareAscii);
        let replayed = createInitialStreakState();
        for (const wk of allWeeks) {
          const stepRes = advanceForwardWeekStep(replayed, wk);
          if (!stepRes.ok) {
            return stepRes;
          }
          replayed = stepRes.value;
        }
        nextState = {
          ...replayed,
          longest_streak_weeks: Math.max(state.longest_streak_weeks, replayed.longest_streak_weeks),
        };
      }
    } else {
      const fwdRes = advanceForwardWeekStep(state, session.iso_week_key);
      if (!fwdRes.ok) {
        return fwdRes;
      }
      nextState = fwdRes.value;
    }
  } else {
    const firstRes = advanceForwardWeekStep(state, session.iso_week_key);
    if (!firstRes.ok) {
      return firstRes;
    }
    nextState = firstRes.value;
  }

  return ok({
    streak_state: nextState,
    mastery_counts: nextCounts,
    seen_session_ids: nextSeen,
    duplicate_ignored: false,
  });
}

/**
 * Builds UI-safe retention visibility while masking streak numbers whenever `zen_mode_bool` is active.
 */
export function projectRetentionDisplay(
  state: PrepStreakState,
  profile: UserProfile,
  referenceDateIso: string,
): Result<RetentionDisplayProjection> {
  const evaluated = evaluateStreakAtDate(state, referenceDateIso);
  if (!evaluated.ok) {
    return evaluated;
  }
  const zenMode = Boolean(profile.zen_mode_bool);
  return ok({
    zen_mode: zenMode,
    hide_streak_counters: zenMode,
    visible_streak_weeks: zenMode ? null : evaluated.value.current_streak_weeks,
    visible_freezes_remaining: zenMode ? null : evaluated.value.freezes_remaining_in_month,
    mastery_map: computeMasteryMap(profile.mastery_counts ?? {}),
  });
}
