@echo off
chcp 65001 >nul
cd /d "%~dp0"
if errorlevel 1 exit /b 1
node start.cjs %*
if errorlevel 1 pause
