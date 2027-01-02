// Pura e testável: capa do caderno pela disciplina (mesma paleta de
// getSubjectColors nos cards de Meus Planos), não mais rotativa por índice.
window.nbSubjectCoverClass = function nbSubjectCoverClass(subject) {
  const d = (subject || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) return 'nb-subj-matematica';
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) return 'nb-subj-ciencias';
  if (d.includes('história') || d.includes('historia')) return 'nb-subj-historia';
  if (d.includes('geografia')) return 'nb-subj-geografia';
  if (d.includes('português') || d.includes('portugues') || d.includes('linguagem')) return 'nb-subj-portugues';
  if (d.includes('artes') || d.includes('arte')) return 'nb-subj-arte';
  if (d.includes('educação física') || d.includes('educacao fisica')) return 'nb-subj-edfisica';
  if (d.includes('física') || d.includes('fisica')) return 'nb-subj-fisica';
  if (d.includes('química') || d.includes('quimica')) return 'nb-subj-quimica';
  if (d.includes('inglês') || d.includes('ingles') || d.includes('espanhol')) return 'nb-subj-idiomas';
  if (d.includes('religioso') || d.includes('religião')) return 'nb-subj-religioso';
  if (d.includes('filosofia')) return 'nb-subj-filosofia';
  if (d.includes('sociologia')) return 'nb-subj-sociologia';
  if (d.includes('literatura') || d.includes('redação') || d.includes('redacao')) return 'nb-subj-literatura';
  if (d.includes('computação') || d.includes('tecnologia') || d.includes('pensamento')) return 'nb-subj-computacao';
  return 'nb-subj-default';
};
// Pura e testável (Task 3): construção de nós/arestas + filtro do grafo. Cópia mecânica do bloco do modal.
// Constantes de resfriamento da física do grafo (escopo do arquivo, sem export):
// ~160 ticks ≈ 2,7s de assentamento — resfriamento lento para a repulsão espalhar os nós.
const ALPHA_START = 0.9;
const ALPHA_DECAY = 0.965;
const ALPHA_MIN = 0.003;
// Task 3: alpha de REAQUECIMENTO — quando filteredNodes ganha ids novos, o alpha
// resfriado sobe para 0.5 (meio caminho) só o bastante para acomodar os recém-chegados.
const ALPHA_REHEAT = 0.5;
window.nbResolveParentId = function nbResolveParentId(nodes, parentId) { return nodes.some(n => n.id === parentId) ? parentId : 'root'; }
window.nbDescendantNoteIds = function nbDescendantNoteIds(notes, id) { const kids = (notes || []).filter((n) => n.parentId === id); return kids.reduce((acc, k) => acc.concat([k.id]).concat(window.nbDescendantNoteIds(notes, k.id)), []); }
// Pura e testável (Task 5): teia de conexões cruzadas estilo Obsidian — nota→BNCC,
// conceito↔conceito (irmãos de mesmo parentId) e plano→metodologia por palavra-chave.
// Determinística (nunca Math.random), sem duplicar vínculos existentes e com teto de
// 3 arestas cruzadas NOVAS por nó (contado por nó como extremo; ao atingir 3, pula as
// demais daquele nó — ordem de processamento = ordem de criação dos nós).
window.nbCrossEdges = function nbCrossEdges(nodes, existingEdges) {
  const cross = [];
  if (!Array.isArray(nodes)) return cross;
  const byId = {};
  nodes.forEach((n) => { if (n && n.id) byId[n.id] = n; });
  const exists = (id) => Object.prototype.hasOwnProperty.call(byId, id);
  const capCount = {};
  const underCap = (id) => (capCount[id] || 0) < 3;
  const countEdge = (a, b) => { capCount[a] = (capCount[a] || 0) + 1; capCount[b] = (capCount[b] || 0) + 1; };
  const pairConnected = (a, b) => (existingEdges || []).some((e) =>
    (e && ((e.source === a && e.target === b) || (e.source === b && e.target === a))));

  // 1. note-bncc (curvatura 18, sólida): nota/subnota (custom + diários) → 1º código
  //    BNCC (/EF\d{2}[A-Z]{2}\d{2}/i) encontrado em title+desc+subtitle concatenados.
  //    Se o nó JÁ tem aresta existente para esse bncc (journals linkam ao 1º match), não duplica.
  nodes.forEach((n) => {
    if (!n || (n.type !== 'note' && n.type !== 'subnote')) return;
    const texto = [n.title, n.desc, n.subtitle].filter(Boolean).join(' ');
    const m = texto.match(/EF\d{2}[A-Z]{2}\d{2}/i);
    if (!m) return;
    const bnccId = `bncc-${m[0].toUpperCase()}`;
    if (!exists(bnccId) || pairConnected(n.id, bnccId)) return;
    if (!underCap(n.id) || !underCap(bnccId)) return;
    cross.push({
      id: `xnb-${n.id}-${bnccId}`,
      source: n.id,
      target: bnccId,
      color: n.color || '#f59e0b',
      gradientId: `grad-xnb-${n.id}-${bnccId}`,
      type: 'note-bncc',
      curvature: 18,
      pulseSpeed: 2.0
    });
    countEdge(n.id, bnccId);
  });

  // 2. concept-mesh (curvatura 22, sólida, roxa): cada par de conceitos com o MESMO
  //    parentId gera 1 aresta (sem inversa) — source = id alfabeticamente menor.
  const concepts = nodes.filter((n) => n && n.type === 'concept');
  concepts.forEach((a, i) => {
    concepts.slice(i + 1).forEach((b) => {
      if (!a.parentId || a.parentId !== b.parentId) return;
      if (!underCap(a.id) || !underCap(b.id)) return;
      const src = a.id < b.id ? a.id : b.id;
      const tgt = a.id < b.id ? b.id : a.id;
      cross.push({
        id: `xcm-${src}-${tgt}`,
        source: src,
        target: tgt,
        color: (byId[src] && byId[src].color) || '#8b5cf6',
        gradientId: `grad-xcm-${src}-${tgt}`,
        type: 'concept-mesh',
        curvature: 22,
        pulseSpeed: 2.1
      });
      countEdge(a.id, b.id);
    });
  });

  // 3. plan-method (curvatura 26, tracejada '6 4' — derivada do type no render):
  //    texto do plano (title+desc) com /maker|projeto|desafio/i → mth-maker;
  //    com /dua|inclus|adapt|gamific/i → dua-gamificacao. Um plano pode gerar as duas.
  nodes.forEach((n) => {
    if (!n || n.type !== 'plan') return;
    const texto = [n.title, n.desc].filter(Boolean).join(' ');
    [['mth-maker', /maker|projeto|desafio/i], ['dua-gamificacao', /dua|inclus|adapt|gamific/i]].forEach((par) => {
      const methodId = par[0];
      if (!exists(methodId) || !par[1].test(texto)) return;
      if (!underCap(n.id) || !underCap(methodId)) return;
      cross.push({
        id: `xpm-${n.id}-${methodId}`,
        source: n.id,
        target: methodId,
        color: n.color || '#8b5cf6',
        gradientId: `grad-xpm-${n.id}-${methodId}`,
        type: 'plan-method',
        curvature: 26,
        pulseSpeed: 2.2
      });
      countEdge(n.id, methodId);
    });
  });

  return cross;
};
window.nbBuildGraphData = function nbBuildGraphData({ cls, customGraphNotes, graphFilterType, journalEntries, savedPlans, catalog }) {
              // ============================================================
              // 1. EXTRAÇÃO DE NÓS & ARESTAS FOCADOS NA TURMA COM TEXTOS COMPLETOS
              // ============================================================
              const nodes = [];
              const edges = [];

              // 1. Soma Cerebral Central da Turma
              nodes.push({
                id: 'root',
                type: 'root',
                gradeText: cls.grade ? cls.grade.split(' - ')[0] : '7º Ano',
                title: cls.name,
                subtitle: `${cls.subject || 'Ciências'} • ${cls.shift || 'Integral'}`,
                studentsText: `${cls.students_count || 25} Estudantes`,
                fullTitle: cls.name,
                desc: `Núcleo somático cerebral da turma com ${cls.students_count || 25} estudantes no ${cls.grade}. Central de sinapses curriculares, inteligência adaptativa DUA e memória pedagógica.`,
                icon: 'psychology',
                color: '#1c9cf0',
                bgGradient: 'from-primary to-[#1c9cf0]',
                badge: `${cls.students_count || 25} ALUNOS`,
                x: 450,
                y: 280,
                radius: 48,
                floatOffset: 0
              });

              // 2. Habilidades da BNCC derivadas da turma (até 6, leque no arco superior)
              const catalogCodes = Array.isArray(catalog) && catalog.length > 0
                ? new Set(catalog.map((sk) => String((sk && (sk.codigo_base || sk.codigo)) || '').toUpperCase()).filter(Boolean))
                : null;
              const taughtSkills = [...new Set((cls.taught_skills || []).filter(Boolean)
                .map((c) => String(c).trim().toUpperCase().replace(/-\d+ANO$/, '')))]
                .filter((c) => !catalogCodes || catalogCodes.has(c));
              const BNCC_TONE = '#1c9cf0';
              const bnccPos = (idx, total) => {
                if (total === 1) return { x: 450, y: 130 };
                if (total === 2) return idx === 0 ? { x: 450, y: 130 } : { x: 230, y: 280 };
                if (total > 6) { const ring = idx % 2; const per = Math.ceil(total / 2); const j = Math.floor(idx / 2); const a2 = (-170 + (j * 340) / Math.max(per - 1, 1)) * Math.PI / 180; const rx = ring ? 330 : 215; const ry = ring ? 215 : 145; return { x: Math.round(450 + rx * Math.cos(a2)), y: Math.round(280 + ry * Math.sin(a2)) }; }
                const ang = (-150 + (idx * 120) / Math.max(total - 1, 1)) * Math.PI / 180;
                return { x: Math.round(450 + 205 * Math.cos(ang)), y: Math.round(280 + 150 * Math.sin(ang)) };
              };
              const bnccMeta = (skill) => {
                if (skill === 'EF07CI08') return { line2: 'Dinâmica dos Ecossistemas', title: `${skill} - Dinâmica dos Ecossistemas`, desc: 'Avaliar como os impactos provocados por catástrofes naturais ou ações humanas alteram a dinâmica de ecossistemas e a biodiversidade.' };
                if (skill === 'EF07CI07') return { line2: 'Ecossistemas Brasileiros', title: `${skill} - Ecossistemas Brasileiros`, desc: 'Caracterizar os principais ecossistemas brasileiros quanto à paisagem, à quantidade de água, ao tipo de solo e à temperatura.' };
                const found = Array.isArray(catalog) ? catalog.find((sk) => String((sk && (sk.codigo_base || sk.codigo)) || '').toUpperCase() === skill) : null;
                if (found) return { line2: found.objeto_conhecimento || found.unidade_tematica || 'Habilidade Mobilizada', title: `${skill} - ${found.objeto_conhecimento || found.unidade_tematica || 'Habilidade Mobilizada'}`, desc: found.habilidade || found.descricao || '' };
                return { line2: 'Habilidade Mobilizada', title: `${skill} - Habilidade Mobilizada`, desc: `Habilidade mobilizada e trabalhada no planejamento curricular da disciplina de ${cls.subject}.` };
              };

              taughtSkills.forEach((skill, si) => {
                const meta = bnccMeta(skill);
                const pos = bnccPos(si, taughtSkills.length);
                nodes.push({
                  id: `bncc-${skill}`,
                  type: 'bncc',
                  code: skill,
                  titleLines: [skill, meta.line2],
                  title: meta.title,
                  subtitle: 'Sinapse Curricular BNCC',
                  desc: meta.desc,
                  icon: 'biotech',
                  color: BNCC_TONE,
                  badge: `BNCC (${cls.subject})`,
                  x: pos.x,
                  y: pos.y,
                  radius: taughtSkills.length > 12 ? 24 : 34,
                  floatOffset: 0.8 + si * 0.4
                });

                edges.push({
                  id: `edge-root-bncc-${si}`,
                  source: 'root',
                  target: `bncc-${skill}`,
                  color: BNCC_TONE,
                  gradientId: si < 2 ? `grad-root-bncc${si + 1}` : 'grad-root-bncc1',
                  type: 'bncc',
                  curvature: si % 2 === 0 ? -15 : 20,
                  pulseSpeed: 1.5 + si * 0.1
                });
              });

              // 3. Nó de Metodologia: só com estilo pedagógico real da turma
              const hasMethod = !!(cls.pedagogical_style && String(cls.pedagogical_style).trim());
              const hasDua = !!(cls.aee_notes && String(cls.aee_notes).trim());
              if (hasMethod) nodes.push({
                id: 'mth-maker',
                type: 'methodology',
                titleLines: [String(cls.pedagogical_style).split(/[.,;]/)[0].slice(0, 42)],
                title: String(cls.pedagogical_style).split(/[.;]/)[0],
                subtitle: 'Metodologia da Turma',
                desc: cls.pedagogical_style,
                metodologiaId: window.nbMetodologiaFromText(cls.pedagogical_style),
                icon: 'bolt',
                color: '#f7b928',
                badge: 'Metodologia Ativa',
                x: 670,
                y: 250,
                radius: 34,
                floatOffset: 1.0
              });

              if (hasMethod) edges.push({
                id: 'edge-root-maker',
                source: 'root',
                target: 'mth-maker',
                color: '#f7b928',
                gradientId: 'grad-root-maker',
                type: 'methodology',
                curvature: -22,
                pulseSpeed: 1.6
              });

              // 4. Nó DUA: só com perfil AEE/DUA real da turma
              if (hasDua) nodes.push({
                id: 'dua-gamificacao',
                type: 'dua',
                titleLines: ['Inclusão DUA / AEE'],
                title: 'Inclusão DUA / AEE da Turma',
                subtitle: 'Perfil DUA / AEE',
                desc: cls.aee_notes,
                metodologiaId: 'inclusiva_personalizada',
                icon: 'accessibility_new',
                color: '#00b87a',
                badge: 'Inclusão DUA',
                x: 640,
                y: 430,
                radius: 34,
                floatOffset: 1.5
              });

              if (hasDua) edges.push({
                id: 'edge-root-gamificacao',
                source: 'root',
                target: 'dua-gamificacao',
                color: '#00b87a',
                gradientId: 'grad-root-dua',
                type: 'dua',
                curvature: 25,
                pulseSpeed: 1.8
              });

              // 5. Sinapse Cruzada Inter-Cluster (Maker ➔ DUA)
              if (hasMethod && hasDua) edges.push({
                id: 'cross-maker-dua',
                source: 'mth-maker',
                target: 'dua-gamificacao',
                color: '#1c9cf0',
                gradientId: 'grad-cross',
                type: 'cross',
                curvature: 28,
                pulseSpeed: 2.2
              });

              // 6. Injeta Notas e Subnotas Personalizadas da Turma
              // Paleta única do Design System (visível no papel claro e no canvas escuro)
              const NOTE_COLORS = { note: '#f59e0b', subnote: '#e0245e', concept: '#8b5cf6' };
              const classNotes = customGraphNotes.filter(n => n.classId === cls.id || (!n.classId && cls.id === 'turma-7c'));
              classNotes.forEach((note, idx) => {
                const effParentId = window.nbResolveParentId(nodes, note.parentId || 'root');
                // Faixa hint determinística e espaçosa (Task 3): a espiral do seed effect
                // domina na prática; nota.x/y persistido continua vencendo (?? abaixo).
                // Row-wrap (fix de empilhamento no clamp): x cicla em 9 cols
                // (fase 190: 190..750, nunca atinge o clamp 805 nem a célula
                // estática do DUA em (640,430) — folga 30 ≥ 25.6) e cada volta
                // desloca y ±35 (> raio do disco + pad de rótulo). Hint de 1
                // frame; a espiral re-semeia.
                const noteDefaultPos = window.nbClampNodePos(190 + (idx % 9) * 70, 430 + Math.floor(idx / 9) * 35);
                const noteColor = NOTE_COLORS[note.type] || NOTE_COLORS.note;
                const noteIcon = note.type === 'subnote' ? 'psychology' : (note.type === 'concept' ? 'tag' : 'sticky_note_2');
                const noteBadge = note.type === 'subnote' ? 'Subnota / Insight IA' : (note.type === 'concept' ? 'Conceito IA' : 'Nota de Campo');
                
                nodes.push({
                  id: note.id,
                  type: note.type || 'note',
                  titleLines: note.titleLines || [note.title],
                  title: note.title,
                  subtitle: note.subtitle || noteBadge,
                  desc: note.desc || 'Registro pedagógico adicionado ao grafo da turma.',
                  icon: note.icon || noteIcon,
                  color: note.color || noteColor,
                  badge: noteBadge,
                  x: note.x ?? noteDefaultPos.x,
                  y: note.y ?? noteDefaultPos.y,
                  radius: note.radius || 26,
                  floatOffset: 0.5 + idx * 0.4,
                  isCustomNote: true,
                  parentId: effParentId
                });

                edges.push({
                  id: `edge-${effParentId}-${note.id}`,
                  source: effParentId,
                  target: note.id,
                  color: note.color || noteColor,
                  gradientId: `grad-note-${note.id}`,
                  type: note.type || 'note',
                  curvature: (idx % 2 === 0 ? 18 : -18),
                  pulseSpeed: 2.0
                });
              });

              // 7. Injeta Diários de Bordo Reais da Turma de Referência
              const relevantJournals = (journalEntries || []).filter(j => j && j.class_id === cls.id);
              relevantJournals.forEach((j, jIdx) => {
                const jId = `journal-${j.id}`;
                if (nodes.some(n => n.id === jId)) return;

                let targetParentId = 'root';
                if (j.bncc_codes) {
                  const codes = String(j.bncc_codes).split(',').map(s => s.trim());
                  for (let c of codes) {
                    if (nodes.some(n => n.id === `bncc-${c}`)) {
                      targetParentId = `bncc-${c}`;
                      break;
                    }
                  }
                }

                const shortTitle = j.theme ? (j.theme.length > 20 ? j.theme.slice(0, 18) + '...' : j.theme) : 'Diário';
                // Faixa hint determinística e espaçosa (Task 3): faixa própria dos diários
                // Row-wrap idem notas, mas y sobe (400 − 35/volta) p/ fugir da faixa das notas.
                const jDefaultPos = window.nbClampNodePos(150 + (jIdx % 9) * 70, 400 - Math.floor(jIdx / 9) * 35);

                nodes.push({
                  id: jId,
                  type: 'note',
                  titleLines: [shortTitle, j.date ? `Aula ${j.date}` : 'Registro Docente'],
                  title: j.theme || 'Diário de Bordo',
                  subtitle: 'Diário de Bordo da Turma',
                  desc: j.summary || j.what_worked || j.what_to_adjust || 'Registro documentado no diário da turma.',
                  icon: 'auto_stories',
                  color: '#f59e0b',
                  badge: 'Diário de Bordo',
                  x: jDefaultPos.x,
                  y: jDefaultPos.y,
                  radius: 28,
                  floatOffset: 0.6 + jIdx * 0.3,
                  isCustomNote: false,
                  parentId: targetParentId
                });

                edges.push({
                  id: `edge-${targetParentId}-${jId}`,
                  source: targetParentId,
                  target: jId,
                  color: '#f59e0b',
                  gradientId: `grad-journal-${j.id}`,
                  type: 'note',
                  curvature: (jIdx % 2 === 0 ? 15 : -15),
                  pulseSpeed: 1.9
                });
              });

              // 8. Injeta Planos de Aula Salvos da Turma como sinapses ativas
              const relevantPlans = (savedPlans || []).filter(p => p && (
                (p.class_id && p.class_id === cls.id) ||
                (p.class_name && p.class_name.toLowerCase() === String(cls.name || '').toLowerCase())
              ));
              relevantPlans.forEach((p, pIdx) => {
                const pId = `plan-${p.id}`;
                if (nodes.some(n => n.id === pId)) return;

                let targetParentId = 'root';
                const skills = Array.isArray(p.habilidades) ? p.habilidades : [];
                for (let h of skills) {
                  const code = typeof h === 'string' ? h : (h && h.codigo);
                  if (code && nodes.some(n => n.id === `bncc-${code}`)) {
                    targetParentId = `bncc-${code}`;
                    break;
                  }
                }

                const pTitle = p.tema || p.title || 'Plano de Aula';
                const shortTitle = pTitle.length > 20 ? pTitle.slice(0, 18) + '...' : pTitle;
                // Faixa hint determinística e espaçosa (Task 3): faixa própria dos planos (topo)
                // Row-wrap idem notas, y desce (130 + 35/volta).
                const pDefaultPos = window.nbClampNodePos(150 + (pIdx % 9) * 70, 130 + Math.floor(pIdx / 9) * 35);

                nodes.push({
                  id: pId,
                  type: 'plan',
                  titleLines: [shortTitle, p.data ? `Planejado ${p.data}` : 'Plano de Aula'],
                  title: pTitle,
                  subtitle: 'Plano de Aula da Turma',
                  desc: (Array.isArray(p.objetivos) && p.objetivos[0]) || p.tema_central || pTitle,
                  icon: 'description',
                  color: '#8b5cf6',
                  badge: 'Plano de Aula',
                  planId: p.id,
                  planSkills: skills.map((h) => (typeof h === 'string' ? h : (h && h.codigo))).filter(Boolean),
                  planTema: pTitle,
                  planMetodologiaId: window.nbMetodologiaFromText(p.metodologia || ''),
                  x: pDefaultPos.x,
                  y: pDefaultPos.y,
                  radius: 26,
                  floatOffset: 0.8 + pIdx * 0.25,
                  isCustomNote: false,
                  parentId: targetParentId
                });

                edges.push({
                  id: `edge-${targetParentId}-${pId}`,
                  source: targetParentId,
                  target: pId,
                  color: '#8b5cf6',
                  gradientId: `grad-plan-${p.id}`,
                  type: 'plan',
                  curvature: (pIdx % 2 === 0 ? -14 : 14),
                  pulseSpeed: 1.5
                });
              });

              // 9. Teia de conexões cruzadas (Task 5): nota→BNCC (curv. 18),
              //    conceito↔conceito (curv. 22) e plano→metodologia (curv. 26).
              //    Concatenadas ANTES do filtro de subgrafo para herdar a regra
              //    "aresta só aparece com ambos os extremos visíveis".
              edges.push(...window.nbCrossEdges(nodes, edges));

              // ------------------------------------------------------------
              // FILTRO DE NÓS (subgrafo conexo: aresta só aparece com ambos os fins visíveis)
              // ------------------------------------------------------------
              const isNoteType = (t) => t === 'note' || t === 'subnote' || t === 'concept';
              const filteredNodes = nodes.filter(n => {
                if (n.type === 'root') return true;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return isNoteType(n.type);
                return n.type === graphFilterType;
              });
              const visibleIds = new Set(filteredNodes.map(n => n.id));

              const filteredEdges = edges.filter(e => {
                if (!visibleIds.has(e.source) || !visibleIds.has(e.target)) return false;
                if (graphFilterType === 'all') return true;
                if (graphFilterType === 'notes') return true; // ambos já são root+notas
                return true; // ambos visíveis => mesma família do filtro (root + tipo)
              });
  return { nodes, edges, filteredNodes, filteredEdges };
};


window.nbMetodologiaFromText = function nbMetodologiaFromText(text) {
  const t = String(text || '').toLowerCase();
  if (/maker|prototip|mão na massa|mao na massa/.test(t)) return 'maker';
  if (/pbl|problemas|estudos de caso|situaç/.test(t)) return 'problematizadora';
  if (/sala de aula invertida|sala invertida|rotação|rotacao/.test(t)) return 'ativa';
  if (/gamifica/.test(t)) return 'gamificada';
  if (/investigativ|experiment/.test(t)) return 'investigativa';
  if (/colaborativ|equipe|jigsaw/.test(t)) return 'colaborativa';
  if (/híbrid|hibrid|digital|tecnolog/.test(t)) return 'hibrida_digital';
  if (/dua|inclus|aee|personaliz/.test(t)) return 'inclusiva_personalizada';
  return undefined;
};

// Pura e testável: contexto do grafo -> formulário do Novo Plano.
// O gerador lê skill_codes da CESTA (basket) e classroom_description de
// turmaDescricao — não de novoPlanoForm.skill_codes/classroom_description.
// Este helper monta os três destinos de uma vez para não divergirem.
window.nbPlanContextFromGraph = function nbPlanContextFromGraph({ cls, node, classNotes }) {
  const target = node || { type: 'root', title: cls && cls.name };
  const taught = Array.isArray(cls && cls.taught_skills) ? cls.taught_skills.filter(Boolean) : [];
  const skillCodes = target.type === 'bncc' && target.code ? [target.code]
    : target.type === 'plan' && Array.isArray(target.planSkills) && target.planSkills.length > 0 ? target.planSkills.slice()
    : taught.slice();
  const metodologia = target.metodologiaId || (typeof window.nbMetodologiaFromText === 'function' ? window.nbMetodologiaFromText(`${target.title || ''} ${target.desc || ''}`) : (/maker/i.test(`${target.title || ''}`) ? 'maker' : undefined))
    || (target.type === 'plan' ? target.planMetodologiaId : (/maker/i.test(`${target.title || ''}`) ? 'maker' : undefined))
    || (target.type === 'dua' ? 'inclusiva_personalizada' : (/maker/i.test(`${target.title || ''}`) ? 'maker' : undefined));
  const notesText = (classNotes || []).slice(0, 5)
    .map((n) => [n.title, n.desc].filter(Boolean).join(': '))
    .filter(Boolean).join(' | ');
  const focusText = target.type === 'root' ? '' : ` Foco do grafo: ${target.title}${target.desc ? ` — ${target.desc}` : ''}.`;
  const classroomDescription = `Turma: ${cls.name} (${cls.students_count || 25} alunos, turno ${cls.shift || 'Matutino'}).`
    + (cls.aee_notes ? ` Requisitos DUA/AEE: ${cls.aee_notes}.` : '')
    + (cls.pedagogical_style ? ` Estilo didático: ${cls.pedagogical_style}.` : '')
    + focusText
    + (notesText ? ` Notas da turma no grafo: ${notesText}` : '');
  return {
    skillCodes,
    metodologia,
    tema: target.type === 'root' ? '' : (target.planTema || target.title || ''),
    classroomDescription,
    formPatch: {
      class_id: cls.id || '',
      class_name: cls.name || '',
      serie: cls.grade || '',
      disciplina: cls.subject || '',
      tema: target.type === 'root' ? '' : (target.planTema || target.title || ''),
      dua_ativo: false,
      ...(metodologia ? { metodologia } : {}),
    },
  };
};

// ViewBox do SVG do grafo (viewBox="0 0 900 560", sem preserveAspectRatio => xMidYMid meet).
const NB_GRAPH_VB = { w: 900, h: 560 };

// Pura e testável (Task 4): client -> viewBox com letterbox (xMidYMid meet).
// scale = min(rect.width/vb.w, rect.height/vb.h); offsets de centralização; SEM clamp.
window.nbClientToViewBox = function nbClientToViewBox(rect, clientX, clientY, vb) {
  const v = vb || NB_GRAPH_VB;
  const scale = Math.min(rect.width / v.w, rect.height / v.h);
  const offX = (rect.width - v.w * scale) / 2;
  const offY = (rect.height - v.h * scale) / 2;
  return { x: (clientX - rect.left - offX) / scale, y: (clientY - rect.top - offY) / scale };
};

// Pura e testável (Task 4): contém o nó dentro do canvas.
window.nbClampNodePos = function nbClampNodePos(x, y) {
  return { x: Math.min(805, Math.max(95, x)), y: Math.min(470, Math.max(50, y)) };
};

// Pura e testável (Task 4): fit do bbox dos nós visíveis — MESMA matemática do fit de impressão.
// Deduplica os 4 blocos (impressão, export SVG, export PDF, relatório): mesmos valores de saída.
window.nbFitView = function nbFitView(filteredNodes, positions, vb) {
  const v = vb || NB_GRAPH_VB;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  (filteredNodes || []).forEach((n) => {
    const p = (positions && positions[n.id]) || { x: n.x, y: n.y };
    minX = Math.min(minX, p.x - 115); maxX = Math.max(maxX, p.x + 115);
    minY = Math.min(minY, p.y - 70); maxY = Math.max(maxY, p.y + 85);
  });
  if (!isFinite(minX)) { minX = 40; minY = 40; maxX = 860; maxY = 520; }
  const w = Math.max(maxX - minX, 50), h = Math.max(maxY - minY, 50);
  const zoom = Math.min(Math.max(Math.min(v.w / w, v.h / h), 0.4), 2.2);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  return { zoom, pan: { x: v.w / 2 - cx * zoom, y: v.h / 2 - cy * zoom } };
};

// Pura e testável (Task 6): zoom ancorado no ponteiro. O ponto do grafo sob o
// cursor permanece fixo no canvas: screen = pan + zoom*ponto, então o novo pan
// compensa o novo zoom — pan' = p - newZoom * ((p - pan) / zoom). O zoom final
// respeita o clamp [0.4, 2.2] (mesmos limites do dock e do fit de impressão).
window.nbZoomAtCursor = function nbZoomAtCursor(state, pointerViewBox, factor) {
  const s = state || {};
  const rawZoom = Number(s.zoom);
  const zoom = (Number.isFinite(rawZoom) && rawZoom > 0) ? rawZoom : 1;
  const pan = s.pan || { x: 0, y: 0 };
  const p = pointerViewBox || { x: 0, y: 0 };
  const rawFactor = Number(factor);
  const f = Number.isFinite(rawFactor) ? rawFactor : 1;
  const newZoom = Math.min(Math.max(zoom * f, 0.4), 2.2);
  return {
    zoom: newZoom,
    pan: {
      x: p.x - newZoom * ((p.x - pan.x) / zoom),
      y: p.y - newZoom * ((p.y - pan.y) / zoom)
    }
  };
};

window.SecondBrain = function SecondBrain(props) {
  const {
    currentView, setCurrentView,
    classesList, setClassesList,
    journalEntries, setJournalEntries,
    savedPlans, novoPlanoForm, setNovoPlanoForm,
    isNewClassModalOpen, setIsNewClassModalOpen,
    isNewJournalModalOpen, setIsNewJournalModalOpen,
    secondBrainTab, setSecondBrainTab,
    selectedGraphClass, setSelectedGraphClass,
    activeGraphNode, setActiveGraphNode,
    graphFilterType, setGraphFilterType,
    customGraphNotes, setCustomGraphNotes,
    graphNodePositions, setGraphNodePositions,
    graphZoom, setGraphZoom,
    graphPanOffset, setGraphPanOffset,
    graphMouseParallax, setGraphMouseParallax,
    graphDraggingNodeId, setGraphDraggingNodeId,
    isPanningGraph, setIsPanningGraph,
    panStartCoords, setPanStartCoords,
    isAddNoteModalOpen, setIsAddNoteModalOpen,
    newNoteForm, setNewNoteForm,
    newClassForm, setNewClassForm,
    newJournalForm, setNewJournalForm,
    setSelectedClassForJournal,
    showNotification,
    statsData,
    allLocalSkills,
    setBasket,
    setTurmaDescricao,
    preserveNovoPlanoForm,
    viewPlanDetail, exportPlanToA4PDF, exportPlanToDocx
  } = props;

  const [journalWriterOk, setJournalWriterOk] = React.useState(null);
  // Fase 5 MEC: camada da Matriz EDM sob demanda p/ cobertura por
  // objeto/eixo cognitivo no card da turma (sem ela, bloco ausente).
  const [matrizEdmDados, setMatrizEdmDados] = React.useState(
    () => (typeof window !== 'undefined' ? window.__matrizEdmDados || null : null));
  React.useEffect(() => {
    if (matrizEdmDados || typeof window.loadMatrizEdm !== 'function') return undefined;
    let vivo = true;
    window.loadMatrizEdm().then((dados) => { if (vivo && dados) setMatrizEdmDados(dados); });
    return () => { vivo = false; };
  }, [matrizEdmDados]);
  const [journalAiField, setJournalAiField] = React.useState(null);
  const [journalUndo, setJournalUndo] = React.useState({});
  // Perfil do cabeçalho do relatório (escola/professor), persistido no navegador
  const [graphProfile, setGraphProfile] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('eduplan_profile') || '{}'); } catch (_) { return {}; }
  });
  // Menu "Exportar" da toolbar do grafo (SVG / Imprimir / PDF / Relatório)
  const [isExportMenuOpen, setIsExportMenuOpen] = React.useState(false);
  // Ações secundárias no mobile: Reorganizar / Física / Tela cheia
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);
  const [isGraphControlsOpen, setIsGraphControlsOpen] = React.useState(true);
  // Grafo 3D (prévia): modo lembrado no navegador, padrão 2D aprovado.
  // Sem WebGL/aparelho fraco o alternador mantém o 2D e avisa discreto.
  const [graphMode, setGraphMode] = React.useState(() => (
    typeof window !== 'undefined' && typeof window.nbGraphModePreference === 'function'
      ? window.nbGraphModePreference()
      : '2d'
  ));
  const [graph3dNotice, setGraph3dNotice] = React.useState(null);
  const [graph3dResetNonce, setGraph3dResetNonce] = React.useState(0);
  const [graph3dZoomNonce, setGraph3dZoomNonce] = React.useState(0);
  const [graph3dZoomDirection, setGraph3dZoomDirection] = React.useState(0);
  const switchGraphMode = (mode) => {
    if (mode === '3d') {
      const supported = typeof window !== 'undefined' &&
        typeof window.nbProbeGraph3d === 'function' && window.nbProbeGraph3d() &&
        typeof window.Graph3D === 'function';
      if (!supported) {
        setGraphMode('2d');
        if (typeof window.nbSaveGraphModePreference === 'function') window.nbSaveGraphModePreference('2d');
        setGraph3dNotice('O grafo 3D não roda neste aparelho ou navegador. Mantivemos a visão 2D.');
        return;
      }
    }
    setGraphMode(mode);
    setGraph3dNotice(null);
    if (typeof window !== 'undefined' && typeof window.nbSaveGraphModePreference === 'function') {
      window.nbSaveGraphModePreference(mode);
    }
  };
  const handleGraph3dUnsupported = () => {
    setGraphMode('2d');
    if (typeof window !== 'undefined' && typeof window.nbSaveGraphModePreference === 'function') {
      window.nbSaveGraphModePreference('2d');
    }
    setGraph3dNotice('O grafo 3D não roda neste aparelho ou navegador. Mantivemos a visão 2D.');
  };
  // Sinapses: pulsos SMIL só com movimento permitido e aba visível.
  const [graphMotionOk, setGraphMotionOk] = React.useState(() => {
    try {
      const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const hidden = typeof document !== 'undefined' && document.hidden;
      return !reduced && !hidden;
    } catch (_) { return true; }
  });
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const update = () => setGraphMotionOk(!(mq && mq.matches) && !document.hidden);
    update();
    if (mq && mq.addEventListener) mq.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      if (mq && mq.removeEventListener) mq.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  // Menu de contexto (botão direito) — {x, y, node|null, bgPos?}
  // node null = fundo vazio (a seleção volta ao Núcleo pelo caller com nodes[0])
  const [ctxMenu, setCtxMenu] = React.useState(null);
  // Modal Planejar Aula a partir do grafo (abre sobre o grafo, não navega)
  const [isModalPlanejarAulaOpen, setIsModalPlanejarAulaOpen] = React.useState(false);
  const [modalPlanejarAulaData, setModalPlanejarAulaData] = React.useState(null);
  // Grafo (Task 6): gatilho do modal para restaurar o foco ao fechar (useRef sobrevive aos renders).
  const graphTriggerRef = React.useRef(null);
  // Grafo (Task 6): garante que o scroll do body nunca fica travado se desmontar com o grafo aberto.
  React.useEffect(() => () => { document.body.style.overflow = ''; }, []);
  // Grafo (Task 6): trava o scroll enquanto o modal está aberto; libera ao fechar/desmontar.
  React.useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (!selectedGraphClass) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [selectedGraphClass]);
  const openCtxMenu = (node, clientX, clientY, bgPos) => {
    if (node) setActiveGraphNode(node);
    setCtxMenu({ x: clientX, y: clientY, node: node || null, bgPos: bgPos || null });
  };
  // Grafo (Task 3): memo no topo (ordem de hooks estável — nunca dentro do IIFE condicional do modal).
  // Sem turma selecionada devolve null (nunca consumido: o modal só renderiza com turma).
  const nbGraphData = React.useMemo(() => {
    if (!selectedGraphClass) return null;
    const currentCls = (classesList && classesList.find(c => c.id === selectedGraphClass.id)) || selectedGraphClass;
    return window.nbBuildGraphData({ cls: currentCls, customGraphNotes, graphFilterType, journalEntries, savedPlans, catalog: allLocalSkills });
  }, [selectedGraphClass, classesList, customGraphNotes, graphFilterType, journalEntries, savedPlans, allLocalSkills]);

  // Dados do RELATÓRIO A4 no escopo do componente (C1).
  // O handler `handleGenerateReport` vive FORA da IIFE do modal (que só existe
  // quando o grafo está aberto). Antes, `cls`/`nodes`/`filteredNodes`/
  // `filteredEdges`/`taughtSkills`/`classNotes` eram declarados DENTRO da IIFE
  // → o handler estourava `ReferenceError: cls is not defined` ao gerar o
  // relatório (o botão não fazia nada, sem feedback, e o modal não fechava).
  // Este memo é a fonte única: o handler E o <GraphReportModal> leem o mesmo
  // objeto, então preview e PDF não podem divergir.
  const graphReportData = React.useMemo(() => {
    if (!selectedGraphClass) return null;
    const reportCls = (classesList && classesList.find((c) => c && c.id === selectedGraphClass.id)) || selectedGraphClass;
    const data = nbGraphData || {};
    const taughtSkills = [...new Set((reportCls.taught_skills || []).filter(Boolean).map((c) => String(c).trim().toUpperCase().replace(/-\d+ANO$/, '')))];
    const classNotes = customGraphNotes.filter((n) => n.classId === reportCls.id || (!n.classId && reportCls.id === 'turma-7c'));
    return {
      cls: reportCls,
      nodes: data.nodes || [],
      filteredNodes: data.filteredNodes || [],
      filteredEdges: data.filteredEdges || [],
      taughtSkills,
      classNotes,
    };
  }, [selectedGraphClass, classesList, nbGraphData, customGraphNotes]);

  // Synapse particles hook - chamada no topo do componente (não dentro de IIFE/JSX)
  const synapseEdges = (nbGraphData && nbGraphData.filteredEdges) || [];
  const synapseHookRef = React.useRef(typeof window !== 'undefined' && typeof window.useSynapseParticles === 'function' ? window.useSynapseParticles : null);
  const synapseHook = synapseHookRef.current;
  let synapseParticles = [];
  try {
    if (typeof synapseHook === 'function') {
      const result = synapseHook(synapseEdges);
      synapseParticles = Array.isArray(result) ? result : [];
    }
  } catch (_) {
    synapseParticles = [];
  }

  // Task 6 (integração) / Task 3 (wiring): aplica os seeds da espiral sobre as posições
  // salvas no estado — nbSeedUnsavedPositions decide quem precisa (ids SEM posição salva
  // VÁLIDA: nbValidSavedPosition rejeita NaN/undefined, então salvo corrompido é
  // re-semeado). O updater recebe prev, preserva as posições salvas PRIMEIRO e só
  // preenche as lacunas com a espiral de Vogel — nunca Math.random, nunca sobrescreve
  // um salvo válido.
  React.useEffect(() => {
    if (!nbGraphData || !nbGraphData.nodes) return;
    if (typeof window.nbSeedUnsavedPositions !== 'function') return;
    setGraphNodePositions((prev) => {
      const base = prev || {};
      const seeds = window.nbSeedUnsavedPositions(nbGraphData.nodes, base);
      return Object.keys(seeds).length > 0 ? Object.assign({}, base, seeds) : base;
    });
  }, [nbGraphData]);

  // Obsidian Graph: grau de conexão por nó (nº de arestas incidentes em filteredEdges) — define o raio dos discos
  const graphNodeDegrees = React.useMemo(() => {
    const degrees = {};
    ((nbGraphData && nbGraphData.filteredEdges) || []).forEach((e) => {
      degrees[e.source] = (degrees[e.source] || 0) + 1;
      degrees[e.target] = (degrees[e.target] || 0) + 1;
    });
    return degrees;
  }, [nbGraphData]);

  // Obsidian Graph: raios de exibição por nó — raiz fixa ROOT_RADIUS, satélites por grau (graph-display.js)
  const graphNodeRadii = React.useMemo(() => {
    const radii = {};
    ((nbGraphData && nbGraphData.filteredNodes) || []).forEach((n) => {
      radii[n.id] = n.type === 'root'
        ? ((typeof window !== 'undefined' && window.ROOT_RADIUS) || 24)
        : ((typeof window !== 'undefined' && typeof window.nbRadiusByDegree === 'function')
          ? window.nbRadiusByDegree(graphNodeDegrees[n.id] || 0)
          : 8);
    });
    return radii;
  }, [nbGraphData, graphNodeDegrees]);

  // Obsidian Graph (Task 6): raios de colisão EFETIVOS — raio de exibição + folga do
  // rótulo (nbCollisionRadius). As colisões empurram disco+rótulo, não só o disco.
  const graphNodeCollisionRadii = React.useMemo(() => {
    if (typeof window === 'undefined' || typeof window.nbCollisionRadius !== 'function') {
      return graphNodeRadii; // fallback: sem graph-display.js, colide pelo raio de exibição
    }
    const radii = {};
    Object.keys(graphNodeRadii).forEach((id) => {
      radii[id] = window.nbCollisionRadius(graphNodeRadii[id]);
    });
    return radii;
  }, [graphNodeRadii]);

  // Obsidian Graph: estados de interatividade, vizinhança, busca e física
  const [hoveredGraphNodeId, setHoveredGraphNodeId] = React.useState(null);
  // Lista textual imersiva (prévia aprovada 2026-12-27): busca/filtro/
  // ordenação e relações expansíveis, sem tirar a alternativa ao canvas.
  const [graphListQuery, setGraphListQuery] = React.useState('');
  const [graphListType, setGraphListType] = React.useState('all');
  const [graphListSort, setGraphListSort] = React.useState('connected');
  const [graphListExpandedId, setGraphListExpandedId] = React.useState(null);
  const [graphSearchQuery, setGraphSearchQuery] = React.useState('');
  const [isMobileDetailsOpen, setIsMobileDetailsOpen] = React.useState(false);
  const hasManualGraphInteractionRef = React.useRef(false);
  const fitGraphToVisibleNodes = React.useCallback(() => {
    if (hasManualGraphInteractionRef.current) return;
    if (!nbGraphData || !nbGraphData.filteredNodes || nbGraphData.filteredNodes.length === 0) return;
    if (typeof window.nbFitView !== 'function') return;
    const isNarrowViewport =
      typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 1023px)').matches;
    const boost = isNarrowViewport ? 1.25 : 1.35;
    const fit = window.nbFitView(nbGraphData.filteredNodes, graphNodePositions);
    const zoom = Math.min(fit.zoom * boost, 2.2);
    const ratio = zoom / fit.zoom;
    const pan = {
      x: NB_GRAPH_VB.w / 2 - (NB_GRAPH_VB.w / 2 - fit.pan.x) * ratio,
      y: NB_GRAPH_VB.h / 2 - (NB_GRAPH_VB.h / 2 - fit.pan.y) * ratio
    };
    setGraphZoom(zoom);
    setGraphPanOffset({ x: pan.x, y: pan.y });
  }, [nbGraphData, graphNodePositions]);

  // Abertura e mudança de filtro podem reenquadrar. Depois de pan/zoom manual,
  // a escolha espacial do professor só volta a mudar por comando explícito.
  React.useEffect(() => {
    hasManualGraphInteractionRef.current = false;
    const frame = requestAnimationFrame(() => {
      fitGraphToVisibleNodes();
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedGraphClass, graphFilterType]);

  const mobileDetailsToggleRef = React.useRef(null);
  const mobileDetailsCloseRef = React.useRef(null);
  const wasMobileDetailsOpenRef = React.useRef(false);
  React.useEffect(() => {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(max-width: 1023px)').matches) return;
    if (isMobileDetailsOpen) {
      if (mobileDetailsCloseRef.current) mobileDetailsCloseRef.current.focus();
    } else if (wasMobileDetailsOpenRef.current && mobileDetailsToggleRef.current) {
      mobileDetailsToggleRef.current.focus();
    }
    wasMobileDetailsOpenRef.current = isMobileDetailsOpen;
  }, [isMobileDetailsOpen]);

  const [isPhysicsActive, setIsPhysicsActive] = React.useState(true);
  const [isGraphFullscreen, setIsGraphFullscreen] = React.useState(false);
  // Novos modais v2
  const [isPhysicsModalOpen, setIsPhysicsModalOpen] = React.useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = React.useState(false);
  // Modalidade do cockpit: enquanto um diálogo ANINHADO (física, relatório,
  // nota, planejar aula) está aberto, o cockpit NÃO pode se declarar
  // `aria-modal="true"` — dois diálogos modais simultâneos é violação de ARIA
  // (o leitor de tela pode anunciar e prender o diálogo errado). Também
  // governa a guarda de Escape: o Escape deve fechar só o painel aninhado.
  const hasNestedDialog = Boolean(
    isPhysicsModalOpen ||
    isReportModalOpen ||
    isAddNoteModalOpen ||
    isModalPlanejarAulaOpen
  );
  const [physicsConfig, setPhysicsConfig] = React.useState({
    charge: -1400,
    linkDistance: 110,
    centerGravity: 0.02
  });
  // Fix (Task 3): nonce de reorganização — "Reorganizar" incrementa para o efeito da
  // física re-EXECUTAR (re-armar o rAF) mesmo com o loop resfriado até parar. Sem o
  // nonce, alphaRef = ALPHA_START não tem quem volte a agendar ticks: os nós caíam na
  // espiral e ficavam congelados, sem o reheating prometido.
  const [graphRelayoutNonce, setGraphRelayoutNonce] = React.useState(0);
  const velocitiesRef = React.useRef({});
  const animFrameRef = React.useRef(null);
  const alphaRef = React.useRef(ALPHA_START);
  // Task 3: ids visíveis do ÚLTIMO build — base do reaquecimento (nbShouldReheat)
  const graphIdsRef = React.useRef([]);

  // Reaquecimento (Task 3): quando filteredNodes ganha ids NOVOS (nota criada, filtro
  // mais amplo, troca de turma), o alpha resfriado volta a ALPHA_REHEAT para o layout
  // acomodar os recém-chegados; ids removidos apenas NÃO reaquecem. Declarado ANTES do
  // reset de turma/sliders: troca de turma continua recebendo ALPHA_START por último.
  React.useEffect(() => {
    const nextIds = ((nbGraphData && nbGraphData.filteredNodes) || []).map((n) => n.id);
    const verdict = (typeof window.nbShouldReheat === 'function')
      ? window.nbShouldReheat(graphIdsRef.current, nextIds)
      : { reheat: false };
    if (verdict.reheat) alphaRef.current = ALPHA_REHEAT;
    graphIdsRef.current = nextIds;
  }, [nbGraphData]);

  // Reinicia o resfriamento de física ao trocar de turma ou mexer nos sliders
  React.useEffect(() => {
    alphaRef.current = ALPHA_START;
  }, [selectedGraphClass, physicsConfig]);

  // Loop de simulação da física com resfriamento suave (Estilo Obsidian)
  React.useEffect(() => {
    // No 3D a física 2D pausa: o arranjo não muda embaixo da câmera.
    if (!selectedGraphClass || !isPhysicsActive || graphMode === '3d') return;
    if (typeof window.nbStepSimulation !== 'function') return;

    let isSubscribed = true;

    const runPhysicsTick = () => {
      if (!isSubscribed) return;
      const data = nbGraphData;
      if (data && data.filteredNodes && data.filteredNodes.length > 0 && (alphaRef.current > ALPHA_MIN || graphDraggingNodeId)) {
        setGraphNodePositions((prevPos) => {
          const effAlpha = graphDraggingNodeId ? 0.35 : alphaRef.current;
          const step = window.nbStepSimulation(
            data.filteredNodes,
            data.filteredEdges,
            prevPos,
            velocitiesRef.current,
            physicsConfig,
            graphDraggingNodeId,
            effAlpha,
            graphNodeCollisionRadii
          );
          velocitiesRef.current = step.velocities;
          if (!graphDraggingNodeId) {
            alphaRef.current *= ALPHA_DECAY;
          }
          // Mescla em vez de substituir: nós ocultos pelo filtro ativo mantêm
          // suas posições para o grafo não "congelar desorganizado" ao voltar.
          return { ...prevPos, ...step.positions };
        });
      }

      if (alphaRef.current > ALPHA_MIN || graphDraggingNodeId) {
        animFrameRef.current = requestAnimationFrame(runPhysicsTick);
      }
    };

    animFrameRef.current = requestAnimationFrame(runPhysicsTick);
    return () => {
      isSubscribed = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [selectedGraphClass, isPhysicsActive, nbGraphData, physicsConfig, graphDraggingNodeId, graphNodeCollisionRadii, graphRelayoutNonce, graphMode]);
  const saveGraphProfile = (patch) => {
    setGraphProfile((prev) => {
      const next = { ...(prev || {}), ...patch };
      try { localStorage.setItem('eduplan_profile', JSON.stringify(next)); } catch (_) {}
      return next;
    });
  };

  const handleGenerateReport = () => {
    // Lê do memo de escopo do componente (C1): antes estas variáveis viviam
    // dentro da IIFE do modal e não existiam aqui.
    const report = graphReportData;
    if (!report || !report.cls || !window.exportGraphReportToPDF) {
      showNotification && showNotification('Biblioteca de PDF ainda carregando, tente de novo.');
      return;
    }
    const { cls, nodes, filteredNodes, filteredEdges, taughtSkills, classNotes } = report;
    const nbFitRep = window.nbFitView(filteredNodes, graphNodePositions);
    const labelOf = (n) => (n && ((n.titleLines && n.titleLines[0]) || n.title)) || '';
    const byId = (id) => nodes.find((x) => x.id === id);
    const FILTER_LABELS = { all: 'Todos', bncc: 'BNCC', dua: 'DUA/Inclusão', methodology: 'Metodologias', notes: 'Notas e Insights' };
    const svg = document.querySelector('#nb-graph-print .nb-graph-canvas svg');
    window.exportGraphReportToPDF({
      svgEl: svg,
      report: {
        cls: {
          id: cls.id, name: cls.name, subject: cls.subject, grade: cls.grade,
          shift: cls.shift, students: `${cls.students_count || 25} estudantes`,
          skills: taughtSkills
        },
        profile: graphProfile,
        filterLabel: `${FILTER_LABELS[graphFilterType] || 'Todos'} (${filteredNodes.length} nós)`,
        counts: {
          total: filteredNodes.length,
          bncc: filteredNodes.filter((n) => n.type === 'bncc').length,
          dua: filteredNodes.filter((n) => n.type === 'dua').length,
          methodology: filteredNodes.filter((n) => n.type === 'methodology').length,
          notes: classNotes.length
        },
        nodes: filteredNodes.map((n) => ({
          code: n.code || (n.id && n.id.indexOf('bncc-') === 0 ? n.id.slice(5) : ''),
          title: labelOf(n), type: n.type, desc: n.desc || ''
        })),
        edges: filteredEdges.map((e) => ({
          from: labelOf(byId(e.source)), to: labelOf(byId(e.target)), type: e.type
        })),
        notes: classNotes.map((n) => ({ title: n.title, desc: n.desc })),
        aeeNotes: cls.aee_notes || '', pedStyle: cls.pedagogical_style || '',
        fit: { zoom: nbFitRep.zoom, panX: nbFitRep.pan.x, panY: nbFitRep.pan.y }
      }
    });
    setIsReportModalOpen(false);
  };

  React.useEffect(() => {
    let cancelled = false;
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.detectCapabilities !== 'function') {
      setJournalWriterOk(false);
      return () => { cancelled = true; };
    }
    ai.detectCapabilities()
      .then((caps) => {
        if (!cancelled) setJournalWriterOk(!!(caps && caps.writer && caps.writer.supported));
      })
      .catch(() => {
        if (!cancelled) setJournalWriterOk(false);
      });
    return () => { cancelled = true; };
  }, []);

  const notifyJournalAi = (msg) => {
    if (typeof showNotification === 'function') showNotification(msg);
  };

  const melhorarDiario = async (field) => {
    const ai = typeof window.ChromeAI !== 'undefined' && window.ChromeAI ? window.ChromeAI : null;
    if (!ai || typeof ai.writeText !== 'function' || journalAiField) return;
    const atual = (newJournalForm && newJournalForm[field]) || '';
    if (!atual.trim()) {
      notifyJournalAi('Escreva um trecho antes de pedir a melhoria com IA.');
      return;
    }
    const rotulo = field === 'what_worked'
      ? 'o que funcionou muito bem na aula'
      : 'o que ajustar na próxima aula';
    setJournalAiField(field);
    try {
      const sugestao = await ai.writeText(
        `Reescreva em português do Brasil este trecho de um diário de bordo do professor sobre ${rotulo}. Mantenha o sentido, a primeira pessoa e um tamanho próximo do original, com tom reflexivo profissional. Trecho: ${atual}`,
        'registro de diário de bordo do professor, português do Brasil, tom reflexivo profissional'
      );
      if (sugestao) {
        setJournalUndo(prev => ({ ...prev, [field]: { original: atual, applied: sugestao } }));
        setNewJournalForm(prev => ({ ...prev, [field]: sugestao }));
        notifyJournalAi('Sugestão da IA aplicada. Use "Desfazer" para voltar ao seu texto.');
      } else {
        notifyJournalAi('Melhoria on-device indisponível neste navegador');
      }
    } catch (err) {
      notifyJournalAi('Melhoria on-device indisponível neste navegador');
    } finally {
      setJournalAiField(null);
    }
  };

  const desfazerDiario = (field) => {
    const entry = journalUndo[field];
    if (!entry) return;
    setNewJournalForm(prev => ({ ...prev, [field]: entry.original }));
    setJournalUndo(prev => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const renderDiarioAiControls = (field) => {
    if (journalWriterOk !== true) return null;
    const entry = journalUndo[field];
    const podeDesfazer = !!entry && (newJournalForm && newJournalForm[field]) === entry.applied;
    return (
      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => melhorarDiario(field)}
          disabled={journalAiField !== null}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-background text-[11px] font-bold text-primary hover:bg-accent transition cursor-pointer disabled:opacity-50"
        >
          <span aria-hidden="true" className={`app-icon text-[14px] ${journalAiField === field ? 'animate-spin' : ''}`} data-icon="magic-wand" />
          <span>{journalAiField === field ? 'Melhorando...' : 'Melhorar com IA'}</span>
        </button>
        {podeDesfazer && (
          <button
            type="button"
            onClick={() => desfazerDiario(field)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-border text-[11px] font-semibold text-muted-foreground hover:bg-muted transition cursor-pointer"
          >
            <span aria-hidden="true" className="app-icon text-[14px]" data-icon="arrow-counter-clockwise" />
            <span>Desfazer</span>
          </button>
        )}
      </div>
    );
  };

  const NB_TABS = [
    { key: 'turmas', id: 'sb-tab-turmas', panel: 'sb-panel-turmas',
      icon: 'groups', label: 'Turmas', count: classesList.length },
    { key: 'diario', id: 'sb-tab-diario', panel: 'sb-panel-diario',
      icon: 'auto_stories', label: 'Diário', count: journalEntries.length },
    { key: 'cobertura', id: 'sb-tab-cobertura', panel: 'sb-panel-cobertura',
      icon: 'analytics', label: 'Cobertura BNCC', count: null }
  ];

  // KPIs derivados de /api/stats ou do catálogo local (sem número fixo).
  const _fmtKpi = (n) => (typeof n === 'number' ? n.toLocaleString('pt-BR') : '…');
  const _fontesKpi = (statsData && statsData.fontes) || {};
  const _etapasKpi = (statsData && statsData.por_etapa) || {};
  const KPI_LIST = [
    { label: 'Acervo total', value: _fmtKpi(statsData && statsData.total_habilidades), unit: 'habilidades',
      foot: `${_fmtKpi(_etapasKpi['Ensino Fundamental'])} Fund. • ${_fmtKpi(_etapasKpi['Ensino Médio'])} Médio • ${_fmtKpi(_etapasKpi['Educação Infantil'])} Inf.` },
    { label: 'BNCC Geral', value: _fmtKpi(_fontesKpi.bncc), unit: 'habilidades', foot: '✓ Base Nacional Comum' },
    { label: 'BNCC Computação', value: _fmtKpi(_fontesKpi.bncc_computacao), unit: 'habilidades', foot: 'Parecer CNE/CEB nº 2/2022' },
    { label: 'Diretrizes do RN', value: _fmtKpi(_fontesKpi.rn), unit: 'habilidades', foot: 'SEEC/RN' }
  ];

  const onTabKeyDown = (e) => {
    const order = NB_TABS.map(t => t.key);
    const i = order.indexOf(secondBrainTab);
    let next = null;
    if (e.key === 'ArrowRight') next = order[(i + 1) % order.length];
    else if (e.key === 'ArrowLeft') next = order[(i - 1 + order.length) % order.length];
    else if (e.key === 'Home') next = order[0];
    else if (e.key === 'End') next = order[order.length - 1];
    if (!next) return;
    e.preventDefault();
    setSecondBrainTab(next);
    const el = document.getElementById(`sb-tab-${next}`);
    if (el) {
      el.focus();
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const openGraph = (cls) => {
    if (typeof document !== 'undefined') {
      graphTriggerRef.current = document.activeElement;
      document.body.style.overflow = 'hidden';
    }
    // Grafo (Task 6): reset antes de abrir — ids são compartilhados entre turmas, sem isso posição/zoom vazam.
    setGraphNodePositions({});
    setGraphZoom(1);
    setGraphPanOffset({ x: 0, y: 0 });
    setActiveGraphNode(null);
    setIsMobileDetailsOpen(false);
    hasManualGraphInteractionRef.current = false;
    setGraphFilterType('all');
    setGraphDraggingNodeId(null);
    setIsPanningGraph(false);
    setCtxMenu(null);
    setIsAddNoteModalOpen(false);
    setGraphSearchQuery('');
    setHoveredGraphNodeId(null);
    setIsGraphFullscreen(false);
    velocitiesRef.current = {};
    setSelectedGraphClass(cls);
  };

  const closeGraph = () => {
    setSelectedGraphClass(null);
    setActiveGraphNode(null);
    setIsMobileDetailsOpen(false);
    hasManualGraphInteractionRef.current = false;
    setGraphSearchQuery('');
    setHoveredGraphNodeId(null);
    setIsGraphFullscreen(false);
    velocitiesRef.current = {};
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      const t = graphTriggerRef.current;
      if (t && t.focus) { try { t.focus(); } catch (_) {} }
    }
  };

  return (
          <div key="second-brain-view" className="second-brain-view max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 w-full space-y-8 animate-fade-in">
            
            {/* Header Banner Stitch Azul Gradiente Luminous */}
            <window.PageHero
              badgeIcon="psychology_alt"
              badgeNode={(
                <button
                  type="button"
                  className={`sb-brain-card${secondBrainTab === 'turmas' ? ' sb-brain-card--ativo' : ''}`}
                  title="Segundo Cérebro · Memória cognitiva docente"
                  aria-label="Segundo Cérebro — Memória cognitiva docente. Abrir o grafo na aba Turmas"
                  aria-current={secondBrainTab === 'turmas' ? 'page' : undefined}
                  onClick={() => {
                    setSecondBrainTab('turmas');
                    if (typeof document !== 'undefined') {
                      requestAnimationFrame(() => {
                        const el = document.getElementById('sb-panel-turmas');
                        if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
                      });
                    }
                  }}
                >
                  <svg className="sb-brain-card__grafo" width="24" height="24" viewBox="0 0 96 82" fill="none" aria-hidden="true"><path d="M18 22 48 12l28 20M18 22l16 34 30-6 12-18M34 56l22 14 20-20" stroke="rgba(255,255,255,.9)" strokeWidth="5"/><circle cx="18" cy="22" r="6" fill="#fff"/><circle cx="48" cy="12" r="5" fill="#bfe3ff"/><circle cx="76" cy="32" r="7" fill="#fff"/><circle cx="34" cy="56" r="5.5" fill="#bfe3ff"/><circle cx="64" cy="50" r="6" fill="#fff"/><circle cx="56" cy="70" r="4.5" fill="#bfe3ff"/></svg>
                  <span className="sb-brain-card__textos">
                    <span className="sb-brain-card__titulo">Segundo Cérebro</span>
                    <span className="sb-brain-card__sub">Memória cognitiva docente</span>
                  </span>
                  <span aria-hidden="true" className="sb-brain-card__seta app-icon" data-icon="arrow-right" />
                </button>
              )}
              title="Caderno Pedagógico & Memória de Turmas"
              titleId="second-brain-title"
              subtitle="Centralize o perfil de cada turma, registre diários de bordo pós-aula e acompanhe a cobertura curricular da BNCC sem amnésia pedagógica."
              actions={<div className="flex items-center gap-2 flex-nowrap shrink-0">
                <button
                  onClick={() => setIsNewClassModalOpen(true)}
                  className="bg-card text-card-foreground hover:bg-muted font-bold text-xs sm:text-sm px-3.5 sm:px-4 py-2.5 rounded-full transition-all border border-border flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span aria-hidden="true" className="app-icon text-[18px]" data-icon="users" />
                  <span>+ Nova Turma</span>
                </button>
                <button
                  onClick={() => setIsNewJournalModalOpen(true)}
                  className="bg-primary hover:brightness-110 text-primary-foreground font-bold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-full transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span aria-hidden="true" className="app-icon text-[18px] text-primary-foreground" data-icon="note-pencil" />
                  <span>+ Diário de Bordo</span>
                </button>
              </div>}
            />

            {/* Navegação por Abas do Segundo Cérebro */}
            <div className="nb-book">
              <div
                role="tablist"
                aria-label="Seções do Caderno Pedagógico"
                className="nb-tablist"
                onKeyDown={onTabKeyDown}
              >
                {NB_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    id={t.id}
                    aria-selected={secondBrainTab === t.key}
                    aria-controls={t.panel}
                    tabIndex={secondBrainTab === t.key ? 0 : -1}
                    onClick={() => setSecondBrainTab(t.key)}
                    className="nb-tab"
                  >
                    <span aria-hidden="true" className="app-icon nb-tab__icon" data-icon={t.icon} />
                    <span className="nb-tab__label">{t.label}</span>
                    {t.count !== null && (
                      <span className="nb-tab__count" aria-label={`${t.count} registros`}>{t.count}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* ABA 1: MINHAS TURMAS */}
              {secondBrainTab === 'turmas' && (
                <div role="tabpanel" id="sb-panel-turmas" aria-labelledby="sb-tab-turmas" tabIndex={0} className="nb-panel nb-panel--turmas">
                  {classesList.length === 0 && (
                    <div className="nb-empty" role="status">
                      <span aria-hidden="true" className="app-icon nb-empty-ic" data-icon="users" />
                      <p className="nb-empty-t">Nenhuma turma cadastrada</p>
                      <p className="nb-empty-p">Crie a primeira ficha de turma para começar o seu caderno pedagógico.</p>
                      <button
                        type="button"
                        onClick={() => setIsNewClassModalOpen(true)}
                        className="nb-btn nb-btn-plan"
                      >
                        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="users" />
                        <span>Nova Turma</span>
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 nb-stagger">
{classesList.map((cls, i) => (
                        <article
                          key={cls.id}
                          onClick={() => openGraph(cls)}
                          className={`nb-card nb-card--capa ${window.nbSubjectCoverClass(cls.subject)} notebook-spiral nb-card--graph-hover`}
                          style={{ '--index': i, '--i': i }}
                        >
                        <header className="nb-card__capa">
                          <p className="nb-card__capa-eyebrow">{cls.subject} • {cls.shift}</p>
                          <h3 className="nb-card__capa-title">
                            <span className="nb-title-t">{cls.name}</span>
                            <span aria-hidden="true" className="app-icon text-[18px]" data-icon="arrow-right" />
                          </h3>
                        </header>
                        <div className="nb-card__body">
                          <div className="nb-paper">
                          <div className="nb-head">
                            <div className="nb-meta">
                              <div className="nb-meta-l">
                                <span className="nb-badge"><span className="nb-dot" aria-hidden="true"></span>Grafo Ativo</span>
                              </div>
                              <span className="nb-count">{cls.students_count} alunos</span>
                            </div>
                            <p className="nb-grade">{cls.grade}</p>
                          </div>

                          {cls.aee_notes && (
                            <div className="nb-block nb-dua">
                              <p className="nb-block-h">
                                <span aria-hidden="true" className="app-icon text-[14px]" data-icon="person-arms-spread" />
                                <span>Inclusão &amp; DUA:</span>
                              </p>
                              <p className="nb-block-p">{cls.aee_notes}</p>
                            </div>
                          )}

                          {cls.pedagogical_style && (
                            <div className="nb-block nb-style">
                              <p className="nb-block-h">Abordagem Didática:</p>
                              <p className="nb-block-p">{cls.pedagogical_style}</p>
                            </div>
                          )}

                          <div className="nb-foot">
                            <span className="nb-skills">
                              <span aria-hidden="true" className="app-icon text-[14px] ic" data-icon="flow-arrow" />
                              <span className="nb-skills-t">{cls.taught_skills ? `${cls.taught_skills.length} habilidades conectadas` : 'Sem registros'}</span>
                            </span>

                            <div className="nb-actions">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openGraph(cls);
                                }}
                                className="nb-btn nb-btn-graph"
                                title="Ver Grafo Cognitivo e Conexões Curriculares"
                                aria-label={`Abrir grafo do caderno ${cls.name} — ${cls.subject}`}
                              >
                                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="flow-arrow" />
                                <span>Grafo</span>
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const ctx = window.nbPlanContextFromGraph({ cls, node: null, classNotes: (customGraphNotes || []).filter((n) => n.classId === cls.id) });
                                  if (typeof setBasket === 'function' && ctx.skillCodes.length > 0) setBasket(ctx.skillCodes);
                                  if (typeof setTurmaDescricao === 'function') setTurmaDescricao(ctx.classroomDescription);
                                  if (typeof preserveNovoPlanoForm === 'function') preserveNovoPlanoForm();
                                  setNovoPlanoForm({ ...novoPlanoForm, ...ctx.formPatch });
                                  setCurrentView('novo_plano');
                                }}
                                className="nb-btn nb-btn-plan"
                                title="Criar Plano de Aula com IA para esta Turma"
                                aria-label={`Planejar aula para ${cls.name} — ${cls.subject}`}
                              >
                                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="sparkle" />
                                <span>Planejar Aula</span>
                              </button>
                            </div>
                          </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* ABA 2: DIÁRIO DE BORDO & REFLEXÕES PÓS-AULA */}
              {secondBrainTab === 'diario' && (
                <div role="tabpanel" id="sb-panel-diario" aria-labelledby="sb-tab-diario" tabIndex={0} className="nb-panel nb-panel--diario nb-stagger">
                  {journalEntries.length === 0 && (
                    <div className="nb-empty" role="status">
                      <span aria-hidden="true" className="app-icon nb-empty-ic" data-icon="book-open-text" />
                      <p className="nb-empty-t">Nenhuma reflexão registrada</p>
                      <p className="nb-empty-p">Registre a primeira pós-aula para montar o diário de bordo.</p>
                      <button
                        type="button"
                        onClick={() => setIsNewJournalModalOpen(true)}
                        className="nb-btn nb-btn-plan"
                      >
                        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="note-pencil" />
                        <span>Diário de Bordo</span>
                      </button>
                    </div>
                  )}

                  {journalEntries.map((j, i) => (
                    <article key={j.id} className="nb-entry" style={{ '--index': i }}>
                      <header className="nb-entry__head">
                        <span className="nb-entry__stamp">{j.class_name} / {j.date}</span>
                        <span
                          className="nb-entry__rating"
                          role="img"
                          aria-label={`Avaliação da aula: ${j.rating || 5} de 5`}
                        >
                          {Array.from({ length: j.rating || 5 }).map((_, k) => (
                            <span
                              key={k}
                              aria-hidden="true"
                              className="app-icon app-icon-fill nb-entry__star"
                             data-icon="star" />
                          ))}
                        </span>
                        <h3 className="nb-entry__title">{j.theme}</h3>
                      </header>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="nb-note nb-note--good">
                          <div className="nb-note__label">
                            <span aria-hidden="true" className="app-icon text-[16px]" data-icon="thumbs-up" />
                            <span>O que funcionou muito bem</span>
                          </div>
                          <p>{j.what_worked}</p>
                        </div>

                        <div className="nb-note nb-note--improve">
                          <div className="nb-note__label">
                            <span aria-hidden="true" className="app-icon text-[16px]" data-icon="brain" />
                            <span>O que ajustar na próxima aula</span>
                          </div>
                          <p>{j.what_to_improve}</p>
                        </div>
                      </div>

                      {j.bncc_codes && j.bncc_codes.length > 0 && (
                        <div className="flex items-center gap-2 pt-2">
                          <span className="text-xs font-semibold text-slate-500">Habilidades mobilizadas:</span>
                          <div className="flex flex-wrap gap-1.5">
                            {j.bncc_codes.map((c, idx) => (
                              <span key={idx} className="badge-code">{c}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {/* ABA 3: MAPA DE COBERTURA CURRICULAR BNCC & ESTATÍSTICAS CURRICULARES */}
              {secondBrainTab === 'cobertura' && (
                <div role="tabpanel" id="sb-panel-cobertura" aria-labelledby="sb-tab-cobertura" tabIndex={0} className="nb-panel nb-panel--cobertura space-y-6">

                  {classesList.length === 0 && (
                    <div className="nb-empty" role="status">
                      <span aria-hidden="true" className="app-icon nb-empty-ic" data-icon="clipboard" />
                      <p className="nb-empty-t">Nenhuma turma para acompanhar</p>
                      <p className="nb-empty-p">Crie uma turma para preencher o mapa de cobertura curricular da BNCC.</p>
                      <button
                        type="button"
                        onClick={() => setIsNewClassModalOpen(true)}
                        className="nb-btn nb-btn-plan"
                      >
                        <span aria-hidden="true" className="app-icon text-[16px]" data-icon="users" />
                        <span>Nova Turma</span>
                      </button>
                    </div>
                  )}

                  {/* KPIs do acervo: 4 cards em largura total, sem legenda duplicada */}
                  <div className="nb-tape nb-stagger" role="list" aria-label="Indicadores do acervo">
                    {KPI_LIST.map((k, i) => (
                      <div key={k.label} className="nb-kpi" data-kpi={i} role="listitem" style={{ '--index': i }}>
                        <span className="nb-kpi__label">{k.label}</span>
                        <span className="nb-kpi__value">{k.value} <small>{k.unit}</small></span>
                        <span className="nb-kpi__foot">{k.foot}</span>
                      </div>
                    ))}
                  </div>

                  {/* PAINEL DE PROGRESSÃO CURRICULAR POR TURMA */}
                  {classesList.length > 0 && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                          <span aria-hidden="true" className="app-icon text-primary" data-icon="chart-line" />
                          <span>Painel de Progressão Curricular por Turma</span>
                        </h3>
                        <p className="text-xs text-slate-500">Base: habilidades oficiais da disciplina e do ano no catálogo (BNCC, Computação e Diretrizes do RN), ano letivo 2026.</p>
                      </div>
                      <span className="px-3 py-1 bg-accent text-primary font-bold rounded-full text-xs self-start sm:self-auto">
                        Ano Letivo 2026
                      </span>
                    </div>

                    <div className="space-y-6 nb-stagger">
                      {(() => {
                        const catalog = (allLocalSkills && allLocalSkills.length > 0)
                          ? allLocalSkills : (window._bncc_skills_cache || []);
                        const getStatsByDimension = (cls) => window.CoverageCalc.computeCoverage(cls, catalog);
                        const fmtPct = (pct) => window.CoverageCalc.formatPct(pct);
                        const meterFoot = (m) => m.pct === null
                          ? <span>Sem habilidade desta fonte para a disciplina/ano</span>
                          : <><span>{m.taught} de {m.total} registradas</span><span>{Math.max(0, m.total - m.taught)} restantes</span></>;

                        return classesList.map((cls, i) => {
                          const stats = getStatsByDimension(cls);
                          const coverCls = window.nbSubjectCoverClass(cls.subject);

                          return (
                            <div key={cls.id} className={`nb-page nb-stagger ${coverCls}`} data-subject={cls.subject || ''} style={{ '--index': i }}>
                              <div className="nb-page__ruler" aria-hidden="true" />
                              <div className="nb-page__body">

                                {/* CABEÇALHO DO CARD DA TURMA */}
                                <header className="nb-page__head">
                                  <span className="nb-page__title">
                                    <span aria-hidden="true" className="app-icon text-[18px]" data-icon="graduation-cap" />
                                    <span>{cls.name} ({cls.subject})</span>
                                  </span>
                                  <span className="badge-focus nb-cover-pill" data-subject={cls.subject || ''}>
                                    {cls.taught_skills?.length || 0} habilidades no total
                                  </span>
                                </header>

                                {/* AS 3 BARRAS DE CONTROLE DE PERCENTUAL CURRICULAR */}
                                <div className="nb-meters">

                                  {/* 1. MEDIDOR BNCC GERAL */}
                                  <div className="nb-meter" data-tone="bncc">
                                    <div className="nb-meter__head">
                                      <span>BNCC Geral</span>
                                      <strong>{fmtPct(stats.bncc.pct)}</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': (stats.bncc.pct || 0) / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">{meterFoot(stats.bncc)}</div>
                                  </div>

                                  {/* 2. MEDIDOR BNCC COMPUTAÇÃO */}
                                  <div className="nb-meter" data-tone="comp">
                                    <div className="nb-meter__head">
                                      <span>BNCC Computação</span>
                                      <strong>{fmtPct(stats.comp.pct)}</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': (stats.comp.pct || 0) / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">{meterFoot(stats.comp)}</div>
                                  </div>

                                  {/* 3. MEDIDOR DIRETRIZES DO RN */}
                                  <div className="nb-meter" data-tone="rn">
                                    <div className="nb-meter__head">
                                      <span>Diretrizes do RN</span>
                                      <strong>{fmtPct(stats.rn.pct)}</strong>
                                    </div>
                                    <div className="nb-meter__track">
                                      <div className="nb-meter__fill" style={{ '--pct': (stats.rn.pct || 0) / 100 }} />
                                    </div>
                                    <div className="nb-meter__foot">{meterFoot(stats.rn)}</div>
                                  </div>

                                </div>


                                {/* FASE 5 MEC: RECORTE EDM POR OBJETO/EIXO COGNITIVO */}
                                {(() => {
                                  if (!matrizEdmDados || typeof window.coberturaMatrizEdm !== 'function'
                                    || typeof window.etapaMatrizEdmDaTurma !== 'function') return null;
                                  const etapaEdm = window.etapaMatrizEdmDaTurma(cls);
                                  if (!etapaEdm) return null;
                                  const cobEdm = window.coberturaMatrizEdm(cls.taught_skills || [], matrizEdmDados, etapaEdm);
                                  if (!cobEdm) return null;
                                  return (
                                    <div className="nb-edm" aria-label="Cobertura na Matriz EDM (MEC)">
                                      <div className="nb-edm__head">
                                        <span>Matriz EDM (MEC) — {cobEdm.rotulo_etapa}</span>
                                        <strong>{fmtPct(cobEdm.pct)}</strong>
                                      </div>
                                      <p className="nb-edm__nota">
                                        Recorte avaliativo sobre {cobEdm.total} das 141 habilidades de
                                        Computação nesta etapa (MEC/SEB, dez/2026), não currículo.
                                        {' '}{cobEdm.trabalhadas} de {cobEdm.total} registradas.
                                        Eixo cognitivo é operação predominante, não nível.
                                      </p>
                                      {/* Opção A (2027-01-01): células por habilidade —
                                          cada quadradinho é uma habilidade da matriz. */}
                                      <ul className="nb-edm__objetos">
                                        {cobEdm.objetos.map((obj) => (
                                          <li
                                            key={obj.nome}
                                            className="nb-edm__objeto"
                                            aria-label={obj.pct === null
                                              ? `${obj.nome}: não se aplica nesta etapa`
                                              : `${obj.nome}: ${obj.trabalhadas} de ${obj.total} registradas, ${fmtPct(obj.pct)}`}
                                          >
                                            <span className="nb-edm__objeto-nome" aria-hidden="true">{obj.nome}</span>
                                            <span className="nb-edm__objeto-num" aria-hidden="true">
                                              {obj.pct === null ? '' : `${obj.trabalhadas}/${obj.total} · ${fmtPct(obj.pct)}`}
                                            </span>
                                            {obj.pct === null ? (
                                              <span className="nb-edm__na" aria-hidden="true">Não se aplica</span>
                                            ) : (
                                              <span className="nb-edm__celulas" aria-hidden="true">
                                                {Array.from({ length: obj.total }, (_, i) => (
                                                  <span
                                                    key={i}
                                                    className={`nb-edm__celula${i < obj.trabalhadas ? ' is-on' : ''}`}
                                                  />
                                                ))}
                                              </span>
                                            )}
                                          </li>
                                        ))}
                                      </ul>
                                      <div className="nb-edm__eixos">
                                        <span className="nb-edm__eixos-label">Por eixo cognitivo</span>
                                        {cobEdm.eixos_cognitivos.map((eixo) => (
                                          <span
                                            key={eixo.valor}
                                            className="nb-edm__eixo"
                                            aria-label={`${eixo.valor}: ${eixo.trabalhadas} de ${eixo.total} registradas`}
                                          >
                                            <span aria-hidden="true">{eixo.valor} <strong>{eixo.trabalhadas}/{eixo.total}</strong></span>
                                            <span className="nb-edm__pontos" aria-hidden="true">
                                              {Array.from({ length: eixo.total }, (_, i) => (
                                                <span
                                                  key={i}
                                                  className={`nb-edm__ponto${i < eixo.trabalhadas ? ' is-on' : ''}`}
                                                />
                                              ))}
                                            </span>
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })()}

                                {/* LISTA DE BADGES DAS HABILIDADES TRABALHADAS */}
                                <div className="nb-connected">
                                  <span className="nb-connected__label">Habilidades conectadas</span>
                                  {(cls.taught_skills || []).map((code) => {
                                    const base = String(code).split('-')[0].toUpperCase();
                                    const isRN = stats.rn.codes.includes(base);
                                    const isComp = stats.comp.codes.includes(base);
                                    const isIgnored = stats.ignored.includes(String(code).toUpperCase());

                                    const badgeStyle = isRN
                                      ? 'nb-chip nb-chip--rn bg-[#b45309] border-[#b45309] text-white dark:bg-[#b45309] dark:border-[#b45309] dark:text-white'
                                      : isComp
                                      ? 'nb-chip nb-chip--comp bg-[#0f766e] border-[#0f766e] text-white dark:bg-[#0f766e] dark:border-[#0f766e] dark:text-white'
                                      : 'nb-chip nb-chip--bncc bg-[#1565c0] border-[#1565c0] text-white dark:bg-[#1565c0] dark:border-[#1565c0] dark:text-white';

                                    return (
                                      <span key={code} className={`nb-chip-code ${badgeStyle}`}>
                                        {isRN && <span aria-hidden="true" className="app-icon text-[14px]" data-icon="bank" />}
                                        {isComp && <span aria-hidden="true" className="app-icon text-[14px]" data-icon="monitor" />}
                                        {!isRN && !isComp && <span aria-hidden="true" className="app-icon text-[14px]" data-icon="book-open" />}
                                        <span>{code}{isIgnored ? ' (não conta)' : ''}</span>
                                      </span>
                                    );
                                  })}
                                </div>

                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                  )}
                </div>
              )}
            </div>

            {/* ============================================================================ */}
            {/* MODAL IMERSIVO: REDE NEURAL BIOLÓGICA & CONEXÕES CURRICULARES DA TURMA */}
            {/* ============================================================================ */}
            {selectedGraphClass && (() => {
              // Fonte única de verdade (C1): o modal do relatório e o handler de
              // geração leem o MESMO memo `graphReportData` — preview e PDF não
              // podem divergir. `edges` é só do desenho do grafo.
              const { cls, nodes, filteredNodes, filteredEdges, taughtSkills, classNotes } = graphReportData;
              const edges = (nbGraphData && nbGraphData.edges) || [];

              // Seleção visual e foco da ação são distintos: sem escolha explícita,
              // o root não aparece selecionado, mas continua sendo o foco da turma.
              const selectedNodeData = activeGraphNode || null;
              const actionNodeData = activeGraphNode || nodes[0];
              const studentsLabel = cls.students_count !== null && cls.students_count !== undefined && String(cls.students_count).trim() !== '' && Number.isFinite(Number(cls.students_count))
                ? `${Number(cls.students_count)} alunos`
                : 'Número de alunos não informado';

              // Obsidian Graph Focus: nó focalizado (hover ou ativo) e sua vizinhança de 1º grau
              const focalNodeId = hoveredGraphNodeId || (activeGraphNode && activeGraphNode.id) || null;
              const connectedNodeIds = (focalNodeId && typeof window.nbGetConnectedNodeIds === 'function')
                ? window.nbGetConnectedNodeIds(focalNodeId, filteredEdges)
                : new Set();

              // Obsidian Search: nós que combinam com o termo pesquisado
              const searchedNodeIds = (typeof window.nbFilterNodesBySearch === 'function')
                ? window.nbFilterNodesBySearch(filteredNodes, graphSearchQuery)
                : new Set(filteredNodes.map(n => n.id));

              // Anti-colisão dos rótulos (30/11/2026). Os rótulos disputam UM
              // espaço — o viewBox do grafo. O zoom escala texto E posições
              // juntos, então a sobreposição é invariante ao zoom (medido:
              // 8 rótulos → 5 sobreposições em 390x844 e 1 no desktop).
              // nbPlanLabels (graph-display.js) aceita os visíveis por
              // PRIORIDADE (raiz > seleção > hover > busca > vizinhança >
              // grau) e oculta quem colidiria com um rótulo já aceito.
              // getNodeLabelState é a fonte única usada pelo plano E pelo desenho.
              const getNodeLabelState = (n) => {
                const isRoot = !!(nodes[0] && n.id === nodes[0].id) || n.type === 'root';
                const isHovered = hoveredGraphNodeId === n.id;
                const isSelectedNode = !!(selectedNodeData && selectedNodeData.id === n.id);
                const isFocalConnected = !!(focalNodeId && connectedNodeIds.has(n.id));
                const isSearchMatched = searchedNodeIds.has(n.id);
                const isDimmed = (focalNodeId ? !connectedNodeIds.has(n.id) : false)
                  || (graphSearchQuery ? !isSearchMatched : false);
                const rawText = isRoot ? n.title : ((n.titleLines && n.titleLines[0]) || n.title);
                const text = (typeof window.nbTruncateLabel === 'function')
                  ? window.nbTruncateLabel(rawText, isRoot ? 26 : 22)
                  : rawText;
                const visible = (typeof window.nbLabelVisible === 'function')
                  ? window.nbLabelVisible({
                      isRoot,
                      isHovered,
                      isSelected: isSelectedNode,
                      isFocalConnected,
                      isSearchActive: !!graphSearchQuery,
                      isSearchMatched,
                      isDimmed
                    }, graphZoom)
                  : true;
                let priority = Math.min(graphNodeDegrees[n.id] || 0, 50);
                if (isFocalConnected) priority += 200;
                if (graphSearchQuery && isSearchMatched) priority += 300;
                if (isHovered) priority += 400;
                if (isSelectedNode) priority += 500;
                if (isRoot) priority += 1000;
                return { isRoot, visible, text, priority };
              };

              const labelLayout = (() => {
                if (typeof window === 'undefined' || typeof window.nbPlanLabels !== 'function') return null;
                // Só quem é DESENHADO disputa espaço: o núcleo (nodes[0]) e os
                // satélites filtrados (sem repetir a raiz).
                const rendered = [];
                if (nodes[0]) rendered.push(nodes[0]);
                filteredNodes.forEach((n) => {
                  if (n.type === 'root') return;
                  if (nodes[0] && n.id === nodes[0].id) return;
                  rendered.push(n);
                });
                const items = rendered.map((n) => {
                  const state = getNodeLabelState(n);
                  const pos = graphNodePositions[n.id] || { x: n.x, y: n.y };
                  const r = graphNodeRadii[n.id]
                    || (state.isRoot ? ((typeof window !== 'undefined' && window.ROOT_RADIUS) || 24) : 8);
                  return { id: n.id, x: pos.x, y: pos.y, r, text: state.text, priority: state.priority, visible: state.visible };
                });
                return window.nbPlanLabels(items);
              })();
              const isLabelHiddenByOverlap = (id) => !!(labelLayout && labelLayout.hidden.has(id));

              // Grafo 3D: mesmos nós desenhados no 2D (raiz + filtrados),
              // mesmas arestas filtradas — busca/filtro/seleção valem igual.
              const graph3dNodes = (() => {
                const rendered = [];
                if (nodes[0]) rendered.push(nodes[0]);
                filteredNodes.forEach((n) => {
                  if (n.type === 'root') return;
                  if (nodes[0] && n.id === nodes[0].id) return;
                  rendered.push(n);
                });
                return rendered;
              })();

              // Impressão WYSIWYG: ajusta o viewport ao conteúdo, imprime versão clara, restaura tudo
              //
              // O CSS de impressão do grafo (pdf-design.css) NÃO é carregado pela
              // página — ele só era injetado pelo fluxo de impressão de planos.
              // Sem ele, as regras `body.graph-printing` não existem e o modal
              // sai no papel com o layout de tela (sidebar + fundo escuro +
              // header). A folha é carregada sob demanda e a impressão espera
              // o `load` — mas a espera é LIMITADA: nem uma folha lenta nem um
              // evento `load` perdido (aba oculta, proxy) podem deixar a
              // impressão pendurada para sempre. No pior caso o diálogo abre
              // sem a folha e o grafo sai com o layout de tela.
              const PRINT_STYLE_TIMEOUT_MS = 600;
              const ensurePrintStyles = (onReady) => {
                let settled = false;
                const finish = () => {
                  if (settled) return;
                  settled = true;
                  onReady();
                };
                let link = document.getElementById('pdf-design-css');
                if (!link) {
                  link = document.createElement('link');
                  link.id = 'pdf-design-css';
                  link.rel = 'stylesheet';
                  link.href = 'static/css/pdf-design.css';
                  document.head.appendChild(link);
                }
                // Folha já aplicada (impressão anterior): imprime na hora.
                if (link.sheet) { finish(); return; }
                link.addEventListener('load', finish, { once: true });
                link.addEventListener('error', finish, { once: true });
                setTimeout(finish, PRINT_STYLE_TIMEOUT_MS);
              };

              const handlePrintGraph = () => {
                if (typeof document === 'undefined' || typeof window === 'undefined') return;
                const snap = {
                  zoom: graphZoom,
                  pan: { x: graphPanOffset.x, y: graphPanOffset.y },
                  pos: { ...graphNodePositions },
                  title: document.title
                };
                // BBox dos nós visíveis (posições efetivas com drag), com folga p/ pílulas/ícones
                const nbFit = window.nbFitView(filteredNodes, graphNodePositions);
                setGraphZoom(nbFit.zoom);
                setGraphPanOffset({ x: nbFit.pan.x, y: nbFit.pan.y });
                // @page paisagem só durante a impressão do grafo (não afeta A4 portrait do plano)
                const prevPageStyle = document.getElementById('graph-page-style');
                if (prevPageStyle && prevPageStyle.parentNode) prevPageStyle.parentNode.removeChild(prevPageStyle);
                const pageStyle = document.createElement('style');
                pageStyle.id = 'graph-page-style';
                pageStyle.textContent = '@page{size:A4 landscape;margin:8mm}';
                document.head.appendChild(pageStyle);
                document.body.classList.add('graph-printing');
                // body overflow inline do openGraph precisa sair p/ paginar (restaurado no cleanup)
                const prevBodyOverflow = document.body.style.overflow;
                document.body.style.overflow = '';
                try { document.title = `grafo-${(cls && cls.id) || 'turma'}`; } catch (_) {}
                showNotification('Preparando impressão do grafo…');
                let cleaned = false;
                let printTimer = 0;
                // Task 8: papel A4 — discos < 7px ficam ilegíveis. Eleva o raio dos
                // discos de nó (nbElevateNodeRadii, graph-display.js) durante a impressão
                // e restaura no cleanup (na tela os raios da Task 4 permanecem).
                let printRadiusChanges = [];
                try {
                  const printSvg = document.querySelector('#nb-graph-print .nb-graph-canvas svg');
                  if (printSvg && typeof window.nbElevateNodeRadii === 'function') {
                    printRadiusChanges = window.nbElevateNodeRadii(printSvg, window.PRINT_MIN_RADIUS || 7);
                  }
                } catch (_) { printRadiusChanges = []; }
                const cleanup = () => {
                  if (cleaned) return;
                  cleaned = true;
                  if (printTimer) { try { clearTimeout(printTimer); } catch (_) {} printTimer = 0; }
                  // Task 8: devolve os raios de exibição originais
                  printRadiusChanges.forEach((ch) => { try { ch.el.setAttribute('r', ch.prev); } catch (_) {} });
                  printRadiusChanges = [];
                  setGraphZoom(snap.zoom);
                  setGraphPanOffset(snap.pan);
                  setGraphNodePositions(snap.pos);
                  document.body.classList.remove('graph-printing');
                  document.body.style.overflow = prevBodyOverflow;
                  const s = document.getElementById('graph-page-style');
                  if (s && s.parentNode) s.parentNode.removeChild(s);
                  try { document.title = snap.title; } catch (_) {}
                  window.removeEventListener('afterprint', cleanup);
                  if (mq && mq.removeEventListener) { try { mq.removeEventListener('change', onMqChange); } catch (_) {} }
                };
                // afterprint (diálogo fechado/impresso) + matchMedia (não depende do evento)
                window.addEventListener('afterprint', cleanup, { once: true });
                const mq = (window.matchMedia) ? window.matchMedia('print') : null;
                const onMqChange = (e) => { if (!e.matches) cleanup(); };
                if (mq && mq.addEventListener) { try { mq.addEventListener('change', onMqChange); } catch (_) {} }
                // Timeout simples (funciona mesmo em aba oculta, onde rAF nunca dispara) antes do diálogo
                const openDialog = () => {
                  ensurePrintStyles(() => {
                    try { window.print(); } finally { cleanup(); }
                  });
                };
                printTimer = setTimeout(openDialog, 150);
              };

              // ---- Ações do menu de contexto (botão direito), parametrizadas pelo nó clicado ----
              const planWithNode = (n) => {
                const target = n || nodes[0];
                const ctx = window.nbPlanContextFromGraph({ cls, node: target, classNotes });
                // Abre modal de planejamento rápido sobre o grafo (não navega para novo_plano)
                setModalPlanejarAulaData({
                  skillCode: target.type === 'bncc' ? target.code : null,
                  skillTitle: target.title,
                  skillDesc: target.desc || '',
                  turmaLabel: `${cls.name} (${cls.students_count || 25} alunos, turno ${cls.shift || 'Matutino'})`,
                  serie: cls.grade,
                  disciplina: cls.subject,
                  metodologia: ctx.metodologia,
                  classroomDescription: ctx.classroomDescription,
                  relatedSkills: ctx.skillCodes,
                });
                setCtxMenu(null);
                setIsModalPlanejarAulaOpen(true);
                // NÃO fecha o grafo, NÃO muda view — modal abre sobre o grafo
              };
              const journalWithNode = (n) => {
                const target = n || nodes[0];
                setSelectedClassForJournal(cls);
                setNewJournalForm({
                  ...newJournalForm,
                  class_id: cls.id,
                  theme: `Aula sobre ${target.title}`,
                  bncc_codes: target.type === 'bncc' ? target.code : (cls.taught_skills || []).join(', ')
                });
                setCtxMenu(null);
                closeGraph();
                setIsNewJournalModalOpen(true);
              };
              const addNoteAt = (parentId, pos) => {
                setNewNoteForm({
                  type: 'note', title: '', desc: '', parentId: parentId || 'root',
                  x: pos && isFinite(pos.x) ? pos.x : undefined,
                  y: pos && isFinite(pos.y) ? pos.y : undefined
                });
                setCtxMenu(null);
                setIsAddNoteModalOpen(true);
              };
              const deleteNodeNote = (n) => {
                if (!n || !n.isCustomNote) return;
                const doomedIds = new Set([n.id].concat(window.nbDescendantNoteIds(customGraphNotes, n.id)));
                setCustomGraphNotes((prev) => prev.filter((x) => !doomedIds.has(x.id)));
                if (activeGraphNode && doomedIds.has(activeGraphNode.id)) setActiveGraphNode(null);
                setCtxMenu(null);
                showNotification('Nota removida do grafo.');
              };
              const filterByNodeType = (n) => {
                if (!n) return;
                const t = (n.type === 'note' || n.type === 'subnote' || n.type === 'concept') ? 'notes' : n.type;
                setGraphFilterType(t === 'root' ? 'all' : t);
                setCtxMenu(null);
              };
              const copyNodeText = (n) => {
                if (!n) return;
                const txt = n.code ? `${n.code} — ${n.title}` : n.title;
                try {
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(txt).then(
                      () => showNotification('Copiado: ' + txt),
                      () => showNotification(txt)
                    );
                  } else { showNotification(txt); }
                } catch (_) { showNotification(txt); }
                setCtxMenu(null);
              };
              // Itens do menu conforme o alvo (nó ou fundo vazio)
              const ctxMenuItems = () => {
                const m = ctxMenu;
                if (!m) return { title: '', items: [] };
                if (!m.node) {
                  return {
                    title: 'Fundo do grafo',
                    items: [
                      { icon: 'add_circle', label: 'Adicionar Nota aqui', onSelect: () => addNoteAt('root', m.bgPos) },
                      { separator: true },
                      { icon: 'hub', label: 'Ver tudo', onSelect: () => { setGraphFilterType('all'); setCtxMenu(null); } },
                      { icon: 'center_focus_strong', label: 'Centralizar visão', onSelect: () => { setGraphZoom(1.0); setGraphPanOffset({ x: 0, y: 0 }); setCtxMenu(null); } },
                      { icon: 'picture_as_pdf', label: 'Exportar PDF', onSelect: () => { setCtxMenu(null); showNotification('Use o botão PDF na toolbar para exportar.'); } }
                    ]
                  };
                }
                const n = m.node;
                const items = [
                  { icon: 'visibility', label: 'Ver detalhes', onSelect: () => { setActiveGraphNode(n); setIsMobileDetailsOpen(true); setCtxMenu(null); } },
                  { separator: true },
                  { icon: 'auto_awesome', label: 'Planejar Aula com este Foco', onSelect: () => planWithNode(n) },
                  { icon: 'edit_note', label: 'Registrar Diário de Bordo', onSelect: () => journalWithNode(n) },
                  { separator: true },
                  { icon: 'add_circle', label: 'Adicionar Nota vinculada', onSelect: () => addNoteAt(n.id, null) }
                ];
                if (n.isCustomNote) {
                  items.push({ icon: 'delete', label: 'Excluir nota', danger: true, onSelect: () => deleteNodeNote(n) });
                }
                items.push(
                  { icon: 'filter_alt', label: 'Filtrar por este tipo', onSelect: () => filterByNodeType(n) },
                  { icon: 'content_copy', label: 'Copiar código/título', onSelect: () => copyNodeText(n) }
                );
                return { title: ((n.titleLines && n.titleLines[0]) || n.title || 'Nó'), items };
              };

              return (
                <div
                  id="nb-graph-print"
                  className={`nb-graph-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 select-none ${
                    /* O overlay é SEM backdrop-filter e SEM animate-fade-in: um
                       backdrop-filter ou o transform residual de um fill-mode
                       "both" cria containing block e prende o position:fixed
                       do modal em tela cheia dentro da área de conteúdo.
                       A animação de entrada vive no CSS (.nb-graph-overlay) e
                       anima apenas opacity. */
                    isGraphFullscreen ? 'nb-graph-overlay--fullscreen' : ''
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      // O cockpit customizado contém o foco; diálogos aninhados
                      // continuam usando o trap próprio do ModalBase.
                      if (e.target && e.target.closest && e.target.closest('[data-nested-dialog]')) return;
                      const modal = e.currentTarget.querySelector('.nb-graph-modal');
                      if (!modal) return;
                      const focusables = Array.from(modal.querySelectorAll(
                        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                      )).filter((el) => (
                        !el.closest('[data-nested-dialog]') &&
                        el.getClientRects().length > 0 &&
                        window.getComputedStyle(el).visibility !== 'hidden'
                      ));
                      const first = focusables[0];
                      const last = focusables[focusables.length - 1];
                      if (!first) {
                        e.preventDefault();
                        modal.focus();
                        return;
                      }
                      if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) {
                        e.preventDefault();
                        last.focus();
                      } else if (!e.shiftKey && (document.activeElement === last || document.activeElement === modal)) {
                        e.preventDefault();
                        first.focus();
                      }
                    }
                    // Diálogos aninhados sempre consomem seu próprio Escape antes
                    // de qualquer regra da sheet ou do cockpit.
                    if (e.key === 'Escape' && e.target && e.target.closest && e.target.closest('[data-nested-dialog]')) return;
                    // No mobile, Escape primeiro fecha somente a bottom sheet e
                    // devolve o foco ao toggle; o grafo só fecha no nível seguinte.
                    if (e.key === 'Escape' && isMobileDetailsOpen && window.matchMedia('(max-width: 1023px)').matches) {
                      e.preventDefault();
                      setIsMobileDetailsOpen(false);
                      return;
                    }
                    // Escape dentro de um diálogo ANINHADO (física, relatório,
                    // nota) fecha só o painel: sem esta guarda o React
                    // propagava o Escape até o overlay e derrubava o cockpit
                    // inteiro junto com o grafo da turma.
                    if (e.key === 'Escape' && !(e.target && e.target.closest && e.target.closest('[data-nested-dialog]'))) closeGraph();
                  }}
                >
                  <div
                    role="dialog"
                    // Modalidade exclusiva: com um diálogo aninhado aberto, o
                    // cockpit NÃO se declara modal (dois aria-modal="true"
                    // simultâneos é violação de ARIA — o leitor de tela pode
                    // anunciar e prender o diálogo errado).
                    aria-modal={hasNestedDialog ? 'false' : 'true'}
                    aria-labelledby="nb-graph-title"
                    tabIndex={-1}
                    // Foco do modal sem roubar o de quem já está dentro dele: o ref
                    // inline é reexecutado em TODO commit (identidade nova a cada
                    // render), e o `.focus()` incondicional no DIV do modal tirava o
                    // foco do input logo após a 1ª tecla digitada nos campos internos
                    // (buscar nó, título da nota) — só um caractere sobrevivia.
                    // Com `contains(activeElement)` o modal só assume o foco quando
                    // ele está fora (abertura, clique no canvas vazio), preservando
                    // o comportamento de Escape.
                    ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}
                    className={`nb-graph-modal ${
                      /* Cockpit de 3 zonas (Stitch v3): grid com header, canvas e
                         sidebar. Sem a casca de caderno (.notebook-spiral) e sem a
                         capa da turma — o cockpit é sempre escuro. A largura/
                         altura exatas vivem no CSS (px/px) porque o build de
                         Tailwind de produção só contém os utilitários que o app
                         usava quando foi gerado. */
                      isGraphFullscreen
                        ? 'nb-graph-modal--fullscreen'
                        : 'nb-graph-modal--default'
                    } overflow-hidden transition-all duration-300`}
                  >
                    
                    {/* Título compacto só da impressão (versão clara do papel) */}
                    <div className="graph-print-title" aria-hidden="true">
                      <h2>{cls.name} — Grafo Cognitivo da Turma</h2>
                      <p>{cls.subject || 'Turma'} • {cls.grade || ''} • {filteredNodes.length} nós visíveis • {new Date().toLocaleDateString('pt-BR')}</p>
                    </div>

                    {/* ============================================================ */}
                    {/* TOP HEADER: TURMA + FECHAR (fora da impressão) — FILTROS MOVIDOS PARA CIMA DO CANVAS */}
                    {/* ============================================================ */}
                    <header className="nb-graph-header">
                      <div className="nb-graph-header__left">
                        <span className="nb-graph-header__icon" aria-hidden="true">
                          <span className="app-icon" data-icon="brain" />
                        </span>
                        <div className="nb-graph-header__text">
                          <p className="nb-graph-header__eyebrow">REDE NEURAL DE APRENDIZAGEM</p>
                          <h2 id="nb-graph-title" className="nb-graph-header__title">{cls.name}</h2>
                          {/* A disciplina/turno/alunos fica no painel lateral
                              (badge + subtítulo): repetir aqui inflava o
                              header e quebrava a faixa fixa de 72px do mockup. */}
                        </div>
                      </div>
                      <div className="nb-graph-header__right">
                        {classesList && classesList.length > 1 && (
                          <select
                            className="nb-graph-header__select"
                            aria-label="Trocar turma de referência"
                            value={cls.id}
                            onChange={(e) => {
                              const nextCls = classesList.find((c) => c && c.id === e.target.value);
                              if (nextCls) {
                                velocitiesRef.current = {};
                                setSelectedGraphClass(nextCls);
                                setActiveGraphNode(null);
                                setIsMobileDetailsOpen(false);
                                hasManualGraphInteractionRef.current = false;
                                setGraphNodePositions({});
                              }
                            }}
                            title="Sincronizar com outra Turma de Referência"
                          >
                            {classesList.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} ({c.subject})
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          onClick={closeGraph}
                          className="nb-graph-header__close"
                          aria-label="Fechar grafo"
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="x" />
                        </button>
                      </div>
                    </header>

                    {/* ============================================================ */}
                    {/* CORPO: CANVAS ESPACIAL COM FÍSICA & MOVIMENTAÇÃO + PAINEL LATERAL */}
                    {/* ============================================================ */}
                    <div className="nb-graph-body relative">
                    {(() => {
                      // Lista textual imersiva: mesmos nós/arestas filtrados do
                      // canvas (fonte única), contadores derivados dos dados.
                      const TYPE_LABELS = { root: 'Turma', bncc: 'Habilidade', methodology: 'Metodologia', dua: 'DUA / AEE', note: 'Nota', subnote: 'Subnota', concept: 'Conceito', plan: 'Plano' };
                      const byId = {};
                      filteredNodes.forEach((n) => { byId[n.id] = n; });
                      const degreeOf = {};
                      const neighborsOf = {};
                      filteredEdges.forEach((e) => {
                        if (!byId[e.source] || !byId[e.target]) return;
                        degreeOf[e.source] = (degreeOf[e.source] || 0) + 1;
                        degreeOf[e.target] = (degreeOf[e.target] || 0) + 1;
                        (neighborsOf[e.source] = neighborsOf[e.source] || []).push({ node: byId[e.target], direction: 'out' });
                        (neighborsOf[e.target] = neighborsOf[e.target] || []).push({ node: byId[e.source], direction: 'in' });
                      });
                      const presentTypes = [...new Set(filteredNodes.map((n) => n.type))];
                      const normalize = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                      const q = normalize(graphListQuery.trim());
                      const listNodes = filteredNodes
                        .filter((n) => graphListType === 'all' || n.type === graphListType)
                        .filter((n) => !q || normalize([n.title, n.code, n.subtitle, n.badge, TYPE_LABELS[n.type]].filter(Boolean).join(' ')).includes(q))
                        .slice()
                        .sort((a, b) => graphListSort === 'az'
                          ? String(a.title).localeCompare(String(b.title), 'pt-BR')
                          : ((degreeOf[b.id] || 0) - (degreeOf[a.id] || 0)) || String(a.title).localeCompare(String(b.title), 'pt-BR'));
                      const selectFromList = (n, focusCard) => {
                        setActiveGraphNode(n);
                        setHoveredGraphNodeId(n.id);
                        setGraphListExpandedId(n.id);
                        setIsMobileDetailsOpen(true);
                        if (focusCard && typeof document !== 'undefined') {
                          window.setTimeout(() => {
                            const el = document.querySelector(`[data-graph-list-node="${CSS.escape(String(n.id))}"]`);
                            if (el) el.focus();
                          }, 0);
                        }
                      };
                      const onListKeyDown = (e) => {
                        if (e.key === 'Escape' && (graphListQuery || graphListType !== 'all' || graphListExpandedId)) {
                          // Esc limpa a lista sem fechar o grafo inteiro.
                          e.preventDefault();
                          e.stopPropagation();
                          setGraphListQuery('');
                          setGraphListType('all');
                          setGraphListExpandedId(null);
                          return;
                        }
                        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
                        const buttons = Array.from(e.currentTarget.querySelectorAll('[data-graph-list-node]'));
                        const idx = buttons.indexOf(document.activeElement);
                        if (idx < 0 || buttons.length === 0) return;
                        e.preventDefault();
                        const next = e.key === 'Home' ? 0
                          : e.key === 'End' ? buttons.length - 1
                          : Math.min(buttons.length - 1, Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1)));
                        buttons[next].focus();
                      };
                      return (
                    <details className="nb-graph-text-alt nb-graph-constellation no-print" onKeyDown={onListKeyDown}>
                      <summary aria-label={`Nós e relações. Lista textual do grafo: ${filteredNodes.length} nós e ${filteredEdges.length} relações`}>
                        <span className="nb-constellation__stars" aria-hidden="true"><i /><i /><i /></span>
                        <span className="nb-constellation__heading">
                          <strong>Nós e relações</strong>
                          <small>Lista textual do grafo</small>
                        </span>
                        <span className="nb-constellation__counts">{filteredNodes.length} {filteredNodes.length === 1 ? 'nó' : 'nós'} · {filteredEdges.length} {filteredEdges.length === 1 ? 'relação' : 'relações'}</span>
                        <span className="nb-constellation__chevron" aria-hidden="true">⌄</span>
                      </summary>
                      <div className="nb-constellation__toolbar">
                        <label className="nb-constellation__search">
                          <span>Buscar nó</span>
                          <input
                            type="search"
                            value={graphListQuery}
                            onChange={(e) => setGraphListQuery(e.target.value)}
                            placeholder="Nome ou código"
                            aria-label="Buscar nó por nome ou código"
                          />
                        </label>
                        <div className="nb-constellation__filters" role="group" aria-label="Filtrar por tipo de nó">
                          <button type="button" aria-pressed={graphListType === 'all'} onClick={() => setGraphListType('all')}>Todos</button>
                          {presentTypes.map((t) => (
                            <button key={t} type="button" aria-pressed={graphListType === t} onClick={() => setGraphListType(t)}>
                              {TYPE_LABELS[t] || t}
                            </button>
                          ))}
                        </div>
                        <label className="nb-constellation__sort">
                          <span>Ordenar</span>
                          <select value={graphListSort} onChange={(e) => setGraphListSort(e.target.value)} aria-label="Ordenar nós da lista">
                            <option value="connected">Mais conectados</option>
                            <option value="az">A–Z</option>
                          </select>
                        </label>
                        <p className="nb-constellation__result" aria-live="polite">
                          {listNodes.length} de {filteredNodes.length} {filteredNodes.length === 1 ? 'nó' : 'nós'}
                        </p>
                      </div>
                      {listNodes.length === 0 ? (
                        <div className="nb-constellation__empty">
                          <p>Nenhum nó encontrado com essa busca ou filtro.</p>
                          <button type="button" onClick={() => { setGraphListQuery(''); setGraphListType('all'); }}>Limpar busca e filtro</button>
                        </div>
                      ) : (
                      <ul className="nb-constellation__list" aria-label="Nós do grafo">
                        {listNodes.map((n) => {
                          const degree = degreeOf[n.id] || 0;
                          const neighbors = neighborsOf[n.id] || [];
                          const isSelected = !!(activeGraphNode && activeGraphNode.id === n.id);
                          const isNeighbor = !!(focalNodeId && focalNodeId !== n.id && connectedNodeIds.has(n.id));
                          const isExpanded = graphListExpandedId === n.id;
                          const typeLabel = TYPE_LABELS[n.type] || n.type;
                          const relationsText = neighbors.length
                            ? ` Conectado a ${neighbors.map((r) => r.node.title).join(', ')}.`
                            : ' Sem relações visíveis.';
                          return (
                          <li key={'txt-' + n.id} className={`nb-constellation__card${isSelected ? ' is-selected' : ''}${isNeighbor ? ' is-neighbor' : ''}`}>
                            <span className="nb-constellation__thread" aria-hidden="true" />
                            <button
                              type="button"
                              className="nb-constellation__node"
                              data-graph-list-node={n.id}
                              aria-current={isSelected ? 'true' : undefined}
                              aria-label={`${n.title}. ${typeLabel}. ${degree} ${degree === 1 ? 'conexão' : 'conexões'}.${relationsText} Abrir detalhes.`}
                              onClick={() => selectFromList(n, false)}
                              onMouseEnter={() => setHoveredGraphNodeId(n.id)}
                              onMouseLeave={() => setHoveredGraphNodeId(null)}
                              onFocus={() => setHoveredGraphNodeId(n.id)}
                              onBlur={() => setHoveredGraphNodeId(null)}
                            >
                              <span className="nb-constellation__dot" aria-hidden="true" style={{ background: n.color || '#8b7cf6', boxShadow: `0 0 10px ${n.color || '#8b7cf6'}` }} />
                              <span className="nb-constellation__node-text">
                                <strong>{n.title}</strong>
                                <small>{typeLabel}{n.subtitle || n.badge ? ` · ${n.subtitle || n.badge}` : ''} · {degree} {degree === 1 ? 'conexão' : 'conexões'}</small>
                              </span>
                            </button>
                            <button
                              type="button"
                              className="nb-constellation__expand"
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Recolher' : 'Ver'} relações de ${n.title}`}
                              onClick={() => setGraphListExpandedId(isExpanded ? null : n.id)}
                            >
                              Relações ({neighbors.length}) {isExpanded ? '⌃' : '⌄'}
                            </button>
                            {isExpanded && (
                              neighbors.length > 0 ? (
                              <ul className="nb-constellation__relations" aria-label={`Relações de ${n.title}`}>
                                {neighbors.map((r, i) => (
                                  <li key={`${n.id}-rel-${r.node.id}-${i}`}>
                                    <button type="button" onClick={() => selectFromList(r.node, true)}>
                                      <span aria-hidden="true">{r.direction === 'out' ? '→' : '←'}</span>
                                      {r.direction === 'out' ? ' Saindo para ' : ' Chegando de '}
                                      {TYPE_LABELS[r.node.type] || r.node.type}: {r.node.title}
                                    </button>
                                  </li>
                                ))}
                              </ul>
                              ) : <p className="nb-constellation__no-relations">Sem relações visíveis neste filtro.</p>
                            )}
                          </li>
                          );
                        })}
                      </ul>
                      )}
                      <p className="nb-constellation__hint">Alternativa ao desenho: selecionar um nó acende o mesmo nó e os vizinhos no grafo e abre os detalhes. Setas ↑/↓ navegam, Enter seleciona, Esc limpa busca e filtro.</p>
                    </details>
                      );
                    })()}
                      
                      {/* CANVAS DA REDE NEURAL (ILHA ESCURA DE FOCO + SHELL CLARO) — wrapper com margem 16px, toolbar, zoom dock, hint */}
                      <div className="nb-graph-canvas-wrapper">

                        <div 
                          className={`nb-graph-canvas relative overflow-hidden flex items-center justify-center ${
                            graphDraggingNodeId ? 'cursor-grabbing' : (isPanningGraph ? 'cursor-grabbing' : 'cursor-crosshair')
                          }`}
                        onMouseDown={(e) => {
                          // Controles do canvas nunca iniciam pan nem selecionam a raiz na soltura.
                          if (e.target && e.target.closest && e.target.closest('.nb-graph-commandbar, .nb-graph-zoom-dock, button, input, select, textarea, [role="tablist"]')) return;
                          // Botão direito abre o menu de contexto, não inicia pan.
                          // Só inicia pan se o clique foi no fundo (não em um nó — nós dão stopPropagation)
                          if (e.button === 2) return;
                          if (ctxMenu) setCtxMenu(null);
                          setIsPanningGraph(true);
                          setPanStartCoords({ x: e.clientX, y: e.clientY });
                        }}
                        onContextMenu={(e) => {
                          // Fundo vazio: menu próprio + posição convertida p/ viewBox
                          if (e.target && e.target.closest && e.target.closest('g[role="button"]')) return;
                          e.preventDefault();
                          setActiveGraphNode(nodes[0]);
                          let bgPos = null;
                          try {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const vbPt = window.nbClientToViewBox(svgElem.getBoundingClientRect(), e.clientX, e.clientY);
                              bgPos = window.nbClampNodePos(
                                Math.round((vbPt.x - graphPanOffset.x) / graphZoom),
                                Math.round((vbPt.y - graphPanOffset.y) / graphZoom)
                              );
                            }
                          } catch (_) { bgPos = null; }
                          openCtxMenu(null, e.clientX, e.clientY, bgPos);
                        }}
                        onMouseMove={(e) => {
                          // 1. Drag do Nó Selecionado (conversão viewBox correta)
                          if (graphDraggingNodeId) {
                            const svgElem = e.currentTarget.querySelector('svg');
                            if (svgElem) {
                              const vbPt = window.nbClientToViewBox(svgElem.getBoundingClientRect(), e.clientX, e.clientY);
                              // Inverso de translate(pan) scale(zoom) com origem 0,0
                              const adjusted = window.nbClampNodePos(
                                Math.round((vbPt.x - graphPanOffset.x) / graphZoom),
                                Math.round((vbPt.y - graphPanOffset.y) / graphZoom)
                              );

                              setGraphNodePositions(prev => ({
                                ...prev,
                                [graphDraggingNodeId]: adjusted
                              }));
                            }
                            return;
                          }

                          // 2. Pan do Canvas (convertido para unidades viewBox; delta letterbox-aware)
                          if (isPanningGraph) {
                            hasManualGraphInteractionRef.current = true;
                            const svgElem = e.currentTarget.querySelector('svg');
                            const rect = svgElem ? svgElem.getBoundingClientRect() : null;
                            const from = rect ? window.nbClientToViewBox(rect, panStartCoords.x, panStartCoords.y) : { x: panStartCoords.x, y: panStartCoords.y };
                            const to = rect ? window.nbClientToViewBox(rect, e.clientX, e.clientY) : { x: e.clientX, y: e.clientY };
                            const dx = to.x - from.x;
                            const dy = to.y - from.y;
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.clientX, y: e.clientY });
                            return;
                          }
                        }}
                        onMouseUp={(e) => {
                          if (e.target && e.target.closest && e.target.closest('.nb-graph-commandbar, .nb-graph-zoom-dock, button, input, select, textarea, [role="tablist"]')) {
                            setGraphDraggingNodeId(null);
                            setIsPanningGraph(false);
                            return;
                          }
                          // Clique no fundo vazio (sem arrasto) volta a seleção ao Núcleo.
                          // Press iniciado em nó tem stopPropagation no mousedown (graphDraggingNodeId setado) => ignora.
                          if (!graphDraggingNodeId && panStartCoords) {
                            const moved = Math.hypot(e.clientX - panStartCoords.x, e.clientY - panStartCoords.y);
                            if (moved < 5 && nodes[0]) setActiveGraphNode(nodes[0]);
                          }
                          if (graphDraggingNodeId && velocitiesRef.current) {
                            velocitiesRef.current[graphDraggingNodeId] = { vx: 0, vy: 0 };
                            // Re-aquece a física: os vizinhos relaxam elasticamente
                            // após o arrasto em vez de congelar no meio do movimento.
                            alphaRef.current = Math.max(alphaRef.current, 0.35);
                          }
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onMouseLeave={() => {
                          if (graphDraggingNodeId && velocitiesRef.current) {
                            velocitiesRef.current[graphDraggingNodeId] = { vx: 0, vy: 0 };
                            alphaRef.current = Math.max(alphaRef.current, 0.35);
                          }
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                        onWheel={(e) => {
                          if (e.target && e.target.closest && e.target.closest('.nb-graph-commandbar, .nb-graph-zoom-dock, button, input, select, textarea, [role="tablist"]')) return;
                          hasManualGraphInteractionRef.current = true;
                          // Sem preventDefault: handler React é passivo no Chrome; overlay fixed já bloqueia scroll da página
                          // Zoom ancorado no cursor (Task 6): o ponto do grafo sob o ponteiro
                          // permanece fixo — nbZoomAtCursor compensa o pan pelo novo zoom.
                          const svgElem = e.currentTarget.querySelector('svg');
                          const rect = svgElem ? svgElem.getBoundingClientRect() : null;
                          const rawPointer = rect ? window.nbClientToViewBox(rect, e.clientX, e.clientY) : null;
                          const pointer = (rawPointer && Number.isFinite(rawPointer.x) && Number.isFinite(rawPointer.y))
                            ? rawPointer
                            : { x: NB_GRAPH_VB.w / 2, y: NB_GRAPH_VB.h / 2 };
                          const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
                          const next = window.nbZoomAtCursor({ zoom: graphZoom, pan: graphPanOffset }, pointer, factor);
                          setGraphZoom(next.zoom);
                          setGraphPanOffset(next.pan);
                        }}
                        onTouchStart={(e) => {
                          if (e.target && e.target.closest && e.target.closest('.nb-graph-commandbar, .nb-graph-zoom-dock, button, input, select, textarea, [role="tablist"]')) return;
                          if (e.touches.length === 1) {
                            setIsPanningGraph(true);
                            setPanStartCoords({ x: e.touches[0].clientX, y: e.touches[0].clientY });
                          }
                        }}
                        onTouchMove={(e) => {
                          // 1. Drag de nó no touch (mesmo caminho do mouse: viewBox + inversa do viewport + clamp)
                          if (graphDraggingNodeId) {
                            try {
                              const t = e.touches[0];
                              const svgElem = e.currentTarget.querySelector('svg');
                              if (svgElem && t) {
                                const vbPt = window.nbClientToViewBox(svgElem.getBoundingClientRect(), t.clientX, t.clientY);
                                const adjusted = window.nbClampNodePos(
                                  Math.round((vbPt.x - graphPanOffset.x) / graphZoom),
                                  Math.round((vbPt.y - graphPanOffset.y) / graphZoom)
                                );
                                setGraphNodePositions(prev => ({
                                  ...prev,
                                  [graphDraggingNodeId]: adjusted
                                }));
                              }
                            } catch (_) {}
                            return;
                          }
                          if (e.touches.length === 1 && isPanningGraph && !graphDraggingNodeId) {
                            hasManualGraphInteractionRef.current = true;
                            const svgElem = e.currentTarget.querySelector('svg');
                            const rect = svgElem ? svgElem.getBoundingClientRect() : null;
                            const from = rect ? window.nbClientToViewBox(rect, panStartCoords.x, panStartCoords.y) : { x: panStartCoords.x, y: panStartCoords.y };
                            const to = rect ? window.nbClientToViewBox(rect, e.touches[0].clientX, e.touches[0].clientY) : { x: e.touches[0].clientX, y: e.touches[0].clientY };
                            const dx = to.x - from.x;
                            const dy = to.y - from.y;
                            setGraphPanOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
                            setPanStartCoords({ x: e.touches[0].clientX, y: e.touches[0].clientY });
                          }
                        }}
                        onTouchEnd={(e) => {
                          if (e.target && e.target.closest && e.target.closest('.nb-graph-commandbar, .nb-graph-zoom-dock, button, input, select, textarea, [role="tablist"]')) {
                            setGraphDraggingNodeId(null);
                            setIsPanningGraph(false);
                            return;
                          }
                          // Tap no fundo vazio (sem arrasto) volta a seleção ao Núcleo
                          try {
                            const t = e.changedTouches && e.changedTouches[0];
                            if (t && !graphDraggingNodeId && panStartCoords && nodes[0]) {
                              const moved = Math.hypot(t.clientX - panStartCoords.x, t.clientY - panStartCoords.y);
                              if (moved < 8) setActiveGraphNode(nodes[0]);
                            }
                          } catch (err) { /* mantém seleção atual */ }
                          setGraphDraggingNodeId(null);
                          setIsPanningGraph(false);
                        }}
                      >
                        
                        <div
                          id="graph-canvas-panel"
                          role="tabpanel"
                          aria-labelledby={'graph-filter-tab-' + graphFilterType}
                          className="nb-graph-tabpanel"
                        >
                        {/* Grafo 3D (prévia): WebGL sobre os mesmos dados.
                            O SVG 2D continua montado (oculto no 3D) para
                            impressão/exportação seguirem funcionando. */}
                        {graphMode === '3d' && typeof window.Graph3D === 'function' && (
                          <window.Graph3D
                            nodes={graph3dNodes}
                            edges={filteredEdges}
                            positions={graphNodePositions}
                            radii={graphNodeRadii}
                            selectedId={selectedNodeData ? selectedNodeData.id : null}
                            hoveredId={hoveredGraphNodeId}
                            focalId={focalNodeId}
                            connectedIds={connectedNodeIds}
                            searchedIds={searchedNodeIds}
                            searchActive={!!graphSearchQuery}
                            motionOk={graphMotionOk}
                            resetNonce={graph3dResetNonce}
                            zoomNonce={graph3dZoomNonce}
                            zoomDirection={graph3dZoomDirection}
                            onSelect={(n) => { setActiveGraphNode(n); setIsMobileDetailsOpen(true); }}
                            onHover={setHoveredGraphNodeId}
                            onUnsupported={handleGraph3dUnsupported}
                          />
                        )}
                        {/* SVG Canvas: fundo estático + viewport interno com pan/zoom.
                            O tabpanel contém apenas a visualização filtrada; a
                            commandbar fica fora dessa relação ARIA, embora continue
                            visualmente ancorada sobre o canvas. */}
                        <svg
                          id="graph-canvas"
                          viewBox="0 0 900 560"
                          className="w-full h-full select-none"
                          style={graphMode === '3d' ? { display: 'none' } : undefined}
                          aria-hidden={graphMode === '3d' ? 'true' : undefined}
                        >
                          <defs>
                            {/* Grade pontilhada sutil sobre canvas escuro (Task 6: 0.08 — mais discreta) */}
                            <pattern id="modern-dot-grid" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
                              <circle cx="14" cy="14" r="1.1" fill="#38bdf8" fillOpacity="0.08" />
                            </pattern>

                            {/* Gradientes Lineares Dinâmicos dos Axônios */}
                            <linearGradient id="grad-root-bncc1" x1="0%" y1="100%" x2="0%" y2="0%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#1c9cf0" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-bncc2" x1="100%" y1="50%" x2="0%" y2="50%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#1c9cf0" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-maker" x1="0%" y1="50%" x2="100%" y2="50%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#f7b928" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-root-dua" x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor="#1c9cf0" stopOpacity="0.95" />
                              <stop offset="100%" stopColor="#00b87a" stopOpacity="0.95" />
                            </linearGradient>

                            <linearGradient id="grad-cross" x1="50%" y1="0%" x2="50%" y2="100%">
                              <stop offset="0%" stopColor="#f7b928" stopOpacity="0.85" />
                              <stop offset="100%" stopColor="#00b87a" stopOpacity="0.95" />
                            </linearGradient>

                            {/* Gradientes das arestas de notas (uma nota = um gradiente, dedup por id) */}
                            {(() => {
                              const STATIC_IDS = new Set(['grad-root-bncc1', 'grad-root-bncc2', 'grad-root-maker', 'grad-root-dua', 'grad-cross']);
                              const seenGrad = new Set();
                              return filteredEdges
                                .filter((e) => e.gradientId && !STATIC_IDS.has(e.gradientId))
                                .filter((e) => {
                                  if (seenGrad.has(e.gradientId)) return false;
                                  seenGrad.add(e.gradientId);
                                  return true;
                                })
                                .map((e) => {
                                  const sBase = nodes.find((n) => n.id === e.source);
                                  const tBase = nodes.find((n) => n.id === e.target);
                                  if (!sBase || !tBase) return null;
                                  const s = graphNodePositions[sBase.id] || { x: sBase.x, y: sBase.y };
                                  const t = graphNodePositions[tBase.id] || { x: tBase.x, y: tBase.y };
                                  // Task 6: gradiente da aresta vai do tom do nó de ORIGEM para o tom
                                  // do alvo — nas cruzadas: nota→BNCC (azul), conceito↔conceito (roxo),
                                  // plano→metodologia (âmbar). Demais arestas seguem e.color nas duas pontas.
                                  const CROSS_TARGET_TONE = { 'note-bncc': '#1c9cf0', 'concept-mesh': '#8b5cf6', 'plan-method': '#f7b928' };
                                  const endTone = CROSS_TARGET_TONE[e.type] || e.color;
                                  return (
                                    <linearGradient key={e.gradientId} id={e.gradientId} gradientUnits="userSpaceOnUse" x1={s.x} y1={s.y} x2={t.x} y2={t.y}>
                                      <stop offset="0%" stopColor={e.color} stopOpacity="0.95" />
                                      <stop offset="100%" stopColor={endTone} stopOpacity="0.95" />
                                    </linearGradient>
                                  );
                                });
                            })()}

                            {/* Recorte do canvas. O <svg> tem viewBox 900x560 com o
                                preserveAspectRatio padrão (xMidYMid meet): a área do viewBox
                                é encaixada dentro da caixa do elemento e sobram faixas
                                (letterbox) entre as duas. O overflow: hidden do <svg> recorta
                                apenas na caixa do elemento, então com zoom/pan o conteúdo era
                                pintado nessas faixas — sobre o papel claro e fora da ilha
                                escura do grafo. Este clip prende o viewport de pan/zoom
                                exatamente à área do viewBox (mesmo raio do fundo, rx=12). */}
                            <clipPath id="graph-canvas-clip">
                              <rect x="0" y="0" width="900" height="560" rx="12" />
                            </clipPath>
                          </defs>

                          {/* Fundo canvas escuro (ilha de foco) + grade + margem */}
                          <rect width="100%" height="100%" fill="#141519" className="graph-bg-base nb-graph-bg pointer-events-none" />

                          {/* Viewport pan/zoom: só nós e arestas transformam, fundo fica fixo.
                              O recorte mora num <g> SEM transform: o clip-path é aplicado no
                              sistema de coordenadas do próprio elemento, então pôr o clip no
                              mesmo <g> do pan/zoom escalava o recorte junto com o grafo (com
                              scale(2.2) o clip virava 2,2x o canvas e não recortava nada).
                              Aqui o recorte fica no espaço do viewBox — as faixas do letterbox
                              (papel claro, fora da ilha escura) deixam de receber conteúdo. */}
                          <g className="graph-viewport-clip" clipPath="url(#graph-canvas-clip)">
                          <g
                            className="graph-viewport"
                            transform={`translate(${graphPanOffset.x}, ${graphPanOffset.y}) scale(${graphZoom})`}
                          >
                          {/* 1. Conexões em traço único (minimalista) */}
                          <g className="neural-axons">
                            {filteredEdges.map((edge, edgeIdx) => {
                              const sBase = nodes.find(n => n.id === edge.source);
                              const tBase = nodes.find(n => n.id === edge.target);
                              if (!sBase || !tBase) return null;

                              const s = graphNodePositions[sBase.id] || { x: sBase.x, y: sBase.y };
                              const t = graphNodePositions[tBase.id] || { x: tBase.x, y: tBase.y };

                              const isHighlighted = selectedNodeData && (selectedNodeData.id === tBase.id || selectedNodeData.id === sBase.id);
                              const isEdgeFocal = focalNodeId ? (edge.source === focalNodeId || edge.target === focalNodeId) : false;
                              const isEdgeDimmed = focalNodeId ? !isEdgeFocal : false;
                              
                              const dx = t.x - s.x;
                              const dy = t.y - s.y;
                              const len = Math.hypot(dx, dy) || 1;
                              const nx = -dy / len;
                              const ny = dx / len;
                              const curve = edge.curvature || 0;
                              const cx = (s.x + t.x) / 2 + nx * curve;
                              const cy = (s.y + t.y) / 2 + ny * curve;
                              
                              const pathD = curve !== 0 
                                ? `M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}`
                                : `M ${s.x} ${s.y} L ${t.x} ${t.y}`;

                              const strokeColor = (isEdgeFocal || isHighlighted) ? edge.color : '#9aa0aa';
                              // Arestas finas (Obsidian, Task 4): base 0.18, realce de seleção/foco 0.85,
                              // esmaecida 0.10 — via nbEdgeOpacity (graph-display.js); fallback preserva a
                              // cadeia antiga se o script não carregar
                              const effStrokeOpacity = (typeof window.nbEdgeOpacity === 'function') ? window.nbEdgeOpacity({ isFocal: isEdgeFocal, isDimmed: isEdgeDimmed, isHighlighted }) : (isEdgeFocal ? 0.85 : (isEdgeDimmed ? 0.12 : (isHighlighted ? 0.85 : 0.25)));
                              const effStrokeWidth = (isEdgeFocal || isHighlighted) ? 1.4 : 0.8;

                              return (
                                <g key={edge.id} className="axon-branch">
                                  <path
                                    id={`axon-${edge.id}`}
                                    d={pathD}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeOpacity={effStrokeOpacity}
                                    strokeWidth={effStrokeWidth}
                                    strokeDasharray={['cross', 'plan-method'].includes(edge.type) ? '6 4' : undefined}
                                    strokeLinecap="round"
                                    className={`nb-edge ${isHighlighted || isEdgeFocal ? 'syn-edge-active' : ''}`}
                                    style={(isHighlighted || isEdgeFocal) ? { color: edge.color, transition: 'stroke-opacity 0.2s ease' } : { transition: 'stroke-opacity 0.2s ease' }}
                                  />
                                </g>
                              );
                            })}
                          </g>

                          {/* Sinapses: sinais luminosos viajando pelas arestas (SMIL,
                              sem re-render JS). Teto de pulsos simultâneos com as
                              arestas do foco primeiro; repouso discreto, foco forte.
                              Desligado com prefers-reduced-motion ou aba oculta. */}
                          <g id="synapse-layer" className="nb-synapse-layer" aria-hidden="true">
                            {graphMotionOk && (() => {
                              const MAX_PULSES = 24;
                              const scored = filteredEdges.map((edge) => {
                                const sBase = nodes.find((n) => n.id === edge.source);
                                const tBase = nodes.find((n) => n.id === edge.target);
                                if (!sBase || !tBase) return null;
                                const focal = focalNodeId && (edge.source === focalNodeId || edge.target === focalNodeId);
                                return { edge, sBase, tBase, focal: !!focal };
                              }).filter(Boolean)
                                .sort((a, b) => Number(b.focal) - Number(a.focal))
                                .slice(0, MAX_PULSES);
                              return scored.map(({ edge, sBase, tBase, focal }) => {
                                const s = graphNodePositions[sBase.id] || { x: sBase.x, y: sBase.y };
                                const t = graphNodePositions[tBase.id] || { x: tBase.x, y: tBase.y };
                                const dx = t.x - s.x; const dy = t.y - s.y;
                                const len = Math.hypot(dx, dy) || 1;
                                const curve = edge.curvature || 0;
                                const cx = (s.x + t.x) / 2 + (-dy / len) * curve;
                                const cy = (s.y + t.y) / 2 + (dx / len) * curve;
                                const pathD = curve !== 0 ? `M ${s.x} ${s.y} Q ${cx} ${cy} ${t.x} ${t.y}` : `M ${s.x} ${s.y} L ${t.x} ${t.y}`;
                                const hash = String(edge.id).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
                                const dur = (2.6 / Math.max(edge.pulseSpeed || 1.6, 0.6)).toFixed(2);
                                const begin = `-${((hash % 100) / 100 * Number(dur)).toFixed(2)}s`;
                                const color = edge.color || '#8b7cf6';
                                return (
                                  <g key={`syn-${edge.id}`} className={`nb-synapse-pulse${focal ? ' is-focal' : ''}`} style={{ color }}>
                                    <circle className="nb-synapse-glow" r={focal ? 5.5 : 4} fill={color}>
                                      <animateMotion dur={`${dur}s`} begin={begin} repeatCount="indefinite" path={pathD} />
                                    </circle>
                                    <circle className="nb-synapse-core" r={focal ? 2.2 : 1.6} fill="#ffffff">
                                      <animateMotion dur={`${dur}s`} begin={begin} repeatCount="indefinite" path={pathD} />
                                    </circle>
                                  </g>
                                );
                              });
                            })()}
                          </g>

                          {/* 2. Nós Satélites: discos coloridos por tipo + rótulos híbridos sob demanda */}
                          <g className="dendrite-nodes">
                            {filteredNodes.filter(n => n.type !== 'root').map((n) => {
                              const isSelected = selectedNodeData && selectedNodeData.id === n.id;
                              const pos = graphNodePositions[n.id] || { x: n.x, y: n.y };
                              // Disco por grau de conexão (graph-display.js): mais conectado, maior
                              const r = graphNodeRadii[n.id] || 8;
                              const isHovered = hoveredGraphNodeId === n.id;

                              // Efeitos Obsidian: foco na vizinhança conectada e filtro de busca
                              const isNodeFocal = focalNodeId === n.id;
                              const isNodeConnected = connectedNodeIds.has(n.id);
                              const isNodeDimmed = focalNodeId ? !isNodeConnected : false;
                              const isSearchMatched = graphSearchQuery ? searchedNodeIds.has(n.id) : true;
                              const isSearchDimmed = graphSearchQuery ? !isSearchMatched : false;
                              const nodeOpacity = (isNodeDimmed || isSearchDimmed) ? 0.22 : 1.0;

                              // Rótulo híbrido (sempre no DOM, display alternado — ruling R4):
                              // a visibilidade por zoom/prioridade vem de getNodeLabelState
                              // (fonte única) e o passe anti-colisão pode ocultar de vez.
                              const labelState = getNodeLabelState(n);
                              const isLabelVisible = labelState.visible && !isLabelHiddenByOverlap(n.id);
                              const labelText = labelState.text;

                              return (
                                <g
                                  key={n.id}
                                  transform={`translate(${pos.x}, ${pos.y})`}
                                  style={{ opacity: nodeOpacity, transition: 'opacity 0.2s ease' }}
                                  onMouseEnter={() => setHoveredGraphNodeId(n.id)}
                                  onMouseLeave={() => setHoveredGraphNodeId(null)}
                                  onMouseDown={(e) => {
                                    if (e.button === 2) return; // botão direito abre menu, não arrasta
                                    e.stopPropagation();
                                    if (ctxMenu) setCtxMenu(null);
                                    setGraphDraggingNodeId(n.id);
                                    setActiveGraphNode(n);
                                  }}
                                  onTouchStart={(e) => {
                                    e.stopPropagation();
                                    if (ctxMenu) setCtxMenu(null);
                                    setGraphDraggingNodeId(n.id);
                                    setActiveGraphNode(n);
                                  }}
                                  onClick={(e) => { e.stopPropagation(); setActiveGraphNode(n); setIsMobileDetailsOpen(true); }}
                                  onContextMenu={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    openCtxMenu(n, e.clientX, e.clientY, null);
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  aria-haspopup="menu"
                                  aria-label={`${n.title} — ${n.subtitle || n.badge || n.type}`}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      setActiveGraphNode(n);
                                      setIsMobileDetailsOpen(true);
                                    }
                                  }}
                                  className="cursor-grab active:cursor-grabbing group nb-node"
                                >
                                  <title>{n.title}</title>

                                  {/* (1) Alvo de hit: área generosa de mouse sem poluir o disco */}
                                  <circle r={r + 10} fill="transparent" />

                                  {/* (2) Anel de busca neon (preservado p/ e2e) */}
                                  {graphSearchQuery && isSearchMatched && (
                                    <circle
                                      r={r + 9}
                                      fill="none"
                                      stroke="#10b981"
                                      strokeWidth="2.5"
                                      strokeDasharray="4 2"
                                    />
                                  )}

                                  {/* (3) Halo de seleção, foco de vizinhança ou hover */}
                                  {(isSelected || isNodeFocal || isHovered) && (
                                    <circle
                                      className="syn-halo"
                                      r={r + 6}
                                      fill="none"
                                      stroke={n.color}
                                      strokeWidth="2.5"
                                    />
                                  )}

                                  {graphMotionOk && (
                                    <circle className="nb-node-receive" r={r + 3} fill="none" stroke={n.color} strokeWidth="1.5" style={{ animationDelay: `${(String(n.id).split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 24) / 10}s` }} />
                                  )}
                                  {/* (4) Disco do nó: cor por tipo, sem ícone/membrana/pílula.
                                      graph-node-disk marca o disco p/ o piso de legibilidade no papel (Task 8) */}
                                  <circle
                                    className="graph-node-disk"
                                    r={r}
                                    fill={n.color}
                                    stroke="rgba(255,255,255,0.14)"
                                    strokeWidth="1"
                                  />

                                  {/* Rótulo híbrido sob demanda (no DOM p/ o print forçar visível) */}
                                  <g
                                    className="nb-graph-label"
                                    transform={`translate(0, ${r + 4}) scale(${1 / Math.max(graphZoom, 0.4)})`}
                                    style={{ display: isLabelVisible ? undefined : 'none', opacity: (typeof window.nbLabelOpacity === 'function') ? window.nbLabelOpacity({ isHovered, isSelected, isFocalConnected: isNodeConnected && !!focalNodeId }, graphZoom, graphNodeDegrees[n.id] || 0) : 1, transition: 'opacity 0.25s ease' }}
                                  >
                                    <text
                                      y="11"
                                      textAnchor="middle"
                                      fontSize="11"
                                      fontWeight="500"
                                      fill="#c9ccd3"
                                      data-label="1"
                                      stroke="#141519"
                                      strokeWidth="2.5"
                                      paintOrder="stroke"
                                      pointerEvents="none"
                                    >
                                      {labelText}
                                    </text>
                                  </g>
                                </g>
                              );
                            })}
                          </g>

                          {/* 3. Soma Cerebral Central da Turma (disco raiz + rótulo híbrido) */}
                          {nodes[0] && (() => {
                            const posRoot = graphNodePositions[nodes[0].id] || { x: nodes[0].x, y: nodes[0].y };
                            const isSelected = selectedNodeData && selectedNodeData.id === nodes[0].id;
                            // Disco raiz fixo (graph-display.js) + hover para halo/rótulo
                            const rootRadius = graphNodeRadii[nodes[0].id] || ((typeof window !== 'undefined' && window.ROOT_RADIUS) || 24);
                            const isRootHovered = hoveredGraphNodeId === nodes[0].id;

                            // Efeitos Obsidian no nó raiz
                            const isRootFocal = focalNodeId === nodes[0].id;
                            const isRootConnected = connectedNodeIds.has(nodes[0].id);
                            const isRootDimmed = focalNodeId ? !isRootConnected : false;
                            const isRootSearchMatched = graphSearchQuery ? searchedNodeIds.has(nodes[0].id) : true;
                            const isRootSearchDimmed = graphSearchQuery ? !isRootSearchMatched : false;
                            const rootOpacity = (isRootDimmed || isRootSearchDimmed) ? 0.25 : 1.0;

                            // Rótulo híbrido da raiz (Task 6): isRoot fixa a visibilidade em
                            // QUALQUER zoom — a Soma Cerebral é sempre identificável.
                            // A raiz tem a MAIOR prioridade no passe anti-colisão.
                            const rootLabelState = getNodeLabelState(nodes[0]);
                            const isRootLabelVisible = rootLabelState.visible && !isLabelHiddenByOverlap(nodes[0].id);
                            const rootLabelText = rootLabelState.text;

                            return (
                              <g
                                transform={`translate(${posRoot.x}, ${posRoot.y})`}
                                style={{ opacity: rootOpacity, transition: 'opacity 0.2s ease' }}
                                onMouseEnter={() => setHoveredGraphNodeId(nodes[0].id)}
                                onMouseLeave={() => setHoveredGraphNodeId(null)}
                                onMouseDown={(e) => {
                                  if (e.button === 2) return; // botão direito abre menu, não arrasta
                                  e.stopPropagation();
                                  if (ctxMenu) setCtxMenu(null);
                                  setGraphDraggingNodeId(nodes[0].id);
                                  setActiveGraphNode(nodes[0]);
                                }}
                                onTouchStart={(e) => {
                                  e.stopPropagation();
                                  if (ctxMenu) setCtxMenu(null);
                                  setGraphDraggingNodeId(nodes[0].id);
                                  setActiveGraphNode(nodes[0]);
                                }}
                                onClick={(e) => { e.stopPropagation(); setActiveGraphNode(nodes[0]); setIsMobileDetailsOpen(true); }}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  openCtxMenu(nodes[0], e.clientX, e.clientY, null);
                                }}
                                role="button"
                                tabIndex={0}
                                aria-haspopup="menu"
                                aria-label={`${nodes[0].title} — núcleo da turma`}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setActiveGraphNode(nodes[0]);
                                    setIsMobileDetailsOpen(true);
                                  }
                                }}
                                className="cursor-grab active:cursor-grabbing group nb-node"
                              >
                                <title>{nodes[0].title}</title>

                                {/* (1) Alvo de hit da raiz: área generosa de mouse */}
                                <circle r={rootRadius + 12} fill="transparent" />

                                {/* (2) Anel de busca neon no Núcleo (preservado) */}
                                {graphSearchQuery && isRootSearchMatched && (
                                  <circle
                                    r={rootRadius + 9}
                                    fill="none"
                                    stroke="#10b981"
                                    strokeWidth="2.5"
                                    strokeDasharray="4 2"
                                  />
                                )}

                                {/* (3) Halo de seleção, foco de vizinhança ou hover */}
                                {(isSelected || isRootFocal || isRootHovered) && (
                                  <circle
                                    className="syn-halo"
                                    r={rootRadius + 6}
                                    fill="none"
                                    stroke="#1565c0"
                                    strokeWidth="2.5"
                                  />
                                )}

                                {graphMotionOk && (
                                  <circle className="nb-node-receive" r={rootRadius + 3} fill="none" stroke="#4da3ff" strokeWidth="1.5" />
                                )}
                                {/* (4) Disco da raiz: sem ícone, textos internos ou pílula inferior.
                                    graph-node-disk marca o disco p/ o piso de legibilidade no papel (Task 8) */}
                                <circle
                                  className="graph-node-disk"
                                  r={rootRadius}
                                  fill="#1565c0"
                                  stroke="rgba(255,255,255,0.25)"
                                  strokeWidth="1"
                                />

                                {/* Rótulo híbrido da raiz (no DOM p/ o print forçar visível) */}
                                <g
                                  className="nb-graph-label"
                                  transform={`translate(0, ${rootRadius + 4}) scale(${1 / Math.max(graphZoom, 0.4)})`}
                                  style={{ display: isRootLabelVisible ? undefined : 'none' }}
                                >
                                  <text
                                    y="11"
                                    textAnchor="middle"
                                    fontSize="11"
                                    fontWeight="500"
                                    fill="#c9ccd3"
                                    data-label="1"
                                    stroke="#141519"
                                    strokeWidth="2.5"
                                    paintOrder="stroke"
                                    pointerEvents="none"
                                  >
                                    {rootLabelText}
                                  </text>
                                </g>
                              </g>
                            );
                          })()}
                          </g>{/* /graph-viewport */}
                          </g>{/* /graph-viewport-clip */}
                        </svg>
                        </div>{/* /graph-canvas-panel */}

                        <div
                          className={`nb-graph-commandbar ${isGraphControlsOpen ? 'is-open' : 'is-collapsed'}`}
                          onMouseDown={(e) => e.stopPropagation()}
                          onContextMenu={(e) => e.stopPropagation()}
                        >
                        {/* TOOLBAR FLUTUANTE (Stitch v3): pílula no topo-esquerdo do canvas.
                            Busca + centralizar + reorganizar + física + tela cheia + menu
                            Exportar (SVG / Imprimir / PDF / Relatório).
                            Fica DENTRO de .nb-graph-canvas (o container com overflow:hidden):
                            o menu abre para a direita e nunca invade a sidebar, e o export de
                            SVG encontra o <svg> do grafo por closest('.nb-graph-canvas'). */}
                        <button
                          type="button"
                          className="nb-graph-controls-toggle"
                          aria-expanded={isGraphControlsOpen}
                          aria-label={isGraphControlsOpen ? 'Recolher controles do grafo' : 'Abrir controles do grafo'}
                          title="Controles do grafo"
                          onClick={() => setIsGraphControlsOpen((v) => !v)}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="sliders-horizontal" />
                          <span>Controles</span>
                          <span aria-hidden="true" className="app-icon" data-icon={isGraphControlsOpen ? 'caret-up' : 'caret-down'} />
                        </button>
                        {isGraphControlsOpen && (
                        <div
                          className="nb-graph-toolbar"
                          onMouseDown={(e) => e.stopPropagation()}
                          onContextMenu={(e) => e.stopPropagation()}
                        >
                          {/* 1. Busca em tempo real (Obsidian Search) — largura fixa em
                              .nb-graph-search: as utilitárias w-28/sm:w-36/focus:w-44 não
                              existem no tailwind.css pré-compilado e viram no-op silencioso. */}
                          <div className="nb-graph-toolbar__search nb-graph-commandbar__search relative flex items-center">
                            <span aria-hidden="true" className="app-icon absolute left-2.5 pointer-events-none" data-icon="magnifying-glass" />
                            <input
                              type="text"
                              placeholder="Buscar nó..."
                              value={graphSearchQuery}
                              onChange={(e) => setGraphSearchQuery(e.target.value)}
                              className="nb-graph-search h-8 rounded-full bg-slate-900/90 border border-white/15 text-slate-200 text-xs placeholder:text-slate-500 focus:border-primary transition-all outline-none"
                              title="Pesquisar nós por código BNCC, título ou conteúdo"
                              aria-label="Buscar no grafo"
                            />
                            {graphSearchQuery && (
                              <button
                                onClick={() => setGraphSearchQuery('')}
                                className="absolute right-2 text-slate-400 hover:text-white text-xs cursor-pointer"
                                aria-label="Limpar termo da busca"
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          <GraphFilterPills
                            activeFilter={graphFilterType}
                            onFilterChange={setGraphFilterType}
                            className="nb-graph-commandbar__filters"
                            counts={{
                              all: nodes.length,
                              bncc: nodes.filter((n) => n.type === 'bncc').length,
                              dua: nodes.filter((n) => n.type === 'dua').length,
                              methodology: nodes.filter((n) => n.type === 'methodology').length,
                              notes: nodes.filter((n) => n.type === 'note' || n.type === 'subnote' || n.type === 'concept').length
                            }}
                          />

                          {/* Alternador 2D/3D (prévia): escolha lembrada no navegador */}
                          <div className="nb-graph-mode-toggle" role="group" aria-label="Modo de visualização do grafo">
                            <button
                              type="button"
                              className={graphMode === '2d' ? 'is-active' : ''}
                              aria-pressed={graphMode === '2d'}
                              title="Visão 2D"
                              onClick={() => switchGraphMode('2d')}
                            >
                              2D
                            </button>
                            <button
                              type="button"
                              className={graphMode === '3d' ? 'is-active' : ''}
                              aria-pressed={graphMode === '3d'}
                              title="Visão 3D — arraste para girar a rede"
                              onClick={() => switchGraphMode('3d')}
                            >
                              3D
                            </button>
                          </div>

                          {/* 2. Centralizar visão sem alterar o enquadramento manual */}
                          <button
                            onClick={() => {
                              if (graphMode === '3d') { setGraph3dResetNonce((v) => v + 1); return; }
                              hasManualGraphInteractionRef.current = true; setGraphZoom(1.0); setGraphPanOffset({ x: 0, y: 0 });
                            }}
                            className="nb-graph-toolbar-btn nb-graph-toolbar-btn--optional"
                            title="Centralizar visão"
                            aria-label="Centralizar visão"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="crosshair" />
                          </button>

                          <button
                            onClick={() => {
                              if (graphMode === '3d') { setGraph3dResetNonce((v) => v + 1); return; }
                              hasManualGraphInteractionRef.current = false; fitGraphToVisibleNodes();
                            }}
                            className="nb-graph-toolbar-btn nb-graph-toolbar-btn--fit"
                            title="Ajustar à rede"
                            aria-label="Ajustar à rede"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="crosshair" />
                            <span>Ajustar rede</span>
                          </button>

                          {/* 3. Reorganizar (Task 3): redistribui todos os nós visíveis na espiral
                              áurea, reseta o alpha e incrementa o nonce para re-armar a física. */}
                          <button
                            onClick={() => { hasManualGraphInteractionRef.current = true; const ids = (nbGraphData.filteredNodes || []).map(n => n.id); setGraphNodePositions(window.nbSpreadPositions(ids)); alphaRef.current = ALPHA_START; setGraphRelayoutNonce((v) => v + 1); }}
                            className="nb-graph-toolbar-btn nb-graph-toolbar-btn--optional"
                            title="Reorganizar o grafo"
                            aria-label="Reorganizar o grafo"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="shuffle" />
                          </button>

                          {/* 4. Ajustar física (modal v2) */}
                          <button
                            onClick={() => setIsPhysicsModalOpen(true)}
                            className="nb-graph-toolbar-btn nb-graph-toolbar-btn--optional"
                            title="Ajustar física"
                            aria-label="Ajustar física"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="settings" />
                          </button>

                          {/* 5. Alternar modo tela cheia */}
                          <button
                            onClick={() => setIsGraphFullscreen((v) => !v)}
                            className="nb-graph-toolbar-btn nb-graph-toolbar-btn--optional"
                            title={isGraphFullscreen ? 'Restaurar tamanho da janela' : 'Modo tela cheia imersiva'}
                            aria-label="Alternar tela cheia"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon={isGraphFullscreen ? 'fullscreen_exit' : 'fullscreen'} />
                          </button>

                          {/* 6. Mais opções no mobile: ações de menor frequência saem do canvas. */}
                          <div className="nb-graph-more">
                            <window.Dropdown
                              open={isMoreMenuOpen}
                              onToggle={() => setIsMoreMenuOpen((v) => !v)}
                              onClose={() => setIsMoreMenuOpen(false)}
                              menuLabel="Mais opções do grafo"
                              menuClassName="nb-graph-export-menu nb-graph-more-menu"
                              renderTrigger={({ ref, expanded, toggle }) => (
                                <button
                                  ref={ref}
                                  onClick={toggle}
                                  className={`nb-graph-toolbar-btn nb-graph-more${expanded ? ' is-active' : ''}`}
                                  title="Mais opções"
                                  aria-label="Mais opções"
                                  aria-haspopup="listbox"
                                  aria-expanded={expanded}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="settings" />
                                  <span>Mais</span>
                                </button>
                              )}
                            >
                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => {
                                  hasManualGraphInteractionRef.current = true;
                                  setGraphZoom(1.0);
                                  setGraphPanOffset({ x: 0, y: 0 });
                                  setIsMoreMenuOpen(false);
                                }}
                                className="nb-graph-export-menu__item"
                                aria-label="Centralizar visão"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="crosshair" />
                                <span>Centralizar</span>
                              </button>
                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => {
                                  const ids = (nbGraphData.filteredNodes || []).map(n => n.id);
                                  hasManualGraphInteractionRef.current = true;
                                  setGraphNodePositions(window.nbSpreadPositions(ids));
                                  alphaRef.current = ALPHA_START;
                                  setGraphRelayoutNonce((v) => v + 1);
                                  setIsMoreMenuOpen(false);
                                }}
                                className="nb-graph-export-menu__item"
                                aria-label="Reorganizar o grafo"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="shuffle" />
                                <span>Reorganizar</span>
                              </button>
                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => { setIsPhysicsModalOpen(true); setIsMoreMenuOpen(false); }}
                                className="nb-graph-export-menu__item"
                                aria-label="Ajustar física"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="settings" />
                                <span>Física</span>
                              </button>
                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => { setIsGraphFullscreen((v) => !v); setIsMoreMenuOpen(false); }}
                                className="nb-graph-export-menu__item"
                                aria-label="Alternar tela cheia"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon={isGraphFullscreen ? 'fullscreen_exit' : 'fullscreen'} />
                                <span>{isGraphFullscreen ? 'Tamanho normal' : 'Tela cheia'}</span>
                              </button>
                            </window.Dropdown>
                          </div>

                          {/* 7. Exportar: menu único (SVG / Imprimir / PDF / Relatório). O menu
                              ancora no gatilho e abre para a DIREITA (a pílula fica no
                              topo-esquerdo do canvas); no mobile abre para a esquerda. */}
                          <div className="nb-graph-export">
                            <window.Dropdown
                              open={isExportMenuOpen}
                              onToggle={() => setIsExportMenuOpen((v) => !v)}
                              onClose={() => setIsExportMenuOpen(false)}
                              menuLabel="Exportar o grafo"
                              menuClassName="nb-graph-export-menu"
                              renderTrigger={({ ref, expanded, toggle }) => (
                                <button
                                  ref={ref}
                                  onClick={toggle}
                                  className={`nb-graph-toolbar-btn${expanded ? ' is-active' : ''}`}
                                  title="Exportar o grafo (SVG, PDF, impressão ou relatório)"
                                  aria-label="Exportar grafo"
                                  aria-haspopup="listbox"
                                  aria-expanded={expanded}
                                >
                                  <span aria-hidden="true" className="app-icon" data-icon="download" />
                                </button>
                              )}
                            >
                              <button
                                role="option"
                                aria-selected={false}
                                onClick={async (e) => {
                                  setIsExportMenuOpen(false);
                                  const svg = e.currentTarget.closest('.nb-graph-canvas').querySelector('svg');
                                  if (!svg) return;

                                  // Calcula fit idêntico ao botão PDF (viewport exato dos nós visíveis)
                                  const nbFitSvg = window.nbFitView(filteredNodes, graphNodePositions);
                                  const fit = { zoom: nbFitSvg.zoom, panX: nbFitSvg.pan.x, panY: nbFitSvg.pan.y };

                                  if (window._exportGraphSvg) {
                                    try {
                                      const svgString = await window._exportGraphSvg(svg, fit);
                                      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      const clean = String(cls.id || 'turma').replace(/[/\\?%*:|"<> ]+/g, '_').toLowerCase();
                                      const today = new Date().toISOString().slice(0, 10);
                                      a.download = `grafo-${clean}-${today}.svg`;
                                      a.click();
                                      setTimeout(() => URL.revokeObjectURL(url), 2000);
                                      showNotification('SVG do grafo exportado com sucesso!');
                                    } catch (err) {
                                      console.error('Erro ao exportar SVG:', err);
                                      showNotification('Falha ao exportar SVG.');
                                    }
                                  } else {
                                    showNotification('Função de exportação SVG não disponível.');
                                  }
                                }}
                                className="nb-graph-export-menu__item"
                                title="Exportar grafo como SVG (vetorial, fidelidade 1:1)"
                                aria-label="Exportar grafo como SVG"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="download" />
                                <span>SVG</span>
                              </button>

                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => { handlePrintGraph(); setIsExportMenuOpen(false); }}
                                className="nb-graph-export-menu__item"
                                title="Imprimir grafo como aparece na tela"
                                aria-label="Imprimir grafo"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="printer" />
                                <span>Imprimir</span>
                              </button>

                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => {
                                  setIsExportMenuOpen(false);
                                  // Fit bbox dos nós visíveis (mesma matemática do handlePrintGraph)
                                  const nbFitPdf = window.nbFitView(filteredNodes, graphNodePositions);
                                  const svg = document.querySelector('#nb-graph-print .nb-graph-canvas svg');
                                  if (window.exportGraphToPDF) {
                                    window.exportGraphToPDF({
                                      svgEl: svg,
                                      meta: {
                                        clsId: cls.id, clsName: cls.name, subject: cls.subject, grade: cls.grade,
                                        nodesCount: filteredNodes.length,
                                        fit: { zoom: nbFitPdf.zoom, panX: nbFitPdf.pan.x, panY: nbFitPdf.pan.y }
                                      }
                                    });
                                  } else { showNotification('Biblioteca de PDF ainda carregando, tente de novo.'); }
                                }}
                                className="nb-graph-export-menu__item"
                                title="Exportar grafo como PDF (A4 paisagem)"
                                aria-label="Exportar grafo como PDF"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="file-text" />
                                <span>PDF</span>
                              </button>

                              <button
                                role="option"
                                aria-selected={false}
                                onClick={() => { setIsReportModalOpen(true); setIsExportMenuOpen(false); }}
                                className="nb-graph-export-menu__item"
                                title="Relatório A4 profissional do grafo"
                                aria-label="Configurar relatório A4"
                              >
                                <span aria-hidden="true" className="app-icon" data-icon="file-text" />
                                <span>Relatório</span>
                              </button>
                            </window.Dropdown>
                          </div>
                        </div>
                        )}
                        </div>{/* /nb-graph-commandbar */}

                        {graphSearchQuery.trim() && searchedNodeIds.size === 0 && (
                          <div className="nb-graph-search-empty" role="status">
                            <p className="nb-graph-search-empty__title">Nenhum nó encontrado para “{graphSearchQuery}”.</p>
                            <p className="nb-graph-search-empty__copy">Revise o termo ou limpe a busca para voltar a ver a rede.</p>
                            <button
                              type="button"
                              onClick={() => setGraphSearchQuery('')}
                              className="nb-graph-search-empty__action"
                            >
                              Limpar busca
                            </button>
                          </div>
                        )}

                        {/* Empty state: filtro sem nós (fora da impressão) */}
                        {filteredNodes.length <= 1 && !graphSearchQuery.trim() && (
                          <div className="no-print absolute inset-0 flex items-center justify-center pointer-events-none p-6">
                            <div className="pointer-events-auto max-w-xs text-center bg-slate-900/90 border border-white/10 rounded-2xl px-5 py-4 shadow-xl">
                              <p className="text-sm font-bold text-white">Nada por aqui neste filtro</p>
                              <p className="text-xs text-slate-400 mt-1">Adicione uma nota ou troque para Todos para ver a rede completa.</p>
                              <div className="mt-3 flex items-center justify-center gap-2">
                                <button
                                  onClick={() => setGraphFilterType('all')}
                                  className="px-3 py-2 min-h-[36px] rounded-full bg-primary text-primary-foreground text-xs font-bold cursor-pointer"
                                >
                                  Ver tudo
                                </button>
                                <button
                                  onClick={() => setIsAddNoteModalOpen(true)}
                                  className="px-3 py-2 min-h-[36px] rounded-full border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                                >
                                  + Nota
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Aviso discreto do fallback 3D → 2D */}
                        {graph3dNotice && (
                          <div className="nb-graph-3d-notice no-print" role="status">
                            <span>{graph3dNotice}</span>
                            <button
                              type="button"
                              aria-label="Fechar aviso"
                              onClick={() => setGraph3dNotice(null)}
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        {/* Hint pan/zoom (dentro do wrapper, rodapé centralizado) */}
                        <div className="no-print absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none">
                          <span className="nb-graph-hint-label hidden sm:inline px-2.5 py-1 rounded-full bg-slate-900/80 border border-white/10 text-slate-400 font-medium">
                            {graphMode === '3d'
                              ? 'Arraste para girar • Scroll ou pinça para zoom • Clique num nó'
                              : 'Arraste para navegar • Scroll para zoom'}
                          </span>
                        </div>

                        {/* Zoom dock (dentro do wrapper, canto inferior esquerdo) */}
                        <div className="nb-graph-zoom-dock">
                          <button
                            onClick={() => {
                              if (graphMode === '3d') { setGraph3dZoomDirection(1); setGraph3dZoomNonce((v) => v + 1); return; }
                              hasManualGraphInteractionRef.current = true; setGraphZoom(prev => Math.min(prev + 0.15, 2.2));
                            }}
                            className="nb-graph-zoom-btn"
                            title="Aumentar Zoom"
                            aria-label="Aumentar zoom"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="plus" />
                          </button>
                          <button
                            onClick={() => {
                              if (graphMode === '3d') { setGraph3dResetNonce((v) => v + 1); return; }
                              hasManualGraphInteractionRef.current = true;
                              setGraphZoom(1.0);
                              setGraphPanOffset({ x: 0, y: 0 });
                              setGraphNodePositions({});
                            }}
                            className="nb-graph-zoom-btn"
                            title={graphMode === '3d' ? 'Recentralizar a câmera 3D' : 'Resetar zoom e posições para 100%'}
                            aria-label={graphMode === '3d' ? 'Recentralizar a câmera 3D' : `Resetar zoom e posições (zoom atual ${Math.round(graphZoom * 100)}%)`}
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="crosshair" />
                            {graphMode !== '3d' && <span>{Math.round(graphZoom * 100)}%</span>}
                          </button>
                          <button
                            onClick={() => {
                              if (graphMode === '3d') { setGraph3dZoomDirection(-1); setGraph3dZoomNonce((v) => v + 1); return; }
                              hasManualGraphInteractionRef.current = true; setGraphZoom(prev => Math.max(prev - 0.15, 0.4));
                            }}
                            className="nb-graph-zoom-btn"
                            title="Diminuir Zoom"
                            aria-label="Diminuir zoom"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="minus" />
                          </button>
                        </div>
                      </div>

                        </div>

                        <button
                          ref={mobileDetailsToggleRef}
                          type="button"
                          className="nb-graph-mobile-details-toggle"
                          aria-expanded={isMobileDetailsOpen}
                          aria-controls="nb-graph-details-sidebar"
                          onClick={() => setIsMobileDetailsOpen((open) => !open)}
                        >
                          <span className="nb-graph-mobile-details-toggle__label">Detalhes do nó</span>
                          <span className="nb-graph-mobile-details-toggle__summary">
                            {selectedNodeData ? selectedNodeData.title : 'Selecione um nó'}
                          </span>
                          <span aria-hidden="true" className="app-icon" data-icon={isMobileDetailsOpen ? 'caret-down' : 'caret-up'} />
                        </button>

                        </div>

                      {/* PAINEL LATERAL DIREITO (fora da impressão: só o grafo sai no papel) */}
                      {/* ============================================================ */}
                      <div
                        id="nb-graph-details-sidebar"
                        className={`nb-graph-sidebar ${isMobileDetailsOpen ? 'is-open' : ''}`}
                      >
                        <button
                          ref={mobileDetailsCloseRef}
                          type="button"
                          className="nb-graph-sidebar__mobile-close"
                          aria-label="Fechar detalhes do nó"
                          onClick={() => setIsMobileDetailsOpen(false)}
                        >
                          <span aria-hidden="true" className="app-icon" data-icon="x" />
                        </button>
                        
                        {/* Conteúdo rolável do painel (o rodapé de ações é fixo) */}
                        <div className="nb-graph-sidebar__content">
                          {/* Badge da Turma */}
                          <div className="nb-graph-sidebar__header">
                            <span className="nb-graph-sidebar__badge">
                              <span aria-hidden="true" className="app-icon" data-icon="brain" />
                              <span>{studentsLabel.toUpperCase()}</span>
                            </span>
                          </div>

                          {/* Título & Disciplina */}
                          <div>
                            <h3 className="nb-graph-sidebar__title">{cls.name}</h3>
                            <p className="nb-graph-sidebar__subtitle">{cls.subject} • {cls.shift}</p>
                          </div>

                          {/* Card Dinâmico do Nó Selecionado */}
                          <window.GraphInspector
                            activeNode={activeGraphNode}
                            classData={cls}
                            onCreateNote={() => {
                              setNewNoteForm({
                                type: 'note',
                                title: '',
                                desc: '',
                                parentId: actionNodeData ? actionNodeData.id : 'root'
                              });
                              setIsAddNoteModalOpen(true);
                            }}
                          />

                          {nodes.filter((n) => n.type === 'bncc').length === 0 && (
                            <p className="nb-graph-sidebar__subtitle">Nenhuma habilidade registrada ainda nesta turma. Registre um diário de bordo para as habilidades aparecerem na rede.</p>
                          )}
                          {actionNodeData && actionNodeData.type === 'plan' && (() => {
                            const planObj = (savedPlans || []).find((pl) => pl && pl.id === actionNodeData.planId);
                            if (!planObj) return null;
                            return (
                              <div className="nb-graph-sidebar__secondary-actions">
                                <button type="button" className="nb-graph-inspector__btn nb-graph-inspector__btn--ghost" onClick={() => { if (typeof viewPlanDetail === 'function') { closeGraph(); viewPlanDetail(planObj); } }}>Abrir plano</button>
                                <button type="button" className="nb-graph-inspector__btn nb-graph-inspector__btn--ghost" onClick={() => { if (typeof exportPlanToA4PDF === 'function') exportPlanToA4PDF(planObj); }}>Exportar PDF</button>
                                <button type="button" className="nb-graph-inspector__btn nb-graph-inspector__btn--ghost" onClick={() => { if (typeof exportPlanToDocx === 'function') exportPlanToDocx(planObj); }}>Exportar DOCX</button>
                              </div>
                            );
                          })()}

                          {(() => {
                            const legendItems = [
                              { id: 'root', name: 'Turma', color: '#1565c0', count: studentsLabel },
                              { id: 'bncc', name: 'Habilidades BNCC', color: '#1c9cf0', count: nodes.filter((n) => n.type === 'bncc').length },
                              { id: 'dua', name: 'DUA / Inclusão', color: '#00b87a', count: nodes.filter((n) => n.type === 'dua').length },
                              { id: 'methodology', name: 'Metodologias', color: '#f7b928', count: nodes.filter((n) => n.type === 'methodology').length },
                              { id: 'note', name: 'Notas de Campo', color: '#f59e0b', count: nodes.filter((n) => n.type === 'note').length },
                              { id: 'subnote', name: 'Subnotas / Insights', color: '#e0245e', count: nodes.filter((n) => n.type === 'subnote').length },
                              { id: 'concept', name: 'Conceitos / Tags', color: '#8b5cf6', count: nodes.filter((n) => n.type === 'concept').length },
                              { id: 'plan', name: 'Planos de Aula', color: '#8b5cf6', count: nodes.filter((n) => n.type === 'plan').length }
                            ].filter((item) => item.id === 'root' || item.count > 0);
                            return (
                              <details className="nb-graph-legend">
                                <summary className="nb-graph-legend__summary">
                                  <span className="nb-graph-legend__label">
                                    <span aria-hidden="true" className="app-icon" data-icon="shapes" />
                                    <span>Legenda da Rede</span>
                                  </span>
                                  <span className="nb-graph-legend__summary-count">{legendItems.length} tipos</span>
                                </summary>
                                <div className="nb-graph-legend__items">
                                  {legendItems.map((item) => (
                                    <div className="nb-graph-legend__item" key={item.id}>
                                      <span className="nb-graph-legend__dot" style={{ background: item.color }} />
                                      <div className="nb-graph-legend__info">
                                        <div className="nb-graph-legend__row">
                                          <span className="nb-graph-legend__name">{item.name}</span>
                                          <span className="nb-graph-legend__count">
                                            {item.id === 'root' ? item.count : `${item.count} nós`}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            );
                          })()}
                        </div>

                        {/* Botões de Ação na Base (rodapé fixo do painel) */}
                        <div className="nb-graph-sidebar__actions">
                          <button
                            onClick={() => {
                              const ctx = window.nbPlanContextFromGraph({ cls, node: actionNodeData, classNotes });
                              // O gerador lê a cesta e turmaDescricao: sem isto o
                              // grafo não alimentava o plano de verdade.
                              if (typeof setBasket === 'function' && ctx.skillCodes.length > 0) setBasket(ctx.skillCodes);
                              if (typeof setTurmaDescricao === 'function') setTurmaDescricao(ctx.classroomDescription);
                              if (typeof preserveNovoPlanoForm === 'function') preserveNovoPlanoForm();
                              setNovoPlanoForm({ ...novoPlanoForm, ...ctx.formPatch });
                              closeGraph();
                              setCurrentView('novo_plano');
                            }}
                            className="nb-graph-inspector__btn nb-graph-inspector__btn--primary"
                          >
                            <span aria-hidden="true" className="app-icon" data-icon="play" />
                            <span>{actionNodeData && actionNodeData.type === 'plan' ? 'Reutilizar plano como base' : activeGraphNode ? 'Planejar Aula com este Foco' : 'Planejar Aula da Turma'}</span>
                          </button>

                          <div className="nb-graph-sidebar__secondary-actions">
                            <button
                              onClick={() => {
                                setSelectedClassForJournal(cls);
                                setNewJournalForm({
                                  ...newJournalForm,
                                  class_id: cls.id,
                                  theme: `Aula sobre ${actionNodeData.title}`,
                                  bncc_codes: actionNodeData.type === 'bncc' ? actionNodeData.code : (cls.taught_skills || []).join(', ')
                                });
                                closeGraph();
                                setIsNewJournalModalOpen(true);
                              }}
                              className="nb-graph-inspector__btn nb-graph-inspector__btn--ghost"
                            >
                              <span aria-hidden="true" className="app-icon" data-icon="book-open" />
                              <span>Registrar Diário</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNewNoteForm({
                                  type: 'note',
                                  title: '',
                                  desc: '',
                                  parentId: actionNodeData ? actionNodeData.id : 'root'
                                });
                                setIsAddNoteModalOpen(true);
                              }}
                              className="nb-graph-inspector__btn nb-graph-inspector__btn--ghost"
                              title="Adicionar Nova Nota"
                            >
                              <span aria-hidden="true" className="app-icon" data-icon="plus" />
                              <span>Nota</span>
                            </button>
                          </div>
                        </div>

                    </div>
                    {/* MENU DE CONTEXTO do botão direito (nó ou fundo vazio) */}
                    {ctxMenu && window.GraphContextMenu && (() => {
                      const built = ctxMenuItems();
                      return (
                        <window.GraphContextMenu
                          key={`${ctxMenu.x}-${ctxMenu.y}-${(ctxMenu.node && ctxMenu.node.id) || 'bg'}`}
                          x={ctxMenu.x}
                          y={ctxMenu.y}
                          title={built.title}
                          items={built.items}
                          onClose={() => setCtxMenu(null)}
                        />
                      );
                    })()}

                    {/* ============================================================ */}
                    {/* MODAL: CONFIGURAÇÃO DE FÍSICA (v2) */}
                    {/* ============================================================ */}
                    <window.GraphPhysicsModal
                      isOpen={isPhysicsModalOpen}
                      onClose={() => setIsPhysicsModalOpen(false)}
                      physicsConfig={physicsConfig}
                      onConfigChange={setPhysicsConfig}
                      onReset={() => { setPhysicsConfig({ charge: -1400, linkDistance: 110, centerGravity: 0.02 }); setGraphNodePositions({}); }}
                      isPhysicsActive={isPhysicsActive}
                      onTogglePhysics={() => setIsPhysicsActive((v) => !v)}
                    />

                    {/* ============================================================ */}
                    {/* MODAL: RELATÓRIO A4 (v2) */}
                    {/* ============================================================ */}
                    <window.GraphReportModal
                      isOpen={isReportModalOpen}
                      onClose={() => setIsReportModalOpen(false)}
                      cls={cls}
                      graphProfile={graphProfile}
                      onProfileChange={saveGraphProfile}
                      filteredNodes={filteredNodes}
                      filteredEdges={filteredEdges}
                      classNotes={classNotes}
                      taughtSkills={taughtSkills}
                      graphFilterType={graphFilterType}
                      graphZoom={graphZoom}
                      graphPanOffset={graphPanOffset}
                      graphNodePositions={graphNodePositions}
                      nodes={nodes}
                      onGenerateReport={handleGenerateReport}
                    />

                    {/* ============================================================ */}
                    {/* MODAL: ADICIONAR NOTA / SUBNOTA NO GRAFO */}
                    {/* ============================================================ */}
                    {isAddNoteModalOpen && (
                      <window.ModalBase
                        onClose={() => setIsAddNoteModalOpen(false)}
                        labelledBy="nb-add-note-title"
                        describedBy="nb-add-note-desc"
                        size="lg"
                        panelClassName="nb-add-note-modal"
                      >
                        <div className="p-6 text-white space-y-5">
                          
                          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-[#2dd4bf]/20 border border-[#2dd4bf]/40 flex items-center justify-center text-[#2dd4bf]">
                                <span aria-hidden="true" className="app-icon text-[20px]" data-icon="plus-circle" />
                              </div>
                              <div>
                                <h3 id="nb-add-note-title" className="font-bold text-base text-white">
                                  Adicionar Nota / Insight ao Grafo
                                </h3>
                                <p id="nb-add-note-desc" className="text-xs text-slate-500">Turma: {cls.name}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => setIsAddNoteModalOpen(false)}
                              className="w-9 h-9 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition"
                              aria-label="Fechar adicionar nota"
                            >
                              <span aria-hidden="true" className="app-icon text-[18px]" data-icon="x" />
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!newNoteForm.title.trim()) return;

                              const typeColors = {
                                note: '#f59e0b',
                                subnote: '#e0245e',
                                concept: '#8b5cf6'
                              };

                              const typeIcons = {
                                note: 'sticky_note_2',
                                subnote: 'psychology',
                                concept: 'tag'
                              };

                              const typeBadges = {
                                note: 'Nota de Campo',
                                subnote: 'Subnota / Insight IA',
                                concept: 'Conceito IA'
                              };

                              const newNote = {
                                id: `note-${Date.now()}`,
                                classId: cls.id,
                                type: newNoteForm.type,
                                parentId: window.nbResolveParentId(nodes, newNoteForm.parentId || 'root'),
                                titleLines: [
                                  newNoteForm.title.length > 20 ? newNoteForm.title.substring(0, 20) + '...' : newNoteForm.title,
                                  typeBadges[newNoteForm.type]
                                ],
                                title: newNoteForm.title,
                                subtitle: typeBadges[newNoteForm.type],
                                desc: newNoteForm.desc || 'Nota pedagógica registrada no mapa sináptico da turma.',
                                color: typeColors[newNoteForm.type],
                                icon: typeIcons[newNoteForm.type],
                                badge: typeBadges[newNoteForm.type],
                                x: (typeof newNoteForm.x === 'number' && isFinite(newNoteForm.x) ? newNoteForm.x : 300 + (Math.random() * 200 - 100)),
                                y: (typeof newNoteForm.y === 'number' && isFinite(newNoteForm.y) ? newNoteForm.y : 360 + (Math.random() * 120 - 60)),
                                radius: 26
                              };

                              setCustomGraphNotes(prev => [newNote, ...prev]);
                              // Task 6 (integração): registra a posição escolhida (ex.: drop do
                              // "Adicionar Nota aqui") ANTES do rebuild — o seed espiral cobre só
                              // ids SEM posição, então a escolha do usuário vira posição salva
                              // e não é sobrescrita pela espiral.
                              setGraphNodePositions(prev => ({ ...prev, [newNote.id]: { x: newNote.x, y: newNote.y } }));
                              setActiveGraphNode(newNote);
                              setIsAddNoteModalOpen(false);
                              showNotification('Nova nota conectada à Rede Neural com sucesso! ✨');
                            }}
                            className="space-y-4 text-xs"
                          >
                            {/* Seleção do Tipo de Registro */}
                            <div className="space-y-1.5">
                              <label className="font-bold text-slate-300">Tipo de Registro no Grafo *</label>
                              <div className="grid grid-cols-3 gap-2">
                                {[
                                  { id: 'note', label: 'Nota de Campo', icon: 'sticky_note_2', color: 'border-slate-300 text-slate-100 bg-slate-800' },
                                  { id: 'subnote', label: 'Subnota / IA', icon: 'psychology', color: 'border-pink-400 text-pink-300 bg-pink-950/40' },
                                  { id: 'concept', label: 'Conceito (#)', icon: 'tag', color: 'border-amber-400 text-amber-300 bg-amber-950/40' }
                                ].map(t => (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setNewNoteForm(prev => ({ ...prev, type: t.id }))}
                                    className={`p-2.5 rounded-xl border text-center flex flex-col items-center gap-1 transition cursor-pointer ${
                                      newNoteForm.type === t.id
                                        ? `${t.color} ring-2 ring-primary shadow-md font-bold`
                                        : 'border-slate-700 text-slate-500 bg-slate-800/60 hover:bg-slate-800'
                                    }`}
                                  >
                                    <span aria-hidden="true" className="app-icon text-[18px]" data-icon={t.icon} />
                                    <span className="text-xs">{t.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Título da Nota */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Título / Frase Resumo *</label>
                              <input
                                type="text"
                                required
                                value={newNoteForm.title}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, title: e.target.value }))}
                                placeholder="Ex: Excelente engajamento com simulação digital..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none"
                              />
                            </div>

                            {/* Vincular ao Nó (Sinapse) */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Conectar / Vincular a *</label>
                              <select
                                value={newNoteForm.parentId}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, parentId: e.target.value }))}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary focus:outline-none cursor-pointer"
                              >
                                <option value="root">Núcleo Central da Turma ({cls.name})</option>
                                {nodes.filter((n) => n.type === 'bncc').map((n) => (
                                  <option key={n.id} value={n.id}>Habilidade BNCC {n.code || n.id}</option>
                                ))}
                                <option value="mth-maker">Metodologia Ativa (Cultura Maker)</option>
                                <option value="dua-gamificacao">Inclusão DUA &amp; AEE (Gamificação)</option>
                              </select>
                            </div>

                            {/* Detalhamento Pedagógico */}
                            <div className="space-y-1">
                              <label className="font-bold text-slate-700 dark:text-slate-300">Observação Pedagógica / Detalhamento</label>
                              <textarea
                                rows={3}
                                value={newNoteForm.desc}
                                onChange={(e) => setNewNoteForm(prev => ({ ...prev, desc: e.target.value }))}
                                placeholder="Descreva os pontos de destaque observados durante as atividades pedagógicas..."
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-primary focus:outline-none resize-none"
                              />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setIsAddNoteModalOpen(false)}
                                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold transition cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="px-5 py-2 rounded-full bg-primary hover:brightness-110 text-primary-foreground font-bold transition cursor-pointer flex items-center gap-1.5"
                              >
                                <span aria-hidden="true" className="app-icon text-[16px]" data-icon="flow-arrow" />
                                <span>Conectar ao Grafo</span>
                              </button>
                            </div>
                          </form>

                        </div>
                      </window.ModalBase>
                    )}

                  </div>
                </div>
              );
            })()}

            {/* MODAL: NOVA TURMA */}
            {isNewClassModalOpen && (
              <window.ModalBase
                onClose={() => setIsNewClassModalOpen(false)}
                labelledBy="sb-modal-turma-title"
                describedBy="sb-modal-turma-desc"
                size="lg"
                panelClassName="nb-modal"
              >
                <div className="nb-modal__cover">
                  <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="users" />
                  <div className="nb-modal__cover-text">
                    <p className="nb-modal__eyebrow">Caderno Pedagógico</p>
                    <h3 id="sb-modal-turma-title" className="nb-modal__title">Cadastrar Nova Turma</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNewClassModalOpen(false)}
                    className="nb-modal__close"
                    aria-label="Fechar diálogo"
                  >
                    <span aria-hidden="true" className="app-icon" data-icon="x" />
                  </button>
                </div>

                <div className="nb-modal__body">
                  <p id="sb-modal-turma-desc" className="sr-only">
                    Formulário de cadastro de turma com identificação, componente curricular, turno e observações de inclusão.
                  </p>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newClassForm.name) return;
                    const createdClass = {
                      id: `class-${Date.now()}`,
                      ...newClassForm,
                      taught_skills: [],
                      created_at: new Date().toISOString().split('T')[0]
                    };
                    const updated = [createdClass, ...classesList];
                    setClassesList(updated);
                    setIsNewClassModalOpen(false);
                    setNewClassForm({
                      name: '',
                      subject: 'Geografia',
                      grade: '8º Ano - Ensino Fundamental',
                      shift: 'Matutino',
                      students_count: 30,
                      aee_notes: '',
                      pedagogical_style: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label htmlFor="sb-turma-nome" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nome / Identificação da Turma</label>
                      <input
                        type="text"
                        required
                        id="sb-turma-nome"
                        placeholder="Ex: 8º Ano B - Vespertino"
                        value={newClassForm.name}
                        onChange={e => setNewClassForm({ ...newClassForm, name: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="sb-turma-componente" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Componente Curricular</label>
                        <select
                          required
                          id="sb-turma-componente"
                          value={newClassForm.subject}
                          onChange={e => setNewClassForm({ ...newClassForm, subject: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">Selecione um componente</option>
                          <optgroup label="Educação Infantil">
                            <option>Campos de Experiência</option>
                          </optgroup>
                          <optgroup label="Ensino Fundamental - Anos Iniciais">
                            <option>Língua Portuguesa</option>
                            <option>Matemática</option>
                            <option>Ciências da Natureza</option>
                            <option>História</option>
                            <option>Geografia</option>
                            <option>Arte</option>
                            <option>Educação Física</option>
                            <option>Ensino Religioso</option>
                          </optgroup>
                          <optgroup label="Ensino Fundamental - Anos Finais">
                            <option>Língua Portuguesa</option>
                            <option>Língua Inglesa</option>
                            <option>Arte</option>
                            <option>Educação Física</option>
                            <option>Matemática</option>
                            <option>Ciências da Natureza</option>
                            <option>História</option>
                            <option>Geografia</option>
                            <option>Ensino Religioso</option>
                            <option>Computação</option>
                          </optgroup>
                          <optgroup label="Ensino Médio">
                            <option>Linguagens e suas Tecnologias</option>
                            <option>Matemática e suas Tecnologias</option>
                            <option>Ciências da Natureza e suas Tecnologias</option>
                            <option>Ciências Humanas e suas Tecnologias</option>
                          </optgroup>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="sb-turma-alunos" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nº de Alunos</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          required
                          id="sb-turma-alunos"
                          value={newClassForm.students_count || 30}
                          onChange={e => setNewClassForm({ ...newClassForm, students_count: parseInt(e.target.value, 10) || 1 })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring font-semibold"
                        />
                      </div>
                      <div>
                        <label htmlFor="sb-turma-turno" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turno</label>
                        <select
                          id="sb-turma-turno"
                          value={newClassForm.shift}
                          onChange={e => setNewClassForm({ ...newClassForm, shift: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="Matutino">Matutino</option>
                          <option value="Vespertino">Vespertino</option>
                          <option value="Noturno">Noturno</option>
                          <option value="Integral">Integral</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="sb-turma-aee" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Observações DUA / AEE (Inclusão)</label>
                      <textarea
                        rows={2}
                        id="sb-turma-aee"
                        placeholder="Ex: 2 alunos com TEA, 1 com baixa visão..."
                        value={newClassForm.aee_notes}
                        onChange={e => setNewClassForm({ ...newClassForm, aee_notes: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewClassModalOpen(false)}
                        className="nb-btn-ghost"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="btn-stitch-primary nb-btn-tall"
                      >
                        Salvar Turma
                      </button>
                    </div>
                  </form>
                </div>
              </window.ModalBase>
            )}

            {/* MODAL: NOVO DIÁRIO DE BORDO */}
            {isNewJournalModalOpen && (
              <window.ModalBase
                onClose={() => setIsNewJournalModalOpen(false)}
                labelledBy="sb-modal-diario-title"
                describedBy="sb-modal-diario-desc"
                size="lg"
                panelClassName="nb-modal"
              >
                <div className="nb-modal__cover">
                  <span aria-hidden="true" className="app-icon nb-modal__cover-icon" data-icon="book-open-text" />
                  <div className="nb-modal__cover-text">
                    <p className="nb-modal__eyebrow">Caderno Pedagógico</p>
                    <h3 id="sb-modal-diario-title" className="nb-modal__title">Registrar Reflexão Pós-Aula</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsNewJournalModalOpen(false)}
                    className="nb-modal__close"
                    aria-label="Fechar diálogo"
                  >
                    <span aria-hidden="true" className="app-icon" data-icon="x" />
                  </button>
                </div>

                <div className="nb-modal__body">
                  <p id="sb-modal-diario-desc" className="sr-only">
                    Formulário de registro pós-aula com turma, tema da aula, o que funcionou, o que ajustar, avaliação e habilidades mobilizadas.
                  </p>

                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!newJournalForm.theme) return;
                    const targetCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                    const codesArray = newJournalForm.bncc_codes.split(',').map(s => s.trim()).filter(Boolean);
                    const newEntry = {
                      id: `journal-${Date.now()}`,
                      class_id: targetCls ? targetCls.id : 'geral',
                      class_name: targetCls ? targetCls.name : 'Turma Geral',
                      theme: newJournalForm.theme,
                      date: new Date().toISOString().split('T')[0],
                      what_worked: newJournalForm.what_worked,
                      what_to_improve: newJournalForm.what_to_improve,
                      rating: Number(newJournalForm.rating) || 5,
                      bncc_codes: codesArray
                    };
                    setJournalEntries([newEntry, ...journalEntries]);

                    // Atualiza habilidades ministradas na turma
                    if (targetCls && codesArray.length > 0) {
                      const currentSet = new Set(targetCls.taught_skills || []);
                      codesArray.forEach(c => currentSet.add(c));
                      const updatedClasses = classesList.map(c => c.id === targetCls.id ? { ...c, taught_skills: Array.from(currentSet) } : c);
                      setClassesList(updatedClasses);
                    }

                    setIsNewJournalModalOpen(false);
                    setNewJournalForm({
                      class_id: '',
                      theme: '',
                      what_worked: '',
                      what_to_improve: '',
                      rating: 5,
                      bncc_codes: ''
                    });
                  }} className="space-y-4">
                    <div>
                      <label htmlFor="sb-diario-turma" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Turma</label>
                      <select id="sb-diario-turma"
                        value={newJournalForm.class_id}
                        onChange={e => {
                          const newCid = e.target.value;
                          setNewJournalForm({
                            ...newJournalForm,
                            class_id: newCid,
                            selected_plan_id: '',
                            theme: '',
                            bncc_codes: ''
                          });
                        }}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      >
                        {classesList.map(c => (
                          <option key={c.id} value={c.id}>{c.name} ({c.subject})</option>
                        ))}
                      </select>
                    </div>

                    {/* SELETOR SUSPENSO INTELIGENTE DE TEMA / PLANO DE AULA FILTRADO POR TURMA */}
                    {(() => {
                      const selectedCls = classesList.find(c => c.id === newJournalForm.class_id) || classesList[0];
                      const matchedPlans = savedPlans.filter(p => 
                        (p.class_id && p.class_id === selectedCls?.id) ||
                        (p.class_name && selectedCls && p.class_name.toLowerCase() === selectedCls.name.toLowerCase()) ||
                        (selectedCls && p.disciplina && p.disciplina.toLowerCase() === selectedCls.subject.toLowerCase()) ||
                        (p.turmaDescricao && selectedCls && p.turmaDescricao.includes(selectedCls.name))
                      );

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label htmlFor="sb-diario-plano" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                              <span aria-hidden="true" className="app-icon text-[16px] text-primary" data-icon="file-text" />
                              <span>Tema / Objeto da Aula</span>
                            </label>
                            {matchedPlans.length > 0 && (
                              <span className="text-xs font-bold text-primary bg-accent px-2 py-0.5 rounded-full border border-border">
                                {matchedPlans.length} plano{matchedPlans.length > 1 ? 's' : ''} disponível{matchedPlans.length > 1 ? 'is' : ''}
                              </span>
                            )}
                          </div>

                          {/* Seletor Suspenso de Planos da Turma */}
                          <select id="sb-diario-plano"
                            value={newJournalForm.selected_plan_id || (newJournalForm.theme ? 'manual' : '')}
                            onChange={e => {
                              const planId = e.target.value;
                              if (planId === 'manual') {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: 'manual',
                                  theme: ''
                                });
                              } else if (planId) {
                                const foundPlan = savedPlans.find(p => p.id === planId);
                                if (foundPlan) {
                                  const skillsStr = (foundPlan.habilidades || [])
                                    .map(h => typeof h === 'string' ? h : h.codigo)
                                    .filter(Boolean)
                                    .join(', ');
                                  setNewJournalForm({
                                    ...newJournalForm,
                                    selected_plan_id: planId,
                                    theme: foundPlan.tema,
                                    bncc_codes: skillsStr || newJournalForm.bncc_codes
                                  });
                                }
                              } else {
                                setNewJournalForm({
                                  ...newJournalForm,
                                  selected_plan_id: '',
                                  theme: '',
                                  bncc_codes: ''
                                });
                              }
                            }}
                             className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring shadow-2xs cursor-pointer"
                          >
                            <option value="">-- Selecione o Plano de Aula Ministrado --</option>
                            {matchedPlans.length > 0 && (
                              <optgroup label={`Planos de ${selectedCls?.name || 'Turma'}`}>
                                {matchedPlans.map(p => (
                                  <option key={p.id} value={p.id}>
                                    📄 {p.tema} ({p.disciplina} • {p.habilidades?.length || 0} hab.)
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            <option value="manual">Digitar outro tema livremente...</option>
                          </select>

                          {/* Campo de texto livre (quando selecionado "manual" ou se o professor quiser digitar) */}
                          {(newJournalForm.selected_plan_id === 'manual' || matchedPlans.length === 0 || !newJournalForm.selected_plan_id) && (
                            <input
                              type="text"
                              required
                              placeholder="Digite o tema da aula"
                              value={newJournalForm.theme}
                              onChange={e => setNewJournalForm({ ...newJournalForm, theme: e.target.value })}
                              className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring transition"
                            />
                          )}
                        </div>
                      );
                    })()}

                    <div>
                      <label htmlFor="sb-diario-funcionou" className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block mb-1">O que funcionou muito bem?</label>
                      <textarea id="sb-diario-funcionou"
                        rows={2}
                        required
                        placeholder="Ex: Os alunos se engajaram no debate em grupos..."
                        value={newJournalForm.what_worked}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_worked: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                      {renderDiarioAiControls('what_worked')}
                    </div>

                    <div>
                      <label htmlFor="sb-diario-ajustar" className="text-xs font-bold text-amber-700 dark:text-amber-300 block mb-1">O que ajustar na próxima aula?</label>
                      <textarea id="sb-diario-ajustar"
                        rows={2}
                        required
                        placeholder="Ex: Reduzir tempo da atividade 1 em 10 min..."
                        value={newJournalForm.what_to_improve}
                        onChange={e => setNewJournalForm({ ...newJournalForm, what_to_improve: e.target.value })}
                        className="w-full bg-input border border-border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                      />
                      {renderDiarioAiControls('what_to_improve')}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="sb-diario-habilidades" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Habilidades (Separadas por vírgula)</label>
                        <input id="sb-diario-habilidades"
                          type="text"
                          placeholder={(() => { const c = classesList.find(x => x.id === newJournalForm.class_id) || classesList[0]; const codes = ((c && c.taught_skills) || []).slice(0, 2); return codes.length ? `Ex: ${codes.join(', ')}` : 'Ex: códigos separados por vírgula'; })()}
                          value={newJournalForm.bncc_codes}
                          onChange={e => setNewJournalForm({ ...newJournalForm, bncc_codes: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        />
                      </div>
                      <div>
                        <label htmlFor="sb-diario-avaliacao" className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Avaliação Geral (1 a 5)</label>
                        <select id="sb-diario-avaliacao"
                          value={newJournalForm.rating}
                          onChange={e => setNewJournalForm({ ...newJournalForm, rating: e.target.value })}
                          className="w-full bg-input border border-border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="5">⭐⭐⭐⭐⭐ (Excelente)</option>
                          <option value="4">⭐⭐⭐⭐ (Muito Bom)</option>
                          <option value="3">⭐⭐⭐ (Regular)</option>
                          <option value="2">⭐⭐ (Desafiador)</option>
                          <option value="1">⭐ (Necessita Revisão)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsNewJournalModalOpen(false)}
                        className="nb-btn-ghost"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="btn-stitch-primary nb-btn-tall"
                      >
                        Salvar Reflexão
                      </button>
                    </div>
                  </form>
                </div>
              </window.ModalBase>
            )}

            {/* MODAL: PLANEJAR AULA A PARTIR DO GRAFO (ModalPlanejarAula) */}
            {isModalPlanejarAulaOpen && window.ModalPlanejarAula && (
              <window.ModalPlanejarAula
                isOpen={isModalPlanejarAulaOpen}
                data={modalPlanejarAulaData}
                onClose={() => {
                  setIsModalPlanejarAulaOpen(false);
                  setTimeout(() => setModalPlanejarAulaData(null), 200);
                }}
                onGenerate={(planData) => {
                  if (typeof setBasket === 'function' && Array.isArray(planData.relatedSkills) && planData.relatedSkills.length > 0) setBasket(planData.relatedSkills);
                  if (typeof setTurmaDescricao === 'function') setTurmaDescricao([planData.classroomDescription, planData.observacoes].filter(Boolean).join(' '));
                  setNovoPlanoForm({
                    ...novoPlanoForm,
                    tema: planData.titulo || planData.skillTitle || '',
                    serie: planData.serie,
                    disciplina: planData.disciplina,
                    metodologia: planData.metodologia,
                    dua_ativo: false,
                    duracao: planData.duracaoMinutos || novoPlanoForm.duracao,
                  });
                  if (typeof preserveNovoPlanoForm === 'function') preserveNovoPlanoForm();
                  closeGraph();
                  setCurrentView('novo_plano');
                }}
              />
            )}

          </div>
  );
};
