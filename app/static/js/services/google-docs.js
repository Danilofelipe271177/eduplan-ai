// ═══════════════════════════════════════════════════════════════════════
// GOOGLE DOCS SEM OAUTH — módulo EduDocs.
//
// Fluxo honesto: copia o conteúdo formatado (HTML + texto puro) para a
// área de transferência e abre docs.new (documento em branco) na conta
// Google do próprio professor, que cola com Ctrl+V / toque longo. A
// DocenteIA não acessa o Drive de ninguém e nenhum documento é criado
// automaticamente — o título vai como cabeçalho do conteúdo colado.
//
// A ordem copiar-antes-de-abrir evita o erro de foco do clipboard
// (depois que a aba nova ganha foco, a cópia na aba antiga é negada).
// O resultado real (copiou? aba abriu?) vai para o DocsExportModal via
// evento 'eduplan:docs-export'; nada aqui afirma sucesso sem conferir.
// ═══════════════════════════════════════════════════════════════════════
(function () {
  var URL_DOCS_NOVO = 'https://docs.new';
  var emAndamento = false;

  function esc(valor) {
    if (typeof window.escapeExportHtml === 'function') return window.escapeExportHtml(valor);
    if (valor === null || valor === undefined) return '';
    return String(valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function texto(valor) {
    if (valor === null || valor === undefined) return '';
    return typeof valor === 'string' ? valor : JSON.stringify(valor, null, 2);
  }

  function paragrafos(valor) {
    return texto(valor).split(/\n\n+/).filter(Boolean)
      .map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
  }

  function lista(itens) {
    var validos = (Array.isArray(itens) ? itens : []).filter(function (i) { return texto(i).trim(); });
    if (!validos.length) return '';
    return '<ul>' + validos.map(function (i) { return '<li>' + esc(texto(i)) + '</li>'; }).join('') + '</ul>';
  }

  function secao(titulo, corpoHtml) {
    if (!corpoHtml) return '';
    return '<h2>' + esc(titulo) + '</h2>' + corpoHtml;
  }

  // ── Conteúdo do plano (mesmas seções do DOCX) ──────────────────────
  function htmlDoPlano(planoBruto) {
    var plano = planoBruto || {};
    var titulo = texto(plano.tema || plano.title || 'Plano de Aula');
    var serieComponente = typeof window.resolveSerieComponente === 'function'
      ? window.resolveSerieComponente(plano, []) : texto(plano.serie_componente || plano.disciplina || '');
    var habilidades = Array.isArray(plano.habilidades) ? plano.habilidades : [];
    var recursos = typeof window.recursosDigitaisDoExport === 'function'
      ? window.recursosDigitaisDoExport(plano) : (Array.isArray(plano.recursos_digitais) ? plano.recursos_digitais : []);
    var atividades = Array.isArray(plano.atividades) ? plano.atividades : [];
    var avaliacao = plano.avaliacao || {};
    var objetivos = plano.objetivos || plano.objetivos_aprendizagem || plano.objetivos_de_aprendizagem;

    var partes = [];
    partes.push('<h1>' + esc(titulo) + '</h1>');
    if (serieComponente) partes.push('<p><strong>' + esc(serieComponente) + '</strong></p>');
    if (plano.dua_ativo) {
      partes.push('<p><strong>DUA ATIVO</strong> — Desenho Universal para a Aprendizagem aplicado neste plano (representação, ação e expressão, engajamento).</p>');
    }
    var meta = [];
    if (plano.duracao) meta.push('<strong>Duração:</strong> ' + esc(texto(plano.duracao)));
    if (plano.metodologia) meta.push('<strong>Metodologia:</strong> ' + esc(texto(plano.metodologia)));
    if (plano.turma || plano.class_name) meta.push('<strong>Turma:</strong> ' + esc(texto(plano.turma || plano.class_name)));
    if (meta.length) partes.push('<p>' + meta.join(' · ') + '</p>');

    partes.push(secao('Visão geral da aula', paragrafos(plano.visao_geral)));
    if (Array.isArray(objetivos) && objetivos.length) {
      partes.push(secao('Objetivos de aprendizagem', lista(objetivos.map(texto))));
    } else if (objetivos) {
      partes.push(secao('Objetivos de aprendizagem', paragrafos(objetivos)));
    }
    if (habilidades.length) {
      partes.push(secao('Habilidades da BNCC & Diretrizes do RN',
        '<ul>' + habilidades.map(function (h) {
          if (typeof h === 'string') return '<li>' + esc(h) + '</li>';
          var codigo = h && (h.codigo || h.code || '');
          var descricao = h && (h.descricao || h.description || '');
          return '<li>' + (codigo ? '<strong>' + esc(codigo) + '</strong> — ' : '') + esc(descricao) + '</li>';
        }).join('') + '</ul>'));
    }
    partes.push(secao('Materiais necessários', lista(plano.materiais_necessarios)));
    if (recursos.length) {
      partes.push(secao('Recursos Digitais & Sugestões', recursos.map(function (r) {
        var status = window.RecursosSelector && typeof window.RecursosSelector.statusLinkInfo === 'function'
          ? window.RecursosSelector.statusLinkInfo(r) : null;
        var linhas = ['<p><strong>' + esc(r.titulo || r.id || 'Recurso') + '</strong>'
          + (r.tipo ? ' [' + esc(r.tipo) + ']' : '')];
        if (r.url) linhas.push('<br><a href="' + esc(r.url) + '">' + esc(r.url) + '</a>');
        if (r.descricao) linhas.push('<br>' + esc(r.descricao));
        if (r.fonte || status) linhas.push('<br>Fonte: ' + esc(r.fonte || '') + (status ? ' · ' + esc(status.texto) : ''));
        if (r.link_substituido_em) linhas.push('<br>Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.');
        if (r.dica_professor) linhas.push('<br><strong>Dica para o professor:</strong> ' + esc(r.dica_professor));
        if (r.dica_aluno) linhas.push('<br><strong>Dica para o aluno:</strong> ' + esc(r.dica_aluno));
        linhas.push('</p>');
        return linhas.join('');
      }).join('')));
    }
    partes.push(secao('Preparação prévia', lista(plano.preparacao_necessaria)));
    var equivocos = Array.isArray(plano.equivocos_comuns) ? plano.equivocos_comuns : [];
    if (equivocos.length) {
      partes.push(secao('Equívocos comuns & estratégias pedagógicas', equivocos.map(function (eq) {
        if (typeof eq === 'string') return '<p>' + esc(eq) + '</p>';
        var linhas = ['<p><strong>' + esc(texto(eq.equivoco || eq)) + '</strong>'];
        if (eq.onde_abordar) linhas.push(' (Onde abordar: ' + esc(texto(eq.onde_abordar)) + ')');
        if (eq.estrategias) linhas.push('<br><strong>Estratégia:</strong> ' + esc(texto(eq.estrategias)));
        linhas.push('</p>');
        return linhas.join('');
      }).join('')));
    }
    if (atividades.length) {
      partes.push(secao('Sequência didática (atividades)', atividades.map(function (atv, idx) {
        var a = atv || {};
        var linhas = ['<h3>' + esc(texto(a.titulo || ('Atividade ' + (idx + 1)))) + '</h3>'];
        if (a.duracao || a.tempo) linhas.push('<p><strong>Duração:</strong> ' + esc(texto(a.duracao || a.tempo)) + '</p>');
        if (a.visao_geral) linhas.push('<p><strong>Visão geral:</strong> ' + esc(texto(a.visao_geral)) + '</p>');
        if (a.descricao) linhas.push(paragrafos(a.descricao));
        if (a.equivoco_comum) linhas.push('<p><strong>Intervenção:</strong> ' + esc(texto(a.equivoco_comum)) + '</p>');
        if (a.diferenciacao) linhas.push('<p><strong>Diferenciação (apoio & extensão):</strong> ' + esc(texto(a.diferenciacao)) + '</p>');
        return linhas.join('');
      }).join('')));
    }
    var ticket = avaliacao.ticket_saida || avaliacao.tarefa;
    var exemplar = avaliacao.resposta_exemplar;
    if (ticket || exemplar) {
      partes.push(secao('Avaliação da aprendizagem & ticket de saída',
        (ticket ? '<p><strong>Tarefa / ticket de saída:</strong></p>' + paragrafos(ticket) : '')
        + (exemplar ? '<p><strong>Resposta exemplar esperada:</strong></p>' + paragrafos(exemplar) : '')));
    }
    return partes.filter(Boolean).join('\n');
  }

  function htmlParaTexto(html) {
    var div = document.createElement('div');
    div.innerHTML = String(html || '')
      .replace(/<\/(h1|h2|h3|p|li)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n');
    return (div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  function textoDoPlano(plano) {
    return htmlParaTexto(htmlDoPlano(plano));
  }

  // ── Conteúdo do material de apoio ──────────────────────────────────
  // Texto completo pelo mesmo construtor da cópia do modal (sem
  // truncamento, gabarito incluído); HTML estruturado por cima dele.
  function htmlDoMaterial(materialBruto) {
    var material = materialBruto || {};
    var titulo = texto(material.title || material.titulo || 'Material de apoio');
    var corpoTexto = '';
    if (window.EduPlanSupportDocx && typeof window.EduPlanSupportDocx.buildCopyText === 'function') {
      try { corpoTexto = window.EduPlanSupportDocx.buildCopyText(material) || ''; } catch (e) { corpoTexto = ''; }
    }
    if (!corpoTexto) corpoTexto = texto(material.overview || material.instructions || '');

    var partes = ['<h1>' + esc(titulo) + '</h1>'];
    if (material.overview) partes.push(secao('Visão geral', paragrafos(material.overview)));
    if (material.objective) partes.push(secao('Objetivo', paragrafos(material.objective)));
    if (material.instructions) partes.push(secao('Instruções', paragrafos(material.instructions)));

    var questoes = Array.isArray(material.questions) ? material.questions : [];
    if (questoes.length) {
      partes.push(secao('Questões', questoes.map(function (q, i) {
        var quest = q || {};
        var linhas = ['<p><strong>' + (i + 1) + '.</strong> ' + esc(texto(quest.statement)) + '</p>'];
        if (Array.isArray(quest.options) && quest.options.length) {
          linhas.push('<ol type="A">' + quest.options.map(function (o) {
            return '<li>' + esc(texto(o)) + '</li>';
          }).join('') + '</ol>');
        }
        if (quest.explanation) linhas.push('<p><em>Comentário:</em> ' + esc(texto(quest.explanation)) + '</p>');
        return linhas.join('');
      }).join('')));
    }

    var momentos = Array.isArray(material.timeline) ? material.timeline : [];
    if (momentos.length) {
      partes.push(secao('Momentos', momentos.map(function (t, i) {
        var tl = t || {};
        var linhas = ['<h3>' + esc(texto(tl.time || ('Momento ' + (i + 1)))) + '</h3>'];
        if (tl.teacher_action) linhas.push('<p><strong>Professor:</strong> ' + esc(texto(tl.teacher_action)) + '</p>');
        if (tl.student_activity) linhas.push('<p><strong>Estudante:</strong> ' + esc(texto(tl.student_activity)) + '</p>');
        return linhas.join('');
      }).join('')));
    }

    if (material.formative_eval) partes.push(secao('Avaliação formativa', paragrafos(material.formative_eval)));

    var gabarito = Array.isArray(material.answer_key) ? material.answer_key : [];
    if (gabarito.length) {
      partes.push(secao('Gabarito', '<ul>' + gabarito.map(function (g, i) {
        var gab = g || {};
        var numero = gab.number !== undefined && gab.number !== null && gab.number !== '' ? gab.number : i + 1;
        return '<li><strong>' + esc(texto(numero)) + ':</strong> ' + esc(texto(gab.answer))
          + (gab.comment ? ' — ' + esc(texto(gab.comment)) : '') + '</li>';
      }).join('') + '</ul>'));
    }

    // Campo estruturado que o HTML acima não cobriu não se perde: o texto
    // completo da cópia já traz os extras; se ele for maior que o HTML,
    // anexa como seção de campos adicionais.
    var html = partes.filter(Boolean).join('\n');
    var textoDoHtml = htmlParaTexto(html);
    var marcadorExtras = corpoTexto.indexOf('CAMPOS ADICIONAIS:');
    if (marcadorExtras !== -1) {
      html += '\n' + secao('Campos adicionais',
        paragrafos(corpoTexto.slice(marcadorExtras + 'CAMPOS ADICIONAIS:'.length).trim()));
    }
    var textoFinal = corpoTexto && corpoTexto.indexOf(titulo) !== -1
      ? corpoTexto : htmlParaTexto(html);
    return { html: html, texto: textoFinal };
  }

  // ── Cópia rica (HTML + texto puro) ─────────────────────────────────
  // Retorna { ok, formato: 'rico' | 'texto' | null } sem afirmar o que
  // não conferiu: só resolve ok depois que a promessa do clipboard fecha.
  async function copiar(conteudo) {
    var html = (conteudo && conteudo.html) || '';
    var textoPuro = (conteudo && conteudo.texto) || htmlParaTexto(html);
    if (!html && !textoPuro) return { ok: false, formato: null, motivo: 'sem-conteudo' };
    var clipboard = navigator && navigator.clipboard;
    if (clipboard && typeof clipboard.write === 'function' && typeof window.ClipboardItem === 'function') {
      try {
        var item = {};
        if (html) item['text/html'] = new Blob([html], { type: 'text/html' });
        item['text/plain'] = new Blob([textoPuro], { type: 'text/plain' });
        await clipboard.write([new window.ClipboardItem(item)]);
        return { ok: true, formato: html ? 'rico' : 'texto' };
      } catch (e) { /* cai para texto puro abaixo */ }
    }
    if (clipboard && typeof clipboard.writeText === 'function') {
      try {
        await clipboard.writeText(textoPuro);
        return { ok: true, formato: 'texto' };
      } catch (e) {
        return { ok: false, formato: null, motivo: 'copia-negada' };
      }
    }
    return { ok: false, formato: null, motivo: 'sem-api' };
  }

  function notificar(mensagem) {
    if (typeof window.showNotification === 'function') window.showNotification(mensagem);
  }

  function abrirModalInstrucoes(detalhe) {
    try {
      window.dispatchEvent(new CustomEvent('eduplan:docs-export', { detail: detalhe }));
    } catch (e) { /* sem modal, a notificação já explicou o estado */ }
  }

  // ── Abrir: copiar, depois docs.new, depois instruções honestas ────
  async function abrir(opcoes) {
    var opts = opcoes || {};
    if (emAndamento) return { modo: 'manual', aba: null, motivo: 'em-andamento', copiado: false };
    emAndamento = true;
    try {
      var copia = await copiar({ html: opts.html, texto: opts.texto });
      if (!copia.ok) {
        notificar('Não foi possível copiar o conteúdo para o Google Docs. Use “Copiar de novo” na janela ou baixe o DOCX.');
        abrirModalInstrucoes({
          html: opts.html || '', texto: opts.texto || '', titulo: opts.titulo || '',
          motivo: 'copia', copiado: false, abaAberta: false,
          onDownloadDocx: opts.onDownloadDocx || null,
        });
        return { modo: 'manual', aba: null, motivo: 'copia', copiado: false };
      }

      var aba = null;
      try { aba = window.open(URL_DOCS_NOVO, '_blank', 'noopener'); } catch (e) { aba = null; }
      var abaAberta = !!aba;
      if (abaAberta) {
        notificar(copia.formato === 'rico'
          ? 'Conteúdo copiado com formatação. Cole no documento em branco que abriu (Ctrl+V ou toque longo → Colar).'
          : 'Conteúdo copiado como texto. Cole no documento em branco que abriu (Ctrl+V ou toque longo → Colar).');
      } else {
        notificar('Conteúdo copiado, mas a aba do Google Docs foi bloqueada. Abra pelo botão da janela de instruções.');
      }
      abrirModalInstrucoes({
        html: opts.html || '', texto: opts.texto || '', titulo: opts.titulo || '',
        motivo: abaAberta ? null : 'popup', copiado: true, abaAberta: abaAberta,
        formato: copia.formato, onDownloadDocx: opts.onDownloadDocx || null,
      });
      return {
        modo: abaAberta ? 'docs' : 'manual',
        aba: aba, motivo: abaAberta ? null : 'popup',
        copiado: true, formato: copia.formato,
      };
    } finally {
      emAndamento = false;
    }
  }

  window.EduDocs = {
    abrir: abrir,
    copiar: copiar,
    htmlDoPlano: htmlDoPlano,
    textoDoPlano: textoDoPlano,
    htmlDoMaterial: htmlDoMaterial,
    URL_DOCS_NOVO: URL_DOCS_NOVO,
  };
})();
