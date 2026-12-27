@echo off
setlocal
cd /d "%~dp0" || goto erro
set "URL=http://127.0.0.1:4180/agentes"
if not exist "backend\dev.ts" (
  echo Abra este arquivo na raiz da versao develop do projeto.
  goto erro
)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 24 ou superior para iniciar o servidor.
  goto erro
)
call :verificar
if not errorlevel 1 goto abrir
if errorlevel 2 goto ocupado
echo Iniciando o servidor local de testes...
start "Veu RPG - Develop - Feche para parar o servidor" node.exe backend\dev.ts
if errorlevel 1 goto erro
for /l %%i in (1,1,15) do (
  call :verificar
  if not errorlevel 1 goto abrir
  if errorlevel 2 goto ocupado
  timeout /t 1 /nobreak >nul
)
echo O servidor nao respondeu. Confira a janela do servidor.
goto erro

:verificar
node -e "fetch(process.env.URL,{redirect:'manual',signal:AbortSignal.timeout(1500)}).then(async r=>process.exit(r.ok && (await r.text()).includes('<html data-dev ')?0:2)).catch(()=>process.exit(1))"
exit /b %errorlevel%

:abrir
echo Abrindo %URL%
start "" "%URL%"
if errorlevel 1 goto erro
exit /b 0

:ocupado
echo A porta 4180 esta ocupada por outro servico.
:erro
pause
exit /b 1
