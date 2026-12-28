@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:8790/index.html
where node >nul 2>nul
if errorlevel 1 (
  python -m http.server 8790 --bind 127.0.0.1
) else (
  node preview.cjs
)
if errorlevel 1 pause
