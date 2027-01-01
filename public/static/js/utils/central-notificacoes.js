/**
 * Central de Notificações — regras puras de insight (sem DOM).
 *
 * Decisões de Danilo (2026-12-30): sistema como está, só a Central
 * entra; TODAS as notificações são redigidas pelo Gemini Nano no
 * aparelho. Os números e códigos nascem aqui, por regras
 * determinísticas sobre planos/turmas/cobertura reais e o catálogo
 * oficial — o Nano só redige, e `validarRedacao` barra qualquer
 * texto que altere, omita ou invente código/número.
 *
 * Frequência: máx. 2 insights novos por semana por professor,
 * gerados ao abrir o app. Persistência local chaveada pelo dono.
 */
(function () {
  'use strict';

  var TIPOS = [
    { id: 'cobertura', rotulo: 'Cobertura das turmas' },
    { id: 'lacunas', rotulo: 'Lacunas BNCC, Computação e RN' },
    { id: 'pedagogica', rotulo: 'Sugestões pedagógicas' },
    { id: 'matriz-edm', rotulo: 'Matriz EDM (MEC) por objeto' }
  ];
  var MAX_POR_SEMANA = 2;

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // Semana ISO (segunda a domingo) como chave estável de frequência.
  function semanaKey(data) {
    var d = new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()));
    var dia = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dia);
    var inicioAno = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    var semana = Math.ceil((((d - inicioAno) / 86400000) + 1) / 7);
    return d.getUTCFullYear() + '-S' + String(semana).padStart(2, '0');
  }

  function pctTexto(pct) {
    if (pct === null || pct === undefined) return null;
    return (Math.round(pct * 10) / 10).toFixed(1).replace('.', ',') + '%';
  }

  function numerosDeTexto(texto) {
    var achados = String(texto || '').match(/\d+(?:[.,]\d+)?/g) || [];
    return achados.map(function (n) { return n.replace(',', '.'); });
  }

  // Fatos = tudo que o Nano pode citar. Números permitidos incluem os
  // que já aparecem nos nomes (ex.: "8º Ano A" → 8).
  function montarFatos(base) {
    var numeros = [];
    (base.numeros || []).forEach(function (n) {
      numeros.push(String(n).replace(',', '.').replace('%', ''));
    });
    [base.turma, base.disciplina, base.tema, base.objeto, base.etapa].forEach(function (t) {
      numerosDeTexto(t).forEach(function (n) { numeros.push(n); });
    });
    base.numerosPermitidos = Array.from(new Set(numeros));
    return base;
  }

  function coberturaDaTurma(turma, catalogo) {
    var calc = (typeof window !== 'undefined' && window.CoverageCalc)
      || (typeof globalThis !== 'undefined' && globalThis.CoverageCalc);
    if (!calc || typeof calc.computeCoverage !== 'function') return null;
    return calc.computeCoverage(turma, catalogo);
  }

  /**
   * Candidatos determinísticos (ainda sem redação). Cada um carrega
   * fatos verificáveis; nenhum número/código fora do catálogo real.
   */
  function gerarCandidatos(entrada) {
    var turmas = Array.isArray(entrada.turmas) ? entrada.turmas : [];
    var planos = Array.isArray(entrada.planos) ? entrada.planos : [];
    var catalogo = Array.isArray(entrada.catalogo) ? entrada.catalogo : [];
    var candidatos = [];
    if (!catalogo.length) return candidatos;

    var porTurma = turmas.map(function (turma) {
      return { turma: turma, cobertura: coberturaDaTurma(turma, catalogo) };
    }).filter(function (x) { return x.cobertura; });

    // 1) Cobertura: turma com menor cobertura BNCC entre as que já
    // começaram (taught > 0) — insight sobre andamento real.
    var comAndamento = porTurma.filter(function (x) {
      return x.cobertura.bncc.total > 0 && x.cobertura.bncc.taught > 0
        && x.cobertura.bncc.taught < x.cobertura.bncc.total;
    }).sort(function (a, b) { return a.cobertura.bncc.pct - b.cobertura.bncc.pct; });
    if (comAndamento.length) {
      var c0 = comAndamento[0];
      var bncc = c0.cobertura.bncc;
      var proximas = (bncc.missing || []).slice(0, 2);
      candidatos.push(montarFatos({
        id: 'cobertura:' + (c0.turma.id || c0.turma.name) + ':' + bncc.taught + '/' + bncc.total,
        tipo: 'cobertura',
        titulo: 'Cobertura de ' + (c0.turma.name || 'turma'),
        turma: c0.turma.name || '',
        turmaId: c0.turma.id || '',
        disciplina: c0.turma.subject || '',
        codigos: proximas,
        numeros: [bncc.taught, bncc.total, pctTexto(bncc.pct)],
        fatos: {
          turma: c0.turma.name || '', disciplina: c0.turma.subject || '',
          dimensao: 'BNCC', trabalhadas: bncc.taught, total: bncc.total,
          percentual: pctTexto(bncc.pct), proximas_habilidades: proximas
        },
        acaoCodigo: proximas[0] || ''
      }));
    }

    // 2) Lacunas: dimensão (Computação ou RN) com menor cobertura
    // entre turmas em que ela se aplica; sugere a primeira lacuna.
    var lacunas = [];
    porTurma.forEach(function (x) {
      [['comp', 'BNCC Computação'], ['rn', 'Diretrizes do RN']].forEach(function (par) {
        var m = x.cobertura[par[0]];
        if (m.total > 0 && m.taught < m.total && (m.missing || []).length) {
          lacunas.push({ turma: x.turma, dimensao: par[1], meter: m });
        }
      });
    });
    lacunas.sort(function (a, b) { return a.meter.pct - b.meter.pct; });
    if (lacunas.length) {
      var l0 = lacunas[0];
      var codigo = l0.meter.missing[0];
      candidatos.push(montarFatos({
        id: 'lacunas:' + (l0.turma.id || l0.turma.name) + ':' + l0.dimensao + ':' + codigo,
        tipo: 'lacunas',
        titulo: 'Lacuna em ' + l0.dimensao,
        turma: l0.turma.name || '',
        turmaId: l0.turma.id || '',
        disciplina: l0.turma.subject || '',
        codigos: [codigo],
        numeros: [l0.meter.taught, l0.meter.total, pctTexto(l0.meter.pct)],
        fatos: {
          turma: l0.turma.name || '', disciplina: l0.turma.subject || '',
          dimensao: l0.dimensao, trabalhadas: l0.meter.taught,
          total: l0.meter.total, percentual: pctTexto(l0.meter.pct),
          habilidade_sugerida: codigo
        },
        acaoCodigo: codigo
      }));
    }

    // 3) Pedagógica: ligada ao plano mais recente com habilidade
    // real do catálogo; sugere aprofundar/retomar aquela habilidade.
    var codigosCatalogo = new Set(catalogo.map(function (s) {
      return String(s.codigo || '').toUpperCase();
    }));
    var recentes = planos.slice().sort(function (a, b) {
      return String(b.updated_at || b.created_at || b.data || '')
        .localeCompare(String(a.updated_at || a.created_at || a.data || ''));
    });
    for (var i = 0; i < recentes.length; i++) {
      var plano = recentes[i];
      var habs = Array.isArray(plano.habilidades) ? plano.habilidades : [];
      var hab = habs.find(function (h) {
        return h && codigosCatalogo.has(String(h.codigo || '').toUpperCase());
      });
      if (!hab) continue;
      var cod = String(hab.codigo).toUpperCase();
      candidatos.push(montarFatos({
        id: 'pedagogica:' + (plano.id || plano.tema) + ':' + cod,
        tipo: 'pedagogica',
        titulo: 'Sugestão a partir do seu plano recente',
        turma: plano.class_name || '',
        turmaId: plano.class_id || '',
        disciplina: plano.disciplina || '',
        tema: plano.tema || plano.tema_central || '',
        codigos: [cod],
        numeros: [],
        fatos: {
          turma: plano.class_name || '', disciplina: plano.disciplina || '',
          tema_do_plano: plano.tema || plano.tema_central || '',
          habilidade_do_plano: cod
        },
        acaoCodigo: cod
      }));
      break;
    }


    // 4) Matriz EDM (Fase 5): lacuna por objeto de aprendizagem nas
    // 109, só com a camada carregada e só para turma que já começou
    // na matriz da sua etapa — objeto sem plano ainda é recorte da
    // matriz, nunca "atraso". Denominador é o objeto (não 141).
    var matriz = entrada.matrizEdm || null;
    var coberturaEdm = (typeof window !== 'undefined' && window.coberturaMatrizEdm)
      || (typeof globalThis !== 'undefined' && globalThis.coberturaMatrizEdm);
    var etapaDaTurma = (typeof window !== 'undefined' && window.etapaMatrizEdmDaTurma)
      || (typeof globalThis !== 'undefined' && globalThis.etapaMatrizEdmDaTurma);
    if (matriz && typeof coberturaEdm === 'function' && typeof etapaDaTurma === 'function') {
      var lacunasEdm = [];
      turmas.forEach(function (turma) {
        var etapa = etapaDaTurma(turma);
        if (!etapa) return;
        var cob = coberturaEdm(turma.taught_skills || [], matriz, etapa);
        if (!cob || cob.trabalhadas === 0) return;
        cob.objetos.forEach(function (obj) {
          if (obj.total > 0 && obj.trabalhadas === 0 && obj.missing.length) {
            lacunasEdm.push({ turma: turma, cob: cob, objeto: obj });
          }
        });
      });
      // Objeto maior primeiro (mais habilidades esperando), desempate
      // alfabético: determinístico.
      lacunasEdm.sort(function (a, b) {
        return (b.objeto.total - a.objeto.total)
          || a.objeto.nome.localeCompare(b.objeto.nome);
      });
      if (lacunasEdm.length) {
        var e0 = lacunasEdm[0];
        var codigoEdm = e0.objeto.missing[0];
        candidatos.push(montarFatos({
          id: 'matriz-edm:' + (e0.turma.id || e0.turma.name) + ':' + e0.objeto.nome,
          tipo: 'matriz-edm',
          titulo: 'Objeto da Matriz EDM ainda sem plano',
          turma: e0.turma.name || '',
          turmaId: e0.turma.id || '',
          disciplina: e0.turma.subject || '',
          objeto: e0.objeto.nome,
          etapa: e0.cob.rotulo_etapa,
          codigos: [codigoEdm],
          numeros: [e0.objeto.trabalhadas, e0.objeto.total],
          fatos: {
            turma: e0.turma.name || '', disciplina: e0.turma.subject || '',
            recorte: 'Matriz de Competências Digitais e Midiáticas (MEC/SEB, dez/2026), recorte avaliativo, não currículo',
            etapa_da_matriz: e0.cob.rotulo_etapa,
            objeto_de_aprendizagem: e0.objeto.nome,
            trabalhadas_no_objeto: e0.objeto.trabalhadas,
            total_no_objeto: e0.objeto.total,
            habilidade_sugerida: codigoEdm,
            observacao: 'objeto ainda sem plano registrado; é lacuna do recorte da matriz, não atraso do professor nem da turma'
          },
          acaoCodigo: codigoEdm
        }));
      }
    }

    return candidatos;
  }

  var RE_CODIGO = /\b(?:EI|EF|EM)\d{2}[A-Z]{2}\d{2}(?:RN)?\b|\bRN-[A-Z]+-\d+\b/g;

  /**
   * Anti-divergência: a redação do Nano só vale se preservar todos
   * os códigos e números dos fatos e não introduzir código/número
   * novo. Percentual precisa vir exatamente como nos fatos.
   */
  function validarRedacao(texto, candidato) {
    var t = String(texto || '').trim();
    if (t.length < 30 || t.length > 600) return { ok: false, motivo: 'tamanho' };
    // Proibidos do documento MEC: lacuna não é atraso, eixo não é
    // nível, complexidade não é proficiência.
    if (/\batraso\b|\batrasad|profici[êe]ncia|\bn[íi]vel\b/i.test(t)) {
      return { ok: false, motivo: 'termo-proibido' };
    }
    var codigosTexto = Array.from(new Set(t.toUpperCase().match(RE_CODIGO) || []));
    var codigosFatos = (candidato.codigos || []).map(function (c) { return String(c).toUpperCase(); });
    for (var i = 0; i < codigosFatos.length; i++) {
      if (codigosTexto.indexOf(codigosFatos[i]) === -1) return { ok: false, motivo: 'codigo-ausente' };
    }
    for (var j = 0; j < codigosTexto.length; j++) {
      if (codigosFatos.indexOf(codigosTexto[j]) === -1) return { ok: false, motivo: 'codigo-inventado' };
    }
    // Números fora dos códigos: remove códigos antes de extrair.
    var semCodigos = t.toUpperCase().replace(RE_CODIGO, ' ');
    var numerosTexto = numerosDeTexto(semCodigos);
    var permitidos = candidato.numerosPermitidos || [];
    for (var k = 0; k < numerosTexto.length; k++) {
      var n = numerosTexto[k];
      var variantes = [n, String(parseFloat(n)), parseFloat(n).toFixed(1)];
      if (!variantes.some(function (v) { return permitidos.indexOf(v) !== -1; })) {
        return { ok: false, motivo: 'numero-inventado' };
      }
    }
    // Números centrais dos fatos precisam aparecer (percentual etc.).
    var obrigatorios = (candidato.numeros || []).filter(Boolean)
      .map(function (n) { return String(n).replace('%', '').replace(',', '.'); });
    for (var m = 0; m < obrigatorios.length; m++) {
      var alvo = obrigatorios[m];
      var presente = numerosTexto.some(function (n) {
        return n === alvo || String(parseFloat(n)) === String(parseFloat(alvo));
      });
      if (!presente) return { ok: false, motivo: 'numero-ausente' };
    }
    return { ok: true };
  }

  function promptRedacao(candidato) {
    return [
      'Redija uma notificação curta (2 a 3 frases, português brasileiro, tom acolhedor de parceiro pedagógico) para um professor, usando SOMENTE estes fatos:',
      JSON.stringify(candidato.fatos),
      'Regras obrigatórias:',
      '- Cite exatamente os códigos de habilidade dos fatos, sem alterar nem acrescentar nenhum código.',
      '- Cite exatamente os números e o percentual dos fatos, sem arredondar, sem acrescentar nenhum número novo.',
      '- Não invente turma, disciplina, tema ou dado que não esteja nos fatos.',
      '- Nunca chame lacuna de atraso, eixo cognitivo de nível, nem complexidade de proficiência; a matriz é recorte avaliativo, não currículo.',
      '- Termine convidando para a próxima ação (ver lacunas ou planejar a habilidade), sem prometer resultado.',
      'Responda só com o texto da notificação, sem título e sem aspas.'
    ].join('\n');
  }

  /**
   * Redige via Nano com validação: divergiu → tenta de novo uma vez;
   * divergiu de novo → descarta (null). `gerar` é injetável p/ teste.
   */
  function redigirComNano(candidato, gerar) {
    var tentar = function (restantes) {
      return Promise.resolve()
        .then(function () { return gerar(promptRedacao(candidato)); })
        .then(function (texto) {
          var limpo = String(texto || '').trim().replace(/^["“]|["”]$/g, '');
          var v = validarRedacao(limpo, candidato);
          if (v.ok) return limpo;
          if (restantes > 0) return tentar(restantes - 1);
          return null;
        })
        .catch(function () {
          if (restantes > 0) return tentar(restantes - 1);
          return null;
        });
    };
    return tentar(1);
  }

  function estadoPadrao() {
    return {
      notificacoes: [],
      preferencias: { cobertura: true, lacunas: true, pedagogica: true, 'matriz-edm': true },
      geradasPorSemana: {}
    };
  }

  function chaveArmazenamento(dono) {
    return 'eduplan_central_notificacoes_v1:' + (dono || 'local');
  }

  /**
   * Seleciona o que pode nascer nesta semana: respeita preferências,
   * não repete candidato já gerado/dispensado e o teto semanal.
   */
  function selecionarNovos(candidatos, estado, agora) {
    var semana = semanaKey(agora);
    var jaGeradas = (estado.geradasPorSemana && estado.geradasPorSemana[semana]) || 0;
    var vagas = Math.max(0, MAX_POR_SEMANA - jaGeradas);
    if (!vagas) return [];
    var existentes = new Set((estado.notificacoes || []).map(function (n) { return n.candidatoId; }));
    return candidatos.filter(function (c) {
      return estado.preferencias[c.tipo] !== false && !existentes.has(c.id);
    }).slice(0, vagas);
  }

  function naoLidas(estado) {
    return (estado.notificacoes || []).filter(function (n) {
      return !n.lida && !n.dispensada && estado.preferencias[n.tipo] !== false;
    }).length;
  }

  var api = {
    TIPOS: TIPOS,
    MAX_POR_SEMANA: MAX_POR_SEMANA,
    semanaKey: semanaKey,
    gerarCandidatos: gerarCandidatos,
    validarRedacao: validarRedacao,
    promptRedacao: promptRedacao,
    redigirComNano: redigirComNano,
    estadoPadrao: estadoPadrao,
    chaveArmazenamento: chaveArmazenamento,
    selecionarNovos: selecionarNovos,
    naoLidas: naoLidas
  };
  if (typeof window !== 'undefined') window.CentralNotificacoes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
