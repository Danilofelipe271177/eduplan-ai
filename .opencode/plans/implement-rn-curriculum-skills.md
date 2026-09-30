# Plano: Implementar Habilidades do Currículo Potiguar (Ensino Fundamental e Médio)

## Resumo
Integrar **1.408 habilidades do Ensino Fundamental** (BNCC + 106 específicas RN) e **452 habilidades do Ensino Médio** (específicas RN, códigos `RNLGPOR...`) à aplicação, mantendo o mesmo padrão de filtros (`etapa`, `componente`, `ano`, `apenas_rn_comp`, etc.) e estrutura de dados existente (`bncc_all_skills.json` + `REGISTROS` backend).

---

## Fontes de Dados

| Arquivo | Abas relevantes | Qtd | Tipo |
|---------|-----------------|-----|------|
| `habilidades_curriculoRN_ensinofundamental.xlsx` | `Todas Habilidades (1.408)` | 1.408 | BNCC Nacional (códigos `EF12LP01`...) |
| | `Habilidades Específicas RN` | 106 | RN Regional (códigos `EF15LP21RN`, `EF01LP22RN`...) |
| `habilidades_curriculoRN_ensinomedio.xlsx` | `Matriz de Habilidades RN` | 452 | RN Regional EM (códigos `RNLGPOR001`...) |

---

## Mapeamento de Campos (Excel → JSON App)

### Ensino Fundamental (aba "Todas Habilidades")
| Excel | JSON App | Notas |
|-------|----------|-------|
| `Código da Habilidade` | `codigo` | Ex: `EF12LP01` |
| `Componente Curricular` | `componente` | Ex: `Língua Portuguesa` |
| `Ano / Série` | `ano_ou_faixa` | Ex: `1º Ano` |
| `Etapa` | `etapa` | `Anos Iniciais` / `Anos Finais` → normalizar para `Ensino Fundamental` |
| `Unidade Temática / Campo de Atuação` | `unidade_tematica` | |
| `Objeto de Conhecimento` | `objeto_conhecimento` | |
| `Descrição da Habilidade` | `habilidade` | |
| `Abrangência / Origem` | `tag` + `diretriz_rn` | **Nacional (BNCC)** → `tag: "BNCC"`; **Regional (RN)** → `tag: "Diretrizes do RN"`, `diretriz_rn: true` |

### Habilidades Específicas RN (EF)
| Excel | JSON App |
|-------|----------|
| `Código da Habilidade` | `codigo` (ex: `EF15LP21RN`) |
| `Componente Curricular` | `componente` |
| `Ano / Série` | `ano_ou_faixa` |
| `Etapa` | `etapa` |
| `Unidade Temática / Campo de Atuação` | `unidade_tematica` |
| `Objeto de Conhecimento` | `objeto_conhecimento` |
| `Descrição da Habilidade` | `habilidade` |
| `Abrangência / Origem` = "Regional (RN)" | `tag: "Diretrizes do RN"`, `diretriz_rn: true` |

### Ensino Médio (aba "Matriz de Habilidades RN")
| Excel | JSON App |
|-------|----------|
| `Código da Habilidade` | `codigo` (ex: `RNLGPOR001`) |
| `Área do Conhecimento` | `area` (para filtro cruzado `_AREA_CROSS_MAP`) |
| `Componente Curricular (Disciplina)` | `componente` |
| `Descrição da Habilidade Específica do RN` | `habilidade` |
| `Objetos do Conhecimento / Eixos` | `eixo` + `unidade_tematica` (split por `;`) |
| `Série / Etapa Recomendada` | `ano_ou_faixa` (ex: `1ª a 3ª Série (FGB - EM)`), `etapa: "Ensino Médio"` |
| `Status no Planejamento` | `status_planejamento` (novo campo opcional) |
| — | `tag: "Diretrizes do RN"`, `diretriz_rn: true` |

---

## Etapas do Plano

### Onda 1: Script de Conversão e Merge (Python)
**Agente: `data-engineer`**
1. Criar script `scripts/convert_rn_curriculum.py`:
   - Ler abas dos 2 arquivos Excel com `pandas`
   - Transformar cada linha para o schema JSON da aplicação
   - Separar EF Nacional vs Regional pela coluna `Abrangência / Origem`
   - Para EM: todas são RN Regional (`tag: "Diretrizes do RN"`)
   - Gerar lista unificada de dicts
2. Carregar `bncc_all_skills.json` atual → dict por `codigo`
3. **Merge inteligente**:
   - Chave: `codigo`
   - Se código já existe (ex: RN já em `diretrizes_rn.json`): preservar `mapa_foco`, mesclar campos novos não vazios
   - Se código novo: adicionar
4. Salvar `bncc_all_skills.json` atualizado (ordenado por código)
5. Validar: total esperado ≈ 1.739 (atual) + 1.408 (EF) + 452 (EM) - duplicatas ≈ **3.000+**

### Onda 2: Atualizar Backend (bncc_mcp)
**Agente: `backend-engineer`**
1. `bncc_mcp/server.py` já carrega `bncc_all_skills.json` como prioridade (linha 85-97) → **não precisa mudar código** se JSON atualizado
2. Verificar se `diretrizes_rn.json` e `diretrizes_rn_ineditas.json` ainda necessários (podem ser depreciados se tudo estiver no JSON master)
3. Atualizar `_AREA_CROSS_MAP` em `curriculum.py` e `server.py` com novas áreas/componentes do EM (ex: `lingua portuguesa` já existe, mas confirmar `sociologia`, `filosofia`, etc.)
4. Testar endpoints: `/api/skills`, `/api/filters`, `/api/stats`

### Onda 3: Atualizar Filtros e UI (Frontend)
**Agente: `frontend-engineer`**
1. `filterOptions` em `app.jsx` (linha ~450-475) já é populado dinamicamente de `allLocalSkills` → **auto-inclui** novas etapas/componentes/anos
2. Verificar se `anos_grupos` inclui "Ensino Médio" com opções `1ª Série`, `2ª Série`, `3ª Série` (atualmente só tem até 9º Ano)
   - Adicionar grupo `"Ensino Médio"` com `1ª Série (EM)`, `2ª Série (EM)`, `3ª Série (EM)`
3. Verificar se `componentes` inclui novos do EM (ex: `Sociologia`, `Filosofia`, `Física`, `Química`, `Biologia` já existem no `extraHighSchool` linha 449)
4. `apenas_rn_comp` filtro (linha 582-587) já usa `cod.endsWith('RN') || cod.startsWith('RN-COMP')` → **precisa adicionar** `cod.startsWith('RNLG')` para EM
5. Atualizar `Sidebar.jsx` / `Explorer.jsx` badge contador (linha 30) para refletir novo total

### Onda 4: Testes e Validação
**Agente: `test-engineer`**
1. Unit: script de conversão (amostras de cada aba)
2. Integração: `npx jest` (15 suites, 208 testes)
3. API: `pytest tests/test_server.py -q` (verificar `/api/skills?apenas_rn_comp=true` retorna EM RN)
4. Manual: abrir Explorer, filtrar por "Ensino Médio", "Diretrizes do RN", buscar código `RNLGPOR001`

### Onda 5: Deploy e Documentação
**Agente: `docs-reporter`**
1. `npx vercel --prod`
2. Atualizar `RELATORIO_PROMPT_API.md` ou criar `RELATORIO_CURRICULO_RN.md` com:
   - Totais por etapa/fonte
   - Mapeamento de campos
   - Como filtrar (UI + API)
   - Comandos para regenerar

---

## Equipe de Subagentes

| Agente | Papel | Arquivos principais |
|--------|-------|---------------------|
| `data-engineer` | Conversão Excel → JSON + merge | `scripts/convert_rn_curriculum.py`, `public/static/bncc_all_skills.json` |
| `backend-engineer` | Verificar/adaptar backend loading | `bncc_mcp/server.py`, `app/routes/curriculum.py` |
| `frontend-engineer` | Ajustar filtros, anos_grupos, filtro RN | `app/static/app.jsx`, `app/static/js/views/Explorer.jsx`, `app/static/js/components/Sidebar.jsx` |
| `test-engineer` | Testes unit + integração | `__tests__/`, `tests/` |
| `docs-reporter` | Documentação + deploy | `RELATORIO_CURRICULO_RN.md`, deploy Vercel |

---

## Critérios de Aceite

1. **Total de habilidades** no Explorer ≈ 3.000+ (badge atualizado)
2. **Filtro "Ensino Médio"** aparece em Etapa e Ano/Faixa (1ª/2ª/3ª Série)
3. **Filtro "Diretrizes do RN"** (`apenas_rn_comp`) retorna:
   - 106 habilidades EF (códigos `*RN`)
   - 452 habilidades EM (códigos `RNLG*`)
4. **Busca por código** `RNLGPOR001` e `EF15LP21RN` funciona
5. **API `/api/filters`** inclui novas etapas/componentes/anos
6. **Todos os testes passam** (208+)
7. **Deploy Vercel** funcional