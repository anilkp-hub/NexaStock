@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org & goto :fail)
node scripts\check-node.cjs || goto :fail
if not exist .env copy .env.example .env >nul
if not exist node_modules\.package-lock.json (
  echo Installing dependencies, first run only...
  call npm ci || goto :fail
)
set OPEN_BROWSER=1
echo Starting NexaStock. Keep this window open. Press Ctrl+C to stop.
call npm run dev
:fail
pause
