// ============================================================
// EXPORTAR MEUS DADOS (LGPD, 2027-01-02) — monta o JSON de
// portabilidade do professor a partir do que o front tem
// acesso (conta da sessão, planos/turmas/diário sincronizados
// ou locais, compartilhamentos e comentários consultados na
// ponte). Nunca inclui senha, hash nem token: chaves com esses
// nomes são removidas em qualquer nível do objeto.
// ============================================================
(function () {
  var CHAVES_SECRETAS = /^(senha|password|hash|salt|token|access_token|refresh_token|api_key|apikey|secret)$/i;

  function limpar(valor) {
    if (Array.isArray(valor)) return valor.map(limpar);
    if (valor && typeof valor === 'object') {
      var saida = {};
      Object.keys(valor).forEach(function (chave) {
        if (CHAVES_SECRETAS.test(chave)) return;
        saida[chave] = limpar(valor[chave]);
      });
      return saida;
    }
    return valor;
  }

  function lista(v) { return Array.isArray(v) ? v : []; }

  // dados: { usuario, planos, turmas, diario, compartilhamentos,
  //          comentarios, cienciaPrivacidade, fonte, geradoEm,
  //          observacoes }
  function montarExportacao(dados) {
    dados = dados || {};
    var usuario = dados.usuario || {};
    return limpar({
      app: 'DocenteIA',
      tipo: 'exportacao_dados_professor',
      versao_formato: '1.0',
      gerado_em: dados.geradoEm || new Date().toISOString(),
      fonte: dados.fonte || 'aparelho',
      aviso: 'Arquivo com os dados da sua conta na DocenteIA (piloto fechado). ' +
        'Não contém senha nem token. Guarde em local seguro: contém o conteúdo dos seus planos.',
      conta: {
        nome: usuario.nome || '',
        email: usuario.email || '',
        papel: usuario.papel || '',
      },
      ciencia_aviso_privacidade: dados.cienciaPrivacidade || null,
      planos: lista(dados.planos),
      turmas: lista(dados.turmas),
      diario: lista(dados.diario),
      compartilhamentos: lista(dados.compartilhamentos),
      comentarios: lista(dados.comentarios),
      observacoes: lista(dados.observacoes),
      totais: {
        planos: lista(dados.planos).length,
        turmas: lista(dados.turmas).length,
        diario: lista(dados.diario).length,
        compartilhamentos: lista(dados.compartilhamentos).length,
        comentarios: lista(dados.comentarios).length,
      },
    });
  }

  function baixarExportacao(dados) {
    var pacote = montarExportacao(dados);
    var blob = new Blob([JSON.stringify(pacote, null, 2)], { type: 'application/json;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var data = String(pacote.gerado_em).slice(0, 10);
    var link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'docenteia_meus_dados_' + data + '.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return pacote;
  }

  window.DocenteExportarDados = {
    montarExportacao: montarExportacao,
    baixarExportacao: baixarExportacao,
    limparSegredos: limpar,
  };
})();
