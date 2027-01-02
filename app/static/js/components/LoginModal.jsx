// ============================================================
// CONTA DOCENTEIA — Entrar / Criar conta / Confirmar código /
// Esqueci minha senha / Redefinir senha (Fase 1, 2026-12-23)
// Liga na ponte Apps Script via window.DocenteConta. Substitui o
// login antigo de IA (EDUPLAN_AUTH_USERS). Design azul do app:
// cabeçalho em degradê claro, chip de ícone azul, primário pill.
// ============================================================
window.LoginModal = function LoginModal({
  isLoginModalOpen,
  setIsLoginModalOpen,
  onLoginSuccess,
  showNotification,
  telaInicial,
  emailInicial
}) {
  const [tela, setTela] = React.useState('entrar');
  const [nome, setNome] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [senha, setSenha] = React.useState('');
  const [senha2, setSenha2] = React.useState('');
  const [codigo, setCodigo] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [errorField, setErrorField] = React.useState('');
  const resumoErroRef = React.useRef(null);
  const [aviso, setAviso] = React.useState('');
  const [reenvioEm, setReenvioEm] = React.useState(0);
  // Ciência do aviso de privacidade (LGPD): checkbox obrigatório
  // no cadastro, com o aviso completo a um toque. É ciência, não
  // consentimento genérico/base legal.
  const [cienciaPrivacidade, setCienciaPrivacidade] = React.useState(false);
  const [avisoPrivacidadeAberto, setAvisoPrivacidadeAberto] = React.useState(false);

  React.useEffect(() => {
    if (!isLoginModalOpen) return;
    setTela(['cadastrar', 'recuperar'].indexOf(telaInicial) !== -1 ? telaInicial : 'entrar');
    if (emailInicial) setEmail(emailInicial);
    setError(''); setErrorField('');
    setAviso('');
    setSenha('');
    setSenha2('');
    setCodigo('');
  }, [isLoginModalOpen, telaInicial, emailInicial]);

  React.useEffect(() => {
    if (error && resumoErroRef.current) resumoErroRef.current.focus();
  }, [error]);

  React.useEffect(() => {
    if (reenvioEm <= 0) return;
    const t = setTimeout(() => setReenvioEm(reenvioEm - 1), 1000);
    return () => clearTimeout(t);
  }, [reenvioEm]);

  if (!isLoginModalOpen) return null;

  const conta = window.DocenteConta;
  const emailOk = conta ? conta.emailInstitucionalValido(email) : false;

  const irPara = (nova) => {
    setTela(nova);
    setError(''); setErrorField('');
    setAviso('');
    setSenha('');
    setSenha2('');
    setCodigo('');
  };

  const concluirEntrada = (usuario) => {
    setSenha('');
    setSenha2('');
    setCodigo('');
    setIsLoading(false);
    setIsLoginModalOpen(false);
    showNotification && showNotification(
      'Olá, ' + ((usuario && usuario.nome) || 'professor') + '! Conta conectada.'
    );
    onLoginSuccess && onLoginSuccess(usuario);
  };

  const mostrarErro = (mensagem, campo) => {
    setError(mensagem);
    setErrorField(campo || '');
  };

  const falhar = (err) => {
    setIsLoading(false);
    const campoPorTela = { entrar: 'conta-senha', cadastrar: 'conta-email', confirmar: 'conta-codigo', recuperar: 'conta-email', redefinir: 'conta-codigo' };
    mostrarErro((err && err.message) || 'Não foi possível concluir. Tente novamente.', campoPorTela[tela] || 'conta-email');
  };

  const validarEmail = () => {
    if (!emailOk) {
      mostrarErro('Use seu e-mail institucional @educar.rn.gov.br.', 'conta-email');
      return false;
    }
    return true;
  };

  const handleEntrar = async (e) => {
    e.preventDefault();
    setError(''); setErrorField('');
    setAviso('');
    if (!validarEmail()) return;
    setIsLoading(true);
    try {
      const data = await conta.login(email, senha);
      concluirEntrada(data.usuario);
    } catch (err) { falhar(err); }
  };

  const handleCadastrar = async (e) => {
    e.preventDefault();
    setError(''); setErrorField('');
    setAviso('');
    if (!cienciaPrivacidade) { mostrarErro('Leia o aviso de privacidade e marque a ciência para criar a conta.', 'conta-ciencia'); return; }
    if (!nome.trim()) { mostrarErro('Informe seu nome.', 'conta-nome'); return; }
    if (!validarEmail()) return;
    if (senha.length < 10) { mostrarErro('A senha precisa de pelo menos 10 caracteres.', 'conta-senha-nova'); return; }
    if (senha !== senha2) { mostrarErro('As senhas não conferem.', 'conta-senha2'); return; }
    setIsLoading(true);
    try {
      const data = await conta.cadastrar(nome, email, senha, {
        versao: window.PRIVACIDADE_VERSAO || '1.0',
        data: new Date().toISOString()
      });
      setIsLoading(false);
      setSenha('');
      setSenha2('');
      setTela('confirmar');
      setAviso(data.mensagem || 'Enviamos um código de 6 dígitos para o seu e-mail institucional.');
      setReenvioEm(60);
    } catch (err) { falhar(err); }
  };

  const handleConfirmar = async (e) => {
    e.preventDefault();
    setError(''); setErrorField('');
    if (!/^\d{6}$/.test(codigo.trim())) { mostrarErro('Digite o código de 6 dígitos.', 'conta-codigo'); return; }
    setIsLoading(true);
    try {
      const data = await conta.confirmar(email, codigo);
      concluirEntrada(data.usuario);
    } catch (err) { falhar(err); }
  };

  const handleRecuperar = async (e) => {
    e.preventDefault();
    setError(''); setErrorField('');
    setAviso('');
    if (!validarEmail()) return;
    setIsLoading(true);
    try {
      const data = await conta.recuperar(email);
      setIsLoading(false);
      setTela('redefinir');
      setAviso(data.mensagem || 'Se o e-mail estiver cadastrado, enviamos um código de 6 dígitos.');
      setReenvioEm(60);
    } catch (err) { falhar(err); }
  };

  const handleRedefinir = async (e) => {
    e.preventDefault();
    setError(''); setErrorField('');
    if (!/^\d{6}$/.test(codigo.trim())) { setError('Digite o código de 6 dígitos.'); return; }
    if (senha.length < 10) { mostrarErro('A nova senha precisa de pelo menos 10 caracteres.', 'conta-senha-redef'); return; }
    if (senha !== senha2) { mostrarErro('As senhas não conferem.', 'conta-senha2-redef'); return; }
    setIsLoading(true);
    try {
      const data = await conta.redefinir(email, codigo, senha);
      setIsLoading(false);
      setSenha('');
      setSenha2('');
      setCodigo('');
      setTela('entrar');
      setAviso(data.mensagem || 'Senha alterada. Entre com a nova senha.');
    } catch (err) { falhar(err); }
  };

  const handleReenviar = async (tipo) => {
    if (reenvioEm > 0 || isLoading) return;
    setError(''); setErrorField('');
    try {
      const data = await conta.reenviarCodigo(email, tipo);
      setAviso(data.mensagem || 'Se o e-mail puder ser usado, enviamos um novo código.');
      setReenvioEm(60);
    } catch (err) { falhar(err); }
  };

  const inputClass =
    'w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent';
  const labelClass = 'block font-bold text-xs text-muted-foreground mb-1.5';
  const primarioClass =
    'px-5 py-2.5 rounded-full bg-primary hover:brightness-95 disabled:opacity-50 text-primary-foreground font-bold text-sm transition flex items-center gap-1.5 cursor-pointer';
  const linkClass =
    'text-sm font-bold text-primary hover:underline cursor-pointer bg-transparent border-0 p-0';

  const titulos = {
    entrar: ['Conta DocenteIA', 'Entrar'],
    cadastrar: ['Conta DocenteIA', 'Criar conta'],
    confirmar: ['Conta DocenteIA', 'Confirmar código'],
    recuperar: ['Conta DocenteIA', 'Esqueci minha senha'],
    redefinir: ['Conta DocenteIA', 'Redefinir senha']
  };
  const [eyebrow, titulo] = titulos[tela] || titulos.entrar;

  const campoEmail = (
    <div>
      <label htmlFor="conta-email" className={labelClass}>E-mail institucional</label>
      <input
        id="conta-email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="seu.nome@educar.rn.gov.br"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={inputClass}
        aria-invalid={(email.length > 3 && !emailOk) || errorField === 'conta-email' ? 'true' : undefined}
        aria-describedby={errorField === 'conta-email' ? 'conta-erro-resumo' : undefined}
      />
      {email.length > 3 && !emailOk && (
        <p className="text-xs text-destructive font-semibold mt-1.5">
          Use seu e-mail institucional @educar.rn.gov.br.
        </p>
      )}
    </div>
  );

  const campoCodigo = (
    <div>
      <label htmlFor="conta-codigo" className={labelClass}>Código de 6 dígitos</label>
      <input
        id="conta-codigo"
        type="text"
        autoComplete="one-time-code"
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
        placeholder="000000"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className={inputClass + ' text-center text-lg font-bold tracking-[0.4em]'}
      />
      <p className="text-xs text-muted-foreground mt-1.5">
        Enviado para {email || 'seu e-mail institucional'}. Confira também spam/lixo eletrônico.
      </p>
    </div>
  );

  const botaoReenviar = (tipo) => (
    <button
      type="button"
      onClick={() => handleReenviar(tipo)}
      disabled={reenvioEm > 0}
      className={linkClass + ' disabled:opacity-50 disabled:no-underline'}
    >
      {reenvioEm > 0 ? 'Reenviar código em ' + reenvioEm + 's' : 'Reenviar código'}
    </button>
  );

  // Anti-phishing (auditoria 2026-12-25, pontos 12/13): o código é a
  // credencial — remetente de exibição e endereço oficial únicos, sem
  // inventar e-mail remetente. Curta para não esticar o modal.
  const notaAntiPhishing = (
    <p role="note" data-testid="nota-antiphishing"
      className="p-3 bg-accent/60 border border-border rounded-xl text-xs text-foreground leading-relaxed">
      <strong>Segurança:</strong> o código chega com remetente de exibição
      {' '}“DocenteIA — NATE”. Digite-o só no endereço oficial
      {' '}<strong>danilofelipe271177.github.io/eduplan-ai</strong>. Nunca dite
      nem compartilhe o código — a DocenteIA nunca pede senha ou código por
      WhatsApp ou telefone.
    </p>
  );

  let corpo = null;
  if (tela === 'entrar') {
    corpo = (
      <form onSubmit={handleEntrar}>
        <div className="p-6 space-y-4">
          {campoEmail}
          <div>
            <label htmlFor="conta-senha" className={labelClass}>Senha</label>
            <input
              id="conta-senha"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => irPara('recuperar')} className={linkClass}>
              Esqueci minha senha
            </button>
            <button type="button" onClick={() => irPara('cadastrar')} className={linkClass}>
              Criar conta
            </button>
          </div>
          <button type="button" onClick={() => setAvisoPrivacidadeAberto(true)} className={linkClass}>
            Aviso de privacidade
          </button>
        </div>
        <div className="px-6 pb-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => setIsLoginModalOpen(false)}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={isLoading || !emailOk || !senha} className={primarioClass}>
            <span aria-hidden="true" className="app-icon text-[16px]" data-icon="sign-in" />
            {isLoading ? 'Entrando...' : 'Entrar'}
          </button>
        </div>
      </form>
    );
  } else if (tela === 'cadastrar') {
    corpo = (
      <form onSubmit={handleCadastrar}>
        <div className="p-6 space-y-4">
          <div>
            <label htmlFor="conta-nome" className={labelClass}>Nome completo</label>
            <input
              id="conta-nome"
              type="text"
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={inputClass}
            />
          </div>
          {campoEmail}
          <div>
            <label htmlFor="conta-senha-nova" className={labelClass}>Senha (mínimo 10 caracteres)</label>
            <input
              id="conta-senha-nova"
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inputClass}
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Dica: uma frase-senha de três ou quatro palavras é mais fácil de
              lembrar e mais segura. Não reuse senha de outro site.
            </p>
          </div>
          <div>
            <label htmlFor="conta-senha2" className={labelClass}>Confirmar senha</label>
            <input
              id="conta-senha2"
              type="password"
              autoComplete="new-password"
              value={senha2}
              onChange={(e) => setSenha2(e.target.value)}
              className={inputClass}
            />
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Ao criar a conta, você recebe um código no e-mail institucional para confirmar.
            Seus dados ficam numa planilha privada administrada pelo NATE; a senha é guardada
            só como código irreversível (hash), nunca em texto puro. Não registre dados que
            identifiquem alunos nos seus planos.
          </p>
          <div className="flex items-start gap-2.5">
            <input
              id="conta-ciencia"
              type="checkbox"
              checked={cienciaPrivacidade}
              onChange={(e) => setCienciaPrivacidade(e.target.checked)}
              style={{ width: 18, height: 18, minWidth: 18, minHeight: 18, marginTop: 1, flexShrink: 0, cursor: 'pointer', accentColor: 'var(--primary, #0866ff)' }}
            />
            <label htmlFor="conta-ciencia" className="text-xs text-foreground leading-relaxed cursor-pointer">
              Li e estou ciente do{' '}
              <button type="button" onClick={(e) => { e.preventDefault(); setAvisoPrivacidadeAberto(true); }}
                className="font-bold text-primary hover:underline cursor-pointer bg-transparent border-0 p-0 text-xs">
                aviso de privacidade
              </button>
              {' '}(versão {window.PRIVACIDADE_VERSAO || '1.0'}), incluindo o que sai para a IA,
              onde os dados ficam e as definições institucionais ainda pendentes no piloto.
            </label>
          </div>
          {notaAntiPhishing}
          <button type="button" onClick={() => irPara('entrar')} className={linkClass}>
            Já tenho conta
          </button>
        </div>
        <div className="px-6 pb-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => setIsLoginModalOpen(false)}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer">
            Cancelar
          </button>
          <button type="submit"
            disabled={isLoading || !cienciaPrivacidade || !nome.trim() || !emailOk || senha.length < 10 || !senha2}
            className={primarioClass}>
            {isLoading ? 'Criando...' : 'Criar conta'}
          </button>
        </div>
      </form>
    );
  } else if (tela === 'confirmar') {
    corpo = (
      <form onSubmit={handleConfirmar}>
        <div className="p-6 space-y-4">
          {campoCodigo}
          {notaAntiPhishing}
          {botaoReenviar('confirmacao')}
        </div>
        <div className="px-6 pb-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => irPara('entrar')}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer">
            Voltar
          </button>
          <button type="submit" disabled={isLoading || codigo.length !== 6} className={primarioClass}>
            {isLoading ? 'Confirmando...' : 'Confirmar e entrar'}
          </button>
        </div>
      </form>
    );
  } else if (tela === 'recuperar') {
    corpo = (
      <form onSubmit={handleRecuperar}>
        <div className="p-6 space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Informe seu e-mail institucional e enviamos um código para você definir uma nova senha.
          </p>
          {campoEmail}
          <button type="button" onClick={() => irPara('entrar')} className={linkClass}>
            Voltar para entrar
          </button>
        </div>
        <div className="px-6 pb-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => setIsLoginModalOpen(false)}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer">
            Cancelar
          </button>
          <button type="submit" disabled={isLoading || !emailOk} className={primarioClass}>
            {isLoading ? 'Enviando...' : 'Enviar código'}
          </button>
        </div>
      </form>
    );
  } else if (tela === 'redefinir') {
    corpo = (
      <form onSubmit={handleRedefinir}>
        <div className="p-6 space-y-4">
          {campoCodigo}
          {notaAntiPhishing}
          <div>
            <label htmlFor="conta-senha-redef" className={labelClass}>Nova senha (mínimo 10 caracteres)</label>
            <input
              id="conta-senha-redef"
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="conta-senha2-redef" className={labelClass}>Confirmar nova senha</label>
            <input
              id="conta-senha2-redef"
              type="password"
              autoComplete="new-password"
              value={senha2}
              onChange={(e) => setSenha2(e.target.value)}
              className={inputClass}
            />
          </div>
          {botaoReenviar('recuperacao')}
        </div>
        <div className="px-6 pb-6 flex items-center justify-end gap-3">
          <button type="button" onClick={() => irPara('entrar')}
            className="px-5 py-2.5 rounded-full border border-border text-foreground font-bold text-sm hover:bg-muted transition cursor-pointer">
            Voltar
          </button>
          <button type="submit"
            disabled={isLoading || codigo.length !== 6 || senha.length < 10 || !senha2}
            className={primarioClass}>
            {isLoading ? 'Alterando...' : 'Alterar senha'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <window.ModalBase onClose={() => setIsLoginModalOpen(false)} size="md" labelledBy="conta-title">
      <div className="nb-modal__cover">
        <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="lock" />
        <div className="nb-modal__cover-text">
          <p className="nb-modal__eyebrow">{eyebrow}</p>
          <h2 id="conta-title" className="nb-modal__title">{titulo}</h2>
        </div>
        <button
          type="button"
          onClick={() => setIsLoginModalOpen(false)}
          className="nb-modal__close"
          aria-label="Fechar diálogo"
        >
          <span aria-hidden="true" className="app-icon" data-icon="x" />
        </button>
      </div>

      {(error || aviso) && (
        <div className="px-6 pt-4">
          {error && (
            <div
              id="conta-erro-resumo"
              ref={resumoErroRef}
              tabIndex={-1}
              className="p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-xs font-semibold text-destructive focus:outline-none focus:ring-2 focus:ring-ring"
              role="alert"
              aria-labelledby="conta-erro-titulo"
            >
              <p id="conta-erro-titulo" className="font-bold">Há um problema</p>
              {errorField ? (
                <a
                  href={'#' + errorField}
                  className="underline underline-offset-2"
                  onClick={(e) => { e.preventDefault(); const el = document.getElementById(errorField); if (el) el.focus(); }}
                >
                  {error}
                </a>
              ) : error}
            </div>
          )}
          {aviso && !error && (
            <div className="p-3 bg-accent/60 border border-border rounded-xl text-xs font-semibold text-foreground" role="status">
              {aviso}
            </div>
          )}
        </div>
      )}

      {corpo}
      {window.PrivacidadeModal && (
        <window.PrivacidadeModal
          isOpen={avisoPrivacidadeAberto}
          onClose={() => setAvisoPrivacidadeAberto(false)}
        />
      )}
    </window.ModalBase>
  );
};
