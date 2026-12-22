@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Install the LTS version from https://nodejs.org then run this again.
  pause
  exit /b 1
)
echo Installing, about a minute the first time...
call npm install --no-fund --no-audit
if errorlevel 1 (
  echo Install failed. Check your internet connection and try again.
  pause
  exit /b 1
)
node setup.js
pause
