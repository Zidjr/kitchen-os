#!/usr/bin/env python3
"""Minimal TOC and selective section extractor for PDF and EPUB cookbooks."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def parse_page_range(spec: str, total_pages: int) -> list[int]:
    """Parse 1-based inclusive range expressions like '12-18,22' into 0-based indices."""
    indices: list[int] = []
    for part in spec.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            start_s, end_s = token.split("-", 1)
            start = max(1, int(start_s))
            end = min(total_pages, int(end_s))
            indices.extend(range(start - 1, end))
        else:
            page = int(token)
            if 1 <= page <= total_pages:
                indices.append(page - 1)
    return sorted(set(indices))


def open_pdf(path: Path) -> Any:
    try:
        import pymupdf  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "Missing optional dependency 'pymupdf' for PDF files. Install with: pip install pymupdf"
        ) from exc
    return pymupdf.open(str(path))


def open_epub(path: Path) -> tuple[Any, Any]:
    try:
        import ebooklib  # type: ignore[import-not-found]
        from ebooklib import epub  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "Missing optional dependency 'ebooklib' for EPUB files. Install with: pip install ebooklib beautifulsoup4"
        ) from exc
    return ebooklib, epub.read_epub(str(path))


def strip_html(raw: bytes) -> str:
    try:
        from bs4 import BeautifulSoup  # type: ignore[import-not-found]

        return BeautifulSoup(raw, "html.parser").get_text("\n", strip=True)
    except ImportError:
        import re

        text = raw.decode("utf-8", errors="replace")
        return re.sub(r"<[^>]+>", " ", text).strip()


def cmd_toc(path: Path, limit: int) -> dict[str, Any]:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        doc = open_pdf(path)
        toc = [
            {"level": lvl, "title": title, "page": page}
            for lvl, title, page in doc.get_toc(simple=True)[:limit]
        ]
        return {"format": "pdf", "total_pages": len(doc), "toc": toc}
    if suffix == ".epub":
        ebooklib, book = open_epub(path)
        items = [
            {"index": i, "id": item.get_id(), "href": item.get_name()}
            for i, item in enumerate(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))
        ][:limit]
        return {"format": "epub", "sections": items}
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def cmd_search(path: Path, keywords: list[str], max_hits: int) -> dict[str, Any]:
    suffix = path.suffix.lower()
    needles = [k.strip().lower() for k in keywords if k.strip()]
    hits: list[dict[str, Any]] = []
    if suffix == ".pdf":
        doc = open_pdf(path)
        for idx in range(len(doc)):
            text = doc[idx].get_text("text")
            low = text.lower()
            matched = [n for n in needles if n in low]
            if matched:
                snippet = " ".join(text.split())[:220]
                hits.append({"page": idx + 1, "matched": matched, "snippet": snippet})
                if len(hits) >= max_hits:
                    break
        return {"format": "pdf", "hits": hits}
    if suffix == ".epub":
        ebooklib, book = open_epub(path)
        for i, item in enumerate(book.get_items_of_type(ebooklib.ITEM_DOCUMENT)):
            text = strip_html(item.get_content())
            low = text.lower()
            matched = [n for n in needles if n in low]
            if matched:
                snippet = " ".join(text.split())[:220]
                hits.append({"section": i, "id": item.get_id(), "matched": matched, "snippet": snippet})
                if len(hits) >= max_hits:
                    break
        return {"format": "epub", "hits": hits}
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def cmd_extract(path: Path, pages: str | None, sections: str | None, max_chars: int) -> dict[str, Any]:
    suffix = path.suffix.lower()
    chunks: list[dict[str, Any]] = []
    remaining = max_chars
    if suffix == ".pdf":
        doc = open_pdf(path)
        target = parse_page_range(pages or "1-3", len(doc))
        for idx in target:
            if remaining <= 0:
                break
            text = doc[idx].get_text("text")[:remaining]
            remaining -= len(text)
            chunks.append({"page": idx + 1, "text": text})
        return {"format": "pdf", "truncated": remaining <= 0, "chunks": chunks}
    if suffix == ".epub":
        ebooklib, book = open_epub(path)
        docs = list(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))
        wanted = (
            {s.strip() for s in sections.split(",") if s.strip()} if sections else {"0"}
        )
        for i, item in enumerate(docs):
            if str(i) not in wanted and item.get_id() not in wanted:
                continue
            if remaining <= 0:
                break
            text = strip_html(item.get_content())[:remaining]
            remaining -= len(text)
            chunks.append({"section": i, "id": item.get_id(), "text": text})
        return {"format": "epub", "truncated": remaining <= 0, "chunks": chunks}
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Inspect PDF/EPUB cookbooks selectively without flooding agent context."
    )
    parser.add_argument("book", type=Path, help="Path to local .pdf or .epub cookbook")
    sub = parser.add_subparsers(dest="command", required=True)

    p_toc = sub.add_parser("toc", help="Print table of contents or EPUB section manifest")
    p_toc.add_argument("--limit", type=int, default=60, help="Maximum TOC entries to output")

    p_search = sub.add_parser("search", help="Find pages/sections matching comma-separated keywords")
    p_search.add_argument("--query", required=True, help="Comma-separated search terms")
    p_search.add_argument("--max-hits", type=int, default=20, help="Maximum matching hits")

    p_ext = sub.add_parser("extract", help="Extract bounded text from specific pages or EPUB sections")
    p_ext.add_argument("--pages", help="1-based PDF page range, e.g. '42-48,55'")
    p_ext.add_argument("--sections", help="Comma-separated EPUB section indices or IDs")
    p_ext.add_argument("--max-chars", type=int, default=8000, help="Hard character cap")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if not args.book.exists():
        print(f"ERROR: Cookbook file not found: {args.book}", file=sys.stderr)
        return 1
    try:
        if args.command == "toc":
            payload = cmd_toc(args.book, args.limit)
        elif args.command == "search":
            payload = cmd_search(args.book, args.query.split(","), args.max_hits)
        else:
            payload = cmd_extract(args.book, args.pages, args.sections, args.max_chars)
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
