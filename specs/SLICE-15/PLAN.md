# SLICE-15 Implementation Plan

## 1. Files to Create / Modify
1. `packages/ui-app/src/state/cookCockpitModel.ts`:
   - Pure deterministic helpers for formatting `MM:SS` countdowns, computing clockwise SVG ring progress (`strokeDashoffset`), resolving single-hotplate heat-dial badges and bilingual "What to Look For" sensory doneness cues, and aggregating/scaling wave ingredients by serving multiplier (`1x | 2x | 4x`).
2. `packages/ui-app/src/views/BatchModeView.tsx` & `BatchModeView.module.css`:
   - Integrate the Wake-Locked Cook & Batch Cockpit stage above the preserved interleaved wave timeline & portability panel:
     - `320px minmax(0, 1fr)` desktop grid with persistent left tap-to-strike scaled ingredient rail + active burner HUD.
     - Active Step Stage (`20px` EN / `22px` AR) with inline scaled gram pills, tap-to-start inline timer chip, single-hotplate heat-dial pill, collapsible "What to Look For" sensory drawer, `Guided | Pro` density override pill, `Pro` Chef's Ticket view, and `88px` thumb-zone Prev (`64x56px` mirrored) + `56px` 3D Pushable Next/Done CTA bar.
     - Clockwise SVG Floating Burner Timer HUD with `▶/⏸/↺` controls and `timerBell` expiry chime.
3. `packages/ui-app/src/views/cook-batch-cockpit.test.tsx` & `cook-batch-cockpit.spec.ts`:
   - Verify pure `cookCockpitModel` logic, inline scaled gram multiplier (`1x -> 2x`), tap-to-start burner timer HUD (`▶/⏸/↺`), collapsible sensory doneness drawer, `Guided | Pro` toggle, tap-to-strike ingredient rail, and AR RTL layout.

## 2. Verification Plan
- `npm run typecheck`
- `npm run lint`
- `npm test --workspace=ui-app`
