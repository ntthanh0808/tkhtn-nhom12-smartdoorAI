Set oWS = WScript.CreateObject("WScript.Shell")
sLinkFile = oWS.SpecialFolders("Desktop") & "\FaceAccess.lnk"
Set oLink = oWS.CreateShortcut(sLinkFile)
    oLink.TargetPath = WScript.ScriptFullName
    oLink.Arguments = ""
    oLink.Description = "FaceAccess - Smart Door Management"
    oLink.HotKey = ""
    oLink.IconLocation = "%SystemRoot%\System32\shell32.dll,21"
    oLink.WindowStyle = "1"
    oLink.WorkingDirectory = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\") - 1)
oLink.Save

' Thay đổi target thành file batch
Set oLink = oWS.CreateShortcut(sLinkFile)
    oLink.TargetPath = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\")) & "start_desktop_fixed.bat"
oLink.Save

MsgBox "Shortcut 'FaceAccess' đã được tạo trên Desktop!", vbInformation, "Thành công"
