# -*- coding: utf-8 -*-
"""
Fixtures compartilhadas para todos os testes do projeto.
"""
import pytest
from fastapi.testclient import TestClient

from app.web_server import app
from bncc_mcp.server import REGISTROS


@pytest.fixture(scope="session")
def client():
    """Client HTTP para testes de integracao."""
    return TestClient(app)


@pytest.fixture(scope="session")
def sample_skill():
    """Uma habilidade BNCC de exemplo para testes."""
    return next(iter(REGISTROS.values())) if REGISTROS else {
        "codigo": "EF09MA01",
        "habilidade": "Habilidade de teste",
        "componente": "Matematica",
        "unidade_tematica": "Números",
        "objeto_conhecimento": "Teste"
    }


@pytest.fixture(scope="session")
def sample_plan():
    """Um plano de aula de exemplo para testes de export."""
    return {
        "id": "plan-test0001",
        "title": "Plano de Teste - Matematica",
        "serie_componente": "9 Ano: Matematica",
        "habilidades_bncc_selecionadas": ["EF09MA01"],
        "estagio_1_resultados_desejados": {
            "competencias_gerais_bncc": ["CG1: Raciocinio logico"],
            "habilidades_bncc": ["EF09MA01: Resolver problemas"],
            "objetivos_aprendizagem": ["Compreender equacoes"],
            "questoes_essenciais": ["Como resolver equacoes?"]
        },
        "estagio_2_evidencias": {
            "criterios_sucesso": ["O estudante resolve equacoes"],
            "rubrica_analitica": {
                "dimensoes": [
                    {
                        "dimensao": "Compreensao Conceitual",
                        "peso": 30,
                        "em_desenvolvimento": "Nivel basico",
                        "basico": "Compreende parcialmente",
                        "proficiente": "Compreende bem",
                        "avancado": "Excelente compreensao"
                    },
                    {
                        "dimensao": "Aplicacao Pratica",
                        "peso": 40,
                        "em_desenvolvimento": "Nivel basico",
                        "basico": "Aplica parcialmente",
                        "proficiente": "Aplica bem",
                        "avancado": "Excelente aplicacao"
                    },
                    {
                        "dimensao": "Comunicacao e Registro",
                        "peso": 30,
                        "em_desenvolvimento": "Nivel basico",
                        "basico": "Comunica parcialmente",
                        "proficiente": "Comunica bem",
                        "avancado": "Excelente comunicacao"
                    }
                ]
            },
            "instrumento_avaliativo": {
                "tipo": "Ticket de Saida",
                "tarefa": "Resolva as equacoes",
                "resposta_exemplar": "Resolucao completa"
            }
        },
        "estagio_3_plano_aprendizagem": {
            "visao_geral": "Aula sobre equacoes do 2 grau",
            "materiais_necessarios": ["Lousa", "Caderno"],
            "preparacao_necessaria": ["Preparar atividades"],
            "equivocos_comuns": [
                {
                    "equivoco": "Confusao com sinais",
                    "onde_abordar": "Atividade 1",
                    "estrategias": "Exemplos praticos"
                }
            ],
            "atividades": [
                {
                    "titulo": "Atividade 1: Introducao",
                    "momento_whereto": "Hook",
                    "duracao_estimada": "20 min",
                    "visao_geral": "Apresentacao do tema",
                    "descricao": "Apresentacao da situacao-problema",
                    "equivoco_comum": "Visao simplista",
                    "diferenciacao": "Apoio visual",
                    "adaptacoes_dua": {
                        "representacao": "Infograficos",
                        "expressao": "Opcoes orais",
                        "engajamento": "Conexao com realidade"
                    }
                }
            ]
        },
        "_ai_engine": "fallback/deterministic_bncc"
    }


@pytest.fixture
def clean_rate_limiter():
    """Limpa o rate limiter entre testes."""
    from app.core.rate_limiter import limiter
    limiter._records.clear()
    yield
    limiter._records.clear()
