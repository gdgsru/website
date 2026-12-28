#!/usr/bin/env python3
"""Optional: Import existing offline ID cards & photos from `branding asset portal.zip`
into the private Supabase table `public.id_cards` and private bucket `id-card-assets`.

Usage (PowerShell):
  $env:SUPABASE_URL = "https://isfhqbytrbilceqddnll.supabase.co"
  $env:SUPABASE_SERVICE_ROLE_KEY = "YOUR_NEW_SECRET_KEY"
  python scripts/import-id-cards.py

Optional:
  --dry-run              Inspect how many cards & photos would be imported without writing anything.
  --restore-photos-only  Re-upload only member photos to id-card-assets (no DB inserts, fixes missing photos).
"""

import argparse
import json
import mimetypes
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile

ZIP_PREFIX = "gdg-portal v4/"
BUCKET = "id-card-assets"


def req_json(url, method, key, payload=None, extra_headers=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else None


def upload_bytes(base_url, key, obj_path, data, content_type):
    enc = "/".join(urllib.parse.quote(s, safe="") for s in obj_path.split("/"))
    url = f"{base_url}/storage/v1/object/{BUCKET}/{enc}"
    req = urllib.request.Request(url, data=data, method="POST", headers={
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": content_type,
        "x-upsert": "true",
    })
    with urllib.request.urlopen(req, timeout=120) as resp:
        return resp.status


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--zip", default="branding asset portal.zip")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--restore-photos-only", action="store_true")
    args = p.parse_args()

    if not os.path.exists(args.zip):
        print(f"ERROR: zip not found: {args.zip}", file=sys.stderr)
        sys.exit(1)

    supa_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not args.dry_run and (not supa_url or not key):
        print("ERROR: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.", file=sys.stderr)
        sys.exit(1)

    with zipfile.ZipFile(args.zip, "r") as z:
        names = set(z.namelist())
        db_name = ZIP_PREFIX + "data/db.json"
        if db_name not in names:
            print("No data/db.json found inside zip.")
            return
        db = json.loads(z.read(db_name).decode("utf-8", errors="replace"))
        raw_cards = db.get("cards", [])
        if isinstance(raw_cards, dict):
            raw_cards = list(raw_cards.values())
        print(f"Found {len(raw_cards)} offline ID cards in {db_name}.")

        existing_keys = set()
        if not args.dry_run and not args.restore_photos_only:
            try:
                rows = req_json(f"{supa_url}/rest/v1/id_cards?select=full_name,avatar_path", "GET", key) or []
                for r in rows:
                    existing_keys.add((str(r.get("full_name") or "").strip().lower(), str(r.get("avatar_path") or "")))
            except Exception as e:
                print(f"WARN: could not check existing rows ({e}); proceeding carefully.")

        uploads = 0
        imported = 0
        skipped = 0
        for c in raw_cards:
            if not isinstance(c, dict):
                continue
            d = c.get("data", c)
            full_name = str(d.get("fullName") or c.get("fullName") or "Member").strip()
            av_ref = str(d.get("avatar") or c.get("avatar") or "")
            avatar_path = None
            if "/files/uploads/" in av_ref:
                fname = av_ref.split("/files/uploads/")[-1].split("?")[0]
                zpath = ZIP_PREFIX + "data/uploads/" + fname
                if zpath in names:
                    avatar_path = f"avatars/import-{re.sub(r'[^a-zA-Z0-9._-]+', '-', fname)}"
                    if not args.dry_run:
                        data = z.read(zpath)
                        ctype = mimetypes.guess_type(fname)[0] or "image/jpeg"
                        upload_bytes(supa_url, key, avatar_path, data, ctype)
                    uploads += 1

            if args.restore_photos_only:
                continue

            dedup_key = (full_name.lower(), str(avatar_path or ""))
            if dedup_key in existing_keys:
                skipped += 1
                continue

            row = {
                "full_name": full_name,
                "front_role": str(d.get("frontRole") or ""),
                "department": str(d.get("department") or ""),
                "back_title": str(d.get("backTitle") or "Core Team"),
                "node": str(d.get("node") or "SR University"),
                "term": str(d.get("term") or "2026"),
                "access_badge": str(d.get("accessBadge") or "MEMBER"),
                "org_name": str(d.get("orgName") or "GDG on Campus"),
                "org_subline": str(d.get("orgSubline") or "SR University"),
                "mission_line": str(d.get("missionLine") or "#GDGOnCampus"),
                "return_address": str(d.get("returnAddress") or "gdg@sru.edu.in · gdgsru.pages.dev"),
                "theme": str(c.get("theme") or d.get("theme") or "gdg-on-campus"),
                "domains": d.get("domains") if isinstance(d.get("domains"), list) else ["web", "android", "cloud", "aiml"],
                "github": str(d.get("github") or ""),
                "linkedin": str(d.get("linkedin") or ""),
                "discord": str(d.get("discord") or ""),
                "email": str(d.get("email") or ""),
                "profile_url": str(d.get("profileUrl") or "https://gdgsru.pages.dev"),
                "avatar_path": avatar_path,
                "avatar_zoom": int(d.get("avatarZoom") or 100),
                "avatar_pos_x": int(d.get("avatarPosX") if d.get("avatarPosX") is not None else 50),
                "avatar_pos_y": int(d.get("avatarPosY") if d.get("avatarPosY") is not None else 32),
            }
            if not args.dry_run:
                req_json(f"{supa_url}/rest/v1/id_cards", "POST", key, row, {"Prefer": "return=minimal"})
                existing_keys.add(dedup_key)
            imported += 1

    mode = "Dry run:" if args.dry_run else "Done!"
    if args.restore_photos_only:
        print(f"{mode} Restored {uploads} member photos (no card rows inserted).")
    else:
        print(f"{mode} {imported} cards inserted, {skipped} skipped as duplicates, {uploads} member photos uploaded.")


if __name__ == "__main__":
    main()
