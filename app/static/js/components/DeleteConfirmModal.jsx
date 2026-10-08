// ============================================================
// MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE PLANO DE AULA
// ============================================================
window.DeleteConfirmModal = function DeleteConfirmModal({
  deleteConfirmPlan,
  setDeleteConfirmPlan,
  setSavedPlans,
  showNotification
}) {
  if (!deleteConfirmPlan) return null;

  return (
    <window.ModalBase onClose={() => setDeleteConfirmPlan(null)} size="md" labelledBy="delete-plan-title">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center flex-shrink-0">
            <span aria-hidden="true" className="material-symbols-outlined text-[24px]">delete_forever</span>
          </div>
          <div>
            <h3 id="delete-plan-title" className="font-extrabold text-lg text-foreground leading-tight">
              Excluir Plano de Aula?
            </h3>
            <p className="text-xs text-muted-foreground">Esta ação não poderá ser desfeita</p>
          </div>
        </div>

        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
          Você tem certeza de que deseja excluir permanentemente o plano de aula <strong className="text-foreground">"{deleteConfirmPlan.tema}"</strong>?
        </p>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteConfirmPlan(null)}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={async () => {
              const planId = deleteConfirmPlan.id;

              // Ottimista: remove da lista imediatamente (also triggers useEffect[savedPlans] -> IDB + localStorage sync)
              setSavedPlans(prev => prev.filter(p => p.id !== planId));
              setDeleteConfirmPlan(null);
              showNotification('Excluindo plano...');

              // Exclusão explícita no IndexedDB (complementar ao setSavedPlans + useEffect)
              try {
                await EduPlanDB.delete('plans', planId);
              } catch (dbError) {
                console.warn('[DeleteConfirmModal] Erro ao deletar do IndexedDB:', dbError);
              }

              // Exclusão no backend com retry simples (1 tentativa)
              let backendSuccess = false;
              for (let attempt = 0; attempt < 2; attempt++) {
                try {
                  const response = await fetch(`/api/plans/${planId}`, {
                    method: 'DELETE',
                    headers: {
                      'Content-Type': 'application/json',
                    },
                    credentials: 'include',
                  });
                  if (response.ok) {
                    backendSuccess = true;
                    break;
                  }
                  const errorData = await response.json();
                  throw new Error(errorData.detail || 'Erro ao excluir plano');
                } catch (fetchError) {
                  if (attempt === 0) {
                    // Pausa curta antes de retry
                    await new Promise(r => setTimeout(r, 500));
                  }
                }
              }

              // Toast final: sucesso ou aviso (backend falhou, mas UI já foi otimisticamente atualizada)
              if (backendSuccess) {
                showNotification('Plano de aula excluído com sucesso!');
              } else {
                showNotification('Plano excluído localmente. Sincronização pendente.');
              }
            }}
            className="px-5 py-2.5 rounded-full bg-destructive hover:brightness-95 text-white font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">delete</span>
            Sim, Excluir Plano
          </button>
        </div>
      </div>
    </window.ModalBase>
  );
};