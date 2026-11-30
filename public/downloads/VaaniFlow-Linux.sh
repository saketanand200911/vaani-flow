#!/usr/bin/env bash
# VaaniFlow — Linux Standalone App Launcher
URL="https://vaani-flow-theta.vercel.app"
if command -v google-chrome >/dev/null 2>&1; then
  google-chrome --app="$URL" &
elif command -v chromium >/dev/null 2>&1; then
  chromium --app="$URL" &
elif command -v brave-browser >/dev/null 2>&1; then
  brave-browser --app="$URL" &
else
  xdg-open "$URL" &
fi
