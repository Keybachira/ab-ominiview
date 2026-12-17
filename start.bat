@echo off
setlocal
cd /d "%~dp0"

if not exist "backend\.venv\Scripts\python.exe" (
  echo [OMNIVIEW] A criar ambiente Python...
  python -m venv backend\.venv || goto :err
  backend\.venv\Scripts\python.exe -m pip install --quiet --upgrade pip
  backend\.venv\Scripts\python.exe -m pip install --quiet -r backend\requirements.txt || goto :err
)

if not exist "frontend\dist\index.html" (
  echo [OMNIVIEW] A compilar interface...
  pushd frontend
  call npm install --no-audit --no-fund || (popd & goto :err)
  call npm run build || (popd & goto :err)
  popd
)

echo.
echo  OMNIVIEW a arrancar em http://127.0.0.1:8765
echo  Feche esta janela para parar o servidor.
echo.
start "" http://127.0.0.1:8765
pushd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8765
popd
exit /b 0

:err
echo [OMNIVIEW] Falha ao iniciar. Verifique se Python 3.11+ e Node.js 18+ estao instalados.
exit /b 1
