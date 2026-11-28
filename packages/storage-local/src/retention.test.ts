import { describe, expect, it } from "vitest";
import oracle from "../../../fixtures/SLICE-05/oracle.json" with { type: "json" };
import type { BatchSessionRecord, PrepStreakState, UserProfile } from "food-core";
import {
  applyBatchSessionRetention,
  computeMasteryMap,
  createInitialStreakState,
  evaluateStreakAtDate,
  getIsoWeekMonth,
  getMasteryProgress,
  isoWeekDiff,
  projectRetentionDisplay,
  toCalendarMonthKey,
  toIsoWeekKey,
} from "./retention.js";

describe("SLICE-05 Retention, ISO Weeks, Streak Freeze, Zen Mode & L1-L3 Mastery", () => {
  it("computes UTC ISO-8601 week keys across year boundaries and rejects invalid dates", () => {
    for (const row of oracle.iso_week_cases) {
      const weekRes = toIsoWeekKey(row.date_iso);
      const monthRes = toCalendarMonthKey(row.date_iso);
      expect(weekRes).toEqual({ ok: true, value: row.expected_week_key });
      expect(monthRes).toEqual({ ok: true, value: row.expected_month });
    }

    expect(getIsoWeekMonth("2026-W53")).toEqual({ ok: true, value: "2026-12" });
    expect(isoWeekDiff("2026-W53", "2027-W01")).toEqual({ ok: true, value: 1 });
    expect(isoWeekDiff("2026-W53", "2027-W02")).toEqual({ ok: true, value: 2 });

    const badDates = ["2026-02-30", "2026-13-01", "not-a-date", "2026-00-10"];
    for (const bad of badDates) {
      const res = toIsoWeekKey(bad);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_DATE_KEY");
      }
    }
  });

  it("maps cook counts strictly to Level 1-3 Mastery thresholds (3 cooks -> PRO_CARD)", () => {
    for (const expected of oracle.mastery_threshold_cases) {
      const actual = getMasteryProgress(expected.target_id, expected.cook_count);
      expect(actual).toEqual(expected);
    }

    const negativeClamped = getMasteryProgress("comp_clamp", -4);
    expect(negativeClamped).toEqual({
      target_id: "comp_clamp",
      cook_count: 0,
      level: 1,
      is_mastered: false,
      card_mode: "GUIDED_FULL",
      remaining_to_mastery: 3,
    });

    const mapped = computeMasteryMap({
      comp_a: 1,
      comp_b: 2,
      comp_c: 4,
    });
    expect(mapped.comp_a?.level).toBe(1);
    expect(mapped.comp_b?.level).toBe(2);
    expect(mapped.comp_c?.is_mastered).toBe(true);
    expect(mapped.comp_c?.card_mode).toBe("PRO_CARD");
  });

  it("reproduces multi-week streak, idempotency, monthly freeze auto-bridge, and gentle reset oracle", () => {
    let state: PrepStreakState = createInitialStreakState();
    let counts: Readonly<Record<string, number>> = {};
    let seen = new Set<string>();

    for (const step of oracle.retention_progression) {
      const session = step.session as BatchSessionRecord;
      const res = applyBatchSessionRetention(state, counts, seen, session);
      expect(res.ok).toBe(true);
      if (!res.ok) {
        throw new Error(res.error.message);
      }
      expect(res.value.streak_state).toEqual(step.streak_state);
      expect(res.value.mastery_counts).toEqual(step.mastery_counts);
      expect(computeMasteryMap(res.value.mastery_counts)).toEqual(step.mastery_progress);

      state = res.value.streak_state;
      counts = res.value.mastery_counts;
      seen = new Set(res.value.seen_session_ids);
    }
  });

  it("preserves prior month unused freeze across month transition and across ISO year rollover", () => {
    const crossInitial = oracle.cross_month_unused_freeze_case.initial as PrepStreakState;
    const crossRes = applyBatchSessionRetention(crossInitial, {}, new Set<string>(), {
      session_id: "sess_cross_month",
      completed_at_iso: "2026-12-02T16:00:00Z",
      iso_week_key: "2026-W49",
      completed_component_ids: ["comp_foul"],
    });
    expect(crossRes.ok).toBe(true);
    if (crossRes.ok) {
      expect(crossRes.value.streak_state).toEqual(oracle.cross_month_unused_freeze_case.after_w49);
    }

    const w52Seed: PrepStreakState = {
      current_streak_weeks: 2,
      longest_streak_weeks: 2,
      last_prep_week_key: "2026-W52",
      active_freeze_month: "2026-12",
      freezes_remaining_in_month: 0,
      last_freeze_used_week_key: "2026-W51",
      completed_prep_week_keys: ["2026-W52"],
    };
    const r1 = applyBatchSessionRetention(w52Seed, { comp_foul: 1 }, new Set<string>(), {
      session_id: "sess_06",
      completed_at_iso: "2026-12-30T12:00:00Z",
      iso_week_key: "2026-W53",
      completed_component_ids: ["comp_foul"],
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) {
      throw new Error(r1.error.message);
    }
    expect(r1.value.streak_state).toEqual(oracle.year_boundary_rollover_freeze.after_w53);

    const r2 = applyBatchSessionRetention(
      r1.value.streak_state,
      r1.value.mastery_counts,
      r1.value.seen_session_ids,
      {
        session_id: "sess_07",
        completed_at_iso: "2027-01-13T12:00:00Z",
        iso_week_key: "2027-W02",
        completed_component_ids: ["comp_foul"],
      },
    );
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.value.streak_state).toEqual(oracle.year_boundary_rollover_freeze.after_w02_2027);
      expect(r2.value.mastery_counts).toEqual(
        oracle.year_boundary_rollover_freeze.counts_after_w02,
      );
    }
  });

  it("resets gently on 2+ missed weeks, evaluates lookahead state, and masks counters under Zen Mode", () => {
    const preGap: PrepStreakState = {
      current_streak_weeks: 5,
      longest_streak_weeks: 5,
      last_prep_week_key: "2026-W44",
      active_freeze_month: "2026-10",
      freezes_remaining_in_month: 1,
      last_freeze_used_week_key: null,
      completed_prep_week_keys: ["2026-W40", "2026-W44"],
    };

    // Missed both W45 and W46 -> diff === 3 -> gentle reset even though freeze existed
    const afterDoubleGap = applyBatchSessionRetention(preGap, {}, new Set<string>(), {
      session_id: "sess_return",
      completed_at_iso: "2026-11-18T10:00:00Z",
      completed_component_ids: ["comp_baneh"],
    });
    expect(afterDoubleGap.ok).toBe(true);
    if (afterDoubleGap.ok) {
      expect(afterDoubleGap.value.streak_state.current_streak_weeks).toBe(1);
      expect(afterDoubleGap.value.streak_state.longest_streak_weeks).toBe(5);
      expect(afterDoubleGap.value.streak_state.freezes_remaining_in_month).toBe(1);
    }

    // Lookahead evaluation when idle across 1 missed week vs 2 missed weeks
    const lookahead1Missed = evaluateStreakAtDate(preGap, "2026-11-11T10:00:00Z"); // W46
    expect(lookahead1Missed.ok).toBe(true);
    if (lookahead1Missed.ok) {
      expect(lookahead1Missed.value.current_streak_weeks).toBe(5);
    }
    const lookahead2Missed = evaluateStreakAtDate(preGap, "2026-11-25T10:00:00Z"); // W48
    expect(lookahead2Missed.ok).toBe(true);
    if (lookahead2Missed.ok) {
      expect(lookahead2Missed.value.current_streak_weeks).toBe(0);
      expect(lookahead2Missed.value.longest_streak_weeks).toBe(5);
    }

    const baseProfile = oracle.starter_workspace.profile as unknown as UserProfile;
    const activeView = projectRetentionDisplay(
      preGap,
      { ...baseProfile, zen_mode_bool: false, mastery_counts: { comp_baneh: 3 } },
      "2026-11-04T10:00:00Z",
    );
    const zenView = projectRetentionDisplay(
      preGap,
      { ...baseProfile, zen_mode_bool: true, mastery_counts: { comp_baneh: 3 } },
      "2026-11-04T10:00:00Z",
    );
    expect(activeView.ok).toBe(true);
    expect(zenView.ok).toBe(true);
    if (activeView.ok && zenView.ok) {
      expect(activeView.value.hide_streak_counters).toBe(false);
      expect(activeView.value.visible_streak_weeks).toBe(5);
      expect(zenView.value.zen_mode).toBe(true);
      expect(zenView.value.hide_streak_counters).toBe(true);
      expect(zenView.value.visible_streak_weeks).toBeNull();
      expect(zenView.value.visible_freezes_remaining).toBeNull();
      expect(zenView.value.mastery_map.comp_baneh?.level).toBe(3);
    }
  });

  it("handles backdated completions chronologically, preserves idempotent month-rollover evaluation, and enforces strict ISO timestamps", () => {
    // Backdated completion bridging gap W46 -> [insert W47] -> W48 reclaims unused Nov freeze
    const afterW46 = applyBatchSessionRetention(createInitialStreakState(), {}, new Set<string>(), {
      session_id: "s_w46",
      completed_at_iso: "2026-11-11T10:00:00Z",
      completed_component_ids: ["comp_baneh"],
    });
    expect(afterW46.ok).toBe(true);
    if (!afterW46.ok) {
      throw new Error(afterW46.error.message);
    }
    const afterW48 = applyBatchSessionRetention(
      afterW46.value.streak_state,
      afterW46.value.mastery_counts,
      afterW46.value.seen_session_ids,
      {
        session_id: "s_w48",
        completed_at_iso: "2026-11-25T10:00:00Z",
        completed_component_ids: ["comp_baneh"],
      },
    );
    expect(afterW48.ok).toBe(true);
    if (!afterW48.ok) {
      throw new Error(afterW48.error.message);
    }
    expect(afterW48.value.streak_state.freezes_remaining_in_month).toBe(0);

    const backdatedW47 = applyBatchSessionRetention(
      afterW48.value.streak_state,
      afterW48.value.mastery_counts,
      afterW48.value.seen_session_ids,
      {
        session_id: "s_w47_backdate",
        completed_at_iso: "2026-11-18T10:00:00Z",
        completed_component_ids: ["comp_baneh"],
      },
    );
    expect(backdatedW47.ok).toBe(true);
    if (backdatedW47.ok) {
      expect(backdatedW47.value.streak_state.current_streak_weeks).toBe(3);
      expect(backdatedW47.value.streak_state.freezes_remaining_in_month).toBe(1);
      expect(backdatedW47.value.streak_state.last_freeze_used_week_key).toBeNull();
      expect(backdatedW47.value.mastery_counts.comp_baneh).toBe(3);
    }

    // Repeated evaluateStreakAtDate across Dec rollover from W47 (diff === 2, Nov unused freeze) is idempotent
    const w47State: PrepStreakState = {
      current_streak_weeks: 2,
      longest_streak_weeks: 2,
      last_prep_week_key: "2026-W47",
      active_freeze_month: "2026-11",
      freezes_remaining_in_month: 1,
      last_freeze_used_week_key: null,
      completed_prep_week_keys: ["2026-W46", "2026-W47"],
    };
    const eval1 = evaluateStreakAtDate(w47State, "2026-12-03T10:00:00Z");
    expect(eval1.ok).toBe(true);
    if (eval1.ok) {
      const eval2 = evaluateStreakAtDate(eval1.value, "2026-12-03T10:00:00Z");
      expect(eval2).toEqual(eval1);
      expect(eval1.value.current_streak_weeks).toBe(2);
      const nextCook = applyBatchSessionRetention(eval1.value, {}, new Set<string>(), {
        session_id: "s_w49_after_eval",
        completed_at_iso: "2026-12-03T12:00:00Z",
        completed_component_ids: ["comp_foul"],
      });
      expect(nextCook.ok).toBe(true);
      if (nextCook.ok) {
        expect(nextCook.value.streak_state.current_streak_weeks).toBe(3);
        expect(nextCook.value.streak_state.freezes_remaining_in_month).toBe(1);
      }
    }

    // Timezone offset converts to UTC calendar day & malformed trailing timestamps are rejected
    expect(toIsoWeekKey("2026-11-30T00:30:00+02:00")).toEqual({ ok: true, value: "2026-W48" });
    expect(toCalendarMonthKey("2026-11-30T00:30:00+02:00")).toEqual({ ok: true, value: "2026-11" });
    expect(toIsoWeekKey("2026-11-28Tgarbage").ok).toBe(false);
    expect(isoWeekDiff("2026-W48", "2027-W53").ok).toBe(false);
  });
});
