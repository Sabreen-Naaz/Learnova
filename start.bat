@echo off
title LEARNOVA
cd /d "%~dp0backend"
echo === LEARNOVA: setting up backend (first run takes ~1 min) ===
if not exist .venv ( python -m venv .venv || ( echo Python 3.10+ is required: https://www.python.org/downloads/ & pause & exit /b ) )
call .venv\Scripts\activate
pip install -q -r requirements.txt
echo.
echo === Opening http://localhost:8000 ===
start "" http://localhost:8000
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
pause
