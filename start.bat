@echo off
setlocal
cd /d "%~dp0"
title JiaCha - Price Ledger

set "NODE_DIR=C:\Users\13686\.trae-cn\binaries\node\versions\26.13.1"
set "NODE_EXE="
if exist "%NODE_DIR%\node.exe" (
  set "NODE_EXE=%NODE_DIR%\node.exe"
  set "PATH=%NODE_DIR%;%PATH%"
)
if not defined NODE_EXE (
  for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE_EXE set "NODE_EXE=%%i"
)
if not defined NODE_EXE (
  echo.
  echo Node.js was not found. Please install Node.js 20+ and run this file again.
  echo.
  pause
  exit /b 1
)

echo.
echo Starting JiaCha price comparison service...
echo Your browser will open automatically. Keep this window open while using it.
echo Press Ctrl+C to stop.
echo.

"%NODE_EXE%" server.mjs --open %*
if errorlevel 1 pause
