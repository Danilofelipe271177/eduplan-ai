// Gera a camada de leitura da matriz EDM (MEC/SEB, dez/2026) para o
// frontend a partir do dado versionado da Fase 0
// (data/matriz_edm_mec_2026.json). O catálogo de 2.330 não é tocado:
// a matriz é recorte avaliativo sobre 109 habilidades de Computação.
//
// Uso: node scripts/gerar-matriz-edm-frontend.mjs
// Saída: app/static/matriz-edm-mec-2026.json (carregado sob demanda
// pela ficha da habilidade e pela busca; fora do pré-cache do SW).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fonte = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'matriz_edm_mec_2026.json'), 'utf8'),
);

const habilidades = {};
const objetos = [];

for (const etapa of fonte.etapas) {
  for (const objeto of etapa.objetos) {
    const codigosObjeto = new Set();
    for (const celula of objeto.celulas) {
      for (const enunciado of celula.enunciados) {
        for (const codigo of enunciado.codigos_bncc || []) {
          codigosObjeto.add(codigo);
          if (!habilidades[codigo]) {
            habilidades[codigo] = { etapa: etapa.nome, celulas: [], descritores: [] };
          }
          habilidades[codigo].celulas.push({
            objeto: objeto.nome,
            eixo_conhecimento: objeto.eixo_conhecimento,
            eixo_cognitivo: celula.eixo_cognitivo,
            enunciado: enunciado.texto,
            tipo: enunciado.tipo,
            referencia_normativa: enunciado.referencia_normativa,
          });
        }
      }
    }
    objetos.push({
      etapa: etapa.nome,
      numero: objeto.numero,
      nome: objeto.nome,
      eixo_conhecimento: objeto.eixo_conhecimento,
      codigos: [...codigosObjeto].sort(),
    });
  }
}

for (const descritor of fonte.descritores) {
  for (const codigo of descritor.codigos_bncc || []) {
    if (!habilidades[codigo]) continue;
    habilidades[codigo].descritores.push({
      codigo: descritor.codigo,
      objeto: descritor.objeto,
      eixo_cognitivo: descritor.eixo_cognitivo,
      descritor: descritor.descritor,
      contexto: descritor.contexto,
      complexidade: descritor.complexidade,
      evidencia_esperada: descritor.evidencia_esperada,
      tipo: descritor.tipo,
      referencia_normativa: descritor.referencia_normativa,
      pagina: descritor.pagina,
    });
  }
}

// Complementos sem código BNCC (Resolução CNE/CEB nº 2/2025 e guia
// EDM): não são habilidade, entram como sugestão transversal nomeada
// com referência normativa (Fase 4). Nunca somam às 109.
const complementos = fonte.descritores
  .filter((d) => !(d.codigos_bncc || []).length && d.codigo)
  .map((d) => ({
    codigo: d.codigo,
    etapa: {
      anos_iniciais: 'Anos Iniciais do Ensino Fundamental',
      anos_finais: 'Anos Finais do Ensino Fundamental',
      ensino_medio: 'Ensino Médio',
    }[d.etapa] || d.etapa,
    objeto: d.objeto,
    eixo_cognitivo: d.eixo_cognitivo,
    enunciado: d.habilidade_enunciado,
    descritor: d.descritor,
    evidencia_esperada: d.evidencia_esperada,
    tipo: 'complemento',
    referencia_normativa: d.referencia_normativa,
    pagina: d.pagina,
  }));

const saida = {
  fonte: {
    titulo: fonte.fonte.titulo,
    orgao: 'MEC/SEB',
    local_data: fonte.fonte.local_data,
    anexo: fonte.fonte.anexo,
    natureza: 'Recorte avaliativo sobre 109 das 141 habilidades de Computação, não currículo.',
  },
  total_habilidades: Object.keys(habilidades).length,
  habilidades,
  objetos,
  complementos,
};

if (saida.total_habilidades !== 109) {
  throw new Error(`Matriz EDM: esperadas 109 habilidades, geradas ${saida.total_habilidades}`);
}

const destino = path.join(root, 'app', 'static', 'matriz-edm-mec-2026.json');
fs.writeFileSync(destino, JSON.stringify(saida) + '\n');
console.log(`matriz-edm: ${saida.total_habilidades} habilidades, ${objetos.length} objetos -> ${path.relative(root, destino)}`);
