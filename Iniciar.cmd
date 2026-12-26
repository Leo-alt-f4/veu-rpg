@echo off
cd /d "%~dp0"
echo Veu RPG - abra http://127.0.0.1:4173/agentes no navegador
echo Mantenha esta janela aberta enquanto estiver usando o app.
node backend/server.ts
pause
