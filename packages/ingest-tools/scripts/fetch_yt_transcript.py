#!/usr/bin/env python3
"""Fetch or normalize clean recipe transcripts from YouTube URLs or offline VTT/text files."""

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

CUE_TIMING_RE = re.compile(
    r"^(?P<start>(?:\d{2}:)?\d{2}:\d{2}[.,]\d{3})\s+-->\s+(?P<end>(?:\d{2}:)?\d{2}:\d{2}[.,]\d{3})"
)


def extract_video_id(url_or_id: str) -> str:
    """Extract a canonical 11-char YouTube video ID from standard, short, or shorts URLs."""
    text = url_or_id.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", text):
        return text
    parsed = urlparse(text)
    host = (parsed.hostname or "").lower()
    if "youtu.be" in host:
        vid = parsed.path.lstrip("/").split("/")[0]
        if vid and re.fullmatch(r"[A-Za-z0-9_-]{11}", vid):
            return vid
    if "youtube.com" in host or "youtube-nocookie.com" in host:
        qs = parse_qs(parsed.query)
        if "v" in qs and qs["v"]:
            vid = qs["v"][0]
            if re.fullmatch(r"[A-Za-z0-9_-]{11}", vid):
                return vid
        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) >= 2 and parts[0] in {"shorts", "embed", "live"}:
            if re.fullmatch(r"[A-Za-z0-9_-]{11}", parts[1]):
                return parts[1]
    raise RuntimeError(f"Could not extract YouTube video ID from: {url_or_id}")


def _parse_vtt_seconds(timestamp: str) -> float:
    parts = timestamp.replace(",", ".").split(":")
    if len(parts) == 2:
        mins, secs = parts
        return float(mins) * 60.0 + float(secs)
    hours, mins, secs = parts
    return float(hours) * 3600.0 + float(mins) * 60.0 + float(secs)


def clean_vtt(raw_vtt: str) -> list[dict[str, Any]]:
    """Strip WebVTT formatting/tags, deduplicate lines, and preserve cue timestamps."""
    segments: list[dict[str, Any]] = []
    seen: set[str] = set()
    cur_start = 0.0
    cur_duration = 0.0
    for line in raw_vtt.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        cue_match = CUE_TIMING_RE.match(stripped)
        if cue_match:
            start_s = _parse_vtt_seconds(cue_match.group("start"))
            end_s = _parse_vtt_seconds(cue_match.group("end"))
            cur_start = round(start_s, 3)
            cur_duration = round(max(0.0, end_s - start_s), 3)
            continue
        if stripped.isdigit():
            continue
        plain = " ".join(re.sub(r"<[^>]+>", "", stripped).split())
        if plain and plain not in seen:
            seen.add(plain)
            segments.append({"text": plain, "start": cur_start, "duration": cur_duration})
    return segments


def _read_text_input(path: Path) -> str:
    if str(path) == "-":
        return sys.stdin.read()
    if not path.exists():
        raise RuntimeError(f"Transcript input file not found: {path}")
    return path.read_text(encoding="utf-8", errors="replace")


def load_transcript_file(path: Path) -> list[dict[str, Any]]:
    raw = _read_text_input(path).strip()
    if not raw:
        return []
    if path.suffix.lower() == ".json":
        try:
            decoded = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise RuntimeError(f"Malformed JSON in transcript file '{path}': {exc}") from exc
        raw_segments = decoded.get("segments", decoded) if isinstance(decoded, dict) else decoded
        if isinstance(raw_segments, list):
            segments: list[dict[str, Any]] = []
            for entry in raw_segments:
                if isinstance(entry, str) and entry.strip():
                    segments.append({"text": " ".join(entry.split()), "start": 0.0, "duration": 0.0})
                elif isinstance(entry, dict) and str(entry.get("text", "")).strip():
                    segments.append(
                        {
                            "text": " ".join(str(entry["text"]).split()),
                            "start": float(entry.get("start", 0.0)),
                            "duration": float(entry.get("duration", 0.0)),
                        }
                    )
            return segments
    segments = []
    seen: set[str] = set()
    for line in raw.splitlines():
        clean = " ".join(line.split())
        if clean and clean not in seen:
            seen.add(clean)
            segments.append({"text": clean, "start": 0.0, "duration": 0.0})
    return segments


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
        description="Fetch clean text transcripts from YouTube cooking videos or offline subtitle files."
    )
    parser.add_argument(
        "url",
        nargs="?",
        help="YouTube URL or 11-character video ID (required unless --vtt or --transcript-file is provided)",
    )
    parser.add_argument(
        "--vtt",
        type=Path,
        help="Offline WebVTT (.vtt) subtitle file path or '-' for stdin",
    )
    parser.add_argument(
        "--transcript-file",
        type=Path,
        help="Offline plain-text or JSON transcript file path or '-' for stdin",
    )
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
        if args.vtt is not None:
            raw_vtt = _read_text_input(args.vtt)
            segments = clean_vtt(raw_vtt)
            video_id = (
                extract_video_id(args.url)
                if args.url
                else ("stdin_vtt" if str(args.vtt) == "-" else args.vtt.stem)
            )
            source = "vtt_file"
        elif args.transcript_file is not None:
            segments = load_transcript_file(args.transcript_file)
            video_id = (
                extract_video_id(args.url)
                if args.url
                else (
                    "stdin_transcript"
                    if str(args.transcript_file) == "-"
                    else args.transcript_file.stem
                )
            )
            source = "transcript_file"
        else:
            if not args.url:
                raise RuntimeError(
                    "Provide a YouTube URL/video ID, or pass --vtt <file> / --transcript-file <file>."
                )
            video_id = extract_video_id(args.url)
            api_segments = fetch_via_api(video_id, langs)
            if api_segments is not None:
                segments = api_segments
                source = "youtube_transcript_api"
            else:
                ytdlp_segments = fetch_via_yt_dlp(video_id, langs)
                if ytdlp_segments is not None:
                    segments = ytdlp_segments
                    source = "yt_dlp"
                else:
                    raise RuntimeError(
                        "Neither 'youtube-transcript-api' nor 'yt-dlp' is installed. "
                        "Install one (e.g. pip install youtube-transcript-api) or pass --vtt / --transcript-file."
                    )
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    body = " ".join(s["text"].strip() for s in segments if s["text"].strip())
    truncated = len(body) > args.max_chars
    if args.format == "json":
        print(
            json.dumps(
                {
                    "video_id": video_id,
                    "source": source,
                    "truncated": truncated,
                    "segments": segments,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
    else:
        print(body[: args.max_chars])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
