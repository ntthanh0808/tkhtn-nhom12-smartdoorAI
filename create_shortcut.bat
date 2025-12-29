@echo off
title Tạo Shortcut Desktop
color 0B

echo ========================================
echo   Tạo Shortcut FaceAccess
echo ========================================
echo.

REM Lấy đường dẫn hiện tại
set CURRENT_DIR=%~dp0

REM Tạo file VBS tạm để tạo shortcut
echo Set oWS = WScript.CreateObject("WScript.Shell") > "%TEMP%\CreateShortcut.vbs"
echo sLinkFile = oWS.SpecialFolders("Desktop") ^& "\DoorAI.lnk" >> "%TEMP%\CreateShortcut.vbs"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%TEMP%\CreateShortcut.vbs"
echo oLink.TargetPath = "%CURRENT_DIR%desktop_app.bat" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.WorkingDirectory = "%CURRENT_DIR%" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.Description = "FaceAccess - Smart Door Management" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.IconLocation = "%CURRENT_DIR%icon.ico" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.Save >> "%TEMP%\CreateShortcut.vbs"

REM Chạy VBS để tạo shortcut
cscript //nologo "%TEMP%\CreateShortcut.vbs"

REM Xóa file VBS tạm
del "%TEMP%\CreateShortcut.vbs"

echo.
echo ========================================
echo   Shortcut đã được tạo trên Desktop!
echo ========================================
echo.
echo Tên: DoorAI
echo Icon: Biểu tượng camera
echo.
pause
