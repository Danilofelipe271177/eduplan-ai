// ═══════════════════════════════════════════════════════════════════════════
// MATERIAIS DE APOIO AO PROFESSOR — catálogo visual das 5 categorias.
//
// As categorias (rótulo, ícone, paleta semântica accent/soft/line, descrição
// e filtros da biblioteca) e os helpers do material salvo moram em
// `js/constants/support-categories.js` (script clássico: window.SUPPORT_*),
// porque o modal do material (SupportMaterialModal.jsx) precisa da MESMA
// paleta — o material carrega a cor da categoria nos dois lugares.
//
// Os ids NÃO mudam: são os mesmos de SUPPORT_PRESETS (app.jsx) — o material
// gerado é salvo no plano por `tipo`, então o badge da biblioteca e o botão
// "Gerar com IA" precisam falar a mesma língua do preset.
// ═══════════════════════════════════════════════════════════════════════════
const SUP_CATEGORIAS = window.SUPPORT_CATEGORIAS || [];

// Resumo curto do material salvo — usado no card da biblioteca.
const supResumoMaterial = (material) => (
  (window.suporteResumoMaterial && window.suporteResumoMaterial(material)) || ''
);

// Descrição curta do material salvo (visão geral/objetivo/instruções).
const supDescricaoMaterial = (material) => (
  (window.suporteDescricaoMaterial && window.suporteDescricaoMaterial(material)) || ''
);

// Menu "Exportar" do cabeçalho do plano (prévia aprovada por Danilo em
// 2026-12-24): agrupa Imprimir A4, PDF, DOCX e Google Docs num botão
// azul primário, chamando exatamente as mesmas funções de antes.
// Acessível: clique fora e Esc fecham, setas/Home/End navegam e o
// foco volta ao botão ao fechar pelo teclado ou ao escolher um item.
window.MenuExportarPlano = function MenuExportarPlano({
  onImprimir, onBaixarPdf, onBaixarDocx, onGoogleDocs,
}) {
  const [aberto, setAberto] = React.useState(false);
  const raizRef = React.useRef(null);
  const botaoRef = React.useRef(null);
  const itensRef = React.useRef([]);
  const itens = [
    {
      id: 'imprimir', rotulo: 'Imprimir A4',
      descricao: 'Prévia paginada, pronta para a impressora',
      icone: 'printer', tom: 'azul', acao: onImprimir,
      dataAction: 'imprimir-paginado',
    },
    {
      id: 'pdf', rotulo: 'Baixar PDF',
      descricao: 'Arquivo pronto para enviar no WhatsApp ou e-mail',
      icone: 'file-text', tom: 'vermelho', acao: onBaixarPdf,
    },
    {
      id: 'docx', rotulo: 'Baixar DOCX',
      descricao: 'Editável no Word ou LibreOffice da escola',
      icone: 'download', tom: 'documento', acao: onBaixarDocx,
      dataAction: 'download-docx',
    },
    {
      id: 'google-docs', rotulo: 'Google Docs',
      descricao: 'Copia o plano para colar num documento em branco',
      icone: 'google-logo', tom: 'verde', acao: onGoogleDocs,
      dataAction: 'google-docs',
    },
  ];

  const fechar = (devolverFoco) => {
    setAberto(false);
    if (devolverFoco && botaoRef.current) botaoRef.current.focus();
  };
  const abrir = (focoIndice) => {
    setAberto(true);
    if (typeof focoIndice === 'number') {
      // Espera o menu montar para focar o item pedido.
      setTimeout(() => {
        const item = itensRef.current[focoIndice];
        if (item) item.focus();
      }, 0);
    }
  };

  React.useEffect(() => {
    if (!aberto) return undefined;
    const aoClicarFora = (evento) => {
      if (raizRef.current && !raizRef.current.contains(evento.target)) {
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', aoClicarFora);
    document.addEventListener('touchstart', aoClicarFora);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('touchstart', aoClicarFora);
    };
  }, [aberto]);

  const aoTeclarBotao = (evento) => {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      abrir(0);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      abrir(itens.length - 1);
    } else if (evento.key === 'Escape' && aberto) {
      evento.preventDefault();
      fechar(true);
    }
  };

  const aoTeclarMenu = (evento) => {
    const atual = itensRef.current.indexOf(document.activeElement);
    if (evento.key === 'Escape') {
      evento.preventDefault();
      fechar(true);
    } else if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      const proximo = itensRef.current[(atual + 1) % itens.length];
      if (proximo) proximo.focus();
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      const anterior = itensRef.current[(atual - 1 + itens.length) % itens.length];
      if (anterior) anterior.focus();
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      if (itensRef.current[0]) itensRef.current[0].focus();
    } else if (evento.key === 'End') {
      evento.preventDefault();
      const ultimo = itensRef.current[itens.length - 1];
      if (ultimo) ultimo.focus();
    } else if (evento.key === 'Tab') {
      fechar(false);
    }
  };

  const escolher = (item) => {
    fechar(true);
    if (typeof item.acao === 'function') item.acao();
  };

  return (
    <div className="plan-exportar" ref={raizRef}>
      <button
        type="button"
        ref={botaoRef}
        onClick={() => (aberto ? fechar(false) : abrir())}
        onKeyDown={aoTeclarBotao}
        className="plan-btn plan-btn--primary plan-exportar__botao"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls="menu-exportar-plano"
        aria-label="Exportar"
        title="Exportar plano"
      >
        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="download" />
        <span>Exportar</span>
        <span
          aria-hidden="true"
          className={`app-icon plan-exportar__seta${aberto ? ' plan-exportar__seta--aberta' : ''}`}
          data-icon="caret-down"
        />
      </button>
      {aberto && (
        <div
          className="plan-exportar__menu"
          id="menu-exportar-plano"
          role="menu"
          aria-label="Exportar plano"
          onKeyDown={aoTeclarMenu}
        >
          {itens.map((item, indice) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              ref={(elemento) => { itensRef.current[indice] = elemento; }}
              className="plan-exportar__item"
              data-plan-action={item.dataAction}
              aria-label={item.rotulo}
              onClick={() => escolher(item)}
            >
              <span
                aria-hidden="true"
                className={`plan-exportar__icone plan-exportar__icone--${item.tom}`}
              >
                <span aria-hidden="true" className="app-icon" data-icon={item.icone} />
              </span>
              <span className="plan-exportar__texto">
                <strong>{item.rotulo}</strong>
                <span>{item.descricao}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

window.LessonPlan = function LessonPlan({
  setCurrentView, activePlanView, normalizePlanData, allLocalSkills,
  exportStudentWorksheetDocx, exportTeacherGuideDocx, exportPlanToA4PDF,
  exportPlanToDocx, handleOpenEditPlan,
  onGenerateSupportMaterial, onOpenOrGenerateSupport,
  onCopySupportMaterial, onDownloadSupportDocx, onOpenSupportDocs,
  supportLoadingId, supportAiReady, supportAiMessage,
  onCompartilharProfessores, authUsuario
}) {
  // Filtro da biblioteca de materiais (antes do early return: hooks sempre).
  const [filtroSuporte, setFiltroSuporte] = React.useState('todos');
  if (!activePlanView) return null;
  // Compartilhamento: nível de acesso neste plano (sem metadado = dono).
  const nivelAcesso = (activePlanView._compartilhamento && activePlanView._compartilhamento.nivel) || 'dono';
  const ehDonoPlano = nivelAcesso === 'dono';
  const podeEditarPlano = ehDonoPlano || nivelAcesso === 'editar';
  const podeComentarPlano = podeEditarPlano || nivelAcesso === 'comentar';
  const rotuloNivelAcesso = { visualizar: 'Pode visualizar', comentar: 'Pode comentar', editar: 'Pode editar' }[nivelAcesso] || '';
  // Materiais de apoio já gerados e salvos neste plano (por tipo).
  const materiais = Array.isArray(activePlanView.materiais_de_apoio_professor) ? activePlanView.materiais_de_apoio_professor : [];
  // Derivados da nova "Copiloto IA": categoria de cada material, contagem do
  // kit e a lista já filtrada (Todos / Impressão / Avaliações).
  const supCategoriaDe = (tipo) => (
    (window.suporteCategoriaDe && window.suporteCategoriaDe(tipo))
    || (window.SUPPORT_CATEGORIA_PADRAO || { id: '', rotulo: 'Material de apoio', icone: 'auto_awesome', accent: '#0866ff', soft: '#e7f0ff', line: '#bcd6ff', descricao: '', rodape: '', prompt: '', filtros: [] })
  );
  const supGerados = materiais.length;
  const supVisiveis = materiais.filter(m => {
    if (filtroSuporte === 'todos') return true;
    return supCategoriaDe(m.tipo).filtros.indexOf(filtroSuporte) !== -1;
  });
  const supNanoBaixando = /baixando|download/i.test(supportAiMessage || '');
  const poolSkills = (Array.isArray(allLocalSkills) && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
  // Eixo visual (Task 6): planos salvos guardam so {codigo, descricao}, entao o slug
  // do eixo e resolvido por codigo no pool. Pool vazio (primeiro paint/offline) ou
  // codigo fora do pool deixa a habilidade sem cor — nunca lanca. O guard mantem a
  // view de pé se eixo-theme.js nao carregou (ex.: suite Jest que renderiza sem ele).
  const mapaEixo = (window.EixoTheme && typeof window.EixoTheme.mapa === 'function')
    ? window.EixoTheme.mapa(poolSkills)
    : new Map();
  const componentePlano = (typeof window.resolveComponenteDoPlano === 'function')
    ? window.resolveComponenteDoPlano(activePlanView, poolSkills)
    : (activePlanView.disciplina || 'Componente Curricular');
  // Exibição de data (Agente Exibição): window.formatPlanDate com typeof
  // check + fallback local mínimo dd/mm/aaaa. Só exibição, sem mudar dados.
  const _formatPlanDate = (typeof window !== 'undefined' && typeof window.formatPlanDate === 'function')
    ? window.formatPlanDate
    : function (plan) {
        try {
          var input = plan;
          if (typeof input === 'string' || typeof input === 'number' || input instanceof Date) input = { data: input };
          var parseFn = (typeof window !== 'undefined' && typeof window.parsePlanDate === 'function')
            ? window.parsePlanDate
            : function (p) {
                try {
                  if (!p || typeof p !== 'object') return null;
                  var raw = (p.data !== undefined && p.data !== null && p.data !== '') ? p.data : p.created_at;
                  if (raw === undefined || raw === null) return null;
                  if (typeof raw !== 'string') return null;
                  var s = raw.trim();
                  if (!s) return null;
                  if (s.toLowerCase() === 'hoje') return new Date();
                  var br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
                  if (br) return new Date(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
                  var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
                  if (iso) return new Date(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
                  var d = new Date(s);
                  return isNaN(d.getTime()) ? null : d;
                } catch (e) { return null; }
              };
          var dt = parseFn(input);
          if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return 'Hoje';
          var dd = String(dt.getDate()).padStart(2, '0');
          var mm = String(dt.getMonth() + 1).padStart(2, '0');
          return dd + '/' + mm + '/' + dt.getFullYear();
        } catch (e) { return 'Hoje'; }
      };
  return (
    <div key="lesson-plan-view" className="w-full min-w-0 max-w-full overflow-x-hidden flex flex-col min-h-screen bg-background pb-40 md:pb-12">
      {/* Sticky Header — PlanPageHeader do kit de planejamento (Onda C, TELAS/T3) */}
      <window.PlanPageHeader
        title={activePlanView.tema || 'Plano de Aula'}
        subtitle={`${componentePlano} • ${activePlanView.serie || 'Série'} • ${activePlanView.duracao || '100 min'}`}
        badge="BNCC"
        badgeSealIcon="verified"
        badgeClassName="plan-pill--bncc"
        onBack={() => setCurrentView('saved_plans')}
        actions={
          <window.PlanActions className="plan-actions--plano">
            {/* Botão Ficha do Aluno */}
            <button
              type="button"
              onClick={() => exportStudentWorksheetDocx(activePlanView)}
              className="plan-btn plan-btn--primary"
              aria-label="Ficha Aluno"
              title="Baixar Caderno de Atividades para os Estudantes (.docx)"
            >
              <span aria-hidden="true" className="app-icon text-[16px]" data-icon="clipboard-text" />
              <span>Ficha Aluno</span>
            </button>

            {/* Botão Roteiro do Professor — TONAL (spec Stitch MCP): ação
                principal, porém subordinada ao CTA teal da Ficha Aluno. */}
            <button
              type="button"
              onClick={() => exportTeacherGuideDocx(activePlanView)}
              className="plan-btn plan-btn--tonal"
              aria-label="Roteiro Prof."
              title="Baixar Roteiro Docente com Cronograma e Gabarito (.docx)"
            >
              <span aria-hidden="true" className="app-icon text-[16px]" data-icon="book-open" />
              <span>Roteiro Prof.</span>
            </button>

            {/* Divisor de hairline: separa "materiais de apoio" de "exportar"
                (spec Stitch MCP). Estrutural — aria-hidden. */}
            <span className="plan-actions__divider" aria-hidden="true" />

            {/* Menu Exportar (prévia aprovada em 2026-12-24): Imprimir
                A4, PDF, DOCX e Google Docs agrupados, chamando as
                mesmas funções de antes. Ficha Aluno e Roteiro Prof.
                seguem visíveis — são materiais de aula. */}
            <window.MenuExportarPlano
              onImprimir={() => window.DocenteImpressao && window.DocenteImpressao.abrirPrevia(activePlanView, { professor: authUsuario && authUsuario.nome, pool: allLocalSkills })}
              onBaixarPdf={exportPlanToA4PDF}
              onBaixarDocx={() => exportPlanToDocx(activePlanView, allLocalSkills)}
              onGoogleDocs={() => window.openPlanInGoogleDocs(activePlanView, allLocalSkills)}
            />
            {ehDonoPlano && authUsuario && onCompartilharProfessores && (
              <button
                type="button"
                onClick={() => onCompartilharProfessores(activePlanView)}
                className="plan-btn plan-btn--ghost plan-btn--apos-exportar"
                aria-label="Compartilhar com professores"
                title="Compartilhar com professores (visualizar, comentar ou editar)"
              >
                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="users" />
                <span>Compartilhar</span>
              </button>
            )}
            {podeEditarPlano && (
              <button
                type="button"
                onClick={() => handleOpenEditPlan(activePlanView)}
                className="plan-btn plan-btn--ghost plan-btn--icon plan-btn--apos-exportar"
                aria-label="Editar"
                title="Editar Plano"
              >
                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="pencil" />
              </button>
            )}
          </window.PlanActions>
        }
      />

      {!ehDonoPlano && (
        <div role="status" className="mx-2 sm:mx-6 lg:mx-8 mt-3 rounded-2xl border border-border bg-primary/5 px-4 py-2.5 text-sm text-foreground flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="app-icon text-[18px] text-primary" data-icon="users" />
          <span>
            Plano compartilhado por{' '}
            <strong>{activePlanView._compartilhamento.donoNome || activePlanView._compartilhamento.donoEmail || 'outro professor'}</strong>
            {' • Seu acesso: '}<strong>{rotuloNivelAcesso}</strong>
            {nivelAcesso === 'visualizar' && ' (somente leitura)'}
          </span>
        </div>
      )}

      {/* A4 Document Container */}
      <div className="p-2 sm:p-6 lg:p-8 flex-1 flex justify-center bg-muted w-full min-w-0 max-w-full overflow-x-hidden">
        <div className="max-w-[820px] w-full rounded-xl sm:rounded-2xl overflow-hidden border border-border bg-white min-w-0">
          {(() => {
            const plan = normalizePlanData(activePlanView, allLocalSkills);
            const serieComp = (typeof window.resolveSerieComponente === 'function')
              ? window.resolveSerieComponente(plan, poolSkills)
              : (plan.serie_componente || `${plan.serie}: ${plan.disciplina}`);
            const auditoria = (typeof window.linhaAuditoriaHabilidades === 'function')
              ? window.linhaAuditoriaHabilidades(plan, poolSkills)
              : '';
            // Numeracao dinamica de secoes (mesma logica de google-docs.js:
            // so as secoes efetivamente emitidas recebem numero, sem buracos
            // quando secao intermediaria esta vazia).
            let secoesEmitidas = 0;
            const proximoNumeroSecao = () => {
              secoesEmitidas += 1;
              return secoesEmitidas;
            };
            return (
              <article id="a4-plan-sheet" className="pdf-page" style={{ backgroundColor: '#ffffff', color: '#0f1419', fontFamily: "'Open Sans', sans-serif" }}>
                {/* ── CABEÇALHO INSTITUCIONAL ── */}
                <div className="pdf-header">
                  <div className="pdf-selo" aria-hidden="true">
                    <span className="app-icon" data-icon="seal-check" style={{ color: '#ffffff' }} />
                  </div>
                  <div className="pdf-header-body">
                    <span className="pdf-badge">{serieComp}</span>
                    <h1 className="pdf-text-xl">{plan.tema}</h1>
                    <div className="pdf-meta">
                      <span className="pdf-chip accent">
                        <span aria-hidden="true" className="app-icon" data-icon="timer" style={{ marginRight: 2 }} />
                        {plan.duracao}
                      </span>
                      <span className="pdf-chip accent">
                        <span aria-hidden="true" className="app-icon" data-icon="brain" style={{ marginRight: 2 }} />
                        {plan.metodologia}
                      </span>
                      <span className="pdf-chip accent">
                        <span aria-hidden="true" className="app-icon" data-icon="calendar" style={{ marginRight: 2 }} />
                        {_formatPlanDate(plan)}
                      </span>
                      <span className="pdf-chip accent">
                        <span style={{ fontFamily: 'monospace', fontSize: '7.5pt', marginRight: 2 }}>Motor:</span>
                        {plan.ai_engine}
                      </span>
                      {plan.dua_ativo && (
                        <span
                          className="pdf-chip"
                          title="Plano gerado com o DUA (Desenho Universal para a Aprendizagem) ativado"
                          style={{ backgroundColor: '#00b87a', color: '#ffffff', borderColor: '#00b87a', fontWeight: 800, letterSpacing: '0.04em', boxShadow: '0 0 10px rgba(0, 184, 122, 0.45)' }}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="accessibility_new" style={{ marginRight: 2 }} />
                          DUA ATIVO
                        </span>
                      )}
                    </div>
                    {auditoria && (
                      <p className="pdf-text-sm" style={{ color: 'var(--pdf-neutral)', marginTop: '2mm' }}>
                        {auditoria}
                      </p>
                    )}
                  </div>
                </div>

                {/* ── VISÃO GERAL DA AULA ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Visão Geral da Aula
                  </h2>
                  <div className="pdf-card">
                    <p className="pdf-text-base" style={{ textAlign: 'justify', lineHeight: 1.6 }}>
                      {plan.visao_geral}
                    </p>
                  </div>
                </section>

                {/* ── HABILIDADES DA BNCC & RN SELECIONADAS ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Habilidades da BNCC &amp; Diretrizes do RN
                  </h2>
                  <div className="pdf-card">
                    <div className="space-y-2.5">
                      {(plan.habilidades || []).map((hab, i) => {
                        const slug = mapaEixo.get(hab.codigo)
                          || (window.EixoTheme ? window.EixoTheme.doCodigo(hab.codigo, poolSkills) : null);
                        const eixo = slug ? window.EixoTheme.lista().find((e) => e.slug === slug) : null;
                        return (
                          <div key={i} className={'p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5 ' + (slug ? 'eixo-bar eixo--' + slug : '')}>
                            <span className="inline-block bg-foreground text-background font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start">
                              {hab.codigo}
                            </span>
                            {eixo && (
                              <span className={'eixo-chip eixo--' + slug + ' self-start mt-1'} title={'Eixo: ' + eixo.nome}>
                                {eixo.curto}
                              </span>
                            )}
                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1">
                              {hab.descricao}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* ── MATERIAIS NECESSÁRIOS ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Materiais Necessários
                  </h2>
                  <div className="pdf-card">
                    <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                      {(plan.materiais_necessarios || []).map((mat, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-primary font-bold">•</span>
                          <span className="leading-relaxed">{mat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                {/* ── RECURSOS DIGITAIS & SUGESTÕES ── */}
                {(() => {
                  const recursos = Array.isArray(plan.recursos_digitais) ? plan.recursos_digitais : [];
                  if (recursos.length === 0) return null;
                  const icone = { video: 'youtube', app: 'apps', ferramenta: 'build', dica: 'lightbulb' };
                  const rotulos = { video: 'Vídeo', app: 'App', ferramenta: 'Ferramenta', dica: 'Dica' };
                  return (
                    <section className="pdf-section">
                      <h2 className="pdf-section-title">
                        <span className="pdf-numero">{proximoNumeroSecao()}</span>. Recursos Digitais &amp; Sugestões
                      </h2>
                      <div className="pdf-card">
                        <div className="space-y-2.5">
                          {recursos.map((recurso, i) => (
                            <div key={recurso.id || i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
                              <div className="flex items-start gap-2.5">
                                <span aria-hidden="true" className="app-icon text-primary text-[18px] shrink-0 mt-0.5" data-icon={icone[recurso.tipo] || 'link'} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {recurso.url ? (
                                      <a
                                        href={recurso.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-sm font-bold text-slate-900 underline-offset-2 hover:underline hover:text-primary break-words"
                                      >
                                        {recurso.titulo}
                                      </a>
                                    ) : (
                                      <span className="text-sm font-bold text-slate-900 break-words">{recurso.titulo}</span>
                                    )}
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-slate-200 bg-white text-[10px] font-bold uppercase tracking-wide text-slate-600">
                                      {rotulos[recurso.tipo] || recurso.tipo}
                                    </span>
                                  </div>
                                  {recurso.descricao && (
                                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed mt-1">
                                      {recurso.descricao}
                                    </p>
                                  )}
                                  {recurso.dica_professor && (
                                    <p className="text-[11px] text-slate-600 italic mt-1.5">
                                      Dica para o professor: {recurso.dica_professor}
                                    </p>
                                  )}
                                  {recurso.dica_aluno && (
                                    <p className="text-[11px] text-slate-600 italic mt-1">
                                      Dica para o aluno: {recurso.dica_aluno}
                                    </p>
                                  )}
                                  {recurso.fonte && (() => {
                                    const info = window.RecursosSelector && window.RecursosSelector.statusLinkInfo(recurso);
                                    const cor = info && info.tom === 'verde' ? 'text-emerald-700'
                                      : info && info.tom === 'ambar' ? 'text-amber-700' : 'text-slate-500';
                                    return (
                                      <>
                                        <p className="text-[10px] text-slate-500 mt-1.5">
                                          Fonte: {recurso.fonte}
                                          {info && <span className={cor}> · {info.texto}</span>}
                                        </p>
                                        {info && info.substituido && (
                                          <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1">
                                            Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.
                                          </p>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>
                  );
                })()}

                {/* ── PREPARAÇÃO NECESSÁRIA ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Preparação Prévia
                  </h2>
                  <div className="pdf-card">
                    <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                      {(plan.preparacao_necessaria || []).map((prep, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-primary font-bold">•</span>
                          <span className="leading-relaxed">{prep}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>

                {/* ── EQUÍVOCOS COMUNS ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Equívocos Comuns &amp; Estratégias Pedagógicas
                  </h2>
                  <div className="pdf-card">
                    <div className="space-y-2.5">
                      {(plan.equivocos_comuns || []).map((eq, i) => (
                        <div key={i} className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed">
                          <p className="font-semibold text-amber-950 mb-1">
                            • {typeof eq === 'string' ? eq : eq.equivoco}
                            {eq.onde_abordar && (
                              <span className="text-slate-600 font-normal"> Este equívoco deve ser abordado na {eq.onde_abordar}.</span>
                            )}
                          </p>
                          {eq.estrategias && (
                            <p className="text-slate-700">
                              <strong className="text-amber-900">Estratégias:</strong> {eq.estrategias}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* ── ATIVIDADES SEQUENCIAIS DETALHADAS ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Sequência Didática (Atividades)
                  </h2>
                  <div className="pdf-card">
                    <table className="pdf-table">
                      <thead>
                        <tr>
                          <th style={{ width: '26mm' }}>Tempo</th>
                          <th>Atividade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(plan.atividades || []).map((ativ, i) => (
                          <tr key={i} className="pdf-activity-row">
                            <td className="pdf-activity-time">{ativ.tempo || (i === 0 ? 'Início' : '—')}</td>
                            <td className="pdf-activity-body">
                              <div className="space-y-1.5">
                                <h3 className="pdf-text-base" style={{ fontWeight: 800, color: 'var(--pdf-primary-dark)', margin: 0 }}>
                                  {ativ.titulo}
                                </h3>
                                {ativ.visao_geral && (
                                  <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                                    <span style={{ fontWeight: 700, color: 'var(--pdf-text-secondary)' }}>Visão Geral:</span> {ativ.visao_geral}
                                  </p>
                                )}
                                {ativ.descricao && (
                                  <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                                    <span style={{ fontWeight: 700, color: 'var(--pdf-text-secondary)' }}>Descrição:</span> {ativ.descricao}
                                  </p>
                                )}
                                {ativ.equivoco_comum && (
                                  <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                                    <span style={{ fontWeight: 700, color: '#92400e' }}>Intervenção:</span> {ativ.equivoco_comum}
                                  </p>
                                )}
                                {ativ.diferenciacao && (
                                  <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.5 }}>
                                    <span style={{ fontWeight: 700, color: '#065f46' }}>Diferenciação:</span> {ativ.diferenciacao}
                                  </p>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* ── AVALIAÇÃO / TICKET DE SAÍDA ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    <span className="pdf-numero">{proximoNumeroSecao()}</span>. Avaliação da Aprendizagem &amp; Ticket de Saída
                  </h2>
                  <div className="pdf-card">
                    <div className="space-y-2.5">
                      <div>
                        <p className="pdf-text-sm" style={{ fontWeight: 700, color: 'var(--pdf-primary-dark)', margin: '0 0 1mm 0' }}>
                          Tarefa:
                        </p>
                        <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.6, background: 'var(--pdf-neutral-soft)', padding: '2mm', borderRadius: '4px', border: '1px solid var(--pdf-border-light)', textAlign: 'justify' }}>
                          {plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.'}
                        </p>
                      </div>
                      <div>
                        <p className="pdf-text-sm" style={{ fontWeight: 700, color: 'var(--pdf-primary-dark)', margin: '0 0 1mm 0' }}>
                          Resposta Exemplar:
                        </p>
                        <p className="pdf-text-sm" style={{ margin: 0, lineHeight: 1.6, background: 'var(--pdf-neutral-soft)', padding: '2mm', borderRadius: '4px', border: '1px solid var(--pdf-border-light)', textAlign: 'justify' }}>
                          {plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* ── MATERIAIS DE APOIO AO PROFESSOR — Copiloto IA ── */}
                <section className="mb-6 sup-shell" aria-label="Materiais de apoio ao professor">
                  {/* ZONA 0 — Cabeçalho de alta identidade visual */}
                  <div className="sup-banner">
                    <span className="sup-glow sup-glow--a" aria-hidden="true" />
                    <span className="sup-glow sup-glow--b" aria-hidden="true" />
                    <div className="sup-banner-header">
                      <div className="sup-pills">
                        <span className="sup-pill sup-pill--ai">
                          <span aria-hidden="true" className="app-icon" data-icon="auto_awesome" />
                          Copiloto Docente BNCC
                        </span>
                        {supportAiReady ? (
                          <span className="sup-pill sup-pill--nano">
                            <span className="sup-dot sup-dot--live" aria-hidden="true" />
                            Gemini Nano Local • 100% Offline
                          </span>
                        ) : supNanoBaixando ? (
                          <span className="sup-pill sup-pill--nano-warn">
                            <span className="sup-dot" aria-hidden="true" />
                            Baixando o modelo
                            <span className="sup-progress" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="sup-pill sup-pill--nano-off">
                            <span className="sup-dot" aria-hidden="true" />
                            Gemini Nano indisponível
                          </span>
                        )}
                      </div>
                      <div className="sup-counter">
                        <span>Kit complementar</span>
                        <strong>{supGerados} / {SUP_CATEGORIAS.length} {supGerados === SUP_CATEGORIAS.length ? 'Prontos' : 'Gerados'}</strong>
                      </div>
                    </div>
                    <div className="sup-banner-body">
                      <h2>Materiais de Apoio ao Professor</h2>
                      <p>Complementos pedagógicos alinhados à BNCC, gerados em segundos pela IA que roda dentro do seu navegador — o plano não sai do seu dispositivo.</p>
                    </div>
                  </div>

                  {/* ZONA 1 — Geradores rápidos (5 categorias) */}
                  <div className="sup-zone">
                    <div className="sup-zone-head">
                      <div>
                        <h3 className="sup-zone-title">
                          <span aria-hidden="true" className="app-icon" data-icon="bolt" />
                          Geradores rápidos de complementos
                        </h3>
                        <p className="sup-zone-sub">Escolha uma categoria para gerar o complemento pedagógico a partir deste plano.</p>
                      </div>
                    </div>
                    <div className="sup-grid">
                      {SUP_CATEGORIAS.map(c => {
                        const material = materiais.find(m => m.tipo === c.id);
                        const gerando = supportLoadingId === c.id;
                        const bloqueado = gerando || (!supportAiReady && !material);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            title={c.prompt}
                            disabled={bloqueado}
                            onClick={() => { if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(c.id, activePlanView); }}
                            className={'sup-card' + (material ? ' sup-card--done' : '')}
                            style={{ '--sup-accent': c.accent, '--sup-soft': c.soft, '--sup-line': c.line }}
                          >
                            <span className="sup-card-top">
                              <span className="sup-ico" aria-hidden="true"><span className="app-icon" data-icon={c.icone} /></span>
                              {gerando ? (
                                <span className="sup-state sup-state--gerando">
                                  <span aria-hidden="true" className="app-icon" data-icon="progress_activity" />
                                  Gerando
                                </span>
                              ) : material ? (
                                <span className="sup-state sup-state--pronto">
                                  <span aria-hidden="true" className="app-icon" data-icon="check_circle" />
                                  Pronto
                                </span>
                              ) : (
                                <span className="sup-state sup-state--gerar">Gerar com IA</span>
                              )}
                            </span>
                            <span>
                              <span className="sup-card-title" style={{ display: 'block' }}>{c.rotulo}</span>
                              <span className="sup-card-desc" style={{ display: 'block' }}>{c.descricao}</span>
                            </span>
                            <span className="sup-card-foot">
                              <span className="sup-accent">{material ? 'Abrir material' : c.rodape}</span>
                              <span aria-hidden="true" className="app-icon" data-icon="chevron_right" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {!supportAiReady && supportAiMessage && (
                      <p className="sup-note" role="status">{supportAiMessage}</p>
                    )}
                  </div>

                  {/* ZONA 2 — Biblioteca de materiais do plano */}
                  <div className="sup-zone">
                    <div className="sup-zone-head">
                      <div>
                        <h3 className="sup-zone-title">
                          <span aria-hidden="true" className="app-icon" data-icon="auto_stories" />
                          Coleção de materiais do plano
                        </h3>
                        <p className="sup-zone-sub">
                          {supGerados === 0
                            ? 'Nenhum material gerado ainda.'
                            : `${supGerados} ${supGerados === 1 ? 'material pronto' : 'materiais prontos'} para aplicação`}
                        </p>
                      </div>
                      {supGerados > 0 && (
                        <div className="sup-chips" role="tablist" aria-label="Filtrar materiais de apoio">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={filtroSuporte === 'todos'}
                            className={'sup-chip' + (filtroSuporte === 'todos' ? ' sup-chip--active' : '')}
                            onClick={() => setFiltroSuporte('todos')}
                          >
                            Todos ({supGerados})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={filtroSuporte === 'impressao'}
                            className={'sup-chip' + (filtroSuporte === 'impressao' ? ' sup-chip--active' : '')}
                            onClick={() => setFiltroSuporte('impressao')}
                          >
                            Impressão
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={filtroSuporte === 'avaliacoes'}
                            className={'sup-chip' + (filtroSuporte === 'avaliacoes' ? ' sup-chip--active' : '')}
                            onClick={() => setFiltroSuporte('avaliacoes')}
                          >
                            Avaliações
                          </button>
                        </div>
                      )}
                    </div>

                    {supVisiveis.length === 0 ? (
                      <div className="sup-empty">
                        <span aria-hidden="true" className="app-icon" data-icon="auto_awesome" />
                        <h4>Nenhum material gerado para este plano</h4>
                        <p>Escolha um dos complementos acima para gerar em segundos com a IA local do navegador.</p>
                      </div>
                    ) : (
                      <div className="sup-list">
                        {supVisiveis.map(m => {
                          const cat = supCategoriaDe(m.tipo);
                          const titulo = m.titulo || 'Material sem título';
                          const descricao = supDescricaoMaterial(m);
                          const matchDesc = descricao ? descricao.match(/^([^:]+:)\s*(.+)$/) : null;
                          return (
                            <article
                              key={m.id || m.tipo}
                              className="sup-mat"
                              style={{ '--sup-accent': cat.accent, '--sup-soft': cat.soft, '--sup-line': cat.line }}
                            >
                              <div className="sup-mat-head">
                                <span className="sup-mat-ico" aria-hidden="true"><span className="app-icon" data-icon={cat.icone} /></span>
                                <div className="sup-mat-meta">
                                  <span className="sup-mat-cat">{cat.rotulo}</span>
                                  <span className="sup-mat-info">
                                    <span className="sup-dot" aria-hidden="true" />
                                    {supResumoMaterial(m)}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                className="sup-mat-title"
                                title={titulo}
                                onClick={() => { if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(m.tipo || 'dever_casa', activePlanView); }}
                              >
                                {titulo}
                              </button>
                              {descricao && (
                                <p className="sup-mat-desc">
                                  {matchDesc ? (
                                    <>
                                      <strong className="sup-mat-desc-lead">{matchDesc[1]}</strong> {matchDesc[2]}
                                    </>
                                  ) : descricao}
                                </p>
                              )}
                              <div className="sup-actions">
                                <button
                                  type="button"
                                  className="sup-btn sup-btn--primary"
                                  aria-label={`Abrir e editar ${titulo}`}
                                  title="Abrir e editar"
                                  onClick={() => { if (typeof onOpenOrGenerateSupport === 'function') onOpenOrGenerateSupport(m.tipo || 'dever_casa', activePlanView); }}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="edit_note" />
                                  Abrir
                                </button>
                                <button
                                  type="button"
                                  className="sup-btn"
                                  title="Copiar texto"
                                  aria-label={`Copiar texto de ${titulo}`}
                                  onClick={() => { if (typeof onCopySupportMaterial === 'function') onCopySupportMaterial(m.dados || m); }}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="content_copy" />
                                  Copiar
                                </button>
                                <button
                                  type="button"
                                  className="sup-btn"
                                  title="Abrir no Google Docs"
                                  aria-label="Abrir no Google Docs"
                                  onClick={() => { if (typeof onOpenSupportDocs === 'function') onOpenSupportDocs(m.dados || m); }}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="file-text" />
                                  Docs
                                </button>
                                <button
                                  type="button"
                                  className="sup-btn"
                                  title="Baixar .DOCX"
                                  aria-label={`Baixar .DOCX de ${titulo}`}
                                  onClick={() => { if (typeof onDownloadSupportDocx === 'function') onDownloadSupportDocx(m.dados || m, m.tipo); }}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="download" />
                                  DOCX
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Dica pedagógica do copiloto */}
                  {supGerados > 0 && (
                    <div className="sup-zone">
                      <div className="sup-tip">
                        <span className="sup-tip-ico" aria-hidden="true"><span className="app-icon" data-icon="psychology" /></span>
                        <p>
                          <strong>Dica pedagógica do Copiloto:</strong> os materiais deste kit saíram do próprio plano de aula — o gabarito, as rubricas e as orientações ao estudante já vêm prontos. Copie o texto ou baixe o .DOCX sem abrir o material.
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* ── ASSINATURAS & VALIDAÇÃO INSTITUCIONAL ── */}
                <section className="pdf-section">
                  <h2 className="pdf-section-title">
                    Assinaturas &amp; Validação Institucional
                  </h2>
                  <div className="pdf-card">
                    <div className="grid grid-cols-2 gap-8 text-center text-xs">
                      <div>
                        <div className="border-b border-slate-400 pb-1 mb-1"></div>
                        <span className="font-bold text-slate-700 block">Assinatura do(a) Professor(a)</span>
                        <span className="text-xs text-slate-500">Docente Responsável</span>
                      </div>
                      <div>
                        <div className="border-b border-slate-400 pb-1 mb-1"></div>
                        <span className="font-bold text-slate-700 block">Coordenação Pedagógica</span>
                        <span className="text-xs text-slate-500">Visto / Homologação</span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* ── RODAPÉ INSTITUCIONAL ── */}
                <footer className="pdf-footer">
                  <span className="pdf-text-muted">DocenteIA &middot; Plataforma Nacional de Planejamento Curricular Integrado à BNCC</span>
                  <span className="pdf-pagina">Pagina <span id="pdf-pagina-atual">1</span> de <span id="pdf-pagina-total">1</span></span>
                </footer>
              </article>
            );
        })()}
        </div>
      </div>

      {authUsuario && window.ComentariosPlano && (
        <div className="px-2 sm:px-6 lg:px-8">
          <window.ComentariosPlano
            plan={activePlanView}
            podeComentar={podeComentarPlano}
            usuarioId={authUsuario.id}
          />
        </div>
      )}
    </div>
  );
};
