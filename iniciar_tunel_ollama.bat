@echo off
chcp 65001 > nul
title EduPlan AI - Túnel Cloudflare para Ollama (gemma3:4b)

echo ======================================================================
echo          EduPlan AI - Túnel HTTPS Seguro para Ollama
echo ======================================================================
echo.
echo Conectando Ollama (http://localhost:11434) à Internet...
echo.

cloudflared.exe tunnel --url http://localhost:11434 --http-host-header localhost:11434

pause
