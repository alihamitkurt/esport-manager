@echo off
title Esports Manager
cd /d "%~dp0"

if not exist "node_modules" (
  echo Gerekli paketler bulunamadi. Once "npm install" calistirin.
  pause
  exit /b 1
)

npm run dev -- --open
pause
