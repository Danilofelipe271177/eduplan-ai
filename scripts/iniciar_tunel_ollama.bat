@echo off
chcp 65001 > nul
title EduPlan AI - Cloudflare Tunnel para Ollama (gemma3:4b)

echo ======================================================================
echo          EduPlan AI - Cloudflare Tunnel para Ollama
echo ======================================================================
echo.
echo  INSTRUCOES:
echo  1. Certifique-se de que o Ollama esta rodando: ollama serve
echo  2. O tunnel ira expor seu Ollama para a internet
echo  3. Copie a URL gerada e cole nas configuracoes do app
echo  4. A URL muda a cada reinicio deste script
echo.
echo ======================================================================
echo.
echo Conectando Ollama (http://localhost:11434) a Internet...
echo.

%~dp0cloudflared.exe tunnel --url http://localhost:11434 --http-host-header localhost:11434

pause
