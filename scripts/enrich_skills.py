import json
import os

def generate_pedagogical_data(skill):
    codigo = skill.get('codigo', '')
    etapa = skill.get('etapa', '')
    ano = skill.get('ano_ou_faixa', '')
    eixo = skill.get('eixo') or skill.get('unidade_tematica') or 'Pensamento Computacional'
    hab = skill.get('habilidade', '')
    objeto = skill.get('objeto_conhecimento', '')
    tag = skill.get('tag', '')
    is_rn = tag == 'Diretrizes do RN' or 'RN' in codigo
    
    # 1. OBJETIVOS DE APRENDIZAGEM
    objetivos = []
    
    if 'Educação Infantil' in etapa or 'EI' in codigo:
        objetivos = [
            f'Reconhecer e vivenciar os princípios básicos de {eixo.lower()} por meio de brincadeiras e experiências sensoriais.',
            'Explorar padrões, sequências e relações de causa e efeito em atividades lúdicas e interativas.',
            'Expressar descobertas, hipóteses e soluções em grupo, desenvolvendo a comunicação e a cooperação.',
            'Adotar noções iniciais de convivência saudável, segura e ética com recursos e tecnologias no cotidiano.'
        ]
    elif any(k in ano or k in codigo for k in ['1º', '2º', '3º', '4º', '5º', 'EF01', 'EF02', 'EF03', 'EF04', 'EF05']):
        # Ensino Fundamental Anos Iniciais
        if 'Pensamento Computacional' in eixo or any(k in hab.lower() for k in ['algoritmo', 'padrão', 'decompos', 'sequên']):
            objetivos = [
                'Identificar e decompor problemas simples do cotidiano em etapas lógicas sequenciais.',
                'Reconhecer padrões e regularidades para criar soluções algorítmicas estruturadas.',
                'Testar, depurar e aprimorar instruções passo a passo em atividades plugadas ou desplugadas.',
                'Trabalhar colaborativamente na resolução de desafios pedagógicos contextualizados.'
            ]
        elif 'Mundo Digital' in eixo or any(k in hab.lower() for k in ['hardware', 'software', 'dado', 'computador', 'dispositivo']):
            objetivos = [
                'Compreender o funcionamento e a utilidade prática dos principais componentes do mundo digital.',
                'Identificar diferentes formas de representação, armazenamento e organização de informações digitais.',
                'Distinguir artefatos físicos e lógicos utilizados no cotidiano escolar e familiar.',
                'Praticar o manuseio responsável e consciente de ferramentas tecnológicas.'
            ]
        else:
            # Cultura Digital
            objetivos = [
                'Compreender o papel das tecnologias na sociedade e suas implicações no cotidiano.',
                'Praticar atitudes éticas, seguras e responsáveis na navegação e comunicação digital.',
                'Reconhecer a importância da privacidade, respeito e convivência positiva em ambientes digitais.',
                'Produzir conteúdos digitais simples de forma criativa e autoral.'
            ]
    elif any(k in ano or k in codigo for k in ['6º', '7º', '8º', '9º', 'EF06', 'EF07', 'EF08', 'EF09']):
        # Ensino Fundamental Anos Finais
        if 'Pensamento Computacional' in eixo or any(k in hab.lower() for k in ['programa', 'algoritmo', 'lógica', 'variável']):
            objetivos = [
                'Modelar e estruturar algoritmos utilizando estruturas de controle (sequência, seleção e repetição).',
                'Implementar soluções computacionais através de linguagens de programação visuais ou textuais.',
                'Aplicar técnicas de abstração e modularização para resolver problemas complexos.',
                'Avaliar a eficiência, correção e legibilidade de programas desenvolvidos em equipe.'
            ]
        elif 'Mundo Digital' in eixo or any(k in hab.lower() for k in ['rede', 'dado', 'segurança', 'internet', 'arquitetura']):
            objetivos = [
                'Compreender a arquitetura de sistemas computacionais, redes de comunicação e a internet.',
                'Analisar como dados são coletados, codificados, transmitidos e protegidos digitalmente.',
                'Identificar vulnerabilidades de segurança e aplicar boas práticas de proteção de dados pessoais.',
                'Investigar o funcionamento de protocolos e serviços que viabilizam a conectividade moderna.'
            ]
        else:
            # Cultura Digital
            objetivos = [
                'Analisar criticamente os impactos sociais, culturais, éticos e econômicos da inteligência artificial e tecnologias digitais.',
                'Combater a desinformação por meio da verificação e curadoria crítica de fontes na web.',
                'Exercer a cidadania digital ativa, respeitando direitos autorais, licenças e privacidade.',
                'Desenvolver projetos colaborativos que promovam a inclusão e a sustentabilidade digital.'
            ]
    else:
        # Ensino Médio (EM)
        objetivos = [
            'Projetar, desenvolver e testar sistemas e aplicações computacionais para solucionar problemas reais.',
            'Analisar criticamente os modelos de dados, automação, inteligência artificial e impactos éticos na contemporaneidade.',
            'Aplicar metodologias ágeis e colaborativas no desenvolvimento de projetos tecnológicos integrados.',
            'Exercer liderança e cidadania digital transformadora voltada para inovação e desenvolvimento social.'
        ]
        
    # Adicionar o desdobramento direto da habilidade como primeiro objetivo
    if hab:
        hab_clean = hab.strip().rstrip('.')
        if len(hab_clean) > 0:
            first_char = hab_clean[0].upper()
            specific_goal = first_char + hab_clean[1:] + '.'
            objetivos.insert(0, specific_goal)
            if len(objetivos) > 4:
                objetivos = objetivos[:4]

    # Formatar bullets
    obj_formatted = '\n'.join(['• ' + o.lstrip('• ') for o in objetivos])
    
    # 2. COMENTÁRIOS PEDAGÓGICOS OFICIAIS
    contexto_doc = 'Diretrizes Curriculares do Ensino de Computação no Rio Grande do Norte (SEEC/RN)' if is_rn else 'Complemento da BNCC Computação (Resolução CNE/CP nº 1/2022)'
    
    comentarios = (
        f'Para o desenvolvimento desta habilidade ({codigo}), inserida no eixo {eixo} ({etapa}), '
        f'é fundamental proporcionar experiências práticas e contextualizadas aos estudantes. '
        f'O trabalho pedagógico deve articular {hab.lower().rstrip(".")}, incentivando a investigação ativa e a resolução colaborativa de problemas. '
        f'Recomenda-se a utilização de metodologias ativas, como atividades desplugadas (para consolidação de conceitos lógicos sem necessidade imediata de telas) '
        f'combinadas com ferramentas plugadas (plataformas de programação em blocos, simuladores ou computação física, conforme a disponibilidade). '
        f'A avaliação formativa deve priorizar o processo de raciocínio, a capacidade de depuração de erros e a autonomia do estudante, '
        f'em total conformidade com as orientações do {contexto_doc}.'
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
                    s['mapa_foco'] = generate_pedagogical_data(s)
                    enriched_count += 1
        elif isinstance(data, dict) and 'habilidades' in data:
            for s in data['habilidades']:
                if _preserved(s):
                    preserved_count += 1
                    continue
                s['mapa_foco'] = generate_pedagogical_data(s)
                enriched_count += 1

        with open(fpath, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        print(f'Enriched {enriched_count} (preserved {preserved_count}) skills in {fpath}')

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
