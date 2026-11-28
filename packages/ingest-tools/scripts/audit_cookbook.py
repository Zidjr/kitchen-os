#!/usr/bin/env python3
"""Selective TOC, search, and text extractor for PDF and EPUB cookbooks."""

from __future__ import annotations

import argparse
from html.parser import HTMLParser
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import Any
import xml.etree.ElementTree as ET


class _TextHTMLParser(HTMLParser):
    """Stdlib HTML-to-text extractor ignoring style/script tags."""

    def __init__(self) -> None:
        super().__init__()
        self._skip_depth = 0
        self._parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() in {"script", "style"}:
            self._skip_depth += 1

    def handle_endtag(self, tag: str) -> None:
        lower = tag.lower()
        if lower in {"script", "style"} and self._skip_depth > 0:
            self._skip_depth -= 1
        elif lower in {"p", "div", "h1", "h2", "h3", "h4", "li", "br", "tr"}:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0:
            stripped = data.strip()
            if stripped:
                self._parts.append(stripped + " ")

    def get_text(self) -> str:
        raw = "".join(self._parts)
        lines = [" ".join(line.split()) for line in raw.splitlines()]
        return "\n".join(line for line in lines if line)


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


def detect_glyph_distortion(text: str) -> tuple[bool, str | None]:
    """Flag custom PDF font glyph distortion (control chars, PUA glyphs, or U+FFFD)."""
    bad_count = 0
    for ch in text:
        code = ord(ch)
        is_c0_control = code < 32 and ch not in ("\t", "\n", "\r")
        is_pua = 0xE000 <= code <= 0xF8FF
        if is_c0_control or is_pua or ch == "\ufffd":
            bad_count += 1
    if bad_count == 0:
        return False, None
    return (
        True,
        f"Detected {bad_count} distorted/custom-glyph characters; verify macro numerals via 4*P + 4*C + 9*F ~= kcal.",
    )


def open_pdf(path: Path) -> Any:
    try:
        import pymupdf  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "Missing dependency 'pymupdf' for PDF files. Install with: pip install pymupdf"
        ) from exc
    return pymupdf.open(str(path))


def strip_html(raw: bytes) -> str:
    try:
        from bs4 import BeautifulSoup  # type: ignore[import-not-found]

        return BeautifulSoup(raw, "html.parser").get_text("\n", strip=True)
    except ImportError:
        parser = _TextHTMLParser()
        parser.feed(raw.decode("utf-8", errors="replace"))
        parser.close()
        return parser.get_text()


def _resolve_epub_zip_sections(path: Path) -> list[dict[str, Any]]:
    """Parse DRM-free EPUB spine/manifest entries using Python stdlib zipfile + XML."""
    sections: list[dict[str, Any]] = []
    with zipfile.ZipFile(path, "r") as zf:
        names = set(zf.namelist())
        opf_path: str | None = None
        if "META-INF/container.xml" in names:
            c_root = ET.fromstring(zf.read("META-INF/container.xml"))
            for elem in c_root.iter():
                if elem.tag.endswith("rootfile") and elem.attrib.get("full-path"):
                    opf_path = elem.attrib["full-path"]
                    break
        ordered_items: list[tuple[str, str]] = []
        if opf_path and opf_path in names:
            opf_dir = str(Path(opf_path).parent)
            opf_root = ET.fromstring(zf.read(opf_path))
            manifest: dict[str, tuple[str, str]] = {}
            spine_ids: list[str] = []
            for elem in opf_root.iter():
                if elem.tag.endswith("item") and "id" in elem.attrib and "href" in elem.attrib:
                    manifest[elem.attrib["id"]] = (
                        elem.attrib["href"],
                        elem.attrib.get("media-type", ""),
                    )
                elif elem.tag.endswith("itemref") and "idref" in elem.attrib:
                    spine_ids.append(elem.attrib["idref"])
            for item_id in spine_ids:
                if item_id not in manifest:
                    continue
                href, media = manifest[item_id]
                if "html" not in media and not href.lower().endswith((".xhtml", ".html", ".htm")):
                    continue
                full_href = href if opf_dir in {"", "."} else f"{opf_dir}/{href}"
                if full_href in names:
                    ordered_items.append((item_id, full_href))
        if not ordered_items:
            html_names = sorted(
                n for n in names if n.lower().endswith((".xhtml", ".html", ".htm"))
            )
            ordered_items = [(f"sec_{idx}", name) for idx, name in enumerate(html_names)]
        for idx, (item_id, href) in enumerate(ordered_items):
            sections.append(
                {
                    "index": idx,
                    "id": item_id,
                    "href": href,
                    "text": strip_html(zf.read(href)),
                }
            )
    return sections


def load_epub_sections(path: Path, require_optional_deps: bool) -> tuple[str, list[dict[str, Any]]]:
    try:
        import ebooklib  # type: ignore[import-not-found]
        from ebooklib import epub  # type: ignore[import-not-found]

        book = epub.read_epub(str(path))
        sections = [
            {
                "index": i,
                "id": item.get_id(),
                "href": item.get_name(),
                "text": strip_html(item.get_content()),
            }
            for i, item in enumerate(book.get_items_of_type(ebooklib.ITEM_DOCUMENT))
        ]
        return "ebooklib", sections
    except ImportError as exc:
        if require_optional_deps:
            raise RuntimeError(
                "Missing optional dependency 'ebooklib' for EPUB files. Install with: pip install ebooklib beautifulsoup4"
            ) from exc
        try:
            return "stdlib_zip", _resolve_epub_zip_sections(path)
        except (zipfile.BadZipFile, ET.ParseError, KeyError) as zip_exc:
            raise RuntimeError(f"Failed to parse EPUB archive '{path}': {zip_exc}") from zip_exc


def _pick_pdf_heading(text: str) -> str | None:
    for raw_line in text.splitlines():
        clean = " ".join(raw_line.split()).strip()
        if len(clean) < 4 or len(clean) > 90:
            continue
        has_bad, _ = detect_glyph_distortion(clean)
        if has_bad:
            continue
        if clean.upper() in {"INGREDIENTS", "INSTRUCTIONS", "OPTIONAL", "NUTRITION"}:
            continue
        if re.search(r"[A-Za-z]{3,}", clean):
            return clean
    return None


def scan_pdf_headings(doc: Any, limit: int) -> list[dict[str, Any]]:
    """Fallback heuristic heading scanner for outline-free PDFs."""
    scanned: list[dict[str, Any]] = []
    for idx in range(len(doc)):
        text = doc[idx].get_text("text")
        low = text.lower()
        if idx == 0 or "ingredients" in low or "instructions" in low or "welcome" in low:
            title = _pick_pdf_heading(text)
            if title:
                scanned.append({"level": 1, "title": title, "page": idx + 1})
                if len(scanned) >= limit:
                    break
    if not scanned:
        for idx in range(min(len(doc), limit)):
            title = _pick_pdf_heading(doc[idx].get_text("text"))
            if title:
                scanned.append({"level": 1, "title": title, "page": idx + 1})
    return scanned


def cmd_toc(path: Path, limit: int, require_optional_deps: bool) -> dict[str, Any]:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        doc = open_pdf(path)
        raw_toc = doc.get_toc(simple=True)[:limit]
        if raw_toc:
            toc = [{"level": lvl, "title": title, "page": page} for lvl, title, page in raw_toc]
            return {"format": "pdf", "total_pages": len(doc), "toc_source": "outline", "toc": toc}
        scanned = scan_pdf_headings(doc, limit)
        return {
            "format": "pdf",
            "total_pages": len(doc),
            "toc_source": "heuristic_scan",
            "toc": scanned,
        }
    if suffix == ".epub":
        parser_name, sections = load_epub_sections(path, require_optional_deps)
        items = [
            {"index": s["index"], "id": s["id"], "href": s["href"]} for s in sections[:limit]
        ]
        return {"format": "epub", "parser": parser_name, "sections": items}
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def cmd_search(
    path: Path, keywords: list[str], max_hits: int, require_optional_deps: bool
) -> dict[str, Any]:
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
        parser_name, sections = load_epub_sections(path, require_optional_deps)
        for sec in sections:
            text = sec["text"]
            low = text.lower()
            matched = [n for n in needles if n in low]
            if matched:
                snippet = " ".join(text.split())[:220]
                hits.append(
                    {
                        "section": sec["index"],
                        "id": sec["id"],
                        "matched": matched,
                        "snippet": snippet,
                    }
                )
                if len(hits) >= max_hits:
                    break
        return {"format": "epub", "parser": parser_name, "hits": hits}
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def cmd_extract(
    path: Path,
    pages: str | None,
    sections: str | None,
    max_chars: int,
    require_optional_deps: bool,
) -> dict[str, Any]:
    suffix = path.suffix.lower()
    chunks: list[dict[str, Any]] = []
    remaining = max_chars
    truncated = False
    if suffix == ".pdf":
        doc = open_pdf(path)
        target = parse_page_range(pages or "1-3", len(doc))
        combined_text: list[str] = []
        for idx in target:
            if remaining <= 0:
                truncated = True
                break
            full_text = doc[idx].get_text("text")
            if len(full_text) > remaining:
                truncated = True
            text = full_text[:remaining]
            remaining -= len(text)
            combined_text.append(text)
            chunks.append({"page": idx + 1, "text": text})
        has_distortion, warning = detect_glyph_distortion("\n".join(combined_text))
        payload: dict[str, Any] = {
            "format": "pdf",
            "truncated": truncated,
            "has_glyph_distortion": has_distortion,
            "chunks": chunks,
        }
        if warning is not None:
            payload["glyph_warning"] = warning
        return payload
    if suffix == ".epub":
        parser_name, epub_sections = load_epub_sections(path, require_optional_deps)
        wanted = {s.strip() for s in sections.split(",") if s.strip()} if sections else {"0"}
        for sec in epub_sections:
            if str(sec["index"]) not in wanted and sec["id"] not in wanted:
                continue
            if remaining <= 0:
                truncated = True
                break
            full_text = sec["text"]
            if len(full_text) > remaining:
                truncated = True
            text = full_text[:remaining]
            remaining -= len(text)
            chunks.append({"section": sec["index"], "id": sec["id"], "text": text})
        return {
            "format": "epub",
            "parser": parser_name,
            "truncated": truncated,
            "has_glyph_distortion": False,
            "chunks": chunks,
        }
    raise RuntimeError(f"Unsupported file extension '{suffix}'. Expected .pdf or .epub.")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Inspect PDF/EPUB cookbooks selectively without flooding agent context."
    )
    parser.add_argument("book", type=Path, help="Path to local .pdf or .epub cookbook")

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--require-optional-deps",
        action="store_true",
        help="Require optional libraries like 'ebooklib' instead of falling back to stdlib EPUB parsing.",
    )

    sub = parser.add_subparsers(dest="command", required=True)

    p_toc = sub.add_parser(
        "toc", parents=[common], help="Print table of contents or EPUB section manifest"
    )
    p_toc.add_argument("--limit", type=int, default=60, help="Maximum TOC entries to output")

    p_search = sub.add_parser(
        "search", parents=[common], help="Find pages/sections matching comma-separated keywords"
    )
    p_search.add_argument("--query", required=True, help="Comma-separated search terms")
    p_search.add_argument("--max-hits", type=int, default=20, help="Maximum matching hits")

    p_ext = sub.add_parser(
        "extract", parents=[common], help="Extract bounded text from specific pages or EPUB sections"
    )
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
            payload = cmd_toc(args.book, args.limit, args.require_optional_deps)
        elif args.command == "search":
            payload = cmd_search(
                args.book, args.query.split(","), args.max_hits, args.require_optional_deps
            )
        else:
            payload = cmd_extract(
                args.book,
                args.pages,
                args.sections,
                args.max_chars,
                args.require_optional_deps,
            )
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(payload, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
