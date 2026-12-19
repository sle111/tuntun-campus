@echo off
chcp 65001 >nul
cd /d "%~dp0"
for %%I in (.) do set "ROOTPATH=%%~fI"
git -c "safe.directory=%ROOTPATH:\=/%" --no-pager log --oneline --decorate -12
pause
