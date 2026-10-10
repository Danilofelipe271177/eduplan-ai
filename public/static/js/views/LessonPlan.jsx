window.LessonPlan = function LessonPlan({
  setCurrentView, activePlanView, normalizePlanData, allLocalSkills,
  exportStudentWorksheetDocx, exportTeacherGuideDocx, exportPlanToA4PDF,
  exportPlanToDocx, handleOpenEditPlan,
  onGenerateSupportMaterial, supportLoadingId, supportAiReady, supportAiMessage
}) {
  if (!activePlanView) return null;
  const poolSkills = (Array.isArray(allLocalSkills) && allLocalSkills.length > 0) ? allLocalSkills : (window._bncc_skills_cache || []);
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
      {/* Top Navigation & Action Hub */}
      <header className="sticky top-0 z-30 px-3 sm:px-6 lg:px-8 py-3 bg-background border-b border-border flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shadow-xs w-full min-w-0">
        
        {/* Lado Esquerdo: Identificação & Navegação */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button 
            onClick={() => setCurrentView('saved_plans')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-border bg-background text-muted-foreground hover:bg-muted hover:text-primary flex items-center justify-center transition cursor-pointer shrink-0"
            title="Voltar para Meus Planos"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">arrow_back</span>
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base text-foreground leading-tight truncate">
                {activePlanView.tema || 'Plano de Aula'}
              </h1>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-xs font-bold bg-accent text-primary border border-border shrink-0">
                <span>BNCC</span>
              </span>
            </div>
            <p className="text-xs sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
              <span>{componentePlano}</span>
              <span>•</span>
              <span>{activePlanView.serie || 'Série'}</span>
              <span>•</span>
              <span>{activePlanView.duracao || '100 min'}</span>
            </p>
          </div>
        </div>

        {/* Lado Direito: Toolbar Responsiva */}
        <div className="flex items-center gap-1.5 flex-wrap justify-between md:justify-end w-full md:w-auto shrink-0">
          
          {/* GRUPO 1: Materiais Práticos de Sala de Aula */}
          <div className="flex items-center gap-1">
            {/* Botão Ficha do Aluno */}
            <button 
              onClick={() => exportStudentWorksheetDocx(activePlanView)}
              className="px-2.5 py-1.5 rounded-full bg-[#00b87a] hover:brightness-110 text-white text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
              title="Baixar Caderno de Atividades para os Estudantes (.docx)"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">assignment</span>
              <span>Ficha Aluno</span>
            </button>

            {/* Botão Roteiro do Professor */}
            <button 
              onClick={() => exportTeacherGuideDocx(activePlanView)}
              className="px-2.5 py-1.5 rounded-full bg-primary text-primary-foreground hover:brightness-110 text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95 shadow-2xs"
              title="Baixar Roteiro Docente com Cronograma e Gabarito (.docx)"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">menu_book</span>
              <span>Roteiro Prof.</span>
            </button>

          </div>

          {/* GRUPO 2: Exportação PDF & Word */}
          <div className="flex items-center gap-1">
            <button 
              onClick={exportPlanToA4PDF}
              className="px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              title="Baixar PDF A4"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-rose-600">picture_as_pdf</span>
              <span>PDF</span>
            </button>
            <button 
              onClick={() => exportPlanToDocx(activePlanView, allLocalSkills)}
              className="px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              title="Baixar DOCX"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">description</span>
              <span>Word</span>
            </button>
            <button 
              onClick={() => handleOpenEditPlan(activePlanView)}
              className="px-2.5 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
              title="Editar Plano"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">edit</span>
            </button>
          </div>

        </div>
      </header>

      {/* A4 Document Container */}
      <div className="p-2 sm:p-6 lg:p-8 flex-1 flex justify-center bg-muted w-full min-w-0 max-w-full overflow-x-hidden">
        <div className="max-w-[820px] w-full shadow-card rounded-xl sm:rounded-2xl overflow-hidden border border-border bg-white min-w-0">
          {(() => {
            const plan = normalizePlanData(activePlanView, allLocalSkills);
            const serieComp = (typeof window.resolveSerieComponente === 'function')
              ? window.resolveSerieComponente(plan, poolSkills)
              : (plan.serie_componente || `${plan.serie}: ${plan.disciplina}`);
            const auditoria = (typeof window.linhaAuditoriaHabilidades === 'function')
              ? window.linhaAuditoriaHabilidades(plan, poolSkills)
              : '';
            return (
              <article 
                id="a4-plan-sheet"
                className="a4-page bg-white text-slate-900 w-full p-4 sm:p-8 md:p-12 relative border-0 rounded-none shadow-none text-left min-w-0 max-w-full overflow-visible "
                style={{ backgroundColor: '#ffffff', color: '#0f1419', fontFamily: "'Open Sans', sans-serif", border: 'none', borderRadius: '0', boxShadow: 'none' }}
              >
                {/* ── CABEÇALHO OFICIAL DO PLANO ── */}
                <div className="border-b-2 border-foreground pb-4 mb-5">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wide truncate">
                      {serieComp}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-accent border border-border rounded-full text-primary text-xs font-bold shrink-0">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-primary">verified</span>
                      <span>BNCC &amp; Diretrizes</span>
                    </span>
                  </div>

                  <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    {plan.tema}
                  </h1>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-2.5">
                    <span className="flex items-center gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">timer</span>
                      {plan.duracao}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">psychology</span>
                      {plan.metodologia}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">calendar_month</span>
                      {_formatPlanDate(plan)}
                    </span>
                    <span>•</span>
                    <span className="text-slate-500 font-mono text-xs">Motor: {plan.ai_engine}</span>
                  </div>

                  {auditoria && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 font-medium">
                      {auditoria}
                    </p>
                  )}
                </div>

                {/* ── VISÃO GERAL DA AULA ── */}
                <section className="mb-6 page-break-inside-avoid">
                  <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">visibility</span>
                    <span>Visão Geral da Aula</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify">
                    {plan.visao_geral}
                  </p>
                </section>

                {/* ── HABILIDADES DA BNCC & RN SELECIONADAS ── */}
                <section className="mb-6 page-break-inside-avoid">
                  <h2 className="text-base font-bold text-slate-900 mb-2.5 border-b border-slate-200 pb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">account_tree</span>
                    <span>Habilidades da BNCC & Diretrizes do RN</span>
                  </h2>
                  <div className="space-y-2.5">
                    {(plan.habilidades || []).map((hab, i) => (
                      <div key={i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 flex flex-col sm:flex-row sm:items-start gap-2.5">
                        <span className="inline-block bg-foreground text-background font-mono font-bold text-xs px-2.5 py-1 rounded-md shrink-0 self-start">
                          {hab.codigo}
                        </span>
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed text-justify flex-1">
                          {hab.descricao}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* ── MATERIAIS NECESSÁRIOS ── */}
                <section className="mb-6 page-break-inside-avoid">
                  <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">inventory_2</span>
                    <span>Materiais Necessários</span>
                  </h2>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                    {(plan.materiais_necessarios || []).map((mat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary font-bold">•</span>
                        <span className="leading-relaxed">{mat}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* ── RECURSOS DIGITAIS & SUGESTÕES ── */}
                {(() => {
                  const recursos = Array.isArray(plan.recursos_digitais) ? plan.recursos_digitais : [];
                  if (recursos.length === 0) return null;
                  const icone = { video: 'youtube', app: 'apps', ferramenta: 'build', dica: 'lightbulb' };
                  const rotulos = { video: 'Vídeo', app: 'App', ferramenta: 'Ferramenta', dica: 'Dica' };
                  return (
                    <section className="mb-6 page-break-inside-avoid">
                      <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                        <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">devices</span>
                        <span>Recursos Digitais &amp; Sugestões</span>
                      </h2>
                      <div className="space-y-2.5">
                        {recursos.map((recurso, i) => (
                          <div key={recurso.id || i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90">
                            <div className="flex items-start gap-2.5">
                              <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5">
                                {icone[recurso.tipo] || 'link'}
                              </span>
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
                                {recurso.fonte && (
                                  <p className="text-[10px] text-slate-500 mt-1.5">Fonte: {recurso.fonte}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })()}

                {/* ── PREPARAÇÃO NECESSÁRIA ── */}
                <section className="mb-6 page-break-inside-avoid">
                  <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">checklist</span>
                    <span>Preparação Necessária</span>
                  </h2>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-slate-800">
                    {(plan.preparacao_necessaria || []).map((prep, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary font-bold">•</span>
                        <span className="leading-relaxed">{prep}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* ── EQUÍVOCOS COMUNS ── */}
                <section className="mb-6 page-break-inside-avoid">
                  <h2 className="text-base font-bold text-slate-900 mb-2 border-b border-slate-200 pb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-amber-600 text-[18px]">warning</span>
                    <span>Equívocos Comuns</span>
                  </h2>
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
                </section>

                {/* ── ATIVIDADES SEQUENCIAIS DETALHADAS ── */}
                <section className="mb-6 space-y-5">
                  {(plan.atividades || []).map((ativ, i) => (
                    <div key={i} className="p-5 bg-slate-50 rounded-2xl border border-slate-200/90 page-break-inside-avoid space-y-3">
                      <h3 className="text-base font-extrabold text-foreground border-b border-slate-200 pb-1.5 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">
                          {i + 1}
                        </span>
                        <span>{ativ.titulo}</span>
                      </h3>

                      {ativ.visao_geral && (
                        <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                          <strong className="text-slate-900">Visão Geral da Atividade:</strong> {ativ.visao_geral}
                        </p>
                      )}

                      {ativ.descricao && (
                        <div className="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                          <strong className="text-slate-900 block mb-1">Descrição:</strong>
                          <p className="text-slate-700 text-justify">{ativ.descricao}</p>
                        </div>
                      )}

                      {ativ.equivoco_comum && (
                        <div className="p-3 bg-amber-50/90 rounded-xl border border-amber-200 text-xs text-slate-800">
                          <strong className="text-amber-950">Equívoco Comum:</strong> {ativ.equivoco_comum}
                        </div>
                      )}

                      {ativ.diferenciacao && (
                        <div className="p-3 bg-emerald-50/90 rounded-xl border border-emerald-200 text-xs text-slate-800">
                          <strong className="text-emerald-950">Diferenciação:</strong> {ativ.diferenciacao}
                        </div>
                      )}
                    </div>
                  ))}
                </section>

                {/* ── AVALIAÇÃO / TICKET DE SAÍDA ── */}
                <section className="mb-6 p-5 bg-accent/40 rounded-2xl border border-border page-break-inside-avoid space-y-3">
                  <h2 className="text-base font-bold text-foreground border-b border-border pb-1.5 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">quiz</span>
                    <span>Avaliação / Ticket de Saída</span>
                  </h2>

                  <div>
                    <p className="text-xs sm:text-sm text-slate-900 font-semibold mb-1">
                      Tarefa:
                    </p>
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-border">
                      {plan.avaliacao?.tarefa || 'Os alunos devem escrever uma breve síntese demonstrando a compreensão dos conceitos fundamentais.'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs sm:text-sm text-foreground font-semibold mb-1">
                      Resposta Exemplar:
                    </p>
                    <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-border text-justify">
                      {plan.avaliacao?.resposta_exemplar || 'O aluno deve argumentar demonstrando domínio conceitual e relacionando causas e consequências com fundamentação crítica.'}
                    </p>
                  </div>
                </section>

                {/* ── MATERIAIS DE APOIO AO PROFESSOR (5 botões pós-plano) ── */}
                <section className="mb-6 p-5 bg-muted rounded-2xl border border-border page-break-inside-avoid" aria-label="Materiais de apoio ao professor">
                  <h2 className="text-base font-bold text-foreground mb-1 flex items-center gap-2">
                    <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px]">auto_awesome</span>
                    <span>Materiais de apoio ao professor</span>
                  </h2>
                  <p className="text-xs text-muted-foreground mb-3">Clique para gerar um material a partir deste plano. O resultado abre em um modal com copiar e baixar DOCX.</p>
                  <div className="flex flex-nowrap w-full overflow-x-auto">
                    {[
                      { id: 'dever_casa', label: 'Dever de casa', icon: 'home_work', title: 'Crie uma atividade de dever de casa que ajude a absorver o conteúdo desta aula' },
                      { id: 'mais_opcoes', label: 'Mais opções', icon: 'diversity_3', title: 'Inclua mais opções para os estudantes.' },
                      { id: 'avaliacoes_formativas', label: 'Avaliações formativas', icon: 'quiz', title: 'Desenvolva avaliações formativas (por exemplo, atividades de conclusão, enquetes rápidas) para cada atividade.' },
                      { id: 'ganchos', label: 'Mais ganchos', icon: 'bolt', title: 'Criar mais ganchos' },
                      { id: 'teste_10x5', label: 'Teste 10x5', icon: 'assignment', title: 'Crie um teste com 10 perguntas, cada pergunta com 5 alternativas' },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        title={b.title}
                        disabled={!supportAiReady || supportLoadingId === b.id}
                        onClick={() => { if (typeof onGenerateSupportMaterial === 'function') onGenerateSupportMaterial(b.id, activePlanView); }}
                        className="flex-1 px-3.5 py-2 rounded-none bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[44px] border-r border-white/20 last:border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60"
                      >
                        <span aria-hidden="true" className={'material-symbols-outlined text-[16px] text-white' + (supportLoadingId === b.id ? ' animate-spin' : '')}>{supportLoadingId === b.id ? 'progress_activity' : b.icon}</span>
                        <span>{supportLoadingId === b.id ? 'Gerando...' : b.label}</span>
                      </button>
                    ))}
                  </div>
                  {!supportAiReady && supportAiMessage && (
                    <p className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2" role="status">
                      {supportAiMessage}
                    </p>
                  )}
                </section>

                {/* ── ASSINATURAS & VALIDAÇÃO INSTITUCIONAL ── */}
                <div className="mt-8 pt-6 border-t-2 border-slate-300 page-break-inside-avoid">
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

                {/* ── RODAPÉ INSTITUCIONAL ── */}
                <div className="mt-6 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-1">
                  <span>DocenteIA • Plataforma Nacional de Planejamento Curricular Integrado à BNCC</span>
                  <span>Documento Pedagógico Válido para Registro de Classe</span>
                </div>
              </article>
            );
        })()}
        </div>
      </div>
    </div>
  );
};
