@echo off
REM VaaniFlow — Windows Standalone App Launcher
set URL=https://vaani-flow-theta.vercel.app
where msedge >nul 2>&1
if %ERRORLEVEL%==0 (
  start msedge --app=%URL%
  exit /b
)
where chrome >nul 2>&1
if %ERRORLEVEL%==0 (
  start chrome --app=%URL%
  exit /b
)
start "" "%URL%"
