#!/usr/bin/env bash
set -euo pipefail

echo "pwd: $(pwd)"
echo "node: $(node -v)"
echo "pnpm: $(pnpm -v)"
echo "python3: $(python3 --version 2>&1)"
echo "jq: $(jq --version)"

git status --short

pnpm -r typecheck
pnpm -r lint

if find packages -type f \( -name '*.test.ts' -o -name '*.spec.ts' \) 2>/dev/null | grep -q .; then
  pnpm test -- --run
else
  echo "Baseline check OK (no test files yet)."
fi
