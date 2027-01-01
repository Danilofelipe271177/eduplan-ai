// EduPlan AI — Export Service Functions
// Depends on global: normalizePlanData, showNotification, html2pdf, XLSX

// ── RECURSOS DIGITAIS DO PLANO (catálogo enriquecido) ──
window.escapeExportHtml = function escapeExportHtml(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

window.recursosDigitaisDoExport = function recursosDigitaisDoExport(plano) {
  // Mesmo caminho da tela: estado do link atualizado e substituição de
  // link quebrado em plano salvo, sem quebrar a exportação.
  if (typeof window.recursosDigitaisDoPlano === 'function') {
    try {
      const doPlano = window.recursosDigitaisDoPlano(plano);
      if (Array.isArray(doPlano) && doPlano.length > 0) return doPlano;
    } catch (err) { /* cai para a foto salva abaixo */ }
  }
  const recursos = plano && plano.recursos_digitais;
  if (Array.isArray(recursos)) {
    const diretos = recursos.filter(r => r && typeof r === 'object');
    if (diretos.length > 0) return diretos;
  }
  if (typeof window.recursosDigitaisDoPlano === 'function') {
    try {
      const resolvidos = window.recursosDigitaisDoPlano(plano);
      if (Array.isArray(resolvidos) && resolvidos.length > 0) return resolvidos;
    } catch (err) {
      return [];
    }
  }
  return [];
};

window.conservaRecursosDigitais = function conservaRecursosDigitais(plano, planoOriginal) {
  if (!plano || !planoOriginal) return plano;
  if (Array.isArray(plano.recursos_digitais)) return plano;
  const recursos = window.recursosDigitaisDoExport(planoOriginal);
  if (recursos.length > 0) plano.recursos_digitais = recursos;
  return plano;
};

window.blocoRecursosAlunoHtml = function blocoRecursosAlunoHtml(plano) {
  const recursos = window.recursosDigitaisDoExport(plano);
  if (!recursos.length) return '';
  const esc = window.escapeExportHtml;
  const itens = recursos.map(r => `
      <p style="margin: 0 0 4pt 0; font-size: 10pt;">
        <strong>${esc(r.titulo || r.id || 'Recurso')}</strong>${r.url ? ` — <a href="${esc(r.url)}" style="color: #166534;">${esc(r.url)}</a>` : ''}
        ${r.dica_aluno ? `<br/><span style="font-size: 9.5pt; color: #166534;">${esc(r.dica_aluno)}</span>` : ''}
      </p>`).join('');
  return `
    <div style="background-color: #f0fdf4; border: 1pt solid #bbf7d0; border-radius: 6pt; padding: 6pt 10pt; margin-top: 10pt;">
      <p style="margin: 0 0 4pt 0; font-size: 11pt; font-weight: bold; color: #14532d;">Recursos para acompanhar a aula</p>${itens}
    </div>`;
};

window.blocoRecursosProfessorHtml = function blocoRecursosProfessorHtml(plano) {
  const recursos = window.recursosDigitaisDoExport(plano);
  if (!recursos.length) return '';
  const esc = window.escapeExportHtml;
  const itens = recursos.map(r => `
      <p style="margin: 0 0 5pt 0; font-size: 10pt;">
        <strong>${esc(r.titulo || r.id || 'Recurso')}</strong>${r.tipo ? ` <span style="font-size: 8.5pt; color: #6d28d9;">[${esc(r.tipo)}]</span>` : ''}
        ${r.url ? `<br/><a href="${esc(r.url)}" style="color: #5b21b6;">${esc(r.url)}</a>` : ''}
        ${r.dica_professor ? `<br/><span style="color: #4c1d95;">${esc(r.dica_professor)}</span>` : ''}
      </p>`).join('');
  return `
    <div style="background-color: #f5f3ff; border: 1pt solid #ddd6fe; border-radius: 6pt; padding: 6pt 10pt; margin-top: 10pt;">
      <p style="margin: 0 0 4pt 0; font-size: 11pt; font-weight: bold; color: #4c1d95;">Recursos e ferramentas sugeridas</p>${itens}
    </div>`;
};

window.baixarDocHtmlLocal = function baixarDocHtmlLocal(htmlContent, filename) {
  const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
};


// Fase 4 MEC: bloco discreto de alinhamento à Matriz EDM nas
// exportações locais (só habilidades nas 109; fora, string vazia).
window.blocoAlinhamentoMatrizHtml = function blocoAlinhamentoMatrizHtml(plano) {
  if (typeof window.linhasAlinhamentoMatrizEdm !== 'function') return '';
  const codigos = window.cestaDoPlano(plano || {});
  const linhas = window.linhasAlinhamentoMatrizEdm(
    codigos, null, plano && plano.alinhamento_matriz_edm);
  if (!linhas.length) return '';
  const esc = window.escapeExportHtml;
  const itens = linhas.slice(1).map(l =>
    `<li style="margin: 0 0 3pt 0;">${esc(l)}</li>`).join('');
  return `
    <div style="background-color: #eef2ff; border: 1pt solid #c7d2fe; border-radius: 6pt; padding: 6pt 10pt; margin-top: 10pt;">
      <p style="margin: 0 0 4pt 0; font-size: 10pt; font-weight: bold; color: #3730a3;">${esc(linhas[0])}</p>
      <ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt; color: #1e293b;">${itens}</ul>
    </div>`;
};

// ── RESOLUÇÃO DE COMPONENTE/SÉRIE (cabeçalho de impressão e exportação) ──
window.cestaDoPlano = function cestaDoPlano(plano) {
  const fontes = [plano.habilidades, plano.skills, plano.skill_codes, plano.habilidades_bncc_selecionadas, plano.basket];
  for (let i = 0; i < fontes.length; i++) {
    const fonte = fontes[i];
    if (Array.isArray(fonte) && fonte.length > 0) return fonte;
    if (typeof fonte === 'string' && fonte.trim()) return [fonte.trim()];
  }
  return [];
};

window.resolveComponenteDoPlano = function resolveComponenteDoPlano(plan, pool) {
  const plano = plan || {};
  const direto = [plano.disciplina, plano.componente, plano.area]
    .map(v => (typeof v === 'string' ? v.trim() : ''))
    .filter(v => v)[0];
  if (direto) return direto;
  const serieComp = String(plano.serie_componente || '').trim();
  if (serieComp.indexOf(':') !== -1) {
    const embutido = serieComp.slice(serieComp.lastIndexOf(':') + 1).trim();
    if (embutido) return embutido;
  }
  const derivado = typeof window.deriveComponente === 'function'
    ? String(window.deriveComponente(window.cestaDoPlano(plano), pool) || '').trim()
    : '';
  return derivado || 'Componente Curricular';
};

window.resolveSerieComponente = function resolveSerieComponente(plan, pool) {
  const plano = plan || {};
  const serieComp = String(plano.serie_componente || '').trim();
  if (serieComp) return serieComp;
  const componente = window.resolveComponenteDoPlano(plano, pool);
  const serie = String(plano.serie || '').trim();
  if (serie && componente) return `${serie}: ${componente}`;
  return componente || serie || 'Componente Curricular';
};

window.linhaAuditoriaHabilidades = function linhaAuditoriaHabilidades(plan, pool) {
  const plano = plan || {};
  const codigos = [];
  window.cestaDoPlano(plano).forEach(h => {
    const codigo = typeof h === 'string' ? h : (h && (h.codigo || h['código'] || h.code));
    const limpo = codigo ? String(codigo).trim() : '';
    if (limpo && codigos.indexOf(limpo) === -1) codigos.push(limpo);
  });
  if (!codigos.length) return '';
  return `Habilidades: ${codigos.join(', ')} — ${window.resolveComponenteDoPlano(plano, pool)}`;
};

// ── EXPORTAR PLANO PARA PDF A4 ──
// Primário: PDF vetorial gerado pelo backend (reportlab) em /api/export/pdf.
// Fallback: foto do DOM #a4-plan-sheet via html2pdf (offline / backend fora do ar).
window.exportPlanToA4PDF = async function(planToExport) {
  const plan = planToExport || window.activePlanView;
  if (!plan) { window.print(); return; }
  if (planToExport && planToExport.id !== (window.activePlanView && window.activePlanView.id)) {
    window.setActivePlanView && window.setActivePlanView(planToExport);
    window.setCurrentView && window.setCurrentView('lesson_plan');
  }

  const pool = (window.allLocalSkills && window.allLocalSkills.length > 0) ? window.allLocalSkills : (window._bncc_skills_cache || []);
  const normalizado = window.normalizePlanData ? window.normalizePlanData(plan, pool) : plan;
  const plano = window.conservaRecursosDigitais ? window.conservaRecursosDigitais(normalizado, plan) : normalizado;
  const tema = String(plano.tema || plano.title || 'bncc').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'bncc';
  const filename = `plano_aula_${tema}.pdf`;

  window.showNotification && window.showNotification('Gerando PDF A4 vetorial (reportlab)...');
  try {
    const response = await fetch('/api/export/pdf', {
      method: 'POST',
      headers: window.EduAuth ? window.EduAuth.headers({ 'Content-Type': 'application/json' }) : { 'Content-Type': 'application/json' },
      body: JSON.stringify(plano),
    });
    if (response.status === 401) window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));
    const ctype = (response.headers && response.headers.get('content-type')) || '';
    if (!response.ok || ctype.indexOf('pdf') === -1) throw new Error(`Serviço de PDF retornou status ${response.status}`);
    const blob = await response.blob();
    if (!blob || !blob.size) throw new Error('PDF vazio');
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    window.showNotification && window.showNotification('Download do PDF do Plano concluído com sucesso!');
    return;
  } catch (apiErr) {
    console.warn('Backend /api/export/pdf indisponível. Fallback html2pdf (foto do DOM):', apiErr);
    window.showNotification && window.showNotification('Servidor indisponível: gerando PDF localmente...');
  }

  setTimeout(() => {
    const element = document.getElementById('a4-plan-sheet');
    if (!element) {
      window.print();
      return;
    }
    if (window.html2pdf) {
      const opt = {
        margin: [10, 10, 15, 10],
        filename,
        image: { type: 'jpeg', quality: 1.0 },
        html2canvas: {
          scale: 3,
          useCORS: true,
          letterRendering: true,
          scrollY: 0,
          onclone: (clonedDoc) => {
            const el = clonedDoc.getElementById('a4-plan-sheet');
            if (el) {
              el.style.border = 'none';
              el.style.borderRadius = '0px';
              el.style.boxShadow = 'none';
              el.style.outline = 'none';
            }
          }
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], before: '.pdf-section' }
      };
      window.html2pdf().set(opt).from(element).save().then(() => {
        window.showNotification && window.showNotification('Download do PDF do Plano concluído com sucesso!');
      }).catch((err) => {
        console.error('Erro no html2pdf, abrindo impressão nativa:', err);
        window.print();
      });
    } else {
      window.print();
    }
  }, 200);
};

// ── EXPORTAR PLANO PARA DOCX ──
window.exportPlanToDocx = async function(planToExport) {
  const rawPlan = planToExport || window.activePlanView;
  const pool = (window.allLocalSkills && window.allLocalSkills.length > 0) ? window.allLocalSkills : (window._bncc_skills_cache || []);
  const plan = window.conservaRecursosDigitais(
    window.normalizePlanData ? window.normalizePlanData(rawPlan, pool) : rawPlan,
    rawPlan
  );

  const filenameTema = (plan.tema || 'plano_aula')
    .replace(/[/\\?%*:|"<> ]+/g, '_')
    .toLowerCase()
    .trim() || 'plano_aula';

  window.showNotification && window.showNotification('Gerando arquivo Word (.docx) oficial...');

  try {
    const response = await fetch('/api/export/docx', {
      method: 'POST',
      headers: window.EduAuth ? window.EduAuth.headers({ 'Content-Type': 'application/json' }) : { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
    if (response.status === 401) window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));

    if (!response.ok) {
      throw new Error(`Servidor de exportação retornou status ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plano_aula_${filenameTema}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    window.showNotification && window.showNotification('Download do documento Word (.docx) concluído com sucesso!');
    return;
  } catch (apiErr) {
    console.warn('Backend /api/export/docx offline ou falhou. Ativando fallback resiliente (.doc)...', apiErr);
    window.showNotification && window.showNotification('Gerando arquivo Word (.doc) alternativo...');
  }

  try {
    const escapeHtml = (str) => {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    };

    const formatText = (text) => {
      if (!text) return '';
      return escapeHtml(text).replace(/\n\n+/g, '</p><p style="margin: 0 0 6pt 0; text-align: justify; line-height: 1.45;">').replace(/\n/g, '<br/>');
    };

    const tema = escapeHtml(plan.tema || 'Plano de Aula');
    const serieComponente = escapeHtml(window.resolveSerieComponente(plan, pool));
    const auditoria = escapeHtml(window.linhaAuditoriaHabilidades(plan, pool));
    const duracao = escapeHtml(plan.duracao || '2 aulas (100 min)');
    const metodologia = escapeHtml(plan.metodologia || 'Metodologias Ativas');
    const aiEngine = escapeHtml(plan.ai_engine || 'DocenteIA');
    const visaoGeral = formatText(plan.visao_geral);

    const habilidades = Array.isArray(plan.habilidades) ? plan.habilidades : [];
    const materiais = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : [];
    const preparacao = Array.isArray(plan.preparacao_necessaria) ? plan.preparacao_necessaria : [];
    const equivocos = Array.isArray(plan.equivocos_comuns) ? plan.equivocos_comuns : [];
    const atividades = Array.isArray(plan.atividades) ? plan.atividades : [];
    const avaliacao = plan.avaliacao || {};
    const recursos = window.recursosDigitaisDoExport(plan);
    // Numeração contínua: sem a seção 4 (recursos vazios), a Preparação Prévia
    // assume o nº 4 e as seções seguintes recuam uma casa.
    const temRecursos = recursos.length > 0;
    const numSec = (comRecursos, semRecursos) => (temRecursos ? comRecursos : semRecursos);

    const preparacaoHtml = `<h2>${numSec(5, 4)}. Preparação Prévia</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${preparacao.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul></td></tr>
            </table>`;

    const recursosHtml = `<h2>4. Recursos Digitais &amp; Sugestões</h2>
            ${recursos.map(r => `
        <table style="background-color: #f8fafc; border: 1pt solid #cbd5e1; border-radius: 6pt; margin-bottom: 6pt; padding: 6pt 8pt;">
          <tr>
            <td>
              <p style="margin: 0 0 2pt 0; font-size: 10pt; font-weight: bold; color: #1e1b4b;">${r.url ? `<a href="${escapeHtml(r.url)}" style="color: #1d4ed8; text-decoration: none;">${escapeHtml(r.titulo || r.id || 'Recurso')}</a>` : escapeHtml(r.titulo || r.id || 'Recurso')}${r.tipo ? ` <span style="background-color: #eef2ff; border: 1pt solid #c7d2fe; border-radius: 8pt; padding: 0 6pt; font-size: 8pt; font-weight: bold; color: #3730a3; text-transform: uppercase;">${escapeHtml(r.tipo)}</span>` : ''}</p>
              ${r.url ? `<p style="margin: 0 0 2pt 0; font-size: 8.5pt; color: #64748b; font-family: Consolas, monospace; word-break: break-all;">${escapeHtml(r.url)}</p>` : ''}
              ${r.descricao ? `<p style="margin: 0 0 2pt 0; font-size: 9.5pt; color: #334155; text-align: justify;">${escapeHtml(r.descricao)}</p>` : ''}
              ${r.fonte ? `<p style="margin: 0 0 2pt 0; font-size: 8.5pt; color: #64748b;">Fonte: ${escapeHtml(r.fonte)}${window.RecursosSelector && window.RecursosSelector.statusLinkInfo(r) ? ` · ${escapeHtml(window.RecursosSelector.statusLinkInfo(r).texto)}` : ''}</p>` : ''}
              ${r.link_substituido_em ? `<p style="margin: 0 0 2pt 0; font-size: 8.5pt; color: #92400e;">Link anterior saiu do ar. Um recurso equivalente entrou no lugar — o plano continua o mesmo.</p>` : ''}
              ${r.dica_professor ? `<p style="margin: 0 0 2pt 0; font-size: 9pt; color: #1e3a8a;"><strong>Dica para o professor:</strong> ${escapeHtml(r.dica_professor)}</p>` : ''}
              ${r.dica_aluno ? `<p style="margin: 0; font-size: 9pt; color: #065f46;"><strong>Dica para o aluno:</strong> ${escapeHtml(r.dica_aluno)}</p>` : ''}
            </td>
          </tr>
        </table>
      `).join('')}`;

    const htmlContent = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8">
  <title>${tema}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 { size: 595.3pt 841.9pt; margin: 56.7pt 56.7pt 56.7pt 56.7pt; }
    div.Section1 { page: Section1; }
    body { font-family: 'Calibri', 'Aptos', Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #0f172a; margin: 0; padding: 0; }
    p { margin: 0 0 6pt 0; line-height: 1.45; }
    h1 { font-size: 18pt; font-weight: bold; color: #0f172a; margin: 0 0 6pt 0; }
    h2 { font-size: 11.5pt; font-weight: bold; color: #1e1b4b; text-transform: uppercase; border-bottom: 1.5pt solid #cbd5e1; padding-bottom: 3pt; margin-top: 13pt; margin-bottom: 7pt; }
    h3 { font-size: 11pt; font-weight: bold; color: #1e1b4b; margin: 0 0 4pt 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 7pt; }
    .avoid-break { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="Section1">
    <table style="width: 100%; border-bottom: 2.5pt solid #1e1b4b; padding-bottom: 8pt; margin-bottom: 12pt;">
      <tr>
        <td><span style="font-size: 9.5pt; font-weight: bold; color: #312e81; text-transform: uppercase;">${serieComponente}</span></td>
        <td style="text-align: right;"><span style="background-color: #eef2ff; border: 1pt solid #c7d2fe; border-radius: 10pt; padding: 2pt 8pt; font-size: 8.5pt; font-weight: bold; color: #3730a3;">★ Alinhado à BNCC &amp; Diretrizes do RN</span></td>
      </tr>
      <tr><td colspan="2" style="padding-top: 6pt;"><h1>${tema}</h1></td></tr>
      ${auditoria ? `<tr><td colspan="2" style="padding-top: 2pt; font-size: 9pt; color: #475569;">${auditoria}</td></tr>` : ''}
      ${plan.dua_ativo ? `<tr><td colspan="2" style="padding-top: 4pt;"><span style="background-color: #00b87a; color: #ffffff; border-radius: 10pt; padding: 2pt 8pt; font-size: 8.5pt; font-weight: bold;">DUA ATIVO</span></td></tr>` : ''}
      <tr>
        <td colspan="2">
          <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 10pt; margin-top: 4pt;">
            <tr>
              <td style="font-size: 9.5pt;"><strong>Duração:</strong> ${duracao}</td>
              <td style="font-size: 9.5pt;"><strong>Metodologia:</strong> ${metodologia}</td>
              <td style="font-size: 9.5pt; text-align: right;"><strong>Motor IA:</strong> <span style="font-family: Consolas, monospace; color: #64748b;">${aiEngine}</span></td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div class="avoid-break">
      <h2>1. Visão Geral da Aula</h2>
      <p style="text-align: justify;">${visaoGeral}</p>
    </div>

    <div class="avoid-break">
      <h2>2. Habilidades da BNCC &amp; Diretrizes do RN</h2>
      ${habilidades.map(h => `
        <table style="background-color: #f8fafc; border: 1pt solid #cbd5e1; border-radius: 6pt; margin-bottom: 6pt;">
          <tr>
            <td style="width: 85pt; background-color: #1e1b4b; color: #ffffff; font-weight: bold; font-family: Consolas, monospace; font-size: 9.5pt; text-align: center; padding: 6pt 4pt; vertical-align: middle;">
              ${escapeHtml(h.codigo || 'BNCC')}
            </td>
            <td style="padding: 6pt 10pt; font-size: 10pt; color: #1e293b; text-align: justify; vertical-align: middle;">
              ${escapeHtml(h.descricao)}
            </td>
          </tr>
        </table>
      `).join('')}
      ${window.blocoAlinhamentoMatrizHtml(plan)}
    </div>

    <div class="avoid-break">
      <table style="width: 100%;">
        <tr>
          <td style="width: 48%; vertical-align: top; padding-right: 2%;">
            <h2>3. Materiais Necessários</h2>
            <table style="background-color: #f8fafc; border: 1pt solid #e2e8f0; border-radius: 6pt; padding: 6pt 8pt;">
              <tr><td><ul style="margin: 0; padding-left: 14pt; font-size: 9.5pt;">${materiais.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></td></tr>
            </table>
          </td>
          <td style="width: 48%; vertical-align: top; padding-left: 2%;">
            ${recursos.length > 0 ? recursosHtml : preparacaoHtml}
          </td>
        </tr>
      </table>
    </div>

    ${recursos.length > 0 ? `<div class="avoid-break">${preparacaoHtml}</div>` : ''}

    <div class="avoid-break">
      <h2>${numSec(6, 5)}. Equívocos Comuns &amp; Estratégias Pedagógicas</h2>
      ${equivocos.map(eq => `
        <table style="background-color: #fffdf5; border-left: 3pt solid #d97706; border: 1pt solid #fef3c7; border-left-width: 3pt; border-radius: 4pt; margin-bottom: 6pt; padding: 6pt 8pt;">
          <tr>
            <td>
              <p style="margin: 0 0 2pt 0; font-size: 9.5pt; font-weight: bold; color: #92400e;">
                ⚠ ${escapeHtml(eq.equivoco || eq)} ${eq.onde_abordar ? `<span style="font-weight: normal; color: #b45309;">(Onde abordar: ${escapeHtml(eq.onde_abordar)})</span>` : ''}
              </p>
              ${eq.estrategias ? `<p style="margin: 0; font-size: 9pt; color: #78350f; text-align: justify;"><strong>Estratégia:</strong> ${escapeHtml(eq.estrategias)}</p>` : ''}
            </td>
          </tr>
        </table>
      `).join('')}
    </div>

    <div>
      <h2>${numSec(7, 6)}. Sequência Didática (Atividades)</h2>
      ${atividades.map((atv, idx) => `
        <div class="avoid-break" style="margin-bottom: 8pt;">
          <table style="border: 1pt solid #cbd5e1; border-top: 2.5pt solid #312e81; border-radius: 6pt; padding: 8pt 10pt; margin-bottom: 4pt;">
            <tr>
              <td>
                <h3 style="margin-bottom: 4pt;">${escapeHtml(atv.titulo || `Atividade ${idx + 1}`)}</h3>
                ${atv.visao_geral ? `<p style="font-size: 9.5pt; color: #334155; margin-bottom: 4pt;"><strong>Visão Geral:</strong> ${escapeHtml(atv.visao_geral)}</p>` : ''}
                ${atv.descricao ? `<p style="font-size: 9.5pt; color: #1e293b; text-align: justify; margin-bottom: 4pt;"><strong>Desenvolvimento:</strong> ${formatText(atv.descricao)}</p>` : ''}
                ${atv.equivoco_comum ? `<div style="background-color: #fffdf0; border-left: 2.5pt solid #f59e0b; padding: 4pt 6pt; font-size: 9pt; color: #78350f; margin-bottom: 4pt;"><strong>Intervenção:</strong> ${escapeHtml(atv.equivoco_comum)}</div>` : ''}
                ${atv.diferenciacao ? `<div style="background-color: #f0fdf4; border-left: 2.5pt solid #10b981; padding: 4pt 6pt; font-size: 9pt; color: #065f46;"><strong>Diferenciação (Apoio &amp; Extensão):</strong> ${escapeHtml(atv.diferenciacao)}</div>` : ''}
              </td>
            </tr>
          </table>
        </div>
      `).join('')}
    </div>

    <div class="avoid-break">
      <h2>${numSec(8, 7)}. Avaliação da Aprendizagem &amp; Ticket de Saída</h2>
      <table style="background-color: #f5f3ff; border: 1.5pt solid #c4b5fd; border-radius: 6pt; padding: 8pt 10pt;">
        <tr>
          <td>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Tarefa / Ticket de Saída:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify; margin-bottom: 6pt;">
              ${formatText(avaliacao.ticket_saida || avaliacao.tarefa || 'Síntese reflexiva dos conceitos trabalhados.')}
            </div>
            <p style="font-size: 10pt; font-weight: bold; color: #4c1d95; margin-bottom: 2pt;">Resposta Exemplar Esperada:</p>
            <div style="background-color: #ffffff; border: 1pt solid #ddd6fe; border-radius: 4pt; padding: 5pt 8pt; font-size: 9.5pt; text-align: justify;">
              ${formatText(avaliacao.resposta_exemplar || 'Demonstração de pensamento crítico e domínio dos objetivos da aula.')}
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="avoid-break" style="margin-top: 20pt; padding-top: 10pt; border-top: 1.5pt solid #94a3b8;">
      <table style="width: 100%;">
        <tr>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Assinatura do(a) Professor(a)</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Docente Responsável</span>
          </td>
          <td style="width: 10%;"></td>
          <td style="width: 45%; text-align: center;">
            <div style="border-bottom: 1pt solid #475569; width: 85%; margin: 24pt auto 4pt auto;"></div>
            <strong style="font-size: 9.5pt;">Coordenação Pedagógica</strong><br/>
            <span style="font-size: 8.5pt; color: #64748b;">Validação Curricular</span>
          </td>
        </tr>
      </table>
    </div>
  </div>
</body>
</html>`;

    const filename = `plano_aula_${filenameTema}.doc`;
    const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    window.showNotification && window.showNotification('Download do documento Word (.doc) concluído com sucesso!');
  } catch (err) {
    console.error('Erro no fallback DOC:', err);
    window.showNotification && window.showNotification('Falha ao exportar documento Word.');
  }
};

// ── ABRIR O PLANO NO GOOGLE DOCS ──
// Mesmo par de normalizacao do DOCX (normalizePlanData + conservaRecursosDigitais),
// senao o documento colado no Docs perderia habilidades derivadas e recursos.
// A aba e a copia vivem em EduDocs.abrir (google-docs.js): la a ordem
// copiar-antes-de-abrir e o que evita o erro de foco do clipboard.
window.openPlanInGoogleDocs = async function(planToExport, skillsPool) {
  const rawPlan = planToExport || window.activePlanView;
  const pool = (Array.isArray(skillsPool) && skillsPool.length > 0)
    ? skillsPool
    : ((window.allLocalSkills && window.allLocalSkills.length > 0) ? window.allLocalSkills : (window._bncc_skills_cache || []));
  const plan = window.conservaRecursosDigitais(
    window.normalizePlanData ? window.normalizePlanData(rawPlan, pool) : rawPlan,
    rawPlan
  );

  const docs = window.EduDocs;
  if (!docs || typeof docs.abrir !== 'function') {
    window.showNotification && window.showNotification('Não foi possível abrir o Google Docs: módulo de exportação indisponível.');
    // Mesmo vocabulario de EduDocs.abrir (google-docs.js): 'sem-api' aqui e o
    // caso mais forte — o modulo nem carregou, entao nada foi montado nem
    // copiado. O modal da Task 4 nao deve oferecer "Copiar de novo": nao ha o
    // que repetir.
    return { modo: 'manual', aba: null, motivo: 'sem-api' };
  }

  return docs.abrir({
    html: typeof docs.htmlDoPlano === 'function' ? docs.htmlDoPlano(plan) : '',
    texto: typeof docs.textoDoPlano === 'function' ? docs.textoDoPlano(plan) : '',
    titulo: plan.tema || '',
    onDownloadDocx: () => window.exportPlanToDocx(plan),
  });
};

// ── ABRIR MATERIAL DE APOIO NO GOOGLE DOCS (Task 4) ──
// Sem OAuth: copia HTML/texto para a area de transferencia e abre docs.new
// na conta Google do proprio usuario. O download .docx continua disponível
// como acao secundaria (runSupportDocxExport).
window.openSupportMaterialInGoogleDocs = async function(material, preset, plan) {
  const mat = material || {};
  const p = plan || window.activePlanView;

  const docs = window.EduDocs;
  if (!docs || typeof docs.abrir !== 'function') {
    window.showNotification && window.showNotification('Não foi possível abrir o Google Docs: módulo de exportação indisponível.');
    return { modo: 'manual', aba: null, motivo: 'sem-api' };
  }

  const gerado = typeof docs.htmlDoMaterial === 'function' ? docs.htmlDoMaterial(mat) : { html: '', texto: '' };
  const titulo = mat.title || (p && p.tema) || 'Material de apoio';
  return docs.abrir({ html: gerado.html, texto: gerado.texto, titulo });
};

// ── EXPORTAR FICHA DE ATIVIDADES DO ALUNO (.DOCX) ──
window.exportStudentWorksheetDocx = async function(planToExport) {
  const rawPlan = planToExport || window.activePlanView;
  const pool = (window.allLocalSkills && window.allLocalSkills.length > 0) ? window.allLocalSkills : (window._bncc_skills_cache || []);
  const plan = window.conservaRecursosDigitais(
    window.normalizePlanData ? window.normalizePlanData(rawPlan, pool) : rawPlan,
    rawPlan
  );

  const filenameTema = (plan.tema || 'ficha_aluno')
    .replace(/[/\\?%*:|"<> ]+/g, '_')
    .toLowerCase()
    .trim() || 'ficha_aluno';

  window.showNotification && window.showNotification('Gerando Ficha de Atividades do Aluno (.docx)...');

  try {
    const response = await fetch('/api/export/docx/student-worksheet', {
      method: 'POST',
      headers: window.EduAuth ? window.EduAuth.headers({ 'Content-Type': 'application/json' }) : { 'Content-Type': 'application/json' },
      body: JSON.stringify(plan),
    });
    if (response.status === 401) window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));

    if (!response.ok) {
      throw new Error(`Servidor retornou status ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ficha_aluno_${filenameTema}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    window.showNotification && window.showNotification('Download da Ficha do Aluno (.docx) concluído!');
  } catch (err) {
    console.warn('Erro ao exportar Ficha do Aluno:', err);
    const esc = window.escapeExportHtml;
    const tema = esc(plan.tema || 'Ficha de Atividades');
    const atividades = Array.isArray(plan.atividades) ? plan.atividades : [];
    const atividadesHtml = atividades.map((atv, idx) => `
      <p style="margin: 10pt 0 2pt 0; font-size: 11pt; font-weight: bold; color: #14532d;">${idx + 1}. ${esc(atv.titulo || `Atividade ${idx + 1}`)}</p>
      ${atv.descricao ? `<p style="margin: 0 0 4pt 0; font-size: 10pt; text-align: justify;">${esc(atv.descricao)}</p>` : ''}
      <p style="margin: 0; font-size: 10pt; color: #9ca3af;">................................................................................................................</p>`).join('');
    const htmlContent = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${tema}</title></head>
<body style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0f172a;">
  <div style="background-color: #14532d; color: #ffffff; padding: 10pt 14pt;">
    <p style="margin: 0; font-size: 13pt; font-weight: bold;">FICHA DE ATIVIDADES DO ALUNO</p>
    <p style="margin: 2pt 0 0 0; font-size: 10.5pt; color: #dcfce7;">${tema}</p>
  </div>
  <p style="margin: 10pt 0;"><strong>Nome:</strong> ______________________&nbsp;&nbsp;<strong>Turma:</strong> __________&nbsp;&nbsp;<strong>Data:</strong> ___/___/_____</p>
  ${atividadesHtml}
  ${window.blocoRecursosAlunoHtml(plan)}
</body></html>`;
    window.baixarDocHtmlLocal(htmlContent, `ficha_aluno_${filenameTema}.doc`);
    window.showNotification && window.showNotification('Servidor indisponível: Ficha do Aluno gerada localmente.');
  }
};

// ── EXPORTAR ROTEIRO DO PROFESSOR COM GABARITO (.DOCX) ──
window.exportTeacherGuideDocx = async function(planToExport) {
  const rawPlan = planToExport || window.activePlanView;
  const pool = (window.allLocalSkills && window.allLocalSkills.length > 0) ? window.allLocalSkills : (window._bncc_skills_cache || []);
  const plan = window.conservaRecursosDigitais(
    window.normalizePlanData ? window.normalizePlanData(rawPlan, pool) : rawPlan,
    rawPlan
  );

  const filenameTema = (plan.tema || 'roteiro_professor')
    .replace(/[/\\?%*:|"<> ]+/g, '_')
    .toLowerCase()
    .trim() || 'roteiro_professor';

  window.showNotification && window.showNotification('Gerando Roteiro do Professor com Gabarito (.docx)...');

  try {
    const response = await fetch('/api/export/docx/teacher-guide', {
      method: 'POST',
      headers: window.EduAuth ? window.EduAuth.headers({ 'Content-Type': 'application/json' }) : { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: plan, rubric: plan.rubrica_analitica || plan.estagio_2_evidencias?.rubrica_analitica }),
    });
    if (response.status === 401) window.dispatchEvent(new CustomEvent('eduplan:unauthorized'));

    if (!response.ok) {
      throw new Error(`Servidor retornou status ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roteiro_professor_${filenameTema}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    window.showNotification && window.showNotification('Download do Roteiro do Professor (.docx) concluído!');
  } catch (err) {
    console.warn('Erro ao exportar Roteiro do Professor:', err);
    const esc = window.escapeExportHtml;
    const tema = esc(plan.tema || 'Roteiro do Professor');
    const materiais = Array.isArray(plan.materiais_necessarios) ? plan.materiais_necessarios : [];
    const atividades = Array.isArray(plan.atividades) ? plan.atividades : [];
    const atividadesHtml = atividades.map((atv, idx) => `
      <p style="margin: 8pt 0 2pt 0; font-size: 11pt; font-weight: bold; color: #4c1d95;">Momento ${idx + 1}: ${esc(atv.titulo || `Atividade ${idx + 1}`)}</p>
      ${atv.descricao ? `<p style="margin: 0 0 4pt 0; font-size: 10pt; text-align: justify;">${esc(atv.descricao)}</p>` : ''}`).join('');
    const htmlContent = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${tema}</title></head>
<body style="font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #0f172a;">
  <div style="background-color: #4c1d95; color: #ffffff; padding: 10pt 14pt;">
    <p style="margin: 0; font-size: 13pt; font-weight: bold;">ROTEIRO DO PROFESSOR</p>
    <p style="margin: 2pt 0 0 0; font-size: 10.5pt; color: #ede9fe;">${tema}</p>
  </div>
  ${plan.visao_geral ? `<p style="margin: 10pt 0; font-size: 10pt; text-align: justify;">${esc(plan.visao_geral)}</p>` : ''}
  ${materiais.length > 0 ? `<p style="margin: 6pt 0;"><strong>Materiais Necessários:</strong> ${materiais.map(m => esc(m)).join(', ')}</p>` : ''}
  ${atividadesHtml}
  ${window.blocoRecursosProfessorHtml(plan)}
</body></html>`;
    window.baixarDocHtmlLocal(htmlContent, `roteiro_professor_${filenameTema}.doc`);
    window.showNotification && window.showNotification('Servidor indisponível: Roteiro do Professor gerado localmente.');
  }
};

// ── EXPORTAR RUBRICA ANALITICA (.XLSX) ──
window.exportRubricToXLSX = function(plan, rubricState) {
  try {
    window.showNotification && window.showNotification('Gerando planilha Excel (.xlsx) da Rubrica Analítica...');
    const themeTitle = plan?.tema || plan?.title || 'Rubrica Analitica';
    const skillCode = plan?.habilidades?.[0]?.codigo || plan?.habilidades_bncc?.[0] || plan?.habilidade || 'BNCC';
    const skillDesc = plan?.habilidades?.[0]?.descricao || plan?.descricao_habilidade || '';
    const disciplina = plan?.disciplina || 'Componente Curricular';
    const serie = plan?.serie || 'Etapa de Ensino';
    const cleanName = (themeTitle || 'rubrica').replace(/[/\\?%*:|"<>]/g, '_').substring(0, 40);

    const levels = rubricState?.levels || [
      { id: 'em_desenvolvimento', nivel: 'Nível 1', label: 'Em Desenvolvimento' },
      { id: 'basico', nivel: 'Nível 2', label: 'Básico' },
      { id: 'proficiente', nivel: 'Nível 3', label: 'Proficiente' },
      { id: 'avancado', nivel: 'Nível 4', label: 'Avançado' }
    ];

    const dimensions = rubricState?.dimensions || [];

    const wsData = [
      ['DOCENTEIA — PLATAFORMA DE GESTÃO PEDAGÓGICA'],
      ['RUBRICA ANALÍTICA DE AVALIAÇÃO FORMATIVA'],
      [''],
      ['Plano de Aula:', themeTitle],
      ['Componente Curricular:', disciplina],
      ['Ano / Etapa:', serie],
      ['Código BNCC:', skillCode],
      ['Descrição da Habilidade:', skillDesc],
      ['Data de Exportação:', new Date().toLocaleDateString('pt-BR') + ' ' + new Date().toLocaleTimeString('pt-BR')],
      [''],
      ['Dimensão Avaliada', 'Peso (%)', ...levels.map(l => `${l.nivel}: ${l.label}`)]
    ];

    dimensions.forEach(dim => {
      const row = [
        dim.dimensao || 'Nova Dimensão',
        dim.peso !== undefined && dim.peso !== null && dim.peso !== '' ? Number(dim.peso) : 0,
        ...levels.map(l => dim[l.id] || '')
      ];
      wsData.push(row);
    });

    if (rubricState?.criterios && rubricState.criterios.length > 0) {
      wsData.push(['']);
      wsData.push(['CRITÉRIOS DE SUCESSO ESPERADOS:']);
      rubricState.criterios.forEach((c, idx) => {
        wsData.push([`Critério ${idx + 1}`, c]);
      });
    }

    if (rubricState?.instrumento) {
      wsData.push(['']);
      wsData.push(['INSTRUMENTO AVALIATIVO / OBSERVAÇÕES:']);
      wsData.push(['Tipo:', rubricState.instrumento.tipo || 'Geral']);
      wsData.push(['Tarefa:', rubricState.instrumento.tarefa || '']);
    }

    if (window.XLSX && window.XLSX.utils) {
      const wb = window.XLSX.utils.book_new();
      const ws = window.XLSX.utils.aoa_to_sheet(wsData);

      const colWidths = [
        { wch: 32 },
        { wch: 12 },
        ...levels.map(() => ({ wch: 45 }))
      ];
      ws['!cols'] = colWidths;

      window.XLSX.utils.book_append_sheet(wb, ws, 'Rubrica Analítica');
      window.XLSX.writeFile(wb, `rubrica_analitica_${cleanName}.xlsx`);
      window.showNotification && window.showNotification('Planilha Excel (.xlsx) baixada com sucesso!');
      return;
    }

    const csvContent = wsData.map(row =>
      row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(';')
    ).join('\r\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rubrica_analitica_${cleanName}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    window.showNotification && window.showNotification('Planilha exportada com sucesso (formato tabular compatível com Excel)!');
  } catch (err) {
    console.error('Erro na exportação XLSX:', err);
    window.showNotification && window.showNotification('Erro ao exportar planilha Excel.');
  }
};

// ── EXPORTAR RUBRICA PARA PDF ──
window.exportRubricToPDF = function(plan, rubricState) {
  try {
    window.showNotification && window.showNotification('Gerando PDF profissional da Rubrica Analítica...');

    const { levels, dimensions, criterios } = rubricState;
    const themeTitle = plan?.tema || plan?.title || 'Rubrica Analítica';
    const skillCode = plan?.habilidades?.[0]?.codigo || plan?.habilidades_bncc?.[0] || plan?.habilidade || '—';
    const skillDesc = plan?.habilidades?.[0]?.descricao || plan?.descricao_habilidade || '';
    const disciplina = plan?.disciplina || 'Componente Curricular';
    const serie = plan?.serie || 'Etapa de Ensino';
    const totalPeso = dimensions.reduce((s, d) => s + (d.peso || 0), 0);

    const levelColors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#06b6d4'];
    const levelBgColors = ['#fef2f2', '#fffbeb', '#f0fdf4', '#eff6ff', '#faf5ff', '#ecfeff'];

    const dimColorHex = {
      indigo: '#0866ff', emerald: '#059669', amber: '#d97706',
      purple: '#e0245e', cyan: '#0891b2', rose: '#e11d48'
    };
    const dimColorHexLight = {
      indigo: '#e3ecf6', emerald: '#ecfdf5', amber: '#fffbeb',
      purple: '#fce7ee', cyan: '#ecfeff', rose: '#fff1f2'
    };

    const cleanName = (themeTitle || 'rubrica').replace(/[/\\?%*:|"<>]/g, '_').substring(0, 40);

    // H2: escapa dados de IA/usuário interpolados no HTML do PDF (anti-XSS)
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));

    const MARGIN_TOP = 30;
    const MARGIN_LEFT = 30;
    const MARGIN_BOTTOM = 20;
    const MARGIN_RIGHT = 20;

    let html = `
      <div id="rubrica-pdf-content" style="font-family: 'Open Sans', 'Segoe UI', Arial, sans-serif; color: #0f1419; width: 1123px; padding: 0; background: white;">
        <div style="background: linear-gradient(90deg, #0f1419 0%, #0866ff 100%); color: white; padding: 24px ${MARGIN_LEFT + 10}px 20px; margin-bottom: 0;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
            <div>
              <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 2px; opacity: 0.7; margin-bottom: 6px;">DocenteIA — Avaliação Formativa</div>
              <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.5px; margin-bottom: 4px;">Rubrica Analítica de Aprendizagem</div>
              <div style="font-size: 12px; opacity: 0.85;">${esc(disciplina)} • ${esc(serie)}</div>
            </div>
            <div style="text-align: right; font-size: 10px; opacity: 0.7;">
              <div>Data: ${new Date().toLocaleDateString('pt-BR')}</div>
              <div>${dimensions.length} Dimensões • ${levels.length} Níveis</div>
            </div>
          </div>
          <div style="background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; padding: 10px 14px; display: flex; gap: 12px; align-items: center;">
            <span style="background: #f7b928; color: #0f1419; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 4px; font-family: 'Menlo', 'Consolas', monospace;">${esc(skillCode)}</span>
            <span style="font-size: 11px; opacity: 0.9; line-height: 1.4;">${esc(skillDesc)}</span>
          </div>
        </div>

        <div style="background: #f8fafc; padding: 12px ${MARGIN_LEFT + 10}px; border-bottom: 1px solid #e2e8f0;">
          <div style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; margin-bottom: 6px;">Legenda de Proficiência</div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            ${levels.map((lvl, i) => `
              <div style="display: flex; align-items: center; gap: 6px; background: ${levelBgColors[i] || '#f8fafc'}; border: 1px solid ${levelColors[i]}30; border-radius: 6px; padding: 4px 10px;">
                <div style="width: 8px; height: 8px; border-radius: 50%; background: ${levelColors[i]};"></div>
                <span style="font-size: 10px; font-weight: 700; color: ${levelColors[i]};">${esc(lvl.nivel || 'Nível ' + (i+1))}</span>
                <span style="font-size: 10px; color: #64748b;">${esc(lvl.label)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <div style="padding: 16px ${MARGIN_LEFT + 10}px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 11px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
            <thead>
              <tr>
                <th style="background: #1e293b; color: white; padding: 10px 14px; text-align: left; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; width: 160px;">Dimensão</th>
                <th style="background: #1e293b; color: white; padding: 10px 10px; text-align: center; font-weight: 700; font-size: 10px; width: 55px;">Peso</th>
                ${levels.map((lvl, i) => `
                  <th style="background: ${levelColors[i]}; color: white; padding: 10px 12px; text-align: center; font-weight: 700; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px;">
                    ${esc(lvl.nivel || 'Nível ' + (i+1))}<br><span style="font-weight: 400; font-size: 8px; opacity: 0.9;">${esc(lvl.label)}</span>
                  </th>
                `).join('')}
              </tr>
            </thead>
            <tbody>
              ${dimensions.map((dim, dIdx) => {
                const dk = dim.colorKey || 'indigo';
                const bgColor = dIdx % 2 === 0 ? '#ffffff' : '#f8fafc';
                const accentColor = dimColorHex[dk] || '#0866ff';
                const accentLight = dimColorHexLight[dk] || '#e3ecf6';
                return `
                  <tr>
                    <td style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; background: ${accentLight}; border-left: 3px solid ${accentColor};">
                      <div style="font-weight: 700; font-size: 12px; color: #1e293b; margin-bottom: 2px;">${esc(dim.dimensao)}</div>
                    </td>
                    <td style="padding: 12px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; background: ${bgColor};">
                      <span style="background: ${accentColor}; color: white; font-size: 10px; font-weight: 700; padding: 2px 10px; border-radius: 10px;">${dim.peso || 0}%</span>
                    </td>
                    ${levels.map((lvl, i) => `
                      <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; border-left: 1px solid #f1f5f9; background: ${levelBgColors[i]}40; vertical-align: top;">
                        <div style="font-size: 10px; line-height: 1.5; color: #334155;">${esc(dim[lvl.id] || '—')}</div>
                      </td>
                    `).join('')}
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        ${criterios && criterios.length > 0 ? `
        <div style="padding: 0 ${MARGIN_LEFT + 10}px 16px;">
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px;">
            <div style="font-size: 11px; font-weight: 700; color: #166534; margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
              <span style="color: #22c55e;">✓</span> Critérios de Sucesso
            </div>
            <div style="font-size: 9px; color: #64748b; margin-bottom: 6px;">Ao final da sequência didática, espera-se que o estudante:</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px;">
              ${criterios.map(c => `
                <div style="display: flex; align-items: flex-start; gap: 6px; margin-bottom: 4px;">
                  <span style="color: #22c55e; font-size: 10px; margin-top: 1px;">●</span>
                  <span style="font-size: 9px; color: #334155; line-height: 1.4;">${esc(c)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
        ` : ''}

        <div style="background: #f8fafc; padding: 12px ${MARGIN_LEFT + 10}px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
          <div style="font-size: 9px; color: #94a3b8;">
            Gerado por <strong style="color: #0866ff;">DocenteIA</strong> — Plataforma Pedagógica BNCC
          </div>
          <div style="font-size: 9px; color: #94a3b8;">
            Total de pesos: <strong style="color: ${totalPeso === 100 ? '#22c55e' : '#f59e0b'};">${totalPeso}%</strong> • ${new Date().toLocaleDateString('pt-BR')}
          </div>
        </div>
      </div>
    `;

    const container = document.createElement('div');
    container.innerHTML = html;
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    const element = container.querySelector('#rubrica-pdf-content');

    setTimeout(() => {
      if (window.html2pdf) {
        const opt = {
          margin: [MARGIN_TOP, MARGIN_LEFT, MARGIN_BOTTOM, MARGIN_RIGHT],
          filename: `rubrica_analitica_${cleanName}.pdf`,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: {
            scale: 2.5,
            useCORS: true,
            letterRendering: true,
            scrollY: 0
          },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
        };
        window.html2pdf().set(opt).from(element).save().then(() => {
          document.body.removeChild(container);
          window.showNotification && window.showNotification('PDF profissional da rubrica baixado com sucesso!');
        }).catch((err) => {
          console.error('Erro no html2pdf:', err);
          document.body.removeChild(container);
          window.print();
        });
      } else {
        document.body.removeChild(container);
        window.print();
      }
    }, 300);
  } catch (err) {
    console.error('Erro na exportação PDF:', err);
    window.showNotification && window.showNotification('Erro ao gerar PDF da rubrica.');
  }
};

// ── EXPORTAR GRAFO COGNITIVO PARA PDF A4 LANDSCAPE (versão clara) ──
// Raster manual do <svg>: html2canvas não captura classes Tailwind, webfonts nem SMIL
// dentro de SVG inline. Pipeline: clone → inline getComputedStyle → embed fontes
// base64 → fit bbox → fundo claro → canvas 2x → jsPDF (do bundle html2pdf).
// Fallback em todo erro: window.print() (handlePrintGraph com @page landscape).
window._graphFontsB64 = window._graphFontsB64 || null;

window._getGraphFontsB64 = async function() {
  if (window._graphFontsB64) return window._graphFontsB64;
  const cssUrls = [
    'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap',
    'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700;800&display=swap'
  ];
  let out = '';
  for (const u of cssUrls) {
    try {
      const t = await (await fetch(u)).text();
      const urls = [...new Set([...t.matchAll(/url\((https:[^)]+?)\)/g)].map((m) => m[1]))].slice(0, 40);
      let css = t;
      for (const w of urls) {
        try {
          const b = await (await fetch(w)).blob();
          const d = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
          css = css.split(w).join(d);
        } catch (_) { /* mantém URL remota desta fonte */ }
      }
      out += '\n' + css;
    } catch (_) { /* offline: segue com fallbacks */ }
  }
  window._graphFontsB64 = out;
  return out;
};

// Rasteriza o <svg> do grafo em JPEG claro 2x (helper do relatório e do PDF simples).
// Retorna dataUrl ou lança erro.
window._rasterGraphSvg = async function(svgEl, fit) {
  const NS = 'http://www.w3.org/2000/svg';
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', NS);
  clone.setAttribute('width', '900');
  clone.setAttribute('height', '560');
  // 1. Congela estilos computados (Tailwind do documento não viaja no SVG standalone)
  const PROPS = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'fill-opacity', 'opacity', 'text-transform'];
  const origEls = [svgEl, ...svgEl.querySelectorAll('*')];
  const cloneEls = [clone, ...clone.querySelectorAll('*')];
  for (let i = 0; i < origEls.length && i < cloneEls.length; i++) {
    try {
      const cs = window.getComputedStyle(origEls[i]);
      let s = '';
      for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v) s += p + ':' + v + ';'; }
      if (s) cloneEls[i].setAttribute('style', s);
    } catch (_) {}
  }
  // 2. Variante clara econômica (fundo branco, sem grade/margem)
  const bgBase = clone.querySelector('.graph-bg-base');
  if (bgBase) { bgBase.setAttribute('fill', '#ffffff'); bgBase.style.setProperty('fill', '#ffffff'); }
  const bgGrid = clone.querySelector('.graph-bg-grid');
  if (bgGrid) bgGrid.style.setProperty('fill', 'none');
  const bgMargin = clone.querySelector('.graph-bg-margin');
  if (bgMargin) bgMargin.style.setProperty('display', 'none');
  // 3. Fit bbox passado pelo chamador (viewport do momento nunca sai cortado)
  const vp = clone.querySelector('.graph-viewport');
  if (vp && fit) vp.setAttribute('transform', `translate(${fit.panX} ${fit.panY}) scale(${fit.zoom})`);
  // 4. Congela SMIL (dots empilhariam em t=0) e esconde pulsos
  clone.querySelectorAll('animateMotion,animate,set,mpath').forEach((n) => { if (n.parentNode) n.parentNode.removeChild(n); });
  clone.querySelectorAll('.syn-dot').forEach((n) => n.style.setProperty('opacity', '0'));
  // 4b. Task 8: piso de legibilidade também no raster do PDF/relatório (clone não passa
  // pelo handlePrintGraph — a lista de alterações é descartada, clone não é restaurado)
  if (typeof window.nbElevateNodeRadii === 'function') {
    window.nbElevateNodeRadii(clone, window.PRINT_MIN_RADIUS || 7);
  }
  // 5. Embed das fontes (SVG-como-imagem bloqueia requests externos)
  try {
    const fontCss = await window._getGraphFontsB64();
    if (fontCss) {
      const st = document.createElementNS(NS, 'style');
      st.textContent = fontCss;
      clone.insertBefore(st, clone.firstChild);
    }
  } catch (_) {}
  // 6. Raster 2x com fundo branco (jpeg não tem alfa)
  const str = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('raster')); img.src = objUrl; });
    const canvas = document.createElement('canvas');
    canvas.width = 1800; canvas.height = 1120;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.98);
  } finally {
    try { URL.revokeObjectURL(objUrl); } catch (_) {}
  }
};

// ── EXPORTAR GRAFO COMO SVG VETORIAL (fidelidade 1:1 com a tela) ──
// Clona SVG → inlina estilos via getComputedStyle → fundo branco + grade sutil + margem
// → aplica fit pan/zoom → remove SMIL + esconde dots → embute fonts base64 → retorna string SVG
window._exportGraphSvg = async function(svgEl, fit) {
  const NS = 'http://www.w3.org/2000/svg';
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', NS);
  clone.setAttribute('width', '900');
  clone.setAttribute('height', '560');
  clone.setAttribute('viewBox', '0 0 900 560');

  // 1. Congela estilos computados (Tailwind do documento não viaja no SVG standalone)
  const PROPS = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'fill', 'stroke', 'stroke-width', 'stroke-opacity', 'fill-opacity', 'opacity', 'text-transform'];
  const origEls = [svgEl, ...svgEl.querySelectorAll('*')];
  const cloneEls = [clone, ...clone.querySelectorAll('*')];
  for (let i = 0; i < origEls.length && i < cloneEls.length; i++) {
    try {
      const cs = window.getComputedStyle(origEls[i]);
      let s = '';
      for (const p of PROPS) { const v = cs.getPropertyValue(p); if (v) s += p + ':' + v + ';'; }
      if (s) cloneEls[i].setAttribute('style', s);
    } catch (_) {}
  }

  // 2. Fundo branco estilo documento (grade sutil e margem mantidas)
  const bgBase = clone.querySelector('.graph-bg-base');
  if (bgBase) { bgBase.setAttribute('fill', '#ffffff'); bgBase.style.setProperty('fill', '#ffffff'); }
  // .graph-bg-grid (grade pontilhada) e .graph-bg-margin (linha vertical) já vêm no clone — mantemos

  // 3. Fit pan/zoom do viewport atual
  const vp = clone.querySelector('.graph-viewport');
  if (vp && fit) vp.setAttribute('transform', `translate(${fit.panX} ${fit.panY}) scale(${fit.zoom})`);

  // 4. Congela SMIL (dots empilhariam em t=0) e esconde pulsos
  clone.querySelectorAll('animateMotion,animate,set,mpath').forEach((n) => { if (n.parentNode) n.parentNode.removeChild(n); });
  clone.querySelectorAll('.syn-dot').forEach((n) => n.style.setProperty('opacity', '0'));

  // 4b. Task 8: piso de legibilidade também no SVG vetorial exportado (clone não passa
  // pelo handlePrintGraph — a lista de alterações é descartada, clone não é restaurado)
  if (typeof window.nbElevateNodeRadii === 'function') {
    window.nbElevateNodeRadii(clone, window.PRINT_MIN_RADIUS || 7);
  }

  // 5. Embed das fontes (SVG-como-imagem bloqueia requests externos)
  try {
    const fontCss = await window._getGraphFontsB64();
    if (fontCss) {
      const st = document.createElementNS(NS, 'style');
      st.textContent = fontCss;
      clone.insertBefore(st, clone.firstChild);
    }
  } catch (_) {}

  // 6. Serializa e retorna string SVG pronta
  return new XMLSerializer().serializeToString(clone);
};

window.exportGraphToPDF = async function({ svgEl, meta } = {}) {
  const showN = (m) => { window.showNotification && window.showNotification(m); };
  const m = meta || {};
  const clean = String(m.clsName || m.clsId || 'turma').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'turma';
  const today = new Date().toISOString().slice(0, 10);
  const filename = `grafo-cognitivo_${clean}_${today}.pdf`;
  if (!svgEl) { showN('Abra o grafo da turma para exportar o PDF.'); return; }
  if (!window.jspdf) { window.print(); return; }
  showN('Renderizando PDF do grafo...');
  try {
    const dataUrl = await window._rasterGraphSvg(svgEl, m.fit);
    // jsPDF A4 landscape com cabeçalho de identificação
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const title = `Grafo Cognitivo — ${m.clsName || 'Turma'}${m.subject ? ' • ' + m.subject : ''}${m.grade ? ' • ' + m.grade : ''}`;
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.setTextColor(15, 23, 42);
    pdf.text(title, 11.9, 11, { maxWidth: 273 });
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(100, 116, 139);
    pdf.text(`${m.nodesCount != null ? m.nodesCount + ' nós visíveis • ' : ''}${today}`, 11.9, 16);
    pdf.addImage(dataUrl, 'JPEG', 11.9, 19, 273.2, 170);
    pdf.save(filename);
    showN('PDF do grafo baixado com sucesso!');
  } catch (err) {
    console.error('Erro no exportGraphToPDF:', err);
    window.print();
  }
};

// ── RELATÓRIO A4 PROFISSIONAL DO GRAFO (retrato + Figura paisagem) ──
// Monta folha off-screen no padrão .a4-page do plano de aula e compõe PDF misto:
// retrato (cabeçalho, resumo, legenda, tabelas, assinaturas) + paisagem (Figura 1 = mapa).
// Fallback em todo erro: window.print().
window.exportGraphReportToPDF = async function({ svgEl, report } = {}) {
  const showN = (m) => { window.showNotification && window.showNotification(m); };
  const r = report || {};
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const clean = String((r.cls && r.cls.name) || 'turma').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase().trim() || 'turma';
  const today = new Date().toISOString().slice(0, 10);
  const todayBr = new Date().toLocaleDateString('pt-BR');
  const filename = `relatorio-grafo_${clean}_${today}.pdf`;
  if (!svgEl) { showN('Abra o grafo da turma para gerar o relatório.'); return; }
  if (!window.jspdf || !window.html2pdf) { window.print(); return; }
  showN('Montando relatório A4 do grafo...');
  const containers = [];
  try {
    const cls = r.cls || {};
    const prof = r.profile || {};
    const nodes = Array.isArray(r.nodes) ? r.nodes : [];
    const edges = Array.isArray(r.edges) ? r.edges : [];
    const counts = r.counts || {};
    const stats = r.stats || null;
    const notes = Array.isArray(r.notes) ? r.notes : [];
    const TYPE_LABEL = { root: 'Núcleo', bncc: 'BNCC', methodology: 'Metodologia', dua: 'DUA/Inclusão', note: 'Nota de Campo', subnote: 'Subnota/Insight', concept: 'Conceito' };
    const TYPE_COLOR = { root: '#1c9cf0', bncc: '#1c9cf0', methodology: '#f7b928', dua: '#00b87a', note: '#f59e0b', subnote: '#e0245e', concept: '#8b5cf6' };
    const LEGEND = [
      ['#1c9cf0', 'Núcleo da Turma', 'Soma cerebral com os estudantes'],
      ['#1c9cf0', 'Sinapse BNCC', 'Habilidades e competências mobilizadas'],
      ['#f7b928', 'Metodologia Ativa', 'Práticas Maker, projetos e desafios'],
      ['#00b87a', 'Inclusão DUA/AEE', 'Acessibilidade e engajamento adaptativo'],
      ['#f59e0b', 'Nota de Campo', 'Observações e registros docentes'],
      ['#e0245e', 'Subnota / Insight IA', 'Hipóteses e diagnósticos'],
      ['#8b5cf6', 'Conceito / Tag', 'Evidências e tópicos']
    ];
    const secTitle = (t) => `<div style="font-size:15px;font-weight:800;color:#3730a3;margin:18px 0 8px;letter-spacing:.02em;">■ ${esc(t).toUpperCase()}</div>`;
    // — Página 1 (retrato): cabeçalho oficial + resumo + legenda —
    const coverHtml = `
      <div style="font-family:'Open Sans',Arial,sans-serif;color:#0f1419;background:#fff;width:900px;padding:8px 4px;">
        <div style="background:#1e1b4b;color:#fff;border-radius:10px;padding:20px 26px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:.12em;color:#a5b4fc;">DOCENTEIA • GRAFO COGNITIVO BNCC</div>
          <div style="font-size:24px;font-weight:800;margin-top:6px;">${esc(cls.name || 'Turma')} — Mapa Cognitivo</div>
          <div style="font-size:12px;color:#e0e7ff;margin-top:6px;">${esc(cls.subject || '')} • ${esc(cls.grade || '')} • ${esc(cls.shift || '')} • ${esc(cls.students || '')}</div>
        </div>
        <div style="display:flex;gap:16px;margin-top:12px;font-size:12px;color:#334155;">
          <div><b>Escola:</b> ${esc(prof.school || '—')}</div>
          <div><b>Professor(a):</b> ${esc(prof.teacher || '—')}</div>
          <div style="margin-left:auto;"><b>Emitido em:</b> ${esc(todayBr)}</div>
        </div>
        <div style="font-size:12px;color:#334155;margin-top:4px;"><b>Escopo:</b> ${esc(r.filterLabel || 'Todos')} • <b>Habilidades:</b> ${esc((cls.skills || []).join(', ') || '—')}</div>
        ${secTitle('Resumo executivo')}
        <div style="display:flex;gap:10px;flex-wrap:wrap;font-size:12px;">
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${nodes.length}</b> nós visíveis</div>
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${edges.length}</b> conexões</div>
          ${counts.bncc != null ? `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${counts.bncc}</b> BNCC</div>` : ''}
          ${counts.dua != null ? `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${counts.dua}</b> DUA</div>` : ''}
          ${counts.methodology != null ? `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${counts.methodology}</b> métodos</div>` : ''}
          ${counts.notes != null ? `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${counts.notes}</b> notas</div>` : ''}
          ${stats ? `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;"><b>${esc(stats)}</b></div>` : ''}
        </div>
        ${secTitle('Legenda')}
        <div style="font-size:12px;color:#334155;">
          ${LEGEND.map((l) => `<div style="margin:3px 0;"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${l[0]};margin-right:8px;"></span><b>${esc(l[1])}</b> — ${esc(l[2])}</div>`).join('')}
        </div>
      </div>`;
    // — Tabelas (retrato, podem fluir em várias páginas) —
    const nodeRows = nodes.map((n) => `<tr>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-family:monospace;font-size:11px;white-space:nowrap;">${esc(n.code || '—')}</td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${TYPE_COLOR[n.type] || '#64748b'};margin-right:6px;"></span><b>${esc(n.title || '')}</b><br><span style="color:#64748b;">${esc(TYPE_LABEL[n.type] || n.type || '')}</span></td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;">${esc(n.desc || '')}</td>
      </tr>`).join('');
    const edgeRows = edges.map((e) => `<tr>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;">${esc(e.from || '')}</td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;text-align:center;">→</td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;">${esc(e.to || '')}</td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-size:12px;">${esc(TYPE_LABEL[e.type] || e.type || '')}</td>
      </tr>`).join('');
    const tablesHtml = `
      <div style="font-family:'Open Sans',Arial,sans-serif;color:#0f1419;background:#fff;width:900px;padding:8px 4px;">
        ${secTitle('Nós do mapa')}
        <table style="border-collapse:collapse;width:100%;"><thead><tr>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">CÓDIGO</th>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">NÓ / TIPO</th>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">DESCRIÇÃO</th>
        </tr></thead><tbody>${nodeRows || '<tr><td colspan="3" style="border:1px solid #e2e8f0;padding:8px;">Nenhum nó neste escopo.</td></tr>'}</tbody></table>
        ${secTitle('Conexões')}
        <table style="border-collapse:collapse;width:100%;"><thead><tr>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">ORIGEM</th>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;"></th>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">DESTINO</th>
          <th style="border:1px solid #e2e8f0;background:#f1f5f9;padding:6px 8px;font-size:11px;text-align:left;">TIPO</th>
        </tr></thead><tbody>${edgeRows || '<tr><td colspan="4" style="border:1px solid #e2e8f0;padding:8px;">Nenhuma conexão neste escopo.</td></tr>'}</tbody></table>
        ${secTitle('Observações pedagógicas')}
        <div style="font-size:12px;color:#334155;">
          ${notes.map((n) => `<div style="margin:6px 0;"><b>${esc(n.title || '')}</b><br>${esc(n.desc || '')}</div>`).join('') || '<div>Nenhuma observação registrada.</div>'}
          ${r.aeeNotes ? `<div style="margin:6px 0;"><b>Inclusão (AEE):</b> ${esc(r.aeeNotes)}</div>` : ''}
          ${r.pedStyle ? `<div style="margin:6px 0;"><b>Abordagem:</b> ${esc(r.pedStyle)}</div>` : ''}
        </div>
        ${secTitle('Assinaturas')}
        <div style="display:flex;gap:40px;margin-top:26px;font-size:12px;color:#334155;">
          <div style="flex:1;border-top:1px solid #0f172a;padding-top:6px;text-align:center;">Professor(a) / Docente<br>${esc(prof.teacher || '')}</div>
          <div style="flex:1;border-top:1px solid #0f172a;padding-top:6px;text-align:center;">Coordenação / Visto</div>
        </div>
        <div style="font-size:10px;color:#94a3b8;margin-top:18px;text-align:center;">DocenteIA • Documento pedagógico válido para registro de classe</div>
      </div>`;
    const mount = (html) => {
      const c = document.createElement('div');
      c.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff;';
      c.innerHTML = html;
      document.body.appendChild(c);
      containers.push(c);
      return c.firstElementChild;
    };
    const coverEl = mount(coverHtml);
    const tablesEl = mount(tablesHtml);
    // Cortes de página na fronteira das linhas (recalculados após captura, em px do canvas)
    const rowTopsCss = (() => {
      try { return [...tablesEl.querySelectorAll('tr')].map((tr) => tr.offsetTop).filter((t) => t > 0).sort((a, b) => a - b); }
      catch (_) { return []; }
    })();
    // Captura via html2canvas interno do bundle (etapa toCanvas documentada)
    const cap = (el) => window.html2pdf().set({
      html2canvas: { scale: 2, useCORS: true, letterRendering: true, backgroundColor: '#ffffff', scrollY: 0 }
    }).from(el).toCanvas().get('canvas').then((canvas) => canvas);
    const [coverCanvas, tablesCanvas] = await Promise.all([cap(coverEl), cap(tablesEl)]);
    const mapDataUrl = await window._rasterGraphSvg(svgEl, r.fit);
    // Composição jsPDF mista
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    // Atenção: pdf inicia em portrait; primeira chamada usa a página 1 existente
    let started = false;
    const pushSlices = (canvas, orientation, rowTops) => {
      const pageW = orientation === 'landscape' ? 277 : 190;
      const pageH = orientation === 'landscape' ? 190 : 277;
      const pxPerMm = canvas.width / pageW;
      const sliceH = Math.floor(pageH * pxPerMm);
      // Fronteiras permitidas em px do canvas (topos das <tr> convertidos)
      const cuts = Array.isArray(rowTops) && rowTops.length
        ? rowTops.map((t) => Math.round((t * canvas.width) / 900)).filter((t) => t > 200).sort((a, b) => a - b)
        : [];
      const nextCut = (y) => {
        const limit = y + sliceH;
        if (y + sliceH >= canvas.height) return canvas.height;
        let best = -1;
        for (const c of cuts) { if (c > y + 200 && c <= limit) best = c; else if (c > limit) break; }
        return best > 0 ? best : limit;
      };
      for (let y = 0; y < canvas.height;) {
        const end = nextCut(y);
        const h = Math.max(end - y, 1);
        const slice = document.createElement('canvas');
        slice.width = canvas.width; slice.height = h;
        slice.getContext('2d').drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
        const url = slice.toDataURL('image/jpeg', 0.97);
        if (!started) { if (orientation === 'landscape') pdf.addPage('a4', 'landscape'); started = true; }
        else pdf.addPage('a4', orientation);
        pdf.addImage(url, 'JPEG', 10, orientation === 'landscape' ? 8 : 10, pageW, (h / pxPerMm));
        y = end;
      }
    };
    pushSlices(coverCanvas, 'portrait', null);
    // Figura 1 em paisagem dedicada
    pdf.addPage('a4', 'landscape');
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); pdf.setTextColor(55, 48, 163);
    pdf.text('Figura 1 — Mapa Cognitivo da Turma', 10, 12);
    pdf.addImage(mapDataUrl, 'JPEG', 10, 16, 277, 172.7);
    pushSlices(tablesCanvas, 'portrait', rowTopsCss);
    // Rodapé com paginação em todas as páginas (posição conforme orientação)
    const total = pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i);
      const pgW = pdf.internal.pageSize.getWidth();
      const pgH = pdf.internal.pageSize.getHeight();
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(148, 163, 184);
      pdf.text('DocenteIA • Grafo Cognitivo BNCC', 10, pgH - 7);
      pdf.text(`Página ${i} de ${total}`, pgW - 10, pgH - 7, { align: 'right' });
    }
    pdf.save(filename);
    showN('Relatório A4 do grafo baixado com sucesso!');
  } catch (err) {
    console.error('Erro no exportGraphReportToPDF:', err);
    window.print();
  } finally {
    containers.forEach((c) => { if (c.parentNode) c.parentNode.removeChild(c); });
  }
};

// ── EXPORTAR MATERIAL DIDATICO PARA PDF A4 ──
window.exportMaterialToA4PDF = function() {
  const element = document.getElementById('a4-material-sheet');
  if (!element) return;
  if (window.html2pdf) {
    window.showNotification && window.showNotification('Renderizando PDF A4 profissional...');
    const opt = {
      margin: [10, 10, 10, 10],
      filename: `${(window.activeMaterial?.title || 'material-didatico').replace(/[/\\?%*:|"<>]/g, '_')}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, letterRendering: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };
    window.html2pdf().set(opt).from(element).save().then(() => {
      window.showNotification && window.showNotification('Download do PDF A4 concluído com sucesso!');
    });
  } else {
    window.print();
  }
};
