#!/usr/bin/env python3
"""
Subset open-source OFL ZCOOL KuaiLe font down to the exact characters used by
the Xiaozhua Clinic UI & case library so mainland China users load the
hand-drawn display font instantly from Cloudflare edge without Google Fonts.
"""
import pathlib
import sys
import urllib.request
from fontTools.subset import main as subset_main

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/zcoolkuaile/ZCOOLKuaiLe-Regular.ttf"
CACHE_TTF = ROOT / ".wrangler" / "ZCOOLKuaiLe-Regular.ttf"
OUT_DIR = ROOT / "public" / "fonts"
OUT_WOFF2 = OUT_DIR / "zcool-kuaile-subset.woff2"
OUT_WOFF = OUT_DIR / "zcool-kuaile-subset.woff"


def collect_chars() -> str:
    chars = set()
    # Always include printable ASCII + common CJK punctuation & numerals
    for cp in range(0x20, 0x7F):
        chars.add(chr(cp))
    extra = "￥¥−＋—–…·、。，！？：；（）「」《》“”‘’％℃↑↓✓×★⚠️📋🎲🎯🙈📖⬇"
    chars.update(extra)
    for p in list((ROOT / "src").rglob("*.ts")) + [ROOT / "index.html"]:
        text = p.read_text(encoding="utf-8")
        chars.update(text)
    return "".join(sorted(chars))


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_TTF.parent.mkdir(parents=True, exist_ok=True)
    if not CACHE_TTF.exists():
        print(f"Downloading ZCOOL KuaiLe TTF from {FONT_URL}...")
        urllib.request.urlretrieve(FONT_URL, CACHE_TTF)

    text = collect_chars()
    txt_file = ROOT / ".wrangler" / "subset-chars.txt"
    txt_file.write_text(text, encoding="utf-8")
    print(f"Collected {len(text)} unique characters.")

    try:
        subset_main([
            str(CACHE_TTF),
            f"--text-file={txt_file}",
            f"--output-file={OUT_WOFF2}",
            "--flavor=woff2",
            "--layout-features=*",
        ])
        print(f"Created {OUT_WOFF2} ({OUT_WOFF2.stat().st_size:,} bytes)")
    except Exception as exc:
        print(f"WOFF2 failed ({exc}), falling back to WOFF...", file=sys.stderr)
        subset_main([
            str(CACHE_TTF),
            f"--text-file={txt_file}",
            f"--output-file={OUT_WOFF}",
            "--flavor=woff",
            "--layout-features=*",
        ])
        print(f"Created {OUT_WOFF} ({OUT_WOFF.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
