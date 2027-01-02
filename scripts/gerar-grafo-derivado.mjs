// Gera o grafo derivado mínimo da DocenteIA (graph engineering,
// forma mínima aprovada por Danilo em 2027-01-02): relações
// explícitas e tipadas SOMENTE onde a fonte afirma, cada aresta
// com fonte. Zero aresta inventada, zero pré-requisito/progressão
// (a BNCC não publica essas relações).
//
// Fontes: catálogo (app/static/bncc_all_skills.json, 2.330) +
// matriz EDM (data/matriz_edm_mec_2026.json, MEC/SEB dez/2026).
//
// Saídas:
// - data/grafo_derivado.json: grafo completo versionado (nós +
//   arestas com fonte), travado no CI por
//   tests/grafo_derivado_test.py.
// - app/static/grafo-derivado.json: índice leve por habilidade,
//   carregado sob demanda pelo Conector Transversal para explicar
//   "conecta porque:" com caminho verificável. Ranking intacto.
//
// Uso: node scripts/gerar-grafo-derivado.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const catalogo = JSON.parse(fs.readFileSync(
  path.join(root, 'app/static/bncc_all_skills.json'), 'utf8'));
const matriz = JSON.parse(fs.readFileSync(
  path.join(root, 'data/matriz_edm_mec_2026.json'), 'utf8'));

const FONTE_CATALOGO = 'Catálogo DocenteIA (BNCC/BNCC Computação/Diretrizes RN)';
const FONTE_MATRIZ = 'Matriz EDM (MEC/SEB, dez/2026)';
const EIXOS_CONHECIMENTO = [
  'Pensamento Computacional', 'Mundo Digital', 'Cultura Digital',
];

const nos = new Map();
const arestas = [];
const arestaVista = new Set();

function no(id, tipo, rotulo) {
  if (!nos.has(id)) nos.set(id, { id, tipo, rotulo });
  return id;
}
function aresta(de, para, tipo, fonte) {
  const chave = `${de}|${para}|${tipo}`;
  if (arestaVista.has(chave)) return;
  arestaVista.add(chave);
  arestas.push({ de, para, tipo, fonte });
}

// Índice leve do frontend, montado junto do grafo completo.
const indice = {};
for (const h of catalogo) {
  indice[h.codigo] = {
    etapa: h.etapa || '',
    ano: h.ano_ou_faixa || '',
    componente: h.componente || '',
    eixo: EIXOS_CONHECIMENTO.includes(h.eixo) ? h.eixo : '',
    unidade: h.unidade_tematica || '',
    origem: h.tag || '',
    objetos_edm: [],
    eixos_cognitivos_edm: [],
  };
}

for (const h of catalogo) {
  const hab = no(`habilidade:${h.codigo}`, 'habilidade', h.codigo);
  if (h.etapa) {
    aresta(hab, no(`etapa:${h.etapa}`, 'etapa', h.etapa),
      'pertence_etapa', FONTE_CATALOGO);
  }
  if (h.ano_ou_faixa) {
    aresta(hab, no(`ano:${h.etapa}|${h.ano_ou_faixa}`, 'ano', h.ano_ou_faixa),
      'pertence_ano', FONTE_CATALOGO);
  }
  if (h.componente) {
    aresta(hab, no(`componente:${h.componente}`, 'componente', h.componente),
      'pertence_componente', FONTE_CATALOGO);
  }
  if (EIXOS_CONHECIMENTO.includes(h.eixo)) {
    aresta(hab, no(`eixo_conhecimento:${h.eixo}`, 'eixo_conhecimento', h.eixo),
      'eixo_conhecimento', FONTE_CATALOGO);
  }
  if (h.tag) {
    aresta(hab, no(`origem:${h.tag}`, 'origem', h.tag),
      'origem', FONTE_CATALOGO);
  }
  // Mesma habilidade nas camadas: variantes RN por ano compartilham
  // codigo_base no catálogo. Só entra quando o código-base difere
  // do código (relação afirmada pelo próprio catálogo).
  if (h.codigo_base && h.codigo_base !== h.codigo) {
    aresta(hab,
      no(`habilidade_base:${h.codigo_base}`, 'habilidade_base', h.codigo_base),
      'variante_de', FONTE_CATALOGO);
  }
}

// Matriz EDM: habilidade está no objeto / eixo cognitivo da célula;
// descritor é descritor de habilidade. Só as 109 ganham essas
// arestas; complemento sem código BNCC não vira habilidade.
for (const etapa of matriz.etapas) {
  for (const objeto of etapa.objetos) {
    const objId = no(`objeto_edm:${etapa.nome}|${objeto.nome}`,
      'objeto_edm', objeto.nome);
    if (EIXOS_CONHECIMENTO.includes(objeto.eixo_conhecimento)) {
      aresta(objId,
        no(`eixo_conhecimento:${objeto.eixo_conhecimento}`,
          'eixo_conhecimento', objeto.eixo_conhecimento),
        'eixo_conhecimento', FONTE_MATRIZ);
    }
    for (const celula of objeto.celulas) {
      const eixoCogId = no(
        `eixo_cognitivo:${etapa.nome}|${celula.eixo_cognitivo}`,
        'eixo_cognitivo', celula.eixo_cognitivo);
      for (const enunciado of celula.enunciados) {
        for (const codigo of enunciado.codigos_bncc || []) {
          if (!indice[codigo]) {
            throw new Error(`Matriz cita código fora do catálogo: ${codigo}`);
          }
          const hab = `habilidade:${codigo}`;
          aresta(hab, objId, 'esta_no_objeto_edm', FONTE_MATRIZ);
          aresta(hab, eixoCogId, 'eixo_cognitivo_edm', FONTE_MATRIZ);
          if (!indice[codigo].objetos_edm.includes(objeto.nome)) {
            indice[codigo].objetos_edm.push(objeto.nome);
          }
          if (!indice[codigo].eixos_cognitivos_edm.includes(celula.eixo_cognitivo)) {
            indice[codigo].eixos_cognitivos_edm.push(celula.eixo_cognitivo);
          }
        }
      }
    }
  }
}

matriz.descritores.forEach((d, i) => {
  const rotulo = d.codigo || `sem código (linha ${i + 1})`;
  const descId = no(`descritor:${d.etapa}|${rotulo}`, 'descritor', rotulo);
  for (const codigo of d.codigos_bncc || []) {
    if (!indice[codigo]) {
      throw new Error(`Descritor cita código fora do catálogo: ${codigo}`);
    }
    aresta(descId, `habilidade:${codigo}`, 'descritor_de', FONTE_MATRIZ);
  }
});

const contagensNos = {};
for (const n of nos.values()) contagensNos[n.tipo] = (contagensNos[n.tipo] || 0) + 1;
const contagensArestas = {};
for (const a of arestas) contagensArestas[a.tipo] = (contagensArestas[a.tipo] || 0) + 1;

const meta = {
  natureza: 'Grafo derivado: relações explícitas somente onde a fonte ' +
    'afirma, cada aresta com fonte. Sem pré-requisito/progressão ' +
    '(a BNCC não publica essas relações) e sem relação inferida ' +
    'por similaridade.',
  gerado_por: 'scripts/gerar-grafo-derivado.mjs',
  fontes: [FONTE_CATALOGO, FONTE_MATRIZ],
  contagens: {
    nos: nos.size,
    arestas: arestas.length,
    nos_por_tipo: contagensNos,
    arestas_por_tipo: contagensArestas,
    habilidades: catalogo.length,
    habilidades_matriz_edm: Object.values(indice)
      .filter((h) => h.objetos_edm.length).length,
  },
};

const grafo = {
  meta,
  nos: [...nos.values()].sort((a, b) => a.id.localeCompare(b.id)),
  arestas: arestas.sort((a, b) =>
    `${a.de}|${a.tipo}|${a.para}`.localeCompare(`${b.de}|${b.tipo}|${b.para}`)),
};
fs.writeFileSync(path.join(root, 'data/grafo_derivado.json'),
  JSON.stringify(grafo, null, 1) + '\n');

const leve = { meta, habilidades: indice };
fs.writeFileSync(path.join(root, 'app/static/grafo-derivado.json'),
  JSON.stringify(leve) + '\n');

console.log('nós', nos.size, contagensNos);
console.log('arestas', arestas.length, contagensArestas);
console.log('matriz', meta.contagens.habilidades_matriz_edm);
