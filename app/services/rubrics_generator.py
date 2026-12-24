import json
import logging

from app.services.ai_engine import (
    _build_rubrica_reference_block,
    _execute_universal_ai,
    _parse_plan_json,
)

logger = logging.getLogger(__name__)

def generate_analytical_rubric(skill_data, activity_description, target_grade, provider="auto", gemini_key=None, groq_key=None):
    rubrica_reference = _build_rubrica_reference_block()

    system_prompt = (
        "Você é um Especialista em Avaliação Formativa e Instrumentos de Aprendizagem, "
        "proficiente na BNCC (Base Nacional Comum Curricular) e na Taxonomia de Bloom. "
        "Crie uma rubrica analítica para avaliar alunos na atividade descrita. "
        f"{rubrica_reference}\n"
        "A rubrica deve ter 4 níveis de proficiência (Em Desenvolvimento, Básico, Proficiente, Avançado) "
        "e exatamente 3 dimensões: Compreensão Conceitual (30%), Aplicação Prática (40%), Comunicação e Registro (30%). "
        "Responda SOMENTE com um objeto JSON válido, seguindo estritamente a estrutura solicitada, sem markdown ou texto adicional."
    )

    prompt = f"""
    Crie uma rubrica analítica com base nas seguintes informações:
    Habilidade/Tema: {skill_data}
    Atividade: {activity_description}
    Ano/Série: {target_grade}

    {rubrica_reference}

    A resposta deve ser um JSON válido com esta estrutura:
    {{
      "rubrica": {{
        "habilidade_bncc": "Código ou Nome da Habilidade",
        "titulo": "Título da Rubrica",
        "dimensoes": [
          {{
            "dimensao": "Compreensão Conceitual",
            "peso": 30,
            "em_desenvolvimento": "Descrição do nível (Lembrar - Bloom Nível 1)",
            "basico": "Descrição do nível (Compreender - Bloom Nível 2)",
            "proficiente": "Descrição do nível (Aplicar/Analisar - Bloom Níveis 3-4)",
            "avancado": "Descrição do nível (Avaliar/Criar - Bloom Níveis 5-6)"
          }},
          {{
            "dimensao": "Aplicação Prática",
            "peso": 40,
            "em_desenvolvimento": "Descrição do nível (Lembrar - Bloom Nível 1)",
            "basico": "Descrição do nível (Compreender - Bloom Nível 2)",
            "proficiente": "Descrição do nível (Aplicar/Analisar - Bloom Níveis 3-4)",
            "avancado": "Descrição do nível (Avaliar/Criar - Bloom Níveis 5-6)"
          }},
          {{
            "dimensao": "Comunicação e Registro",
            "peso": 30,
            "em_desenvolvimento": "Descrição do nível (Lembrar - Bloom Nível 1)",
            "basico": "Descrição do nível (Compreender - Bloom Nível 2)",
            "proficiente": "Descrição do nível (Aplicar/Analisar - Bloom Níveis 3-4)",
            "avancado": "Descrição do nível (Avaliar/Criar - Bloom Níveis 5-6)"
          }}
        ]
      }}
    }}
    """

    raw_response, engine = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        provider=provider,
        gemini_key=gemini_key,
        groq_key=groq_key
    )

    if raw_response:
        parsed = _parse_plan_json(raw_response)
        if parsed:
            parsed["_ai_engine"] = engine
            return parsed

    return {
        "rubrica": {
            "habilidade_bncc": skill_data[:50] if isinstance(skill_data, str) else "Geral",
            "titulo": "Rubrica Analítica (Fallback)",
            "dimensoes": [
                {
                    "dimensao": "Compreensão Conceitual",
                    "peso": 30,
                    "em_desenvolvimento": "Dificuldade na compreensão dos conceitos.",
                    "basico": "Compreensão parcial dos conceitos trabalhados.",
                    "proficiente": "Compreensão adequada dos conceitos.",
                    "avancado": "Excelente compreensão e argumentação aprofundada."
                },
                {
                    "dimensao": "Aplicação Prática",
                    "peso": 40,
                    "em_desenvolvimento": "Dificuldade em aplicar os conceitos.",
                    "basico": "Aplicação parcial com apoio.",
                    "proficiente": "Aplicação adequada e autônoma.",
                    "avancado": "Aplicação criativa e consistente."
                },
                {
                    "dimensao": "Comunicação e Registro",
                    "peso": 30,
                    "em_desenvolvimento": "Registro incipiente das ideias.",
                    "basico": "Registro parcial das ideias.",
                    "proficiente": "Comunicação clara e organizada.",
                    "avancado": "Comunicação exemplar e bem fundamentada."
                }
            ]
        },
        "_ai_engine": "fallback"
    }

def generate_student_worksheet(plan_data, provider="auto", gemini_key=None, groq_key=None):
    system_prompt = (
        "Você é um Designer Instrucional especializado na criação de materiais didáticos para o Brasil, alinhados à BNCC. "
        "Sua tarefa é criar uma ficha de atividades para o aluno baseada no plano de aula fornecido. "
        "Use linguagem clara, engajadora e adequada à faixa etária do plano. "
        "Responda SOMENTE com um objeto JSON válido, seguindo estritamente a estrutura solicitada."
    )

    plan_str = json.dumps(plan_data, ensure_ascii=False) if isinstance(plan_data, dict) else str(plan_data)

    prompt = f"""
    Crie uma ficha de atividades do aluno para o seguinte plano de aula:
    {plan_str}

    A resposta deve ser um JSON válido com a seguinte estrutura:
    {{
      "ficha_aluno": {{
        "titulo": "Título da Atividade",
        "serie_componente": "Série e Componente Curricular",
        "instrucoes_gerais": "Instruções de como o aluno deve realizar a atividade",
        "atividades": [
          {{
            "numero": 1,
            "titulo": "Título da Questão",
            "enunciado": "Texto da questão/problema",
            "espaco_resposta": "Quantas linhas ou espaço necessário",
            "tipo": "dissertativa, multipla_escolha, pratica, etc"
          }}
        ],
        "autoavaliacao": [
          "Pergunta 1 de autoavaliação",
          "Pergunta 2 de autoavaliação"
        ]
      }}
    }}
    """

    raw_response, engine = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        provider=provider,
        gemini_key=gemini_key,
        groq_key=groq_key
    )

    if raw_response:
        parsed = _parse_plan_json(raw_response)
        if parsed:
            parsed["_ai_engine"] = engine
            return parsed

    return {
        "ficha_aluno": {
            "titulo": "Ficha de Atividade (Gerada por Contingência)",
            "serie_componente": "Geral",
            "instrucoes_gerais": "Siga as orientações do professor.",
            "atividades": [
                {
                    "numero": 1,
                    "titulo": "Atividade 1",
                    "enunciado": "Reflita sobre o tema abordado na aula.",
                    "espaco_resposta": "5 linhas",
                    "tipo": "dissertativa"
                }
            ],
            "autoavaliacao": ["O que eu aprendi hoje?"]
        },
        "_ai_engine": "fallback"
    }

def generate_teacher_guide(plan_data, rubric_data=None, provider="auto", gemini_key=None, groq_key=None):
    system_prompt = (
        "Você é um Coordenador Pedagógico e Especialista em Didática. "
        "Sua tarefa é criar um roteiro detalhado para o professor aplicar um plano de aula. "
        "Preveja equívocos conceituais (misconceptions), estratégias de intervenção e forneça o gabarito comentado. "
        "Responda SOMENTE com um objeto JSON válido, seguindo estritamente a estrutura."
    )

    plan_str = json.dumps(plan_data, ensure_ascii=False) if isinstance(plan_data, dict) else str(plan_data)
    rubric_str = json.dumps(rubric_data, ensure_ascii=False) if rubric_data else "Não fornecida"

    prompt = f"""
    Crie um Roteiro do Professor com base no plano de aula e na rubrica fornecidos.

    Plano de Aula:
    {plan_str}

    Rubrica (Opcional):
    {rubric_str}

    A resposta deve ser um JSON válido com esta estrutura:
    {{
      "roteiro_professor": {{
        "titulo": "Título do Roteiro",
        "serie_componente": "Série e Componente Curricular",
        "orientacoes_gerais": "Dicas de preparação e condução",
        "cronograma_detalhado": [
          {{
            "momento": "Tempo estimado (ex: 0-15 min)",
            "acao_professor": "O que o professor faz",
            "acao_estudantes": "O que se espera dos alunos",
            "ponto_atencao": "Possíveis dificuldades, misconceptions ou observações importantes"
          }}
        ],
        "gabarito_comentado": [
          {{
            "atividade": 1,
            "resposta_esperada": "Resposta ideal",
            "criterios_correcao": "O que observar na correção",
            "intervencao_se_erro": "Como agir se o aluno errar ou tiver equívocos comuns"
          }}
        ],
        "rubrica": {{}}
      }}
    }}
    """

    raw_response, engine = _execute_universal_ai(
        prompt=prompt,
        system=system_prompt,
        provider=provider,
        gemini_key=gemini_key,
        groq_key=groq_key
    )

    if raw_response:
        parsed = _parse_plan_json(raw_response)
        if parsed:
            parsed["_ai_engine"] = engine
            if rubric_data and "roteiro_professor" in parsed:
                if "rubrica" not in parsed["roteiro_professor"] or not parsed["roteiro_professor"]["rubrica"]:
                    parsed["roteiro_professor"]["rubrica"] = rubric_data
            return parsed

    return {
        "roteiro_professor": {
            "titulo": "Roteiro do Professor (Fallback)",
            "serie_componente": "Geral",
            "orientacoes_gerais": "Acompanhe a turma e siga as atividades propostas no plano.",
            "cronograma_detalhado": [
                {
                    "momento": "Durante a aula",
                    "acao_professor": "Mediar as atividades e tirar dúvidas.",
                    "acao_estudantes": "Participar ativamente.",
                    "ponto_atencao": "Garantir o engajamento e observar dificuldades isoladas."
                }
            ],
            "gabarito_comentado": [
                {
                    "atividade": 1,
                    "resposta_esperada": "Aberta",
                    "criterios_correcao": "Coerência com o tema proposto.",
                    "intervencao_se_erro": "Revisar o conceito base com o aluno."
                }
            ],
            "rubrica": rubric_data if rubric_data else {}
        },
        "_ai_engine": "fallback"
    }
