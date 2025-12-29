@echo off
echo Killing Metro bundler on port 8081...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8081"') do (
    taskkill //F //PID %%a 2>nul
)
echo Done!
