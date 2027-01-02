// Temas de atualidades (bot de atualidades, prévia aprovada por
// Danilo; implementação autorizada em 2027-01-02). Boletins
// versionados em static/atualidades/ (contrato do plano
// bot-atualidades): o app só LÊ. Revisão prévia é o portão:
// professor só vê boletim com status "aprovado"; "aguardando-
// revisao" nunca renderiza, mesmo estando no repositório.
// Tema sensível de boletim aprovado mantém o selo de revisão
// obrigatória — aprovação do boletim não apaga a marca do tema.
// Nenhuma chamada de IA aqui: usar no plano só monta o contexto
// (título/resumo/fonte citada) para a geração que já existe.
(function () {
  'use strict';

  var INDICE_SRC = './static/atualidades/indice.json?v=1.0';
  var BASE = './static/atualidades/';
  var promise = null;

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim();
  }

  function formatarData(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(iso || '');
  }

  // Boletim vencido: expira_em é o último dia válido (data + 7).
  function expirado(boletim, hojeISO) {
    if (!boletim || !boletim.expira_em) return true;
    var hoje = hojeISO || new Date().toISOString().slice(0, 10);
    return String(boletim.expira_em) < String(hoje);
  }

  function statusRotulo(status) {
    if (status === 'aprovado') return 'Boletim aprovado';
    if (status === 'aguardando-revisao') return 'Aguardando revisão';
    return 'Status não informado';
  }

  // Só aprovado chega ao professor. Versão de esquema maior que a
  // conhecida é ignorada (degrada, nunca quebra a tela).
  function boletinsVisiveis(boletins) {
    return (Array.isArray(boletins) ? boletins : []).filter(function (b) {
      return b && b.status === 'aprovado'
        && Number(b.versao_esquema || 1) <= 1
        && Array.isArray(b.temas);
    }).sort(function (a, b) {
      return String(b.data).localeCompare(String(a.data));
    });
  }

  // Achata boletim+tema e aplica busca/filtros da página.
  // filtros: { busca, componente, ano, boletim } — '' / 'todos'
  // significa sem filtro naquele eixo.
  function filtrarTemas(boletins, filtros) {
    var f = filtros || {};
    var busca = normalizar(f.busca);
    var itens = [];
    boletinsVisiveis(boletins).forEach(function (boletim) {
      if (f.boletim && f.boletim !== 'todos' && boletim.data !== f.boletim) return;
      boletim.temas.forEach(function (tema) {
        var lig = tema.ligacao_curricular || {};
        if (f.componente && f.componente !== 'todos'
            && lig.componente !== f.componente) return;
        if (f.ano && f.ano !== 'todos'
            && (lig.anos || []).map(String).indexOf(String(f.ano)) === -1) return;
        if (busca) {
          var texto = normalizar([
            tema.titulo, tema.resumo, lig.componente,
            (lig.habilidades || []).join(' '),
            tema.fonte && tema.fonte.nome,
          ].join(' '));
          if (texto.indexOf(busca) === -1) return;
        }
        itens.push({ boletim: boletim, tema: tema });
      });
    });
    return itens;
  }

  function opcoesFiltro(boletins) {
    var componentes = {};
    var anos = {};
    var datas = [];
    boletinsVisiveis(boletins).forEach(function (boletim) {
      datas.push(boletim.data);
      boletim.temas.forEach(function (tema) {
        var lig = tema.ligacao_curricular || {};
        if (lig.componente) componentes[lig.componente] = true;
        (lig.anos || []).forEach(function (ano) { anos[ano] = true; });
      });
    });
    return {
      componentes: Object.keys(componentes).sort(),
      anos: Object.keys(anos).map(Number).sort(function (a, b) { return a - b; }),
      boletins: datas,
    };
  }

  // Contexto que viaja para o gerador: título vira tema da aula e
  // este texto entra nas instruções da geração EXISTENTE (sem
  // chamada extra de IA, sem consumir quota nova). A fonte vai
  // citada e o modelo é instruído a não inventar além do resumo.
  function contextoParaPlano(tema, boletim) {
    if (!tema) return null;
    var fonte = tema.fonte || {};
    return {
      tema_id: tema.id || '',
      titulo: tema.titulo || '',
      resumo: tema.resumo || '',
      fonte_nome: fonte.nome || '',
      fonte_url: fonte.url || '',
      fonte_publicado_em: fonte.publicado_em || '',
      boletim_data: (boletim && boletim.data) || '',
      sensibilidade: tema.sensibilidade || 'livre',
    };
  }

  // Turma cadastrada correspondente ao card (ano + disciplina).
  // Pedido de Danilo (2027-01-02): ao usar o tema, disciplina e
  // turma do card já vêm selecionadas no plano. Correspondência
  // exata nos dois eixos; sem ela, null — o App limpa a turma
  // anterior (inconsistente com o card) e mantém disciplina +
  // ano/série do card. Nunca adivinha turma de outro ano/disciplina.
  function selecionarTurma(turmas, ligacao, turmaAtualId) {
    var lig = ligacao || {};
    var componente = normalizar(lig.componente);
    var anos = (lig.anos || []).map(Number).filter(Boolean);
    if (!componente || !anos.length) return null;
    var candidatas = (Array.isArray(turmas) ? turmas : []).filter(
      function (turma) {
        if (!turma || !turma.id) return false;
        if (normalizar(turma.subject) !== componente) return false;
        var m = /(\d{1,2})\s*[ºª°]/.exec(
          String(turma.grade || turma.name || ''));
        return !!m && anos.indexOf(Number(m[1])) !== -1;
      });
    if (!candidatas.length) return null;
    // Já estava numa turma que também serve: mantém a do professor.
    var atual = candidatas.filter(function (t) {
      return t.id === turmaAtualId;
    })[0];
    return atual || candidatas[0];
  }

  function instrucaoContexto(ctx) {
    if (!ctx || !ctx.titulo) return '';
    return 'Tema de atualidades escolhido pelo professor: "'
      + ctx.titulo + '". Resumo da fonte: ' + ctx.resumo
      + ' Fonte: ' + ctx.fonte_nome + ', publicado em '
      + formatarData(ctx.fonte_publicado_em) + ' (' + ctx.fonte_url + ').'
      + ' Cite essa fonte no plano e não invente fatos, números ou'
      + ' declarações além do resumo acima.';
  }

  function carregar(fetchImpl) {
    if (promise && !fetchImpl) return promise;
    var buscar = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!buscar) return Promise.resolve([]);
    var p = buscar(INDICE_SRC)
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .then(function (indice) {
        var arquivos = (indice && Array.isArray(indice.boletins))
          ? indice.boletins : [];
        return Promise.all(arquivos.map(function (nome) {
          // Só nome de arquivo do índice, sem caminho inventado.
          if (!/^boletim-\d{4}-\d{2}-\d{2}\.json$/.test(String(nome))) {
            return Promise.resolve(null);
          }
          return buscar(BASE + nome + '?v=1.0')
            .then(function (r) { return r && r.ok ? r.json() : null; })
            .catch(function () { return null; });
        }));
      })
      .then(function (boletins) {
        return (boletins || []).filter(Boolean);
      })
      .catch(function () { return []; });
    if (!fetchImpl) {
      promise = p;
      p.then(function (lista) { if (!lista.length) promise = null; });
    }
    return p;
  }

  window.TemasAtualidades = {
    carregar: carregar,
    boletinsVisiveis: boletinsVisiveis,
    filtrarTemas: filtrarTemas,
    opcoesFiltro: opcoesFiltro,
    contextoParaPlano: contextoParaPlano,
    selecionarTurma: selecionarTurma,
    instrucaoContexto: instrucaoContexto,
    formatarData: formatarData,
    expirado: expirado,
    statusRotulo: statusRotulo,
  };
})();
