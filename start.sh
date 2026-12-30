#!/usr/bin/env sh
set -e
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js is not installed. Get the LTS version from https://nodejs.org"; exit 1; }
node scripts/check-node.cjs
[ -f .env ] || cp .env.example .env
if [ ! -f node_modules/.package-lock.json ]; then
  echo "Installing dependencies, first run only..."
  npm ci
fi
echo "Starting NexaStock at http://localhost:5173 (Ctrl+C to stop)"
OPEN_BROWSER="${OPEN_BROWSER:-1}" exec npm run dev
