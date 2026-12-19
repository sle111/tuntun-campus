@echo off
chcp 65001 >nul
cd /d "%~dp0"
node app/lan11.cjs
if errorlevel 1 pause
