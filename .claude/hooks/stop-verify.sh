#!/usr/bin/env bash
set -uo pipefail

INPUT=$(cat)
IS_AGY=false
if jq -e 'has("continuationActive") or has("executionNum") or .hookEventName == "Stop"' >/dev/null 2>&1 <<< "$INPUT"; then
  IS_AGY=true
fi

# Infinite-loop guard across both Claude Code and Antigravity Stop payloads
STOP_ACTIVE=$(jq -r '.stop_hook_active // false' 2>/dev/null <<< "$INPUT" || echo "false")
CONT_ACTIVE=$(jq -r '.continuationActive // false' 2>/dev/null <<< "$INPUT" || echo "false")
if [ "$STOP_ACTIVE" = "true" ] || [ "$CONT_ACTIVE" = "true" ]; then
  [ "$IS_AGY" = "true" ] && echo '{}'
  exit 0
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${CLAUDE_PROJECT_DIR:-$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || pwd)}"
cd "$REPO_ROOT" || exit 0

STATUS=0
if find packages -type f \( -name '*.test.ts' -o -name '*.spec.ts' \) 2>/dev/null | grep -q .; then
  OUTPUT=$(pnpm -r typecheck 2>&1 && pnpm -r lint 2>&1 && pnpm test -- --run 2>&1) || STATUS=$?
else
  OUTPUT=$(pnpm -r typecheck 2>&1 && pnpm -r lint 2>&1) || STATUS=$?
fi

if [ "$STATUS" -ne 0 ]; then
  TAIL_OUT=$(printf '%s\n' "$OUTPUT" | tail -n 50)
  DECISION="block"
  if [ "$IS_AGY" = "true" ]; then
    DECISION="continue"
  fi
  jq -n --arg decision "$DECISION" --arg reason "Verification failed. Fix these errors without weakening tests or editing fixtures/:

$TAIL_OUT" '{decision: $decision, reason: $reason}'
  exit 0
fi

if [ "$IS_AGY" = "true" ]; then
  echo '{}'
fi
exit 0
