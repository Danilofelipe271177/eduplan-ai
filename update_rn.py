import json
import re

with open('app/static/bncc_all_skills.json', 'r', encoding='utf-8') as f:
    skills = json.load(f)

print(f"Total de habilidades carregadas: {len(skills)}")

def get_objectives(skill):
    hab = skill.get('habilidade', '').strip()
    comp = skill.get('componente', '').strip() or skill.get('area', '').strip() or 'Componente Curricular'
    unid = skill.get('unidade_tematica', '').strip() or 'Prática Curricular'
    obj = skill.get('objeto_conhecimento', '').strip() or 'Conceitos Fundamentais'
    
    parts = [p.strip() for p in hab.replace(';', ',').split(',') if len(p.strip()) > 8]
    
    objs = []
    if obj and obj != 'Conceitos Fundamentais':
        objs.append(f"• Identificar e compreender as noções essenciais de {obj.lower()} na unidade de {unid.lower()}.")
    else:
        objs.append(f"• Reconhecer e mobilizar os conceitos estruturantes de {unid.lower()} em {comp}.")
        
    if parts:
        p1 = parts[0]
        p1 = p1[0].upper() + p1[1:] if len(p1) > 1 else p1
        objs.append(f"• {p1}, desenvolvendo raciocínio investigativo e autonomia.")
        
    if len(parts) > 1:
        p2 = parts[1]
        for pref in ['e ', 'a fim de ', 'para ', 'de modo a ']:
            if p2.lower().startswith(pref):
                p2 = p2[len(pref):].strip()
        p2 = p2[0].upper() + p2[1:] if len(p2) > 1 else p2
        objs.append(f"• {p2}, articulando teoria e situações práticas.")
    else:
        objs.append(f"• Aplicar os procedimentos e metodologias próprias de {comp} na resolução de situações-problema.")

    lower = hab.lower()
    if any(k in lower for k in ['respeito', 'diversidade', 'cidadan', 'ambiente', 'ético', 'sustent']):
        objs.append("• Refletir criticamente sobre a importância do respeito à diversidade, sustentabilidade e ética social.")
    elif any(k in lower for k in ['text', 'linguag', 'comunic', 'discurs', 'leitur', 'escrit']):
        objs.append("• Aprimorar a capacidade de expressão oral e escrita, escuta atenta e argumentação fundamentada.")
    elif any(k in lower for k in ['cálcul', 'númer', 'geometr', 'quantidad', 'gráfico', 'operaç']):
        objs.append("• Desenvolver a representação e comunicação de estratégias matemáticas em múltiplos registros.")
    else:
        objs.append("• Compartilhar descobertas e conclusões com os colegas, promovendo a cooperação e a autoavaliação formativa.")
        
    return "\n".join(objs)

def get_commentary(skill):
    hab = skill.get('habilidade', '').strip()
    comp = skill.get('componente', '').strip() or skill.get('area', '').strip() or 'o componente curricular'
    unid = skill.get('unidade_tematica', '').strip() or 'esta unidade temática'
    obj = skill.get('objeto_conhecimento', '').strip() or 'os objetos de conhecimento curriculares'
    
    first_word = hab.split(' ')[0].strip().lower() if hab else 'desenvolver'
    first_word = re.sub(r'[^a-záàâãéêíóôõúç]', '', first_word)
    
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
        'produzir': 'demanda a criação autoral, mobilizando técnicas, conhecimentos e criatividade na elaboração de produções concretas',
        'resolver': 'requer a mobilização de estratégias cognitivas para enfrentar situações-problema e encontrar soluções viáveis',
        'investigar': 'pressupõe a formulação de hipóteses, a coleta de dados, a testagem e a síntese de evidências empíricas ou teóricas',
        'experimentar': 'envolve a vivência prática, sensorial e participativa com materiais, linguagens ou ferramentas',
        'valorizar': 'pressupõe o desenvolvimento de atitudes éticas, de respeito mútuo e de reconhecimento da importância sociocultural',
        'utilizar': 'demanda a aplicação prática e funcional de ferramentas, linguagens ou conceitos em contextos significativos',
        'selecionar': 'exige a tomada de decisão fundamentada na escolha de recursos, dados ou estratégias mais adequados à finalidade proposta'
    }
    
    v_exp = explicacoes.get(first_word, f"orienta o desenvolvimento de processos cognitivos e estratégias essenciais para a aprendizagem em {comp}")
    
    com = (
        f"A habilidade está estruturada na unidade temática de {unid.lower()} com foco pedagógico em {obj.lower()}. "
        f"O processo cognitivo de '{first_word}' {v_exp}. "
        f"Para a mediação pedagógica em {comp}, recomenda-se articular atividades investigativas, desafios práticos e momentos de discussão coletiva, "
        f"promovendo o protagonismo dos estudantes. A avaliação deve ser contínua e formativa, valorizando as evidências de aprendizagem e o pensamento crítico."
    )
    return com

preserved = 0
enriched = 0

for s in skills:
    tag = s.get('tag')
    cod = s.get('codigo', '')
    is_rn = tag == 'Diretrizes do RN' or cod.startswith('RN-COMP') or cod.endswith('RN')
    is_comp = 'CO' in cod or s.get('componente') == 'Computação'
    is_bncc = not is_rn and not is_comp
    
    if is_bncc:
        s['tag'] = 'BNCC'
    elif is_comp:
        s['tag'] = 'BNCC Computação'
    elif is_rn:
        s['tag'] = 'Diretrizes do RN'
        
    mf = s.get('mapa_foco') or {}
    has_obj = bool(mf.get('objetivos_aprendizagem') and len(mf['objetivos_aprendizagem'].strip()) > 15)
    has_com = bool(mf.get('comentarios') and len(mf['comentarios'].strip()) > 15)
    
    if has_obj and has_com:
        preserved += 1
        s['mapa_foco'] = mf
        continue
        
    mf['objetivos_aprendizagem'] = get_objectives(s)
    mf['comentarios'] = get_commentary(s)
    if not mf.get('classificacao'):
        mf['classificacao'] = 'BNCC'
    s['mapa_foco'] = mf
    enriched += 1

print(f"Preservados do Reúna Oficial: {preserved}")
print(f"Enriquecidos Contextualmente para BNCC: {enriched}")
print(f"Total Final no Catálogo: {len(skills)}")

with open('app/static/bncc_all_skills.json', 'w', encoding='utf-8') as f:
    json.dump(skills, f, ensure_ascii=False, indent=2)

print("Arquivo app/static/bncc_all_skills.json atualizado com 100% de sucesso!")
