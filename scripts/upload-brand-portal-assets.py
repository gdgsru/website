#!/usr/bin/env python3
"""Upload brand assets & template previews from `branding asset portal.zip`
into the PRIVATE Supabase Storage bucket `brand-portal-assets`.

Keeps the ID Card Studio (`server.js`, `data/`, `node_modules/`) completely separate.
Generates and uploads private manifests so even the file list requires `brand_portal` permission.

Usage (PowerShell):
  $env:SUPABASE_URL = "https://YOUR_PROJECT.supabase.co"
  $env:SUPABASE_SERVICE_ROLE_KEY = "YOUR_SERVICE_ROLE_KEY"
  python scripts/upload-brand-portal-assets.py

Optional flags:
  --zip "branding asset portal.zip"
  --skip-hires   (skip the 10.4 MB templates-hires folder)
  --dry-run      (inspect and build manifests without uploading)
"""

import argparse
import io
import json
import mimetypes
import os
import re
import struct
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed

BUCKET = "brand-portal-assets"
ZIP_PREFIX = "gdg-portal v4/"

CATEGORIES = [
    {"id": "logos", "dir": "logos", "title": "Logos", "blurb": "Horizontal is preferred. Use stacked when space is tight."},
    {"id": "landing-headers", "dir": "landing-headers", "title": "Landing page headers", "blurb": "Hero image at the top of a chapter landing page."},
    {"id": "bevy-headers", "dir": "bevy-headers", "title": "Bevy headers", "blurb": "Header for your chapter page on the community platform."},
    {"id": "web-banners", "dir": "web-banners", "title": "Website banners", "blurb": "Banners for your site, in three widths."},
    {"id": "blog-images", "dir": "blog-images", "title": "Blog post images", "blurb": "Illustrated covers for posts and articles."},
    {"id": "email-headers", "dir": "email-headers", "title": "Email headers", "blurb": "Header image for newsletters and announcements."},
    {"id": "badges", "dir": "badges", "title": "Developer profile badges", "blurb": "Member, speaker and organizer badges for developer profiles."},
    {"id": "documents", "dir": "documents", "title": "Documents", "blurb": "Email signature template."},
]
COLOR_WORDS = ["Blue", "Green", "Red", "Yellow", "Light", "Dark"]
MIME_OVERRIDES = {
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".json": "application/json",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


def image_dims(data: bytes, ext: str):
    """Lightweight pure-Python dimensions reader (PNG/JPEG/WebP/GIF)."""
    try:
        if ext == "png" and data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
            return struct.unpack(">II", data[16:24])
        if ext == "gif" and data[:6] in (b"GIF87a", b"GIF89a") and len(data) >= 10:
            return struct.unpack("<HH", data[6:10])
        if ext in ("jpg", "jpeg") and data[:2] == b"\xff\xd8":
            i = 2
            while i < len(data) - 9:
                if data[i] != 0xFF:
                    i += 1
                    continue
                marker = data[i + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack(">HH", data[i + 5:i + 9])
                    return w, h
                seg_len = struct.unpack(">H", data[i + 2:i + 4])[0]
                i += 2 + seg_len
        if ext == "webp" and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            chunk = data[12:16]
            if chunk == b"VP8X" and len(data) >= 30:
                w = 1 + int.from_bytes(data[24:27], "little")
                h = 1 + int.from_bytes(data[27:30], "little")
                return w, h
            if chunk == b"VP8L" and len(data) >= 25:
                bits = int.from_bytes(data[21:25], "little")
                return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
            if chunk == b"VP8 " and len(data) >= 30:
                w = struct.unpack("<H", data[26:28])[0] & 0x3FFF
                h = struct.unpack("<H", data[28:30])[0] & 0x3FFF
                return w, h
    except Exception:
        pass
    return None, None


def title_case(s: str) -> str:
    return (s[0].upper() + s[1:]) if s else s


def describe_asset(cat: dict, rel: str, data: bytes) -> dict:
    parts = rel.split("/")
    file_name = parts[-1]
    ext = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else ""
    stem = file_name[: -(len(ext) + 1)] if ext else file_name
    kind = "image" if ext in ("jpg", "jpeg", "png", "svg", "gif", "webp") else "document"
    w, h = image_dims(data, ext) if kind == "image" else (None, None)

    color = None
    for c in COLOR_WORDS:
        if re.search(rf"[-_ ]{c}$", stem, re.IGNORECASE):
            color = c
            break
    nominal = re.search(r"(\d{3,4})x(\d{3,4})", stem, re.IGNORECASE)
    size_str = f"{nominal.group(1)}x{nominal.group(2)}" if nominal else None

    variant = None
    role = None
    scale = None
    if cat["id"] == "logos":
        variant = parts[1] if len(parts) > 2 else None
        label = f"{title_case(variant or '')} logo" + (f", {color}" if color else "")
    elif cat["id"] == "badges":
        role = parts[1] if len(parts) > 2 else None
        scale = "2x" if "@2x" in stem else "1x"
        variant = "social" if "social" in stem.lower() else "badge"
        label = f"{title_case(role or '')} {variant}" + (" @2x" if scale == "2x" else "")
    elif cat["id"] == "documents":
        label = "Email signature template" if "signature" in stem.lower() else stem
    else:
        base_title = cat["title"][:-1] if cat["title"].endswith("s") else cat["title"]
        label = base_title
        if size_str:
            label += " " + size_str.replace("x", " x ")
        if color:
            label += f", {color}"

    return {
        "id": re.sub(r"[^a-zA-Z0-9]+", "-", rel).strip("-").lower(),
        "category": cat["id"],
        "storagePath": f"assets/brand/{rel}",
        "path": rel,
        "fileName": file_name,
        "ext": ext,
        "bytes": len(data),
        "color": color,
        "variant": variant,
        "role": role,
        "size": size_str,
        "scale": scale,
        "w": w,
        "h": h,
        "kind": kind,
        "label": label,
    }


def upload_object(base_url: str, service_key: str, obj_path: str, payload: bytes, content_type: str):
    encoded = "/".join(urllib.parse.quote(seg, safe="") for seg in obj_path.split("/"))
    url = f"{base_url}/storage/v1/object/{BUCKET}/{encoded}"
    req = urllib.request.Request(url, data=payload, method="POST")
    req.add_header("Authorization", f"Bearer {service_key}")
    req.add_header("apikey", service_key)
    req.add_header("Content-Type", content_type)
    req.add_header("x-upsert", "true")
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", errors="replace")[:200]
    except Exception as e:
        return 0, str(e)


def content_type_for(path_str: str) -> str:
    ext = "." + path_str.rsplit(".", 1)[-1].lower() if "." in path_str else ""
    if ext in MIME_OVERRIDES:
        return MIME_OVERRIDES[ext]
    guess, _ = mimetypes.guess_type(path_str)
    return guess or "application/octet-stream"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", default="branding asset portal.zip")
    parser.add_argument("--skip-hires", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()

    if not os.path.exists(args.zip):
        print(f"ERROR: zip not found: {args.zip}", file=sys.stderr)
        sys.exit(1)

    supa_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not args.dry_run and (not supa_url or not service_key):
        print("ERROR: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars first.", file=sys.stderr)
        sys.exit(1)

    cat_by_dir = {c["dir"]: c for c in CATEGORIES}
    uploads = []
    brand_items = []
    templates_manifest = None

    with zipfile.ZipFile(args.zip, "r") as z:
        for info in sorted(z.infolist(), key=lambda x: x.filename):
            if info.is_dir():
                continue
            name = info.filename
            if not name.startswith(ZIP_PREFIX + "public/"):
                continue
            rel_pub = name[len(ZIP_PREFIX + "public/"):]
            if rel_pub.startswith("assets/brand/"):
                rel = rel_pub[len("assets/brand/"):]
                if rel.split("/")[-1].startswith("."):
                    continue
                top_dir = rel.split("/")[0]
                cat = cat_by_dir.get(top_dir)
                data = z.read(name)
                if cat:
                    brand_items.append(describe_asset(cat, rel, data))
                uploads.append((f"assets/brand/{rel}", data, content_type_for(rel)))
            elif rel_pub.startswith("media/"):
                if args.skip_hires and rel_pub.startswith("media/templates-hires/"):
                    continue
                if rel_pub.split("/")[-1].startswith("."):
                    continue
                data = z.read(name)
                if rel_pub == "media/templates/manifest.json":
                    templates_manifest = json.loads(data.decode("utf-8"))
                    uploads.append(("manifests/templates.json", data, "application/json"))
                else:
                    uploads.append((rel_pub, data, content_type_for(rel_pub)))

    cat_order = {c["id"]: idx for idx, c in enumerate(CATEGORIES)}
    brand_items.sort(key=lambda x: (cat_order.get(x["category"], 99), x["path"]))
    categories_out = []
    for c in CATEGORIES:
        cnt = sum(1 for i in brand_items if i["category"] == c["id"])
        if cnt > 0:
            categories_out.append({
                "id": c["id"],
                "title": c["title"],
                "blurb": c["blurb"],
                "count": cnt,
            })

    brand_manifest = json.dumps({"categories": categories_out, "items": brand_items}, indent=2).encode("utf-8")
    uploads.append(("manifests/brand-assets.json", brand_manifest, "application/json"))

    total_mb = sum(len(d) for _, d, _ in uploads) / (1024 * 1024)
    print(f"Prepared {len(uploads)} private objects ({total_mb:.2f} MB) for bucket '{BUCKET}'.")
    print(f"  Brand catalogue items: {len(brand_items)} across {len(categories_out)} categories.")
    print(f"  Templates manifest: {'found' if templates_manifest else 'missing'}")

    if args.dry_run:
        print("Dry run complete — nothing uploaded.")
        return

    ok = 0
    failed = []
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futs = {
            pool.submit(upload_object, supa_url, service_key, path_str, payload, ctype): path_str
            for path_str, payload, ctype in uploads
        }
        for idx, fut in enumerate(as_completed(futs), 1):
            p = futs[fut]
            status, err = fut.result()
            if 200 <= status < 300:
                ok += 1
            else:
                failed.append((p, status, err))
            if idx % 25 == 0 or idx == len(uploads):
                print(f"  [{idx}/{len(uploads)}] ok={ok} failed={len(failed)}")

    if failed:
        print("\nFailed uploads:", file=sys.stderr)
        for p, s, e in failed[:20]:
            print(f"  {s} {p}: {e}", file=sys.stderr)
        sys.exit(1)

    print(f"\nDone! All {ok} objects uploaded to private bucket '{BUCKET}'.")


if __name__ == "__main__":
    main()
