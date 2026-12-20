#!/usr/bin/env python3
"""Assemble the OpenChill documentation site (GitHub Pages).

Usage: build_site.py <site-dir> [--factory-bin FILE --version vX.Y.Z --release-url URL]

Copies docs/ into the site, renders the Markdown pages with build_pages_docs.py and, when a
factory binary is given, mirrors it under firmware/main/ for the install helper (ESP Web Tools
needs the binary on the same origin).
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "scripts"))

import build_pages_docs  # noqa: E402

# Repo documentation that is not part of the site (release procedure and release notes).
EXCLUDED = ("releases", "releasing.md")


def build(site_dir: Path, factory_bin: Path | None, version: str, release_url: str) -> None:
    if site_dir.exists():
        shutil.rmtree(site_dir)
    shutil.copytree(REPO_ROOT / "docs", site_dir, ignore=shutil.ignore_patterns(*EXCLUDED))
    build_pages_docs.build_site(site_dir)

    firmware_dir = site_dir / "firmware" / "main"
    firmware_dir.mkdir(parents=True, exist_ok=True)
    if factory_bin:
        shutil.copy2(factory_bin, firmware_dir / "openchill.factory.bin")
        (firmware_dir / "version.json").write_text(
            json.dumps({"version": version, "release_url": release_url}, indent=2) + "\n", encoding="utf-8"
        )
    (site_dir / ".nojekyll").touch()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("site_dir", type=Path)
    parser.add_argument("--factory-bin", type=Path)
    parser.add_argument("--version", default="")
    parser.add_argument("--release-url", default="https://github.com/OpenQuatt/OpenChill/releases/latest")
    args = parser.parse_args()
    if args.factory_bin and not args.version:
        parser.error("--version is required with --factory-bin")
    build(args.site_dir.resolve(), args.factory_bin, args.version, args.release_url)
    print(f"Site built in {args.site_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
