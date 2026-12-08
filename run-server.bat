@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python is not installed. Open index.html directly to study vocabulary.
  echo The reading exam backend requires Python.
  pause
  exit /b 1
)
start "TOEIC 2026 server" python server.py
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8123/"
echo TOEIC study app: http://127.0.0.1:8123/
echo The server is running in the "TOEIC 2026 server" window.
echo Close that window to stop the server.
