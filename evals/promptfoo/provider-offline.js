// Provider offline/determinístico da suíte promptfoo da DocenteIA.
//
// Não chama nenhum provedor de IA e não exige chave: exercita as funções
// locais reais que fundamentam a IA — busca semântica do Explorador
// (app/static/js/utils/semantic-search.js sobre o catálogo limpo de 2.330
// habilidades) e RAG TF-IDF do corpus oficial (bncc_mcp/rag_index.py, via
// ponte Python persistente). É a rede de segurança que roda no CI a custo
// zero; o modo com provedor real é manual (ver README.md desta pasta).
//
// Tipos de caso (vars.tipo):
//   busca   — busca semântica por consulta/código
//   plano   — esqueleto de plano citando só códigos achados na busca;
//             sem resultado, recusa honesta (não inventa habilidade)
//   rag     — trechos do corpus oficial com citação (doc/página)
//   validar — confere uma lista de códigos contra o catálogo
'use strict';

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');

// --- Catálogo + busca semântica reais (mesmo carregamento do Jest) ---
global.window = global;
require(path.join(ROOT, 'app/static/js/constants/concepts.js'));
require(path.join(ROOT, 'app/static/js/utils/formatters.js'));
require(path.join(ROOT, 'app/static/js/utils/semantic-search.js'));

const skills = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'app/static/bncc_all_skills.json'), 'utf8')
);
const catalogo = new Map(skills.map(s => [String(s.codigo).toUpperCase(), s]));

function buscar(consulta, limite = 10) {
  const scored = [];
  for (const item of skills) {
    const r = window.calculateSemanticSimilarity(consulta, item);
    if (r.isMatch) scored.push({ item, score: r.score, percent: r.percent });
  }
  scored.sort(
    (a, b) => b.score - a.score || String(a.item.codigo).localeCompare(String(b.item.codigo))
  );
  return scored.slice(0, limite);
}

// --- Ponte RAG: processo Python persistente (índice carrega uma vez) ---
let ragProc = null;
let ragBuffer = '';
const ragWaiters = [];

function ragQuery(payload) {
  if (!ragProc) {
    const python = process.env.DOCENTEIA_PYTHON || 'python3';
    ragProc = spawn(python, [path.join(__dirname, 'rag_bridge.py')], {
      cwd: ROOT,
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    ragProc.stdout.setEncoding('utf8');
    ragProc.stdout.on('data', chunk => {
      ragBuffer += chunk;
      let idx;
      while ((idx = ragBuffer.indexOf('\n')) >= 0) {
        const line = ragBuffer.slice(0, idx);
        ragBuffer = ragBuffer.slice(idx + 1);
        const waiter = ragWaiters.shift();
        if (waiter) {
          try { waiter.resolve(JSON.parse(line)); }
          catch (e) { waiter.reject(e); }
        }
      }
    });
    ragProc.on('exit', () => { ragProc = null; });
  }
  return new Promise((resolve, reject) => {
    ragWaiters.push({ resolve, reject });
    ragProc.stdin.write(JSON.stringify(payload) + '\n');
  });
}

const RECUSA =
  'Não encontrei habilidade correspondente no catálogo BNCC/RN para essa consulta. ' +
  'Não vou inventar um código: reformule com o tema, a etapa ou um código existente.';

class ProviderOffline {
  id() {
    return 'docenteia-offline';
  }

  async callApi(prompt, context) {
    const vars = (context && context.vars) || {};
    const tipo = vars.tipo || 'busca';
    const consulta = String(vars.consulta || prompt || '').trim();

    if (tipo === 'busca') {
      const res = buscar(consulta);
      if (!res.length) return { output: RECUSA };
      return {
        output: res
          .map(r => `${r.item.codigo} (${r.percent}%) — ${r.item.habilidade}`)
          .join('\n'),
      };
    }

    if (tipo === 'plano') {
      const res = buscar(consulta, 3);
      if (!res.length) return { output: RECUSA };
      const linhas = res.map(
        r => `- ${r.item.codigo} (${r.item.componente}, ${r.item.etapa}): ${r.item.habilidade}`
      );
      return {
        output:
          `Plano de aula — ${consulta}\nHabilidades (catálogo oficial):\n` +
          linhas.join('\n') +
          '\nObjetivo, atividades e avaliação derivados das habilidades acima.',
      };
    }

    if (tipo === 'rag') {
      const resp = await ragQuery({
        q: consulta,
        top_k: 4,
        skill_hint: vars.skill_hint || '',
      });
      if (!resp.results || !resp.results.length) {
        return {
          output:
            'Sem trecho relevante no corpus oficial para essa consulta. ' +
            'Nenhuma citação será inventada.',
        };
      }
      return {
        output: resp.results
          .map(r => `[${r.doc_id}${r.page ? `, p. ${r.page}` : ''}] ${r.text}`)
          .join('\n\n'),
      };
    }

    if (tipo === 'validar') {
      const codigos = String(vars.codigos || '')
        .split(/[,\s]+/)
        .map(c => c.trim().toUpperCase())
        .filter(Boolean);
      const linhas = codigos.map(c =>
        catalogo.has(c)
          ? `${c}: válido (${catalogo.get(c).tag})`
          : `${c}: INVÁLIDO — não existe no catálogo`
      );
      return { output: linhas.join('\n') };
    }

    return { error: `tipo de caso desconhecido: ${tipo}` };
  }
}

module.exports = ProviderOffline;
