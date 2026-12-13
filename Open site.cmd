@echo off
title VibeWithSreeja - local site
cd /d "%~dp0"
where npm >nul 2>nul || (echo Node.js is not installed. Get it from https://nodejs.org and try again. & pause & exit /b 1)
if not exist node_modules (
  echo First run: installing packages, this takes a minute...
  call npm install
)
echo.
echo Opening the site in your browser. Keep this window open; close it to stop the site.
echo.
call npx vite --open
