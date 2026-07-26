#!/bin/bash
set -e
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "Node modülleri yükleniyor..."
  npm install
fi
npm run desktop
