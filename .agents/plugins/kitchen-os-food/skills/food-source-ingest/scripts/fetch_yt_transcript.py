#!/usr/bin/env python3
"""Fetch clean recipe transcripts from YouTube URLs via youtube-transcript-api or yt-dlp."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse


def extract_video_id(url_or_id: str) -> str:
    """Extract a canonical 11-char YouTube video ID from standard, short, or shorts URLs."""
    text = url_or_id.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", text):
        return text
    parsed = urlparse(text)
    host = (parsed.hostname or "").lower()
    if "youtu.be" in host:
        vid = parsed.path.lstrip("/").split("/")[0]
        if vid:
            return vid
    qs = parse_qs(parsed.query)
    if "v" in qs and qs["v"]:
        return qs["v"][0]
    parts = [p for p in parsed.path.split("/") if p]
    if len(parts) >= 2 and parts[0] in {"shorts", "embed", "live"}:
        return parts[1]
    raise RuntimeError(f"Could not extract YouTube video ID from: {url_or_id}")


def fetch_via_api(video_id: str, langs: list[str]) -> list[dict[str, Any]] | None:
    try:
        from youtube_transcript_api import YouTubeTranscriptApi  # type: ignore[import-not-found]
    except ImportError:
        return None
    api = YouTubeTranscriptApi()
    if hasattr(api, "fetch"):
        fetched = api.fetch(video_id, languages=langs)
        return [
            {
                "text": getattr(s, "text", ""),
                "start": float(getattr(s, "start", 0.0)),
                "duration": float(getattr(s, "duration", 0.0)),
            }
            for s in fetched
        ]
    raw = YouTubeTranscriptApi.get_transcript(video_id, languages=langs)  # type: ignore[attr-defined]
    return [
        {
            "text": str(s.get("text", "")),
            "start": float(s.get("start", 0.0)),
            "duration": float(s.get("duration", 0.0)),
        }
        for s in raw
    ]


def clean_vtt(raw_vtt: str) -> list[dict[str, Any]]:
    segments: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line in raw_vtt.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        if "-->" in stripped or stripped.isdigit():
            continue
        plain = re.sub(r"<[^>]+>", "", stripped)
        if plain and plain not in seen:
            seen.add(plain)
            segments.append({"text": plain, "start": 0.0, "duration": 0.0})
    return segments


def fetch_via_yt_dlp(video_id: str, langs: list[str]) -> list[dict[str, Any]] | None:
    exe = shutil.which("yt-dlp")
    if not exe:
        return None
    url = f"https://www.youtube.com/watch?v={video_id}"
    with tempfile.TemporaryDirectory() as tmpdir:
        out_tpl = str(Path(tmpdir) / "%(id)s.%(ext)s")
        cmd = [
            exe,
            "--skip-download",
            "--write-auto-subs",
            "--write-subs",
            "--sub-langs",
            ",".join(langs),
            "--sub-format",
            "vtt",
            "-o",
            out_tpl,
            url,
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        if proc.returncode != 0:
            raise RuntimeError(f"yt-dlp failed: {proc.stderr.strip() or proc.stdout.strip()}")
        vtts = sorted(Path(tmpdir).glob("*.vtt"))
        if not vtts:
            raise RuntimeError("yt-dlp completed without producing subtitle files.")
        return clean_vtt(vtts[0].read_text(encoding="utf-8", errors="replace"))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Fetch clean text transcripts from YouTube cooking videos."
    )
    parser.add_argument("url", help="YouTube URL or 11-character video ID")
    parser.add_argument(
        "--langs",
        default="en,ar",
        help="Comma-separated preferred subtitle language codes (default: en,ar)",
    )
    parser.add_argument(
        "--format",
        choices=("text", "json"),
        default="text",
        help="Output format (default: text)",
    )
    parser.add_argument(
        "--max-chars",
        type=int,
        default=12000,
        help="Hard output character cap for text mode (default: 12000)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    langs = [lang.strip() for lang in args.langs.split(",") if lang.strip()]
    try:
        video_id = extract_video_id(args.url)
        segments = fetch_via_api(video_id, langs)
        if segments is None:
            segments = fetch_via_yt_dlp(video_id, langs)
        if segments is None:
            raise RuntimeError(
                "Neither 'youtube-transcript-api' nor 'yt-dlp' is installed. "
                "Install one (e.g. pip install youtube-transcript-api) or paste transcript text manually."
            )
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    if args.format == "json":
        print(json.dumps({"video_id": video_id, "segments": segments}, ensure_ascii=False, indent=2))
    else:
        body = " ".join(s["text"].strip() for s in segments if s["text"].strip())
        print(body[: args.max_chars])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
