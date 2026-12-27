@echo off
cd /d "%~dp0"
node test.cjs || goto error
node build.cjs || goto error
start "" "Drevo-Next.html"
exit /b 0
:error
pause
exit /b 1
