// Módulo EduDocs (Abrir no Docs sem OAuth) — testes reais da função,
// sem mock substituindo a exportação: clipboard e window.open são os
// dublês de navegador, o conteúdo e o fluxo são os de produção.
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
eval(ler('app/static/js/services/exports.js'));
eval(ler('app/static/js/services/google-docs.js'));

const planoBase = {
  tema: 'Estados físicos da matéria',
  serie_componente: '6º Ano: Ciências',
  duracao: '100 min',
  metodologia: 'Investigativa',
  visao_geral: 'Observar mudanças de estado.',
  habilidades: [{ codigo: 'EF06CI01', descricao: 'Classificar misturas.' }],
  materiais_necessarios: ['Gelo', 'Copo'],
  atividades: [{ titulo: 'Experimento', descricao: 'Derreter o gelo.' }],
  avaliacao: { ticket_saida: 'Explique a fusão.', resposta_exemplar: 'Sólido vira líquido.' },
  recursos_digitais: [{
    titulo: 'Portal NetEscola', tipo: 'ferramenta', url: 'https://exemplo.test/recurso',
    fonte: 'NetEscola/GO', descricao: 'Página oficial.',
  }],
};

function mockClipboardRico() {
  const escritos = [];
  window.ClipboardItem = class { constructor(dados) { this.dados = dados; } };
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      write: jest.fn(async (itens) => { escritos.push(itens); }),
      writeText: jest.fn(async () => {}),
    },
  });
  return escritos;
}

describe('EduDocs — conteúdo do plano', () => {
  test('DUA ligado leva selo, título, habilidade e recurso com fonte', () => {
    const html = window.EduDocs.htmlDoPlano({ ...planoBase, dua_ativo: true });
    expect(html).toContain('<h1>Estados físicos da matéria</h1>');
    expect(html).toContain('DUA ATIVO');
    expect(html).toContain('EF06CI01');
    expect(html).toContain('Portal NetEscola');
    expect(html).toContain('Fonte: NetEscola/GO');
    expect(html).toContain('Explique a fusão.');
  });

  test('DUA desligado não leva selo', () => {
    const html = window.EduDocs.htmlDoPlano({ ...planoBase, dua_ativo: false });
    expect(html).not.toContain('DUA ATIVO');
  });

  test('texto puro acompanha o HTML sem tags', () => {
    const texto = window.EduDocs.textoDoPlano({ ...planoBase, dua_ativo: true });
    expect(texto).toContain('Estados físicos da matéria');
    expect(texto).toContain('DUA ATIVO');
    expect(texto).not.toContain('<h1>');
  });

  test('escapa HTML do conteúdo (sem injeção no documento colado)', () => {
    const html = window.EduDocs.htmlDoPlano({ tema: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('EduDocs — conteúdo do material', () => {
  test('questões, alternativas e gabarito vão completos', () => {
    const { html, texto } = window.EduDocs.htmlDoMaterial({
      title: 'Dever de casa',
      instructions: 'Responda no caderno.',
      questions: [{ statement: 'O gelo derrete a?', options: ['0 °C', '50 °C'] }],
      answer_key: [{ number: 1, answer: 'A', comment: 'Fusão.' }],
    });
    expect(html).toContain('<h1>Dever de casa</h1>');
    expect(html).toContain('O gelo derrete a?');
    expect(html).toContain('0 °C');
    expect(html).toContain('Gabarito');
    expect(texto).toContain('Dever de casa');
  });
});

describe('EduDocs.abrir — fluxo real', () => {
  beforeEach(() => {
    window.showNotification = jest.fn();
  });

  test('sucesso: copia rico antes de abrir docs.new e avisa para colar', async () => {
    const escritos = mockClipboardRico();
    const ordem = [];
    navigator.clipboard.write.mockImplementation(async (itens) => { ordem.push('copiar'); escritos.push(itens); });
    window.open = jest.fn(() => { ordem.push('abrir'); return {}; });
    const eventos = [];
    const ouvinte = (e) => eventos.push(e.detail);
    window.addEventListener('eduplan:docs-export', ouvinte);

    const resultado = await window.openPlanInGoogleDocs({ ...planoBase, dua_ativo: true }, []);

    window.removeEventListener('eduplan:docs-export', ouvinte);
    expect(resultado.motivo).toBeNull();
    expect(resultado.copiado).toBe(true);
    expect(resultado.formato).toBe('rico');
    expect(ordem).toEqual(['copiar', 'abrir']);
    expect(window.open).toHaveBeenCalledWith('https://docs.new', '_blank', 'noopener');
    const item = escritos[0][0];
    expect(Object.keys(item.dados).sort()).toEqual(['text/html', 'text/plain']);
    expect(eventos[0].copiado).toBe(true);
    expect(eventos[0].abaAberta).toBe(true);
    expect(window.showNotification.mock.calls[0][0]).toContain('Cole no documento em branco');
  });

  test('popup bloqueado: cópia vale, motivo popup e instruções pelo evento', async () => {
    mockClipboardRico();
    window.open = jest.fn(() => null);
    const eventos = [];
    const ouvinte = (e) => eventos.push(e.detail);
    window.addEventListener('eduplan:docs-export', ouvinte);

    const resultado = await window.openSupportMaterialInGoogleDocs(
      { title: 'Material', instructions: 'Faça.' }, null, planoBase,
    );

    window.removeEventListener('eduplan:docs-export', ouvinte);
    expect(resultado.motivo).toBe('popup');
    expect(resultado.copiado).toBe(true);
    expect(eventos[0].motivo).toBe('popup');
    expect(eventos[0].abaAberta).toBe(false);
  });

  test('cópia negada: não abre aba, não afirma sucesso, motivo copia', async () => {
    window.ClipboardItem = class { constructor(dados) { this.dados = dados; } };
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: jest.fn(async () => { throw new Error('negado'); }),
        writeText: jest.fn(async () => { throw new Error('negado'); }),
      },
    });
    window.open = jest.fn(() => ({}));

    const resultado = await window.openPlanInGoogleDocs(planoBase, []);

    expect(resultado.motivo).toBe('copia');
    expect(resultado.copiado).toBe(false);
    expect(window.open).not.toHaveBeenCalled();
    expect(window.showNotification.mock.calls[0][0]).toContain('Não foi possível copiar');
  });

  test('sem ClipboardItem cai para texto puro e declara o formato', async () => {
    delete window.ClipboardItem;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: jest.fn(async () => {}) },
    });
    window.open = jest.fn(() => ({}));

    const resultado = await window.openPlanInGoogleDocs(planoBase, []);

    expect(resultado.copiado).toBe(true);
    expect(resultado.formato).toBe('texto');
    expect(navigator.clipboard.writeText.mock.calls[0][0]).toContain('Estados físicos da matéria');
  });

  test('clique duplo durante a cópia não copia nem abre duas vezes', async () => {
    let liberar;
    window.ClipboardItem = class { constructor(dados) { this.dados = dados; } };
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: jest.fn(() => new Promise((resolve) => { liberar = resolve; })),
        writeText: jest.fn(async () => {}),
      },
    });
    window.open = jest.fn(() => ({}));

    const primeira = window.openPlanInGoogleDocs(planoBase, []);
    const segunda = await window.openPlanInGoogleDocs(planoBase, []);
    expect(segunda.motivo).toBe('em-andamento');
    liberar();
    const resultado = await primeira;
    expect(resultado.copiado).toBe(true);
    expect(navigator.clipboard.write).toHaveBeenCalledTimes(1);
    expect(window.open).toHaveBeenCalledTimes(1);
  });
});

describe('ligação nos três lugares e no modal', () => {
  const index = ler('app/static/index.html');
  const app = ler('app/static/app.jsx');
  const modal = ler('app/static/js/components/DocsExportModal.jsx');

  test('google-docs.js carrega antes de exports.js', () => {
    expect(index.indexOf('google-docs.js')).toBeGreaterThan(-1);
    expect(index.indexOf('google-docs.js')).toBeLessThan(index.indexOf('services/exports.js'));
  });

  test('app renderiza o modal pelo evento do EduDocs', () => {
    expect(app).toContain("addEventListener('eduplan:docs-export'");
    expect(app).toContain('<window.DocsExportModal');
  });

  test('modal sem defeitos antigos: acentos, sem escape duplo, copiar rico aguardado', () => {
    expect(modal).toContain('Conteúdo copiado');
    expect(modal).not.toContain('Conteudo');
    expect(modal).not.toContain("replace(/&/g, '&amp;')");
    expect(modal).toContain('EduDocs.copiar');
    expect(modal).toContain('await');
  });

  test('menu Exportar não promete documento criado automaticamente', () => {
    const lesson = ler('app/static/js/views/LessonPlan.jsx');
    expect(lesson).not.toContain('Abre uma cópia editável na sua conta Google');
    expect(lesson).toContain('Copia o plano para colar num documento em branco');
  });
});
