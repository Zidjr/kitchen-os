#!/usr/bin/env bash
set -euo pipefail

echo "pwd: $(pwd)"
echo "node: $(node -v)"
echo "pnpm: $(pnpm -v)"
echo "jq: $(jq --version)"

git status --short

pnpm -r typecheck
pnpm -r lint

if find packages -type f \( -name '*.test.ts' -o -name '*.spec.ts' \) 2>/dev/null | grep -q .; then
  pnpm test -- --run
else
  echo "Baseline check OK (no test files yet; pre-SLICE-01 RED phase)."
fi
