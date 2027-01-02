"use strict";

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
  const iniciais = nome.split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0].toUpperCase()).join('');
  const linha = (rotulo, valor) => /*#__PURE__*/React.createElement("div", {
    className: "flex items-start justify-between gap-4 py-3 border-b border-border last:border-b-0"
  }, /*#__PURE__*/React.createElement("dt", {
    className: "text-xs font-bold text-muted-foreground uppercase tracking-wide pt-0.5"
  }, rotulo), /*#__PURE__*/React.createElement("dd", {
    className: "text-sm font-semibold text-foreground text-right break-all"
  }, valor));
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: onClose,
    size: "md",
    labelledBy: "perfil-title"
  }, /*#__PURE__*/React.createElement("div", {
    className: "nb-modal__cover"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon nb-modal__cover-icon",
    "data-icon": "user-circle"
  }), /*#__PURE__*/React.createElement("div", {
    className: "nb-modal__cover-text"
  }, /*#__PURE__*/React.createElement("p", {
    className: "nb-modal__eyebrow"
  }, "Conta DocenteIA"), /*#__PURE__*/React.createElement("h2", {
    id: "perfil-title",
    className: "nb-modal__title"
  }, "Meu perfil")), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClose,
    className: "nb-modal__close",
    "aria-label": "Fechar di\xE1logo"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon",
    "data-icon": "x"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "p-6"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-4"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "flex items-center justify-center w-14 h-14 rounded-full bg-primary text-primary-foreground text-lg font-extrabold shrink-0"
  }, iniciais || '?'), /*#__PURE__*/React.createElement("div", {
    className: "min-w-0"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-base font-extrabold text-foreground leading-tight break-words"
  }, nome), /*#__PURE__*/React.createElement("p", {
    className: "text-sm text-muted-foreground break-all"
  }, usuario.email))), /*#__PURE__*/React.createElement("dl", {
    className: "mt-5"
  }, linha('Nome', nome), linha('E-mail institucional', usuario.email), linha('Papel', papel)), window.SyncStatusIndicator && syncEstado && /*#__PURE__*/React.createElement("div", {
    className: "mt-4"
  }, /*#__PURE__*/React.createElement(window.SyncStatusIndicator, {
    syncEstado: syncEstado,
    variant: "sidebar"
  })), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground leading-relaxed mt-4"
  }, "Seus planos, turmas e di\xE1rio ficam salvos na sua conta e s\xF3 voc\xEA os visualiza, exceto plano que voc\xEA compartilhar. Para corrigir nome ou e-mail, fale com o NATE \u2014 esses dados v\xEAm do cadastro institucional."), /*#__PURE__*/React.createElement("div", {
    className: "mt-5 rounded-xl border border-border p-4"
  }, /*#__PURE__*/React.createElement("h3", {
    className: "text-sm font-extrabold text-foreground"
  }, "Privacidade e meus dados"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground leading-relaxed mt-1"
  }, "Leia o aviso de privacidade do piloto ou baixe um arquivo JSON com sua conta, planos, turmas, di\xE1rio, compartilhamentos e coment\xE1rios."), /*#__PURE__*/React.createElement("div", {
    className: "flex flex-wrap gap-2 mt-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setAvisoPrivacidadeAberto(true),
    className: "px-4 py-2 rounded-full border border-border font-bold text-sm cursor-pointer"
  }, "Aviso de privacidade"), onExportarDados && /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: exportando,
    onClick: async () => {
      setExportando(true);
      setErroExportacao('');
      try {
        await onExportarDados();
      } catch (e) {
        setErroExportacao(e.message || 'Não foi possível exportar agora.');
      }
      setExportando(false);
    },
    className: "px-4 py-2 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm cursor-pointer disabled:opacity-50"
  }, exportando ? 'Exportando…' : 'Exportar meus dados (JSON)')), erroExportacao && /*#__PURE__*/React.createElement("p", {
    role: "alert",
    className: "text-sm text-red-700 mt-2"
  }, erroExportacao))), onExcluirConta && /*#__PURE__*/React.createElement("div", {
    className: "px-6 pb-2"
  }, !confirmandoExclusao ? /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setConfirmandoExclusao(true),
    className: "text-sm font-bold text-red-600 underline cursor-pointer"
  }, "Excluir minha conta") : /*#__PURE__*/React.createElement("div", {
    className: "rounded-xl border border-red-200 bg-red-50 p-4"
  }, /*#__PURE__*/React.createElement("p", {
    className: "text-sm font-bold text-red-700"
  }, "Excluir a conta apaga seus planos, turmas e di\xE1rio da base da DocenteIA e encerra a conta. Planos compartilhados por voc\xEA somem tamb\xE9m para os convidados. Exporte antes o que quiser guardar. C\xF3pias de seguran\xE7a e hist\xF3rico de vers\xF5es da planilha podem reter o conte\xFAdo at\xE9 o expurgo, em prazo formal ainda a definir pela institui\xE7\xE3o \u2014 a exclus\xE3o aqui n\xE3o apaga backups no mesmo instante."), /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold mt-3",
    htmlFor: "confirmar-excluir-conta"
  }, "Digite EXCLUIR para confirmar"), /*#__PURE__*/React.createElement("input", {
    id: "confirmar-excluir-conta",
    type: "text",
    value: confirmacaoExclusao,
    onChange: e => setConfirmacaoExclusao(e.target.value),
    autoComplete: "off",
    className: "mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
  }), /*#__PURE__*/React.createElement("label", {
    className: "block text-xs font-bold mt-3",
    htmlFor: "senha-excluir-conta"
  }, "Confirme com sua senha"), /*#__PURE__*/React.createElement("input", {
    id: "senha-excluir-conta",
    type: "password",
    value: senhaExclusao,
    onChange: e => setSenhaExclusao(e.target.value),
    className: "mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm"
  }), erroExclusao && /*#__PURE__*/React.createElement("p", {
    role: "alert",
    className: "text-sm text-red-700 mt-2"
  }, erroExclusao), /*#__PURE__*/React.createElement("div", {
    className: "flex gap-2 mt-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: excluindo || !senhaExclusao || confirmacaoExclusao.trim().toUpperCase() !== 'EXCLUIR',
    onClick: async () => {
      setExcluindo(true);
      setErroExclusao('');
      try {
        await onExcluirConta(senhaExclusao);
      } catch (e) {
        setErroExclusao(e.message || 'Não foi possível excluir.');
        setExcluindo(false);
      }
    },
    className: "px-4 py-2 rounded-full bg-red-600 text-white font-bold text-sm cursor-pointer disabled:opacity-50"
  }, excluindo ? 'Excluindo…' : 'Excluir conta definitivamente'), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setConfirmandoExclusao(false),
    className: "px-4 py-2 rounded-full border border-border font-bold text-sm cursor-pointer"
  }, "Cancelar")))), /*#__PURE__*/React.createElement("div", {
    className: "px-6 pb-6 flex flex-wrap items-center justify-between gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onLogout,
    className: "px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer flex items-center gap-1.5"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "sign-out"
  }), "Sair da conta"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onTrocarSenha,
    className: "px-5 py-2.5 rounded-full bg-primary hover:brightness-95 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "lock"
  }), "Trocar senha")), window.PrivacidadeModal && /*#__PURE__*/React.createElement(window.PrivacidadeModal, {
    isOpen: avisoPrivacidadeAberto,
    onClose: () => setAvisoPrivacidadeAberto(false)
  }));
};
