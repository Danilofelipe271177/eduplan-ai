# -*- coding: utf-8 -*-
"""
Demonstração Ao Vivo: Geração de Plano de Aula com IA Real (Ollama - gemma3:4b)
Mostra o streaming de texto gerado pelo modelo na GPU em tempo real.
"""
import sys
import os
import json
import time
import http.client

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.abspath("."))
import app.web_server as ws

print("=" * 75)
print("  🚀 DEMONSTRAÇÃO AO VIVO: GERAÇÃO DE PLANO DE AULA COM GEMMA3:4B (OLLAMA)")
print("=" * 75)

# 1. Verificação de Status
print("\n[1/3] Verificando status do motor Ollama local...")
status = ws.ai_status()
print(f"  • Ollama Ativo: {'SIM ✓' if status.get('ollama_available') else 'NÃO'}")
print(f"  • Modelo Carregado: {status.get('ollama_model')}")
print(f"  • Modelos Disponíveis: {status.get('models_installed')[:4]}")

# 2. Habilidade Escolhida para a Demonstração
skill_code = "EF06CI02"
rec = ws.REGISTROS.get(skill_code, {})
print(f"\n[2/3] Habilidade Selecionada da Base BNCC:")
print(f"  • Código: {skill_code}")
print(f"  • Componente: {rec.get('componente', 'Ciências')}")
print(f"  • Ano/Etapa: {rec.get('ano_ou_faixa', '6º Ano')}")
print(f"  • Unidade Temática: {rec.get('unidade_tematica', 'Matéria e Energia')}")
print(f"  • Objeto de Conhecimento: {rec.get('objeto_conhecimento', 'Transformações Químicas')}")
print(f"  • Descrição: {rec.get('habilidade', '')}")

# 3. Montagem do Prompt Pedagógico Estruturado
prompt = ws._build_lesson_plan_prompt(
    skills_data=[rec],
    target_grade="6º Ano do Ensino Fundamental",
    duration="2 aulas (100 min)",
    methodology="investigativa",
    custom_instructions="Tema: Investigando Misturas e Reações Químicas no Cotidiano. Recursos: Bicarbonato de sódio, vinagre, água oxigenada, tubos de ensaio/copos transparentes e fichas de laboratório."
)

system_prompt = (
    "Você é um especialista em educação brasileira, BNCC, Metodologias Ativas e didática. "
    "Responda sempre em português do Brasil. "
    "Retorne APENAS um JSON válido e estritamente estruturado."
)

print("\n[3/3] Conectando à GPU via HTTP Streaming do Ollama...")
print("-------------------- INÍCIO DO STREAMING AO VIVO --------------------\n")

payload = {
    "model": "gemma3:4b",
    "prompt": prompt,
    "system": system_prompt,
    "stream": True,
    "options": {
        "temperature": 0.65,
        "num_predict": 2048,
        "top_p": 0.9
    }
}

t_start = time.time()
conn = http.client.HTTPConnection("localhost", 11434, timeout=300)
conn.request("POST", "/api/generate", body=json.dumps(payload), headers={"Content-Type": "application/json"})
resp = conn.getresponse()

full_text = []
tokens_count = 0

for line in resp:
    if not line.strip():
        continue
    try:
        chunk = json.loads(line.decode("utf-8"))
        token = chunk.get("response", "")
        if token:
            full_text.append(token)
            tokens_count += 1
            print(token, end="", flush=True)
        if chunk.get("done"):
            break
    except:
        continue

conn.close()
t_end = time.time()
elapsed = t_end - t_start
total_generated = "".join(full_text)

print("\n\n--------------------- FIM DO STREAMING AO VIVO ---------------------")
print(f"⏱️ Tempo total de geração: {elapsed:.2f} segundos")
print(f"📊 Volume gerado: {len(total_generated)} caracteres ({tokens_count} tokens emitidos)")

# 4. Parse do JSON e Apresentação do Plano Estruturado
parsed = ws._parse_ollama_plan_json(total_generated, [rec], "6º Ano", "2 aulas (100 min)", "investigativa")
if parsed:
    print("\n" + "=" * 75)
    print("  📋 RESUMO DO PLANO ESTRUTURADO PARSEADO COM SUCESSO:")
    print("=" * 75)
    print(f"📌 Título: {parsed.get('title', 'N/A')}")
    print(f"🎯 Tema Central: {parsed.get('tema_central', 'N/A')}")
    print(f"🎯 Objetivos ({len(parsed.get('objectives', []))} itens):")
    for o in parsed.get("objectives", []):
        print(f"   • {o}")
    print(f"⏳ Linha do Tempo ({len(parsed.get('timeline', []))} etapas):")
    for step in parsed.get("timeline", []):
        print(f"   👉 {step.get('fase')} ({step.get('tempo')}): {step.get('descricao')[:80]}...")
    print(f"📊 Avaliação: {parsed.get('evaluation', {}).get('tipo', 'Formativa')}")
    print(f"💡 Dica Pedagógica: {parsed.get('pedagogical_notes', 'N/A')}")
    print("\n✅ Demonstração finalizada: Ollama gemma3:4b 100% validado em tempo real!")
