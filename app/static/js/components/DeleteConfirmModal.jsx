// ============================================================
// MODAL DE CONFIRMAÇÃO DE EXCLUSÃO — Twitter/X
// ============================================================
window.DeleteConfirmModal = function DeleteConfirmModal({
  deleteConfirmPlan,
  setDeleteConfirmPlan,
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
              setDeleteConfirmPlan(null);
              showNotification('Excluindo plano...', { status: 'info' });
              try {
                const response = await fetch(`/api/plans/${deleteConfirmPlan.id}`, {
                  method: 'DELETE',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  credentials: 'include',
                });
                if (!response.ok) {
                  const errorData = await response.json();
                  throw new Error(errorData.detail || 'Erro ao excluir plano');
                }
                const result = await response.json();
 showNotification('Plano de aula excluído com sucesso!', { status: 'success' });
              } catch (error: any) {
                showNotification(error.message || 'Erro ao excluir plano', { status: 'error' });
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
