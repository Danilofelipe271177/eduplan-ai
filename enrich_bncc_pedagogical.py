import json
import re

def generate_contextual_objectives(skill):
    hab_text = skill.get(habilidade, ").strip()
 componente = skill.get(componente, ).strip() or skill.get(area, ).strip() or Componente Curricular
 unidade = skill.get(unidade_tematica, ).strip() or Prática Curricular
 objeto = skill.get(objeto_conhecimento, ).strip() or Conceitos Fundamentais
 etapa = skill.get(etapa, ).strip() or Ensino Fundamental
 ano = skill.get(ano_ou_faixa, ).strip()
 
 first_word_match = re.match(r^([A-Za-zÀ-ÖØ-öø-ÿ]+(?:ar|er|ir|or))\b, hab_text, re.IGNORECASE)
 main_verb = first_word_match.group(1).capitalize() if first_word_match else Compreender
 
 sentences = [s.strip() for s in re.split(r[,;]\s*(?:e\s+|a\s+fim\s+de\s+|para\s+|de\s+modo\s+a\s+)?, hab_text) if len(s.strip()) > 10]
 
 objectives = []
 
 if objeto and objeto != Conceitos Fundamentais:
 objectives.append(f• Identificar e explorar os conceitos essenciais de {objeto.lower()} no contexto de {unidade.lower()}.)
 else:
 objectives.append(f• Reconhecer e mobilizar os conhecimentos fundamentais relativos a {unidade.lower()} em {componente}.)

 if len(sentences) > 0:
 first_action = sentences[0]
 first_action = first_action[0].upper() + first_action[1:] if len(first_action) > 1 else first_action
 objectives.append(f• {first_action}, desenvolvendo o raciocínio investigativo e analítico.)
 
 if len(sentences) > 1:
 second_action = sentences[1]
 second_action = second_action[0].upper() + second_action[1:] if len(second_action) > 1 else second_action
 objectives.append(f• {second_action}, articulando teoria e prática pedagógica.)
 else:
 objectives.append(f• Aplicar os procedimentos e linguagens próprias de {componente} na resolução de situações-problema.)

 if any(w in hab_text.lower() for w in [respeito, diversidade, cidadan, ambiente, ético, sustent]):
 objectives.append(• Refletir criticamente sobre os impactos socioculturais, éticos e ambientais relacionados à temática estudada.)
 elif any(w in hab_text.lower() for w in [text, linguag, comunic, discurs, leitur, escrit]):
 objectives.append(• Aprimorar a capacidade de expressão, escuta ativa e argumentação fundamentada em diferentes mídias e linguagens.)
 elif any(w in hab_text.lower() for w in [cálcul, númer, geometr, quantidad, gráfico, operaç]):
 objectives.append(• Comunicar raciocínios e estratégias matemáticas utilizando registros orais, pictóricos ou simbólicos.)
 else:
 objectives.append(f• Compartilhar descobertas e conclusões com a turma, promovendo a cooperação e a autoavaliação da aprendizagem.)

 return \n.join(objectives)


def generate_contextual_commentary(skill):
 hab_text = skill.get(habilidade, ).strip()
 componente = skill.get(componente, ).strip() or skill.get(area, ).strip() or o componente curricular
 unidade = skill.get(unidade_tematica, ).strip() or esta unidade temática
 objeto = skill.get(objeto_conhecimento, ).strip() or os objetos de conhecimento previstos
 etapa = skill.get(etapa, ).strip() or Ensino Fundamental
 ano = skill.get(ano_ou_faixa, ).strip()
 
 first_word_match = re.match(r^([A-Za-zÀ-ÖØ-öø-ÿ]+(?:ar|er|ir|or))\b, hab_text, re.IGNORECASE)
 main_verb = first_word_match.group(1).lower() if first_word_match else desenvolver

 verbo_explicacoes = {
 identificar: envolve o reconhecimento, a localização e a discriminação de elementos, conceitos ou propriedades essenciais,
 reconhecer: pressupõe a percepção e a validação de características distintivas a partir de vivências e conhecimentos prévios,
 comparar: exige o estabelecimento de relações de semelhança, diferença, proporção ou equivalência entre dois ou mais elementos,
 analisar: demanda a decomposição de um todo em suas partes constitutivas para compreender suas relações e significados,
 compreender: requer a apropriação do sentido e a capacidade de interpretar e reformular conceitos com autonomia,
 classificar: envolve a organização e o agrupamento de dados ou objetos a partir de critérios pré-estabelecidos ou descobertos,
 descrever: pressupõe a explicitação detalhada de características, etapas, processos ou fenômenos observados,
 relacionar: demanda a conexão lógica e causal entre conceitos, fenômenos, dados ou contextos distintos,
 explicar: exige a articulação de justificativas, causas e consequências de forma estruturada e compreensível,
 avaliar: envolve a emissão de julgamentos fundamentados com base em critérios técnicos, éticos ou conceituais,
 produzir: demanda a criação autoral, mobilizando técnicas, conhecimentos e criatividade na elaboração de produções concretas,
 resolver: requer a mobilização de estratégias cognitivas para enfrentar situações-problema e encontrar soluções viáveis,
 investigar: pressupõe a formulação de hipóteses, a coleta de dados, a testagem e a síntese de evidências empíricas ou teóricas,
 experimentar: envolve a vivência prática, sensorial e participativa com materiais, linguagens ou ferramentas,
 valorizar: pressupõe o desenvolvimento de atitudes éticas, de respeito mútuo e de reconhecimento da importância sociocultural,
 utilizar: demanda a aplicação prática e funcional de ferramentas, linguagens ou conceitos em contextos significativos,
 selecionar: exige a tomada de decisão fundamentada na escolha de recursos, dados ou estratégias mais adequados à finalidade proposta
 }

 explicacao_verbo = verbo_explicacoes.get(main_verb, forienta o desenvolvimento de processos cognitivos e atitudinais essenciais para a aprendizagem em {componente})

 comentario = (
 fA habilidade está vinculada à unidade temática de {unidade.lower()} e tem como foco o trabalho com {objeto.lower()}. 
 fO processo cognitivo de '{main_verb}' {explicacao_verbo}. 
 fPara a mediação pedagógica em {componente}, recomenda-se criar situações de aprendizagem contextualizadas que partam da realidade dos estudantes, 
 futilizando metodologias ativas, perguntas problematizadoras, recursos diversificados e momentos de trabalho colaborativo. 
 fA avaliação deve ser contínua e formativa, valorizando tanto os registros e hipóteses iniciais quanto a evolução conceitual e argumentativa demonstrada pela turma.
 )
 
 return comentario


def main():
 print(Iniciando enriquecimento curricular das habilidades BNCC...)
 
 with open('app/static/bncc_all_skills.json', 'r', encoding='utf-8') as f:
 skills = json.load(f)
 
 enriched_count = 0
 already_had_count = 0
 
 for s in skills:
 tag = s.get('tag')
 codigo = s.get('codigo', '')
 is_rn = tag == 'Diretrizes do RN' or codigo.startswith('RN-COMP') or codigo.endswith('RN')
 is_comp = 'CO' in codigo or s.get('componente') == 'Computação'
 is_bncc = not is_rn and not is_comp
 
 if is_bncc:
 s['tag'] = 'BNCC'
 
 mf = s.get('mapa_foco')
 has_obj = mf and mf.get('objetivos_aprendizagem') and len(mf.get('objetivos_aprendizagem', '').strip()) > 10
 has_com = mf and mf.get('comentarios') and len(mf.get('comentarios', '').strip()) > 10
 
 if has_obj and has_com:
 already_had_count += 1
 continue
 
 obj_text = generate_contextual_objectives(s)
 com_text = generate_contextual_commentary(s)
 
 if not mf:
 s['mapa_foco'] = {}
 
 s['mapa_foco']['objetivos_aprendizagem'] = obj_text
 s['mapa_foco']['comentarios'] = com_text
 if not s['mapa_foco'].get('classificacao'):
 s['mapa_foco']['classificacao'] = 'BNCC'
 
 enriched_count += 1

 print(fHabilidades que já possuíam Mapa de Foco Reúna (preservadas 100%): {already_had_count})
 print(fHabilidades BNCC enriquecidas com sucesso: {enriched_count})
 print(fTotal de habilidades no catálogo: {len(skills)})
 
 with open('app/static/bncc_all_skills.json', 'w', encoding='utf-8') as f:
 json.dump(skills, f, ensure_ascii=False, indent=2)
 
 print(Processamento concluído com sucesso!)

if __name__ == '__main__':
 main()
