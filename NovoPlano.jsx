window.NovoPlano = function NovoPlano({
  setCurrentView, handleGeneratePlan, novoPlanoForm, setNovoPlanoForm,
  classesList, setBasket, basket, toggleBasket, showNotification,
  setTurmaDescricao, getDurationInfo, getMethodologyInfo, getBloomInfo,
  isDurationDropdownOpen, setIsDurationDropdownOpen,
  isMethodologyDropdownOpen, setIsMethodologyDropdownOpen,
  isBloomDropdownOpen, setIsBloomDropdownOpen,
  DURATION_PRESETS, MACRO_ABORDAGENS, BLOOM_LEVELS,
  ragDocName, ragDocText, ragDocPages, ragDocTables,
  isUploadingRag, handleFileUpload, handleRemoveRagDoc, setIsRagPreviewOpen,
  objectivesApproved, handleGenerateObjectives, isGeneratingObjectives,
  sugestedObjectives, setSugestedObjectives,
  objectivesFeedback, setObjectivesFeedback,
  turmaDescricao,
  isGenerating, generatingStep
}) {
  const bloomLevels = (BLOOM_LEVELS && BLOOM_LEVELS.length > 0) ? BLOOM_LEVELS : (window.BLOOM_LEVELS || []);
  const resolveBloomInfo = getBloomInfo || window.getBloomInfo || null;
  const currentBloom = resolveBloomInfo ? resolveBloomInfo(novoPlanoForm.bloom_level) : bloomLevels.find(b => b.id === novoPlanoForm.bloom_level);
  return (
    <div key="novo-plano-view" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8">
      
      {/* Header Banner (Sticky no Topo) */}
      <div className="sticky top-0 z-40 -mt-6 md:-mt-8 pt-6 md:pt-8 pb-4 bg-background/95 backdrop-blur-xl -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
        <window.PageHero
          badgeIcon="auto_fix_high"
          badge="IA Pedagógica Especializada"
          title="Gerador de Plano de Aula Inteligente"
          titleId="novo-plano-title"
          subtitle="Preencha os dados essenciais da aula. Nossa IA integrará automaticamente as habilidades e metodologias ativas alinhadas à BNCC e Diretrizes do RN."
        />
      </div>

      <form onSubmit={handleGeneratePlan} className="space-y-6">
        {/* Card 1: Contexto da Aula */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-border">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">school</span>
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">
                1. Contexto Escolar
              </h3>
              <p className="text-xs text-muted-foreground">Defina o ano e componente curricular.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Seletor Unificado de Turma do Caderno Pedagógico */}
            <div className="md:col-span-2 p-4 rounded-2xl bg-accent border border-border space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology</span>
                  <span>Vincular à Turma do Caderno Pedagógico (Sincronização Oficial)</span>
                </label>
                {novoPlanoForm.class_id && (
                  <span className="text-xs font-bold text-[#00b87a] flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#00b87a]"></span>
                    <span>Turma Vinculada</span>
                  </span>
                )}
              </div>
              
              <select
                value={novoPlanoForm.class_id || ''}
                onChange={e => {
                  const cid = e.target.value;
                  if (!cid) {
                    setNovoPlanoForm(prev => ({ ...prev, class_id: '', class_name: '' }));
                  } else {
                    const targetClass = classesList.find(c => c.id === cid);
                    if (targetClass) {
                      setNovoPlanoForm(prev => ({
                        ...prev,
                        class_id: targetClass.id,
                        class_name: targetClass.name,
                        serie: targetClass.grade || prev.serie,
                        disciplina: targetClass.subject || prev.disciplina
                      }));
                      setTurmaDescricao(`Turma: ${targetClass.name} (${targetClass.students_count || 25} alunos, turno ${targetClass.shift || 'Matutino'}). Requisitos DUA: ${targetClass.aee_notes || ''} | Estilo Didático: ${targetClass.pedagogical_style || ''}`);
                      if (targetClass.taught_skills && targetClass.taught_skills.length > 0) {
                        setBasket(targetClass.taught_skills);
                      }
                      showNotification(`Turma "${targetClass.name}" selecionada e sincronizada! ✨`);
                    }
                  }
                }}
                className="w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm font-semibold text-foreground focus:ring-2 focus:ring-ring outline-none cursor-pointer transition"
              >
                <option value="">-- Nenhuma Turma Específica (Plano Geral) --</option>
                {classesList.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    🏫 {cls.name} • {cls.subject} ({cls.grade}) - {cls.students_count || 25} alunos
                  </option>
                ))}
              </select>

              <p className="text-xs text-muted-foreground">
                💡 Ao selecionar uma turma cadastrada, a série, disciplina, perfil de inclusão DUA e habilidades são preenchidos automaticamente.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Etapa / Ano Escolar
              </label>
              <select 
                value={novoPlanoForm.serie}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, serie: e.target.value })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
              >
                <optgroup label="Educação Infantil">
                  <option value="Bebês (0 a 1 ano e 6 meses)">Bebês (0 a 1 ano e 6 meses)</option>
                  <option value="Crianças bem pequenas (1 a 3 anos)">Crianças bem pequenas (1 a 3 anos)</option>
                  <option value="Crianças pequenas (4 a 5 anos)">Crianças pequenas (4 a 5 anos)</option>
                </optgroup>
                <optgroup label="Ensino Fundamental - Anos Iniciais">
                  <option value="1º Ano - Ensino Fundamental">1º Ano - Ensino Fundamental</option>
                  <option value="2º Ano - Ensino Fundamental">2º Ano - Ensino Fundamental</option>
                  <option value="3º Ano - Ensino Fundamental">3º Ano - Ensino Fundamental</option>
                  <option value="4º Ano - Ensino Fundamental">4º Ano - Ensino Fundamental</option>
                  <option value="5º Ano - Ensino Fundamental">5º Ano - Ensino Fundamental</option>
                </optgroup>
                <optgroup label="Ensino Fundamental - Anos Finais">
                  <option value="6º Ano - Ensino Fundamental">6º Ano - Ensino Fundamental</option>
                  <option value="7º Ano - Ensino Fundamental">7º Ano - Ensino Fundamental</option>
                  <option value="8º Ano - Ensino Fundamental">8º Ano - Ensino Fundamental</option>
                  <option value="9º Ano - Ensino Fundamental">9º Ano - Ensino Fundamental</option>
                </optgroup>
                <optgroup label="Ensino Médio">
                  <option value="1ª Série - Ensino Médio">1ª Série - Ensino Médio</option>
                  <option value="2ª Série - Ensino Médio">2ª Série - Ensino Médio</option>
                  <option value="3ª Série - Ensino Médio">3ª Série - Ensino Médio</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Componente Curricular
              </label>
              <select 
                value={novoPlanoForm.disciplina}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, disciplina: e.target.value })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
              >
                <option value="Arte">Arte</option>
                <option value="Biologia">Biologia</option>
                <option value="Ciências da Natureza">Ciências da Natureza</option>
                <option value="Computação">Computação</option>
                <option value="Educação Física">Educação Física</option>
                <option value="Ensino Religioso">Ensino Religioso</option>
                <option value="Filosofia">Filosofia</option>
                <option value="Física">Física</option>
                <option value="Geografia">Geografia</option>
                <option value="História">História</option>
                <option value="Língua Espanhola">Língua Espanhola</option>
                <option value="Língua Inglesa">Língua Inglesa</option>
                <option value="Língua Portuguesa">Língua Portuguesa</option>
                <option value="Matemática">Matemática</option>
                <option value="Química">Química</option>
                <option value="Sociologia">Sociologia</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 block">
                Tema da Aula
              </label>
              <input 
                type="text"
                value={novoPlanoForm.tema}
                onChange={e => setNovoPlanoForm({ ...novoPlanoForm, tema: e.target.value })}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring outline-none transition-all"
                placeholder="Ex: Introdução a Algoritmos e Resolução de Problemas"
                required
              />
            </div>
          </div>
        </div>

        {/* Card 2: Habilidades BNCC */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">account_tree</span>
              </div>
              <div>
                <h3 className="font-bold text-lg text-foreground">
                  2. Habilidades da BNCC & RN
                </h3>
                <p className="text-xs text-muted-foreground">Códigos selecionados para ancorar este plano.</p>
              </div>
            </div>

            <button 
              type="button"
              onClick={() => setCurrentView('explorer')}
              className="text-xs font-bold text-primary bg-accent px-3.5 py-2 rounded-full hover:bg-muted transition-colors flex items-center gap-1.5"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[16px]">travel_explore</span>
              <span>Abrir Catálogo</span>
            </button>
          </div>

          <div>
            {basket.length === 0 ? (
              <div className="p-6 bg-muted rounded-xl border border-dashed border-border text-center">
                <p className="text-muted-foreground text-xs sm:text-sm mb-3">Nenhuma habilidade adicionada à cesta ainda.</p>
                <button 
                  type="button"
                  onClick={() => setCurrentView('explorer')}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-full text-xs font-bold transition-all hover:brightness-110"
                >
                  Explorar Habilidades BNCC
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {basket.map(code => (
                  <span 
                    key={code}
                    className="inline-flex items-center gap-1.5 bg-accent text-primary font-mono text-xs font-bold px-3 py-1.5 rounded-full border border-border"
                  >
                    <span>{code}</span>
                    <button 
                      type="button" 
                      onClick={() => toggleBasket(code)}
                      className="hover:text-destructive transition-colors"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card 3: Metodologia e RAG */}
        <div className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-3 pb-3 border-b border-border">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">psychology</span>
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">
                3. Estratégia Pedagógica & RAG
              </h3>
              <p className="text-xs text-muted-foreground">Metodologias e upload de documentos para contexto.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Dropdown 1: Duração Prevista (Presets & Carga Horária) */}
            <div>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#f7b928]">schedule</span>
                Duração Prevista
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#f7b928]/10 text-[#f7b928] border border-[#f7b928]/30">
                {novoPlanoForm.duracao || 50} min
              </span>
            </div>
            <window.Dropdown
              open={isDurationDropdownOpen}
              onToggle={() => {
                setIsDurationDropdownOpen(!isDurationDropdownOpen);
                setIsMethodologyDropdownOpen(false);
                setIsBloomDropdownOpen(false);
              }}
              onClose={() => setIsDurationDropdownOpen(false)}
              menuLabel="Carga horária"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                const currentDur = getDurationInfo(novoPlanoForm.duracao);
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isDurationDropdownOpen 
                        ? 'border-ring ring-2 ring-ring' 
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-[#f7b928] shrink-0 select-none">{currentDur.icon || 'schedule'}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentDur.sublabel || `${currentDur.minutos} minutos`}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {currentDur.descricao || `${currentDur.minutos} min`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isDurationDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso de Duração com Presets e Input Personalizado */}
                  <div className="px-3 py-2 border-b border-border mb-1.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Carga Horária
                    </span>
                    <span className="text-xs text-[#f7b928] font-semibold">
                      Presets Sugeridos
                    </span>
                  </div>
                  
                  <div className="space-y-1">
                    {DURATION_PRESETS.map((preset) => {
                      const isSelected = parseInt(novoPlanoForm.duracao, 10) === preset.minutos;
                      return (
                        <button
                          key={preset.minutos}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, duracao: preset.minutos });
                            setIsDurationDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-[#f7b928]/10 border border-[#f7b928]/30'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-[#f7b928] shrink-0 mt-0.5 select-none">{preset.icon || 'schedule'}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected 
                                  ? 'text-foreground' 
                                  : 'text-foreground'
                              }`}>
                                {preset.aulas} ({preset.tipo})
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="material-symbols-outlined text-[#f7b928] text-[18px] shrink-0">
                                  check_circle
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              {preset.descricao}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Opção de Tempo Manual / Customizado */}
                  <div className="mt-2 pt-2 border-t border-border px-2">
                    <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">
                      Outra duração (digite em minutos):
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="10"
                        max="600"
                        step="5"
                        value={novoPlanoForm.duracao}
                        onChange={(e) => setNovoPlanoForm({ ...novoPlanoForm, duracao: e.target.value })}
                        placeholder="Ex: 80"
                        className="flex-1 bg-input border border-border rounded-lg px-3 py-1.5 text-xs text-foreground outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                        onClick={(e) => e.stopPropagation()}
                      />
                      <button
                        type="button"
                        onClick={() => setIsDurationDropdownOpen(false)}
                        className="px-3 py-1.5 bg-primary text-primary-foreground hover:brightness-110 rounded-full text-xs font-semibold transition-all cursor-pointer"
                      >
                        OK
                      </button>
                    </div>
                  </div>
            </window.Dropdown>
            </div>

            {/* Dropdown 2: Abordagem Metodológica (8 Macroabordagens) */}
            <div>
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology</span>
                Abordagem Metodológica
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border">
                8 Macroabordagens
              </span>
            </div>
            <window.Dropdown
              open={isMethodologyDropdownOpen}
              onToggle={() => {
                setIsMethodologyDropdownOpen(!isMethodologyDropdownOpen);
                setIsDurationDropdownOpen(false);
                setIsBloomDropdownOpen(false);
              }}
              onClose={() => setIsMethodologyDropdownOpen(false)}
              menuLabel="Macroabordagem didática"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                const currentMethod = getMethodologyInfo(novoPlanoForm.metodologia);
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isMethodologyDropdownOpen 
                        ? 'border-ring ring-2 ring-ring' 
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary shrink-0 select-none">{currentMethod.icon || 'psychology'}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentMethod.nome}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {currentMethod.exemplos}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isMethodologyDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com as 8 Macroabordagens e Exemplos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Macroabordagem Didática
                    </span>
                    <span className="text-xs text-primary font-semibold">
                      BNCC &amp; Inovação
                    </span>
                  </div>
                  <div className="space-y-1">
                    {MACRO_ABORDAGENS.map((method) => {
                      const isSelected = novoPlanoForm.metodologia === method.id || 
                        (novoPlanoForm.metodologia === 'metodologias_ativas' && method.id === 'ativa') ||
                        (novoPlanoForm.metodologia === 'gamificada_maker' && method.id === 'maker') ||
                        (novoPlanoForm.metodologia === 'expositiva_dialogada' && method.id === 'problematizadora');
                      return (
                        <button
                          key={method.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, metodologia: method.id });
                            setIsMethodologyDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-accent border border-border'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>{method.icon || 'psychology'}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected 
                                  ? 'text-primary' 
                                  : 'text-foreground'
                              }`}>
                                {method.nome}
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px] shrink-0">
                                  check_circle
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              <span className="font-semibold text-muted-foreground">Exemplos: </span>
                              {method.exemplos}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
            </window.Dropdown>
            </div>

            {/* Dropdown 3: Nível Cognitivo — Taxonomia de Bloom (6 níveis) */}
            <div className="md:col-span-2">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">psychology_alt</span>
                Nível Cognitivo — Taxonomia de Bloom
              </span>
              {currentBloom && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-accent text-primary border border-border normal-case tracking-normal">
                  Nível {currentBloom.nivel} de 6
                </span>
              )}
            </div>
            <window.Dropdown
              open={isBloomDropdownOpen}
              onToggle={() => {
                setIsBloomDropdownOpen(!isBloomDropdownOpen);
                setIsDurationDropdownOpen(false);
                setIsMethodologyDropdownOpen(false);
              }}
              onClose={() => setIsBloomDropdownOpen(false)}
              menuLabel="Nível cognitivo da Taxonomia de Bloom"
              menuClassName="absolute z-50 left-0 right-0 top-full mt-2 bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-2 max-h-[380px] overflow-y-auto"
              renderTrigger={({ ref: triggerRef, expanded, toggle }) => {
                return (
                  <button
                    ref={triggerRef}
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={expanded}
                    onClick={toggle}
                    className={`w-full text-left bg-input border ${
                      isBloomDropdownOpen
                        ? 'border-ring ring-2 ring-ring'
                        : 'border-border hover:border-muted-foreground/40'
                    } rounded-xl px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 group cursor-pointer h-[60px]`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary shrink-0 select-none">{(currentBloom && currentBloom.icon) || 'psychology_alt'}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-foreground truncate">
                            {currentBloom ? `${currentBloom.nivel}. ${currentBloom.nome}` : 'Selecionar nível cognitivo'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {(currentBloom && currentBloom.exemplos) || 'Lembrar, Compreender, Aplicar, Analisar, Avaliar, Criar'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-muted-foreground transition-colors">
                      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] transition-transform duration-200 ${isBloomDropdownOpen ? 'rotate-180 text-primary' : ''}`}>
                        expand_more
                      </span>
                    </div>
                  </button>
                );
              }}
              >
              {/* Menu Suspenso / Dropdown Rico com os 6 Níveis de Bloom e Verbos */}
                  <div className="px-3 py-2 border-b border-border mb-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Nível Cognitivo
                    </span>
                    <span className="text-xs text-primary font-semibold">
                      Bloom Revisada
                    </span>
                  </div>
                  <div className="space-y-1">
                    {bloomLevels.map((level) => {
                      const isSelected = (novoPlanoForm.bloom_level || 'compreender') === level.id;
                      return (
                        <button
                          key={level.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setNovoPlanoForm({ ...novoPlanoForm, bloom_level: level.id });
                            setIsBloomDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-accent border border-border'
                              : 'hover:bg-muted border border-transparent'
                          }`}
                        >
                          <span aria-hidden="true" className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 select-none ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>{level.icon || 'psychology_alt'}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-sm font-bold ${
                                isSelected
                                  ? 'text-primary'
                                  : 'text-foreground'
                              }`}>
                                {level.nivel}. {level.nome}
                              </span>
                              {isSelected && (
                                <span aria-hidden="true" className="material-symbols-outlined text-primary text-[18px] shrink-0">
                                  check_circle
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              <span className="font-semibold text-muted-foreground">Verbos: </span>
                              {level.verbos}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                              {level.descricao}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
            </window.Dropdown>
            {currentBloom && (
              <p className="text-xs text-muted-foreground mt-1.5 leading-snug flex items-start gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary shrink-0">tips_and_updates</span>
                <span>A IA vai priorizar o nível {currentBloom.nome} nos objetivos, atividades e avaliação.</span>
              </p>
            )}
            </div>

            {/* Dropzone / Upload de PDF RAG Enriquecido (OpenDataLoader) */}
            <div className="md:col-span-2 p-5 bg-card rounded-2xl border border-border space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                    ragDocName 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-accent text-primary'
                  }`}>
                    <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                      {ragDocName ? 'description' : 'upload_file'}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-foreground">
                        Material Complementar (RAG)
                      </h4>
                      {ragDocName && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#00b87a]/10 text-[#00b87a] border border-[#00b87a]/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#00b87a]"></span>
                          Extração RAG Ativa
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {ragDocName 
                        ? 'O conteúdo estruturado será utilizado como referência pedagógica contextual.' 
                        : 'Anexe um PDF ou documento para a IA estruturar o conteúdo e enriquecer a aula.'}
                    </p>
                  </div>
                </div>

                {/* Botões de Ação */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center flex-wrap">
                  {ragDocName && ragDocText && (
                    <button
                      type="button"
                      onClick={() => setIsRagPreviewOpen(true)}
                      className="bg-primary text-primary-foreground hover:brightness-110 font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-1.5"
                      title="Visualizar prévia do texto e tabelas extraídas"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[16px]">visibility</span>
                      <span>Visualizar Prévia</span>
                    </button>
                  )}

                  <label className="bg-card border border-border text-primary hover:bg-muted font-bold text-xs px-3.5 py-2.5 rounded-full cursor-pointer transition-all flex items-center gap-2 shrink-0">
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                      {ragDocName ? 'swap_horiz' : 'attach_file'}
                    </span>
                    <span>{isUploadingRag ? 'Extraindo...' : ragDocName ? 'Substituir PDF' : 'Anexar PDF / Texto'}</span>
                    <input type="file" onChange={handleFileUpload} accept=".pdf,.txt,.docx" className="hidden" />
                  </label>

                  {ragDocName && (
                    <button
                      type="button"
                      onClick={handleRemoveRagDoc}
                      className="p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition cursor-pointer"
                      title="Remover documento contextual"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Badge Enriquecido da Extração Estruturada */}
              {ragDocName && (
                <div className="pt-2 border-t border-border flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-xl text-xs font-semibold text-foreground border border-border">
                    <span>📄 {ragDocName} • {ragDocPages || 1} {ragDocPages === 1 ? 'página' : 'páginas'} • Markdown Estruturado (RAG IA)</span>
                  </div>

                  {ragDocTables > 0 && (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#f7b928]/10 text-[#f7b928] rounded-xl text-xs font-bold border border-[#f7b928]/30">
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">table_chart</span>
                      <span>{ragDocTables} {ragDocTables === 1 ? 'tabela encontrada' : 'tabelas encontradas'}</span>
                    </div>
                  )}

                  {ragDocText && (
                    <span className="text-xs text-muted-foreground font-mono">
                      ({ragDocText.length} caracteres indexados)
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* FLUXO EM 2 ETAPAS: OBJETIVOS DE APRENDIZAGEM & DESCRIÇÃO DA TURMA */}
        {/* ============================================================ */}
        {!objectivesApproved ? (
          /* ETAPA 1: Botão Pílula Azul Arredondada */
          <div className="pt-6 flex flex-col items-center justify-center gap-3">
            <button 
              type="button"
              onClick={handleGenerateObjectives}
              disabled={isGeneratingObjectives || basket.length === 0}
              aria-disabled={isGeneratingObjectives || basket.length === 0}
              className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-sm sm:text-base px-8 py-3.5 rounded-full flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">auto_fix_high</span>
              <span>{isGeneratingObjectives ? 'Gerando objetivos de aprendizagem com IA...' : 'Gerar objetivos de aprendizagem'}</span>
            </button>
            {basket.length === 0 && (
              <p className="text-xs text-[#f7b928] font-medium flex items-center gap-1">
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">warning</span>
                Selecione pelo menos uma habilidade da BNCC acima para gerar os objetivos.
              </p>
            )}
          </div>
        ) : (
          /* ETAPA 2: Caixa de Objetivos Sugeridos + Descrição da Turma + Botão Final */
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6 animate-fade-in">
            
            {/* Caixa 1: Objetivos Sugeridos com Borda Azul e Feedback */}
            <div>
              <label className="text-sm font-bold text-foreground mb-2 block">
                Objetivos de aprendizagem sugeridos*
              </label>
              <div className="rounded-xl border-2 border-primary bg-card p-3.5">
                <textarea 
                  value={sugestedObjectives}
                  onChange={e => setSugestedObjectives(e.target.value)}
                  rows={4}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y"
                  placeholder="Objetivos de aprendizagem gerados pela IA..."
                  required
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2.5">
                <p className="text-xs text-muted-foreground">
                  Sempre revise e edite os objetivos de aprendizado para que sejam específicos e relevantes para sua turma
                </p>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setObjectivesFeedback('like')}
                      aria-pressed={objectivesFeedback === 'like'}
                      aria-label="Gostei dos objetivos"
                      className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'like' ? 'border-primary bg-accent text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                      title="Gostei dos objetivos"
                    >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">thumb_up</span>
                  </button>
                    <button
                      type="button"
                      onClick={() => setObjectivesFeedback('dislike')}
                      aria-pressed={objectivesFeedback === 'dislike'}
                      aria-label="Não gostei dos objetivos"
                      className={`p-1.5 rounded-lg border transition-colors ${objectivesFeedback === 'dislike' ? 'border-destructive bg-destructive/10 text-destructive' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                      title="Não gostei dos objetivos"
                    >
                    <span aria-hidden="true" className="material-symbols-outlined text-[18px]">thumb_down</span>
                  </button>
                </div>
              </div>
            </div>

            <hr className="border-border my-4" />

            {/* Caixa 2: Descreva sua turma (opcional) */}
            <div>
              <label className="text-sm font-bold text-foreground mb-2 block">
                Descreva sua turma (opcional)
              </label>
              <div className="rounded-xl border border-border bg-card p-3.5">
                <textarea 
                  value={turmaDescricao}
                  onChange={e => setTurmaDescricao(e.target.value)}
                  rows={3}
                  className="w-full bg-transparent border-0 text-foreground text-sm leading-relaxed focus:ring-0 focus:outline-none resize-y placeholder:text-muted-foreground"
                  placeholder="Por exemplo, tamanho, recursos disponíveis, necessidades de aprendizado, interesses"
                />
              </div>
            </div>

            {/* Botão Final: Gerar Plano de Aula com IA */}
            <div className="pt-4 flex justify-end">
              <button 
                type="submit"
                disabled={isGenerating || basket.length === 0}
                aria-disabled={isGenerating || basket.length === 0}
                aria-live="polite"
                className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-base px-8 py-4 rounded-full flex items-center justify-center gap-2.5 shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">auto_fix_high</span>
                <span>{isGenerating ? generatingStep : 'Gerar Plano de Aula com IA'}</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
