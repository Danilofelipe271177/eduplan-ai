# -*- coding: utf-8 -*-
"""
Enriquecimento geral do Mapa de Foco — Agente 1 Data Enricher.

Gerador determinístico SEM IA (sem custo) por etapa x componente, no molde de
enrich_skills.py:
  - 4 objetivos com bullets '• ', sendo o primeiro o desdobramento literal da
    habilidade (cf. enrich_skills.py:81-89) e os demais por etapa/componente/eixo;
  - comentário pedagógico citando eixo, etapa, metodologias ativas
    desplugadas + plugadas e conformidade com a BNCC.

REGRAS DURAS:
  - Nunca altera registro com mapa_foco válido existente (obj>15 e com>15 chars):
    apenas adiciona fonte="reuna" + gerado_em se ausentes, SEM mudar textos.
  - Registros novos ganham fonte="eduplan_complementar" + gerado_em (data ISO).
  - Backup automático do canônico (e do arquivo RN) em backup/ antes de escrever.

Alvos:
  - canônico: app/static/bncc_all_skills.json
  - bncc_mcp/data/diretrizes_rn_ineditas.json (49 registros; os códigos já existem
    no canônico — os textos válidos do canônico são propagados para cá, de modo
    que o merge do bncc_mcp/server.py continue consistente).
Espelhos via scripts/sync_bncc_data.py (rodado ao final, salvo --dry-run).

Uso:
  python scripts/enrich_general_mapa_foco.py [--dry-run]
"""
import copy
import datetime
import hashlib
import json
import os
import re
import subprocess
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
RN_INEDITAS = os.path.join(ROOT, "bncc_mcp", "data", "diretrizes_rn_ineditas.json")
BACKUP_DIR = os.path.join(ROOT, "backup")

FONTE_REUNA = "reuna"
FONTE_COMPLEMENTAR = "eduplan_complementar"
FONTES_VALIDAS = (FONTE_REUNA, FONTE_COMPLEMENTAR)


# ----------------------------------------------------------------------------
# Utilidades
# ----------------------------------------------------------------------------

def _norm(s):
    """Minúsculas sem acentos para casamento de etapa/componente."""
    s = str(s or "")
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return s.lower().strip()


def _preserved(s):
    """Registro com mapa_foco válido existente (não pode ter textos alterados)."""
    mf = s.get("mapa_foco") or {}
    obj = str(mf.get("objetivos_aprendizagem") or "").strip()
    com = str(mf.get("comentarios") or "").strip()
    return len(obj) > 15 and len(com) > 15


def _hash_mf(s):
    mf = s.get("mapa_foco") or {}
    obj = str(mf.get("objetivos_aprendizagem") or "").strip()
    com = str(mf.get("comentarios") or "").strip()
    return hashlib.sha256((obj + "\n" + com).encode("utf-8")).hexdigest()


def _componente_key(skill):
    comp = _norm(skill.get("componente") or "")
    if comp:
        for k in COMPONENTES:
            if k == comp or k in comp or comp in k:
                return k
        return comp
    area = _norm(skill.get("area") or "")
    for k in COMPONENTES:
        if k and (k == area or k in area or area in k):
            return k
    return area or "generico"


def _banda(skill):
    """EI | EF1 (anos iniciais) | EF2 (anos finais) | EM."""
    etapa = _norm(skill.get("etapa") or "")
    cod = str(skill.get("codigo") or "").upper()
    if "infantil" in etapa or cod.startswith("EI"):
        return "EI"
    if "medio" in etapa or cod.startswith("EM"):
        return "EM"
    ano = str(skill.get("ano_ou_faixa") or "")
    m = re.match(r"^\s*(\d)\s*(\d)\s*$", ano.replace("º", "").replace("o", ""))
    nums = []
    if m and m.group(1) != "0" and m.group(1) < m.group(2):
        nums = [int(m.group(1)), int(m.group(2))]  # faixa compacta: '15'=1-5, '69'=6-9
    else:
        nums = [int(n) for n in re.findall(r"\d+", ano)]
    if nums:
        return "EF1" if max(nums) <= 5 else "EF2" if min(nums) >= 6 else "EF2"
    for k in ("EF01", "EF02", "EF03", "EF04", "EF05", "1º", "2º", "3º", "4º", "5º"):
        if k in ano or k in cod:
            return "EF1"
    for k in ("EF06", "EF07", "EF08", "EF09", "6º", "7º", "8º", "9º"):
        if k in ano or k in cod:
            return "EF2"
    return "EF2"


def _ano_label(ano_raw):
    a = str(ano_raw or "").strip()
    if not a:
        return "a faixa correspondente"
    m = re.match(r"^0?([1-9])$", a)
    if m:
        return "%sº ano" % m.group(1)
    return a


def _eixo_de(skill):
    return (skill.get("eixo") or skill.get("unidade_tematica")
            or skill.get("campo_experiencia") or "esta unidade temática")


# ----------------------------------------------------------------------------
# Tabelas por componente x banda (3 objetivos cada; o 1º objetivo vem da
# habilidade literal — ver generate_mapa_foco).
# Placeholders: {eixo}, {objeto}, {ano}, {comp}
# ----------------------------------------------------------------------------

COMPONENTES = {}

COMPONENTES["lingua portuguesa"] = {
    "EF1": [
        "Ler, escutar e produzir textos orais e escritos relacionados a {eixo}, com fluência e entonação adequadas à situação comunicativa.",
        "Reconhecer recursos linguísticos e efeitos de sentido em textos do {ano}, ampliando o vocabulário e a compreensão leitora.",
        "Reescrever e revisar produções próprias com apoio do professor, observando ortografia, pontuação e coesão.",
    ],
    "EF2": [
        "Analisar criticamente textos multissemióticos e midiáticos ligados a {eixo}, identificando intencionalidades e pontos de vista.",
        "Produzir textos autorais coesos e coerentes sobre {objeto}, com planejamento, textualização e revisão.",
        "Debater ideias em rodas de conversa e seminários, argumentando com base em informações verificadas.",
    ],
    "EM": [
        "Analisar discursos e gêneros textuais complexos relacionados a {eixo}, articulando linguagem, contexto e ideologia.",
        "Produzir textos dissertativo-argumentativos e projetos autorais sobre {objeto}, com norma-padrão e estilo próprio.",
        "Participar de práticas de letramento crítico e midiático, combatendo a desinformação com curadoria de fontes.",
    ],
}

COMPONENTES["matematica"] = {
    "EF1": [
        "Resolver e elaborar problemas do cotidiano envolvendo {eixo}, com estratégias pessoais e cálculo mental.",
        "Identificar padrões, sequências e regularidades em {objeto}, representando ideias com desenhos, tabelas e materiais manipuláveis.",
        "Comunicar raciocínios matemáticos oralmente e por escrito, comparando soluções com os colegas.",
    ],
    "EF2": [
        "Modelar situações-problema de {eixo} com expressões algébricas, gráficos e tabelas, validando resultados.",
        "Aplicar conceitos de {objeto} em contextos reais, estimando, medindo e argumentando sobre a razoabilidade das respostas.",
        "Utilizar o raciocínio lógico-dedutivo para justificar procedimentos e refutar hipóteses em investigações matemáticas.",
    ],
    "EM": [
        "Modelar fenômenos de {eixo} com funções, estatística e probabilidade, interpretando parâmetros e tendências.",
        "Resolver problemas complexos envolvendo {objeto}, articulando representações algébricas, geométricas e computacionais.",
        "Avaliar criticamente informações quantitativas em mídias e relatórios, tomando decisões fundamentadas em dados.",
    ],
}

COMPONENTES["ciencias"] = {
    "EF1": [
        "Observar, comparar e classificar elementos do ambiente ligados a {eixo}, registrando descobertas com desenhos e tabelas simples.",
        "Formular perguntas e hipóteses sobre {objeto}, testando ideias em experimentos guiados e seguros.",
        "Relacionar hábitos de higiene, saúde e cuidado ambiental às aprendizagens de {eixo} no cotidiano.",
    ],
    "EF2": [
        "Investigar fenômenos de {eixo} por meio de experimentação, coleta e análise de dados sobre {objeto}.",
        "Explicar processos naturais e tecnológicos com modelos científicos, reconhecendo limites e revisões da ciência.",
        "Avaliar impactos socioambientais relacionados a {eixo}, propondo ações sustentáveis na escola e na comunidade.",
    ],
    "EM": [
        "Analisar sistemas naturais e tecnológicos de {eixo}, articulando conceitos de {objeto} em diferentes escalas.",
        "Planejar e executar investigações científicas sobre {objeto}, com controle de variáveis e comunicação de resultados.",
        "Posicionar-se criticamente sobre temas sociocientíficos de {eixo}, com base em evidências e ética.",
    ],
}
COMPONENTES["ciencias da natureza"] = COMPONENTES["ciencias"]

COMPONENTES["historia"] = {
    "EF1": [
        "Identificar mudanças e permanências no tempo em temas de {eixo}, com linhas do tempo e relatos familiares.",
        "Reconhecer patrimônios e memórias locais ligados a {objeto}, valorizando diferentes sujeitos históricos.",
        "Comparar modos de vida de diferentes épocas, desenvolvendo noções de anterioridade e sucessão.",
    ],
    "EF2": [
        "Analisar processos históricos de {eixo} em múltiplas escalas, relacionando fontes sobre {objeto}.",
        "Confrontar versões e interpretações historiográficas, identificando intencionalidades nas narrativas.",
        "Relacionar passado e presente para compreender direitos, desigualdades e cidadania na atualidade.",
    ],
    "EM": [
        "Problematizar fontes e narrativas sobre {eixo}, articulando história, memória e projetos de sociedade.",
        "Analisar processos de longa duração e rupturas ligados a {objeto}, com categorias da teoria histórica.",
        "Intervir no debate público com consciência histórica, defendendo democracia e direitos humanos.",
    ],
}

COMPONENTES["geografia"] = {
    "EF1": [
        "Localizar lugares de vivência e representar trajetos com mapas simples e pontos de referência de {eixo}.",
        "Observar paisagens e fenômenos cotidianos ligados a {objeto}, distinguindo elementos naturais e culturais.",
        "Relacionar modos de vida e trabalho às características dos lugares estudados em {eixo}.",
    ],
    "EF2": [
        "Analisar o espaço geográfico de {eixo} com mapas, gráficos e imagens, interpretando {objeto}.",
        "Explicar interações sociedade-natureza em {eixo}, avaliando impactos e conflitos territoriais.",
        "Comparar dinâmicas urbanas, rurais e regionais, propondo usos sustentáveis do território.",
    ],
    "EM": [
        "Analisar a produção do espaço em {eixo} na escala global-local, com dados sobre {objeto}.",
        "Interpretar dinâmicas geopolíticas, econômicas e ambientais contemporâneas ligadas a {eixo}.",
        "Propor intervenções territoriais sustentáveis, com leitura crítica de indicadores e cartografias.",
    ],
}

COMPONENTES["arte"] = {
    "EF1": [
        "Explorar materiais, sons, gestos e imagens em processos criativos ligados a {eixo} e a {objeto}.",
        "Apreciar produções artísticas locais e regionais, reconhecendo elementos de {eixo}.",
        "Criar trabalhos individuais e coletivos, expressando ideias e emoções com intencionalidade estética.",
    ],
    "EF2": [
        "Experimentar linguagens artísticas em projetos sobre {eixo}, articulando técnica e expressão em {objeto}.",
        "Analisar obras e contextos culturais, relacionando arte, identidade e sociedade.",
        "Planejar e apresentar mostras e intervenções coletivas, exercendo curadoria e crítica.",
    ],
    "EM": [
        "Pesquisar poéticas e repertórios de {eixo}, desenvolvendo projetos autorais sobre {objeto}.",
        "Analisar criticamente a indústria cultural e as mídias, posicionando-se como produtor de cultura.",
        "Intervir artisticamente no território, articulando estética, política e comunidade.",
    ],
}

COMPONENTES["educacao fisica"] = {
    "EF1": [
        "Vivenciar brincadeiras, jogos e danças ligados a {eixo}, explorando gestos e ritmos com segurança.",
        "Reconhecer limites e possibilidades do corpo em práticas de {objeto}, com respeito aos colegas.",
        "Participar de atividades coletivas, exercitando cooperação, regras e fair play.",
    ],
    "EF2": [
        "Praticar esportes, lutas, ginásticas e danças de {eixo}, aperfeiçoando fundamentos de {objeto}.",
        "Analisar benefícios da atividade física e riscos do sedentarismo, planejando rotinas saudáveis.",
        "Organizar torneios e festivais escolares, exercendo arbitragem, liderança e inclusão.",
    ],
    "EM": [
        "Aprofundar práticas corporais de {eixo}, com treinamento orientado e análise de {objeto}.",
        "Avaliar criticamente padrões estéticos e de performance veiculados pelas mídias.",
        "Promover projetos de lazer e saúde na comunidade, com planejamento e avaliação.",
    ],
}

COMPONENTES["lingua inglesa"] = {
    "EF1": [
        "Reconhecer palavras e expressões em inglês presentes no cotidiano, ligadas a {eixo} e a {objeto}.",
        "Participar de cantigas, jogos e dramatizações em inglês, com pronúncia e ritmo adequados à faixa etária.",
        "Comparar sons e palavras do inglês e do português, despertando a curiosidade intercultural.",
    ],
    "EF2": [
        "Compreender textos orais e escritos em inglês sobre {eixo}, identificando ideias principais de {objeto}.",
        "Interagir em diálogos e apresentações simples, com vocabulário e estruturas de {eixo}.",
        "Pesquisar aspectos culturais de países anglófonos, relacionando-os à própria realidade.",
    ],
    "EM": [
        "Ler e analisar textos autênticos em inglês sobre {eixo}, com estratégias de inferência e {objeto}.",
        "Produzir textos e apresentações em inglês com coesão, argumentação e adequação de registro.",
        "Utilizar o inglês como língua de acesso ao conhecimento, à tecnologia e à mobilidade acadêmica.",
    ],
}

COMPONENTES["ensino religioso"] = {
    "EF1": [
        "Reconhecer símbolos, festas e narrativas de diferentes tradições ligadas a {eixo}, com respeito.",
        "Expressar sentimentos e valores sobre {objeto} em rodas de conversa e produções simbólicas.",
        "Conviver com a diversidade de crenças, praticando escuta, diálogo e não violência.",
    ],
    "EF2": [
        "Analisar textos e tradições religiosas de {eixo}, compreendendo sentidos de {objeto}.",
        "Debater ética, alteridade e direitos humanos à luz da pluralidade religiosa.",
        "Pesquisar manifestações religiosas locais, relacionando fé, cultura e território.",
    ],
    "EM": [
        "Problematizar relações entre religião, política e sociedade em temas de {eixo}.",
        "Analisar criticamente fundamentalismos e intolerâncias, defendendo a laicidade e o diálogo.",
        "Produzir sínteses reflexivas sobre {objeto}, articulando filosofia, história e experiência.",
    ],
}

COMPONENTES["lingua espanhola"] = {
    "EF1": [
        "Reconhecer palavras em espanhol presentes em músicas e jogos, ligadas a {eixo} e a {objeto}.",
        "Participar de cantigas e dramatizações em espanhol, explorando sons e ritmos da língua.",
        "Comparar palavras do espanhol e do português, despertando a consciência intercultural.",
    ],
    "EF2": [
        "Compreender textos orais e escritos em espanhol sobre {eixo}, identificando ideias de {objeto}.",
        "Interagir em diálogos e apresentações simples em espanhol, com vocabulário de {eixo}.",
        "Pesquisar culturas hispânicas e latino-americanas, relacionando-as à realidade potiguar.",
    ],
    "EM": [
        "Ler e analisar textos autênticos em espanhol sobre {eixo}, com foco em {objeto}.",
        "Produzir textos e apresentações em espanhol com coesão e adequação de registro.",
        "Utilizar o espanhol para integração latino-americana, mobilidade e acesso ao conhecimento.",
    ],
}

COMPONENTES["filosofia"] = {
    "EM": [
        "Problematizar conceitos de {eixo} a partir de textos filosóficos sobre {objeto}.",
        "Elaborar argumentos e contra-argumentos com rigor lógico, em debates e ensaios.",
        "Articular filosofia, ciência e política na crítica do presente e de seus valores.",
    ],
    "EF2": [
        "Formular perguntas filosóficas sobre {eixo}, investigando noções de {objeto}.",
        "Dialogar com argumentos, ouvindo razões e revendo posições em comunidade de investigação.",
        "Relacionar dilemas éticos do cotidiano aos temas de {eixo}.",
    ],
    "EF1": [
        "Perguntar e admirar-se diante de temas de {eixo}, expressando ideias sobre {objeto}.",
        "Ouvir diferentes pontos de vista em rodas de conversa, com respeito e curiosidade.",
        "Criar narrativas e desenhos que expressem reflexões iniciais sobre {eixo}.",
    ],
}

COMPONENTES["sociologia"] = {
    "EM": [
        "Analisar fatos sociais de {eixo} com conceitos sociológicos aplicados a {objeto}.",
        "Pesquisar desigualdades, trabalho, cultura e poder com métodos das ciências sociais.",
        "Posicionar-se criticamente sobre políticas públicas e movimentos sociais ligados a {eixo}.",
    ],
    "EF2": [
        "Identificar grupos, normas e instituições em temas de {eixo}, observando {objeto}.",
        "Comparar modos de organização social, reconhecendo diversidade e desigualdade.",
        "Debater cidadania e participação a partir da realidade local.",
    ],
    "EF1": [
        "Reconhecer grupos de convivência e regras combinadas em situações de {eixo}.",
        "Observar diferenças e semelhanças entre pessoas e famílias, com respeito a {objeto}.",
        "Participar de decisões coletivas simples, exercitando escuta e voto.",
    ],
}

COMPONENTES["fisica"] = {
    "EM": [
        "Modelar fenômenos físicos de {eixo}, aplicando leis e conservação a {objeto}.",
        "Realizar experimentos e simulações sobre {objeto}, tratando medidas e incertezas.",
        "Avaliar aplicações tecnológicas e impactos energéticos ligados a {eixo}.",
    ],
    "EF2": [
        "Investigar fenômenos de {eixo} com experimentos simples sobre {objeto}.",
        "Representar movimentos, forças e energia com esquemas, gráficos e tabelas.",
        "Relacionar ciência e tecnologia no cotidiano, com leitura crítica de {eixo}.",
    ],
    "EF1": [
        "Observar luz, som e movimento em situações de {eixo}, registrando {objeto}.",
        "Experimentar empurrar, puxar e equilibrar objetos, com segurança e curiosidade.",
        "Descrever descobertas com desenhos e palavras, comparando resultados.",
    ],
}

COMPONENTES["quimica"] = {
    "EM": [
        "Explicar transformações químicas de {eixo} com modelos atômico-moleculares de {objeto}.",
        "Realizar experimentos e cálculos estequiométricos sobre {objeto}, com segurança em laboratório.",
        "Avaliar impactos ambientais e industriais ligados a {eixo}, propondo química verde.",
    ],
    "EF2": [
        "Investigar materiais e transformações de {eixo}, classificando {objeto}.",
        "Realizar experimentos simples e seguros, registrando observações e conclusões.",
        "Relacionar química, saúde e ambiente no cotidiano ligado a {eixo}.",
    ],
    "EF1": [
        "Observar misturas e mudanças de materiais em situações de {eixo}.",
        "Classificar objetos e substâncias por cor, cheiro e textura ligados a {objeto}.",
        "Registrar descobertas com desenhos, com hábitos seguros de manipulação.",
    ],
}

COMPONENTES["biologia"] = {
    "EM": [
        "Analisar processos biológicos de {eixo}, da molécula ao ecossistema, com foco em {objeto}.",
        "Interpretar dados genéticos, evolutivos e ecológicos sobre {objeto}, com argumentação científica.",
        "Posicionar-se sobre biotecnologia, saúde e ambiente ligados a {eixo}, com bioética.",
    ],
    "EF2": [
        "Investigar seres vivos e ambientes de {eixo}, classificando {objeto}.",
        "Explicar corpo humano, saúde e reprodução com modelos e {objeto}.",
        "Avaliar impactos ambientais locais, propondo conservação ligada a {eixo}.",
    ],
    "EF1": [
        "Observar plantas e animais de {eixo}, registrando características de {objeto}.",
        "Cuidar de hortas e pequenos animais, com responsabilidade e higiene.",
        "Relacionar seres vivos e ambientes, com respeito à natureza.",
    ],
}

COMPONENTES["computacao"] = {
    "EF1": [
        "Decompor desafios simples de {eixo} em passos ordenados, com atividades desplugadas e {objeto}.",
        "Reconhecer padrões e sequências em {objeto}, criando instruções testáveis.",
        "Usar tecnologias com responsabilidade, cuidando de dados pessoais e equipamentos.",
    ],
    "EF2": [
        "Construir algoritmos com repetição e decisão aplicados a {eixo} e a {objeto}.",
        "Programar soluções em blocos ou texto, testando e depurando com os colegas.",
        "Analisar dados, redes e segurança em {eixo}, com ética e cidadania digital.",
    ],
    "EM": [
        "Projetar sistemas e automações para problemas reais de {eixo}, com {objeto}.",
        "Analisar dados, inteligência artificial e impactos éticos ligados a {eixo}.",
        "Gerenciar projetos tecnológicos colaborativos, com metodologias ágeis e documentação.",
    ],
}

GENERICO = {
    "EI": [
        "Explorar, brincar e conviver em experiências de {eixo}, expressando descobertas sobre {objeto}.",
        "Participar de rodas, cantigas e jogos, desenvolvendo linguagem, corpo e imaginação.",
        "Cuidar de si, dos colegas e dos materiais, com mediação afetuosa do professor.",
    ],
    "EF1": [
        "Investigar temas de {eixo} com observação, perguntas e registros sobre {objeto}.",
        "Trabalhar em grupo com divisão de tarefas, respeitando ideias e combinados.",
        "Apresentar aprendizagens com desenhos, textos e oralidade, com apoio do professor.",
    ],
    "EF2": [
        "Pesquisar temas de {eixo} em fontes diversas, sistematizando informações sobre {objeto}.",
        "Argumentar com evidências em debates e produções, revisando posições com criticidade.",
        "Desenvolver projetos colaborativos ligados a {eixo}, com planejamento e avaliação.",
    ],
    "EM": [
        "Aprofundar estudos de {eixo} com pesquisa orientada sobre {objeto} e referenciais teóricos.",
        "Produzir sínteses autorais e intervenções sobre {eixo}, com rigor e criatividade.",
        "Articular aprendizagens ao projeto de vida, ao trabalho e à cidadania democrática.",
    ],
}

METODOS = {
    "lingua portuguesa": ("cantinhos de leitura, jogos de palavras e dramatizações",
                          "plataformas de leitura, podcasts e editores de texto colaborativos"),
    "matematica": ("material dourado, jogos de tabuleiro e desafios lógicos",
                   "planilhas, geometria dinâmica e plataformas de resolução de problemas"),
    "ciencias": ("observação do entorno, hortas e experimentos de baixo custo",
                 "simuladores, microscópios digitais e bancos de dados científicos"),
    "ciencias da natureza": ("observação do entorno, hortas e experimentos de baixo custo",
                             "simuladores, microscópios digitais e bancos de dados científicos"),
    "historia": ("linhas do tempo, análise de imagens e entrevistas com a comunidade",
                 "acervos digitais, mapas interativos e documentários"),
    "geografia": ("mapeamento do bairro, bússola e trabalhos de campo",
                  "SIG simplificados, imagens de satélite e globos virtuais"),
    "arte": ("ateliês de materiais diversos, canto e corpo em movimento",
             "edição de imagem/som, fotografia e portfólios digitais"),
    "educacao fisica": ("circuitos, jogos cooperativos e festivais de movimento",
                        "aplicativos de treino, análise de vídeo e plataformas de desafios"),
    "lingua inglesa": ("flashcards, songs-and-games e role-plays",
                       "apps de idiomas, vídeos legendados e intercâmbios virtuais"),
    "ensino religioso": ("rodas de conversa, narrativas e símbolos em argila/desenho",
                         "acervos multimídia, visitas virtuais a patrimônios e murais digitais"),
    "lingua espanhola": ("jogos lexicais, músicas e dramatizações",
                         "apps de idiomas, vídeos e correspondência escolar virtual"),
    "filosofia": ("comunidades de investigação, dilemas e escrita reflexiva",
                  "fóruns de debate, curtas-metragens e repositórios de textos"),
    "sociologia": ("pesquisas de campo na escola, entrevistas e fotoetnografia",
                   "bases de dados públicos, infográficos e enquetes digitais"),
    "fisica": ("experimentos de baixo custo, carrinhos e planos inclinados",
               "simuladores PhET, sensores de celular e planilhas de medidas"),
    "quimica": ("experimentos seguros de bancada, modelos moleculares físicos",
                "simuladores de reações, tabelas periódicas interativas e vídeos de laboratório"),
    "biologia": ("horta, terrários e observação de campo",
                 "microscopia digital, simuladores e bancos de genômica/ambiente"),
    "computacao": ("jogos de lógica, mapas de instruções e robótica de papel",
                   "programação em blocos, simuladores e computação física"),
}
METODOS_DEFAULT = ("estações de aprendizagem, estudos de caso e aprendizagem baseada em projetos",
                   "ambientes virtuais, simuladores e ferramentas colaborativas em nuvem")


# ----------------------------------------------------------------------------
# Gerador
# ----------------------------------------------------------------------------

def _objetivos_componente(comp_key, banda):
    tab = COMPONENTES.get(comp_key)
    if tab and banda in tab:
        return list(tab[banda])
    if tab and "EF2" in tab and banda in ("EF1", "EF2"):
        return list(tab["EF2"])
    return list(GENERICO[banda])


def generate_mapa_foco(skill, fonte=FONTE_COMPLEMENTAR, gerado_em=None):
    codigo = str(skill.get("codigo") or "").strip()
    etapa = str(skill.get("etapa") or "").strip() or "esta etapa"
    comp_raw = str(skill.get("componente") or skill.get("area") or "").strip()
    comp = comp_raw or "este componente"
    ano_raw = str(skill.get("ano_ou_faixa") or "").strip()
    ano = _ano_label(ano_raw)
    eixo = str(_eixo_de(skill)).strip()
    objeto = str(skill.get("objeto_conhecimento") or "").strip()
    hab = str(skill.get("habilidade") or "").strip()

    comp_key = _componente_key(skill)
    banda = _banda(skill)

    ctx_objeto = objeto if objeto else eixo

    objetivos = []
    if hab:
        hab_clean = hab.strip().rstrip(".")
        if hab_clean:
            specific = hab_clean[0].upper() + hab_clean[1:] + "."
            objetivos.append(specific)
    for t in _objetivos_componente(comp_key, banda):
        objetivos.append(t.format(eixo=eixo, objeto=ctx_objeto, ano=ano,
                                  comp=comp, etapa=etapa))
    objetivos = objetivos[:4]
    obj_fmt = "\n".join("• " + o.lstrip("• ").strip() for o in objetivos)

    desp, plug = METODOS.get(comp_key, METODOS_DEFAULT)
    objeto_part = ' (objeto de conhecimento: "%s")' % objeto if objeto else ""
    comentarios = (
        "Comentário pedagógico — habilidade %s (%s, %s — %s; eixo/unidade: %s%s). "
        "Para desenvolvê-la, organizar sequências didáticas que articulem %s, com protagonismo "
        "estudantil e avaliação formativa processual. Recomendam-se metodologias ativas desplugadas "
        "(%s) combinadas com recursos plugados (%s), conforme a disponibilidade da escola, "
        "encerrando cada ciclo com socialização das produções e retomada das aprendizagens. "
        "Planejamento em total conformidade com a BNCC." % (
            codigo, comp, etapa, ano, eixo, objeto_part,
            hab.rstrip(".").lower() if hab else "os conteúdos previstos",
            desp, plug,
        )
    )

    return {
        "objetivos_aprendizagem": obj_fmt,
        "comentarios": comentarios,
        "fonte": fonte,
        "gerado_em": gerado_em or datetime.date.today().isoformat(),
    }


# ----------------------------------------------------------------------------
# Pipeline
# ----------------------------------------------------------------------------

def _stamp():
    return datetime.datetime.now().strftime("%Y%m%d_%H%M%S")


def _load_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def _save_json(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def main():
    dry = "--dry-run" in sys.argv
    hoje = datetime.date.today().isoformat()

    with open(CANONICAL, "r", encoding="utf-8") as f:
        canon_raw = f.read()
    canon = json.loads(canon_raw)
    regs = canon if isinstance(canon, list) else canon.get("habilidades", [])
    rn_raw = None
    if os.path.exists(RN_INEDITAS):
        with open(RN_INEDITAS, "r", encoding="utf-8") as f:
            rn_raw = f.read()
        rn = json.loads(rn_raw)
    else:
        rn = []
    rn_regs = rn if isinstance(rn, list) else rn.get("habilidades", rn.get("registros", []))

    # Snapshot PRÉ-enriquecimento (para backup + auditoria dos textos Reúna).
    pre_hashes = {str(s.get("codigo") or ""): _hash_mf(s)
                  for s in regs if _preserved(s)}
    pre_rn_hashes = {str(s.get("codigo") or ""): _hash_mf(s)
                     for s in rn_regs if _preserved(s)}

    def cobertura(lst):
        tot = len(lst)
        ok = sum(1 for s in lst if _preserved(s))
        return tot, ok

    c_tot_b, c_ok_b = cobertura(regs)
    r_tot_b, r_ok_b = cobertura(rn_regs)

    stats = {"canon_enriched": 0, "canon_preserved": 0, "canon_tagged": 0,
             "rn_enriched": 0, "rn_preserved": 0, "rn_synced": 0, "rn_tagged": 0}

    # 1. Canônico
    for s in regs:
        if _preserved(s):
            stats["canon_preserved"] += 1
            mf = s.setdefault("mapa_foco", {})
            if mf.get("fonte") not in FONTES_VALIDAS:
                if not dry:
                    mf["fonte"] = FONTE_REUNA
                    mf.setdefault("gerado_em", hoje)
                stats["canon_tagged"] += 1
        else:
            stats["canon_enriched"] += 1
            if not dry:
                s["mapa_foco"] = generate_mapa_foco(s, FONTE_COMPLEMENTAR, hoje)

    canon_by_code = {str(s.get("codigo") or ""): s for s in regs}

    # 2. RN inéditas: preserva válidos; senão propaga o texto válido do canônico
    #    (mesmo código) para manter consistência com o merge do server.py; só
    #    gera do zero se o canônico também não tiver texto.
    for s in rn_regs:
        if _preserved(s):
            stats["rn_preserved"] += 1
            mf = s.setdefault("mapa_foco", {})
            if mf.get("fonte") not in FONTES_VALIDAS:
                if not dry:
                    mf["fonte"] = FONTE_REUNA
                    mf.setdefault("gerado_em", hoje)
                stats["rn_tagged"] += 1
            continue
        canon_src = canon_by_code.get(str(s.get("codigo") or ""))
        if canon_src is not None and _preserved(canon_src):
            stats["rn_synced"] += 1
            if not dry:
                s["mapa_foco"] = copy.deepcopy(canon_src["mapa_foco"])
        else:
            stats["rn_enriched"] += 1
            if not dry:
                s["mapa_foco"] = generate_mapa_foco(s, FONTE_COMPLEMENTAR, hoje)

    if dry:
        c_tot_a, c_ok_a = c_tot_b, c_ok_b + stats["canon_enriched"]
        r_tot_a, r_ok_a = r_tot_b, r_ok_b + stats["rn_enriched"] + stats["rn_synced"]
        print("[dry-run] nenhuma escrita realizada")
        print("canonico: %d/%d com textos -> %d/%d" % (c_ok_b, c_tot_b, c_ok_a, c_tot_a))
        print("rn_ineditas: %d/%d com textos -> %d/%d" % (r_ok_b, r_tot_b, r_ok_a, r_tot_a))
        print("enriqueceria canon=%d (preservados=%d, marcaria fonte=%d) | rn novas=%d sincronizadas=%d preservadas=%d" % (
            stats["canon_enriched"], stats["canon_preserved"], stats["canon_tagged"],
            stats["rn_enriched"], stats["rn_synced"], stats["rn_preserved"]))
        return

    # 3. Backup automático do estado PRÉ-enriquecimento + hashes de auditoria
    os.makedirs(BACKUP_DIR, exist_ok=True)
    ts = _stamp()
    b_canon = os.path.join(BACKUP_DIR, "bncc_all_skills_%s.json" % ts)
    b_hash = os.path.join(BACKUP_DIR, "mapa_foco_hashes_%s.json" % ts)
    b_rn = os.path.join(BACKUP_DIR, "diretrizes_rn_ineditas_%s.json" % ts)
    with open(b_canon, "w", encoding="utf-8") as f:
        f.write(canon_raw)
    if rn_raw is not None:
        with open(b_rn, "w", encoding="utf-8") as f:
            f.write(rn_raw)
    with open(b_hash, "w", encoding="utf-8") as f:
        json.dump(pre_hashes, f, ensure_ascii=False, indent=1)

    _save_json(CANONICAL, canon)
    _save_json(RN_INEDITAS, rn)

    c_tot_a, c_ok_a = cobertura(regs)
    r_tot_a, r_ok_a = cobertura(rn_regs)
    print("backup: %s" % b_canon)
    print("backup: %s" % b_rn)
    print("hashes: %s (%d preservados)" % (b_hash, len(pre_hashes)))
    print("canonico: %d/%d -> %d/%d (novos=%d preservados=%d fonte_adicionada=%d)" % (
        c_ok_b, c_tot_b, c_ok_a, c_tot_a,
        stats["canon_enriched"], stats["canon_preserved"], stats["canon_tagged"]))
    print("rn_ineditas: %d/%d -> %d/%d (gerados=%d sincronizados=%d preservados=%d)" % (
        r_ok_b, r_tot_b, r_ok_a, r_tot_a,
        stats["rn_enriched"], stats["rn_synced"], stats["rn_preserved"]))

    # 4. Espelhos
    sync = os.path.join(ROOT, "scripts", "sync_bncc_data.py")
    if os.path.exists(sync):
        r = subprocess.run([sys.executable, sync], capture_output=True, text=True)
        print(r.stdout.strip())
        if r.returncode != 0:
            print(r.stderr.strip())
            sys.exit(r.returncode)


if __name__ == "__main__":
    main()
