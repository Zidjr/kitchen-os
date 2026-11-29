#!/usr/bin/env bash
set -uo pipefail

INPUT=$(cat)
IS_AGY=false
if jq -e '.toolCall != null or .hookEventName != null' >/dev/null 2>&1 <<< "$INPUT"; then
  IS_AGY=true
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="${CLAUDE_PROJECT_DIR:-$(jq -r '.workspacePaths[0] // .cwd // empty' 2>/dev/null <<< "$INPUT")}"
if [ -z "$REPO_ROOT" ]; then
  REPO_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || pwd)"
fi

deny() {
  local reason="$1"
  if [ "$IS_AGY" = "true" ]; then
    jq -n --arg reason "$reason" '{decision: "deny", reason: $reason}'
    exit 0
  fi
  printf '%s\n' "$reason" >&2
  exit 2
}

allow() {
  if [ "$IS_AGY" = "true" ]; then
    jq -n '{decision: "allow"}'
  fi
  exit 0
}

if [ "$IS_AGY" = "true" ]; then
  TOOL_NAME=$(jq -r '.toolCall.name // empty' <<< "$INPUT")
else
  TOOL_NAME=$(jq -r '.tool_name // empty' <<< "$INPUT")
fi

case "$TOOL_NAME" in
  Edit|Write|MultiEdit|write_to_file|replace_file_content|multi_replace_file_content|write_file|edit_file)
    if [ "$IS_AGY" = "true" ]; then
      FILE_PATH=$(jq -r '.toolCall.args.Path // .toolCall.args.TargetFile // .toolCall.args.path // .toolCall.args.file_path // empty' <<< "$INPUT")
    else
      FILE_PATH=$(jq -r '.tool_input.file_path // empty' <<< "$INPUT")
    fi
    REL_PATH="${FILE_PATH#"$REPO_ROOT"/}"
    REL_PATH="${REL_PATH#./}"
    case "$REL_PATH" in
      fixtures/*|*/fixtures/*|packages/*/generated/*|*/packages/*/generated/*|.env|.env.*|*/.env|*/.env.*)
        deny "BLOCKED: '$REL_PATH' is protected/immutable. Never edit fixtures, generated code, or .env files."
        ;;
    esac
    ;;
  Bash|run_command)
    if [ "$IS_AGY" = "true" ]; then
      CMD=$(jq -r '.toolCall.args.CommandLine // .toolCall.args.command // empty' <<< "$INPUT")
    else
      CMD=$(jq -r '.tool_input.command // empty' <<< "$INPUT")
    fi
    if printf '%s\n' "$CMD" | grep -qE '(^|[[:space:];|&])rm[[:space:]]+.*(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r)|(^|[[:space:];|&])rm[[:space:]]+(-r|--recursive)[[:space:]]+(-f|--force)|git[[:space:]]+push[[:space:]].*(--force|-f\b)|git[[:space:]]+reset[[:space:]]+--hard'; then
      deny "BLOCKED: Destructive shell command detected ('$CMD'). Use safe targeted commands or ask the user."
    fi
    if printf '%s\n' "$CMD" | grep -qE '(>[[:space:]]*|>>[[:space:]]*|tee[[:space:]]+|sed[[:space:]]+-i|perl[[:space:]]+-i|mv[[:space:]]+|cp[[:space:]]+|rm[[:space:]]+|touch[[:space:]]+|truncate[[:space:]]+|chmod[[:space:]]+)[^;&|]*(fixtures/|packages/[^/]+/generated/|\.env)'; then
      deny "BLOCKED: Shell mutation targeting immutable fixtures/, generated/, or .env is forbidden."
    fi
    ;;
esac

allow
