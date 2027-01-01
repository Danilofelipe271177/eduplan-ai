// ============================================================
// MODAL DE DETALHES DA HABILIDADE — compacto azul (prévia aprovada
// por Danilo em 2026-12-26, UI/UX Pro Max): cabeçalho fixo, texto
// oficial como herói sem caixa, metadados em faixa de 3 colunas,
// objetivos numerados, comentários recolhíveis, âmbar só no Mapa
// de Foco. Foco preso/Escape/retorno vêm do ModalBase.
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
  const [commentsOpen, setCommentsOpen] = React.useState(
    () => typeof window === 'undefined' || window.innerWidth >= 640
  );
  const [matrizEdm, setMatrizEdm] = React.useState(null);
  const activeSkillCode = activeSkillModal ? activeSkillModal.codigo : null;

  // Lugar na matriz EDM (MEC/SEB, dez/2026): camada de leitura sobre
  // 109 habilidades, carregada sob demanda. Fora das 109 (EI, faixa,
  // RN, demais componentes) nada é exibido — sem selo e sem buraco.
  React.useEffect(() => {
    let cancelled = false;
    setMatrizEdm(null);
    if (!activeSkillCode || typeof window.loadMatrizEdm !== 'function') {
      return () => { cancelled = true; };
    }
    window.loadMatrizEdm()
      .then((dados) => {
        if (!cancelled && dados && typeof window.matrizEdmDaHabilidade === 'function') {
          setMatrizEdm(window.matrizEdmDaHabilidade(activeSkillCode, dados));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [activeSkillCode]);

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
    setCommentsOpen(typeof window === 'undefined' || window.innerWidth >= 640);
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
        if (typeof showNotification === 'function') showNotification('Resumo gerado com sucesso.');
      } else if (typeof showNotification === 'function') {
        showNotification('Resumo indisponível neste navegador');
      }
    } catch (err) {
      if (typeof showNotification === 'function') showNotification('Resumo indisponível neste navegador');
    } finally {
      setIsSummarizing(false);
    }
  };

  if (!isModalOpen || !activeSkillModal) return null;

  const isRN = activeSkillModal.tag === 'Diretrizes do RN';
  const isComputacao = activeSkillModal.tag === 'BNCC Computação'
    || activeSkillModal.componente === 'Computação'
    || activeSkillModal.codigo?.includes('CO');
  const fonte = activeSkillModal.mapa_foco?.fonte;
  const objetivosTitulo = isRN ? '(Diretrizes Curriculares RN)'
    : isComputacao ? '(BNCC Computação)'
    : fonte === 'reuna' ? '(Mapa de Foco Reúna)'
    : fonte === 'eduplan_complementar' ? '(Conteúdo complementar DocenteIA — padrão Mapa de Foco)'
    : '(BNCC / MEC)';
  const comentariosTitulo = isRN ? '(SEEC/RN)'
    : fonte === 'reuna' ? '(Mapa de Foco Reúna)'
    : fonte === 'eduplan_complementar' ? '(Conteúdo complementar DocenteIA — padrão Mapa de Foco)'
    : '(BNCC / MEC)';
  const objetivos = String(activeSkillModal.mapa_foco?.objetivos_aprendizagem || '')
    .split('\n')
    .map((linha) => linha.replace(/^\s*[•\-–]\s*/, '').trim())
    .filter(Boolean);
  const naCesta = basket.includes(activeSkillModal.codigo);

  const metadados = [
    {
      rotulo: 'Unidade Temática',
      valor: activeSkillModal.unidade_tematica || (isRN ? 'Mundo Digital & Cultura Digital' : 'Tema Transversal')
    },
    {
      rotulo: 'Objeto de Conhecimento',
      valor: activeSkillModal.objeto_conhecimento || (isRN ? 'Diretrizes Curriculares do Ensino de Computação' : 'Conteúdo Curricular')
    }
  ];
  if (activeSkillModal.eixo) metadados.push({ rotulo: 'Eixo do conhecimento', valor: activeSkillModal.eixo });
  if (activeSkillModal.campo_experiencia) {
    metadados.push({ rotulo: 'Campo de Experiência', valor: activeSkillModal.campo_experiencia });
  }

  return (
    <window.ModalBase onClose={() => setIsModalOpen(false)} size="2xl" labelledBy="skill-detail-title">
      <div className="skill-modal">
        <header className="skill-modal__header">
          <div className="skill-modal__head-main">
            <span className="skill-modal__code">{activeSkillModal.codigo}</span>
            <div className="skill-modal__head-text">
              <h2 id="skill-detail-title" className="skill-modal__title">
                {activeSkillModal.componente || activeSkillModal.area || (isRN ? 'Computação (Diretrizes RN)' : 'Geral')}
              </h2>
              <p className="skill-modal__subtitle">
                {isRN
                  ? 'Ensino Fundamental • Diretrizes (RN)'
                  : [activeSkillModal.etapa, formatGradeLabel(activeSkillModal)].filter(Boolean).join(' • ') || 'Educação Básica'}
              </p>
            </div>
          </div>
          <div className="skill-modal__badges">
            {isRN || activeSkillModal.codigo?.startsWith('RN-COMP') || activeSkillModal.codigo?.endsWith('RN') ? (
              <span className="skill-modal__badge skill-modal__badge--rn">Diretrizes RN</span>
            ) : isComputacao ? (
              <span className="skill-modal__badge">BNCC Computação</span>
            ) : (
              <span className="skill-modal__badge skill-modal__badge--bncc">BNCC</span>
            )}
            {fonte === 'reuna' && (
              <span className="skill-modal__badge skill-modal__badge--foco">
                <span aria-hidden="true" className="app-icon" data-icon="target" />
                Mapa de Foco
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            aria-label="Fechar detalhes da habilidade"
            className="skill-modal__close"
          >
            <span aria-hidden="true" className="app-icon" data-icon="x" />
          </button>
        </header>

        <div className="skill-modal__body">
          <section aria-label="Texto oficial da habilidade">
            <div className="skill-modal__section-head">
              <span className="skill-modal__eyebrow">Texto Oficial da Habilidade</span>
              {summarizerSupported === true && (
                <button
                  type="button"
                  onClick={handleSummarizeSkill}
                  disabled={isSummarizing}
                  className="skill-modal__summarize"
                >
                  <span aria-hidden="true" className={`app-icon ${isSummarizing ? 'animate-spin' : ''}`} data-icon="magic-wand" />
                  <span>{isSummarizing ? 'Resumindo...' : (skillSummary ? 'Atualizar resumo' : 'Resumir com IA')}</span>
                </button>
              )}
            </div>
            <div className="skill-modal__official">
              {cleanAndFormatSkillText(activeSkillModal.habilidade).map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            {skillSummary && (
              <div className="skill-modal__summary">
                <div className="skill-modal__section-head">
                  <span className="skill-modal__eyebrow">Resumo</span>
                  <button
                    type="button"
                    onClick={() => setSkillSummary('')}
                    aria-label="Ocultar resumo"
                    className="skill-modal__summary-close"
                  >
                    <span aria-hidden="true" className="app-icon" data-icon="x" />
                  </button>
                </div>
                <p>{skillSummary}</p>
              </div>
            )}
          </section>

          <dl className="skill-modal__meta">
            {metadados.map((item) => (
              <div key={item.rotulo} className="skill-modal__meta-item">
                <dt>{item.rotulo}</dt>
                <dd>{item.valor}</dd>
              </div>
            ))}
          </dl>

          {matrizEdm && (
            <section aria-label="Lugar na matriz de competências digitais e midiáticas" className="skill-modal__matriz">
              <h3>
                <span aria-hidden="true" className="app-icon" data-icon="target" />
                <span>Na Matriz de Competências Digitais e Midiáticas</span>
              </h3>
              <p className="skill-modal__matriz-fonte">
                Matriz de Referência para Avaliação de Competências Digitais e
                Midiáticas — MEC/SEB, dez/2026 (Anexo VII do GT, Portaria
                SEB/MEC nº 56/2026): recorte avaliativo sobre 109 das 141
                habilidades de Computação, não currículo. Eixo cognitivo é a
                operação predominante, não nível.
              </p>
              <ul className="skill-modal__matriz-celulas">
                {matrizEdm.celulas.map((celula, idx) => (
                  <li key={idx}>
                    <p className="skill-modal__matriz-linha">
                      <strong>{celula.objeto}</strong>
                      <span className="skill-modal__matriz-chip">{celula.eixo_cognitivo}</span>
                      {celula.eixo_conhecimento && (
                        <span className="skill-modal__matriz-eixo">{celula.eixo_conhecimento}</span>
                      )}
                    </p>
                    <p className="skill-modal__matriz-enunciado">{celula.enunciado}</p>
                    {celula.tipo !== 'habilidade' && (
                      <p className="skill-modal__note">
                        {celula.tipo === 'complemento'
                          ? 'Complemento da matriz (não é habilidade BNCC)'
                          : 'Desdobramento na matriz'}
                        {celula.referencia_normativa
                          ? ` — referência: ${celula.referencia_normativa}`
                          : ''}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {matrizEdm.descritores.length > 0 && (
                <div className="skill-modal__matriz-descritores">
                  <h4>Descritores de avaliação ligados</h4>
                  {matrizEdm.descritores.map((descritor) => (
                    <details key={descritor.codigo || descritor.descritor} className="skill-modal__matriz-descritor">
                      <summary>
                        <strong>{descritor.codigo || 'Descritor sem código na fonte'}</strong>
                        {descritor.eixo_cognitivo && <span>{descritor.eixo_cognitivo}</span>}
                        {descritor.complexidade && (
                          <span>complexidade do descritor: {descritor.complexidade}</span>
                        )}
                      </summary>
                      <p>{descritor.descritor}</p>
                      <p>
                        <strong>O que se observa:</strong> {descritor.evidencia_esperada}
                      </p>
                      <p className="skill-modal__note">Contexto: {descritor.contexto}</p>
                      {descritor.tipo !== 'habilidade' && descritor.referencia_normativa && (
                        <p className="skill-modal__note">
                          Referência normativa: {descritor.referencia_normativa}
                        </p>
                      )}
                    </details>
                  ))}
                </div>
              )}
            </section>
          )}

          <section aria-label="Objetivos de aprendizagem" className="skill-modal__objectives">
            <h3>
              <span aria-hidden="true" className="app-icon" data-icon="target" />
              <span>Objetivos de Aprendizagem {objetivosTitulo}</span>
            </h3>
            {objetivos.length > 1 ? (
              <ol>
                {objetivos.map((objetivo, idx) => <li key={idx}>{objetivo}</li>)}
              </ol>
            ) : (
              <p>{objetivos[0] || ''}</p>
            )}
            {fonte === 'eduplan_complementar' && (
              <p className="skill-modal__note">
                Texto complementar gerado no padrão Mapa de Foco; o texto oficial da habilidade acima é da BNCC/MEC.
              </p>
            )}
          </section>

          <section aria-label="Comentários pedagógicos oficiais" className="skill-modal__comments">
            <button
              type="button"
              className="skill-modal__comments-toggle"
              aria-expanded={commentsOpen}
              onClick={() => setCommentsOpen((aberto) => !aberto)}
            >
              <span aria-hidden="true" className="app-icon" data-icon="lightbulb" />
              <span>Comentários Pedagógicos Oficiais {comentariosTitulo}</span>
              <span aria-hidden="true" className="skill-modal__chevron">{commentsOpen ? '▾' : '▸'}</span>
            </button>
            {commentsOpen && (
              <div className="skill-modal__comments-body">
                <p>{activeSkillModal.mapa_foco?.comentarios || ''}</p>
                {fonte === 'eduplan_complementar' && (
                  <p className="skill-modal__note">
                    Texto complementar gerado no padrão Mapa de Foco; o texto oficial da habilidade acima é da BNCC/MEC.
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        <footer className="skill-modal__footer">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(activeSkillModal.codigo);
              showNotification(`Código ${activeSkillModal.codigo} copiado!`);
            }}
            className="skill-modal__btn skill-modal__btn--ghost"
          >
            <span aria-hidden="true" className="app-icon" data-icon="copy" />
            <span>Copiar Código</span>
          </button>
          <button
            type="button"
            onClick={() => {
              toggleBasket(activeSkillModal.codigo);
              setIsModalOpen(false);
            }}
            className={`skill-modal__btn ${naCesta ? 'skill-modal__btn--ghost' : 'skill-modal__btn--primary'}`}
          >
            <span aria-hidden="true" className="app-icon" data-icon={naCesta ? 'check' : 'add'} />
            <span>{naCesta ? 'Incluído no Plano' : 'Incluir no Plano de Aula'}</span>
          </button>
        </footer>
      </div>
    </window.ModalBase>
  );
};
