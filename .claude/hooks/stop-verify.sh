#!/usr/bin/env bash
set -uo pipefail
INPUT=$(cat)

# Mandatory infinite-loop guard: allow exit if Stop hook already forced a continuation
if [ "$(echo "$INPUT" | jq -r '.stop_hook_active // false')" = "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

if find packages -type f \( -name '*.test.ts' -o -name '*.spec.ts' \) 2>/dev/null | grep -q .; then
  OUTPUT=$(pnpm -r typecheck 2>&1 && pnpm -r lint 2>&1 && pnpm test -- --run 2>&1)
else
  OUTPUT=$(pnpm -r typecheck 2>&1 && pnpm -r lint 2>&1)
fi
STATUS=$?

if [ $STATUS -ne 0 ]; then
  TAIL_OUT=$(echo "$OUTPUT" | tail -n 50)
  jq -n --arg reason "Verification failed. Fix these errors without weakening tests or editing fixtures/:

$TAIL_OUT" '{decision: "block", reason: $reason}'
  exit 0
fi

exit 0
