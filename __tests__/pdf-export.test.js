// Fluxo do botão "PDF" do plano de aula (app/static/js/services/exports.js):
//   1. primário  -> POST /api/export/pdf (PDF vetorial gerado com reportlab);
//   2. falha     -> fallback html2pdf fotografando #a4-plan-sheet;
//   3. sem html2pdf -> window.print() (impressão nativa).
const fs = require('fs');
const path = require('path');

const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');

eval(ler('app/static/js/utils/plan-normalizer.js'));
eval(ler('app/static/js/services/exports.js'));

const PLANO = {
  id: 'plan-jest-01',
  tema: 'Propagação do Calor',
  serie: '7º Ano',
  disciplina: 'Ciências',
  habilidades: [{ codigo: 'EF07CI07', descricao: 'Trocas de calor' }],
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('exportPlanToA4PDF', () => {
  let clickSpy;
  let downloads;
  let notificacoes;

  beforeEach(() => {
    downloads = [];
    notificacoes = [];
    global.fetch = jest.fn();
    window.showNotification = (msg) => notificacoes.push(msg);
    window.URL.createObjectURL = jest.fn(() => 'blob:plano-pdf');
    window.URL.revokeObjectURL = jest.fn();
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function click() { downloads.push(this.download); });
    document.body.innerHTML = '<div id="a4-plan-sheet"></div>';
    delete window.html2pdf;
    window.print = jest.fn();
  });

  afterEach(() => {
    clickSpy.mockRestore();
    delete window.showNotification;
    document.body.innerHTML = '';
  });

  const respostaPdf = (bytes = 4096) => ({
    ok: true,
    status: 200,
    headers: { get: (h) => (h === 'content-type' ? 'application/pdf' : null) },
    blob: async () => new Blob([new Uint8Array(bytes)]),
  });

  test('usa o backend reportlab e baixa o PDF sem tocar no html2pdf', async () => {
    fetch.mockResolvedValueOnce(respostaPdf());

    await window.exportPlanToA4PDF(PLANO);

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('/api/export/pdf');
    expect(options.method).toBe('POST');

    const payload = JSON.parse(options.body);
    expect(payload.tema).toBe('Propagação do Calor');
    expect(payload.habilidades[0].codigo).toBe('EF07CI07');

    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toMatch(/^plano_aula_propaga/);
    expect(downloads[0]).toMatch(/\.pdf$/);
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:plano-pdf');
    expect(notificacoes).toContain('Download do PDF do Plano concluído com sucesso!');
    expect(window.print).not.toHaveBeenCalled();
  });

  test('resposta sem PDF (html de erro) cai no fallback html2pdf', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      headers: { get: () => 'application/json' },
      blob: async () => new Blob(['erro']),
    });

    const save = jest.fn(async () => undefined);
    const from = jest.fn(() => ({ save }));
    const set = jest.fn(() => ({ from }));
    window.html2pdf = jest.fn(() => ({ set }));

    await window.exportPlanToA4PDF(PLANO);
    await esperar(320);

    expect(window.html2pdf).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith(expect.anything());
    expect(save).toHaveBeenCalledTimes(1);
    expect(downloads).toEqual([]);
    expect(notificacoes).toContain('Servidor indisponível: gerando PDF localmente...');
  });

  test('sem html2pdf (ou offline puro) a rota de emergência é window.print()', async () => {
    fetch.mockRejectedValueOnce(new Error('offline'));

    await window.exportPlanToA4PDF(PLANO);
    await esperar(320);

    expect(window.html2pdf).toBeUndefined();
    expect(window.print).toHaveBeenCalledTimes(1);
    expect(downloads).toEqual([]);
  });

  test('sem plano ativo não tenta chamar a API', async () => {
    await window.exportPlanToA4PDF(null);

    expect(fetch).not.toHaveBeenCalled();
    expect(window.print).toHaveBeenCalledTimes(1);
  });
});
