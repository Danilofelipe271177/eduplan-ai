#!/usr/bin/env python3
"""
Script de validação da conexão Ollama local.
Executa testes completos de conectividade, modelos e geração.

Uso:
    python validar_ollama.py                    # Todos os testes
    python validar_ollama.py --url http://...   # URL personalizada
    python validar_ollama.py --model gemma3:4b  # Modelo personalizado
"""

import argparse
import json
import os
import sys
import time

# Fix Windows encoding
if sys.platform == 'win32':
    os.system('chcp 65001 > nul 2>&1')
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

try:
    import httpx
except ImportError:
    print("ERRO: httpx nao instalado. Execute: pip install httpx")
    sys.exit(1)


def test_connectivity(url: str, timeout: float = 10.0) -> dict:
    """Teste 1: Verificar se Ollama está rodando."""
    print("🔍 Teste 1: Conectividade com Ollama...")
    try:
        start = time.time()
        with httpx.Client(timeout=timeout) as client:
            resp = client.get(f"{url}/api/tags")
        latency = int((time.time() - start) * 1000)
        
        if resp.status_code == 200:
            print(f"   ✅ Ollama conectado (latência: {latency}ms)")
            return {"status": "pass", "latency_ms": latency}
        else:
            print(f"   ❌ HTTP {resp.status_code}")
            return {"status": "fail", "error": f"HTTP {resp.status_code}"}
    except httpx.ConnectError:
        print("   ❌ Ollama não está rodando!")
        print("   💡 Execute: ollama serve")
        return {"status": "fail", "error": "Ollama não está rodando"}
    except Exception as e:
        print(f"   ❌ Erro: {e}")
        return {"status": "fail", "error": str(e)}


def test_model_list(url: str) -> dict:
    """Teste 2: Listar modelos disponíveis."""
    print("🔍 Teste 2: Modelos disponíveis...")
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(f"{url}/api/tags")
        
        if resp.status_code == 200:
            data = resp.json()
            models = data.get("models", [])
            model_names = [m.get("name", "") for m in models]
            
            print(f"   📦 {len(model_names)} modelo(s) encontrado(s):")
            for name in model_names[:10]:
                print(f"      • {name}")
            
            return {"status": "pass", "count": len(model_names), "models": model_names}
        else:
            print(f"   ❌ HTTP {resp.status_code}")
            return {"status": "fail", "error": f"HTTP {resp.status_code}"}
    except Exception as e:
        print(f"   ❌ Erro: {e}")
        return {"status": "fail", "error": str(e)}


def test_model_exists(url: str, model: str) -> dict:
    """Teste 3: Verificar se o modelo especificado existe."""
    print(f"🔍 Teste 3: Modelo '{model}' existe...")
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(f"{url}/api/tags")
        
        if resp.status_code == 200:
            data = resp.json()
            models = data.get("models", [])
            model_names = [m.get("name", "") for m in models]
            
            found = any(model in name for name in model_names)
            if found:
                print(f"   ✅ Modelo '{model}' encontrado")
                return {"status": "pass"}
            else:
                print(f"   ❌ Modelo '{model}' NÃO encontrado")
                print(f"   💡 Execute: ollama pull {model}")
                return {"status": "fail", "error": f"Modelo '{model}' não encontrado"}
        else:
            return {"status": "fail", "error": f"HTTP {resp.status_code}"}
    except Exception as e:
        return {"status": "fail", "error": str(e)}


def test_generation(url: str, model: str, timeout: float = 60.0) -> dict:
    """Teste 4: Testar geração de resposta."""
    print(f"🔍 Teste 4: Geração de resposta com '{model}'...")
    try:
        start = time.time()
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(
                f"{url}/api/generate",
                json={
                    "model": model,
                    "prompt": "Responda apenas com a palavra: OK",
                    "stream": False,
                    "options": {"temperature": 0.1}
                },
                headers={"Content-Type": "application/json"}
            )
        latency = int((time.time() - start) * 1000)
        
        if resp.status_code == 200:
            data = resp.json()
            response = data.get("response", "").strip()
            
            if response:
                print(f"   ✅ Resposta recebida: '{response}' (latência: {latency}ms)")
                return {"status": "pass", "response": response, "latency_ms": latency}
            else:
                print(f"   ❌ Resposta vazia")
                return {"status": "fail", "error": "Resposta vazia", "latency_ms": latency}
        else:
            print(f"   ❌ HTTP {resp.status_code}")
            return {"status": "fail", "error": f"HTTP {resp.status_code}", "latency_ms": latency}
    except Exception as e:
        print(f"   ❌ Erro: {e}")
        return {"status": "fail", "error": str(e)}


def test_backend_endpoint(base_url: str) -> dict:
    """Teste 5: Verificar endpoint de diagnóstico do backend."""
    print("🔍 Teste 5: Endpoint de diagnóstico do backend...")
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.get(f"{base_url}/api/ai/ollama-diagnostic")
        
        if resp.status_code == 200:
            data = resp.json()
            overall = data.get("overall", "unknown")
            print(f"   📊 Status geral: {overall}")
            
            tests = data.get("tests", {})
            for test_name, test_result in tests.items():
                status = "✅" if test_result.get("status") == "pass" else "❌"
                print(f"      {status} {test_name}")
            
            return {"status": "pass" if overall == "healthy" else "fail", "data": data}
        else:
            print(f"   ❌ HTTP {resp.status_code}")
            return {"status": "fail", "error": f"HTTP {resp.status_code}"}
    except Exception as e:
        print(f"   ❌ Erro: {e}")
        return {"status": "fail", "error": str(e)}


def main():
    parser = argparse.ArgumentParser(description="Validação da conexão Ollama local")
    parser.add_argument("--url", default="http://localhost:11434", help="URL do Ollama")
    parser.add_argument("--model", default="gemma3:4b", help="Modelo para testar")
    parser.add_argument("--backend-url", default="http://localhost:8000", help="URL do backend FastAPI")
    parser.add_argument("--skip-backend", action="store_true", help="Pular teste do backend")
    parser.add_argument("--json", action="store_true", help="Saída em formato JSON")
    args = parser.parse_args()
    
    print("=" * 60)
    print("🎓 EduPlan AI - Validação Ollama Local")
    print("=" * 60)
    print(f"   URL: {args.url}")
    print(f"   Modelo: {args.model}")
    print()
    
    results = {}
    
    # Executar testes
    results["connectivity"] = test_connectivity(args.url)
    results["model_list"] = test_model_list(args.url)
    results["model_exists"] = test_model_exists(args.url, args.model)
    
    if results["connectivity"]["status"] == "pass" and results["model_exists"]["status"] == "pass":
        results["generation"] = test_generation(args.url, args.model)
    else:
        print("⏭️  Teste de geração pulado (conectividade ou modelo falhou)")
        results["generation"] = {"status": "skip", "error": "Pré-requisitos não atendidos"}
    
    if not args.skip_backend:
        results["backend"] = test_backend_endpoint(args.backend_url)
    else:
        results["backend"] = {"status": "skip", "error": "Pulado pelo usuário"}
    
    # Resumo
    print()
    print("=" * 60)
    print("📊 RESUMO")
    print("=" * 60)
    
    all_pass = all(r.get("status") == "pass" for r in results.values() if r.get("status") != "skip")
    some_pass = any(r.get("status") == "pass" for r in results.values())
    
    for test_name, result in results.items():
        status = result.get("status", "skip")
        icon = "✅" if status == "pass" else ("❌" if status == "fail" else "⏭️")
        print(f"   {icon} {test_name}")
    
    print()
    if all_pass:
        print("🎉 TODOS OS TESTES PASSARAM! Ollama está funcionando corretamente.")
        print(f"   Modelo: {args.model}")
        print(f"   URL: {args.url}")
    elif some_pass:
        print("⚠️  ALGUNS TESTES FALHARAM. Verifique os erros acima.")
    else:
        print("❌ TODOS OS TESTES FALHARAM. Verifique se o Ollama está rodando.")
        print("   Execute: ollama serve")
    
    print()
    
    # Saída JSON
    if args.json:
        print(json.dumps(results, indent=2, ensure_ascii=False))
    
    sys.exit(0 if all_pass else 1)


if __name__ == "__main__":
    main()
