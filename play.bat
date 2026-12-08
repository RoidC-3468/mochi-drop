@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "dist\index.html" (
  start "" "%~dp0dist\index.html"
) else (
  echo dist\index.html が見つかりません。node scripts\build.mjs を実行してください。
  pause
)
