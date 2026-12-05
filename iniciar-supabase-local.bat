@echo off
setlocal
cd /d "%~dp0server"
set "CONFIG_FILE=%USERPROFILE%\Downloads\brisoft-desk.env"
if exist ".env" set "CONFIG_FILE=.env"
if not exist "%CONFIG_FILE%" (
  echo Configuracao do Brisoft Desk nao encontrada.
  pause
  exit /b 1
)
set "NODE_ENV=production"
set "PORT=3011"
set "BRISOFT_LISTEN_HOST=127.0.0.1"
set "ALLOWED_ORIGINS=http://127.0.0.1:3011"
set "WHATSAPP_AUTO_RECONNECT=false"
set "BRISOFT_TICKET_JOBS=false"
for /f %%i in ('node -p "require('node:crypto').randomBytes(48).toString('hex')"') do set "JWT_SECRET=%%i"
node --env-file="%CONFIG_FILE%" -e "delete process.env.BOOTSTRAP_ADMIN_PASSWORD; require('./src/server.js')"
pause
