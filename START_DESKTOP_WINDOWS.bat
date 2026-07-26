@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Node modulleri yukleniyor...
  npm install
)
npm run desktop
