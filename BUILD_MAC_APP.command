#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "Penalty World Cup 2026 Mac uygulaması hazırlanıyor..."
npm install
npm run dist:mac

echo ""
echo "Tamamlandı. dist klasörü açılıyor..."
open dist
