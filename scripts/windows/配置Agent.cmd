@echo off
setlocal
cd /d "%~dp0..\.." || exit /b 1
node "scripts\setup-agent.cjs"
if errorlevel 1 pause
endlocal
