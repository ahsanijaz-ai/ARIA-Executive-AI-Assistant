#!/bin/bash
set -e

echo "========================================"
echo " AI Executive Assistant - Setup"
echo "========================================"

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python 3 not found. Install from https://python.org"
    exit 1
fi

# Check Node
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js not found. Install from https://nodejs.org"
    exit 1
fi

echo "[1/4] Setting up Python backend..."
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

echo ""
echo "[2/4] Creating .env file..."
if [ ! -f .env ]; then
    cp .env.example .env
    echo ".env created — please edit it with your API keys"
fi

echo ""
echo "[3/4] Setting up React frontend..."
cd ../frontend
npm install

echo ""
echo "============================================="
echo " NEXT STEPS:"
echo " 1. Edit backend/.env with your API keys"
echo " 2. Run: cd backend && source venv/bin/activate && python main.py"
echo " 3. Run: cd frontend && npm start"
echo "============================================="
