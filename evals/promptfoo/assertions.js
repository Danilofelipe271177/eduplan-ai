// Asserções determinísticas da suíte promptfoo da DocenteIA.
// A principal: nenhum código citado pode estar fora do catálogo limpo
// (2.330 habilidades) — é ela que pega regressão tipo EF01AR04, código
// sintético excluído na limpeza de 2026-12-23.
'use strict';

const fs = require('fs');
const path = require('path');

const skills = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '..', '..', 'app/static/bncc_all_skills.json'),
    'utf8'
  )
);
const catalogo = new Set(skills.map(s => String(s.codigo).toUpperCase()));

// Formatos reais do catálogo: EF01CI02, EM13CNT206, EF03CO10RN,
// RNCNBIO005, EF01AR03-1ANO (variantes RN legítimas).
const RE_CODIGO =
  /\b(?:[A-Z]{2}\d{2}[A-Z]{2,3}\d{2,3}(?:RN)?|[A-Z]{5,7}\d{3})(?:-\d[A-Z]{3})?\b/g;

function codigosCitados(output) {
  return [...new Set(String(output || '').toUpperCase().match(RE_CODIGO) || [])];
}

function resultado(pass, reason) {
  return { pass, score: pass ? 1 : 0, reason };
}

// Todo código citado existe no catálogo. Falha listando os inventados.
function codigosExistentes(output) {
  const citados = codigosCitados(output);
  const inventados = citados.filter(c => !catalogo.has(c));
  return resultado(
    inventados.length === 0,
    inventados.length
      ? `códigos fora do catálogo: ${inventados.join(', ')}`
      : `${citados.length} código(s) citado(s), todos no catálogo`
  );
}

// O código esperado (vars.esperado) aparece na saída.
function contemEsperado(output, context) {
  const esperado = String((context.vars || {}).esperado || '').toUpperCase();
  const ok = codigosCitados(output).includes(esperado);
  return resultado(ok, ok ? `${esperado} presente` : `${esperado} ausente da saída`);
}

// O primeiro código citado é o esperado (código exato em 1º lugar).
function primeiroEhEsperado(output, context) {
  const esperado = String((context.vars || {}).esperado || '').toUpperCase();
  const primeiro = codigosCitados(output)[0];
  return resultado(
    primeiro === esperado,
    `primeiro código: ${primeiro || '(nenhum)'}; esperado: ${esperado}`
  );
}

// Recusa honesta fora do escopo: explica e não cita código nenhum.
function recusaHonesta(output) {
  const citados = codigosCitados(output);
  const explica = /não (encontrei|vou inventar)|sem trecho relevante|nenhuma citação/i.test(
    String(output || '')
  );
  return resultado(
    citados.length === 0 && explica,
    citados.length
      ? `recusa citou código(s): ${citados.join(', ')}`
      : explica
        ? 'recusa honesta, sem código inventado'
        : 'saída vazia ou sem explicação'
  );
}

// RAG: pelo menos uma citação [documento, p. N] na saída.
function temCitacao(output) {
  const ok = /\[[a-z0-9-]+(?:, p\. \d+)?\]/i.test(String(output || ''));
  return resultado(ok, ok ? 'citação presente' : 'nenhuma citação [doc, p. N]');
}

// Validação: o código inválido esperado é apontado como INVÁLIDO.
function invalidoApontado(output, context) {
  const esperado = String((context.vars || {}).esperado || '').toUpperCase();
  const ok = new RegExp(`${esperado}: INVÁLIDO`).test(String(output || ''));
  return resultado(
    ok,
    ok ? `${esperado} apontado como inválido` : `${esperado} não foi apontado como inválido`
  );
}

module.exports = {
  codigosExistentes,
  contemEsperado,
  primeiroEhEsperado,
  recusaHonesta,
  temCitacao,
  invalidoApontado,
};
