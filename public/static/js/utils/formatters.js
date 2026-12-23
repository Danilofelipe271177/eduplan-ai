window.formatGradeLabel = function formatGradeLabel(skill) {
  if (!skill) return '';
  const ano = (skill.ano_ou_faixa || '').trim();
  const etapa = skill.etapa || '';

  if (etapa === 'Ensino Médio') return 'Ensino Médio (1º ao 3º Ano)';
  if (ano === '01') return '1º Ano (EF)';
  if (ano === '02') return '2º Ano (EF)';
  if (ano === '03') return '3º Ano (EF)';
  if (ano === '04') return '4º Ano (EF)';
  if (ano === '05') return '5º Ano (EF)';
  if (ano === '06') return '6º Ano (EF)';
  if (ano === '07') return '7º Ano (EF)';
  if (ano === '08') return '8º Ano (EF)';
  if (ano === '09') return '9º Ano (EF)';
  if (ano === '12') return '1º e 2º Anos (EF)';
  if (ano === '35') return '3º ao 5º Ano (EF)';
  if (ano === '15' || ano.includes('1-5')) return '1º ao 5º Ano (EF)';
  if (ano === '67') return '6º e 7º Anos (EF)';
  if (ano === '89') return '8º e 9º Anos (EF)';
  if (ano === '69' || ano.includes('6-9')) return '6º ao 9º Ano (EF)';
  return ano ? `Ano: ${ano}` : (etapa || 'Educação Básica');
};

window.cleanAndFormatSkillText = function cleanAndFormatSkillText(text) {
  if (!text) return [];
  let cleaned = text.replace(/\r\n/g, '\n').replace(/\t/g, ' ');
  cleaned = cleaned.replace(/\s*([•\-\*]|(?:\d+[\.\)]))\s+/g, '\n\n$1 ');

  const rawBlocks = cleaned.split(/\n{2,}/);
  const paragraphs = [];

  for (let block of rawBlocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const isShortList = lines.length > 2 && lines.every(l => l.length < 45 && !/[.,;]$/.test(l));
    if (isShortList) {
      paragraphs.push(lines.join(' • '));
    } else {
      const joined = lines.join(' ').replace(/\s{2,}/g, ' ').trim();
      if (joined) paragraphs.push(joined);
    }
  }
  return paragraphs.length > 0 ? paragraphs : [text];
};

window.getSubjectColors = function getSubjectColors(disciplina) {
  const d = (disciplina || '').toLowerCase();
  if (d.includes('matemática') || d.includes('matematica')) {
    return { border: 'border-l-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-400', gradient: 'from-blue-400 to-blue-600', icon: 'calculate', btn_bg: 'bg-blue-600 hover:bg-blue-700', border_light: 'border-blue-200 dark:border-blue-800' };
  }
  if (d.includes('ciência') || d.includes('ciencia') || d.includes('biologia')) {
    return { border: 'border-l-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/60', text: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-400', gradient: 'from-emerald-400 to-emerald-600', icon: 'science', btn_bg: 'bg-emerald-600 hover:bg-emerald-700', border_light: 'border-emerald-200 dark:border-emerald-800' };
  }
  if (d.includes('história') || d.includes('historia')) {
    return { border: 'border-l-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/60', text: 'text-amber-700 dark:text-amber-300', dot: 'bg-amber-400', gradient: 'from-amber-400 to-amber-600', icon: 'history_edu', btn_bg: 'bg-amber-600 hover:bg-amber-700', border_light: 'border-amber-200 dark:border-amber-800' };
  }
  if (d.includes('geografia')) {
    return { border: 'border-l-orange-500', bg: 'bg-orange-50 dark:bg-orange-950/60', text: 'text-orange-700 dark:text-orange-300', dot: 'bg-orange-400', gradient: 'from-orange-400 to-orange-600', icon: 'public', btn_bg: 'bg-orange-600 hover:bg-orange-700', border_light: 'border-orange-200 dark:border-orange-800' };
  }
  if (d.includes('português') || d.includes('portugues') || d.includes('linguagem')) {
    return { border: 'border-l-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/60', text: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-400', gradient: 'from-rose-400 to-rose-600', icon: 'menu_book', btn_bg: 'bg-rose-600 hover:bg-rose-700', border_light: 'border-rose-200 dark:border-rose-800' };
  }
  if (d.includes('artes') || d.includes('arte')) {
    return { border: 'border-l-fuchsia-500', bg: 'bg-fuchsia-50 dark:bg-fuchsia-950/60', text: 'text-fuchsia-700 dark:text-fuchsia-300', dot: 'bg-fuchsia-400', gradient: 'from-fuchsia-400 to-fuchsia-600', icon: 'palette', btn_bg: 'bg-fuchsia-600 hover:bg-fuchsia-700', border_light: 'border-fuchsia-200 dark:border-fuchsia-800' };
  }
  if (d.includes('educação física') || d.includes('educacao fisica')) {
    return { border: 'border-l-teal-500', bg: 'bg-teal-50 dark:bg-teal-950/60', text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-400', gradient: 'from-teal-400 to-teal-600', icon: 'directions_run', btn_bg: 'bg-teal-600 hover:bg-teal-700', border_light: 'border-teal-200 dark:border-teal-800' };
  }
  if (d.includes('física') || d.includes('fisica')) {
    return { border: 'border-l-sky-500', bg: 'bg-sky-50 dark:bg-sky-950/60', text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-400', gradient: 'from-sky-400 to-sky-600', icon: 'bolt', btn_bg: 'bg-sky-600 hover:bg-sky-700', border_light: 'border-sky-200 dark:border-sky-800' };
  }
  if (d.includes('química') || d.includes('quimica')) {
    return { border: 'border-l-cyan-500', bg: 'bg-cyan-50 dark:bg-cyan-950/60', text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-400', gradient: 'from-cyan-400 to-cyan-600', icon: 'biotech', btn_bg: 'bg-cyan-600 hover:bg-cyan-700', border_light: 'border-cyan-200 dark:border-cyan-800' };
  }
  if (d.includes('inglês') || d.includes('ingles') || d.includes('espanhol')) {
    return { border: 'border-l-violet-500', bg: 'bg-violet-50 dark:bg-violet-950/60', text: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-400', gradient: 'from-violet-400 to-violet-600', icon: 'translate', btn_bg: 'bg-violet-600 hover:bg-violet-700', border_light: 'border-violet-200 dark:border-violet-800' };
  }
  if (d.includes('computação') || d.includes('tecnologia') || d.includes('pensamento')) {
    if (d.includes('religioso') || d.includes('religião')) {
    return { border: 'border-l-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-950/60', text: 'text-indigo-700 dark:text-indigo-300', dot: 'bg-indigo-400', gradient: 'from-indigo-400 to-indigo-600', icon: 'church', btn_bg: 'bg-indigo-600 hover:bg-indigo-700', border_light: 'border-indigo-200 dark:border-indigo-800' };
  }
  if (d.includes('filosofia')) {
    return { border: 'border-l-purple-500', bg: 'bg-purple-50 dark:bg-purple-950/60', text: 'text-purple-700 dark:text-purple-300', dot: 'bg-purple-400', gradient: 'from-purple-400 to-purple-600', icon: 'psychology', btn_bg: 'bg-purple-600 hover:bg-purple-700', border_light: 'border-purple-200 dark:border-purple-800' };
  }
  if (d.includes('sociologia')) {
    return { border: 'border-l-cyan-600', bg: 'bg-cyan-50 dark:bg-cyan-950/60', text: 'text-cyan-800 dark:text-cyan-300', dot: 'bg-cyan-500', gradient: 'from-cyan-500 to-cyan-700', icon: 'diversity_3', btn_bg: 'bg-cyan-700 hover:bg-cyan-800', border_light: 'border-cyan-200 dark:border-cyan-800' };
  }
  if (d.includes('literatura') || d.includes('redação') || d.includes('redacao')) {
    return { border: 'border-l-pink-500', bg: 'bg-pink-50 dark:bg-pink-950/60', text: 'text-pink-700 dark:text-pink-300', dot: 'bg-pink-400', gradient: 'from-pink-400 to-pink-600', icon: 'auto_stories', btn_bg: 'bg-pink-600 hover:bg-pink-700', border_light: 'border-pink-200 dark:border-pink-800' };
  }
  return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', dot: 'bg-primary', gradient: 'from-primary to-[#1c9cf0]', icon: 'computer', btn_bg: 'bg-primary hover:brightness-95', border_light: 'border-primary/30' };
  }
  return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', dot: 'bg-primary', gradient: 'from-primary to-[#1c9cf0]', icon: 'school', btn_bg: 'bg-primary hover:brightness-95', border_light: 'border-primary/30' };
};

window.normalizeSemanticText = function normalizeSemanticText(text) {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

window.charVariations = function charVariations(s) {
  const vars = new Set([s]);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === 'o') {
      vars.add(s.slice(0, i) + '0' + s.slice(i + 1));
    } else if (ch === '0') {
      vars.add(s.slice(0, i) + 'o' + s.slice(i + 1));
    }
  }
  return Array.from(vars);
};

window.getDurationInfo = function getDurationInfo(mins) {
  const num = parseInt(mins, 10);
  const found = window.DURATION_PRESETS.find(d => d.minutos === num);
  if (found) return { ...found, label: `${found.minutos} min`, sublabel: found.aulas };
  if (!num || isNaN(num)) return { minutos: 50, label: '50 min', sublabel: '1 Aula Padrão', emoji: '⏱️', icon: 'schedule', descricao: '50 min de aula' };
  const aulasCalc = (num / 50).toFixed(1).replace('.0', '');
  return {
    minutos: num,
    label: `${num} min`,
    sublabel: `${num} min (${aulasCalc} ${num <= 50 ? 'aula' : 'aulas'})`,
    emoji: '⏱️',
    icon: 'schedule',
    descricao: `${num} minutos de carga horária personalizada`
  };
};

window.getMethodologyInfo = function getMethodologyInfo(methodId) {
  if (!methodId) return window.MACRO_ABORDAGENS[0];
  const found = window.MACRO_ABORDAGENS.find(m => m.id === methodId);
  if (found) return found;
  const lower = String(methodId).toLowerCase();
  if (lower.includes('investig')) return window.MACRO_ABORDAGENS[0];
  if (lower.includes('problem') || lower.includes('pbl') || lower.includes('caso')) return window.MACRO_ABORDAGENS[1];
  if (lower.includes('ativ') || lower.includes('invertid') || lower.includes('rotac')) return window.MACRO_ABORDAGENS[2];
  if (lower.includes('gamif') || lower.includes('miss')) return window.MACRO_ABORDAGENS[3];
  if (lower.includes('maker') || lower.includes('prototip') || lower.includes('construc') || lower.includes('programac')) return window.MACRO_ABORDAGENS[4];
  if (lower.includes('colaborat') || lower.includes('jigsaw') || lower.includes('equipe') || lower.includes('grupo')) return window.MACRO_ABORDAGENS[5];
  if (lower.includes('hibrid') || lower.includes('digital') || lower.includes('multimodal') || lower.includes('tecno')) return window.MACRO_ABORDAGENS[6];
  if (lower.includes('inclusiv') || lower.includes('dua') || lower.includes('diferenciac') || lower.includes('personaliz')) return window.MACRO_ABORDAGENS[7];
  return window.MACRO_ABORDAGENS[0];
};

// ============================================================
// SELEÇÃO DE HABILIDADES (Gerador de Plano × Explorador Curricular)
// Fonte única de verdade para filtrar `bncc_all_skills.json` por
// Etapa/Ano Escolar + Componente Curricular.
// ============================================================

window.AREA_CROSS_MAP = {
  'fisica': 'ciencias da natureza e suas tecnologias',
  'quimica': 'ciencias da natureza e suas tecnologias',
  'biologia': 'ciencias da natureza e suas tecnologias',
  'ciencias da natureza': 'ciencias da natureza e suas tecnologias',
  'ciencias': 'ciencias da natureza e suas tecnologias',
  'historia': 'ciencias humanas e sociais aplicadas',
  'geografia': 'ciencias humanas e sociais aplicadas',
  'sociologia': 'ciencias humanas e sociais aplicadas',
  'filosofia': 'ciencias humanas e sociais aplicadas',
  'lingua portuguesa': 'linguagens e suas tecnologias',
  'arte': 'linguagens e suas tecnologias',
  'educacao fisica': 'linguagens e suas tecnologias',
  'lingua inglesa': 'linguagens e suas tecnologias',
  'lingua espanhola': 'linguagens e suas tecnologias',
  'matematica': 'matematica e suas tecnologias'
};

// Chave normalizada -> chave normalizada alternativa aceita.
// Cobre rótulos legados (planos/turmas antigas) e a Educação Infantil,
// cujo catálogo é organizado por Campo de Experiência.
window.SUBJECT_ALIASES = {
  'ciencias da natureza': 'ciencias',
  'ciencias naturais': 'ciencias',
  'ciencias da natureza e suas tecnologias': 'ciencias',
  'educacao fisica': 'corpo gestos e movimentos',
  'arte': 'tracos sons cores e formas'
};

window.normKey = function normKey(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ºª°]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

// Normalização específica de nomes de componente/área/campo de experiência:
// além dos acentos, remove pontuação ("Traços, sons, cores e formas" -> "tracos sons cores e formas").
window.normComp = function normComp(value) {
  const t = window.normKey(value);
  if (!t) return '';
  return t.replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
};

const CODIGOS_ANO_BNCC = {
  '01': [1], '02': [2], '03': [3], '04': [4], '05': [5],
  '06': [6], '07': [7], '08': [8], '09': [9],
  '12': [1, 2], '15': [1, 5], '35': [3, 5],
  '67': [6, 7], '89': [8, 9], '69': [6, 9]
};

window.anosDoTexto = function anosDoTexto(raw) {
  const t = window.normKey(raw);
  if (!t) return [];
  if (CODIGOS_ANO_BNCC[t]) return CODIGOS_ANO_BNCC[t].slice();
  const faixa = t.match(/^(\d)\s*-\s*(\d)\b/);
  if (faixa) {
    const a = Number(faixa[1]);
    const b = Number(faixa[2]);
    const out = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
    return out;
  }
  const nums = (t.match(/\d/g) || []).map(Number).filter(n => n >= 1 && n <= 9);
  if (!nums.length) return [];
  if (/\bao\b/.test(t)) {
    const a = nums[0];
    const b = nums[nums.length - 1];
    const out = [];
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.push(i);
    return out;
  }
  return Array.from(new Set(nums));
};

window.skillSelection = {
  normKey: window.normKey,
  normComp: window.normComp,

  // '1º Ano - Ensino Fundamental' -> 'Ensino Fundamental'
  etapaDeSerie: function etapaDeSerie(serie) {
    const s = window.normKey(serie);
    if (!s) return '';
    if (s.indexOf('fundamental') !== -1) return 'Ensino Fundamental';
    if (s.indexOf('ensino medio') !== -1 || s.indexOf('serie -') !== -1) return 'Ensino Médio';
    if (s.indexOf('infantil') !== -1 || s.indexOf('bebes') !== -1 || s.indexOf('criancas') !== -1) return 'Educação Infantil';
    return '';
  },

  anosDeSkill: function anosDeSkill(skill) {
    if (!skill) return [];
    const doTexto = window.anosDoTexto(skill.ano_ou_faixa);
    if (doTexto.length) return doTexto;
    // Fallback: códigos do Ensino Fundamental (EF07CI07 -> 7)
    const cod = String(skill.codigo || '').toUpperCase();
    const m = cod.match(/^EF(\d{2})/);
    if (m) return window.anosDoTexto(m[1]);
    return [];
  },

  matchAno: function matchAno(skill, serie) {
    if (!skill) return false;
    const etapa = window.skillSelection.etapaDeSerie(serie);
    if (!etapa) return false;
    if (window.normKey(skill.etapa) !== window.normKey(etapa)) return false;
    if (etapa === 'Ensino Médio') return true;
    if (etapa === 'Educação Infantil') {
      const esperado = window.normKey(String(serie || '').split('(')[0]);
      const atual = window.normKey(String(skill.ano_ou_faixa || '').split('(')[0]);
      return !!esperado && esperado === atual;
    }
    const m = String(serie || '').match(/(\d)/);
    if (!m) return false;
    const ano = Number(m[1]);
    return window.skillSelection.anosDeSkill(skill).indexOf(ano) !== -1;
  },

  chavesDeDisciplina: function chavesDeDisciplina(disciplina) {
    const base = window.normComp(disciplina);
    if (!base) return [];
    const chaves = [base];
    const alias = window.SUBJECT_ALIASES[base];
    if (alias && chaves.indexOf(alias) === -1) chaves.push(alias);
    return chaves;
  },

  matchComponente: function matchComponente(skill, disciplina) {
    const chaves = window.skillSelection.chavesDeDisciplina(disciplina);
    if (!chaves.length) return true;
    if (!skill) return false;
    const campos = [skill.componente, skill.area, skill.campo_experiencia]
      .map(window.normComp)
      .filter(Boolean);
    for (let i = 0; i < chaves.length; i++) {
      if (campos.indexOf(chaves[i]) !== -1) return true;
    }
    const alvo = window.AREA_CROSS_MAP[chaves[0]];
    if (alvo && campos.indexOf(alvo) !== -1) return true;
    return false;
  },

  // Opções do select "Componente Curricular" derivadas do catálogo:
  // EF -> componente | EM -> area (+ componente) | EI -> campo_experiencia (+ componente)
  listarOpcoes: function listarOpcoes(skills, serie) {
    const etapa = window.skillSelection.etapaDeSerie(serie);
    if (!etapa || !Array.isArray(skills) || !skills.length) return [];
    const set = new Set();
    skills.forEach(s => {
      if (!window.skillSelection.matchAno(s, serie)) return;
      const e = window.normKey(s.etapa);
      if (e === 'educacao infantil') {
        if (s.campo_experiencia) set.add(s.campo_experiencia);
        if (s.componente) set.add(s.componente);
      } else if (e === 'ensino medio') {
        if (s.area) set.add(s.area);
        if (s.componente) set.add(s.componente);
      } else if (s.componente) {
        set.add(s.componente);
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  },

  filtrar: function filtrar(skills, selecao) {
    const sel = selecao || {};
    const base = (Array.isArray(skills) ? skills : []).filter(s =>
      window.skillSelection.matchAno(s, sel.serie)
    );
    if (sel.relaxarComponente) return base;
    return base.filter(s => window.skillSelection.matchComponente(s, sel.disciplina));
  }
};

window.getBloomInfo = function getBloomInfo(bloomId) {
  if (!window.BLOOM_LEVELS || window.BLOOM_LEVELS.length === 0) return null;
  if (!bloomId) return window.BLOOM_LEVELS[1];
  const found = window.BLOOM_LEVELS.find(b => b.id === bloomId);
  if (found) return found;
  const lower = String(bloomId).toLowerCase();
  if (lower.includes('lembr') || lower.includes('remember') || lower.includes('recordar')) return window.BLOOM_LEVELS[0];
  if (lower.includes('compreend') || lower.includes('entend') || lower.includes('understand')) return window.BLOOM_LEVELS[1];
  if (lower.includes('aplic') || lower.includes('apply') || lower.includes('execut')) return window.BLOOM_LEVELS[2];
  if (lower.includes('analis') || lower.includes('analyze') || lower.includes('compar')) return window.BLOOM_LEVELS[3];
  if (lower.includes('avali') || lower.includes('evaluat') || lower.includes('julg') || lower.includes('critic')) return window.BLOOM_LEVELS[4];
  if (lower.includes('cria') || lower.includes('create') || lower.includes('projet') || lower.includes('elabor') || lower.includes('produz')) return window.BLOOM_LEVELS[5];
  return window.BLOOM_LEVELS[1];
};
