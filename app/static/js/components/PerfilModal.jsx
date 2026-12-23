// ============================================================
// PERFIL DO PROFESSOR — modal aberto ao clicar no nome na
// sidebar (desktop) ou no avatar da topbar (mobile).
// Mostra só dados reais da conta/sessão (nome, e-mail
// institucional e papel vindos da ponte Sheets) — sem campo
// inventado e sem edição, porque a conta ainda não tem dados
// editáveis. Ações: trocar senha (fluxo de recuperação por
// código já existente) e sair da conta. Design azul do app.
// ============================================================
window.PerfilModal = function PerfilModal({
  isOpen,
  onClose,
  usuario,
  syncEstado,
  onTrocarSenha,
  onLogout
}) {
  if (!isOpen || !usuario) return null;

  const nome = usuario.nome || usuario.email || 'Professor';
  const papelRotulos = {
    professor: 'Professor',
    coordenador: 'Coordenador',
    administrador: 'Administrador',
    admin: 'Administrador'
  };
  const papel = papelRotulos[String(usuario.papel || '').toLowerCase()] || usuario.papel || 'Professor';
  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');

  const linha = (rotulo, valor) => (
    <div className="flex items-start justify-between gap-4 py-3 border-b border-border last:border-b-0">
      <dt className="text-xs font-bold text-muted-foreground uppercase tracking-wide pt-0.5">{rotulo}</dt>
      <dd className="text-sm font-semibold text-foreground text-right break-all">{valor}</dd>
    </div>
  );

  return (
    <window.ModalBase onClose={onClose} size="md" labelledBy="perfil-title">
      <div className="nb-modal__cover">
        <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="user-circle" />
        <div className="nb-modal__cover-text">
          <p className="nb-modal__eyebrow">Conta DocenteIA</p>
          <h2 id="perfil-title" className="nb-modal__title">Meu perfil</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="nb-modal__close"
          aria-label="Fechar diálogo"
        >
          <span aria-hidden="true" className="app-icon" data-icon="x" />
        </button>
      </div>

      <div className="p-6">
        <div className="flex items-center gap-4">
          <span
            aria-hidden="true"
            className="flex items-center justify-center w-14 h-14 rounded-full bg-primary text-primary-foreground text-lg font-extrabold shrink-0"
          >
            {iniciais || '?'}
          </span>
          <div className="min-w-0">
            <p className="text-base font-extrabold text-foreground leading-tight break-words">{nome}</p>
            <p className="text-sm text-muted-foreground break-all">{usuario.email}</p>
          </div>
        </div>

        <dl className="mt-5">
          {linha('Nome', nome)}
          {linha('E-mail institucional', usuario.email)}
          {linha('Papel', papel)}
        </dl>

        {window.SyncStatusIndicator && syncEstado && (
          <div className="mt-4">
            <window.SyncStatusIndicator syncEstado={syncEstado} variant="sidebar" />
          </div>
        )}

        <p className="text-xs text-muted-foreground leading-relaxed mt-4">
          Seus planos, turmas e diário ficam salvos na sua conta e só você os visualiza.
          Para corrigir nome ou e-mail, fale com o NATE — esses dados vêm do cadastro institucional.
        </p>
      </div>

      <div className="px-6 pb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onLogout}
          className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer flex items-center gap-1.5"
        >
          <span aria-hidden="true" className="app-icon text-[16px]" data-icon="sign-out" />
          Sair da conta
        </button>
        <button
          type="button"
          onClick={onTrocarSenha}
          className="px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
        >
          <span aria-hidden="true" className="app-icon text-[16px]" data-icon="lock" />
          Trocar senha
        </button>
      </div>
    </window.ModalBase>
  );
};
