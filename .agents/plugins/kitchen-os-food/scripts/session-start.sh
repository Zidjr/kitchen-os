#!/usr/bin/env bash
set -uo pipefail

INPUT=$(cat)
MSG="POST-COMPACT INVARIANTS: Re-read .harness/PROGRESS.md and active specs/<SLICE-ID>/SPEC.md. Never edit fixtures/. Run pnpm -r typecheck before stopping."

if jq -e '.conversationId != null or .workspacePaths != null or .hookEventName != null' >/dev/null 2>&1 <<< "$INPUT"; then
  jq -n --arg msg "$MSG" '{injectSteps: [{systemMessage: {systemMessage: $msg}}]}'
  exit 0
fi

printf '%s\n' "$MSG"
exit 0
