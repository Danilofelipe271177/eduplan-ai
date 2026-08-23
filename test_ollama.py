import sys, os, json, re, logging, urllib.request, urllib.error

sys.stdout.reconfigure(encoding='utf-8')
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger('test-ollama')

OLLAMA_BASE_URL = 'http://localhost:11434'
OLLAMA_MODEL = 'gemma3:4b'
OLLAMA_TIMEOUT = 120

def _ollama_available():
    try:
        req = urllib.request.Request(f'{OLLAMA_BASE_URL}/api/tags', method='GET')
        with urllib.request.urlopen(req, timeout=5) as r:
            data = json.loads(r.read().decode())
            models = [m['name'] for m in data.get('models', [])]
            available = any(OLLAMA_MODEL in m for m in models)
            return available, models
    except Exception as e:
        return False, []

def _call_ollama(prompt, system='', temperature=0.7):
    url = f'{OLLAMA_BASE_URL}/api/generate'
    payload = {
        'model': OLLAMA_MODEL,
        'prompt': prompt,
        'system': system,
        'stream': False,
        'options': {'temperature': temperature, 'num_predict': 512, 'top_p': 0.9}
    }
    body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
    req = urllib.request.Request(url, data=body, headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=OLLAMA_TIMEOUT) as resp:
        result = json.loads(resp.read().decode('utf-8'))
        return result.get('response', '').strip()

print("=== TESTE 1: Status do Ollama ===")
avail, models = _ollama_available()
print(f"Disponivel: {avail}")
gemma_models = [m for m in models if 'gemma' in m.lower()]
print(f"Modelos gemma: {gemma_models}")

print()
print("=== TESTE 2: Geracao de texto pedagogico ===")
system = "Voce e um especialista em pedagogia brasileira. Responda em portugues do Brasil."
prompt = "Em 3 topicos curtos, liste as melhores metodologias ativas para o Ensino Fundamental."
resp = _call_ollama(prompt, system=system, temperature=0.5)
print("RESPOSTA:")
print(resp[:800])

print()
print("=== TESTE 3: Geracao de JSON pedagogico ===")
prompt_json = '''Gere um JSON com a estrutura abaixo para um plano de aula sobre Algoritmos para o 5o ano:
{"title": "titulo aqui", "objectives": ["obj1", "obj2"], "timeline": [{"fase": "1. Introducao", "tempo": "15 min", "descricao": "descricao aqui"}]}
Retorne APENAS o JSON valido.'''
resp_json = _call_ollama(prompt_json, system=system, temperature=0.4)
print("RESPOSTA JSON:")
print(resp_json[:1000])

# Tenta parsear o JSON
import re
text = resp_json.strip().replace('```json','').replace('```','').strip()
try:
    parsed = json.loads(text)
    print("\nJSON PARSEADO COM SUCESSO!")
    print(f"Titulo: {parsed.get('title','N/A')}")
except Exception:
    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            parsed = json.loads(match.group())
            print("\nJSON ENCONTRADO VIA REGEX COM SUCESSO!")
        except:
            print("\nNao foi possivel parsear o JSON")

print()
print("=== TODOS OS TESTES CONCLUIDOS ===")
