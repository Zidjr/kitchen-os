#!/usr/bin/env python3
"""Thin wrapper delegating to canonical packages/ingest-tools/scripts/fetch_yt_transcript.py."""

from __future__ import annotations

from pathlib import Path
import runpy
import sys

TARGET = Path(__file__).resolve().parents[6] / "packages" / "ingest-tools" / "scripts" / "fetch_yt_transcript.py"

if __name__ == "__main__":
    if not TARGET.exists():
        print(f"ERROR: Canonical script not found: {TARGET}", file=sys.stderr)
        raise SystemExit(1)
    runpy.run_path(str(TARGET), run_name="__main__")
