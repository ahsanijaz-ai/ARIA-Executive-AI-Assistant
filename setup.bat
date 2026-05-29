@echo off
echo ========================================
echo  AI Executive Assistant - Setup
echo ========================================
echo.

REM Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install from https://python.org
    pause & exit /b 1
)

REM Check Node
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install from https://nodejs.org
    pause & exit /b 1
)

echo [1/4] Setting up Python backend...
cd backend
python -m venv venv
call venv\Scripts\activate
pip install -r requirements.txt

echo.
echo [2/4] Creating .env file...
if not exist .env (
    copy .env.example .env
    echo .env created — please edit it with your API keys
) else (
    echo .env already exists
)

echo.
echo [3/4] Setting up React frontend...
cd ..\frontend
npm install

echo.
echo [4/4] Done!
echo.
echo =============================================
echo  NEXT STEPS:
echo  1. Edit backend\.env with your API keys
echo  2. Run start_backend.bat
echo  3. Run start_frontend.bat
echo =============================================
pause
