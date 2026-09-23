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
  if (d.includes('física') || d.includes('fisica')) {
    return { border: 'border-l-sky-500', bg: 'bg-sky-50 dark:bg-sky-950/60', text: 'text-sky-700 dark:text-sky-300', dot: 'bg-sky-400', gradient: 'from-sky-400 to-sky-600', icon: 'bolt', btn_bg: 'bg-sky-600 hover:bg-sky-700', border_light: 'border-sky-200 dark:border-sky-800' };
  }
  if (d.includes('química') || d.includes('quimica')) {
    return { border: 'border-l-cyan-500', bg: 'bg-cyan-50 dark:bg-cyan-950/60', text: 'text-cyan-700 dark:text-cyan-300', dot: 'bg-cyan-400', gradient: 'from-cyan-400 to-cyan-600', icon: 'biotech', btn_bg: 'bg-cyan-600 hover:bg-cyan-700', border_light: 'border-cyan-200 dark:border-cyan-800' };
  }
  if (d.includes('inglês') || d.includes('ingles') || d.includes('espanhol')) {
    return { border: 'border-l-[#e0245e]', bg: 'bg-[#e0245e]/10', text: 'text-[#e0245e]', dot: 'bg-[#e0245e]', gradient: 'from-[#e0245e] to-[#f4212e]', icon: 'translate', btn_bg: 'bg-[#e0245e] hover:brightness-95', border_light: 'border-[#e0245e]/30' };
  }
  if (d.includes('computação') || d.includes('tecnologia') || d.includes('pensamento')) {
    return { border: 'border-l-primary', bg: 'bg-accent', text: 'text-primary', dot: 'bg-primary', gradient: 'from-primary to-[#1c9cf0]', icon: 'computer', btn_bg: 'bg-primary hover:brightness-95', border_light: 'border-primary/30' };
  }
  if (d.includes('educação física') || d.includes('educacao fisica')) {
    return { border: 'border-l-teal-500', bg: 'bg-teal-50 dark:bg-teal-950/60', text: 'text-teal-700 dark:text-teal-300', dot: 'bg-teal-400', gradient: 'from-teal-400 to-teal-600', icon: 'directions_run', btn_bg: 'bg-teal-600 hover:bg-teal-700', border_light: 'border-teal-200 dark:border-teal-800' };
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
