@echo off
chcp 65001 >nul
title تحدي المفردات — LAN Server
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [!] Node.js غير مثبت على الجهاز.
  echo قم بتحميله من: https://nodejs.org
  pause
  exit /b 1
)
node server.js
pause
