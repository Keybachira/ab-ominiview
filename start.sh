#!/usr/bin/env bash
# OMNIVIEW — single-command start for Git Bash / Linux / macOS
set -e
cd "$(dirname "$0")"

if [ ! -f backend/.venv/Scripts/python.exe ] && [ ! -f backend/.venv/bin/python ]; then
  echo "[OMNIVIEW] Creating Python environment..."
  python -m venv backend/.venv
  PY=backend/.venv/Scripts/python.exe; [ -f "$PY" ] || PY=backend/.venv/bin/python
  "$PY" -m pip install --quiet --upgrade pip
  "$PY" -m pip install --quiet -r backend/requirements.txt
fi

if [ ! -f frontend/dist/index.html ]; then
  echo "[OMNIVIEW] Building interface..."
  (cd frontend && npm install --no-audit --no-fund && npm run build)
fi

PY=backend/.venv/Scripts/python.exe; [ -f "$PY" ] || PY=backend/.venv/bin/python
echo "[OMNIVIEW] http://127.0.0.1:8765"
cd backend && exec "../$PY" -m uvicorn app.main:app --host 127.0.0.1 --port 8765
