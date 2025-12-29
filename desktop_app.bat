@echo off
title FaceAccess Desktop App Launcher
color 0A

echo ========================================
echo   FaceAccess - Smart Door Management
echo ========================================
echo.

REM Add Rust to PATH for this session
set PATH=%PATH%;%USERPROFILE%\.cargo\bin

REM Verify Rust is available
echo Checking Rust installation...
cargo --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Cargo not found!
    echo Please close this window and open a NEW terminal, then try again.
    echo Rust has been added to PATH but requires a new terminal session.
    pause
    exit /b 1
)

echo Rust OK: 
cargo --version

echo.
echo [1/2] Starting Python Backend...
start "Python Backend" cmd /k "python app.py"

echo [2/2] Waiting for backend to start...
timeout /t 5 /nobreak >nul

echo [2/2] Starting Tauri Desktop App...
cd web
call npm run tauri:dev

pause
