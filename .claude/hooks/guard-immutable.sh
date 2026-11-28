#!/usr/bin/env bash
set -uo pipefail

INPUT=$(cat)
TOOL_NAME=$(echo "$INPUT" | jq -r '.tool_name // empty')

if [ "$TOOL_NAME" = "Edit" ] || [ "$TOOL_NAME" = "Write" ]; then
  FILE_PATH=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')
  if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
    FILE_PATH="${FILE_PATH#"$CLAUDE_PROJECT_DIR"/}"
  fi
  case "$FILE_PATH" in
    fixtures/*|*/fixtures/*|packages/*/generated/*|*/packages/*/generated/*|.env|.env.*|*/.env|*/.env.*)
      echo "BLOCKED: '$FILE_PATH' is protected/immutable. Never edit fixtures, generated code, or .env files." >&2
      exit 2
      ;;
  esac
fi

if [ "$TOOL_NAME" = "Bash" ]; then
  CMD=$(echo "$INPUT" | jq -r '.tool_input.command // empty')
  if echo "$CMD" | grep -qE '(^|[[:space:];|&])rm[[:space:]]+-[a-zA-Z]*r[a-zA-Z]*f|(^|[[:space:];|&])rm[[:space:]]+-[a-zA-Z]*f[a-zA-Z]*r|git[[:space:]]+push[[:space:]].*(--force|-f\b)|git[[:space:]]+reset[[:space:]]+--hard'; then
    echo "BLOCKED: Destructive shell command detected ('$CMD'). Use safe targeted commands or ask the Architect." >&2
    exit 2
  fi
  if echo "$CMD" | grep -qE '(>[[:space:]]*|>>[[:space:]]*|tee[[:space:]]+|sed[[:space:]]+-i|perl[[:space:]]+-i|mv[[:space:]]+|cp[[:space:]]+|rm[[:space:]]+|touch[[:space:]]+|truncate[[:space:]]+|chmod[[:space:]]+)[^;&|]*(fixtures/|\.env)'; then
    echo "BLOCKED: Shell mutation targeting immutable fixtures/ or .env is forbidden." >&2
    exit 2
  fi
fi

exit 0
