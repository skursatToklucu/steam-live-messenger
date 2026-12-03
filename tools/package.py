#!/usr/bin/env python3
"""
Build the release archive: dist/steam-live-messenger-v<version>.zip

Layout (extract into <Steam>/millennium/):
  themes/steam-live-messenger/          the theme (any OS)
  plugins/steam-live-messenger-media/   optional Media Bridge plugin (Windows)

The plugin needs plugin/bin/slm-media-helper.exe, built on Windows with
helper/build.ps1 (in-box compiler). Pass --theme-only to skip the plugin.

Usage: python tools/package.py [--theme-only]   (standard library; deterministic)
"""
import hashlib
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
import sys

FOLDER = "steam-live-messenger"
THEME_DIR = "themes/steam-live-messenger"
PLUGIN_DIR = "plugins/steam-live-messenger-media"
PLUGIN_FILES = [
    ("plugin/plugin.json", "plugin.json"),
    ("plugin/backend/main.lua", "backend/main.lua"),
    ("plugin/.millennium/Dist/index.js", ".millennium/Dist/index.js"),
    ("plugin/bin/slm-media-helper.exe", "bin/slm-media-helper.exe"),
    ("LICENSE", "LICENSE"),
]
INCLUDE = [
    "skin.json",
    "friends.custom.css",
    "friends.custom.js",
    "styles",
    "scripts",
    "assets",
    "README.md",
    "LICENSE",
    "THIRD_PARTY_NOTICES.md",
    "CHANGELOG.md",
]
# Images only shown on GitHub / steambrew.app (served from the repository);
# the theme never loads them. Same list as export-ignore in .gitattributes.
EXCLUDE = ("assets/store/", "assets/brand/social-preview.png")
FIXED_TIME = (2026, 12, 2, 0, 0, 0)  # reproducible archives


def files():
    for entry in INCLUDE:
        p = ROOT / entry
        if p.is_file():
            yield p
        elif p.is_dir():
            yield from sorted(
                x for x in p.rglob("*")
                if x.is_file() and not x.relative_to(ROOT).as_posix().startswith(EXCLUDE)
            )
        else:
            raise SystemExit(f"missing {entry}")


def add(z, arc, data):
    info = zipfile.ZipInfo(arc, FIXED_TIME)
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o644 << 16
    z.writestr(info, data)


def main():
    theme_only = "--theme-only" in sys.argv
    version = json.loads((ROOT / "skin.json").read_text(encoding="utf-8"))["version"]
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    suffix = "-theme-only" if theme_only else ""
    out = dist / f"{FOLDER}-v{version}{suffix}.zip"
    count = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in files():
            add(z, f"{THEME_DIR}/{f.relative_to(ROOT).as_posix()}", f.read_bytes())
            count += 1
        if not theme_only:
            for src, dst in PLUGIN_FILES:
                p = ROOT / src
                if not p.is_file():
                    raise SystemExit(f"missing {src} (build the helper on Windows: helper/build.ps1, or use --theme-only)")
                add(z, f"{PLUGIN_DIR}/{dst}", p.read_bytes())
                count += 1
    digest = hashlib.sha256(out.read_bytes()).hexdigest()
    (dist / f"{out.name}.sha256").write_text(f"{digest}  {out.name}\n", encoding="utf-8")
    print(f"{out.relative_to(ROOT)}  {count} files  {out.stat().st_size / 1024:.1f} KiB  sha256 {digest}")


if __name__ == "__main__":
    main()
