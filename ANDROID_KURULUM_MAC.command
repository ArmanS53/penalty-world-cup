#!/bin/zsh
set -e

cd "$(dirname "$0")"

echo ""
echo "=============================================="
echo " PENALTY NATIONS - ANDROID KURULUMU V10"
echo "=============================================="
echo ""

NODE_VERSION="$(node -p "process.versions.node" 2>/dev/null || true)"
if [ -z "$NODE_VERSION" ]; then
  echo "HATA: Node.js bulunamadı."
  read "?Kapatmak için Enter..."
  exit 1
fi

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "HATA: Node.js 22 veya üzeri gerekiyor. Bulunan: $NODE_VERSION"
  read "?Kapatmak için Enter..."
  exit 1
fi

echo "Node.js: v$NODE_VERSION"
echo "npm: $(npm --version)"
echo ""
echo "1/5 Capacitor ve proje paketleri kuruluyor..."
npm install

echo ""
if [ ! -d "android" ]; then
  echo "2/5 Android projesi ilk kez oluşturuluyor..."
  npx cap add android
else
  echo "2/5 Android projesi zaten mevcut."
fi

echo ""
echo "3/5 Web oyun dosyaları Android projesine aktarılıyor..."
npx cap sync android

echo ""
echo "4/5 Android oyun ayarları uygulanıyor..."
python3 tools/configure_android.py

echo ""
echo "5/5 Android Studio açılıyor..."
npx cap open android

echo ""
echo "Android Studio açıldı. Gradle işleminin tamamlanmasını bekle."
