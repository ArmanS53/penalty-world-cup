#!/bin/zsh
set -e

cd "$(dirname "$0")"

if [ ! -d "android" ]; then
  echo "Android projesi henüz oluşturulmamış."
  echo "Önce ANDROID_KURULUM_MAC.command dosyasını çalıştır."
  read "?Kapatmak için Enter..."
  exit 1
fi

echo "Oyun dosyaları Android projesine aktarılıyor..."
npm install
npx cap sync android
python3 tools/configure_android.py
npx cap open android
