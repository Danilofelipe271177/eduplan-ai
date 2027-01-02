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
  onLogout,
  onExcluirConta,
  onExportarDados
}) {
  const [confirmandoExclusao, setConfirmandoExclusao] = React.useState(false);
  const [senhaExclusao, setSenhaExclusao] = React.useState('');
  const [excluindo, setExcluindo] = React.useState(false);
  const [erroExclusao, setErroExclusao] = React.useState('');
  const [confirmacaoExclusao, setConfirmacaoExclusao] = React.useState('');
  const [avisoPrivacidadeAberto, setAvisoPrivacidadeAberto] = React.useState(false);
  const [exportando, setExportando] = React.useState(false);
  const [erroExportacao, setErroExportacao] = React.useState('');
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
          Seus planos, turmas e diário ficam salvos na sua conta e só você os visualiza,
          exceto plano que você compartilhar. Para corrigir nome ou e-mail, fale com o
          NATE — esses dados vêm do cadastro institucional.
        </p>

        <div className="mt-5 rounded-xl border border-border p-4">
          <h3 className="text-sm font-extrabold text-foreground">Privacidade e meus dados</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            Leia o aviso de privacidade do piloto ou baixe um arquivo JSON com sua
            conta, planos, turmas, diário, compartilhamentos e comentários.
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" onClick={() => setAvisoPrivacidadeAberto(true)}
              className="px-4 py-2 rounded-full border border-border font-bold text-sm cursor-pointer">
              Aviso de privacidade
            </button>
            {onExportarDados && (
              <button type="button" disabled={exportando}
                onClick={async () => {
                  setExportando(true); setErroExportacao('');
                  try { await onExportarDados(); }
                  catch (e) { setErroExportacao(e.message || 'Não foi possível exportar agora.'); }
                  setExportando(false);
                }}
                className="px-4 py-2 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm cursor-pointer disabled:opacity-50">
                {exportando ? 'Exportando…' : 'Exportar meus dados (JSON)'}
              </button>
            )}
          </div>
          {erroExportacao && <p role="alert" className="text-sm text-red-700 mt-2">{erroExportacao}</p>}
        </div>
      </div>

      {onExcluirConta && (
        <div className="px-6 pb-2">
          {!confirmandoExclusao ? (
            <button type="button" onClick={() => setConfirmandoExclusao(true)}
              className="text-sm font-bold text-red-600 underline cursor-pointer">
              Excluir minha conta
            </button>
          ) : (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-bold text-red-700">Excluir a conta apaga seus planos, turmas e diário da base da DocenteIA e encerra a conta. Planos compartilhados por você somem também para os convidados. Exporte antes o que quiser guardar. Cópias de segurança e histórico de versões da planilha podem reter o conteúdo até o expurgo, em prazo formal ainda a definir pela instituição — a exclusão aqui não apaga backups no mesmo instante.</p>
              <label className="block text-xs font-bold mt-3" htmlFor="confirmar-excluir-conta">Digite EXCLUIR para confirmar</label>
              <input id="confirmar-excluir-conta" type="text" value={confirmacaoExclusao}
                onChange={(e) => setConfirmacaoExclusao(e.target.value)}
                autoComplete="off"
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm" />
              <label className="block text-xs font-bold mt-3" htmlFor="senha-excluir-conta">Confirme com sua senha</label>
              <input id="senha-excluir-conta" type="password" value={senhaExclusao}
                onChange={(e) => setSenhaExclusao(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm" />
              {erroExclusao && <p role="alert" className="text-sm text-red-700 mt-2">{erroExclusao}</p>}
              <div className="flex gap-2 mt-3">
                <button type="button" disabled={excluindo || !senhaExclusao || confirmacaoExclusao.trim().toUpperCase() !== 'EXCLUIR'}
                  onClick={async () => {
                    setExcluindo(true); setErroExclusao('');
                    try { await onExcluirConta(senhaExclusao); }
                    catch (e) { setErroExclusao(e.message || 'Não foi possível excluir.'); setExcluindo(false); }
                  }}
                  className="px-4 py-2 rounded-full bg-red-600 text-white font-bold text-sm cursor-pointer disabled:opacity-50">
                  {excluindo ? 'Excluindo…' : 'Excluir conta definitivamente'}
                </button>
                <button type="button" onClick={() => setConfirmandoExclusao(false)}
                  className="px-4 py-2 rounded-full border border-border font-bold text-sm cursor-pointer">
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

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
      {window.PrivacidadeModal && (
        <window.PrivacidadeModal
          isOpen={avisoPrivacidadeAberto}
          onClose={() => setAvisoPrivacidadeAberto(false)}
        />
      )}
    </window.ModalBase>
  );
};
