// ============================================================
// CONTA DOCENTEIA — cliente da ponte Apps Script (Sheets)
// Fase 1 (2026-12-23): cadastro/login/recuperação com e-mail
// institucional @educar.rn.gov.br + senha. A URL da ponte não é
// segredo (a segurança está na sessão validada no script);
// troque aqui se a ponte for republicada em outro endereço.
// Nunca logar senha, código ou token.
// ============================================================
(function () {
  var PONTE_URL_PADRAO =
    'https://script.google.com/macros/s/AKfycbzM2x6pxSN39ZFBiMHCFEEDqVHU98n04ejCN1ow6kSsoMpfUBCIpjbfyicw2ClYgUaVgA/exec';
  var DOMINIO = 'educar.rn.gov.br';
  var TOKEN_KEY = 'docenteia_conta_token';
  var USUARIO_KEY = 'docenteia_conta_usuario';
  var TIMEOUT_MS = 60000; // ponte leva ~0,5–15 s (hash de senha é proposital)

  function ponteUrl() {
    try {
      var url = localStorage.getItem('docenteia_ponte_url') || '';
      // Override local só para o domínio oficial do Apps Script:
      // página/clone não redireciona a conta para servidor falso.
      return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)
        ? url : PONTE_URL_PADRAO;
    } catch (e) {
      return PONTE_URL_PADRAO;
    }
  }

  function normalizarEmail(email) {
    var e = String(email || '').trim().toLowerCase();
    var partes = e.split('@');
    if (partes.length !== 2) return e;
    return partes[0].split('+')[0] + '@' + partes[1];
  }

  function emailInstitucionalValido(email) {
    var e = String(email || '').trim().toLowerCase();
    return /^[^\s@]+@educar\.rn\.gov\.br$/.test(e);
  }

  function erroAmigavel(codigo, mensagem) {
    if (mensagem) return mensagem;
    var mapa = {
      email_invalido: 'Use seu e-mail institucional @' + DOMINIO + '.',
      senha_fraca: 'A senha precisa de pelo menos 10 caracteres e não pode ser óbvia ou comum.',
      nome_obrigatorio: 'Informe seu nome.',
      codigo_invalido: 'Código inválido ou expirado. Confira e tente de novo.',
      credenciais_invalidas: 'E-mail ou senha incorretos.',
      bloqueado_temporariamente: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
      sessao_invalida: 'Sua sessão expirou. Entre novamente.',
      sem_permissao: 'Você não tem permissão para fazer isso neste plano.',
      nao_autorizado: 'Esta área é só para a administração do piloto.',
      nao_encontrado: 'Plano não encontrado ou sem acesso.',
      nivel_invalido: 'Escolha um nível de acesso válido.',
      // Ponte antiga (antes do compartilhamento): degrada com explicação,
      // nunca com erro genérico — falta atualizar o script-ponte.
      acao_desconhecida: 'O compartilhamento ainda não foi ativado no servidor. ' +
        'É preciso atualizar o script-ponte (nova versão) para liberar.',
      payload_muito_grande: 'Dados grandes demais para enviar.',
      erro_interno: 'Algo falhou no servidor da conta. Tente novamente em instantes.'
    };
    return mapa[codigo] || 'Não foi possível concluir. Tente novamente.';
  }

  // POST text/plain: evita preflight CORS no Apps Script.
  function chamar(acao, dados) {
    var corpo = Object.assign({ acao: acao }, dados || {});
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller
      ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS)
      : null;
    return fetch(ponteUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(corpo),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!data || typeof data.ok !== 'boolean') {
            throw new Error('Resposta inesperada do servidor da conta. Tente novamente.');
          }
          if (!data.ok) {
            var err = new Error(erroAmigavel(data.erro, data.mensagem));
            err.codigo = data.erro || '';
            throw err;
          }
          return data;
        });
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') {
          throw new Error('Tempo esgotado ao falar com o servidor da conta. Verifique a internet e tente de novo.');
        }
        if (e && e.codigo !== undefined && e.message) throw e;
        if (e && /inesperada/.test(e.message || '')) throw e;
        throw new Error('Sem conexão com o servidor da conta. Verifique a internet e tente de novo.');
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        return data;
      }, function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
  }

  function guardarSessao(token, usuario) {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USUARIO_KEY, JSON.stringify(usuario || {}));
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USUARIO_KEY);
      }
    } catch (e) { /* armazenamento indisponível: sessão só nesta aba */ }
  }

  function tokenGuardado() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }

  function usuarioGuardado() {
    try {
      var bruto = localStorage.getItem(USUARIO_KEY);
      var u = bruto ? JSON.parse(bruto) : null;
      return u && u.email ? u : null;
    } catch (e) { return null; }
  }

  function abrirSessao(data) {
    if (data && data.token && data.usuario) guardarSessao(data.token, data.usuario);
    return data;
  }

  // Ciência do aviso de privacidade (LGPD, 2027-01-02): registro de
  // que o professor leu o aviso no cadastro — não é consentimento
  // genérico nem base legal (isso é definição institucional). O
  // registro vai para a ponte no cadastro (campo
  // ciencia_privacidade; ponte antiga ignora campo desconhecido e
  // a ponte nova versionada em docs/ponte-lgpd/ grava versão/data
  // na conta) e fica também neste aparelho, para a exportação de
  // dados declarar o que foi registrado localmente.
  var CIENCIA_KEY = 'docenteia_ciencia_privacidade';
  function registrarCienciaLocal(email, ciencia) {
    try {
      localStorage.setItem(CIENCIA_KEY, JSON.stringify({
        email: normalizarEmail(email),
        versao: String((ciencia && ciencia.versao) || ''),
        data: String((ciencia && ciencia.data) || '')
      }));
    } catch (e) { /* sem armazenamento: vale o registro enviado à ponte */ }
  }
  function cienciaLocal(email) {
    try {
      var bruto = localStorage.getItem(CIENCIA_KEY);
      var registro = bruto ? JSON.parse(bruto) : null;
      if (!registro || !registro.versao) return null;
      if (email && registro.email !== normalizarEmail(email)) return null;
      return { versao: registro.versao, data: registro.data || '' };
    } catch (e) { return null; }
  }

  window.DocenteConta = {
    DOMINIO: DOMINIO,
    ponteUrl: ponteUrl,
    emailInstitucionalValido: emailInstitucionalValido,
    normalizarEmail: normalizarEmail,
    erroAmigavel: erroAmigavel,
    tokenGuardado: tokenGuardado,
    usuarioGuardado: usuarioGuardado,

    cienciaLocal: cienciaLocal,
    cadastrar: function (nome, email, senha, ciencia) {
      var registro = ciencia && ciencia.versao
        ? { versao: String(ciencia.versao), data: String(ciencia.data || new Date().toISOString()) }
        : null;
      var dados = {
        nome: String(nome || '').trim(),
        email: normalizarEmail(email),
        senha: senha
      };
      if (registro) dados.ciencia_privacidade = registro;
      return chamar('cadastrar', dados).then(function (data) {
        if (registro) registrarCienciaLocal(email, registro);
        return data;
      });
    },
    confirmar: function (email, codigo) {
      return chamar('confirmar', {
        email: normalizarEmail(email),
        codigo: String(codigo || '').trim()
      }).then(abrirSessao);
    },
    reenviarCodigo: function (email, tipo) {
      return chamar('reenviar_codigo', {
        email: normalizarEmail(email),
        tipo: tipo === 'recuperacao' ? 'recuperacao' : 'confirmacao'
      });
    },
    login: function (email, senha) {
      return chamar('login', {
        email: normalizarEmail(email),
        senha: senha
      }).then(abrirSessao);
    },
    recuperar: function (email) {
      return chamar('recuperar', {
        email: String(email || '').trim().toLowerCase()
      });
    },
    redefinir: function (email, codigo, senha) {
      return chamar('redefinir', {
        email: normalizarEmail(email),
        codigo: String(codigo || '').trim(),
        senha: senha
      });
    },
    // Restaura a sessão guardada; devolve o usuário ou null.
    restaurarSessao: function () {
      var token = tokenGuardado();
      if (!token) return Promise.resolve(null);
      return chamar('sessao', { token: token })
        .then(function (data) {
          guardarSessao(token, data.usuario);
          return data.usuario;
        })
        .catch(function (e) {
          if (e && e.codigo === 'sessao_invalida') guardarSessao('', null);
          // Falha de rede não derruba a sessão local: mantém o usuário
          // guardado para a UI não piscar "visitante" offline.
          return e && e.codigo === 'sessao_invalida' ? null : usuarioGuardado();
        });
    },
    // Sair revoga no servidor (ponte v6 incrementa token_version,
    // derrubando cópias do token). Limpa o local sempre, mesmo se
    // a ponte estiver fora ou ainda na v5.
    sair: function () {
      var token = tokenGuardado();
      guardarSessao('', null);
      if (!token) return Promise.resolve({ ok: true });
      return chamar('sair', { token: token })
        .catch(function () { return { ok: true, revogacao: 'nao_confirmada' }; });
    },
    excluirConta: function (senha) {
      return chamar('excluir_conta', {
        token: tokenGuardado(), senha: senha
      }).then(function (data) {
        guardarSessao('', null);
        return data;
      });
    },

    // ---- Banco (Fase 2): CRUD isolado por dono na ponte ----
    // O token vai em toda chamada; o dono é injetado pelo script.
    listarTudo: function () {
      return chamar('listar_tudo', { token: tokenGuardado() });
    },
    salvar: function (aba, item) {
      return chamar('salvar', { token: tokenGuardado(), aba: aba, item: item });
    },
    excluir: function (aba, id) {
      return chamar('excluir', { token: tokenGuardado(), aba: aba, id: id });
    },

    // ---- Compartilhamento de planos (níveis estilo Google Docs) ----
    // O script valida tudo: só o dono compartilha/remove; editor salva
    // sem virar dono; visualizador só lê. Aqui é só o transporte.
    compartilhar: function (planoId, email, nivel) {
      return chamar('compartilhar', {
        token: tokenGuardado(), plano_id: String(planoId || ''),
        email: normalizarEmail(email),
        nivel: nivel
      });
    },
    listarCompartilhamentos: function (planoId) {
      return chamar('listar_compartilhamentos', {
        token: tokenGuardado(), plano_id: String(planoId || '')
      });
    },
    removerAcesso: function (planoId, email) {
      return chamar('remover_acesso', {
        token: tokenGuardado(), plano_id: String(planoId || ''),
        email: String(email || '').trim().toLowerCase()
      });
    },
    comentar: function (planoId, texto) {
      return chamar('comentar', {
        token: tokenGuardado(), plano_id: String(planoId || ''),
        texto: String(texto || '').trim()
      });
    },
    listarComentarios: function (planoId) {
      return chamar('listar_comentarios', {
        token: tokenGuardado(), plano_id: String(planoId || '')
      });
    },
    excluirComentario: function (comentarioId) {
      return chamar('excluir_comentario', {
        token: tokenGuardado(), comentario_id: String(comentarioId || '')
      });
    },

    // ---- Uso de IA (ponte v4): medição agregada do piloto ----
    // Só sucesso real de geração conta: fallback determinístico,
    // contingência, recusa fora de escopo, erro e template não
    // registram. O registro é fire-and-forget: nunca quebra nem
    // atrasa a geração, e ponte antiga (ação desconhecida) é
    // tolerada em silêncio. Só o token vai na chamada — nenhum
    // prompt, texto ou dado pessoal.
    ehGeracaoRealIa: function (resultado, engine) {
      function engineEhFallback(e) {
        var t = String(e || '').toLowerCase();
        if (!t) return false;
        if (t.indexOf('nano') !== -1 || t.indexOf('chrome') !== -1) return false;
        return t.indexOf('fallback') !== -1 ||
          t.indexOf('deterministic') !== -1 ||
          t.indexOf('determinístico') !== -1 ||
          t.indexOf('deterministico') !== -1 ||
          t.indexOf('conting') !== -1 ||
          t.indexOf('template') !== -1 ||
          t.indexOf('motor especialista') !== -1;
      }
      function objetoEhFallback(o) {
        if (!o || typeof o !== 'object') return false;
        if (o.erro === 'fora_de_escopo' || o.status === 'error' || o.status === 'erro') return true;
        if (o._contingencia === true || o.contingencia === true || o.fallback === true) return true;
        if (o.metadata && o.metadata.fallback === true) return true;
        if (engineEhFallback(o.ai_engine) || engineEhFallback(o.engine)) return true;
        return objetoEhFallback(o.plan) || objetoEhFallback(o.material);
      }
      if (engineEhFallback(engine)) return false;
      if (Array.isArray(resultado)) {
        if (!resultado.length) return false;
        return !resultado.some(function (linha) {
          return typeof linha === 'string' &&
            (linha.indexOf('contingência') !== -1 || linha.indexOf('contingencia') !== -1);
        });
      }
      if (!resultado || typeof resultado !== 'object') return false;
      if (Array.isArray(resultado.objectives)) {
        return resultado.objectives.length > 0 &&
          !resultado.objectives.some(function (linha) {
            return typeof linha === 'string' &&
              (linha.indexOf('contingência') !== -1 || linha.indexOf('contingencia') !== -1);
          }) && !objetoEhFallback(resultado);
      }
      return !objetoEhFallback(resultado);
    },
    // Medição do piloto (BI), separada da quota paga: Nano local é
    // gratuito e fica fora do teto global de 100/dia; a quota das
    // rotas pagas é reservada no backend contra a ponte v7.
    registrarUsoIa: function (resultado, engine) {
      try {
        if (!this.ehGeracaoRealIa(resultado, engine)) return false;
        var token = tokenGuardado();
        if (!token) return false;
        chamar('registrar_uso_ia', { token: token }).catch(function () { /* medição nunca quebra a geração */ });
        return true;
      } catch (e) {
        return false;
      }
    },

    // ---- BI do piloto (ponte v3): agregados, só administrador ----
    // A ponte recusa sem papel administrador; aqui é só o transporte
    // com o token da sessão aberta. Resposta sem dado pessoal.
    biAgregado: function (dias) {
      var d = Math.round(Number(dias) || 7);
      if (d < 1) d = 1;
      if (d > 90) d = 90;
      return chamar('bi_agregado', { token: tokenGuardado(), dias: d });
    }
  };
})();
