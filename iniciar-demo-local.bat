@echo off
setlocal
cd /d "%~dp0server"
where node.exe >nul 2>&1 || (
  echo O Node.js precisa estar instalado e disponivel no PATH.
  pause
  exit /b 1
)
if not exist "..\client\dist\index.html" (
  call npm.cmd run build --prefix "..\client"
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
set "NODE_ENV=development"
set "PORT=0"
set "BRISOFT_LISTEN_HOST=127.0.0.1"
set "ALLOWED_ORIGINS="
set "SUPABASE_URL=seu-projeto"
set "WHATSAPP_AUTO_RECONNECT=false"
set "BOOTSTRAP_ADMIN_EMAIL=jeferson@brisoft.test"
for /f %%i in ('node -p "require('node:crypto').randomBytes(32).toString('hex')"') do set "JWT_SECRET=%%i"
for /f %%i in ('node -p "require('node:crypto').randomBytes(12).toString('hex')"') do set "BOOTSTRAP_ADMIN_PASSWORD=%%i"
echo O navegador abrira quando o servidor estiver pronto. Mantenha esta janela aberta.
echo Email: %BOOTSTRAP_ADMIN_EMAIL%
echo Senha desta sessao: %BOOTSTRAP_ADMIN_PASSWORD%
node scripts/start-local-demo.js
pause
