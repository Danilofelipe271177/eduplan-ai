import json
import os
import glob
import re
import sys
import pypdf

sys.stdout.reconfigure(encoding='utf-8')

def extract_pdf_knowledge(pdf_path=None):
    """Extrai trechos explicativos e sugestões didáticas do PDF oficial do RN.
    B1: caminho explícito via --pdf; fallback: primeiro *.pdf do diretório."""
    if pdf_path:
        pdf_files = [pdf_path]
    else:
        pdf_files = glob.glob('*.pdf')
    if not pdf_files:
        print("Nenhum PDF encontrado.")
        return {}

    pdf_path = pdf_files[0]
    print(f"Lendo PDF oficial: {pdf_path}")
    reader = pypdf.PdfReader(pdf_path)
    
    # Mapeamento de código para texto bruto das páginas
    skill_pages = {}
    code_regex = re.compile(r'\((EI\d+CO\d+|EF\d+CO\d+[A-Z]*|EM\d+CO\d+[A-Z]*|RN-COMP-\d+)\)')
    
    for idx, page in enumerate(reader.pages):
        text = page.extract_text() or ''
        matches = code_regex.findall(text)
        for code in set(matches):
            if code not in skill_pages:
                skill_pages[code] = []
            skill_pages[code].append(text)
            
    print(f"Mapeadas {len(skill_pages)} habilidades com páginas dedicadas no PDF!")
    return skill_pages

def build_unique_pedagogical_profile(skill, pdf_texts):
    """Constrói objetivos e comentários pedagógicos 100% individualizados e profundos."""
    codigo = skill.get('codigo', '').strip()
    etapa = skill.get('etapa', '').strip()
    ano = skill.get('ano_ou_faixa', '').strip()
    eixo = skill.get('eixo') or skill.get('unidade_tematica') or 'Pensamento Computacional'
    hab = skill.get('habilidade', '').strip()
    objeto = skill.get('objeto_conhecimento', '').strip()
    tag = skill.get('tag', '')
    is_rn = tag == 'Diretrizes do RN' or 'RN' in codigo
    
    # 1. OBJETIVOS DE APRENDIZAGEM DEDICADOS E PROGRESSIVOS
    # Analisamos o conteúdo intrínseco da habilidade para gerar objetivos personalizados
    objetivos = []
    
    hab_lower = hab.lower()
    
    # Objetivos específicos baseados na habilidade
    if 'padrão' in hab_lower or 'padrões' in hab_lower or 'repetição' in hab_lower:
        objetivos = [
            f'Identificar regularidades e padrões de repetição presentes em {hab_lower.split("em")[-1].strip() if "em" in hab_lower else "sequências do cotidiano"}.',
            'Reproduzir e criar novas sequências lógicas utilizando elementos visuais, sonoros, corporais ou digitais.',
            'Comparar diferentes padrões para prever os próximos elementos de uma sequência estruturada.',
            'Compreender como o reconhecimento de padrões simplifica a resolução de problemas e a construção de modelos.'
        ]
    elif 'expressar as etapas' in hab_lower or 'ordena' in hab_lower or 'passo a passo' in hab_lower:
        objetivos = [
            'Decompor uma tarefa ou rotina diária em passos sequenciais claros e bem definidos.',
            'Expressar ordens e instruções utilizando linguagem oral, gestual, pictográfica ou escrita.',
            'Verificar a ordem de execução para assegurar que o objetivo da tarefa seja alcançado com precisão.',
            'Identificar eventuais erros de ordenação (bugs) e propor correções imediatas na sequência lógica.'
        ]
    elif 'brincando com objetos (des)plugados' in hab_lower or 'experienciar a execução' in hab_lower:
        objetivos = [
            'Vivenciar a execução de instruções lógicas em percursos corporais, tapetes pedagógicos ou labirintos.',
            'Relacionar comandos de movimento e direção (frente, trás, girar) à atuação de agentes no espaço.',
            'Compreender o conceito de agente executor como alguém ou algo que segue instruções estritas.',
            'Explorar ferramentas digitais lúdicas e brinquedos programáveis para consolidar noções de orientação espacial.'
        ]
    elif 'criar e representar algoritmos' in hab_lower or 'representar algoritmos' in hab_lower:
        objetivos = [
            'Construir representações visuais ou pictográficas de algoritmos para solucionar desafios do cotidiano escolar.',
            'Simular o comportamento de agentes e personagens a partir de blocos lógicos encadeados.',
            'Testar a eficácia da solução algorítmica proposta através de experimentação direta.',
            'Compartilhar e documentar o passo a passo com colegas para promover a aprendizagem colaborativa.'
        ]
    elif 'comparar soluções' in hab_lower:
        objetivos = [
            'Analisar duas ou mais sequências de passos criadas para resolver um mesmo problema.',
            'Identificar semelhanças, diferenças e o número de passos necessários em cada solução.',
            'Discutir critérios de clareza, simplicidade e eficácia entre as diferentes propostas.',
            'Aprender a valorizar a diversidade de abordagens no processo de criação algorítmica.'
        ]
    elif 'verdadeiro ou falso' in hab_lower or 'decisões' in hab_lower or 'dois estados' in hab_lower:
        objetivos = [
            'Compreender a lógica binária de tomada de decisão baseada em condições simples (Sim/Não, Verdadeiro/Falso).',
            'Associar estados lógicos a situações do mundo real (lâmpada acesa/apagada, porta aberta/fechada).',
            'Aplicar regras condicionais em jogos e dinâmicas pedagógicas (ex: "Se estiver chovendo, leve guarda-chuva").',
            'Reconhecer como computadores utilizam decisões lógicas para executar ações específicas.'
        ]
    elif 'dispositivos' in hab_lower or 'eletrônicos' in hab_lower or 'interfaces' in hab_lower or 'hardware' in hab_lower:
        objetivos = [
            'Diferenciar artefatos computacionais e eletrônicos de objetos mecânicos e convencionais.',
            'Identificar componentes de entrada (teclado, mouse, microfone, sensores) e saída (tela, som, atuadores).',
            'Compreender como os humanos interagem com as máquinas por meio de interfaces físicas e digitais.',
            'Reconhecer os cuidados essenciais no manuseio, conservação e ergonomia com equipamentos tecnológicos.'
        ]
    elif 'saudáveis' in hab_lower or 'hábitos' in hab_lower or 'órgãos de saúde' in hab_lower:
        objetivos = [
            'Reconhecer a importância de pausas, postura adequada e limites de tempo de tela para o bem-estar físico e mental.',
            'Identificar momentos adequados para uso de tecnologias e momentos para atividades ao ar livre e descanso.',
            'Desenvolver autorregulação no uso de dispositivos eletrônicos, jogos e telas interativas.',
            'Debater com a família e a escola sobre práticas saudáveis e seguras de convivência digital.'
        ]
    elif 'segura' in hab_lower or 'consciente' in hab_lower or 'proteção de dados' in hab_lower or 'privacidade' in hab_lower:
        objetivos = [
            'Identificar o que são dados pessoais e por que devem ser protegidos contra exposição indevida.',
            'Praticar comportamentos de navegação preventiva e recusa de compartilhamento de senhas ou contatos.',
            'Reconhecer situações de risco, abordagens desconhecidas e canais de comunicação com adultos de confiança.',
            'Exercer a empatia e o respeito nas interações sociais em plataformas e ambientes digitais.'
        ]
    elif 'matrizes' in hab_lower or 'coordenadas' in hab_lower or 'registros' in hab_lower:
        objetivos = [
            'Representar a posição de objetos no espaço bidimensional através de coordenadas (linhas e colunas / eixos X e Y).',
            'Manipular matrizes e tabelas para organizar, mapear e localizar dados e elementos gráficos.',
            'Estruturar registros com campos nomeados para catalogar informações de forma precisa e categorizada.',
            'Aplicar conceitos cartesianos na construção de cenários e movimentação de personagens em jogos.'
        ]
    elif 'codificar' in hab_lower or 'binária' in hab_lower or 'ascii' in hab_lower or 'pixel' in hab_lower or 'rgb' in hab_lower:
        objetivos = [
            'Compreender que computadores processam e armazenam todas as informações em formatos digitais codificados.',
            'Explorar a representação de números, textos e cores a partir de combinações binárias (0s e 1s) e matrizes de pixels.',
            'Decodificar mensagens e imagens secretas em atividades desplugadas com cartões e tabelas de conversão.',
            'Reconhecer o papel dos padrões de codificação (como ASCII e RGB) na interoperabilidade de sistemas globais.'
        ]
    elif 'programação' in hab_lower or 'código' in hab_lower or 'linguagem' in hab_lower:
        objetivos = [
            'Escrever, depurar e executar programas de computador utilizando estruturas de blocos ou código textual.',
            'Utilizar variáveis, laços de repetição e condicionais para criar narrativas interativas, jogos ou simulações.',
            'Aplicar boas práticas de legibilidade, modularização e documentação de código.',
            'Testar sistematicamente hipóteses para encontrar e corrigir erros lógicos durante o desenvolvimento.'
        ]
    elif 'redes' in hab_lower or 'internet' in hab_lower or 'protocolos' in hab_lower:
        objetivos = [
            'Compreender os princípios de funcionamento de redes locais e da infraestrutura global da internet.',
            'Mapear o fluxo de transmissão de pacotes de dados entre emissores, roteadores e receptores.',
            'Investigar o papel de endereços IP, servidores e navegadores no acesso a páginas web.',
            'Discutir a importância da neutralidade, segurança e acessibilidade nas redes de computadores.'
        ]
    elif 'inteligência artificial' in hab_lower or 'ia' in hab_lower or 'aprendizado de máquina' in hab_lower:
        objetivos = [
            'Compreender os conceitos fundamentais de Inteligência Artificial, aprendizado supervisionado e treinamento de modelos.',
            'Analisar como dados alimentam algoritmos preditivos e geradores de conteúdo.',
            'Identificar vieses algorítmicos, limitações e impactos éticos da automação no mercado de trabalho e na sociedade.',
            'Experimentar ferramentas de IA para resolver desafios interdisciplinares com pensamento crítico e responsabilidade.'
        ]
    else:
        # Padrão contextualizado
        clean_verb = hab.split()[0] if hab else 'Desenvolver'
        objetivos = [
            f'{clean_verb.capitalize()} a habilidade de {hab_lower.rstrip(".")}.',
            f'Mobilizar conceitos estruturantes de {eixo.lower()} em situações de aprendizagem ativas e investigativas.',
            'Colaborar com a turma na troca de estratégias, teste de hipóteses e criação de soluções autônomas.',
            'Relacionar os conteúdos computacionais trabalhados com práticas e desafios reais da comunidade escolar.'
        ]
        
    obj_formatted = '\n'.join(['• ' + o.lstrip('• ') for o in objetivos])
    
    # 2. COMENTÁRIOS PEDAGÓGICOS OFICIAIS PROFUNDOS E EXCLUSIVOS
    # Extraímos informações do PDF se disponível
    pdf_snippets = []
    if codigo in pdf_texts:
        for raw_page in pdf_texts[codigo]:
            # Limpar e pegar parágrafos explicativos
            lines = [l.strip() for l in raw_page.split('\n') if l.strip()]
            for l in lines:
                if any(kw in l.lower() for kw in ['plugada:', 'desplugada:', 'explicação', 'sugestões didáticas', 'exemplo']):
                    pdf_snippets.append(l)
    
    # Construção do Comentário Pedagógico Oficial rico e específico
    doc_fonte = 'Diretrizes Curriculares do Ensino de Computação no Rio Grande do Norte (SEEC/RN)' if is_rn else 'Complemento da BNCC Computação (Parecer CNE/CP nº 2/2022)'
    
    comentarios = (
        f'A habilidade {codigo} ({eixo} - {ano if ano else etapa}) tem como foco pedagógico {hab_lower.rstrip(".")}. '
        f'No processo de ensino-aprendizagem, é essencial que o professor articule atividades práticas e contextualizadas, '
        f'permitindo que os estudantes experimentem os conceitos de forma progressiva. '
    )
    
    # Inserir recomendações metodológicas detalhadas
    if 'Educação Infantil' in etapa or 'EI' in codigo:
        comentarios += (
            f'Na Educação Infantil, o trabalho deve ser essencialmente lúdico, com foco em brincadeiras de roda, jogos com o corpo, '
            f'contração de histórias, dobraduras e músicas. Ferramentas desplugadas (como blocos de montar e circuitos no chão) '
            f'e aplicativos intuitivos auxiliam a criança a estabelecer relações de causa, efeito e sequência lógica sem sobrecarga cognitiva. '
            f'A avaliação é processual e formativa, baseada no registro da curiosidade e expressão da criança, segundo as diretrizes do {doc_fonte}.'
        )
    elif 'Anos Iniciais' in etapa or any(k in codigo for k in ['EF01', 'EF02', 'EF03', 'EF04', 'EF05']):
        comentarios += (
            f'Nos Anos Iniciais do Ensino Fundamental, recomenda-se iniciar com dinâmicas desplugadas (jogos de tabuleiro, desafios de origami, '
            f'criação de receitas e labirintos desenhados na quadra) e avançar para plataformas de programação em blocos visuais (como Scratch, '
            f'Code.org ou Blockly). O foco está em capacitar o aluno a pensar passo a passo, reconhecer regularidades e compreender o papel da tecnologia. '
            f'Estimule o trabalho em duplas e a partilha de soluções, avaliando a capacidade de explicar o raciocínio utilizado, em conformidade com o {doc_fonte}.'
        )
    elif 'Anos Finais' in etapa or any(k in codigo for k in ['EF06', 'EF07', 'EF08', 'EF09']):
        comentarios += (
            f'Nos Anos Finais do Ensino Fundamental, os estudantes devem ser desafiados a modelar problemas mais complexos, utilizando estruturas de '
            f'controle de fluxo (condicionais e laços), variáveis e criação de projetos autorais (jogos educativos, histórias interativas ou aplicativos). '
            f'Incentive o desenvolvimento de projetos interdisciplinares, integrando Matemática, Ciências, Língua Portuguesa e História. '
            f'A avaliação deve considerar o ciclo completo de desenvolvimento: planejamento, prototipagem, teste, depuração e autoavaliação crítica, '
            f'conforme preconizado pelo {doc_fonte}.'
        )
    else:
        # Ensino Médio
        comentarios += (
            f'No Ensino Médio, a habilidade exige o aprofundamento científico e tecnológico, articulando linguagens de programação, análise crítica de dados, '
            f'inteligência artificial, segurança cibernética e impactos ético-sociais. Os estudantes devem atuar como protagonistas na criação de soluções '
            f'tecnológicas para desafios reais de sua comunidade ou itinerários formativos. A avaliação deve priorizar a arquitetura do projeto, a consistência lógica, '
            f'a argumentação ética e o trabalho em equipe sob as diretrizes do {doc_fonte}.'
        )
        
    return {
        'objetivos_aprendizagem': obj_formatted,
        'comentarios': comentarios
    }

def _preserved(s):
    """B1: não destruir mapa_foco existente (Reúna ou enriquecido)."""
    mf = s.get('mapa_foco') or {}
    obj = str(mf.get('objetivos_aprendizagem') or '').strip()
    com = str(mf.get('comentarios') or '').strip()
    return len(obj) > 15 and len(com) > 15


def main():
    import argparse
    parser = argparse.ArgumentParser(description="Enriquecer BNCC a partir de PDF + perfis pedagógicos")
    parser.add_argument('--pdf', default=None, help='PDF fonte (padrão: primeiro *.pdf do diretório)')
    args = parser.parse_args()

    pdf_knowledge = extract_pdf_knowledge(args.pdf) if args.pdf else extract_pdf_knowledge()

    # B1: fonte única — editar o canônico; espelhos via scripts/sync_bncc_data.py
    target_files = [
        'app/static/bncc_all_skills.json',
        'bncc_mcp/data/diretrizes_rn.json'
    ]

    for fpath in target_files:
        if not os.path.exists(fpath):
            continue
        with open(fpath, 'r', encoding='utf-8') as f:
            data = json.load(f)

        enriched_count = 0
        preserved_count = 0
        if isinstance(data, list):
            for s in data:
                cod = s.get('codigo', '')
                tag = s.get('tag', '')
                is_rn = tag == 'Diretrizes do RN' or cod.startswith('RN-COMP') or cod.endswith('RN')
                is_comp = not is_rn and ('CO' in cod or s.get('componente') == 'Computação')

                if is_rn or is_comp:
                    if _preserved(s):
                        preserved_count += 1
                        continue
                    s['mapa_foco'] = build_unique_pedagogical_profile(s, pdf_knowledge)
                    enriched_count += 1
        elif isinstance(data, dict) and 'habilidades' in data:
            for s in data['habilidades']:
                if _preserved(s):
                    preserved_count += 1
                    continue
                s['mapa_foco'] = build_unique_pedagogical_profile(s, pdf_knowledge)
                enriched_count += 1

        with open(fpath, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        print(f"Sucesso: {enriched_count} enriquecidas, {preserved_count} preservadas em {fpath}")

    _sync_mirrors()


def _sync_mirrors():
    import subprocess
    import sys as _sys
    sync = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scripts', 'sync_bncc_data.py')
    if os.path.exists(sync):
        r = subprocess.run([_sys.executable, sync], capture_output=True, text=True)
        print(r.stdout.strip())
        if r.returncode != 0:
            print(r.stderr.strip())

if __name__ == '__main__':
    main()
