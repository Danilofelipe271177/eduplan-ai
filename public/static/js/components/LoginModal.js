"use strict";

// ============================================================
// MODAL: LOGIN (JWT) — Twitter/X
// ============================================================
window.LoginModal = function LoginModal({
  isLoginModalOpen,
  setIsLoginModalOpen,
  onLoginSuccess,
  showNotification
}) {
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  if (!isLoginModalOpen) return null;
  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const data = await window.EduAuth.login(username.trim(), password);
      setPassword('');
      setIsLoading(false);
      setIsLoginModalOpen(false);
      showNotification && showNotification('Login efetuado como ' + data.username + '. Tente a ação novamente.');
      onLoginSuccess && onLoginSuccess(data.username);
    } catch (err) {
      setIsLoading(false);
      setError(err.message || 'Falha no login.');
    }
  };
  const inputClass = 'w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent';
  return /*#__PURE__*/React.createElement(window.ModalBase, {
    onClose: () => setIsLoginModalOpen(false),
    size: "md",
    labelledBy: "login-title"
  }, /*#__PURE__*/React.createElement("form", {
    onSubmit: handleSubmit
  }, /*#__PURE__*/React.createElement("div", {
    className: "px-6 pt-6 pb-4 border-b border-border"
  }, /*#__PURE__*/React.createElement("div", {
    className: "flex items-center gap-3"
  }, /*#__PURE__*/React.createElement("div", {
    className: "w-10 h-10 rounded-full bg-accent text-primary flex items-center justify-center"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[20px]",
    "data-icon": "lock"
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    id: "login-title",
    className: "font-extrabold text-lg text-foreground leading-tight"
  }, "Entrar"), /*#__PURE__*/React.createElement("p", {
    className: "text-xs text-muted-foreground"
  }, "Recursos de IA exigem autentica\xE7\xE3o")))), /*#__PURE__*/React.createElement("div", {
    className: "p-6 space-y-4"
  }, error && /*#__PURE__*/React.createElement("div", {
    className: "p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-xs font-semibold text-destructive",
    role: "alert"
  }, error), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    htmlFor: "login-username",
    className: "block font-bold text-xs text-muted-foreground mb-1.5"
  }, "Usu\xE1rio"), /*#__PURE__*/React.createElement("input", {
    id: "login-username",
    type: "text",
    autoComplete: "username",
    value: username,
    onChange: e => setUsername(e.target.value),
    className: inputClass
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("label", {
    htmlFor: "login-password",
    className: "block font-bold text-xs text-muted-foreground mb-1.5"
  }, "Senha"), /*#__PURE__*/React.createElement("input", {
    id: "login-password",
    type: "password",
    autoComplete: "current-password",
    value: password,
    onChange: e => setPassword(e.target.value),
    className: inputClass
  }))), /*#__PURE__*/React.createElement("div", {
    className: "px-6 pb-6 flex items-center justify-end gap-3"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: () => setIsLoginModalOpen(false),
    className: "px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer"
  }, "Cancelar"), /*#__PURE__*/React.createElement("button", {
    type: "submit",
    disabled: isLoading || !username.trim() || !password,
    className: "px-5 py-2.5 rounded-full bg-primary hover:brightness-95 disabled:opacity-50 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer"
  }, /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    className: "app-icon text-[16px]",
    "data-icon": "sign-in"
  }), isLoading ? 'Entrando...' : 'Entrar'))));
};
