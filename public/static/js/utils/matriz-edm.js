// Camada de leitura da Matriz de Referência para Avaliação de
// Competências Digitais e Midiáticas (MEC/SEB, dez/2026) — Fase 2 da
// adequação. Recorte avaliativo sobre 109 das 141 habilidades de
// Computação; o catálogo não muda e habilidade fora das 109 não
// ganha selo nem texto. Dado gerado de data/matriz_edm_mec_2026.json
// por scripts/gerar-matriz-edm-frontend.mjs, carregado sob demanda
// (ficha da habilidade e busca), fora do carregamento inicial.
//
// Proibidos do documento: eixo cognitivo não é nível/escada,
// complexidade não é proficiência, célula vazia não é "não se
// ensina", matriz não é currículo.
(function () {
  'use strict';

  var SRC = './static/matriz-edm-mec-2026.json?v=1.1';
  var promise = null;

  function loadMatrizEdm() {
    if (window.__matrizEdmDados) return Promise.resolve(window.__matrizEdmDados);
    if (promise) return promise;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    promise = fetch(SRC)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (dados) {
        if (dados) window.__matrizEdmDados = dados;
        return dados;
      })
      .catch(function () { return null; });
    promise.then(function (dados) { if (!dados) promise = null; });
    return promise;
  }

  // Entrada da habilidade na matriz, ou null fora das 109 (EI, faixa,
  // RN e demais componentes não têm lugar nesta matriz).
  function matrizEdmDaHabilidade(codigo, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte || !codigo) return null;
    return fonte.habilidades[codigo] || null;
  }

  function normalizar(texto) {
    if (typeof window.normalizeSemanticText === 'function') {
      return window.normalizeSemanticText(texto || '');
    }
    return String(texto || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Sinônimos oficiais: termo do documento -> objetos de aprendizagem
  // que o materializam. Cidadania digital é dimensão transversal
  // (não um quarto eixo): aponta para os objetos de segurança,
  // direitos, convivência e participação. EDM nomeia a área inteira;
  // na busca aponta para os objetos de Cultura Digital das três
  // etapas, sem despejar as 109 no resultado.
  var TERMOS_OFICIAIS = {
    'cidadania digital': [
      'Segurança, direitos e participação digital',
      'Convivência e segurança em ambientes digitais',
      'Impactos das tecnologias e participação social',
      'Analisar criticamente artefatos (segurança/privacidade)',
      'Agir pessoal e coletivamente',
    ],
    'letramento midiatico': [
      'Pesquisa e avaliação de informações',
      'Usos e impactos das tecnologias e produção de conteúdos',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Expressar e partilhar informações/soluções',
    ],
    'letramento informacional': [
      'Pesquisa e avaliação de informações',
      'Avaliação, produção e compartilhamento de conteúdos',
    ],
    'educacao midiatica': [
      'Pesquisa e avaliação de informações',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Expressar e partilhar informações/soluções',
    ],
    'letramento digital': [
      'Componentes e funcionamento dos sistemas digitais',
      'Redes, protocolos e sistemas digitais',
      'Segurança cibernética e proteção de dados',
      'Compreender possibilidades e limites da Computação',
    ],
    'letramento computacional': [
      'Operações lógicas',
      'Organização e representação de informações',
      'Construção e análise de algoritmos',
      'Organização e representação de dados',
      'Elaboração e implementação de algoritmos',
      'Construção, teste e aperfeiçoamento de soluções',
    ],
    'educacao digital e midiatica': [
      'Pesquisa e avaliação de informações',
      'Usos e impactos das tecnologias e produção de conteúdos',
      'Segurança, direitos e participação digital',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Convivência e segurança em ambientes digitais',
      'Impactos das tecnologias e participação social',
      'Expressar e partilhar informações/soluções',
      'Agir pessoal e coletivamente',
    ],
    'competencias digitais e midiaticas': [
      'Pesquisa e avaliação de informações',
      'Segurança, direitos e participação digital',
      'Avaliação, produção e compartilhamento de conteúdos',
      'Convivência e segurança em ambientes digitais',
    ],
  };
  TERMOS_OFICIAIS.edm = TERMOS_OFICIAIS['educacao digital e midiatica'];

  // Consulta que é exatamente um termo oficial ou o nome de um dos
  // 24 objetos de aprendizagem devolve os códigos das habilidades
  // daquele recorte; qualquer outra consulta devolve null e a busca
  // segue o caminho normal.
  function codigosPorTermoOficial(query, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte || !query) return null;
    var termo = normalizar(query);
    var nomes = TERMOS_OFICIAIS[termo];
    if (!nomes) {
      var objeto = fonte.objetos.filter(function (o) {
        return normalizar(o.nome) === termo;
      });
      if (!objeto.length) return null;
      nomes = objeto.map(function (o) { return o.nome; });
    }
    var codigos = new Set();
    fonte.objetos.forEach(function (o) {
      if (nomes.indexOf(o.nome) >= 0) {
        o.codigos.forEach(function (c) { codigos.add(c); });
      }
    });
    return [...codigos].sort();
  }

  // ---- Fase 3: filtro da matriz no Explorador ----
  // Eixos cognitivos por etapa, na ordem do documento. A ordem é a
  // da matriz, não escada: eixo é operação predominante, não nível.
  var EIXOS_COGNITIVOS = {
    'Anos Iniciais do Ensino Fundamental':
      ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar'],
    'Anos Finais do Ensino Fundamental':
      ['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'],
    'Ensino Médio':
      ['Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'],
  };
  var ETAPAS_MATRIZ = Object.keys(EIXOS_COGNITIVOS);
  var ROTULOS_ETAPA = {
    'Anos Iniciais do Ensino Fundamental': 'Anos Iniciais (1º–5º ano)',
    'Anos Finais do Ensino Fundamental': 'Anos Finais (6º–9º ano)',
    'Ensino Médio': 'Ensino Médio',
  };

  // Códigos das células que casam etapa/objeto/eixo cognitivo (e,
  // opcionalmente, eixo do conhecimento). Sem nenhum critério,
  // devolve as 109. Combinação sem enunciado devolve [] — célula
  // vazia é recorte da matriz, não proibição de ensinar.
  function codigosFiltroMatriz(criterios, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte) return null;
    var c = criterios || {};
    var codigos = [];
    Object.keys(fonte.habilidades).forEach(function (codigo) {
      var h = fonte.habilidades[codigo];
      if (c.etapa && h.etapa !== c.etapa) return;
      var casa = h.celulas.some(function (cel) {
        if (c.objeto && cel.objeto !== c.objeto) return false;
        if (c.eixo_cognitivo && cel.eixo_cognitivo !== c.eixo_cognitivo) return false;
        if (c.eixo_conhecimento && cel.eixo_conhecimento !== c.eixo_conhecimento) return false;
        return true;
      });
      // Habilidade sem célula com código (não ocorre nas 109) só
      // entra no recorte sem critério de célula.
      if (casa || (!c.objeto && !c.eixo_cognitivo && !c.eixo_conhecimento)) {
        codigos.push(codigo);
      }
    });
    return codigos.sort();
  }

  // Opções do filtro com contagens derivadas da camada (nunca
  // digitadas): etapas com total da etapa; objetos da etapa (ou de
  // todas, agrupados por quem chama) com o total do objeto — zero
  // incluído, para o objeto só de complementos não sumir; eixos
  // cognitivos da etapa com o total dentro de etapa+objeto.
  function opcoesFiltroMatriz(criterios, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte) return null;
    var c = criterios || {};
    var etapas = ETAPAS_MATRIZ.map(function (etapa) {
      return {
        valor: etapa,
        rotulo: ROTULOS_ETAPA[etapa],
        total: codigosFiltroMatriz({ etapa: etapa }, fonte).length,
      };
    });
    var objetos = fonte.objetos
      .filter(function (o) { return !c.etapa || o.etapa === c.etapa; })
      .map(function (o) {
        return {
          valor: o.nome,
          etapa: o.etapa,
          eixo_conhecimento: o.eixo_conhecimento,
          total: codigosFiltroMatriz(
            { etapa: o.etapa, objeto: o.nome, eixo_cognitivo: c.eixo_cognitivo },
            fonte).length,
        };
      });
    var nomesEixos = c.etapa
      ? EIXOS_COGNITIVOS[c.etapa]
      : ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'];
    var eixos = nomesEixos.map(function (eixo) {
      return {
        valor: eixo,
        total: codigosFiltroMatriz(
          { etapa: c.etapa, objeto: c.objeto, eixo_cognitivo: eixo },
          fonte).length,
      };
    });
    return { etapas: etapas, objetos: objetos, eixos_cognitivos: eixos };
  }


  // ---- Fase 4: geração/exportação com evidência do descritor ----
  // Determinístico a partir da camada: nenhuma chamada extra de IA.
  // Fora das 109, alinhamento vazio e nenhum texto é citado.
  function alinhamentoMatriz(codigos, dados) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte || !Array.isArray(codigos)) return [];
    var vistos = {};
    var saida = [];
    codigos.forEach(function (bruto) {
      var codigo = String((bruto && bruto.codigo) || bruto || '').trim().toUpperCase();
      if (!codigo || vistos[codigo]) return;
      vistos[codigo] = true;
      var entrada = fonte.habilidades[codigo];
      if (!entrada) return;
      var transversais = (fonte.complementos || [])
        .filter(function (c) { return c.etapa === entrada.etapa; })
        .slice(0, 2)
        .map(function (c) {
          return {
            codigo: c.codigo, objeto: c.objeto,
            eixo_cognitivo: c.eixo_cognitivo, enunciado: c.enunciado,
            evidencia_esperada: c.evidencia_esperada, tipo: 'complemento',
            referencia_normativa: c.referencia_normativa,
            rotulo: 'Sugestão transversal (complemento — não é habilidade BNCC)',
          };
        });
      saida.push({
        codigo: codigo, etapa: entrada.etapa,
        celulas: entrada.celulas || [],
        descritores: entrada.descritores || [],
        complementos_transversais: transversais,
        fonte: 'Matriz EDM (MEC/SEB, dez/2026)',
      });
    });
    return saida;
  }

  function blocoPromptMatriz(codigos, dados) {
    var alinhamento = alinhamentoMatriz(codigos, dados);
    if (!alinhamento.length) return '';
    var linhas = [
      'ALINHAMENTO — MATRIZ DE COMPETÊNCIAS DIGITAIS E MIDIÁTICAS ' +
      '(MEC/SEB, dez/2026; recorte avaliativo sobre 109 habilidades de ' +
      'Computação, não currículo):',
      'Use a evidência esperada do descritor como referência de COMO ' +
      'OBSERVAR a aprendizagem nos objetivos e na avaliação (ticket de ' +
      'saída). Eixo cognitivo é operação predominante, não nível nem ' +
      'escada; complexidade não é proficiência. Cite código de descritor ' +
      'SOMENTE desta lista; qualquer outro será rejeitado.',
    ];
    alinhamento.forEach(function (item) {
      item.celulas.forEach(function (cel) {
        linhas.push('- [' + item.codigo + '] objeto: ' + cel.objeto +
          ' | eixo cognitivo: ' + cel.eixo_cognitivo +
          ' | enunciado: ' + cel.enunciado +
          (cel.referencia_normativa
            ? ' (referência: ' + cel.referencia_normativa + ')' : ''));
      });
      item.descritores.forEach(function (d) {
        if (!d.codigo) return;
        linhas.push('  descritor ' + d.codigo + ' (' + d.eixo_cognitivo +
          '): ' + d.descritor + ' O que se observa: ' + d.evidencia_esperada);
      });
      item.complementos_transversais.forEach(function (c) {
        linhas.push('  ' + c.rotulo + ' [' + c.codigo + '] (' +
          c.referencia_normativa + '): ' + c.enunciado +
          ' Pode aparecer como sugestão transversal nomeada assim, com a ' +
          'referência — nunca como habilidade BNCC.');
      });
    });
    return linhas.join('\n');
  }

  // Anti-invenção: descritor citado precisa existir na camada e estar
  // ligado às habilidades selecionadas (ou ser complemento da etapa).
  function validarDescritoresMatriz(texto, codigos, dados) {
    var fonte = dados || window.__matrizEdmDados;
    var citados = [];
    var achados = String(texto || '').toUpperCase()
      .match(/(?:AI|AF|EM)-[A-Z]{2}\d{2}/g) || [];
    achados.forEach(function (c) { if (citados.indexOf(c) < 0) citados.push(c); });
    citados.sort();
    if (!fonte) {
      return { citados: citados, inventados: citados.slice(),
        nao_autorizados: [], aprovado: citados.length === 0, warnings: [] };
    }
    var existentes = {};
    Object.keys(fonte.habilidades).forEach(function (codigo) {
      (fonte.habilidades[codigo].descritores || []).forEach(function (d) {
        if (d.codigo) existentes[d.codigo] = true;
      });
    });
    (fonte.complementos || []).forEach(function (c) {
      if (c.codigo) existentes[c.codigo] = true;
    });
    var autorizados = {};
    alinhamentoMatriz(codigos, fonte).forEach(function (item) {
      item.descritores.forEach(function (d) {
        if (d.codigo) autorizados[d.codigo] = true;
      });
      item.complementos_transversais.forEach(function (c) {
        autorizados[c.codigo] = true;
      });
    });
    var inventados = citados.filter(function (c) { return !existentes[c]; });
    var naoAutorizados = citados.filter(function (c) {
      return existentes[c] && !autorizados[c];
    });
    var warnings = inventados.map(function (c) {
      return 'Descritor ' + c + ' NÃO existe na Matriz EDM (MEC/SEB, ' +
        'dez/2026) e foi sinalizado.';
    }).concat(naoAutorizados.map(function (c) {
      return 'Descritor ' + c + ' existe na Matriz EDM, mas não está ' +
        'ligado às habilidades selecionadas deste plano.';
    }));
    return {
      citados: citados, inventados: inventados,
      nao_autorizados: naoAutorizados,
      aprovado: !inventados.length && !naoAutorizados.length,
      warnings: warnings,
    };
  }

  // Linhas discretas p/ exportação/impressão, recalculadas da camada
  // (campo salvo do plano só entra se a camada não estiver carregada,
  // e mesmo assim só com códigos que ele já traz).
  function linhasAlinhamentoMatriz(codigos, dados, alinhamentoSalvo) {
    var linhas = [];
    var itens = alinhamentoMatriz(codigos, dados);
    if (!itens.length && Array.isArray(alinhamentoSalvo)) {
      // Plano salvo com alinhamento determinístico da geração, camada
      // ainda não carregada nesta sessão: formata o que já veio salvo.
      itens = alinhamentoSalvo;
    }
    itens.forEach(function (item) {
      var objetos = [];
      var eixos = [];
      item.celulas.forEach(function (cel) {
        if (cel.objeto && objetos.indexOf(cel.objeto) < 0) objetos.push(cel.objeto);
        if (cel.eixo_cognitivo && eixos.indexOf(cel.eixo_cognitivo) < 0) {
          eixos.push(cel.eixo_cognitivo);
        }
      });
      var descritores = item.descritores.filter(function (d) { return d.codigo; });
      var linha = item.codigo + ' — objeto: ' + objetos.join('; ') +
        ' · eixo cognitivo: ' + eixos.join(', ');
      if (descritores.length) {
        linha += ' · descritor(es): ' +
          descritores.map(function (d) { return d.codigo; }).join(', ');
      }
      linhas.push(linha);
      descritores.forEach(function (d) {
        if (d.evidencia_esperada) {
          linhas.push('O que se observa (' + d.codigo + '): ' +
            d.evidencia_esperada);
        }
      });
      item.complementos_transversais.forEach(function (c) {
        linhas.push(c.rotulo + ' [' + c.codigo + '] (' +
          c.referencia_normativa + '): ' + c.enunciado);
      });
    });
    if (linhas.length) {
      linhas.unshift('Alinhamento — Matriz de Competências Digitais e ' +
        'Midiáticas (MEC/SEB, dez/2026; recorte avaliativo, não ' +
        'currículo; eixo cognitivo é operação predominante, não nível):');
    }
    return linhas;
  }


  // ---- Fase 5: cobertura com recorte EDM ----
  // Denominadores derivados da camada: objeto particiona as 109
  // (soma dos objetos = 109); eixo cognitivo conta habilidades
  // distintas com célula naquele eixo (uma habilidade pode estar em
  // mais de um eixo). Fora das 109 nada conta; objeto só de
  // complementos tem total 0 e pct null ("Não se aplica"), nunca
  // denominador forçado. Lacuna aqui é recorte da matriz, não
  // atraso do professor nem da turma.
  function etapaMatrizDaTurma(cls) {
    var texto = String((cls && (cls.grade || cls.name)) || '');
    var normTexto = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (normTexto.indexOf('medio') !== -1) return 'Ensino Médio';
    var m = texto.match(/([1-9])\s*º/) || texto.match(/\b([1-9])\s*(?:ano|serie|série)\b/i);
    if (!m) return null;
    var ano = Number(m[1]);
    if (ano <= 5) return 'Anos Iniciais do Ensino Fundamental';
    return 'Anos Finais do Ensino Fundamental';
  }

  function coberturaMatrizEdm(codigosTrabalhados, dados, etapa) {
    var fonte = dados || window.__matrizEdmDados;
    if (!fonte) return null;
    var trabalhadasSet = new Set();
    (Array.isArray(codigosTrabalhados) ? codigosTrabalhados : []).forEach(function (bruto) {
      var codigo = String((bruto && bruto.codigo) || bruto || '')
        .trim().toUpperCase().split('-')[0];
      if (codigo && fonte.habilidades[codigo]
        && (!etapa || fonte.habilidades[codigo].etapa === etapa)) {
        trabalhadasSet.add(codigo);
      }
    });
    function medidor(codigos) {
      var total = codigos.length;
      var feitas = codigos.filter(function (c) { return trabalhadasSet.has(c); });
      return {
        total: total,
        trabalhadas: feitas.length,
        pct: total > 0 ? Math.min(100, (feitas.length / total) * 100) : null,
        codigos: feitas.slice().sort(),
        missing: codigos.filter(function (c) { return !trabalhadasSet.has(c); }).sort(),
      };
    }
    var objetos = fonte.objetos
      .filter(function (o) { return !etapa || o.etapa === etapa; })
      .map(function (o) {
        return Object.assign({
          nome: o.nome, etapa: o.etapa,
          eixo_conhecimento: o.eixo_conhecimento,
        }, medidor(o.codigos.slice()));
      });
    var nomesEixos = etapa && EIXOS_COGNITIVOS[etapa]
      ? EIXOS_COGNITIVOS[etapa]
      : ['Reconhecer', 'Compreender', 'Aplicar', 'Analisar', 'Avaliar', 'Criar'];
    var eixos = nomesEixos.map(function (eixo) {
      return Object.assign({ valor: eixo },
        medidor(codigosFiltroMatriz({ etapa: etapa, eixo_cognitivo: eixo }, fonte) || []));
    });
    var geral = medidor(codigosFiltroMatriz({ etapa: etapa }, fonte) || []);
    return {
      etapa: etapa || null,
      rotulo_etapa: etapa ? ROTULOS_ETAPA[etapa] : 'Todas as etapas da matriz',
      total: geral.total,
      trabalhadas: geral.trabalhadas,
      pct: geral.pct,
      codigos: geral.codigos,
      missing: geral.missing,
      objetos: objetos,
      eixos_cognitivos: eixos,
      fonte: 'Matriz EDM (MEC/SEB, dez/2026)',
    };
  }

  window.loadMatrizEdm = loadMatrizEdm;
  window.codigosFiltroMatrizEdm = codigosFiltroMatriz;
  window.opcoesFiltroMatrizEdm = opcoesFiltroMatriz;
  window.MATRIZ_EDM_EIXOS_COGNITIVOS = EIXOS_COGNITIVOS;
  window.matrizEdmDaHabilidade = matrizEdmDaHabilidade;
  window.codigosMatrizEdmPorTermo = codigosPorTermoOficial;
  window.MATRIZ_EDM_TERMOS_OFICIAIS = TERMOS_OFICIAIS;
  window.alinhamentoMatrizEdm = alinhamentoMatriz;
  window.blocoPromptMatrizEdm = blocoPromptMatriz;
  window.validarDescritoresMatrizEdm = validarDescritoresMatriz;
  window.linhasAlinhamentoMatrizEdm = linhasAlinhamentoMatriz;
  window.coberturaMatrizEdm = coberturaMatrizEdm;
  window.etapaMatrizEdmDaTurma = etapaMatrizDaTurma;
})();
