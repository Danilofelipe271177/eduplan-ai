// EixoTheme — mapa nome do eixo de Computacao -> slug -> classe CSS.
// Script CLÁSSICO (sem import/export), mesmo idioma de deleted-ids.js:
// carregado via <script> antes dos arquivos text/babel, expõe
// window.EixoTheme para componentes/views.
//
// A PALETA NÃO VIVE AQUI: este módulo só mapeia `eixo` -> slug (`pc`/`md`/`cd`)
// -> classe (`eixo--pc` etc.). As cores dos `eixo--*` são definidas no
// styles.css (Task 2) — se esperava hex/rgb aqui, procure lá.
//
// Regra de ouro: entrada desconhecida, vazia, null ou undefined nunca produz
// cor nem lança — devolve null/''. O casamento é por IGUALDADE do nome
// normalizado (trim + minúsculas + sem acento), nunca includes/prefixo:
// 'Mundo Digital & Cultura Digital' NÃO é eixo nenhum.
(function () {
  function normalizar(texto) {
    return String(texto || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // Ordem da legenda: pc, md, cd.
  const EIXOS = [
    { slug: 'pc', nome: 'Pensamento Computacional', curto: 'Pensamento Comp.' },
    { slug: 'md', nome: 'Mundo Digital', curto: 'Mundo Digital' },
    { slug: 'cd', nome: 'Cultura Digital', curto: 'Cultura Digital' },
  ];

  const POR_NOME = {};
  EIXOS.forEach((eixo) => { POR_NOME[normalizar(eixo.nome)] = eixo; });

  // Aceita string (nome do eixo) ou objeto skill ({eixo}).
  function infoDe(entrada) {
    if (entrada === null || entrada === undefined) return null;
    const texto = (typeof entrada === 'object') ? entrada.eixo : entrada;
    return POR_NOME[normalizar(texto)] || null;
  }

  function lista() { return EIXOS.slice(); }

  function info(entrada) { return infoDe(entrada); }

  function classe(entrada) {
    const eixo = infoDe(entrada);
    return eixo ? `eixo--${eixo.slug}` : '';
  }

  function nome(entrada) {
    const eixo = infoDe(entrada);
    return eixo ? eixo.nome : '';
  }

  // Map de codigo -> slug; skills sem codigo ou sem eixo conhecido são descartadas.
  function mapa(pool) {
    const m = new Map();
    const skills = Array.isArray(pool) ? pool : [];
    skills.forEach((skill) => {
      if (!skill || typeof skill !== 'object') return;
      const eixo = infoDe(skill);
      if (!skill.codigo || !eixo) return;
      m.set(String(skill.codigo), eixo.slug);
    });
    return m;
  }

  // Nunca lança: codigo ausente, pool vazio/ausente ou skill não encontrada -> null.
  function doCodigo(codigo, pool) {
    if (!codigo) return null;
    const skills = pool || window._bncc_skills_cache || [];
    if (!Array.isArray(skills)) return null;
    const alvo = String(codigo);
    const skill = skills.find((s) => s && String(s.codigo) === alvo) || null;
    const eixo = skill ? infoDe(skill) : null;
    return eixo ? eixo.slug : null;
  }

  window.EixoTheme = {
    lista,
    info,
    classe,
    nome,
    mapa,
    doCodigo,
  };
})();
