# Plano de Correção: 3 Problemas Críticos da Conexão Ollama

## Status: APROVADO - Pronto para Execução

---

## Problema 1: Timeout `run_sync` (60s) vs Ollama (180s)

**Arquivo:** `app/services/ai_engine.py`  
**Linha:** 326-339

### Mudança Necessária:
```python
# ANTES:
return future.result(timeout=60)

# DEPOIS:
try:
    return future.result(timeout=200)
except concurrent.futures.TimeoutError:
    logger.error("[run_sync] Timeout ao aguardar resposta da IA (200s excedidos)")
    raise TimeoutError("Tempo limite excedido ao aguardar resposta do provedor de IA")
```

---

## Problema 2: Sem retry/backoff em chamadas Ollama

**Arquivo:** `app/services/ai_engine.py`  
**Inserir após linha 240 (antes da seção "Orquestrador universal")**

### Nova Função:
```python
async def _retry_with_backoff(coro_factory, max_retries=3, base_delay=1.0, max_delay=8.0):
    """Retry com backoff exponencial + jitter para erros transientes."""
    import random
    last_exception = None
    for attempt in range(max_retries):
        try:
            return await coro_factory()
        except (httpx.TimeoutException, httpx.ConnectError, ConnectionError) as e:
            last_exception = e
            if attempt < max_retries - 1:
                delay = min(base_delay * (2 ** attempt), max_delay)
                jitter = random.uniform(0, delay * 0.3)
                wait = delay + jitter
                logger.warning(f"[Retry] Tentativa {attempt + 1}/{max_retries} falhou: {type(e).__name__}: {e}. Retry em {wait:.1f}s...")
                await asyncio.sleep(wait)
            else:
                logger.warning(f"[Retry] Todas as {max_retries} tentativas falharam: {type(e).__name__}: {e}")
        except Exception as e:
            # Erro nao-retriable (404, 422, etc) - propagar imediatamente
            raise
    raise last_exception
```

### Modificar `_acall_ollama` (linhas 226-240):
```python
# ANTES:
try:
    client = await _get_http_client()
    resp = await client.post(
        url, json=payload,
        headers={"Content-Type": "application/json"},
        timeout=httpx.Timeout(180.0, connect=10.0)
    )
    resp.raise_for_status()
    res = resp.json()
    response_text = res.get("response", "")
    if response_text:
        return response_text
except Exception as e:
    logger.warning(f"[Ollama] Falha ao chamar {target_url} ({target_model}): {e}")
return None

# DEPOIS:
async def _do_ollama_call():
    client = await _get_http_client()
    return await client.post(
        url, json=payload,
        headers={"Content-Type": "application/json"},
        timeout=httpx.Timeout(180.0, connect=10.0)
    )

try:
    resp = await _retry_with_backoff(_do_ollama_call)
    resp.raise_for_status()
    res = resp.json()
    response_text = res.get("response", "")
    if response_text:
        return response_text
except Exception as e:
    logger.warning(f"[Ollama] Falha ao chamar {target_url} ({target_model}): {type(e).__name__}: {e}")
return None
```

---

## Problema 3: `test-connection` ignora URL/modelo customizados

**Arquivo:** `app/routes/ai.py`  
**Linha:** 76-83

### Mudança Necessária:
```python
# ANTES:
if provider in ("auto", "ollama"):
    try:
        import httpx
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{DEFAULT_OLLAMA_URL}/api/tags")
            results["ollama"] = {"available": resp.status_code == 200}
    except Exception as e:
        results["ollama"] = {"available": False, "error": str(e)}

# DEPOIS:
if provider in ("auto", "ollama"):
    try:
        import httpx
        target_url = (ollama_url or DEFAULT_OLLAMA_URL).rstrip("/")
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(f"{target_url}/api/tags")
            ollama_result = {"available": resp.status_code == 200, "url": target_url}
            if resp.status_code == 200 and req.get("ollama_model"):
                try:
                    tags_data = resp.json()
                    models = tags_data.get("models", [])
                    model_names = [m.get("name", "") for m in models]
                    requested_model = req["ollama_model"]
                    ollama_result["model_available"] = any(requested_model in name for name in model_names)
                    ollama_result["available_models"] = model_names[:10]
                except Exception:
                    pass
            results["ollama"] = ollama_result
    except Exception as e:
        results["ollama"] = {"available": False, "error": str(e)}
```

---

## Validação Pós-Execução

1. Rodar `pytest tests/ -v --tb=short` — todos os 70 testes que passavam devem continuar passando
2. Testar manualmente: `POST /api/ai/test-connection` com body `{"ollama_url": "http://localhost:11434", "ollama_model": "gemma3:4b"}`
3. Verificar logs do servidor para mensagens de retry

---

## Aprovação

Marque como "aprovado" para que eu execute as mudanças.
