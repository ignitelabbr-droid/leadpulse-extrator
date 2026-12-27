@echo off
title Bot Extrator de Leads - Barbearias, Saloes e Clinicas
cd /d "%~dp0"
echo Iniciando Bot Extrator de Leads...
start "" http://localhost:3456
node src/server.js
pause
