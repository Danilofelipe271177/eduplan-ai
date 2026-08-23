# -*- coding: utf-8 -*-
"""
Script de Teste de Integração e Geração com Ollama (gemma3:4b)
Gera 2 planos de aula completos e estruturados via API do backend EduPlan AI.
"""
import sys
import os
import json
import time

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.abspath("."))
import app.web_server as ws

print("=" * 70)
print("  🧪 TESTE DE CONECTIVIDADE COM O MOTOR OLLAMA (gemma3:4b)")
print("=" * 70)

# 1. Teste de Conexão
test_req = ws.TestAIConnectionRequest(
    provider="ollama",
    ollama_url="http://localhost:11434",
    ollama_model="gemma3:4b"
)
test_res = ws.test_ai_connection(test_req)
print(f"Status da Conexão: {'✓ SUCESSO' if test_res.get('success') else '❌ FALHA'}")
print(f"Modelo Ativo: {test_res.get('model')}")
print(f"Latência: {test_res.get('latency_ms')} ms")
print(f"Mensagem: {test_res.get('message')}")
print(f"Modelos Instalados: {test_res.get('models')}")

print("\n" + "=" * 70)
print("  📚 GERAÇÃO DO PLANO DE AULA 1: MATEMÁTICA (5º ANO - EF05MA01)")
print("  Metodologia: Gamificação e Abordagem Maker")
print("=" * 70)

plan1_req = ws.GeneratePlanRequest(
    skill_codes=["EF05MA01"],
    target_grade="5º Ano do Ensino Fundamental",
    duration="2 aulas (100 min)",
    methodology="gamificada_maker",
    custom_instructions="Tema: O Enigma dos Grandes Números e o Sistema Decimal. Recursos: Cartas com desafios, ábacos artesanais e tabuleiros gamificados.",
    ai_provider="ollama",
    ollama_url="http://localhost:11434",
    ollama_model="gemma3:4b"
)

t0 = time.time()
res1 = ws.generate_ai_lesson_plan(plan1_req)
t1 = time.time()

p1 = res1.get("plan", {})
print(f"\n[Plano 1 Gerado em {t1 - t0:.2f}s | Motor: {res1.get('ai_engine')}]")
print(f"📌 Título: {p1.get('title')}")
print(f"🎯 Tema Central: {p1.get('tema_central')}")
print(f"🏫 Nível & Duração: {p1.get('target_grade')} | {p1.get('duration')}")
print(f"🧩 Metodologia: {p1.get('methodology')}")

print("\n🎯 Objetivos de Aprendizagem:")
for obj in p1.get("objectives", []):
    print(f"  • {obj}")

print("\n⏳ Sequência Didática (Linha do Tempo):")
for step in p1.get("timeline", []):
    print(f"  👉 {step.get('fase')} ({step.get('tempo')})")
    print(f"     {step.get('descricao')}")

print("\n📦 Recursos Didáticos:")
for rec in p1.get("resources", []):
    print(f"  • {rec}")

print(f"\n📊 Avaliação Formativa ({p1.get('evaluation', {}).get('tipo', 'Formativa')}):")
for crit in p1.get("evaluation", {}).get("criterios", []):
    print(f"  • {crit}")

print(f"\n♿ Inclusão & AEE:")
for inc in p1.get("inclusion", {}).get("estrategias", []):
    print(f"  • {inc}")

print(f"\n💡 Dica Pedagógica do Especialista:")
print(f"  {p1.get('pedagogical_notes')}")


print("\n" + "=" * 70)
print("  📚 GERAÇÃO DO PLANO DE AULA 2: LINGUAGENS (ENSINO MÉDIO - EM13LGG101)")
print("  Metodologia: Ensino por Investigação e Análise Crítica de Mídias")
print("=" * 70)

plan2_req = ws.GeneratePlanRequest(
    skill_codes=["EM13LGG101"],
    target_grade="1ª a 3ª Série do Ensino Médio",
    duration="2 aulas (100 min)",
    methodology="investigativa",
    custom_instructions="Tema: Desinformação, Algoritmos de Redes Sociais e a Circulação de Discursos na Era Digital. Recursos: Análise de notícias reais, smartphones/computadores e infográficos.",
    ai_provider="ollama",
    ollama_url="http://localhost:11434",
    ollama_model="gemma3:4b"
)

t2 = time.time()
res2 = ws.generate_ai_lesson_plan(plan2_req)
t3 = time.time()

p2 = res2.get("plan", {})
print(f"\n[Plano 2 Gerado em {t3 - t2:.2f}s | Motor: {res2.get('ai_engine')}]")
print(f"📌 Título: {p2.get('title')}")
print(f"🎯 Tema Central: {p2.get('tema_central')}")
print(f"🏫 Nível & Duração: {p2.get('target_grade')} | {p2.get('duration')}")
print(f"🧩 Metodologia: {p2.get('methodology')}")

print("\n🎯 Objetivos de Aprendizagem:")
for obj in p2.get("objectives", []):
    print(f"  • {obj}")

print("\n⏳ Sequência Didática (Linha do Tempo):")
for step in p2.get("timeline", []):
    print(f"  👉 {step.get('fase')} ({step.get('tempo')})")
    print(f"     {step.get('descricao')}")

print("\n📦 Recursos Didáticos:")
for rec in p2.get("resources", []):
    print(f"  • {rec}")

print(f"\n📊 Avaliação Formativa ({p2.get('evaluation', {}).get('tipo', 'Formativa')}):")
for crit in p2.get("evaluation", {}).get("criterios", []):
    print(f"  • {crit}")

print(f"\n♿ Inclusão & AEE:")
for inc in p2.get("inclusion", {}).get("estrategias", []):
    print(f"  • {inc}")

print(f"\n💡 Dica Pedagógica do Especialista:")
print(f"  {p2.get('pedagogical_notes')}")

print("\n" + "=" * 70)
print("  🎉 TODOS OS TESTES E GERAÇÕES COM OLLAMA (gemma3:4b) CONCLUÍDOS!")
print("=" * 70)
