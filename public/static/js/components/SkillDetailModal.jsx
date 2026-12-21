// ============================================================
// MODAL DE DETALHES DA HABILIDADE — Twitter/X
// ============================================================
window.SkillDetailModal = function SkillDetailModal({
  isModalOpen,
  activeSkillModal,
  setIsModalOpen,
  showNotification,
  toggleBasket,
  basket,
  formatGradeLabel,
  cleanAndFormatSkillText
}) {
  const [skillSummary, setSkillSummary] = React.useState('');
  const [isSummarizing, setIsSummarizing] = React.useState(false);
  const [summarizerSupported, setSummarizerSupported] = React.useState(null);
  const activeSkillCode = activeSkillModal ? activeSkillModal.codigo : null;

  React.useEffect(() => {
    let cancelled = false;
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.detectCapabilities !== 'function') {
      setSummarizerSupported(false);
      return () => { cancelled = true; };
    }
    ai.detectCapabilities()
      .then((caps) => {
        if (!cancelled) setSummarizerSupported(!!(caps && caps.summarizer && caps.summarizer.supported));
      })
      .catch(() => {
        if (!cancelled) setSummarizerSupported(false);
      });
    return () => { cancelled = true; };
  }, []);

  React.useEffect(() => {
    setSkillSummary('');
    setIsSummarizing(false);
  }, [activeSkillCode]);

  const handleSummarizeSkill = async () => {
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.summarizeText !== 'function' || isSummarizing || !activeSkillModal) return;
    setIsSummarizing(true);
    try {
      const texto = String(activeSkillModal.habilidade || '');
      const resumo = await ai.summarizeText(texto, {
        type: 'tldr',
        length: 'medium',
        sharedContext: 'Texto oficial da BNCC'
      });
      if (resumo) {
        setSkillSummary(resumo);
        if (typeof showNotification === 'function') showNotification('Resumo on-device gerado com sucesso.');
      } else if (typeof showNotification === 'function') {
        showNotification('Resumo on-device indisponível neste navegador');
      }
    } catch (err) {
      if (typeof showNotification === 'function') showNotification('Resumo on-device indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };

  if (!isModalOpen || !activeSkillModal) return null;

  return (
    <window.ModalBase onClose={() => setIsModalOpen(false)} size="2xl" labelledBy="skill-detail-title">
      <div className="p-6 sm:p-8 space-y-5">
        <button
          onClick={() => setIsModalOpen(false)}
          className="absolute top-5 right-5 p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition"
        >
          <span aria-hidden="true" className="material-symbols-outlined">close</span>
        </button>

        <div className="flex items-center space-x-3 pb-3 border-b border-border flex-wrap gap-2">
          <span className="bg-accent text-primary font-mono text-sm font-bold px-3 py-1 rounded-full">
            {activeSkillModal.codigo}
          </span>
          <div className="flex items-center gap-1.5">
            {activeSkillModal.tag === 'Diretrizes do RN' || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? (
              <span className="bg-accent text-primary text-xs font-bold px-2.5 py-0.5 rounded-full border border-primary/30">
                Diretrizes RN
              </span>
            ) : activeSkillModal.tag === 'BNCC Computação' || activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO') ? (
              <span className="bg-[#1c9cf0]/10 text-[#1c9cf0] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#1c9cf0]/30">
                BNCC Computação
              </span>
            ) : (
              <span className="bg-[#00b87a]/10 text-[#00b87a] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#00b87a]/30">
                BNCC
              </span>
            )}
            {activeSkillModal.mapa_foco?.fonte === 'reuna' && (
              <span className="bg-[#f7b928]/15 text-[#b8860b] dark:text-[#f7b928] text-xs font-bold px-2.5 py-0.5 rounded-full border border-[#f7b928]/40 inline-flex items-center gap-1">
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">target</span>
                Mapa de Foco
              </span>
            )}
          </div>
          <div className="w-full sm:w-auto">
            <h2 id="skill-detail-title" className="text-sm font-bold text-foreground">
              {activeSkillModal.componente || activeSkillModal.area || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Computação (Diretrizes RN)' : 'Geral')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {(activeSkillModal.tag === 'Diretrizes do RN')
                ? 'Ensino Fundamental • Diretrizes (RN)'
                : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'}
            </p>
          </div>
        </div>

        <div className="bg-muted/50 p-4 rounded-2xl border border-border space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Texto Oficial da Habilidade
            </span>
            {summarizerSupported === true && (
              <button
                type="button"
                onClick={handleSummarizeSkill}
                disabled={isSummarizing}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-background text-[11px] font-bold text-primary hover:bg-accent transition cursor-pointer disabled:opacity-50"
              >
                <span aria-hidden="true" className={`material-symbols-outlined text-[14px] ${isSummarizing ? 'animate-spin' : ''}`}>auto_awesome</span>
                <span>{isSummarizing ? 'Resumindo...' : (skillSummary ? 'Atualizar resumo' : 'Resumir com IA')}</span>
              </button>
            )}
          </div>
          <div className="text-foreground text-sm max-h-60 overflow-y-auto pr-2 space-y-3">
            {cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => (
              <p key={idx} className="text-justify indent-8 leading-relaxed font-normal">
                {paragraph}
              </p>
            ))}
          </div>
          {skillSummary && (
            <div className="bg-background/70 border border-border rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">Resumo on-device</span>
                <button
                  type="button"
                  onClick={() => setSkillSummary('')}
                  title="Ocultar resumo"
                  className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-line text-justify">
                {skillSummary}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-[#00b87a]/10 rounded-2xl border border-[#00b87a]/25">
            <span className="text-[#00b87a] font-bold block mb-0.5">Unidade Temática:</span>
            <span className="text-foreground font-medium">
              {activeSkillModal.unidade_tematica || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal')}
            </span>
          </div>

          <div className="p-3 bg-[#f7b928]/10 rounded-2xl border border-[#f7b928]/30">
            <span className="text-[#b8860b] dark:text-[#f7b928] font-bold block mb-0.5">Objeto de Conhecimento:</span>
            <span className="text-foreground font-medium">
              {activeSkillModal.objeto_conhecimento || ((activeSkillModal.tag === 'Diretrizes do RN') ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular')}
            </span>
          </div>

          {activeSkillModal.eixo && (
            <div className="p-3 bg-[#1c9cf0]/10 rounded-2xl border border-[#1c9cf0]/25 sm:col-span-2">
              <span className="text-[#1c9cf0] font-bold block mb-0.5">Eixo de Computação:</span>
              <span className="text-foreground font-medium">{activeSkillModal.eixo}</span>
            </div>
          )}

          {activeSkillModal.campo_experiencia && (
            <div className="p-3 bg-accent rounded-2xl border border-border sm:col-span-2">
              <span className="text-primary font-bold block mb-0.5">Campo de Experiência:</span>
              <span className="text-foreground font-medium">{activeSkillModal.campo_experiencia}</span>
            </div>
          )}
        </div>

        <div className="bg-[#f7b928]/10 p-4 rounded-2xl border border-[#f7b928]/30 space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#b8860b] dark:text-[#f7b928] flex items-center gap-1.5">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">target</span>
            <span>
              Objetivos de Aprendizagem {activeSkillModal.tag === 'Diretrizes do RN' ? '(Diretrizes Curriculares RN)' : (activeSkillModal.componente === 'Computação' || activeSkillModal.codigo?.includes('CO')) ? '(BNCC Computação)' : activeSkillModal.mapa_foco?.fonte === 'reuna' ? '(Mapa de Foco Reúna)' : activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' ? '(Conteúdo complementar EduPlan — padrão Mapa de Foco)' : activeSkillModal.mapa_foco?.fonte === 'nao_informada' ? '(fonte do comentário não informada)' : '(BNCC / MEC)'}
            </span>
          </span>
          <div className="text-foreground text-xs space-y-1.5 whitespace-pre-line leading-relaxed">
            {activeSkillModal.mapa_foco?.objetivos_aprendizagem || ''}
          </div>
          {activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' && (
            <p className="text-[10px] text-muted-foreground italic">
              Texto complementar gerado no padrão Mapa de Foco; o texto oficial da habilidade acima é da BNCC/MEC.
            </p>
          )}
        </div>

        <div className="bg-muted/50 p-4 rounded-2xl border border-border space-y-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">lightbulb</span>
            <span>
              Comentários Pedagógicos Oficiais {activeSkillModal.tag === 'Diretrizes do RN' ? '(SEEC/RN)' : activeSkillModal.mapa_foco?.fonte === 'reuna' ? '(Mapa de Foco Reúna)' : activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' ? '(Conteúdo complementar EduPlan — padrão Mapa de Foco)' : activeSkillModal.mapa_foco?.fonte === 'nao_informada' ? '(fonte do comentário não informada)' : '(BNCC / MEC)'}
            </span>
          </span>
          <p className="text-muted-foreground text-xs text-justify leading-relaxed">
            {activeSkillModal.mapa_foco?.comentarios || ''}
          </p>
          {activeSkillModal.mapa_foco?.fonte === 'eduplan_complementar' && (
            <p className="text-[10px] text-muted-foreground italic">
              Texto complementar gerado no padrão Mapa de Foco; o texto oficial da habilidade acima é da BNCC/MEC.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border">
          <button
            onClick={() => {
              navigator.clipboard.writeText(activeSkillModal.codigo);
              showNotification(`Código ${activeSkillModal.codigo} copiado!`);
            }}
            className="px-4 py-2 border border-border rounded-full text-xs font-bold text-foreground hover:bg-muted flex items-center gap-1.5 transition"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">content_copy</span>
            <span>Copiar Código</span>
          </button>

          <button
            onClick={() => {
              toggleBasket(activeSkillModal.codigo);
              setIsModalOpen(false);
            }}
            className={`px-5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition ${
              basket.includes(activeSkillModal.codigo)
                ? 'bg-muted text-foreground border border-border'
                : 'bg-primary text-primary-foreground hover:brightness-95'
            }`}
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
              {basket.includes(activeSkillModal.codigo) ? 'check' : 'add'}
            </span>
            <span>{basket.includes(activeSkillModal.codigo) ? 'Incluído no Plano' : 'Incluir no Plano de Aula'}</span>
          </button>
        </div>
      </div>
    </window.ModalBase>
  );
};
