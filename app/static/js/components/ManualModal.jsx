// ============================================================
// MANUAL DE UTILIZAÇÃO + BOTÃO "i" (pedido de Danilo, 2027-01-02)
// Botão "i" no canto superior direito (desktop e celular, antes
// do Modo Claro/Escuro, que continua por último) abre modal
// profissional com manual passo a passo, fiel ao sistema real.
// Seções navegáveis (índice no desktop, chips no celular) e
// busca que filtra as seções. Foco preso e retorno de foco vêm
// do ModalBase. IIFE: sem vazamento de globais.
// ============================================================
(function () {
  const SECOES = [
    {
      id: 'comece-aqui',
      titulo: '1. Comece aqui: sua conta',
      resumo: 'A DocenteIA funciona com conta própria de professor. Não há acesso de visitante nem login com Google.',
      passos: [
        'Toque em “Entrar” e escolha criar conta.',
        'Informe seu nome, seu e-mail institucional @educar.rn.gov.br e crie uma senha.',
        'Digite o código de 6 dígitos enviado para o seu e-mail para confirmar a conta.',
        'Entre com e-mail e senha. Se esquecer a senha, use “Esqueci minha senha” e siga o código de recuperação enviado ao e-mail.',
        'Confira o indicador “Salvo na sua conta” na barra lateral: ele mostra se seus planos estão sincronizados.',
      ],
      nota: 'Use sempre o mesmo e-mail institucional: é ele que identifica seus planos, turmas e compartilhamentos.',
    },
    {
      id: 'explorador',
      titulo: '2. Explorador Curricular: encontrar habilidades',
      resumo: 'É a tela inicial. Nela você pesquisa o catálogo completo: BNCC, BNCC Computação, Diretrizes do RN e a Matriz EDM do MEC.',
      passos: [
        'Digite na busca um tema (ex.: “sustentabilidade”), uma palavra-chave ou o código da habilidade (ex.: EF05CO08).',
        'Use os chips do topo para filtrar a origem: BNCC, Computação, Diretrizes RN ou Matriz EDM (MEC).',
        'Refine pelos filtros de etapa, ano, componente e eixo, conforme a sua turma.',
        'Toque numa habilidade para abrir a ficha: texto oficial, origem, eixo e, nas 109 habilidades da matriz, a seção “Na Matriz de Competências Digitais e Midiáticas”, com objeto de aprendizagem e descritores.',
        'No filtro Matriz EDM, escolha Etapa → Objeto → Eixo cognitivo. Célula vazia significa apenas que a matriz não traz habilidade naquele cruzamento — não quer dizer que o conteúdo não se ensina.',
      ],
      nota: 'A Matriz EDM é um recorte avaliativo do MEC/SEB (dez/2026) sobre 109 das 141 habilidades de Computação — não é um currículo novo, e o eixo cognitivo é a operação predominante, não um nível do aluno.',
    },
    {
      id: 'cesta',
      titulo: '3. Cesta de habilidades',
      resumo: 'A cesta reúne as habilidades que vão entrar no plano de aula.',
      passos: [
        'No Explorador, toque em adicionar na habilidade desejada: ela entra na cesta.',
        'Repita para montar o conjunto da aula — pode misturar BNCC, Computação e Diretrizes RN.',
        'Confira a cesta antes de gerar: remova o que não for usar tocando no item.',
        'Com a cesta pronta, avance para gerar o plano (seção 5).',
      ],
    },
    {
      id: 'conector',
      titulo: '4. Conector Transversal da Computação',
      resumo: 'Sugere habilidades de Computação conectadas ao que já está na sua cesta, para integrar tecnologia à aula de qualquer disciplina.',
      passos: [
        'Com pelo menos uma habilidade na cesta, toque em “Conector Transversal da Computação”.',
        'Veja as sugestões: as que estão na Matriz EDM trazem o selo “Matriz EDM (MEC)” e o objeto de aprendizagem.',
        'Leia o “conecta porque”: ele mostra a relação oficial com a sua cesta (mesmo objeto, mesmo eixo) e a fonte. Quando não há relação oficial, nenhum texto é inventado.',
        'Toque em adicionar nas sugestões que fizerem sentido para a sua aula.',
      ],
    },
    {
      id: 'gerar-plano',
      titulo: '5. Gerar o plano de aula',
      resumo: 'Com a cesta pronta, a DocenteIA monta o plano a partir das habilidades escolhidas.',
      passos: [
        'Selecione a turma cadastrada (ou informe disciplina e ano): série, disciplina e perfil da turma são preenchidos automaticamente.',
        'Confira título, duração e abordagem do plano.',
        'Se quiser, ligue o DUA (Desenho Universal para a Aprendizagem): ele vem desligado e vale plano a plano; ligado, o plano traz os três princípios do DUA aplicados.',
        'Toque em gerar e aguarde. Depois revise o texto: o plano é um ponto de partida, ajuste ao seu contexto.',
        'Salve: o plano fica em “Meus Planos”, na sua conta.',
      ],
      nota: 'A geração usa inteligência artificial e pode cometer erros: confira códigos, conteúdos e adequação à turma antes de usar em sala.',
    },
    {
      id: 'temas-atualidades',
      titulo: '6. Temas de atualidades',
      resumo: 'Temas recentes de fontes oficiais (ONU News, IBGE, MEC e outras agências), cada um ligado a uma habilidade do catálogo. Só temas de boletim aprovado aparecem aqui.',
      passos: [
        'Abra “Temas de atualidades” no menu (no celular, “Atualidades” na barra inferior).',
        'Busque por palavra ou filtre por componente, ano e boletim.',
        'Leia o card: título, resumo, fonte com link e data, habilidade ligada e validade do tema.',
        'Tema com selo “Tema sensível — revisão obrigatória antes de usar em sala” pede cuidado redobrado com a faixa etária.',
        'Toque em “Usar no plano de aula”: a habilidade entra na cesta e a disciplina e a turma do card já vêm selecionadas no gerador, com o tema como contexto e a fonte citada.',
      ],
      nota: 'Tema expirado não pode ser usado: o botão fica desabilitado até um boletim novo ser aprovado.',
    },
    {
      id: 'meus-planos',
      titulo: '7. Meus Planos',
      resumo: 'Todos os planos salvos na sua conta, com busca e filtros.',
      passos: [
        'Abra “Meus Planos” no menu.',
        'Alterne entre Lista e Cards: o sistema lembra a sua escolha.',
        'Use busca e filtros para encontrar por disciplina, turma ou período.',
        'Toque num plano para abrir, editar, exportar ou compartilhar.',
      ],
    },
    {
      id: 'compartilhar',
      titulo: '8. Compartilhar planos',
      resumo: 'Compartilhe um plano com outro professor pelo e-mail institucional, no estilo de documento compartilhado.',
      passos: [
        'Abra o plano e toque em compartilhar.',
        'Informe o e-mail institucional da pessoa e escolha o nível: pode visualizar, pode comentar ou pode editar.',
        'A pessoa recebe aviso por e-mail (sem o conteúdo do plano) e encontra o plano em “Compartilhados comigo”, mesmo que ainda não tenha conta.',
        'Comentários são do plano inteiro. Só o dono pode excluir o plano e gerenciar quem tem acesso.',
      ],
      nota: 'Não existe link público de compartilhamento: o acesso é sempre nominal, pelo e-mail institucional.',
    },
    {
      id: 'caderno',
      titulo: '9. Caderno Pedagógico: cobertura e grafo',
      resumo: 'Mostra o quanto cada turma já registrou de BNCC, Computação, Diretrizes RN e Matriz EDM.',
      passos: [
        'Abra “Caderno Pedagógico” no menu e escolha a turma.',
        'Veja os medidores de cobertura por origem e o bloco da Matriz EDM: cada quadradinho é uma habilidade da matriz — registrou, acendeu.',
        'Use as frações (ex.: 3/42) para enxergar onde estão as lacunas da turma.',
        'Explore o grafo de habilidades (2D ou 3D) para ver conexões; a lista do grafo ajuda a navegar no celular.',
      ],
    },
    {
      id: 'central',
      titulo: '10. Central de Notificações',
      resumo: 'O sino no topo traz insights sobre suas turmas: cobertura, lacunas entre BNCC, Computação e RN, Matriz EDM por objeto e sugestões pedagógicas.',
      passos: [
        'Toque no sino no canto superior direito; o número indica notificações novas.',
        'Leia o insight e use as ações: ver lacunas, planejar a habilidade sugerida, marcar como lida ou dispensar.',
        'Ajuste as preferências por tipo de insight no próprio painel.',
      ],
      nota: 'As notificações são redigidas pelo Gemini Nano, a IA que roda no próprio aparelho. Se o seu navegador não tiver o Nano, a Central mostra um estado vazio honesto, sem texto substituto — os números e códigos vêm sempre de regras do sistema, nunca inventados pela IA.',
    },
    {
      id: 'exportar',
      titulo: '11. Exportar e imprimir',
      resumo: 'No plano aberto, o botão “Exportar” reúne todas as saídas.',
      passos: [
        '“Imprimir A4”: prévia paginada em folha A4, com cabeçalho institucional e número de página — confira antes de imprimir.',
        '“Baixar PDF”: o mesmo plano em arquivo PDF.',
        '“Baixar DOCX”: arquivo editável para Word e similares.',
        '“Google Docs”: abre um documento em branco e copia o texto formatado — cole no documento (Ctrl+V) para concluir. É um passo manual, declarado no próprio fluxo.',
      ],
    },
    {
      id: 'acessibilidade-aparelho',
      titulo: '12. Acessibilidade, tema e aparelho',
      resumo: 'Recursos para usar a DocenteIA do seu jeito, no computador ou no celular.',
      passos: [
        'Modo Claro/Escuro: alterne no canto superior direito; a escolha fica salva no aparelho.',
        'VLibras: o botão na lateral direita traduz o conteúdo para Libras (serviço oficial do Governo Federal; não substitui intérprete).',
        'Instalar: quando o botão “Instalar” aparecer no topo, toque para instalar a DocenteIA como aplicativo no aparelho.',
        'Offline: o selo Online/Offline no topo mostra a conexão. Sem internet, o catálogo e o que já está no aparelho continuam acessíveis, e a fila de sincronização envia quando a conexão voltar.',
        'Este manual: toque no botão “i” no canto superior direito sempre que precisar rever um passo.',
      ],
    },
    {
      id: 'privacidade',
      titulo: '13. Privacidade e seus dados (LGPD)',
      resumo: 'A DocenteIA está em piloto fechado. O aviso de privacidade completo fica no cadastro, na tela de entrar e no seu perfil.',
      passos: [
        'Toque no seu nome (ou no avatar, no celular) para abrir “Meu perfil”: lá ficam o aviso de privacidade e o botão “Exportar meus dados (JSON)”, com sua conta, planos, turmas, diário, compartilhamentos e comentários.',
        'Seus dados ficam numa planilha privada acessada por script-ponte, com isolamento por professor; a senha é guardada só como código irreversível (hash). Compartilhamento é só com quem você convidar — não existe link público.',
        'Ao gerar com IA na nuvem, saem tema, habilidades e a descrição da turma minimizada (CPF, e-mail e telefone removidos automaticamente), sem a sua senha. O registro de uso guarda só a contagem de gerações do dia, nunca o tema nem o texto. No Gemini Nano, a geração roda no seu aparelho.',
        'Não registre nome, foto, nota, diagnóstico nem qualquer dado que identifique um aluno em turma, diário, plano ou anexo: descreva a turma de forma geral.',
        'Para sair de vez: no perfil, “Excluir minha conta” apaga planos, turmas e diário da base (inclusive compartilhados por você), com confirmação por senha. Exporte antes o que quiser guardar; cópias de segurança seguem prazo formal ainda a definir pela instituição.',
      ],
      nota: 'Controlador, encarregado, base legal, canal oficial de direitos e prazos formais de retenção estão em definição institucional e serão comunicados no aviso de privacidade. Dúvidas do piloto: canal informado no convite e equipe do NATE.',
    },
  ];

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  // Botão "i" da barra superior (desktop e celular).
  window.ManualBotao = function ManualBotao({ onClick }) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="topbar-manual"
        aria-label="Abrir manual de utilização"
        aria-haspopup="dialog"
        title="Manual de utilização"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="11" x2="12" y2="16" />
          <circle cx="12" cy="8" r="0.5" fill="currentColor" />
        </svg>
      </button>
    );
  };

  window.ManualModal = function ManualModal({ isOpen, onClose }) {
    const [busca, setBusca] = React.useState('');
    const [secaoAtiva, setSecaoAtiva] = React.useState(SECOES[0].id);
    const conteudoRef = React.useRef(null);

    React.useEffect(() => {
      if (isOpen) { setBusca(''); setSecaoAtiva(SECOES[0].id); }
    }, [isOpen]);

    if (!isOpen) return null;

    const termo = normalizar(busca.trim());
    const visiveis = termo
      ? SECOES.filter((s) => normalizar(
          s.titulo + ' ' + s.resumo + ' ' + s.passos.join(' ') + ' ' + (s.nota || '')
        ).includes(termo))
      : SECOES;

    const irPara = (id) => {
      setSecaoAtiva(id);
      const alvo = conteudoRef.current
        ? conteudoRef.current.querySelector('[data-manual-secao="' + id + '"]')
        : null;
      if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const indice = (
      <nav className="manual-indice" aria-label="Índice do manual">
        {visiveis.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => irPara(s.id)}
            aria-current={secaoAtiva === s.id ? 'true' : undefined}
            className={'manual-indice-item' + (secaoAtiva === s.id ? ' is-ativa' : '')}
          >
            {s.titulo}
          </button>
        ))}
        {visiveis.length === 0 && (
          <p className="manual-vazio">Nenhuma seção encontrada para “{busca}”.</p>
        )}
      </nav>
    );

    return (
      <window.ModalBase
        onClose={onClose}
        labelledBy="manual-titulo"
        describedBy="manual-descricao"
        size="3xl"
        panelClassName="manual-painel"
      >
        <div className="manual">
          <div className="manual-cabecalho">
            <div className="manual-cabecalho-texto">
              <h2 id="manual-titulo">Manual de utilização</h2>
              <p id="manual-descricao">
                Passo a passo da DocenteIA, do primeiro acesso à exportação do plano.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="manual-fechar"
              aria-label="Fechar manual"
              title="Fechar"
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>

          <div className="manual-busca">
            <label htmlFor="manual-busca-input">Buscar no manual</label>
            <input
              id="manual-busca-input"
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Ex.: compartilhar, DUA, imprimir, cesta…"
            />
          </div>

          <div className="manual-corpo">
            {indice}
            <div className="manual-conteudo" ref={conteudoRef} tabIndex={0} aria-label="Conteúdo do manual">
              {visiveis.map((s) => (
                <section key={s.id} data-manual-secao={s.id} className="manual-secao" aria-label={s.titulo}>
                  <h3>{s.titulo}</h3>
                  <p className="manual-resumo">{s.resumo}</p>
                  <ol className="manual-passos">
                    {s.passos.map((passo, i) => (
                      <li key={i}>{passo}</li>
                    ))}
                  </ol>
                  {s.nota && <p className="manual-nota">{s.nota}</p>}
                </section>
              ))}
              {visiveis.length === 0 && (
                <p className="manual-vazio">
                  Nada encontrado para “{busca}”. Tente outra palavra ou limpe a busca para ver o manual inteiro.
                </p>
              )}
              <footer className="manual-rodape">
                DocenteIA — produzido pelo NATE da 2ª DIREC. Em caso de dúvida, fale com a equipe do NATE.
              </footer>
            </div>
          </div>
        </div>
      </window.ModalBase>
    );
  };

  // Exposto para testes (estrutura do manual sem montar a tela).
  window.MANUAL_SECOES = SECOES;
})();
