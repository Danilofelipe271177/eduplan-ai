// recursos-selector.js — catálogo curado de recursos digitais no cliente
// Carrega /static/recursos_catalog.json uma única vez (cache em window.__RECURSOS_CATALOG),
// resolve ids vindos da IA para objetos completos e ranqueia sugestões localmente.

window.RecursosSelector = (function () {
  const CATALOG_URLS = ['./static/recursos_catalog.json', '/static/recursos_catalog.json'];
  const STATUS_URLS = ['./static/recursos_link_status.json', '/static/recursos_link_status.json'];
  const LIMITE_PADRAO = 8;
  const MIX_GRUPOS = [['video'], ['app', 'ferramenta'], ['dica']];
  let carregando = null;

  const norm = (valor) => {
    if (typeof window.normKey === 'function') return window.normKey(valor);
    if (valor === null || valor === undefined) return '';
    return String(valor)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[ºª°]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  };

  const catalogo = () => (Array.isArray(window.__RECURSOS_CATALOG) ? window.__RECURSOS_CATALOG : []);

  // Estado do link da última verificação periódica (arquivo separado do
  // catálogo curado). Sem checagem registrada: "nao_conferido", sem data
  // inventada. Dica sem URL não tem link para conferir.
  const comStatusLink = (item) => {
    if (!item || typeof item !== 'object' || !item.url) return item;
    const mapa = (window.__RECURSOS_LINK_STATUS && typeof window.__RECURSOS_LINK_STATUS === 'object')
      ? window.__RECURSOS_LINK_STATUS : {};
    const status = mapa[item.id];
    const copia = { ...item };
    if (status && status.status) {
      copia.link_status = status.status;
      if (status.verificado_em) copia.link_verificado_em = status.verificado_em;
      if (status.substituido_por) copia.link_substituido_por = status.substituido_por;
      if (status.ultima_tentativa) copia.link_ultima_tentativa = status.ultima_tentativa;
    } else if (!copia.link_status) {
      copia.link_status = 'nao_conferido';
    }
    return copia;
  };
  const linkQuebrado = (item) => !!(item && item.link_status === 'quebrado');
  const dataBr = (iso) => {
    const partes = String(iso || '').slice(0, 10).split('-');
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : String(iso || '');
  };
  // Texto + tom dos três estados aprovados, para a linha da fonte do card.
  const statusLinkInfo = (recurso) => {
    if (!recurso || !recurso.url) return null;
    const item = comStatusLink(recurso);
    if (item.link_substituido_em) {
      return { texto: `link substituído em ${dataBr(item.link_substituido_em)}`, tom: 'ambar', substituido: true };
    }
    if (item.link_status !== 'quebrado' && item.link_verificado_em) {
      return { texto: `✓ link conferido em ${dataBr(item.link_verificado_em)}`, tom: 'verde', substituido: false };
    }
    return { texto: 'link ainda não conferido', tom: 'cinza', substituido: false };
  };
  const equivalente = (quebrado, acervo, vistos) => {
    const vivos = acervo.map(comStatusLink).filter((r) => r && r.id !== quebrado.id && !linkQuebrado(r));
    const indicado = vivos.find((r) => r.id === quebrado.link_substituido_por);
    const tags = new Set(Array.isArray(quebrado.tags) ? quebrado.tags : []);
    const habilidades = new Set(Array.isArray(quebrado.habilidades) ? quebrado.habilidades : []);
    const pontos = (r) => 3 * (Array.isArray(r.habilidades) ? r.habilidades.filter((h) => habilidades.has(h)).length : 0)
      + 2 * (r.disciplina === quebrado.disciplina ? 1 : 0)
      + 3 * (r.tipo === quebrado.tipo ? 1 : 0)
      + (Array.isArray(r.tags) ? r.tags.filter((t) => tags.has(t)).length : 0);
    const ordenados = vivos.slice().sort((a, b) => (pontos(b) - pontos(a)) || String(a.id).localeCompare(String(b.id)));
    const candidatos = indicado ? [indicado, ...ordenados] : ordenados;
    for (const cand of candidatos) {
      if (!cand.id || vistos.has(cand.id)) continue;
      const parentesco = cand === indicado || cand.disciplina === quebrado.disciplina
        || (Array.isArray(cand.habilidades) && cand.habilidades.some((h) => habilidades.has(h)));
      if (!parentesco) continue;
      return { ...cand, link_substituido_em: quebrado.link_ultima_tentativa || cand.link_verificado_em || '', link_substitui_id: quebrado.id };
    }
    return null;
  };

  // Desempate estável (FNV-1a 32-bit): igual para a mesma consulta, muda entre consultas.
  const _hashEstavel = (texto) => {
    const valor = String(texto === null || texto === undefined ? '' : texto);
    let hash = 0x811c9dc5;
    for (let i = 0; i < valor.length; i++) {
      hash ^= valor.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
  };

  const tipoDo = (item) => (item && typeof item.tipo === 'string' ? norm(item.tipo) : '');

  const faixaDaSerie = (serie) => {
    const texto = norm(serie);
    if (!texto) return '';
    const etapa = (window.skillSelection && typeof window.skillSelection.etapaDeSerie === 'function')
      ? window.skillSelection.etapaDeSerie(serie)
      : '';
    if (etapa === 'Ensino Médio' || texto.indexOf('medio') !== -1) return 'ensino_medio';
    if (etapa === 'Educação Infantil' || texto.indexOf('infantil') !== -1
      || /(^|[^a-z0-9])ei([^a-z0-9]|$)/.test(texto)) return 'educacao_infantil';
    const achado = texto.match(/(\d+)/);
    if (!achado) return '';
    const ano = parseInt(achado[1], 10);
    if (ano >= 1 && ano <= 5) return 'anos_iniciais';
    if (ano >= 6 && ano <= 9) return 'anos_finais';
    return '';
  };

  const PALAVRAS_VAZIAS = [
    'sobre', 'para', 'como', 'uma', 'umas', 'entre', 'mais', 'muito', 'pela', 'pelo',
    'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'isso', 'aquele', 'aquela',
    'quando', 'onde', 'qual', 'quais', 'desde', 'durante', 'após', 'antes', 'aula',
    'aulas', 'aluno', 'alunos', 'professor', 'ensino', 'fundamental', 'medio', 'serie'
  ];

  const palavrasDoTema = (tema) => norm(tema)
    .split(/[^a-z0-9]+/)
    .filter((palavra) => palavra.length >= 4 && PALAVRAS_VAZIAS.indexOf(palavra) === -1);

  async function loadRecursosCatalog() {
    if (Array.isArray(window.__RECURSOS_CATALOG)) return window.__RECURSOS_CATALOG;
    if (carregando) return carregando;
    carregando = (async () => {
      let itensAchados = [];
      for (const url of CATALOG_URLS) {
        try {
          const resposta = await fetch(url);
          if (!resposta.ok) continue;
          const dados = await resposta.json();
          itensAchados = Array.isArray(dados) ? dados : (dados && Array.isArray(dados.recursos) ? dados.recursos : []);
          break;
        } catch (err) {
          itensAchados = [];
        }
      }
      for (const url of STATUS_URLS) {
        try {
          const resposta = await fetch(url);
          if (!resposta.ok) continue;
          const dados = await resposta.json();
          window.__RECURSOS_LINK_STATUS = (dados && dados.recursos && typeof dados.recursos === 'object')
            ? dados.recursos : {};
          break;
        } catch (err) { /* sem status: tudo "ainda não conferido" */ }
      }
      window.__RECURSOS_CATALOG = itensAchados.map(comStatusLink);
      return window.__RECURSOS_CATALOG;
    })();
    return carregando;
  }

  function resolveRecursosIds(ids) {
    const lista = Array.isArray(ids) ? ids : [];
    if (lista.length === 0) return [];
    if (!Array.isArray(window.__RECURSOS_CATALOG)) loadRecursosCatalog();
    const acervo = catalogo();
    if (acervo.length === 0) return [];
    const resolvidos = [];
    const vistos = new Set();
    const pedidos = new Set(lista.filter((id) => typeof id === 'string'));
    lista.forEach((id) => {
      if (typeof id !== 'string' || !id || vistos.has(id)) return;
      const bruto = acervo.find((item) => item && item.id === id);
      if (!bruto) return;
      const achado = comStatusLink(bruto);
      if (linkQuebrado(achado)) {
        const substituto = equivalente(achado, acervo, new Set([...vistos, ...pedidos]));
        if (substituto) { vistos.add(substituto.id); resolvidos.push(substituto); }
        return;
      }
      vistos.add(id);
      resolvidos.push(achado);
    });
    return resolvidos;
  }

  const grupoDoTipo = (tipo) => {
    for (const grupo of MIX_GRUPOS) {
      if (grupo.indexOf(tipo) !== -1) return grupo;
    }
    return null;
  };

  // Mix garantido: >=1 video, >=1 app/ferramenta e >=1 dica quando limite >= 3 e há
  // candidatos com score > 0. A troca mantém a quantidade de itens, remove sempre o pior
  // elegível e só admite item positivo (ou neutro que não piore o score total).
  const aplicarMix = (ordenados, limiteFinal) => {
    const escolhidos = ordenados.slice(0, limiteFinal);
    if (limiteFinal < 3 || !ordenados.some((entrada) => entrada.score > 0)) return escolhidos;

    MIX_GRUPOS.forEach((grupo) => {
      const doGrupo = (entrada) => grupo.indexOf(tipoDo(entrada.item)) !== -1;
      if (escolhidos.some(doGrupo)) return;
      const entrada = ordenados.find((cand) => doGrupo(cand) && escolhidos.indexOf(cand) === -1);
      if (!entrada) return;

      let pior = null;
      escolhidos.forEach((cand) => {
        const grupoCand = grupoDoTipo(tipoDo(cand.item));
        if (grupoCand && escolhidos.filter((x) => grupoCand.indexOf(tipoDo(x.item)) !== -1).length < 2) return;
        if (!pior || cand.pos > pior.pos) pior = cand;
      });
      if (!pior) return;
      if (entrada.score <= 0 && entrada.score < pior.score) return;

      escolhidos[escolhidos.indexOf(pior)] = entrada;
    });

    return escolhidos;
  };

  function selectRecursos(dados, limite) {
    const acervo = catalogo();
    if (acervo.length === 0) return [];
    const alvo = dados || {};
    const limiteFinal = (typeof limite === 'number' && isFinite(limite) && limite > 0)
      ? Math.floor(limite)
      : LIMITE_PADRAO;
    const disciplina = norm(alvo.disciplina);
    const faixa = faixaDaSerie(alvo.serie);
    const codigos = (Array.isArray(alvo.habilidades) ? alvo.habilidades : [])
      .map((hab) => (typeof hab === 'string' ? hab : ((hab && (hab.codigo || hab.code)) || '')))
      .filter(Boolean);
    const palavras = palavrasDoTema(alvo.tema);
    const chaveConsulta = `${norm(alvo.disciplina)}|${norm(alvo.serie)}|${norm(alvo.tema)}`;

    const pontuados = acervo.map(comStatusLink)
      .filter((item) => !linkQuebrado(item))
      .map((item, indice) => {
      if (!item || typeof item !== 'object') return { item, score: -1, indice, hash: 0 };
      let score = 0;
      const habilidades = Array.isArray(item.habilidades) ? item.habilidades : [];
      codigos.forEach((codigo) => {
        if (habilidades.indexOf(codigo) !== -1) score += 3;
      });
      if (disciplina && norm(item.disciplina) === disciplina) score += 2;
      if (faixa && Array.isArray(item.serie_faixa) && item.serie_faixa.indexOf(faixa) !== -1) score += 1;
      if (palavras.length > 0) {
        const tags = (Array.isArray(item.tags) ? item.tags : []).map(norm).join(' ');
        const texto = `${norm(item.titulo)} ${norm(item.descricao)} ${tags}`;
        if (palavras.some((palavra) => texto.indexOf(palavra) !== -1)) score += 1;
      }
      return { item, score, indice, hash: _hashEstavel(`${chaveConsulta}|${item.id}`) };
    });

    const ordenados = pontuados
      .filter((entrada) => entrada.item)
      .sort((a, b) => (b.score - a.score) || (a.hash - b.hash) || (a.indice - b.indice));
    ordenados.forEach((entrada, pos) => { entrada.pos = pos; });

    return aplicarMix(ordenados, limiteFinal)
      .slice()
      .sort((a, b) => a.pos - b.pos)
      .map((entrada) => entrada.item);
  }

  return { loadRecursosCatalog, resolveRecursosIds, selectRecursos, comStatusLink, statusLinkInfo, linkQuebrado };
})();
