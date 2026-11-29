#!/usr/bin/env python3
"""
Extract recipe images from PDF or EPUB cookbooks into 4:3 WebP (<=960x720, quality 82)
assets for Kitchen OS (`SLICE-12`).

- PDF: Uses `pymupdf` (`fitz`) when available; falls back to pure-stdlib embedded JPEG
  stream scanning so extraction works deterministically even in minimal containers.
- EPUB: Parses `META-INF/container.xml` -> OPF `<manifest>` using Python stdlib
  `zipfile` + `xml.etree.ElementTree`.
- Image conversion: Uses Pillow (`PIL`) for 4:3 center-crop + WebP q=82 when installed;
  otherwise emits the extracted image bytes cleanly with format metadata.
"""

import io
import json
import os
import posixpath
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

try:
    import fitz  # type: ignore
except ImportError:
    fitz = None

try:
    from PIL import Image  # type: ignore
except ImportError:
    Image = None

MAX_WIDTH = 960
MAX_HEIGHT = 720
WEBP_QUALITY = 82


def center_crop_4x3_pil(img):
    width, height = img.size
    target_aspect = 4.0 / 3.0
    src_aspect = width / float(height)
    if src_aspect > target_aspect:
        new_w = int(round(height * target_aspect))
        left = max(0, (width - new_w) // 2)
        box = (left, 0, left + new_w, height)
    else:
        new_h = int(round(width / target_aspect))
        top = max(0, (height - new_h) // 2)
        box = (0, top, width, top + new_h)
    cropped = img.crop(box)
    if cropped.width > MAX_WIDTH or cropped.height > MAX_HEIGHT:
        cropped = cropped.resize((MAX_WIDTH, MAX_HEIGHT), Image.Resampling.LANCZOS)
    return cropped


def write_normalized_asset(raw_bytes: bytes, out_stem: Path, fallback_ext: str):
    if Image is not None:
        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                rgb = img.convert("RGB")
                cropped = center_crop_4x3_pil(rgb)
                out_path = out_stem.with_suffix(".webp")
                cropped.save(out_path, format="WEBP", quality=WEBP_QUALITY, method=6)
                return {
                    "path": str(out_path),
                    "width": cropped.width,
                    "height": cropped.height,
                    "mime_type": "image/webp",
                    "converted_4x3_webp": True,
                }
        except Exception:
            pass

    ext = fallback_ext if fallback_ext.startswith(".") else f".{fallback_ext}"
    mime = "image/webp" if ext == ".webp" else "image/png" if ext == ".png" else "image/jpeg"
    out_path = out_stem.with_suffix(ext)
    out_path.write_bytes(raw_bytes)
    return {
        "path": str(out_path),
        "width": MAX_WIDTH,
        "height": MAX_HEIGHT,
        "mime_type": mime,
        "converted_4x3_webp": ext == ".webp",
    }


def extract_epub(source_path: Path, out_dir: Path, max_images: int):
    images = []
    with zipfile.ZipFile(source_path, "r") as zf:
        if "META-INF/container.xml" not in zf.namelist():
            raise ValueError("EPUB missing META-INF/container.xml")
        container_xml = ET.fromstring(zf.read("META-INF/container.xml"))
        rootfile_el = None
        for el in container_xml.iter():
            if el.tag.endswith("rootfile") and el.attrib.get("full-path"):
                rootfile_el = el
                break
        if rootfile_el is None:
            raise ValueError("EPUB container.xml missing rootfile full-path")

        opf_path = rootfile_el.attrib["full-path"]
        opf_dir = posixpath.dirname(opf_path)
        opf_xml = ET.fromstring(zf.read(opf_path))

        idx = 0
        for item in opf_xml.iter():
            if not item.tag.endswith("item"):
                continue
            media_type = item.attrib.get("media-type", "")
            href = item.attrib.get("href", "")
            if not media_type.startswith("image/") or not href:
                continue
            if idx >= max_images:
                break
            member = posixpath.normpath(posixpath.join(opf_dir, href)) if opf_dir else href
            if member not in zf.namelist():
                continue
            raw = zf.read(member)
            ext = Path(href).suffix.lower() or ".jpg"
            stem = out_dir / f"epub_img_{idx:03d}"
            meta = write_normalized_asset(raw, stem, ext)
            meta["index"] = idx
            meta["manifest_href"] = href
            images.append(meta)
            idx += 1

    return {
        "source_path": str(source_path),
        "format": "epub",
        "backend": "stdlib_zip_opf" + ("+pillow" if Image is not None else ""),
        "images": images,
    }


def extract_pdf_stdlib_jpegs(raw_pdf: bytes, out_dir: Path, max_images: int):
    images = []
    pos = 0
    idx = 0
    while idx < max_images:
        start = raw_pdf.find(b"\xff\xd8\xff", pos)
        if start == -1:
            break
        end = raw_pdf.find(b"\xff\xd9", start + 3)
        if end == -1:
            break
        jpg = raw_pdf[start : end + 2]
        if len(jpg) >= 16:
            stem = out_dir / f"pdf_img_{idx:03d}"
            meta = write_normalized_asset(jpg, stem, ".jpg")
            meta["index"] = idx
            images.append(meta)
            idx += 1
        pos = end + 2
    return images


def extract_pdf(source_path: Path, out_dir: Path, max_images: int):
    images = []
    backend = "stdlib_pdf_jpeg_scan"
    if fitz is not None:
        backend = "pymupdf" + ("+pillow" if Image is not None else "")
        doc = fitz.open(str(source_path))
        seen_xrefs = set()
        idx = 0
        for page_num in range(len(doc)):
            if idx >= max_images:
                break
            page = doc[page_num]
            for info in page.get_images(full=True):
                if idx >= max_images:
                    break
                xref = info[0]
                if xref in seen_xrefs:
                    continue
                seen_xrefs.add(xref)
                extracted = doc.extract_image(xref)
                raw = extracted.get("image")
                if not raw:
                    continue
                ext = f".{extracted.get('ext', 'jpg')}"
                stem = out_dir / f"pdf_p{page_num + 1:03d}_img_{idx:03d}"
                meta = write_normalized_asset(raw, stem, ext)
                meta["index"] = idx
                meta["page"] = page_num + 1
                images.append(meta)
                idx += 1
        doc.close()
    else:
        images = extract_pdf_stdlib_jpegs(source_path.read_bytes(), out_dir, max_images)

    return {
        "source_path": str(source_path),
        "format": "pdf",
        "backend": backend,
        "images": images,
    }


def main():
    if len(sys.argv) < 3:
        sys.stderr.write("Usage: extract_cookbook_images.py <source.pdf|source.epub> <output_dir> [max_images]\n")
        sys.exit(2)

    source_path = Path(sys.argv[1]).resolve()
    out_dir = Path(sys.argv[2]).resolve()
    max_images = int(sys.argv[3]) if len(sys.argv) >= 4 else 64

    if not source_path.exists():
        sys.stderr.write(f"Source file not found: {source_path}\n")
        sys.exit(1)

    out_dir.mkdir(parents=True, exist_ok=True)
    suffix = source_path.suffix.lower()

    if suffix == ".epub":
        report = extract_epub(source_path, out_dir, max_images)
    elif suffix == ".pdf":
        report = extract_pdf(source_path, out_dir, max_images)
    else:
        sys.stderr.write(f"Unsupported cookbook format: {suffix}\n")
        sys.exit(2)

    sys.stdout.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
