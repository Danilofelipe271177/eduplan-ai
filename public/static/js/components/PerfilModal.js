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
  }, "Seus planos, turmas e di\xE1rio ficam salvos na sua conta e s\xF3 voc\xEA os visualiza. Para corrigir nome ou e-mail, fale com o NATE \u2014 esses dados v\xEAm do cadastro institucional.")), /*#__PURE__*/React.createElement("div", {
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
  }), "Trocar senha")));
};
