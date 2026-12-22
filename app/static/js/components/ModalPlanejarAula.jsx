// ═══════════════════════════════════════════════════════════════════
// MODAL PLANEJAR AULA — Modal de planejamento rápido a partir do grafo
//
// Abre sobre o SecondBrain (Caderno Pedagógico) quando o usuário clica
// em "Planejar Aula com este Foco" no menu de contexto de um nó BNCC.
//
// Largura: 768px (48rem) — classe .modal-w-planejar-aula em styles.css
// Design: _design/stitch/planejamento/modal-planejar-aula/DESIGN-MODAL-PLANEJAR-AULA.md
// (mockups gerados no Stitch MCP, design system "EduPlan AI").
//
// Script CLÁSSICO (text/babel): depende de window.ModalBase
// ═══════════════════════════════════════════════════════════════════
window.ModalPlanejarAula = function ModalPlanejarAula({
  isOpen,
  data,
  onClose,
  onGenerate,
}) {
  const [formData, setFormData] = React.useState({
    titulo: 'Introdução a Frações na Reta Numérica',
    turma: '5º Ano A — Matutino (28 alunos)',
    duracao: '2 Aulas — 100 minutos',
    metodologia: 'sala-invertida',
    observacoes: '',
  });
  const obsRef = React.useRef(null);

  // Sincroniza dados vindos do nó do grafo
  React.useEffect(() => {
    if (data) {
      setFormData(prev => ({
        ...prev,
        titulo: `Introdução a ${data.skillTitle || 'Frações na Reta Numérica'}`,
        turma: `5º Ano A — Matutino (28 alunos)`, // TODO: buscar turmas reais
        observacoes: `Foco: ${data.skillTitle || data.skillCode || ''}. ${data.classroomDescription || ''}`,
      }));
    }
  }, [data]);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleObservacoesChange = (e) => {
    const value = e.target.value;
    if (value.length <= 300) {
      setFormData(prev => ({ ...prev, observacoes: value }));
    }
  };

  const handleGenerate = () => {
    if (onGenerate) {
      onGenerate({
        ...formData,
        skillCode: data?.skillCode,
        skillTitle: data?.skillTitle,
        serie: data?.serie,
        disciplina: data?.disciplina,
        classroomDescription: data?.classroomDescription,
        relatedSkills: data?.relatedSkills,
      });
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  // eslint-disable-next-line react/jsx-no-useless-fragment
  return (
    <window.ModalBase
      onClose={onClose}
      labelledBy="modal-planejar-aula-title"
      describedBy="modal-planejar-aula-desc"
      size="planejar-aula"
      panelClassName="max-h-[942px]"
      onKeyDown={handleKeyDown}
    >
      {/* HEADER */}
      <header className="px-7 pt-6 pb-5 border-b border-hairline bg-pure-surface shrink-0">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            {/* Eyebrow */}
            <div className="flex items-center gap-2">
              <span className="font-micro-label text-micro-label uppercase text-slate-muted font-bold tracking-wider">
                PLANEJAMENTO RÁPIDO <span className="text-hairline mx-1">//</span>
              </span>
              <span className="font-micro-label text-micro-label uppercase text-teal-primary font-bold tracking-wider">
                NÓ DO GRAFO {data?.skillCode || 'EF05MA03'}
              </span>
            </div>
            {/* Título Principal */}
            <h1 id="modal-planejar-aula-title" className="font-screen-title text-[22px] leading-7 font-bold text-deep-teal-ink">
              Planejar Aula a partir desta Conexão
            </h1>
            {/* Subtítulo */}
            <p id="modal-planejar-aula-desc" className="font-body-md text-body-md text-slate-muted pt-1">
              Vincule a habilidade <strong className="text-deep-teal-ink font-semibold">{data?.skillCode || 'EF05MA03'}</strong> ao seu caderno e configure os parâmetros essenciais para geração da sequência didática com a IA local.
            </p>
          </div>
          {/* Botão Fechar (X) */}
          <button
            aria-label="Fechar Modal"
            className="p-2 -mr-1 -mt-1 rounded-xl text-slate-muted hover:text-deep-teal-ink hover:bg-teal-soft-wash transition-colors duration-150"
            type="button"
            onClick={onClose}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
              <line x1="18" x2="6" y1="6" y2="18" />
              <line x1="6" x2="18" y1="6" y2="18" />
            </svg>
          </button>
        </div>
      </header>

      {/* CORPO SCROLLÁVEL */}
      <div className="px-7 py-6 overflow-y-auto space-y-6 flex-1 divide-y divide-hairline">
        {/* SEÇÃO 1: CARD DE IDENTIFICAÇÃO PEDAGÓGICA */}
        <div className="pb-6">
          <div className="bg-canvas-teal border border-hairline rounded-xl p-4 space-y-3.5">
            {/* Linha de Metadados da BNCC */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 bg-teal-soft-wash text-teal-primary font-micro-label text-micro-label font-bold rounded-md border border-teal-primary/20">
                  {data?.skillCode || 'EF05MA03'}
                </span>
                <span className="font-body-md text-body-md font-semibold text-deep-teal-ink">
                  Matemática • 5º Ano Fundamental
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pure-surface border border-hairline text-deep-teal-ink font-micro-label text-micro-label">
                <svg className="w-3.5 h-3.5 text-teal-primary" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M13 10V3L4 14h7v7l9-11h-7z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Conceito Estruturante
              </span>
            </div>
            {/* Objeto de Conhecimento */}
            <div>
              <p className="font-micro-label text-micro-label text-slate-muted uppercase font-semibold mb-1">Objeto de Conhecimento</p>
              <p className="font-body-md text-body-md text-deep-teal-ink bg-pure-surface/80 p-2.5 rounded-lg border border-hairline/80 leading-relaxed">
                Frações: significados (parte/todo e quociente), equivalência e reta numérica.
              </p>
            </div>
            {/* Relações no Grafo */}
            <div>
              <p className="font-micro-label text-micro-label text-slate-muted uppercase font-semibold mb-2">Relações no Grafo Curricular</p>
              <div className="flex flex-wrap gap-2">
                {/* Pré-requisito */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-pure-surface rounded-lg border border-hairline text-body-sm text-body-sm text-slate-muted font-medium">
                  <svg className="w-4 h-4 text-slate-muted" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M10 19l-7-7m0 0l7-7m-7 7h18" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Pré-requisito: <strong className="font-micro-label text-deep-teal-ink font-semibold">EF04MA09</strong></span>
                </div>
                {/* Desdobramento */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-pure-surface rounded-lg border border-hairline text-body-sm text-body-sm text-slate-muted font-medium">
                  <svg className="w-4 h-4 text-teal-primary" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M14 5l7 7m0 0l-7 7m7-7H3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Desdobramento: <strong className="font-micro-label text-deep-teal-ink font-semibold">EF06MA07</strong></span>
                </div>
                {/* Interdisciplinar */}
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-pure-surface rounded-lg border border-hairline text-body-sm text-body-sm text-slate-muted font-medium">
                  <svg className="w-4 h-4 text-data-viz-orange" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>Interdisciplinar: <strong className="font-micro-label text-deep-teal-ink font-semibold">EF07CI07 (Ciências)</strong></span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SEÇÃO 2: FORMULÁRIO DE PARÂMETROS RÁPIDOS */}
        <form className="pt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); handleGenerate(); }}>
          {/* Campo Título Provisório */}
          <div>
            <label className="block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5" htmlFor="titulo-aula">
              Título Provisório da Aula
            </label>
            <input
              className="w-full h-10 px-3.5 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent transition-all shadow-sm"
              id="titulo-aula"
              type="text"
              value={formData.titulo}
              onChange={(e) => handleChange('titulo', e.target.value)}
            />
          </div>

          {/* Linha 2 Colunas: Turma e Duração */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Turma de Destino */}
            <div>
              <label className="block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5" htmlFor="turma-destino">
                Turma de Destino
              </label>
              <div className="relative">
                <select
                  className="w-full h-10 pl-3.5 pr-10 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent appearance-none transition-all shadow-sm"
                  id="turma-destino"
                  value={formData.turma}
                  onChange={(e) => handleChange('turma', e.target.value)}
                >
                  <option value="5º Ano A — Matutino (28 alunos)">5º Ano A — Matutino (28 alunos)</option>
                  <option value="5º Ano B — Matutino (26 alunos)">5º Ano B — Matutino (26 alunos)</option>
                  <option value="5º Ano C — Vespertino (30 alunos)">5º Ano C — Vespertino (30 alunos)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-muted">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M19 9l-7 7-7-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Duração Estimada */}
            <div>
              <label className="block font-body-md text-body-md font-semibold text-deep-teal-ink mb-1.5" htmlFor="duracao-aula">
                Duração Estimada
              </label>
              <div className="relative">
                <select
                  className="w-full h-10 pl-3.5 pr-10 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent appearance-none transition-all shadow-sm"
                  id="duracao-aula"
                  value={formData.duracao}
                  onChange={(e) => handleChange('duracao', e.target.value)}
                >
                  <option value="2 Aulas — 100 minutos">2 Aulas — 100 minutos</option>
                  <option value="1 Aula — 50 minutos">1 Aula — 50 minutos</option>
                  <option value="3 Aulas — 150 minutos (Semana)">3 Aulas — 150 minutos (Semana)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-muted">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path d="M19 9l-7 7-7-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Metodologia Ativa Prioritária (Radio Cards) */}
          <div>
            <label className="block font-body-md text-body-md font-semibold text-deep-teal-ink mb-2">
              Metodologia Ativa Prioritária
            </label>
            <div className="grid grid-cols-3 gap-3">
              {/* Card 1: Sala Invertida */}
              <label className={`relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'sala-invertida' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`}>
                <input
                  type="radio"
                  name="metodologia"
                  value="sala-invertida"
                  checked={formData.metodologia === 'sala-invertida'}
                  onChange={() => handleChange('metodologia', 'sala-invertida')}
                  className="sr-only"
                />
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-body-md text-body-md font-semibold ${formData.metodologia === 'sala-invertida' ? 'text-teal-primary' : 'text-deep-teal-ink'}`}>Sala Invertida</span>
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'sala-invertida' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`}>
                    {formData.metodologia === 'sala-invertida' && (
                      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </div>
                <span className="font-body-sm text-body-sm text-slate-muted leading-tight">Exploração prévia com reta ilustrada.</span>
              </label>

              {/* Card 2: PBL / Problemas */}
              <label className={`relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'pbl' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`}>
                <input
                  type="radio"
                  name="metodologia"
                  value="pbl"
                  checked={formData.metodologia === 'pbl'}
                  onChange={() => handleChange('metodologia', 'pbl')}
                  className="sr-only"
                />
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-body-md text-body-md font-semibold ${formData.metodologia === 'pbl' ? 'text-teal-primary' : 'text-deep-teal-ink'}`}>PBL / Problemas</span>
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'pbl' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`}>
                    {formData.metodologia === 'pbl' && (
                      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </div>
                <span className="font-body-sm text-body-sm text-slate-muted leading-tight">Cenários reais de partilha e medida.</span>
              </label>

              {/* Card 3: Rotação por Estações */}
              <label className={`relative flex flex-col p-3 rounded-xl cursor-pointer transition-all ${formData.metodologia === 'rotacao' ? 'border-2 border-teal-primary bg-teal-soft-wash/40' : 'border border-hairline bg-pure-surface hover:bg-canvas-teal'}`}>
                <input
                  type="radio"
                  name="metodologia"
                  value="rotacao"
                  checked={formData.metodologia === 'rotacao'}
                  onChange={() => handleChange('metodologia', 'rotacao')}
                  className="sr-only"
                />
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-body-md text-body-md font-semibold ${formData.metodologia === 'rotacao' ? 'text-teal-primary' : 'text-deep-teal-ink'}`}>Rotação por Estações</span>
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center ${formData.metodologia === 'rotacao' ? 'bg-teal-primary text-pure-surface' : 'border border-hairline'}`}>
                    {formData.metodologia === 'rotacao' && (
                      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </div>
                <span className="font-body-sm text-body-sm text-slate-muted leading-tight">Atividades práticas diversificadas.</span>
              </label>
            </div>
          </div>

          {/* Observações & Foco Específico */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-body-md text-body-md font-semibold text-deep-teal-ink" htmlFor="observacoes">
                Observações & Foco Específico
              </label>
              <span className="font-micro-label text-micro-label text-slate-muted">{formData.observacoes.length} / 300</span>
            </div>
            <textarea
              ref={obsRef}
              className="w-full p-3 bg-pure-surface border border-hairline rounded-xl font-body-md text-body-md text-deep-teal-ink placeholder-slate-muted/60 focus:outline-none focus:ring-2 focus:ring-teal-primary focus:border-transparent transition-all shadow-sm"
              id="observacoes"
              placeholder="Ex: Ênfase na conexão com a reta numérica e representação geométrica contínua para mitigar confusão com números inteiros..."
              rows="3"
              value={formData.observacoes}
              onChange={handleObservacoesChange}
            />
          </div>

          {/* Banner Informativo de Privacidade e Execução Local */}
          <div className="p-3.5 bg-canvas-teal rounded-xl border border-hairline flex items-start gap-3">
            <div className="mt-0.5 text-teal-primary shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="space-y-0.5">
              <p className="font-body-md text-body-md font-semibold text-deep-teal-ink">
                Síntese Pedagógica Local
              </p>
              <p className="font-body-sm text-body-sm text-slate-muted leading-relaxed">
                Processada via Gemini Nano no dispositivo. Nenhum dado de aluno ou informação confidencial sai do navegador.
              </p>
            </div>
          </div>
        </form>
      </div>

      {/* RODAPÉ STICKY */}
      <footer className="px-7 py-4 border-t border-hairline bg-pure-surface flex items-center justify-between shrink-0">
        {/* Lado Esquerdo: Link Abrir no Editor Completo */}
        <div>
          <a className="inline-flex items-center gap-1.5 text-deep-teal-ink hover:text-teal-primary font-body-md text-body-md font-semibold transition-colors duration-150" href="#" onClick={(e) => e.preventDefault()}>
            <span>Abrir no Editor Completo</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>

        {/* Lado Direito: Ações Principais */}
        <div className="flex items-center gap-3">
          {/* Botão Cancelar */}
          <button className="h-[42px] px-5 rounded-xl border border-hairline text-deep-teal-ink hover:bg-canvas-teal font-body-md text-body-md font-semibold transition-all duration-150" type="button" onClick={onClose}>
            Cancelar
          </button>
          {/* Botão Primário Gerar Sequência Didática */}
          <button className="h-[42px] px-5 rounded-xl bg-teal-primary hover:bg-[#0B5C4E] active:translate-y-px text-pure-surface font-body-md text-body-md font-semibold shadow-whisper flex items-center gap-2 transition-all duration-150" type="button" onClick={handleGenerate}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Gerar Sequência Didática</span>
          </button>
        </div>
      </footer>
    </window.ModalBase>
  );
};