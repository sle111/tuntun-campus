@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0..\.." || exit /b 1
node scripts/manager.cjs %*
if errorlevel 1 pause
