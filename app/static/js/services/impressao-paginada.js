// Impressão paginada do plano de aula — Paged.js (CSS Paged Media).
//
// O Paged.js 0.5.0 (MIT) é vendorizado em js/vendor/paged.min.js e
// carregado SOB DEMANDA, só quando o professor pede a prévia de
// impressão: 516 KB (101 KB gzip) fora do carregamento inicial, sem
// CDN novo e sem mudar a CSP (script 'self', como Orama/Dexie).
//
// Usamos o Previewer manual (PagedModule.Previewer), não o polyfill
// automático: o polyfill reescreveria o documento inteiro do app.
// E a paginação roda dentro de um IFRAME isolado, por dois motivos
// medidos: (1) o chunker do Paged.js lê cssRules de todas as folhas
// do documento e lança SecurityError nas cross-origin do app
// (Google Fonts/unpkg); (2) os estilos injetados pelo polisher não
// vazam para o app nem o app vaza para o documento. Dentro do iframe
// só entram a folha paginada e fontes do sistema — nada externo.
// O conteúdo é montado dos dados do plano (nunca raspando a tela) e
// o botão Imprimir/PDF imprime o iframe: o PDF sai pelo "Salvar como
// PDF" do navegador, vetorial e com texto selecionável.
//
// Não substitui as exportações existentes: PDF do servidor
// (/api/export/pdf), DOCX e Google Docs seguem como estavam. Se o
// bundle não carregar ou a paginação falhar, cai para window.print()
// da tela atual (comportamento anterior), nunca tela branca.
//
// API: window.DocenteImpressao = {
//   htmlDoPlano(plan, opts), cssPaginado(), seloOrigem(hab, pool),
//   abrirPrevia(plan, opts) -> Promise<{paginas}|null>, fecharPrevia()
// }
// opts: { professor, turma, pool } — professor/turma são texto livre
// já resolvido por quem chama; pool é o catálogo para o selo de origem.
(function () {
  'use strict';

  var VENDOR_SRC = './static/js/vendor/paged.min.js?v=0.5.0';
  var overlayAtual = null;

  function esc(valor) {
    if (typeof window !== 'undefined' && typeof window.escapeExportHtml === 'function') {
      return window.escapeExportHtml(valor);
    }
    if (valor === null || valor === undefined) return '';
    return String(valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function texto(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
  }

  function lista(valor) {
    return Array.isArray(valor)
      ? valor.filter(function (v) { return v !== null && v !== undefined && v !== ''; })
      : [];
  }

  // Parágrafos: quebra dupla vira <p>, quebra simples vira <br>.
  function paragrafos(valor) {
    var t = texto(typeof valor === 'string' ? valor : '');
    if (!t) return '';
    return t.split(/\n{2,}/).map(function (bloco) {
      return '<p>' + esc(bloco).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  // Selo de origem da habilidade: só pela tag explícita do catálogo
  // (window.SkillOrigin), nunca inferido pelo formato do código.
  // Código fora do catálogo (ex.: plano antigo citando sintético
  // removido na limpeza) recebe selo honesto, sem fingir oficialidade.
  function seloOrigem(hab, pool) {
    var codigo = texto(hab && (hab.codigo || hab.code));
    var achada = null;
    if (codigo && Array.isArray(pool)) {
      for (var i = 0; i < pool.length; i++) {
        if (pool[i] && String(pool[i].codigo || '').trim() === codigo) { achada = pool[i]; break; }
      }
    }
    var origem = achada || hab || {};
    var so = (typeof window !== 'undefined' && window.SkillOrigin) || null;
    if (so && so.isRn(origem)) return { rotulo: 'Diretrizes do RN', classe: 'selo-rn' };
    if (so && so.isBnccComputacao(origem)) return { rotulo: 'BNCC Computação', classe: 'selo-comp' };
    if (so && so.isBncc(origem)) return { rotulo: 'BNCC', classe: 'selo-bncc' };
    return { rotulo: 'Origem não confirmada', classe: 'selo-desconhecido' };
  }

  function turmaDoPlano(plan, opts) {
    var direta = texto(opts && opts.turma) || texto(plan.class_name) || texto(plan.turma);
    if (direta) return direta;
    var desc = texto(plan.turmaDescricao);
    if (desc.indexOf('Turma: ') === 0) return desc.split(' (')[0].replace('Turma: ', '').trim();
    return '';
  }

  function professorDoPlano(plan, opts) {
    return texto(opts && opts.professor) || texto(plan.professor) || texto(plan.professor_nome) || '';
  }

  function dataDoPlano(plan) {
    if (typeof window !== 'undefined' && typeof window.formatPlanDate === 'function') {
      try { return window.formatPlanDate(plan); } catch (e) { /* segue sem data */ }
    }
    return '';
  }

  // Documento do plano (conteúdo que o Paged.js pagina), classes pg-*
  // escopadas em .docente-paged.
  function htmlDoPlano(planBruto, opts) {
    var plan = planBruto || {};
    var pool = (opts && opts.pool) || [];
    var tema = texto(plan.tema || plan.title) || 'Plano de Aula';
    var serieComp = '';
    if (typeof window !== 'undefined' && typeof window.resolveSerieComponente === 'function') {
      try { serieComp = window.resolveSerieComponente(plan, pool); } catch (e) { serieComp = ''; }
    }
    if (!serieComp) {
      serieComp = [texto(plan.serie), texto(plan.disciplina || plan.componente)].filter(Boolean).join(': ');
    }
    var professor = professorDoPlano(plan, opts);
    var turma = turmaDoPlano(plan, opts);
    var data = dataDoPlano(plan);
    var habilidades = lista(plan.habilidades);
    var materiais = lista(plan.materiais_necessarios);
    var preparacao = lista(plan.preparacao_necessaria);
    var equivocos = lista(plan.equivocos_comuns);
    var atividades = lista(plan.atividades);
    var recursos = (typeof window !== 'undefined' && typeof window.recursosDigitaisDoExport === 'function')
      ? window.recursosDigitaisDoExport(plan) : lista(plan.recursos_digitais);
    var avaliacao = plan.avaliacao || {};

    var numero = 0;
    function secao(titulo, corpo) {
      if (!corpo) return '';
      numero += 1;
      return '<section class="pg-secao"><h2>' + numero + '. ' + esc(titulo) + '</h2>' + corpo + '</section>';
    }
    function listaHtml(itens) {
      if (!itens.length) return '';
      return '<ul class="pg-lista">' + itens.map(function (item) {
        return '<li>' + esc(typeof item === 'string' ? item : (item && (item.texto || item.descricao)) || '') + '</li>';
      }).join('') + '</ul>';
    }

    var meta = [
      serieComp ? '<div><span>Componente / Série</span><strong>' + esc(serieComp) + '</strong></div>' : '',
      turma ? '<div><span>Turma</span><strong>' + esc(turma) + '</strong></div>' : '',
      professor ? '<div><span>Professor(a)</span><strong>' + esc(professor) + '</strong></div>' : '',
      texto(plan.duracao) ? '<div><span>Duração</span><strong>' + esc(plan.duracao) + '</strong></div>' : '',
      texto(plan.metodologia) ? '<div><span>Metodologia</span><strong>' + esc(plan.metodologia) + '</strong></div>' : '',
      plan.dua_ativo ? '<div><span>DUA</span><strong><span class="pg-selo selo-dua">DUA ATIVO</span></strong></div>' : '',
      data ? '<div><span>Data</span><strong>' + esc(data) + '</strong></div>' : '',
    ].join('');

    var habilidadesHtml = habilidades.length
      ? '<table class="pg-tabela pg-habilidades"><thead><tr><th class="pg-col-codigo">Código</th><th>Habilidade</th><th class="pg-col-origem">Origem</th></tr></thead><tbody>'
        + habilidades.map(function (hab) {
            var selo = seloOrigem(hab, pool);
            return '<tr><td class="pg-codigo">' + esc(hab.codigo || '—') + '</td>'
              + '<td>' + esc(hab.descricao || hab.habilidade || '') + '</td>'
              + '<td><span class="pg-selo ' + selo.classe + '">' + esc(selo.rotulo) + '</span></td></tr>';
          }).join('')
        + '</tbody></table>'
      : '';

    // Fase 4 MEC: alinhamento recalculado da camada (ou do campo salvo
    // da geração); fora das 109, seção ausente.
    var matrizLinhas = (typeof window !== 'undefined' &&
      typeof window.linhasAlinhamentoMatrizEdm === 'function')
      ? window.linhasAlinhamentoMatrizEdm(
          habilidades, null, plan.alinhamento_matriz_edm)
      : [];
    var matrizHtml = matrizLinhas.length
      ? listaHtml(matrizLinhas.slice(1)) : '';

    var recursosHtml = recursos.length
      ? recursos.map(function (r) {
          return '<div class="pg-cartao"><p class="pg-cartao-titulo">'
            + (r.url ? '<a href="' + esc(r.url) + '">' + esc(r.titulo || r.id || 'Recurso') + '</a>' : esc(r.titulo || r.id || 'Recurso'))
            + (r.tipo ? ' <span class="pg-selo selo-comp">' + esc(r.tipo) + '</span>' : '') + '</p>'
            + (r.descricao ? '<p>' + esc(r.descricao) + '</p>' : '')
            + (r.dica_professor ? '<p><strong>Dica para o professor:</strong> ' + esc(r.dica_professor) + '</p>' : '')
            + (r.dica_aluno ? '<p><strong>Dica para o aluno:</strong> ' + esc(r.dica_aluno) + '</p>' : '')
            + (r.fonte ? '<p class="pg-fonte">Fonte: ' + esc(r.fonte)
              + ((typeof window !== 'undefined' && window.RecursosSelector && window.RecursosSelector.statusLinkInfo(r))
                ? ' · ' + esc(window.RecursosSelector.statusLinkInfo(r).texto) : '') + '</p>' : '')
            + (r.link_substituido_em ? '<p class="pg-fonte">Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.</p>' : '')
            + '</div>';
        }).join('')
      : '';

    var equivocosHtml = equivocos.length
      ? equivocos.map(function (eq) {
          var titulo = typeof eq === 'string' ? eq : (eq.equivoco || '');
          return '<div class="pg-cartao pg-cartao-alerta"><p class="pg-cartao-titulo">' + esc(titulo)
            + (eq && eq.onde_abordar ? ' <span class="pg-fonte">(abordar em: ' + esc(eq.onde_abordar) + ')</span>' : '')
            + '</p>'
            + (eq && eq.estrategias ? '<p><strong>Estratégia:</strong> ' + esc(eq.estrategias) + '</p>' : '')
            + '</div>';
        }).join('')
      : '';

    var atividadesHtml = atividades.length
      ? '<table class="pg-tabela pg-atividades"><thead><tr><th class="pg-col-tempo">Tempo</th><th>Atividade</th></tr></thead><tbody>'
        + atividades.map(function (atv, i) {
            var partes = [];
            if (atv.visao_geral) partes.push('<p><strong>Visão geral:</strong> ' + esc(atv.visao_geral) + '</p>');
            if (atv.descricao) partes.push('<p><strong>Desenvolvimento:</strong> ' + esc(atv.descricao).replace(/\n/g, '<br>') + '</p>');
            if (atv.equivoco_comum) partes.push('<p><strong>Intervenção:</strong> ' + esc(atv.equivoco_comum) + '</p>');
            if (atv.diferenciacao) partes.push('<p><strong>Diferenciação:</strong> ' + esc(atv.diferenciacao) + '</p>');
            return '<tr><td class="pg-tempo">' + esc(atv.tempo || (i === 0 ? 'Início' : '—')) + '</td>'
              + '<td><h3>' + esc(atv.titulo || ('Atividade ' + (i + 1))) + '</h3>' + partes.join('') + '</td></tr>';
          }).join('')
        + '</tbody></table>'
      : '';

    var avaliacaoHtml = (texto(avaliacao.tarefa || avaliacao.ticket_saida) || texto(avaliacao.resposta_exemplar))
      ? (texto(avaliacao.tarefa || avaliacao.ticket_saida)
          ? '<div class="pg-cartao"><p class="pg-cartao-titulo">Tarefa / Ticket de saída</p>' + paragrafos(avaliacao.tarefa || avaliacao.ticket_saida) + '</div>' : '')
        + (texto(avaliacao.resposta_exemplar)
          ? '<div class="pg-cartao"><p class="pg-cartao-titulo">Resposta exemplar esperada</p>' + paragrafos(avaliacao.resposta_exemplar) + '</div>' : '')
      : '';

    return '<article class="docente-paged">'
      + '<header class="pg-capa">'
      + '<p class="pg-marca">DocenteIA <span>Planejamento curricular BNCC &amp; Diretrizes do RN</span></p>'
      + '<h1 class="pg-tema">' + esc(tema) + '</h1>'
      + (meta ? '<div class="pg-meta">' + meta + '</div>' : '')
      + '</header>'
      + secao('Visão Geral da Aula', paragrafos(plan.visao_geral))
      + secao('Habilidades da BNCC & Diretrizes do RN', habilidadesHtml)
      + secao('Alinhamento — Matriz EDM (MEC/SEB, dez/2026)', matrizHtml)
      + secao('Materiais Necessários', listaHtml(materiais))
      + secao('Recursos Digitais & Sugestões', recursosHtml)
      + secao('Preparação Prévia', listaHtml(preparacao))
      + secao('Equívocos Comuns & Estratégias Pedagógicas', equivocosHtml)
      + secao('Sequência Didática (Atividades)', atividadesHtml)
      + secao('Avaliação da Aprendizagem & Ticket de Saída', avaliacaoHtml)
      + '<section class="pg-secao pg-assinaturas"><h2>Assinaturas &amp; Validação Institucional</h2>'
      + '<div class="pg-assinatura-grade">'
      + '<div><div class="pg-linha"></div><strong>Assinatura do(a) Professor(a)</strong>'
      + '<span>' + esc(professor || 'Docente Responsável') + '</span></div>'
      + '<div><div class="pg-linha"></div><strong>Coordenação Pedagógica</strong>'
      + '<span>Visto / Homologação</span></div>'
      + '</div></section>'
      + '</article>';
  }

  // Folha paginada: A4, margens institucionais, cabeçalho corrido com
  // marca + tema (string-set), rodapé com página X de Y. Fontes do
  // sistema apenas (nada externo dentro do iframe — ver cabeçalho).
  function cssPaginado() {
    return [
      '@page {',
      '  size: A4 portrait;',
      '  margin: 18mm 16mm 16mm 16mm;',
      '  @top-left { content: "DocenteIA"; font-family: Arial, Helvetica, sans-serif; font-size: 8pt; font-weight: 700; color: #0866ff; }',
      '  @top-right { content: string(pgTema); font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #64748b; }',
      '  @bottom-left { content: "Plano de aula — BNCC & Diretrizes do RN"; font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #64748b; }',
      '  @bottom-right { content: "Página " counter(page) " de " counter(pages); font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #64748b; }',
      '}',
      '.docente-paged { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; line-height: 1.5; color: #0f172a; }',
      '.docente-paged .pg-tema { string-set: pgTema content(text); font-size: 20pt; line-height: 1.2; margin: 2mm 0 4mm 0; color: #0b2a5b; }',
      '.docente-paged .pg-marca { font-size: 9pt; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #0866ff; margin: 0; }',
      '.docente-paged .pg-marca span { font-weight: 600; text-transform: none; letter-spacing: 0; color: #64748b; }',
      '.docente-paged .pg-capa { border-bottom: 2.5pt solid #0866ff; padding-bottom: 4mm; margin-bottom: 5mm; break-inside: avoid; }',
      '.docente-paged .pg-meta { display: flex; flex-wrap: wrap; gap: 3mm 8mm; }',
      '.docente-paged .pg-meta div span { display: block; font-size: 7.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #64748b; }',
      '.docente-paged .pg-meta div strong { font-size: 10pt; color: #0f172a; }',
      '.docente-paged .pg-secao { margin-bottom: 5mm; }',
      '.docente-paged .pg-secao h2 { font-size: 12pt; color: #0b2a5b; border-bottom: 1pt solid #bfdbfe; padding-bottom: 1.2mm; margin: 0 0 3mm 0; break-after: avoid; }',
      '.docente-paged .pg-secao h3 { font-size: 10.5pt; margin: 0 0 1.5mm 0; color: #0b2a5b; break-after: avoid; }',
      '.docente-paged p { margin: 0 0 2.2mm 0; text-align: justify; orphans: 3; widows: 3; }',
      '.docente-paged .pg-lista { margin: 0; padding-left: 6mm; }',
      '.docente-paged .pg-lista li { margin-bottom: 1.2mm; break-inside: avoid; }',
      '.docente-paged .pg-tabela { width: 100%; border-collapse: collapse; font-size: 9.5pt; }',
      '.docente-paged .pg-tabela th { background: #e7f0ff; color: #0b2a5b; text-align: left; padding: 2mm; border: .5pt solid #bfdbfe; }',
      '.docente-paged .pg-tabela td { padding: 2mm; border: .5pt solid #dbeafe; vertical-align: top; }',
      '.docente-paged .pg-tabela tr { break-inside: avoid; }',
      '.docente-paged .pg-col-codigo { width: 24mm; }',
      '.docente-paged .pg-col-origem { width: 30mm; }',
      '.docente-paged .pg-col-tempo { width: 22mm; }',
      '.docente-paged .pg-codigo { font-family: Consolas, "Courier New", monospace; font-weight: 700; color: #0b2a5b; white-space: nowrap; }',
      '.docente-paged .pg-tempo { font-weight: 700; color: #0866ff; white-space: nowrap; }',
      '.docente-paged .pg-selo { display: inline-block; font-size: 7.5pt; font-weight: 800; padding: .4mm 2mm; border-radius: 8pt; border: .5pt solid; white-space: nowrap; }',
      '.docente-paged .selo-bncc { color: #0b4fa8; background: #e7f0ff; border-color: #93c5fd; }',
      '.docente-paged .selo-comp { color: #5b21b6; background: #f5f3ff; border-color: #c4b5fd; }',
      '.docente-paged .selo-rn { color: #065f46; background: #ecfdf5; border-color: #6ee7b7; }',
      '.docente-paged .selo-dua { color: #ffffff; background: #00b87a; border-color: #00b87a; }',
      '.docente-paged .selo-desconhecido { color: #92400e; background: #fffbeb; border-color: #fcd34d; }',
      '.docente-paged .pg-cartao { border: .5pt solid #dbeafe; border-radius: 2mm; padding: 2.5mm 3mm; margin-bottom: 2.5mm; break-inside: avoid; }',
      '.docente-paged .pg-cartao-alerta { border-color: #fde68a; background: #fffdf5; }',
      '.docente-paged .pg-cartao-titulo { font-weight: 700; color: #0b2a5b; text-align: left; }',
      '.docente-paged .pg-cartao a { color: #0866ff; text-decoration: none; word-break: break-all; }',
      '.docente-paged .pg-fonte { font-size: 8.5pt; color: #64748b; }',
      '.docente-paged .pg-assinaturas { break-inside: avoid; margin-top: 8mm; }',
      '.docente-paged .pg-assinatura-grade { display: flex; gap: 12mm; text-align: center; }',
      '.docente-paged .pg-assinatura-grade > div { flex: 1; }',
      '.docente-paged .pg-assinatura-grade span { display: block; font-size: 8.5pt; color: #64748b; }',
      '.docente-paged .pg-linha { border-bottom: .7pt solid #475569; margin: 12mm 4mm 2mm 4mm; }',
    ].join('\n');
  }

  // Carrega o bundle dentro do iframe da prévia (isolamento acima).
  function loadVendorNoFrame(frame) {
    var doc = frame.contentDocument;
    var win = frame.contentWindow;
    if (win.PagedModule && win.PagedModule.Previewer) {
      return Promise.resolve(win.PagedModule);
    }
    return new Promise(function (resolve, reject) {
      var script = doc.createElement('script');
      script.src = new URL(VENDOR_SRC, window.location.href).href;
      script.onload = function () {
        if (win.PagedModule && win.PagedModule.Previewer) resolve(win.PagedModule);
        else reject(new Error('bundle do Paged.js sem PagedModule.Previewer'));
      };
      script.onerror = function () { reject(new Error('falha ao carregar o Paged.js')); };
      doc.head.appendChild(script);
    });
  }

  // Documento mínimo do iframe: fundo neutro, páginas centradas com
  // sombra na tela; na impressão, só as páginas, uma por folha.
  function prepararFrame(frame) {
    var doc = frame.contentDocument;
    doc.open();
    doc.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">'
      + '<title>Plano de aula — impressão paginada</title><style>'
      + 'html,body{margin:0;padding:0;background:#e2e8f0;}'
      + 'body{padding:24px 12px 40px;}'
      + '.pagedjs_pages{display:flex;flex-direction:column;align-items:center;gap:24px;}'
      + '.pagedjs_page{background:#ffffff;color:#0f172a;box-shadow:0 18px 44px -18px rgba(15,23,42,.45);flex:none;}'
      + '@media print{html,body{background:#ffffff;}body{padding:0;}'
      + '.pagedjs_pages{display:block;}'
      + '.pagedjs_page{box-shadow:none;margin:0;page-break-after:always;break-after:page;}'
      + '.pagedjs_page:last-child{page-break-after:auto;break-after:auto;}}'
      + '</style></head><body><div id="palco"></div></body></html>');
    doc.close();
    return doc;
  }

  function fecharPrevia() {
    if (overlayAtual && overlayAtual.parentNode) {
      overlayAtual.parentNode.removeChild(overlayAtual);
    }
    overlayAtual = null;
  }

  // Overlay da prévia: barra azul com Imprimir/PDF e Fechar; o iframe
  // mostra as páginas A4 sobre fundo neutro, roláveis.
  function montarOverlay(tema) {
    fecharPrevia();
    var overlay = document.createElement('div');
    overlay.className = 'docente-paged-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Prévia de impressão paginada do plano');
    overlay.innerHTML = ''
      + '<div class="docente-paged-barra">'
      + '<div class="docente-paged-barra-titulo"><strong>Prévia de impressão</strong>'
      + '<span>' + esc(tema) + '</span></div>'
      + '<span class="docente-paged-status" role="status">Paginando…</span>'
      + '<button type="button" class="docente-paged-btn docente-paged-btn-primario" data-acao="imprimir" disabled>Imprimir / PDF</button>'
      + '<button type="button" class="docente-paged-btn" data-acao="fechar">Fechar</button>'
      + '</div>'
      + '<iframe class="docente-paged-frame" title="Páginas A4 do plano"></iframe>';
    document.body.appendChild(overlay);
    overlayAtual = overlay;
    overlay.querySelector('[data-acao="fechar"]').addEventListener('click', fecharPrevia);
    overlay.querySelector('[data-acao="imprimir"]').addEventListener('click', function () {
      var frame = overlay.querySelector('.docente-paged-frame');
      if (frame && frame.contentWindow) {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      }
    });
    overlay.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') fecharPrevia();
    });
    return overlay;
  }

  // Abre a prévia paginada. Resolve { paginas } ou null se caiu para
  // a impressão da tela (bundle/paginação indisponível).
  function abrirPrevia(planBruto, opts) {
    opts = opts || {};
    var pool = opts.pool
      || (window.allLocalSkills && window.allLocalSkills.length > 0 ? window.allLocalSkills : (window._bncc_skills_cache || []));
    var plan = planBruto || window.activePlanView;
    if (!plan) { window.print(); return Promise.resolve(null); }
    if (typeof window.normalizePlanData === 'function') {
      try { plan = window.normalizePlanData(plan, pool); } catch (e) { /* usa o bruto */ }
    }
    if (typeof window.conservaRecursosDigitais === 'function') {
      plan = window.conservaRecursosDigitais(plan, planBruto || plan);
    }
    // normalizePlanData descarta class_name/turmaDescricao: turma e
    // professor do cabeçalho vêm do plano original, não do normalizado.
    var turmaOriginal = turmaDoPlano(planBruto || {}, opts);
    var professorOriginal = professorDoPlano(planBruto || {}, opts);
    var tema = texto(plan.tema || plan.title) || 'Plano de Aula';
    var overlay = montarOverlay(tema);
    var frame = overlay.querySelector('.docente-paged-frame');
    var status = overlay.querySelector('.docente-paged-status');
    var btnImprimir = overlay.querySelector('[data-acao="imprimir"]');
    var doc = prepararFrame(frame);
    var palco = doc.getElementById('palco');

    return loadVendorNoFrame(frame).then(function (PagedModule) {
      var previewer = new PagedModule.Previewer();
      var conteudo = htmlDoPlano(plan, { professor: professorOriginal, turma: turmaOriginal, pool: pool });
      var fonte = {};
      fonte[window.location.href] = cssPaginado();
      return previewer.preview(conteudo, [fonte], palco);
    }).then(function (flow) {
      var paginas = doc.querySelectorAll('.pagedjs_page').length
        || (flow && flow.pages && flow.pages.length) || 0;
      status.textContent = paginas + (paginas === 1 ? ' página A4' : ' páginas A4');
      btnImprimir.disabled = false;
      btnImprimir.focus();
      return { paginas: paginas };
    }).catch(function (err) {
      console.warn('[impressao-paginada] prévia indisponível, impressão da tela:', err);
      fecharPrevia();
      if (typeof window.showNotification === 'function') {
        window.showNotification('Prévia paginada indisponível: abrindo a impressão da tela.');
      }
      window.print();
      return null;
    });
  }

  var api = {
    htmlDoPlano: htmlDoPlano,
    cssPaginado: cssPaginado,
    seloOrigem: seloOrigem,
    abrirPrevia: abrirPrevia,
    fecharPrevia: fecharPrevia,
  };
  if (typeof window !== 'undefined') window.DocenteImpressao = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
