@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0..\.." || exit /b 1
set "SAIG_LOCAL_RULES=1"
node start.cjs %*
if errorlevel 1 pause
