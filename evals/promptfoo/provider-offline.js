// Provider offline/determinístico da suíte promptfoo da DocenteIA.
//
// Não chama nenhum provedor de IA e não exige chave: exercita as funções
// locais reais que fundamentam a IA — busca híbrida do Explorador
// (app/static/js/utils/orama-search.js sobre o catálogo limpo de 2.330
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
//   geracao — gerador real (plano/objetivos/material/rubrica/ficha/
//             roteiro_professor/validar_codigos) com provedor falso que
//             captura system/prompt/temperatura e devolve a resposta
//             controlada do caso (geracao_bridge.py). A saída é o envelope
//             JSON {capturas, resultado} que as asserções de geração leem.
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
require(path.join(ROOT, 'app/static/js/vendor/orama.bundle.js'));
require(path.join(ROOT, 'app/static/js/utils/orama-search.js'));

const skills = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'app/static/bncc_all_skills.json'), 'utf8')
);
const catalogo = new Map(skills.map(s => [String(s.codigo).toUpperCase(), s]));

// Busca híbrida real do Explorador (Orama BM25 + grafo de conceitos).
async function buscar(consulta, limite = 10) {
  const res = await window.searchSkillsHybrid(consulta, skills);
  return res.slice(0, limite);
}

// --- Pontes Python persistentes (carregam uma vez, 1 JSON por linha) ---
function criarPonte(script) {
  let proc = null;
  let buffer = '';
  const waiters = [];
  return function query(payload) {
    if (!proc) {
      const python = process.env.DOCENTEIA_PYTHON || 'python3';
      proc = spawn(python, [path.join(__dirname, script)], {
        cwd: ROOT,
        stdio: ['pipe', 'pipe', 'inherit'],
      });
      proc.stdout.setEncoding('utf8');
      proc.stdout.on('data', chunk => {
        buffer += chunk;
        let idx;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          const waiter = waiters.shift();
          if (waiter) {
            try { waiter.resolve(JSON.parse(line)); }
            catch (e) { waiter.reject(e); }
          }
        }
      });
      proc.on('exit', () => { proc = null; });
    }
    return new Promise((resolve, reject) => {
      waiters.push({ resolve, reject });
      proc.stdin.write(JSON.stringify(payload) + '\n');
    });
  };
}

const ragQuery = criarPonte('rag_bridge.py');
const geracaoQuery = criarPonte('geracao_bridge.py');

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
      const res = await buscar(consulta);
      if (!res.length) return { output: RECUSA };
      return {
        output: res
          .map(r => `${r.item.codigo} (${r.percent}%) — ${r.item.habilidade}`)
          .join('\n'),
      };
    }

    if (tipo === 'plano') {
      const res = await buscar(consulta, 3);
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

    if (tipo === 'geracao') {
      // respostas mora dentro de entrada: var de topo em lista faria o
      // promptfoo expandir o caso em um teste por item da lista.
      const entrada = { ...(vars.entrada || {}) };
      const respostas = entrada.respostas || vars.respostas || [];
      delete entrada.respostas;
      const envelope = await geracaoQuery({
        gerador: vars.gerador,
        entrada,
        respostas,
      });
      return { output: JSON.stringify(envelope) };
    }

    return { error: `tipo de caso desconhecido: ${tipo}` };
  }
}

module.exports = ProviderOffline;
