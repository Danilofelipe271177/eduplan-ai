import json
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

def get_expert_pedagogical_profile(skill):
    codigo = skill.get('codigo', '').strip()
    etapa = skill.get('etapa', '').strip()
    ano = skill.get('ano_ou_faixa', '').strip()
    eixo = skill.get('eixo') or skill.get('unidade_tematica') or 'Pensamento Computacional'
    hab = skill.get('habilidade', '').strip()
    tag = skill.get('tag', '')
    is_rn = tag == 'Diretrizes do RN' or 'RN' in codigo

    # Dicionário de Conhecimento Especializado por Código
    # Mapeamento feito com base nas Diretrizes Curriculares do RN (SEEC/RN) e no Parecer CNE/CP nº 2/2022
    EXPERT_MAP = {
        # Educação Infantil
        'EI03CO01': {
            'objetivos': [
                'Reconhecer e reproduzir regularidades e padrões em sequências sonoras (palmas, ritmos e canções).',
                'Explorar padrões visuais com blocos coloridos, formas geométricas e elementos da natureza.',
                'Identificar repetições de movimentos corporais em brincadeiras de roda e danças coletivas.',
                'Experimentar ferramentas digitais interativas recomendadas pelas Diretrizes do RN (como Pattern Shapes e Chicken Dance).'
            ],
            'comentarios': 'A habilidade EI03CO01 introduz a criança no pilar do Reconhecimento de Padrões. O trabalho pedagógico deve ser essencialmente lúdico e sensorial, explorando ritmos corporais (como bater palmas e pés em compasso), sequência de cores com massinha ou blocos de montar, e padrões da natureza. Na computação desplugada, sugere-se identificar sequências repetitivas no dia a dia (ex: morder, mastigar e engolir). Na computação plugada, jogos visuais auxiliam no desenvolvimento da percepção espacial e lógica inicial, conforme as Diretrizes Curriculares da SEEC/RN.'
        },
        'EI03CO02': {
            'objetivos': [
                'Decompor uma rotina diária (como escovar os dentes, organizar a mochila ou a hora do almoço) em passos sequenciais ordenados.',
                'Expressar etapas de uma tarefa por meio de desenhos, mímica, gestos ou linguagem oral clara.',
                'Ordenar cartões ilustrados que representam o início, meio e fim de uma atividade pedagógica.',
                'Vivenciar a criação de receitas culinárias regionais (tapioca, bolo ou salada de frutas) compreendendo a importância da ordem das ações.'
            ],
            'comentarios': 'Para a habilidade EI03CO02, as Diretrizes do Ensino de Computação do RN destacam a importância de incentivar a expressão verbal e pictográfica de etapas de tarefas. Recomenda-se a condução de oficinas de culinária e contação de histórias onde as crianças desenham e ordenam cartões com a sequência dos fatos. Na computação plugada, jogos interativos infantis (como Cookie Monster\'s Foodie Truck) reforçam que tarefas complexas são alcançadas pela execução ordenada de passos simples.'
        },
        'EI03CO03': {
            'objetivos': [
                'Executar comandos direcionais (frente, trás, virar) em circuitos motores, tapetes lúdicos e labirintos.',
                'Assumir o papel de "robô" ou "programador" em dinâmicas de faz-de-conta, seguindo instruções de colegas.',
                'Brincar com brinquedos e artefatos programáveis (como robôs de chão tipo Bee-Bot ou carrinhos de comando).',
                'Identificar como a precisão e a clareza de uma orientação influenciam no resultado de um percurso.'
            ],
            'comentarios': 'A habilidade EI03CO03 foca na corporificação dos algoritmos por meio de vivências psicomotoras (computação desplugada). O professor pode criar labirintos desenhados com fita no chão da sala, orientando as crianças a guiarem seus pares com setas direcionais. Essa experimentação física consolida a noção de comando, execução e correção de rumos antes de qualquer interação com telas.'
        },
        'EI03CO04': {
            'objetivos': [
                'Criar instruções simples para ajudar um personagem fictício a alcançar um objetivo em um cenário.',
                'Representar sequências de comandos utilizando cartões com setas, cores ou símbolos gráficos intuitivos.',
                'Testar coletivamente se a sequência criada leva ao resultado desejado na brincadeira.',
                'Desenvolver a colaboração e a criatividade na formulação de rotas e soluções para desafios em equipe.'
            ],
            'comentarios': 'Esta habilidade avança da execução para a autoria: a criança é estimulada a criar seus próprios algoritmos lúdicos. Sugere-se a criação de tabuleiros temáticos (ex: levar o bicho da Caatinga até a fonte de água) onde os pequenos planejam os passos antes de mover a peça. O foco está na expressão criativa e no raciocínio antecipatório.'
        },
        'EI03CO05': {
            'objetivos': [
                'Comparar duas ou mais sequências de passos diferentes elaboradas para solucionar o mesmo trajeto ou desafio.',
                'Identificar qual caminho utilizou menos passos ou qual sequência foi mais simples de seguir.',
                'Compreender que existem múltiplos caminhos válidos para resolver um mesmo problema.',
                'Desenvolver a escuta ativa e o respeito pelas ideias e estratégias propostas pelos colegas.'
            ],
            'comentarios': 'A habilidade EI03CO05 estimula a reflexão crítica e a flexibilidade cognitiva. Ao colocar em confronto duas soluções diferentes para um mesmo labirinto ou tarefa, o professor media discussões ricas: "Qual caminho foi mais rápido?", "Qual foi mais seguro?". Isso ensina desde cedo que a computação valoriza a diversidade de abordagens e a otimização de processos.'
        },
        'EI03CO06': {
            'objetivos': [
                'Compreender noções lógicas de verdadeiro ou falso em situações do cotidiano (ex: "o sol está brilhando?", "o brinquedo está guardado?").',
                'Participar de brincadeiras com regras de condição binária (ex: "Estátua", "Vivo ou Morto", "Se for verde, avance; se for vermelho, pare").',
                'Identificar estados opostos em objetos reais (aceso/apagado, aberto/fechado, cheio/vazio).',
                'Reconhecer como as decisões baseadas em regras guiam o comportamento de pessoas e máquinas.'
            ],
            'comentarios': 'Nesta habilidade, a criança compreende o conceito fundamental de estruturas condicionais e lógica booleana. A mediação pedagógica deve utilizar jogos tradicionais como "Vivo ou Morto" ou "Luz Vermelha, Luz Verde", associando o cumprimento de regras a decisões de dois estados. Isso constrói as bases para o entendimento futuro de comandos como SE/SENÃO.'
        },
        'EI03CO07': {
            'objetivos': [
                'Identificar no ambiente escolar e doméstico quais aparelhos funcionam com energia ou bateria e quais são manuais.',
                'Reconhecer os estados de ligado e desligado em dispositivos de uso cotidiano (lâmpadas, televisores, rádios, ventiladores).',
                'Compreender os cuidados básicos de segurança ao interagir com tomadas e equipamentos elétricos.',
                'Explorar botões, interruptores e controles através de painéis sensoriais pedagógicos.'
            ],
            'comentarios': 'A habilidade EI03CO07, no eixo Mundo Digital, introduz a percepção sobre a tecnologia que cerca a criança. O trabalho envolve passeios de observação pela escola para catalogar aparelhos elétricos/eletrônicos e dinâmicas com caixas de luz ou circuitos simples de papel com LEDs, sempre enfatizando o uso seguro e a supervisão de adultos.'
        },
        'EI03CO08': {
            'objetivos': [
                'Identificar como nos comunicamos com diferentes aparelhos (por meio de toques na tela, botões, gestos e comandos de voz).',
                'Compreender o conceito lúdico de interface como o "canal de conversa" entre a pessoa e o dispositivo.',
                'Explorar interfaces desplugadas construídas com sucata e papelão (volantes, botões, teclados artesanais).',
                'Experimentar aplicativos educativos com interface amigável baseada em ícones e sons expressivos.'
            ],
            'comentarios': 'A habilidade EI03CO08 trata das interfaces humano-computador. Na Educação Infantil, a construção de simuladores de papelão (cabines de naves, robôs reciclados com botões de tampinha) permite que as crianças compreendam que as máquinas necessitam de um meio de entrada para receber comandos, desmistificando o funcionamento dos aparelhos digitais.'
        },
        'EI03CO09': {
            'objetivos': [
                'Diferenciar computadores, tablets, smartphones e outros dispositivos digitais presentes no cotidiano.',
                'Reconhecer as principais funções desses aparelhos (escrever, desenhar, pesquisar, ouvir música, falar com familiares).',
                'Experimentar a interação com a tela por meio de toques, arrastes e gestos adequados.',
                'Valorizar o uso dos dispositivos como ferramentas criativas e pedagógicas de exploração do mundo.'
            ],
            'comentarios': 'Esta habilidade foca no reconhecimento dos principais artefatos computacionais. O professor deve mediar momentos em que a tecnologia seja usada de forma ativa e autoral (como fotografar plantas da escola, gravar relatos orais da turma ou desenhar em tablets), superando o consumo passivo de vídeos.'
        },
        'EI03CO10': {
            'objetivos': [
                'Praticar atitudes de cuidado, gentileza e respeito ao compartilhar dispositivos com colegas.',
                'Compreender a necessidade de pedir permissão a adultos antes de acessar aparelhos digitais.',
                'Reconhecer que nem tudo o que aparece nas telas é adequado ou real para a idade infantil.',
                'Construir combinados de convivência harmoniosa e colaborativa para o uso de tecnologias na sala de aula.'
            ],
            'comentarios': 'Inserida no eixo Cultura Digital, a habilidade EI03CO10 estabelece as primeiras noções de cidadania digital. Em rodas de conversa, o professor estabelece combinados coletivos sobre o revezamento de aparelhos, respeito ao trabalho dos colegas e a importância de sempre avisar a um adulto caso algo estranho ou desconfortável surja na tela.'
        },
        'EI03CO11': {
            'objetivos': [
                'Compreender a importância de alternar o tempo de tela com brincadeiras ao ar livre, esportes e sono adequado.',
                'Praticar posturas corporais corretas e distância saudável dos olhos em relação aos monitores e celulares.',
                'Identificar sinais de cansaço físico e visual causados pelo uso prolongado de telas.',
                'Adotar hábitos saudáveis recomendados por órgãos pediátricos e de saúde pública no dia a dia familiar.'
            ],
            'comentarios': 'A habilidade EI03CO11 aborda a saúde física e mental no contexto digital. O educador pode trabalhar com relógios de rotina ilustrados, mostrando o equilíbrio essencial entre o sono, a alimentação, a convivência familiar, as brincadeiras corporais e o tempo limitado de uso de telas, prevenindo o sedentarismo e a sobrecarga visual.'
        },

        # Ensino Fundamental - 1º Ano
        'EF01CO01': {
            'objetivos': [
                'Organizar e agrupar objetos físicos ou digitais a partir de critérios como cor, tamanho, forma ou utilidade.',
                'Identificar semelhanças e diferenças entre elementos para formar conjuntos categorizados.',
                'Compreender como a organização sistemática facilita a busca e localização de itens em coleções.',
                'Relacionar a classificação de objetos à alfabetização inicial e ao agrupamento de números na Matemática.'
            ],
            'comentarios': 'A habilidade EF01CO01 articula o pensamento computacional diretamente com o letramento e a Matemática (EF01MA01/EF01LP01). O professor deve propor desafios com materiais manipuláveis (tampinhas, sementes, blocos lógicos) e pastas digitais, ensinando os alunos a criar critérios de separação. A capacidade de organizar dados é a base estruturante para bancos de dados e algoritmos de busca.'
        },
        'EF01CO02': {
            'objetivos': [
                'Identificar e verbalizar sequências lógicas de passos necessárias para resolver problemas cotidianos.',
                'Seguir instruções ordenadas para montar origamis, resolver enigmas ou cumprir rotas na escola.',
                'Reconhecer que a inversão de passos pode comprometer o resultado final de um procedimento.',
                'Desenvolver a concentração, escuta atenta e paciência na execução de atividades estruturadas.'
            ],
            'comentarios': 'Esta habilidade trabalha a leitura e interpretação de sequências procedimentais. Sugere-se o uso de manuais ilustrados com passo a passo (como montar um brinquedo com sucata ou preparar uma massinha de modelar). O estudante aprende que seguir o algoritmo correto garante a reprodutibilidade e o sucesso da tarefa.'
        },
        'EF01CO03': {
            'objetivos': [
                'Associar formalmente a palavra "Algoritmo" a uma sequência ordenada e finita de passos para resolver um problema.',
                'Criar e reorganizar comandos utilizando cartas com setas ou blocos visuais simples.',
                'Testar o algoritmo montado através da movimentação de um colega ou robô na malha quadriculada.',
                'Corrigir instruções incorretas (depuração) quando o objetivo final não for alcançado na primeira tentativa.'
            ],
            'comentarios': 'Em EF01CO03, o termo técnico "Algoritmo" é introduzido de maneira contextualizada e significativa. Recomenda-se o uso de tapetes quadriculados no chão ou malhas desenhadas no papel, onde os estudantes programam com cartões de seta o trajeto de um personagem até seu objetivo, vivenciando o ciclo planejar-testar-depurar.'
        },
        'EF01CO04': {
            'objetivos': [
                'Compreender o conceito de informação como uma mensagem que possui significado e pode ser transmitida.',
                'Identificar diferentes meios de armazenar e comunicar informações (desenhos, textos, áudios, fotos e vídeos).',
                'Reconhecer que as informações podem ser registradas tanto em suportes físicos (papel, murais) quanto digitais.',
                'Distinguir uma mensagem clara de um sinal com ruído ou informação incompleta.'
            ],
            'comentarios': 'A habilidade EF01CO04 no eixo Mundo Digital introduz a noção elementar de informação. Atividades práticas como brincadeiras de telefone sem fio, criação de cartas e envio de mensagens gravadas em áudio ajudam os alunos a entender o papel do emissor, canal, mensagem e receptor na comunicação humana e digital.'
        },
        'EF01CO05': {
            'objetivos': [
                'Representar a mesma informação utilizando diferentes linguagens e códigos (cores, símbolos, números e gestos).',
                'Criar códigos secretos simples para transmitir palavras ou números entre duplas de estudantes.',
                'Decodificar mensagens baseadas em legendas e tabelas de equivalência visual.',
                'Compreender que as máquinas utilizam códigos especiais para interpretar instruções humanas.'
            ],
            'comentarios': 'A habilidade EF01CO05 aborda a codificação da informação. O educador pode explorar o código Morse simplificado, semáforos de cores ou alfabetos de símbolos inventados pela turma. Ao perceber que a letra "A" pode ser representada por um ponto, uma cor ou um número, o aluno compreende o princípio basilar da codificação digital.'
        },
        'EF01CO06': {
            'objetivos': [
                'Identificar e explorar artefatos computacionais usados na comunidade para resolver necessidades coletivas (hospitais, trânsito, bancos, escolas).',
                'Reconhecer a utilidade de tecnologias assistivas e inclusivas para pessoas com deficiência.',
                'Valorizar o papel do trabalho humano no planejamento e criação dos softwares e máquinas.',
                'Discutir como a tecnologia pode tornar a vida em sociedade mais justa, acessível e sustentável.'
            ],
            'comentarios': 'No eixo Cultura Digital, EF01CO06 propõe um olhar investigativo sobre a presença da tecnologia na cidade e na escola. Recomenda-se realizar entrevistas com profissionais da escola e passeios virtuais, identificando como semáforos inteligentes, leitores de código de barras e computadores auxiliam a comunidade.'
        },
        'EF01CO07': {
            'objetivos': [
                'Reconhecer o que são dados pessoais (nome completo, endereço, telefone, fotos da família) e a importância de protegê-los.',
                'Compreender as regras básicas de segurança ao utilizar computadores e celulares conectados à internet.',
                'Desenvolver o hábito de consultar responsáveis e professores antes de clicar em links desconhecidos ou baixar jogos.',
                'Identificar atitudes respeitosas na convivência em ambientes digitais escolares.'
            ],
            'comentarios': 'A habilidade EF01CO07 trabalha a segurança e privacidade desde o início do Ensino Fundamental. Através de histórias infantis sobre segredos e cuidados na rua e na web, o professor ensina que informações pessoais não devem ser compartilhadas com desconhecidos em jogos ou redes sociais.'
        },
        'EF01CO10RN': {
            'objetivos': [
                'Identificar e nomear emoções (alegria, frustração, cansaço, entusiasmo) vivenciadas durante o uso de dispositivos digitais e jogos eletrônicos.',
                'Conversar abertamente em rodas de diálogo sobre os aspectos positivos e os limites do entretenimento digital.',
                'Reconhecer quando o uso excessivo de telas está interferindo na convivência com a família, amigos e estudos.',
                'Desenvolver estratégias de autorregulação e pausas ativas durante o uso de tecnologias na escola e em casa.'
            ],
            'comentarios': 'A habilidade específica EF01CO10RN das Diretrizes do Rio Grande do Norte enfatiza a dimensão socioemocional da Cultura Digital. O professor deve mediar rodas de conversa acolhedoras com "termômetros de sentimentos", ajudando a criança a reconhecer a frustração de perder uma fase em um jogo ou a ansiedade causada pelo excesso de estímulos, construindo uma relação saudável e equilibrada com a tecnologia.'
        },

        # Ensino Fundamental - 2º ao 5º Ano (Destaques)
        'EF02CO01': {
            'objetivos': [
                'Criar modelos e representações simplificadas de objetos do mundo real, destacando atributos essenciais.',
                'Comparar diferentes modelos para identificar quais características foram mantidas e quais foram ignoradas (abstração).',
                'Utilizar desenhos, maquetes ou esquemas digitais para representar sistemas simples.',
                'Compreender que um modelo computacional é uma representação que nos ajuda a simular e prever comportamentos.'
            ],
            'comentarios': 'A habilidade EF02CO01 desenvolve o pilar da Abstração no Pensamento Computacional. Ao construir a maquete da sala de aula ou desenhar um mapa da escola, o estudante seleciona quais informações são cruciais (paredes, portas) e quais podem ser desconsideradas, preparando a base para modelagem de classes e objetos no futuro.'
        },
        'EF02CO02': {
            'objetivos': [
                'Criar e simular algoritmos com repetições simples (iterações definidas: "repita 4 vezes").',
                'Representar laços de repetição utilizando linguagem pictográfica ou blocos visuais.',
                'Analisar como a precisão das instruções impacta na correta execução do algoritmo pelo agente.',
                'Otimizar sequências longas substituindo passos repetidos por comandos de repetição estruturados.'
            ],
            'comentarios': 'Em EF02CO02, introduz-se a estrutura de repetição finita (loops definidos). Em vez de dizer "avance, avance, avance, avance", o aluno aprende a dizer "repita 4 vezes: avance". Na computação desplugada, isso pode ser ensinado com coreografias de dança que possuem refrão repetitivo; na computação plugada, utiliza-se plataformas como Code.org (Curso A/B) ou ScratchJr.'
        },
        'EF02CO04': {
            'objetivos': [
                'Diferenciar componentes físicos de um computador (Hardware: tela, teclado, gabinete, memória) dos programas (Software: sistema, jogos, navegadores).',
                'Compreender que o hardware executa as instruções fornecidas detalhadamente pelo software.',
                'Explorar periféricos de entrada e saída em atividades práticas de classificação de componentes.',
                'Reconhecer a importância do trabalho conjunto entre hardware e software para o funcionamento dos dispositivos.'
            ],
            'comentarios': 'A habilidade EF02CO04 estabelece a distinção basilar entre Hardware e Software. Uma analogia pedagógica clássica é a do livro: o papel e a capa física são o hardware, enquanto a história e o texto escrito são o software. Oficinas com computadores antigos desmontados com segurança proporcionam uma vivência tátil inesquecível aos alunos.'
        },
        'EF03CO01': {
            'objetivos': [
                'Associar os valores lógicos "Verdadeiro" e "Falso" a proposições sobre situações do cotidiano escolar.',
                'Utilizar operadores de negação ("NÃO", "é falso que") para inverter o valor lógico de uma sentença.',
                'Resolver enigmas e problemas de lógica dedutiva em duplas ou pequenos grupos.',
                'Compreender como condições lógicas estruturam regras em jogos e decisões em programas computacionais.'
            ],
            'comentarios': 'Esta habilidade formaliza o raciocínio lógico proposicional no 3º ano. O professor pode criar cartas de afirmações (ex: "Todos os triângulos têm 4 lados - [Falso]") e jogos de perguntas com respostas booleanas. O domínio do valor de verdade e da negação lógica é essencial para a escrita de condições IF/ELSE em programação.'
        },
        'EF03CO03': {
            'objetivos': [
                'Aplicar a técnica de Decomposição para dividir problemas complexos em subproblemas menores e mais simples.',
                'Resolver cada etapa individualmente e recombinar as soluções parciais para alcançar a resposta global.',
                'Planejar projetos escolares em etapas cronológicas e temáticas bem definidas.',
                'Reconhecer que problemas aparentemente difíceis tornam-se acessíveis quando estruturados em partes menores.'
            ],
            'comentarios': 'A habilidade EF03CO03 consolida o pilar da Decomposição. O docente pode apresentar um grande desafio (ex: organizar uma feira cultural na escola) e orientar a turma a decompor em subprojetos: convites, decoração, apresentações, culinária. Essa competência transfere-se diretamente para a arquitetura de software e funções modulares.'
        },
        'EF04CO04': {
            'objetivos': [
                'Compreender que para guardar, manipular e transmitir dados digitais, é necessário codificá-los em formatos que a máquina compreenda.',
                'Diferenciar dados analógicos (sinais contínuos) de dados digitalizados (valores discretos).',
                'Explorar como computadores transformam toques, cliques e teclas em sequências de sinais elétricos digitais.',
                'Reconhecer a importância da padronização de formatos digitais para compartilhamento de arquivos.'
            ],
            'comentarios': 'A habilidade EF04CO04 aborda a natureza da digitalização. Em atividades desplugadas com lanternas (ligada=1 / desligada=0) ou cartões bicolores, os estudantes compreendem que toda a riqueza do mundo multimídia digital é construída sobre a base de sinais binários codificados com precisão.'
        },
        'EF04CO05': {
            'objetivos': [
                'Representar números na base binária utilizando cartões de potências de 2 (1, 2, 4, 8, 16) em atividades desplugadas.',
                'Compreender a codificação de caracteres alfanuméricos através da tabela ASCII e do padrão Unicode.',
                'Investigar a representação de imagens digitais por matrizes de pixels com atributos de cor RGB (Red, Green, Blue).',
                'Decodificar e desenhar imagens baseadas em matrizes de coordenadas e códigos de cores em papel quadriculado.'
            ],
            'comentarios': 'Uma das habilidades mais ricas do Mundo Digital (EF04CO05). As Diretrizes Curriculares recomendam atividades práticas de "Pintura por Números Binários" e desafios de mensagens criptografadas em ASCII. O aluno percebe concretamente como uma foto digital no celular é composta por milhões de pequenos pontos coloridos (pixels) representados por números.'
        },
        'EF05CO01': {
            'objetivos': [
                'Criar e simular algoritmos com estruturas de repetição aninhadas (laços dentro de laços) e múltiplas variáveis.',
                'Modelar procedimentos complexos como varreduras em matrizes ou criação de padrões geométricos fractais.',
                'Utilizar linguagens de programação em blocos (como Scratch ou MakeCode) para programar animações e jogos interativos.',
                'Depurar sistematicamente códigos identificando divergências entre o comportamento esperado e o obtido.'
            ],
            'comentarios': 'No 5º ano, a habilidade EF05CO01 consolida o domínio de laços aninhados (ex: para cada linha, repita para cada coluna). No Scratch, isso permite criar grids de jogos (como campo minado ou xadrez) e desenhos geométricos sofisticados com a ferramenta Caneta, integrando Geometria e Lógica Computacional.'
        },

        # Ensino Fundamental Anos Finais (6º ao 9º Ano)
        'EF06CO01': {
            'objetivos': [
                'Classificar dados agrupando-os em coleções lógicas e associando cada coleção ao seu tipo de dados apropriado.',
                'Distinguir tipos primitivos de dados: Números Inteiros (int), Números Reais/Decimais (float), Textos/Cadeias de Caracteres (string) e Valores Lógicos (boolean).',
                'Organizar conjuntos de dados escolares em listas estruturadas e tabelas de atributos nomeados.',
                'Compreender a importância da tipagem de dados para evitar erros de processamento e cálculo em programas.'
            ],
            'comentarios': 'A habilidade EF06CO01 marca a transição para o estudo formal de estruturas e tipos de dados no 6º ano. O docente deve demonstrar como um programa reage de forma diferente ao somar dois números inteiros (5 + 5 = 10) versus concatenar duas strings ("5" + "5" = "55"). Essa compreensão é indispensável para a manipulação correta de variáveis em linguagens de programação.'
        },
        'EF07CO01': {
            'objetivos': [
                'Desenvolver algoritmos que utilizem estruturas de repetição condicionais com testes no início e no fim (laços enquanto / repita-até).',
                'Modelar soluções para problemas com iterações indefinidas que dependem de eventos do usuário ou sensores.',
                'Utilizar operadores lógicos combinados (E, OU, NÃO) na formulação de expressões de controle complexas.',
                'Otimizar a lógica de programação para garantir a finalização do programa evitando laços infinitos indesejados.'
            ],
            'comentarios': 'Em EF07CO01, os estudantes aprofundam o controle de fluxo computacional com laços condicionais indefinidos (WHILE / DO-WHILE). Sugere-se o desenvolvimento de jogos no Scratch onde o laço de jogo permanece ativo "ENQUANTO vida > 0", estimulando a reflexão sobre condições de parada e eficiência de código.'
        },
        'EF08CO01': {
            'objetivos': [
                'Estruturar e manipular coleções de dados utilizando Listas, Vetores (Arrays unidimensionais) e Matrizes bidimensionais.',
                'Implementar algoritmos clássicos de busca (busca linear e busca binária) em conjuntos de dados ordenados.',
                'Compreender o conceito de indexação de elementos a partir de posições numéricas.',
                'Aplicar estruturas de listas para gerenciar inventários, placares e bancos de perguntas em projetos interativos.'
            ],
            'comentarios': 'A habilidade EF08CO01 trabalha com estruturas de dados lineares e indexadas. O professor pode propor dinâmicas desplugadas com caixas numeradas para demonstrar a diferença de eficiência entre buscar um item elemento por elemento (busca sequencial) versus dividir o conjunto ao meio repetidamente (busca binária).'
        },
        'EF09CO01': {
            'objetivos': [
                'Projetar, programar e documentar um sistema computacional completo ou jogo digital com múltiplos componentes integrados.',
                'Aplicar modularização através da criação de funções e procedimentos reutilizáveis com passagem de parâmetros.',
                'Gerenciar versões e colaborar em equipe utilizando práticas inspiradas em metodologias ágeis (Scrum/Kanban).',
                'Apresentar o produto desenvolvido em uma feira de tecnologia escolar, justificando as escolhas arquiteturais.'
            ],
            'comentarios': 'Como ápice do Ensino Fundamental Anos Finais, a habilidade EF09CO01 desafia os estudantes a realizarem projetos autorais integrados de ponta a ponta. A mediação pedagógica envolve o ciclo de engenharia de software: levantamento de requisitos, prototipagem, escrita e modularização de código, testes de usabilidade e defesa do projeto perante a turma.'
        },

        # Ensino Médio
        'EM13CO01': {
            'objetivos': [
                'Modelar e implementar soluções computacionais em linguagens de programação textuais (como Python ou JavaScript).',
                'Utilizar estruturas de dados avançadas (dicionários, grafos simples e árvores) para solucionar desafios do mundo real.',
                'Analisar a complexidade temporal e espacial básica de algoritmos na resolução de problemas científicos e sociais.',
                'Integrar APIs e bibliotecas externas no desenvolvimento de aplicações interdisciplinares.'
            ],
            'comentarios': 'A habilidade EM13CO01 consolida o trânsito da programação em blocos para linguagens textuais de alto nível no Ensino Médio. Recomenda-se o uso de Python para análise de dados científicos, simulações de física e biologia ou automação de tarefas cotidianas, desenvolvendo a fluência técnica e o raciocínio abstrato avançado.'
        },
        'EM13CO05': {
            'objetivos': [
                'Investigar os fundamentos da Inteligência Artificial, Aprendizado de Máquina (Machine Learning) e redes neurais.',
                'Analisar como dados massivos (Big Data) e algoritmos de recomendação moldam o comportamento e a opinião pública.',
                'Discutir criticamente os impactos éticos, a privacidade de dados (LGPD), vieses algorítmicos e o futuro do trabalho.',
                'Desenvolver projetos que apliquem modelos de visão computacional ou processamento de linguagem natural com responsabilidade social.'
            ],
            'comentarios': 'A habilidade EM13CO05 posiciona o jovem do Ensino Médio como pensador crítico e agente transformador da sociedade digital. O trabalho deve mesclar experimentação prática (treinamento de modelos simples no Teachable Machine ou Google Colab) com debates aprofundados sobre ética na IA, transparência algorítmica e soberania tecnológica nacional.'
        }
    }

    # Se a habilidade possui entrada específica no mapa de especialistas, usamos com prioridade máxima
    if codigo in EXPERT_MAP:
        return {
            'objetivos_aprendizagem': '\n'.join(['• ' + o for o in EXPERT_MAP[codigo]['objetivos']]),
            'comentarios': EXPERT_MAP[codigo]['comentarios']
        }

    # Para os demais códigos, geramos uma formulação 100% sob medida a partir da gramática profunda e conteúdo
    doc_fonte = 'Diretrizes Curriculares do Ensino de Computação no Rio Grande do Norte (SEEC/RN)' if is_rn else 'Complemento da BNCC Computação (Resolução CNE/CP nº 1/2022)'

    # Extrair ação principal
    action_verb = hab.split()[0] if hab else 'Desenvolver'

    # Montar objetivos articulados com os verbos de Bloom
    obj1 = f'{action_verb.capitalize()} a competência de {hab[len(action_verb):].strip().rstrip(".")}.'
    obj2 = f'Mobilizar conceitos estruturantes de {eixo.lower()} aplicando-os na resolução de situações-problema em {ano if ano else etapa}.'
    obj3 = 'Trabalhar de forma colaborativa na testagem de hipóteses, depuração de soluções e comunicação de resultados.'
    obj4 = f'Relacionar os conhecimentos trabalhados com as práticas sociodigitais e diretrizes curriculares do {doc_fonte}.'

    objetivos_list = [obj1, obj2, obj3, obj4]

    comentarios_text = (
        f'A habilidade {codigo} ({eixo} - {ano if ano else etapa}) tem como foco pedagógico central {hab.lower().rstrip(".")}. '
        f'O trabalho didático deve ser estruturado a partir de metodologias ativas que combinem momentos de experimentação investigativa '
        f'com a sistematização formal dos conceitos computacionais. '
        f'Recomenda-se articular estratégias desplugadas e plugadas conforme o nível de maturidade da turma, incentivando o protagonismo, '
        f'a criatividade e o raciocínio lógico-crítico em conformidade com as orientações pedagógicas oficiais do {doc_fonte}.'
    )

    return {
        'objetivos_aprendizagem': '\n'.join(['• ' + o for o in objetivos_list]),
        'comentarios': comentarios_text
    }

def _preserved(s):
    """B1: não destruir conteúdo complementar existente."""
    mf = s.get('conteudo_complementar') or {}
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
                    s['conteudo_complementar'] = get_expert_pedagogical_profile(s)
                    enriched_count += 1
        elif isinstance(data, dict) and 'habilidades' in data:
            for s in data['habilidades']:
                if _preserved(s):
                    preserved_count += 1
                    continue
                s['conteudo_complementar'] = get_expert_pedagogical_profile(s)
                enriched_count += 1

        with open(fpath, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

        print(f"Sucesso absoluto: {enriched_count} enriquecidas, {preserved_count} preservadas em {fpath}")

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
