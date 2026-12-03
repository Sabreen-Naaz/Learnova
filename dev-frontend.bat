@echo off
REM Optional: run the React dev server with hot reload on http://localhost:3000 (needs Node 20+).
REM Keep start.bat running in another window for the API.
cd /d "%~dp0frontend"
call npm install
call npm run dev
