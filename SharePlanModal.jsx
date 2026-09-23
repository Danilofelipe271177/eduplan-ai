// ============================================================
// MODAL: COMPARTILHAMENTO — Twitter/X
// ============================================================
window.SharePlanModal = function SharePlanModal({
  sharePlanModal,
  setSharePlanModal,
  showNotification
}) {
  if (!sharePlanModal) return null;

  return (
    <window.ModalBase onClose={() => setSharePlanModal(null)} size="lg" labelledBy="share-plan-title">
        <div className="px-6 pt-6 pb-4 border-b border-border flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">share</span>
            </div>
            <div>
              <h2 id="share-plan-title" className="font-extrabold text-lg text-foreground leading-tight">
                Compartilhar Plano de Aula
              </h2>
              <p className="text-xs text-muted-foreground">Envie para colegas ou compartilhe nas redes</p>
            </div>
          </div>
          <button
            onClick={() => setSharePlanModal(null)}
            className="text-muted-foreground hover:text-foreground p-2 rounded-full hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 bg-muted/50 rounded-2xl border border-border">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {sharePlanModal.disciplina} • {sharePlanModal.serie}
            </span>
            <h4 className="font-bold text-sm text-foreground mt-0.5 mb-1">
              {sharePlanModal.tema}
            </h4>
            <p className="text-xs text-muted-foreground">
              Duração: {sharePlanModal.duracao} • {sharePlanModal.habilidades?.length || 0} habilidade(s) BNCC
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => {
                const text = `📚 *Plano de Aula - EduPlan AI*\n\n*Tema:* ${sharePlanModal.tema}\n*Disciplina:* ${sharePlanModal.disciplina}\n*Série:* ${sharePlanModal.serie}\n*Duração:* ${sharePlanModal.duracao}\n\nGerado com IA e alinhado à BNCC no EduPlan AI!`;
                window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
              }}
              className="w-full py-3 px-4 rounded-full bg-[#00b87a] hover:brightness-95 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">chat</span>
              <span>Enviar no WhatsApp</span>
            </button>

            <button
              onClick={() => {
                const text = `PLANO DE AULA: ${sharePlanModal.tema}\nDisciplina: ${sharePlanModal.disciplina}\nSérie/Ano: ${sharePlanModal.serie}\nDuração: ${sharePlanModal.duracao}\n\nOBJETIVOS:\n${(sharePlanModal.objetivos || []).map(o => '• ' + o).join('\n')}\n\nETAPAS:\n${(sharePlanModal.etapas || []).map(e => e.titulo + ':\n' + e.descricao).join('\n\n')}\n\nEduPlan AI - Plataforma Pedagógica BNCC`;
                navigator.clipboard.writeText(text);
                showNotification('Texto completo do plano copiado para a área de transferência!');
                setSharePlanModal(null);
              }}
              className="w-full py-3 px-4 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">content_copy</span>
              <span>Copiar Texto Completo</span>
            </button>
          </div>

          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              showNotification('Link da aplicação copiado com sucesso!');
              setSharePlanModal(null);
            }}
            className="w-full py-2.5 px-4 rounded-full border border-border hover:bg-muted text-foreground font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">link</span>
            <span>Copiar Link do EduPlan AI</span>
          </button>
        </div>
    </window.ModalBase>
  );
};
