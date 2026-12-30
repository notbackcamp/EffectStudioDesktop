@echo off
cd /d "%~dp0"
where pythonw.exe >nul 2>nul
if errorlevel 1 goto console
start "" pythonw.exe -X utf8 studio.py
exit /b
:console
python -X utf8 studio.py
if errorlevel 1 pause
