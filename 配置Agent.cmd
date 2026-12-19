@echo off
setlocal
cd /d "%~dp0" || exit /b 1
node "%~dp0setup-agent.cjs"
if errorlevel 1 pause
endlocal
