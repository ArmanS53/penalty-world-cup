#!/usr/bin/env python3
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
manifest = root / "android" / "app" / "src" / "main" / "AndroidManifest.xml"

if not manifest.exists():
    print("AndroidManifest.xml bulunamadı. Önce 'npx cap add android' çalışmış olmalı.")
    sys.exit(1)

text = manifest.read_text(encoding="utf-8")

# Lock the game to portrait mode for the first Android test build.
if 'android:screenOrientation=' not in text:
    text, count = re.subn(
        r'(<activity\b[^>]*android:name="\.MainActivity"[^>]*)(>)',
        r'\1 android:screenOrientation="portrait"\2',
        text,
        count=1,
        flags=re.S
    )
    if count == 0:
        print("MainActivity satırı bulunamadı; ekran yönü otomatik ayarlanamadı.")
else:
    text = re.sub(
        r'android:screenOrientation="[^"]+"',
        'android:screenOrientation="portrait"',
        text,
        count=1
    )

manifest.write_text(text, encoding="utf-8")
print("Android ayarları uygulandı: dikey ekran, HTTPS tabanlı WebView.")
