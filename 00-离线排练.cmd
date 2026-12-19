@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1
node practice.cjs %*
if errorlevel 1 pause
