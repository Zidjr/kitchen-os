# SPEC: <SLICE-ID> <Slice Title>

- **Status:** Draft | Approved
- **Target Packages:** `packages/<pkg-name>`
- **Feature Ledger ID:** `.harness/feature_list.json` -> `"id": "<SLICE-ID>"`

## 1. Outcome & Rationale

<2-3 sentences stating the observable capability, falsifiable goal, and architectural boundary.>

## 2. Data Contracts & DTOs

- Reference existing types in `packages/food-core/src/types.ts` or list additive DTO changes approved under `ASK FIRST`.
- State typed error cases (`DomainErrorCode`) — zero silent `NaN`/`Infinity` propagation.

## 3. EARS / Given-When-Then Acceptance Criteria

1. **<Requirement Name>:**
   - **Given** <initial loadout/schedule/state>
   - **When** <pure call / adapter operation / UI event>
   - **Then** <exact deterministic output within tolerance or state transition>

## 4. Hard Invariants

- Hardware gate (`no_oven`, `no_microwave`, explicit `Workaround` check)
- Runtime / tolerance bounds (`absTol = 1e-6`, `<200ms` solver cap where applicable)
- Layering rule (`ui-app -> food-core, storage-local`; `food-core -> zero deps`)

## 5. Explicit Non-Goals

- Exclude manual calorie/barcode diaries, gram-level pantry tracking, moralized Health Scores, retailer checkout APIs, punitive HP loss, public leaderboards, and adjacent slice features.

## 6. Verification Command

- Oracle check: `<exact command from .harness/feature_list.json>`
- Full gate: `pnpm -r typecheck && pnpm -r lint && pnpm test -- --run`
