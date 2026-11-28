#!/usr/bin/env bash
set -uo pipefail

INPUT=$(cat)
IS_AGY=false
if jq -e '.toolCall != null or .hookEventName != null' >/dev/null 2>&1 <<< "$INPUT"; then
  IS_AGY=true
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${CLAUDE_PROJECT_DIR:-$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || pwd)}"
cd "$REPO_ROOT" || {
  [ "$IS_AGY" = "true" ] && echo '{}'
  exit 0
}

if [ "$IS_AGY" = "true" ]; then
  FILE_PATH=$(jq -r '.toolCall.args.Path // .toolCall.args.TargetFile // .toolCall.args.path // .toolCall.args.file_path // empty' <<< "$INPUT")
else
  FILE_PATH=$(jq -r '.tool_input.file_path // empty' <<< "$INPUT")
fi

if [ -n "$FILE_PATH" ]; then
  REL_PATH="${FILE_PATH#"$REPO_ROOT"/}"
  REL_PATH="${REL_PATH#./}"
  case "$REL_PATH" in
    fixtures/*|*/fixtures/*|packages/*/generated/*|*/packages/*/generated/*|.env|.env.*|.git/*)
      ;;
    *)
      if [ -f "$FILE_PATH" ]; then
        if [ -x "$REPO_ROOT/node_modules/.bin/prettier" ]; then
          "$REPO_ROOT/node_modules/.bin/prettier" --write --ignore-unknown "$FILE_PATH" >/dev/null 2>&1 || true
        elif command -v npx >/dev/null 2>&1; then
          npx --no-install prettier --write --ignore-unknown "$FILE_PATH" >/dev/null 2>&1 || true
        fi
      fi
      ;;
  esac
fi

if [ "$IS_AGY" = "true" ]; then
  echo '{}'
fi
exit 0
