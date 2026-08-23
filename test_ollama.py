"""
Teste direto do Ollama com streaming HTTP - gemma3:4b
"""
import sys, json, http.client, socket, logging

sys.stdout.reconfigure(encoding='utf-8')
logging.basicConfig(level=logging.INFO)

HOST = "localhost"
PORT = 11434
MODEL = "gemma3:4b"
TIMEOUT = 300  # 5 minutos


def call_ollama_stream(prompt, system="", temperature=0.7):
    payload = {
        "model": MODEL,
        "prompt": prompt,
        "system": system,
        "stream": True,
        "options": {"temperature": temperature, "num_predict": 512, "top_p": 0.9}
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    print(f"[Ollama] Conectando em {HOST}:{PORT} com modelo {MODEL}...")
    conn = http.client.HTTPConnection(HOST, PORT, timeout=TIMEOUT)
    conn.request("POST", "/api/generate", body=body,
                 headers={"Content-Type": "application/json"})
    resp = conn.getresponse()
    print(f"[Ollama] Status HTTP: {resp.status} {resp.reason}")

    full_text = []
    print("[Ollama] Gerando resposta (streaming)...")
    for i, line in enumerate(resp):
        if not line.strip():
            continue
        try:
            chunk = json.loads(line.decode("utf-8"))
            token = chunk.get("response", "")
            if token:
                full_text.append(token)
                print(token, end="", flush=True)
            if chunk.get("done"):
                break
        except json.JSONDecodeError:
            continue

    conn.close()
    print()
    return "".join(full_text).strip()


print("=" * 60)
print("TESTE 1: Geração pedagógica simples")
print("=" * 60)
r1 = call_ollama_stream(
    prompt="Liste 3 metodologias ativas para o Ensino Fundamental. Seja breve.",
    system="Você é um pedagogo especialista em BNCC. Responda em português do Brasil.",
    temperature=0.5
)
print(f"\nTotal chars: {len(r1)}")

print()
print("=" * 60)
print("TESTE 2: Geração de JSON de plano de aula")
print("=" * 60)
r2 = call_ollama_stream(
    prompt='''Gere um JSON para plano de aula sobre Algoritmos para 5 ano do Ensino Fundamental.
Use EXATAMENTE esta estrutura:
{"title": "...", "objectives": ["...", "..."], "timeline": [{"fase": "1. Intro", "tempo": "15 min", "descricao": "..."}]}
Retorne SOMENTE o JSON, sem texto adicional.''',
    system="Você é um especialista em pedagogia. Retorne APENAS JSON válido. Sem markdown.",
    temperature=0.3
)
print(f"\nTotal chars: {len(r2)}")

# Testa parse do JSON
import re
text = r2.strip().replace('```json','').replace('```','').strip()
try:
    parsed = json.loads(text)
    print("JSON PARSEADO COM SUCESSO!")
    print(f"  -> Titulo: {parsed.get('title','N/A')}")
    print(f"  -> Objetivos: {len(parsed.get('objectives',[]))} items")
except:
    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            parsed = json.loads(match.group())
            print("JSON encontrado via regex!")
            print(f"  -> Titulo: {parsed.get('title','N/A')}")
        except:
            print("Nao foi possivel parsear o JSON da resposta")

print()
print("=== TESTES CONCLUIDOS ===")
