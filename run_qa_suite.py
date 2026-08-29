# -*- coding: utf-8 -*-
"""
Executor de Bateria de Testes Automatizados de Backend de QA
Testa todos os endpoints da API BNCC AI:
- /api/health
- /api/ai/status
- /api/ai/test-connection
- /api/ai/generate-objectives (EF09MA01, EM13MAT101, EF01CI01, EF05CO01)
- /api/ai/generate-lesson-plan (Múltiplas disciplinas, anos, metodologias)
- /api/ai/refine-plan / /api/ai/refine-lesson-plan (Inclusão/AEE, Prática, Tempo, Avaliação, Custom)
- /api/ai/generate-material (Exercícios didáticos A4)
"""
import sys
import os
import time
import json
from datetime import datetime

# Garante o path para importar app
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from app.web_server import app

def run_test_battery():
    client = TestClient(app)
    results = []
    
    print("=" * 80)
    print("INICIANDO BATERIA DE TESTES DE QA - API BNCC EXPLORER & AI LESSON PLANNER")
    print(f"Data/Hora: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 80)

    def log_test(test_id, name, endpoint, method, status_code, latency_ms, passed, details, engine=None):
        res = {
            "test_id": test_id,
            "name": name,
            "endpoint": endpoint,
            "method": method,
            "status_code": status_code,
            "latency_ms": round(latency_ms, 2),
            "passed": passed,
            "engine": engine or "N/A",
            "details": details
        }
        results.append(res)
        status_str = "[PASS]" if passed else "[FAIL]"
        engine_str = f" | Engine: {engine}" if engine else ""
        print(f"{status_str} {test_id} - {name} ({method} {endpoint}) - {res['status_code']} in {res['latency_ms']}ms{engine_str}")
        return res

    # ------------------------------------------------------------------------
    # 1. Health e Status
    # ------------------------------------------------------------------------
    t0 = time.time()
    r = client.get("/api/health")
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200 and r.json().get("status") == "healthy"
    log_test("TC-01", "Health Check API", "/api/health", "GET", r.status_code, lat, passed, r.json())

    t0 = time.time()
    r = client.get("/api/ai/status")
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200 and r.json().get("status") == "ready"
    log_test("TC-02", "AI Engine Status Check", "/api/ai/status", "GET", r.status_code, lat, passed, r.json())

    # ------------------------------------------------------------------------
    # 2. Test Connection
    # ------------------------------------------------------------------------
    t0 = time.time()
    r = client.post("/api/ai/test-connection", json={"provider": "auto"})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200 and r.json().get("success") is True
    log_test("TC-03", "Test AI Connection - Auto Provider", "/api/ai/test-connection", "POST", r.status_code, lat, passed, r.json())

    t0 = time.time()
    r = client.post("/api/ai/test-connection", json={"provider": "gemini", "gemini_key": ""})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200
    log_test("TC-04", "Test AI Connection - Gemini (Missing Key handling)", "/api/ai/test-connection", "POST", r.status_code, lat, passed, r.json())

    t0 = time.time()
    r = client.post("/api/ai/test-connection", json={"provider": "groq", "groq_key": ""})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200
    log_test("TC-05", "Test AI Connection - Groq (Missing Key handling)", "/api/ai/test-connection", "POST", r.status_code, lat, passed, r.json())

    # ------------------------------------------------------------------------
    # 3. Generate Objectives (/api/ai/generate-objectives)
    # ------------------------------------------------------------------------
    obj_cases = [
        ("EF09MA01", "Matemática", "9º Ano", "Números reais e notação científica"),
        ("EM13MAT101", "Matemática", "Ensino Médio - 1ª Série", "Funções e modelagem matemática"),
        ("EF01CI01", "Ciências", "1º Ano", "Corpo humano e sentidos"),
        ("EF05CO01", "Computação", "5º Ano", "Algoritmos e passos lógicos ordenados"),
    ]

    for idx, (code, subject, grade, theme) in enumerate(obj_cases, start=6):
        payload = {
            "skill_codes": [code],
            "subject": subject,
            "target_grade": grade,
            "theme": theme,
            "ai_provider": "auto"
        }
        t0 = time.time()
        r = client.post("/api/ai/generate-objectives", json=payload)
        lat = (time.time() - t0) * 1000
        if r.status_code == 200:
            data = r.json()
            objs = data.get("objectives", [])
            has_objs = isinstance(objs, list) and len(objs) >= 2
            passed = has_objs and all(len(o) > 20 for o in objs)
            detail = {"objectives_count": len(objs), "sample_objective": objs[0] if objs else ""}
        else:
            passed = False
            detail = r.text
        log_test(f"TC-{idx:02d}", f"Generate Objectives - {code} ({subject})", "/api/ai/generate-objectives", "POST", r.status_code, lat, passed, detail)

    # Multi-skill objectives
    t0 = time.time()
    r = client.post("/api/ai/generate-objectives", json={
        "skill_codes": ["EF09MA01", "EF05CO01"],
        "subject": "Matemática & Computação",
        "target_grade": "Ensino Fundamental",
        "theme": "Algoritmos aplicados a representação numérica",
        "ai_provider": "auto"
    })
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 200 and len(r.json().get("objectives", [])) >= 2
    log_test("TC-10", "Generate Objectives - Interdisciplinar Multi-Skill", "/api/ai/generate-objectives", "POST", r.status_code, lat, passed, {"count": len(r.json().get("objectives", []))})

    # Error cases: empty skill list (400)
    t0 = time.time()
    r = client.post("/api/ai/generate-objectives", json={"skill_codes": []})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 400
    log_test("TC-11", "Generate Objectives - Error Validation (Empty Skills 400)", "/api/ai/generate-objectives", "POST", r.status_code, lat, passed, r.json())

    # Error cases: not found skill (404)
    t0 = time.time()
    r = client.post("/api/ai/generate-objectives", json={"skill_codes": ["XX99ZZ99"]})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 404
    log_test("TC-12", "Generate Objectives - Error Validation (Not Found 404)", "/api/ai/generate-objectives", "POST", r.status_code, lat, passed, r.json())

    # ------------------------------------------------------------------------
    # 4. Generate Lesson Plan (/api/ai/generate-lesson-plan)
    # ------------------------------------------------------------------------
    plan_cases = [
        (["EF09MA01"], "9º Ano do Ensino Fundamental", "2 aulas (100 min)", "metodologias_ativas", "Matemática 9º Ano"),
        (["EM13MAT101"], "Ensino Médio - 1ª Série", "2 aulas (100 min)", "investigativa", "Matemática EM"),
        (["EF01CI01"], "1º Ano do Ensino Fundamental", "1 aula (50 min)", "gamificada_maker", "Ciências 1º Ano"),
        (["EF05CO01"], "5º Ano do Ensino Fundamental", "2 aulas (100 min)", "metodologias_ativas", "Computação 5º Ano"),
        (["EF08HI03"], "8º Ano do Ensino Fundamental", "2 aulas (100 min)", "expositiva_dialogada", "História 8º Ano"),
    ]

    last_plan = None
    for idx, (skills, grade, dur, meth, label) in enumerate(plan_cases, start=13):
        payload = {
            "skill_codes": skills,
            "target_grade": grade,
            "duration": dur,
            "methodology": meth,
            "custom_instructions": "Foco em engajamento ativo e avaliação formativa com rubricas.",
            "classroom_description": "Turma de 30 estudantes com perfis de aprendizagem diversos.",
            "ai_provider": "auto"
        }
        t0 = time.time()
        r = client.post("/api/ai/generate-lesson-plan", json=payload)
        lat = (time.time() - t0) * 1000
        engine = None
        if r.status_code == 200:
            data = r.json()
            plan = data.get("plan", {})
            engine = data.get("ai_engine", "unknown")
            last_plan = plan
            # Validação rigorosa da estrutura pedagógica
            has_title = bool(plan.get("title"))
            has_visao = bool(plan.get("visao_geral"))
            has_timeline = isinstance(plan.get("timeline"), list) and len(plan.get("timeline")) >= 3
            has_materials = "materiais" in plan or "resources" in plan
            has_inclusion = "diferenciacao" in plan or "inclusion" in plan
            passed = has_title and has_visao and has_timeline and has_materials and has_inclusion
            detail = {
                "title": plan.get("title"),
                "timeline_stages": len(plan.get("timeline", [])),
                "ai_engine": engine
            }
        else:
            passed = False
            detail = r.text
        log_test(f"TC-{idx:02d}", f"Generate Lesson Plan - {label} ({meth})", "/api/ai/generate-lesson-plan", "POST", r.status_code, lat, passed, detail, engine=engine)

    # Error cases: empty skill list (400)
    t0 = time.time()
    r = client.post("/api/ai/generate-lesson-plan", json={"skill_codes": []})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 400
    log_test("TC-18", "Generate Lesson Plan - Error Validation (Empty Skills 400)", "/api/ai/generate-lesson-plan", "POST", r.status_code, lat, passed, r.json())

    # Error cases: invalid skill (404)
    t0 = time.time()
    r = client.post("/api/ai/generate-lesson-plan", json={"skill_codes": ["INVALID_BNCC_CODE"]})
    lat = (time.time() - t0) * 1000
    passed = r.status_code == 404
    log_test("TC-19", "Generate Lesson Plan - Error Validation (Not Found 404)", "/api/ai/generate-lesson-plan", "POST", r.status_code, lat, passed, r.json())

    # ------------------------------------------------------------------------
    # 5. Refine Lesson Plan (/api/ai/refine-plan e /api/ai/refine-lesson-plan)
    # ------------------------------------------------------------------------
    if not last_plan:
        r_base = client.post("/api/ai/generate-lesson-plan", json={"skill_codes": ["EF09MA01"], "ai_provider": "fallback"})
        last_plan = r_base.json()["plan"]

    refine_cases = [
        ("TC-20", "/api/ai/refine-plan", "inclusion_aee", "", "Refine Plan - Inclusão / AEE"),
        ("TC-21", "/api/ai/refine-lesson-plan", "inclusion_aee", "", "Refine Lesson Plan Alias - Inclusão / AEE"),
        ("TC-22", "/api/ai/refine-plan", "more_practical", "", "Refine Plan - Dinâmica Prática Mão na Massa"),
        ("TC-23", "/api/ai/refine-plan", "adjust_time", "", "Refine Plan - Ajuste de Tempo (50 min)"),
        ("TC-24", "/api/ai/refine-plan", "formative_eval", "", "Refine Plan - Avaliação Formativa e Bilhete de Saída"),
        ("TC-25", "/api/ai/refine-plan", "custom", "Incluir rotação por estações de aprendizagem com cartões-desafio.", "Refine Plan - Custom Professor Prompt"),
    ]

    for test_id, endpoint, r_type, c_prompt, name in refine_cases:
        payload = {
            "current_plan": json.loads(json.dumps(last_plan)),  # deepcopy
            "refinement_type": r_type,
            "custom_prompt": c_prompt
        }
        t0 = time.time()
        r = client.post(endpoint, json=payload)
        lat = (time.time() - t0) * 1000
        if r.status_code == 200:
            data = r.json()
            ref_plan = data.get("plan", {})
            if r_type == "inclusion_aee":
                strat = ref_plan.get("inclusion", {}).get("estrategias", [])
                passed = any("assistiva" in s.lower() or "visual" in s.lower() for s in strat)
                detail = {"inclusion_strategies_count": len(strat)}
            elif r_type == "more_practical":
                tl = ref_plan.get("timeline", [])
                passed = any("prática" in t.get("descricao", "").lower() or "gamificado" in t.get("descricao", "").lower() for t in tl)
                detail = {"timeline_refined": True}
            elif r_type == "adjust_time":
                dur = ref_plan.get("duration", "")
                passed = "50 min" in dur
                detail = {"duration": dur}
            elif r_type == "formative_eval":
                crit = ref_plan.get("evaluation", {}).get("criterios", [])
                passed = any("formativa" in c.lower() or "saída" in c.lower() for c in crit)
                detail = {"evaluation_criteria_count": len(crit)}
            elif r_type == "custom":
                notes = ref_plan.get("pedagogical_notes", "")
                passed = c_prompt in notes
                detail = {"pedagogical_notes": notes[:80] + "..."}
            else:
                passed = True
                detail = {}
        else:
            passed = False
            detail = r.text
        log_test(test_id, name, endpoint, "POST", r.status_code, lat, passed, detail)

    # ------------------------------------------------------------------------
    # 6. Generate Material (/api/ai/generate-material)
    # ------------------------------------------------------------------------
    mat_payload = {
        "material_type": "exercises",
        "theme": "Pensamento Computacional e Algoritmos no Cotidiano",
        "education_level": "Ensino Fundamental - Anos Iniciais",
        "bncc_code": "EF05CO01",
        "tone": "ludico"
    }
    t0 = time.time()
    r = client.post("/api/ai/generate-material", json=mat_payload)
    lat = (time.time() - t0) * 1000
    if r.status_code == 200:
        data = r.json()
        qs = data.get("questions", [])
        passed = len(qs) >= 2 and all("statement" in q and "options" in q for q in qs)
        detail = {"questions_generated": len(qs), "theme": data.get("theme")}
    else:
        passed = False
        detail = r.text
    log_test("TC-26", "Generate Educational Material - A4 Exercises", "/api/ai/generate-material", "POST", r.status_code, lat, passed, detail)

    # ------------------------------------------------------------------------
    # Sumário Final
    # ------------------------------------------------------------------------
    total_tests = len(results)
    passed_tests = sum(1 for x in results if x["passed"])
    failed_tests = total_tests - passed_tests
    avg_latency = sum(x["latency_ms"] for x in results) / total_tests

    summary = {
        "timestamp": datetime.now().isoformat(),
        "total_tests": total_tests,
        "passed": passed_tests,
        "failed": failed_tests,
        "success_rate_percent": round((passed_tests / total_tests) * 100, 2),
        "avg_latency_ms": round(avg_latency, 2),
        "results": results
    }

    print("=" * 80)
    print(f"RELATÓRIO DE QA CONCLUÍDO: {passed_tests}/{total_tests} testes passaram ({summary['success_rate_percent']}%)")
    print(f"Latência Média: {summary['avg_latency_ms']} ms")
    print("=" * 80)

    # Salva relatório em arquivo JSON para persistência
    out_file = os.path.join(os.path.dirname(__file__), "qa_test_report.json")
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f"Relatório exportado com sucesso para: {out_file}")

    return summary

if __name__ == "__main__":
    run_test_battery()
