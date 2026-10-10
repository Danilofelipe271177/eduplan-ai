# Relatório de Análise - EduPlan AI & BNCC Explorer

**Data:** 10/09/2026  
**Versão:** 2.0.0-modular  

---

## 1. Visão Geral do Projeto

O **EduPlan AI & BNCC Explorer** é uma plataforma web educacional brasileira que integra:

- **Servidor MCP** para consulta à Base Nacional Comum Curricular (BNCC)
- **API REST** modularizada com FastAPI para planejamento pedagógico
- **Motor de IA** com múltiplos provedores (Gemini, Groq, Ollama)
- **Frontend** estático com interface para professores

### Arquitetura Principal

```
├── app/web_server.py          # Entrypoint FastAPI
├── app/routes/                # Rotas modulares
│   ├── curriculum.py          # Consulta BNCC
│   ├── ai.py                  # Geração de planos
│   ├── documents.py           # Upload e RAG
│   └── export.py              # Exportação
├── app/services/
│   └── ai_engine.py           # Motor de IA
├── bncc_mcp/
│   ├── server.py              # Servidor MCP
│   └── data/                  # CSVs da BNCC
└── tests/                     # Suite de testes
```

---

## 2. Resultados dos Testes

### 2.1 Resumo Executivo

| Métrica | Valor |
|---------|-------|
| **Total de testes** | 150 |
| **Testes aprovados** | 116 (77%) |
| **Testes falhos** | 34 (23%) |
| **Tempo de execução** | 197s |

### 2.2 Categorias de Falhas

#### **Falhas Críticas (34)**

| Categoria | Quantidade | Impacto |
|-----------|------------|---------|
| Rotas AI não encontradas (404) | 1 | Alto |
| Chaves de resposta incompatíveis | 8 | Médio |
| TTLDict bugs | 2 | Alto |
| Dados RN ausentes | 1 | Médio |
| Falha em endpoints de refine | 6 | Médio |
| Falhas de geração de materiais | 1 | Alto |
| Falhas de geração de objetivos | 8 | Médio |
| Falhas de geração de planos | 5 | Médio |

---

## 3. Análise Detalhada dos Problemas

### 3.1 Bug Crítico: TTLDict

**Localização:** `app/routes/documents.py:18-86`

```python
class TTLDict:
    def __init__(self, max_size: int = 50, ttl_seconds: int = 7200):
        self._max_size = max_size  # Armazenado corretamente
```

**Problema:** O teste `test_ttldict_max_size_eviction` espera `max_size=50`, mas a instância é criada com `max_size=15` na linha 88:

```python
rag_documents = TTLDict(max_size=15, ttl_seconds=7200)  # Bug: max_size=15
```

**Teste falho:**
- `test_ttldict_max_size_eviction` - Esperava 50, encontrou 15
- `test_ttldict_lru_reorder` - KeyError ao acessar chave '0'

**Correção necessária:** Ajustar `max_size` para 50 ou atualizar os testes.

### 3.2 Rota Ausente: generate-material

**Localização:** `app/routes/ai.py`

**Problema:** O endpoint `/api/ai/generate-material` não existe. A rota `generate_material_exercises` tenta acessar uma rota inexistente.

**Solução:** Adicionar a rota faltante ou corrigir o teste.

### 3.3 Incompatibilidade de Chaves de Resposta

**Testes afetados:**
- `test_api_semantic_search_endpoint_success` - Espera `expanded_terms`
- `test_api_semantic_search_with_filters` - Espera `total_results`
- `test_api_skills_with_semantic_search` - Espera `items`
- `test_api_skills_without_query` - Espera `items`

**Problema:** As rotas retornam chaves diferentes das esperadas pelos testes.

| Rota | Chave retornada | Chave esperada |
|------|-----------------|----------------|
| `/api/semantic-search` | `items` | `expanded_terms` |
| `/api/skills` | `skills` | `items` |

### 3.4 Dados de Diretrizes RN Ausentes

**Teste:** `test_rn_skills_integrated_in_catalogo`

**Problema:** O código `RN-GEO-08` não está presente no catálogo.

**Causa provável:** O JSON de diretrizes RN (`diretrizes_rn.json`) não contém todas as habilidades esperadas ou não foi corretamente integrado.

### 3.5 Falhas nos Endpoints de Refinamento

**Testes afetados:**
- `test_refine_plan_inclusion_aee`
- `test_refine_plan_more_practical`
- `test_refine_plan_adjust_time`
- `test_refine_plan_formative_eval`
- `test_refine_plan_custom_prompt`

**Problema:** O endpoint `/api/ai/refine-lesson-plan` / `/api/ai/refine-plan` retorna apenas dados parciais, sem campos como `duration` e `pedagogical_notes`.

**Análise do código (`ai.py:113-130`):**

```python
def refine_lesson_plan(req: RefinePlanRequest):
    plan = dict(req.current_plan)
    ref_type = req.refinement_type.lower()
    
    if "pratico" in ref_type or "maker" in ref_type:
        plan["visao_geral"] = f"..."
        for atv in plan.get("atividades", []):
            atv["descricao"] = f"..."
    elif "inclusao" in ref_type or "dua" in ref_type:
        for atv in plan.get("atividades", []):
            atv["diferenciacao"] = f"..."
    elif "tempo" in ref_type or "duracao" in ref_type:
        plan["duration"] = "1 Aula (50 min)"
        plan["duracao"] = "1 Aula (50 min)"
    
    return {"status": "success", "plan": plan}
```

**Problemas identificados:**
1. Não há tratamento para refinamento de avaliação
2. Campo `pedagogical_notes` nunca é preenchido
3. O plano retornado não contém `duration` para todos os tipos de refinamento

### 3.6 Falha de Health Check

**Teste:** `test_health_check`

**Problema:** `KeyError: 'app'` - O teste espera uma chave que não existe na resposta.

**Solução:** Verificar a estrutura da resposta do endpoint `/api/health`.

---

## 4. Análise de Segurança

### 4.1 Proteção contra Prompt Injection

**Implementado em:** `app/services/ai_engine.py:22-52`

```python
_INJECTION_PATTERNS = [
    r'(?i)(ignore|disregard|esqueça|ignore)\s+(all\s+)?(previous|anterior|todas?\s+as?)\s+(instructions|instruções|ordens)',
    r'(?i)(you\s+are\s+now|agora\s+você\s+é|passe\s+a\s+ser)',
    ...
]
```

**Avaliação:** ✅ Boa implementação de sanitização de input.

### 4.2 Validação de Magic Bytes PDF

**Implementado em:** `app/routes/documents.py:91-96`

```python
def _validate_pdf_magic_bytes(content_bytes: bytes) -> bool:
    if len(content_bytes) < 5:
        return False
    header = content_bytes[:5]
    return header == b'%PDF-'
```

**Avaliação:** ✅ Validação adequada para prevenir uploads maliciosos.

### 4.3 Rate Limiting

**Implementado em:** `app/core/rate_limiter.py`

**Avaliação:** ✅ Sistema de rate limiting implementado com headers informativos.

### 4.4 Circuit Breaker

**Implementado em:** `app/core/circuit_breaker.py`

**Avaliação:** ✅ Padrão Circuit Breaker implementado para chamadas de IA.

---

## 5. Análise de Performance

### 5.1 Tempo de Execução dos Testes

- **Total:** 197 segundos (~3.3 minutos)
- **Testes AI:** ~60% do tempo (chamadas simuladas)

### 5.2 Uso de Memória

- **Registros BNCC:** ~1772 habilidades carregadas em memória
- **Cache semântico:** Limite de 200 entradas
- **TTLDict:** Máximo 15 entradas com TTL de 2 horas

### 5.3 Oportunidades de Otimização

1. **Cache de resultados AI:** Implementar cache para respostas determinísticas
2. **Lazy loading:** Carregar dados BNCC sob demanda
3. **Conexão HTTP reutilizável:** Já implementado via `_get_http_client()`

---

## 6. Cobertura de Testes

### 6.1 Módulos com Boa Cobertura

| Módulo | Testes | Status |
|--------|--------|--------|
| `bncc_mcp/server.py` | 20+ | ✅ Excelente |
| `app/routes/curriculum.py` | 15+ | ✅ Boa |
| `app/core/rate_limiter.py` | 5+ | ✅ Adequada |

### 6.2 Módulos com Cobertura Insuficiente

| Módulo | Testes | Status |
|--------|--------|--------|
| `app/routes/documents.py` | 4 | ⚠️ Parcial |
| `app/routes/export.py` | 2 | ⚠️ Parcial |
| `app/services/docx_generator.py` | 0 | ❌ Ausente |
| `app/services/rubrics_generator.py` | 0 | ❌ Ausente |

---

## 7. Dependências e Compatibilidade

### 7.1 Dependências Principais

```
fastapi>=0.110.0
uvicorn>=0.28.0
pydantic>=2.6.0
google-genai>=0.1.0
httpx>=0.24.0
```

### 7.2 Compatibilidade

- **Python:** 3.10+ (requisito do pyproject.toml)
- **Plataforma:** Multiplataforma (Windows, Linux, macOS)
- **Deploy:** Vercel (configurado via vercel.json)

### 7.3 Avisos de Depreciação

```
PyPDF2 is deprecated. Please move to the pypdf library instead.
```

**Recomendação:** Substituir `PyPDF2` por `pypdf` em `bncc_mcp/pdf_loader.py`.

---

## 8. Recomendações

### 8.1 Correções Urgentes (P0)

1. **Corrigir TTLDict:**
   ```python
   # documents.py:88
   rag_documents = TTLDict(max_size=50, ttl_seconds=7200)  # Era 15
   ```

2. **Adicionar rota faltante:**
   ```python
   # ai.py - Adicionar endpoint
   @router.post("/generate-material")
   async def generate_material(req: Dict[str, Any]):
       # Implementação...
   ```

3. **Corrigir chaves de resposta:**
   - `/api/skills` → retornar `items` em vez de `skills`
   - `/api/semantic-search` → adicionar `expanded_terms`

### 8.2 melhorias de Médio Prazo (P1)

1. **Expandir endpoint de refinamento:**
   - Adicionar campos `duration`, `pedagogical_notes`
   - Implementar refinamento de avaliação

2. **Integrar dados RN completos:**
   - Verificar `diretrizes_rn.json`
   - Garantir presença de todos os códigos esperados

3. **Substituir PyPDF2 por pypdf:**
   - Atualizar `requirements.txt`
   - Atualizar `pyproject.toml`
   - Refatorar `pdf_loader.py`

### 8.3 Melhorias de Longo Prazo (P2)

1. **Expandir cobertura de testes:**
   - `docx_generator.py`
   - `rubrics_generator.py`
   - `export.py`

2. **Implementar cache de IA:**
   - Para respostas determinísticas
   - Reduzir chamadas a APIs externas

3. **Adicionar testes de integração:**
   - Fluxo completo de geração de plano
   - Upload + RAG + Geração

---

## 9. Conclusão

O **EduPlan AI & BNCC Explorer** é uma aplicação robusta e bem estruturada, com arquitetura modular e boas práticas de segurança. A maioria dos testes (77%) passa com sucesso, indicando que o sistema funciona corretamente para os casos principais.

**Pontos fortes:**
- ✅ Arquitetura modular e organizada
- ✅ Sistema de rate limiting implementado
- ✅ Proteção contra prompt injection
- ✅ Circuit Breaker para chamadas de IA
- ✅ Validação de uploads PDF

**Áreas de melhoria:**
- ⚠️ 34 testes falhos (23%)
- ⚠️ TTLDict com configuração incorreta
- ⚠️ Rota de geração de materiais ausente
- ⚠️ Incompatibilidade de chaves de resposta
- ⚠️ Cobertura de testes em módulos de exportação

**Prioridade imediata:** Corrigir os bugs críticos identificados (TTLDict, rota faltante, chaves de resposta) para atingir 100% de aprovação nos testes.

---

*Relatório gerado automaticamente em 10/09/2026*
