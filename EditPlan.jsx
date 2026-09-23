window.EditPlan = function EditPlan({
  setCurrentView, editPlanData, setEditPlanData,
  handleSaveFullEdit, handleEditPlanFieldChange, handleOpenFieldModal
}) {
  if (!editPlanData) return null;
  return (
    <div key="edit-plan-view" className="w-full flex flex-col min-h-screen bg-background">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 px-4 sm:px-8 py-3 pt-safe bg-background/95 backdrop-blur-md border-b border-border flex justify-between items-center">
        <div className="flex items-center gap-3">
          <button
            onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
            className="p-2 rounded-full hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-muted-foreground">arrow_back</span>
          </button>
          <div>
            <h1 className="font-bold text-lg text-foreground flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-primary">edit_note</span>
              Editor do Plano de Aula
            </h1>
            <p className="text-xs text-muted-foreground">
              Edite cada campo diretamente ou use IA para refinar
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
            className="px-4 py-2 rounded-full border border-border text-xs font-semibold text-foreground hover:bg-muted transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleSaveFullEdit}
            className="px-5 py-2 rounded-full bg-primary text-primary-foreground text-xs font-bold transition hover:brightness-110 flex items-center gap-1.5 cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">save</span>
            Salvar Alterações
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 px-4 sm:px-8 py-6 flex justify-center">
        <div className="max-w-[900px] w-full space-y-5">

          {/* === Seção: Cabeçalho === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <h2 className="font-bold text-sm text-primary mb-4 flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">info</span>
              Informações Gerais
            </h2>
            {/* Tema */}
            <div className="mb-4">
              <label className="block text-xs font-bold text-muted-foreground mb-1.5">Tema / Título da Aula</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={editPlanData.tema || ''}
                  onChange={(e) => handleEditPlanFieldChange('tema', e.target.value)}
                  className="flex-1 bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <button
                  onClick={() => handleOpenFieldModal('tema', 'Tema / Título da Aula', editPlanData.tema, 'input')}
                  className="px-3 py-2 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                  Editar
                </button>
              </div>
            </div>
            {/* Grid 2x2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[{key:'disciplina',label:'Disciplina / Componente'},{key:'serie',label:'Ano / Série'},{key:'duracao',label:'Duração'},{key:'metodologia',label:'Metodologia'}].map(f => (
                <div key={f.key}>
                  <label className="block text-xs font-bold text-muted-foreground mb-1.5">{f.label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editPlanData[f.key] || ''}
                      onChange={(e) => handleEditPlanFieldChange(f.key, e.target.value)}
                      className="flex-1 bg-input border border-border rounded-xl px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <button
                      onClick={() => handleOpenFieldModal(f.key, f.label, editPlanData[f.key], 'input')}
                      className="p-2 rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition cursor-pointer"
                      title="Editar"
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* === Seção: Visão Geral === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm text-primary flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">visibility</span>
                Visão Geral da Aula
              </h2>
              <button
                onClick={() => handleOpenFieldModal('visao_geral', 'Visão Geral da Aula', editPlanData.visao_geral, 'textarea')}
                className="px-3 py-1.5 rounded-full border border-border text-xs font-semibold text-muted-foreground hover:bg-accent hover:text-primary hover:border-primary transition flex items-center gap-1 cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                Editar
              </button>
            </div>
            <textarea
              rows={4}
              value={editPlanData.visao_geral || ''}
              onChange={(e) => handleEditPlanFieldChange('visao_geral', e.target.value)}
              className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          {/* === Seção: Materiais Necessários === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm text-primary flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">inventory_2</span>
                Materiais Necessários
              </h2>
              <button
                onClick={() => handleEditPlanFieldChange('materiais_necessarios', [...(editPlanData.materiais_necessarios || []), ''])}
                className="px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                Adicionar
              </button>
            </div>
            <div className="space-y-2">
              {(editPlanData.materiais_necessarios || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-5 text-center">{idx + 1}.</span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const updated = [...editPlanData.materiais_necessarios];
                      updated[idx] = e.target.value;
                      handleEditPlanFieldChange('materiais_necessarios', updated);
                    }}
                    className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    onClick={() => {
                      const updated = editPlanData.materiais_necessarios.filter((_, i) => i !== idx);
                      handleEditPlanFieldChange('materiais_necessarios', updated);
                    }}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* === Seção: Preparação Necessária === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm text-primary flex items-center gap-2">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px]">checklist</span>
                Preparação Necessária
              </h2>
              <button
                onClick={() => handleEditPlanFieldChange('preparacao_necessaria', [...(editPlanData.preparacao_necessaria || []), ''])}
                className="px-3 py-1.5 rounded-full bg-accent text-xs font-semibold text-primary hover:bg-muted transition flex items-center gap-1 cursor-pointer"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">add</span>
                Adicionar
              </button>
            </div>
            <div className="space-y-2">
              {(editPlanData.preparacao_necessaria || []).map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-5 text-center">{idx + 1}.</span>
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const updated = [...editPlanData.preparacao_necessaria];
                      updated[idx] = e.target.value;
                      handleEditPlanFieldChange('preparacao_necessaria', updated);
                    }}
                    className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    onClick={() => {
                      const updated = editPlanData.preparacao_necessaria.filter((_, i) => i !== idx);
                      handleEditPlanFieldChange('preparacao_necessaria', updated);
                    }}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* === Seção: Equívocos Comuns === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <h2 className="font-bold text-sm text-[#f7b928] mb-4 flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">warning</span>
              Equívocos Comuns
            </h2>
            <div className="space-y-3">
              {(editPlanData.equivocos_comuns || []).map((eq, idx) => (
                <div key={idx} className="bg-[#f7b928]/10 rounded-xl border border-[#f7b928]/30 p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-[#f7b928] mb-1">Equívoco</label>
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={eq.equivoco || ''}
                        onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.equivoco`, e.target.value)}
                        className="flex-1 bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                      />
                      <button
                        onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.equivoco`, `Equívoco #${idx + 1}`, eq.equivoco, 'textarea')}
                        className="p-2 rounded-lg border border-[#f7b928]/30 text-[#f7b928] hover:bg-[#f7b928]/20 transition cursor-pointer"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#f7b928] mb-1">Onde Abordar</label>
                      <input
                        type="text"
                        value={eq.onde_abordar || ''}
                        onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.onde_abordar`, e.target.value)}
                        className="w-full bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#f7b928] mb-1">Estratégias</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={eq.estrategias || ''}
                          onChange={(e) => handleEditPlanFieldChange(`equivocos_comuns.${idx}.estrategias`, e.target.value)}
                          className="flex-1 bg-card border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <button
                          onClick={() => handleOpenFieldModal(`equivocos_comuns.${idx}.estrategias`, `Estratégias #${idx + 1}`, eq.estrategias, 'textarea')}
                          className="p-2 rounded-lg border border-[#f7b928]/30 text-[#f7b928] hover:bg-[#f7b928]/20 transition cursor-pointer"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* === Seção: Atividades === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <h2 className="font-bold text-sm text-primary mb-4 flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">school</span>
              Atividades ({(editPlanData.atividades || []).length})
            </h2>
            <div className="space-y-4">
              {(editPlanData.atividades || []).map((atv, idx) => (
                <div key={idx} className="border-l-4 border-primary bg-accent/30 rounded-xl border border-border p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-primary uppercase tracking-wider">Atividade {idx + 1}</span>
                  </div>
                  {/* Título */}
                  <div>
                    <label className="block text-xs font-bold text-muted-foreground mb-1">Título</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={atv.titulo || ''}
                        onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'titulo')}
                        className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <button
                        onClick={() => handleOpenFieldModal('atividades', `Título - Atividade ${idx + 1}`, atv.titulo, 'input', idx, 'titulo')}
                        className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                      </button>
                    </div>
                  </div>
                  {/* Visão Geral da Atividade */}
                  <div>
                    <label className="block text-xs font-bold text-muted-foreground mb-1">Visão Geral</label>
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={atv.visao_geral || ''}
                        onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'visao_geral')}
                        className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                      />
                      <button
                        onClick={() => handleOpenFieldModal('atividades', `Visão Geral - Atividade ${idx + 1}`, atv.visao_geral, 'textarea', idx, 'visao_geral')}
                        className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                      </button>
                    </div>
                  </div>
                  {/* Descrição */}
                  <div>
                    <label className="block text-xs font-bold text-muted-foreground mb-1">Descrição Detalhada</label>
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={4}
                        value={atv.descricao || ''}
                        onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'descricao')}
                        className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                      />
                      <button
                        onClick={() => handleOpenFieldModal('atividades', `Descrição - Atividade ${idx + 1}`, atv.descricao, 'textarea', idx, 'descricao')}
                        className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                      >
                        <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                      </button>
                    </div>
                  </div>
                  {/* Equívoco e Diferenciação */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-muted-foreground mb-1">Equívoco Comum</label>
                      <div className="flex items-start gap-2">
                        <textarea
                          rows={2}
                          value={atv.equivoco_comum || ''}
                          onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'equivoco_comum')}
                          className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                        />
                        <button
                          onClick={() => handleOpenFieldModal('atividades', `Equívoco - Atividade ${idx + 1}`, atv.equivoco_comum, 'textarea', idx, 'equivoco_comum')}
                          className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-muted-foreground mb-1">Diferenciação (DUA)</label>
                      <div className="flex items-start gap-2">
                        <textarea
                          rows={2}
                          value={atv.diferenciacao || ''}
                          onChange={(e) => handleEditPlanFieldChange('atividades', e.target.value, idx, 'diferenciacao')}
                          className="flex-1 bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                        />
                        <button
                          onClick={() => handleOpenFieldModal('atividades', `Diferenciação - Atividade ${idx + 1}`, atv.diferenciacao, 'textarea', idx, 'diferenciacao')}
                          className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                        >
                          <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* === Seção: Avaliação === */}
          <div className="bg-card rounded-2xl border border-border p-6">
            <h2 className="font-bold text-sm text-primary mb-4 flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">assignment</span>
              Avaliação / Ticket de Saída
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-muted-foreground mb-1.5">Tarefa</label>
                <div className="flex items-start gap-2">
                  <textarea
                    rows={3}
                    value={editPlanData.avaliacao?.tarefa || ''}
                    onChange={(e) => handleEditPlanFieldChange('avaliacao.tarefa', e.target.value)}
                    className="flex-1 bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                  <button
                    onClick={() => handleOpenFieldModal('avaliacao.tarefa', 'Tarefa de Avaliação', editPlanData.avaliacao?.tarefa, 'textarea')}
                    className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground mb-1.5">Resposta Exemplar</label>
                <div className="flex items-start gap-2">
                  <textarea
                    rows={3}
                    value={editPlanData.avaliacao?.resposta_exemplar || ''}
                    onChange={(e) => handleEditPlanFieldChange('avaliacao.resposta_exemplar', e.target.value)}
                    className="flex-1 bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  />
                  <button
                    onClick={() => handleOpenFieldModal('avaliacao.resposta_exemplar', 'Resposta Exemplar', editPlanData.avaliacao?.resposta_exemplar, 'textarea')}
                    className="p-2 rounded-lg border border-border text-primary hover:bg-accent transition cursor-pointer"
                  >
                    <span aria-hidden="true" className="material-symbols-outlined text-[14px]">edit</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* === Seção: Habilidades BNCC (Read-only, sem caixa — hierarquia por conteúdo) === */}
          <section aria-label="Habilidades BNCC vinculadas" className="px-1 py-2">
            <h2 className="font-bold text-sm text-primary mb-3 flex items-center gap-2">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">menu_book</span>
              Habilidades BNCC
            </h2>
            {(editPlanData.habilidades || []).length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma habilidade vinculada a este plano.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(editPlanData.habilidades || []).map((h, idx) => (
                  <div key={idx} className="inline-flex items-center gap-1.5 bg-accent border border-border rounded-full px-3 py-1.5">
                    <span className="text-xs font-bold text-primary font-mono">{h.codigo || h}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Botão Salvar no final */}
          <div className="flex justify-end gap-3 pb-8">
            <button
              onClick={() => { setEditPlanData(null); setCurrentView('lesson_plan'); }}
              className="px-5 py-3 rounded-full border border-border text-sm font-semibold text-foreground hover:bg-muted transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleSaveFullEdit}
              className="px-6 py-3 rounded-full bg-primary text-primary-foreground text-sm font-bold transition hover:brightness-110 flex items-center gap-2 cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">save</span>
              Salvar Alterações
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
