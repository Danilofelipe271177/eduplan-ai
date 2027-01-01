# -*- coding: utf-8 -*-
"""
Enriquecimento contextual do catálogo BNCC (script canônico — B1).

- Opera SOMENTE no canônico app/static/bncc_all_skills.json.
- Preserva conteúdo complementar existente.
- Faz backup .bak antes de escrever e replica espelhos via scripts/sync_bncc_data.py.

Uso: python scripts/enrich_bncc.py
"""
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
MIN_CONTENT_LEN = 15


def generate_contextual_objectives(skill):
    hab_text = (skill.get('habilidade') or '').strip()
    componente = (skill.get('componente') or '').strip() or (skill.get('area') or '').strip() or 'Componente Curricular'
    unidade = (skill.get('unidade_tematica') or '').strip() or 'Prática Curricular'
    objeto = (skill.get('objeto_conhecimento') or '').strip() or 'Conceitos Fundamentais'

    parts = [item.strip() for item in re.split(r'[,;]\s*', hab_text) if len(item.strip()) > 5]
    objectives = []

    if objeto and objeto != 'Conceitos Fundamentais':
        objectives.append(f"• Identificar e reconhecer os conceitos essenciais de {objeto.lower()} no âmbito de {unidade.lower()}.")
    else:
        objectives.append(f"• Reconhecer os conceitos estruturantes relativos a {unidade.lower()} em {componente}.")

    if parts:
        p1 = parts[0]
        p1 = p1[0].upper() + p1[1:] if len(p1) > 1 else p1
        objectives.append(f"• {ck_part(p1)}, desenvolvendo o raciocínio crítico e conceitual.")

    if len(parts) > 1:
        p2 = parts[1]
        p2 = p2[0].upper() + p2[1:] if len(p2) > 1 else p2
        objectives.append(f"• {ck_part(p2)}, articulando teoria e aplicação prática.")
    else:
        objectives.append(f"• Aplicar os procedimentos e linguagens próprias de {componente} na resolução de situações-problema.")

    lower_hab = hab_text.lower()
    if any(w in lower_hab for w in ['respeito', 'diversidade', 'cidadan', 'ambiente', 'ético', 'sustent']):
        objectives.append("• Refletir criticamente sobre os impactos socioculturais, éticos e ambientais relacionados à temática.")
    elif any(w in lower_hab for w in ['text', 'linguag', 'comunic', 'discurs', 'leitur', 'escrit']):
        objectives.append("• Aprimorar a capacidade de expressão, escuta ativa e argumentação em diferentes mídias.")
    elif any(w in lower_hab for w in ['cálcul', 'númer', 'geometr', 'quantidad', 'gráfico', 'operaç']):
        objectives.append("• Comunicar raciocínios e estratégias matemáticas utilizando registros orais, pictóricos ou simbólicos.")
    else:
        objectives.append("• Compartilhar descobertas e produções com a turma, fortalecendo a autoavaliação e o trabalho colaborativo.")

    return "\n".join(objectives)


def ck_part(p):
    for pref in ['e ', 'a fim de ', 'para ', 'de modo a ']:
        if p.lower().startswith(pref):
            p = p[len(pref):].strip()
            p = p[0].upper() + p[1:] if len(p) > 1 else p
    return p


def generate_commentary(skill):
    hab_text = (skill.get('habilidade') or '').strip()
    componente = (skill.get('componente') or '').strip() or (skill.get('area') or '').strip() or 'o componente curricular'
    unidade = (skill.get('unidade_tematica') or '').strip() or 'esta unidade temática'
    objeto = (skill.get('objeto_conhecimento') or '').strip() or 'os objetos de conhecimento previstos'

    first_word = hab_text.split(' ')[0].strip().lower() if hab_text else 'compreender'
    first_word = re.sub(r'[^a-zà-ÿ ]', '', first_word).strip() or 'compreender'

    explicacoes = {
        'identificar': 'envolve o reconhecimento, a localização e a discriminação de elementos, conceitos ou propriedades essenciais',
        'reconhecer': 'pressupõe a percepção e a validação de características distintivas a partir de vivências e conhecimentos prévios',
        'comparar': 'exige o estabelecimento de relações de semelhança, diferença, proporção ou equivalência entre dois ou mais elementos',
        'analisar': 'demanda a decomposição de um todo em suas partes constitutivas para compreender suas relações e significados',
        'compreender': 'requer a apropriação do sentido e a capacidade de interpretar e reformular conceitos com autonomia',
        'classificar': 'envolve a organização e o agrupamento de dados ou objetos a partir de critérios pré-estabelecidos ou descobertos',
        'descrever': 'pressupõe a explicitação detalhada de características, etapas, processos ou fenômenos observados',
        'relacionar': 'demanda a conexão lógica e causal entre conceitos, fenômenos, dados ou contextos distintos',
        'explicar': 'exige a articulação de justificativas, causas e consequências de forma estruturada e compreensível',
        'avaliar': 'envolve a emissão de julgamentos fundamentados com base em critérios técnicos, éticos ou conceituais',
        'produzir': 'demanda a criação autoral, mobilizando técnicas e conhecimentos na elaboração de produções concretas',
        'resolver': 'requer a mobilização de estratégias cognitivas para enfrentar situações-problema e encontrar soluções viáveis',
        'investigar': 'pressupõe a formulação de hipóteses, a coleta de dados, a testagem e a síntese de evidências empíricas ou teóricas',
        'experimentar': 'envolve a vivência prática, sensorial e participativa com materiais, linguagens ou ferramentas',
        'valorizar': 'pressupõe o desenvolvimento de atitudes éticas, de respeito mútuo e de reconhecimento da importância sociocultural',
        'utilizar': 'demanda a aplicação prática e funcional de ferramentas, linguagens ou conceitos em contextos significativos',
        'selecionar': 'exige a tomada de decisão fundamentada na escolha de recursos, dados ou estratégias mais adequados à finalidade proposta'
    }

    v_exp = explicacoes.get(first_word, f"orienta o desenvolvimento de processos cognitivos e estratégias essenciais para a aprendizagem em {componente}")

    comentario = (
        f"A habilidade está estruturada na unidade temática de {unidade.lower()} com foco em {objeto.lower()}. "
        f"O processo cognitivo de '{first_word}' {v_exp}. "
        f"Para a mediação pedagógica em {componente}, recomenda-se articular atividades investigativas, desafios práticos e momentos de discussão coletiva, "
        f"promovendo o protagonismo dos estudantes. A avaliação deve ser formativa, valorizando as evidências de aprendizagem e o pensamento crítico."
    )
    return comentario


def _has_content(s):
    mf = s.get('conteudo_complementar') or {}
    obj = str(mf.get('objetivos_aprendizagem') or '').strip()
    com = str(mf.get('comentarios') or '').strip()
    return len(obj) > MIN_CONTENT_LEN and len(com) > MIN_CONTENT_LEN


def main():
    if not os.path.exists(CANONICAL):
        print(f"Canônico não encontrado: {CANONICAL}")
        sys.exit(1)

    with open(CANONICAL, 'r', encoding='utf-8') as f:
        skills = json.load(f)

    enriched = 0
    preserved = 0

    for s in skills:
        cod = s.get('codigo', '')
        tag = s.get('tag')
        is_rn = tag == 'Diretrizes do RN' or cod.startswith('RN-COMP') or cod.endswith('RN')
        is_comp = 'CO' in cod or s.get('componente') == 'Computação'

        if not is_rn and not is_comp:
            s['tag'] = 'BNCC'

        if _has_content(s):
            preserved += 1
            continue

        mf = s.get('conteudo_complementar') or {}
        mf['objetivos_aprendizagem'] = generate_contextual_objectives(s)
        mf['comentarios'] = generate_commentary(s)
        if not mf.get('classificacao'):
            mf['classificacao'] = 'BNCC'
        s['conteudo_complementar'] = mf
        enriched += 1

    print(f"Preservados (Reúna/enriquecidos): {preserved}")
    print(f"Enriquecidos: {enriched}")
    print(f"Total processado: {len(skills)}")

    backup = CANONICAL + ".bak"
    shutil.copy2(CANONICAL, backup)
    with open(CANONICAL, 'w', encoding='utf-8') as f:
        json.dump(skills, f, ensure_ascii=False, indent=2)

    print(f"Canônico atualizado (backup em {backup}). Sincronizando espelhos...")
    sync = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sync_bncc_data.py')
    r = subprocess.run([sys.executable, sync], capture_output=True, text=True)
    print(r.stdout.strip())
    if r.returncode != 0:
        print(r.stderr.strip())
        sys.exit(r.returncode)


if __name__ == '__main__':
    main()
