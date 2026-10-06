// utils/plan-date.js — parsing, filtro por preset e ordenação de planos por data.
// Exposto como window.* globals (padrão do projeto, cf. formatters.js) com
// fallback para module.exports (consumo via require em testes/Node).
// plan.data é texto livre (normalizado em plan-normalizer.js como
// `plan.data || plan.created_at || 'Hoje'`). Nenhuma função aqui lança.

function parsePlanDateFn(plan) {
  try {
    if (!plan || typeof plan !== 'object') return null;
    var raw = plan.data;
    if (raw === undefined || raw === null || raw === '') raw = plan.created_at;
    if (raw === undefined || raw === null) return null;

    // Instância de Date: clona se válida.
    if (raw instanceof Date) {
      return isNaN(raw.getTime()) ? null : new Date(raw.getTime());
    }

    // Timestamp numérico (ms desde epoch; 10 dígitos = segundos).
    if (typeof raw === 'number') {
      if (!isFinite(raw)) return null;
      var ms = raw < 1e11 ? raw * 1000 : raw;
      var fromNum = new Date(ms);
      return isNaN(fromNum.getTime()) ? null : fromNum;
    }

    if (typeof raw !== 'string') return null;
    var s = raw.trim();
    if (!s) return null;

    // 'Hoje' / 'hoje' / 'today' (case-insensitive) = hoje.
    var lower = s.toLowerCase();
    if (lower === 'hoje' || lower === 'today') return new Date();

    // String só de dígitos: timestamp em ms (13) ou segundos (10).
    if (/^\d{10,13}$/.test(s)) {
      var n = Number(s);
      var ms2 = s.length <= 10 ? n * 1000 : n;
      var fromDigits = new Date(ms2);
      return isNaN(fromDigits.getTime()) ? null : fromDigits;
    }

    // dd/mm/aaaa ou dd-mm-aaaa, com hora opcional (construção local +
    // validação round-trip; NUNCA delegar ao `new Date()` aqui —
    // V8 leria como MM/DD).
    var br = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+T?(\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?)?$/);
    if (br) {
      var d = parseInt(br[1], 10);
      var m = parseInt(br[2], 10);
      var y = parseInt(br[3], 10);
      var hh = br[4] === undefined ? 0 : parseInt(br[4], 10);
      var mi = br[5] === undefined ? 0 : parseInt(br[5], 10);
      var ss = br[6] === undefined ? 0 : parseInt(br[6], 10);
      if (hh > 23 || mi > 59 || ss > 59) return null;
      var brDate = new Date(y, m - 1, d, hh, mi, ss);
      if (brDate.getFullYear() !== y || brDate.getMonth() !== m - 1 || brDate.getDate() !== d ||
          brDate.getHours() !== hh || brDate.getMinutes() !== mi || brDate.getSeconds() !== ss) return null;
      return brDate;
    }

    // ISO aaaa-mm-dd (construção local para evitar shift UTC; ex. seed '2026-02-10').
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      var iy = parseInt(iso[1], 10);
      var im = parseInt(iso[2], 10);
      var id = parseInt(iso[3], 10);
      var isoDate = new Date(iy, im - 1, id);
      if (isoDate.getFullYear() !== iy || isoDate.getMonth() !== im - 1 || isoDate.getDate() !== id) return null;
      return isoDate;
    }

    // ISO datetime ('2026-02-10T14:30:00', com ou sem timezone) e outros
    // formatos que o Date nativo entende.
    var fallback = new Date(s);
    return isNaN(fallback.getTime()) ? null : fallback;
  } catch (e) {
    return null;
  }
}

function startOfDayFn(dt) {
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

// Limites do range custom: aceita 'YYYY-MM-DD' (input type=date), 'dd/mm/aaaa'
// e Date. Retorna o início do dia ou null quando ausente/inválido.
function boundDayFn(value) {
  try {
    if (value === undefined || value === null || value === '') return null;
    if (value instanceof Date) return isNaN(value.getTime()) ? null : startOfDayFn(value);
    if (typeof value !== 'string') return null;
    var iso = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      var y = parseInt(iso[1], 10);
      var m = parseInt(iso[2], 10);
      var d = parseInt(iso[3], 10);
      var parsed = new Date(y, m - 1, d);
      if (parsed.getFullYear() !== y || parsed.getMonth() !== m - 1 || parsed.getDate() !== d) return null;
      return parsed;
    }
    var fromString = parsePlanDateFn({ data: value });
    return fromString ? startOfDayFn(fromString) : null;
  } catch (e) {
    return null;
  }
}

function todayISOFn() {
  var now = new Date();
  var mm = String(now.getMonth() + 1).padStart(2, '0');
  var dd = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + mm + '-' + dd;
}

function matchDatePresetFn(plan, preset, customRange) {
  try {
    if (preset === 'todos' || preset === undefined || preset === null) return true;
    if (preset === 'custom') {
      // Task 2 — período custom: range vem como string 'YYYY-MM-DD'
      // (input type=date). Sem data parseável: visível (diferente dos presets
      // absolutos, que escondem datas inválidas). Range ausente/incompleto:
      // não filtra nada.
      var customDt = parsePlanDateFn(plan);
      if (!customDt) return true;
      var customStart = boundDayFn(customRange && customRange.start);
      var customEnd = boundDayFn(customRange && customRange.end);
      if (!customStart || !customEnd) return true;
      var customDay = startOfDayFn(customDt).getTime();
      return customDay >= customStart.getTime() && customDay <= customEnd.getTime();
    }
    if (preset !== 'hoje' && preset !== '7d' && preset !== '30d' && preset !== 'mes') return true;
    var dt = parsePlanDateFn(plan);
    if (!dt) return false;
    var now = new Date();
    var today = startOfDayFn(now);
    var day = startOfDayFn(dt);
    if (preset === 'hoje') {
      return day.getTime() === today.getTime();
    }
    if (preset === '7d' || preset === '30d') {
      var n = preset === '7d' ? 7 : 30;
      var start = new Date(today.getTime());
      start.setDate(start.getDate() - (n - 1));
      return day.getTime() >= start.getTime() && day.getTime() <= today.getTime();
    }
    // 'mes': mesmo mês/ano de hoje.
    return dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
  } catch (e) {
    return false;
  }
}

function planTemaFn(p) {
  if (!p || typeof p !== 'object') return '';
  return p.tema || p.title || p.tema_central || '';
}

function planDisciplinaFn(p) {
  if (!p || typeof p !== 'object') return '';
  return p.disciplina || p.componente || p.area || '';
}

function planSerieFn(p) {
  if (!p || typeof p !== 'object') return '';
  return p.serie || p.ano || p.grade || '';
}

function comparePtBr(a, b) {
  return String(a).localeCompare(String(b), 'pt-BR');
}

function sortPlansFn(plans, sortKey) {
  try {
    if (!Array.isArray(plans)) return [];
    var key = sortKey;
    if (key !== 'recentes' && key !== 'antigos' && key !== 'az' && key !== 'za' &&
        key !== 'disciplina' && key !== 'serie') {
      key = 'recentes';
    }
    var copy = plans.slice();
    copy.sort(function (a, b) {
      if (key === 'az') return comparePtBr(planTemaFn(a), planTemaFn(b));
      if (key === 'za') return comparePtBr(planTemaFn(b), planTemaFn(a));
      if (key === 'disciplina') {
        var dc = comparePtBr(planDisciplinaFn(a), planDisciplinaFn(b));
        return dc !== 0 ? dc : comparePtBr(planTemaFn(a), planTemaFn(b));
      }
      if (key === 'serie') {
        var sc = comparePtBr(planSerieFn(a), planSerieFn(b));
        return sc !== 0 ? sc : comparePtBr(planTemaFn(a), planTemaFn(b));
      }
      // 'recentes' (desc) / 'antigos' (asc): inválidas sempre por último,
      // empate de data resolve por tema (pt-BR) para ordem determinística.
      var da = parsePlanDateFn(a);
      var db = parsePlanDateFn(b);
      if (!da && !db) return comparePtBr(planTemaFn(a), planTemaFn(b));
      if (!da) return 1;
      if (!db) return -1;
      var diff = da.getTime() - db.getTime();
      if (diff === 0) return comparePtBr(planTemaFn(a), planTemaFn(b));
      return key === 'recentes' ? -diff : diff;
    });
    return copy;
  } catch (e) {
    return Array.isArray(plans) ? plans.slice() : [];
  }
}

// Exibição (Agente Exibição): formata a data do plano como 'dd/mm/aaaa'.
// Datas válidas (ISO, BR, datetime, 'Hoje'=hoje) → dia/mês/ano local;
// data inválida/ausente → 'Hoje'. NUNCA lança. Aceita o objeto plano
// ({ data, created_at }) ou o valor bruto (string/number/Date).
function formatPlanDateFn(plan) {
  try {
    var parser = (typeof window !== 'undefined' && typeof window.parsePlanDate === 'function')
      ? window.parsePlanDate
      : parsePlanDateFn;
    var input = plan;
    if (typeof input === 'string' || typeof input === 'number' || input instanceof Date) input = { data: input };
    var dt = parser(input);
    if (!dt || !(dt instanceof Date) || isNaN(dt.getTime())) return 'Hoje';
    var dd = String(dt.getDate()).padStart(2, '0');
    var mm = String(dt.getMonth() + 1).padStart(2, '0');
    return dd + '/' + mm + '/' + dt.getFullYear();
  } catch (e) {
    return 'Hoje';
  }
}

window.parsePlanDate = parsePlanDateFn;
window.matchDatePreset = matchDatePresetFn;
window.sortPlans = sortPlansFn;
window.todayISO = todayISOFn;
window.formatPlanDate = formatPlanDateFn;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    parsePlanDate: parsePlanDateFn,
    matchDatePreset: matchDatePresetFn,
    sortPlans: sortPlansFn,
    todayISO: todayISOFn,
    formatPlanDate: formatPlanDateFn
  };
}
