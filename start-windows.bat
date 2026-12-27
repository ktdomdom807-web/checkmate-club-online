@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or newer is required.
  echo Install Node.js LTS, then run this file again.
  pause
  exit /b 1
)
echo Starting CHECKMATE CLUB ONLINE V13...
start "Checkmate Club Server" cmd /k "cd /d ""%~dp0"" && node server.cjs"
timeout /t 2 /nobreak >nul
start "" "http://localhost:3000"
