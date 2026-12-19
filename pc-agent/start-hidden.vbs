' Starts the usage agent with no console window. Use in Task Scheduler:
'   Program: wscript.exe   Arguments: "C:\path\to\pc-agent\start-hidden.vbs" YOURTOPIC
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.Run "node usage.js " & WScript.Arguments(0), 0, False
