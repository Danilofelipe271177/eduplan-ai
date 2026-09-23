// Tests for services/api.js — sendContact (Fale Conosco)
const fs = require('fs');
const path = require('path');

// Load the source file (same pattern as api.test.js: eval + window)
const sourceCode = fs.readFileSync(
  path.join(__dirname, '../app/static/js/services/api.js'),
  'utf8'
);

eval(sourceCode);

describe('api.sendContact', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
    // Garante online por padrao (jsdom pode variar)
    try {
      Object.defineProperty(window.navigator, 'onLine', {
        value: true,
        configurable: true,
      });
    } catch (e) {}
  });

  afterEach(() => {
    jest.restoreAllMocks();
    try {
      Object.defineProperty(window.navigator, 'onLine', {
        value: true,
        configurable: true,
      });
    } catch (e) {}
  });

  test('window.api.sendContact existe e e funcao', () => {
    expect(window.api).toBeDefined();
    expect(typeof window.api.sendContact).toBe('function');
  });

  test('sucesso 200 retorna protocol', async () => {
    global.fetch.mockResolvedValueOnce({
      status: 200,
      ok: true,
      json: async () => ({ status: 'success', protocol: 'NATE-20250101-ABCD' }),
    });
    const data = await window.api.sendContact({
      name: 'Maria Silva',
      email: 'maria@example.com',
      message: 'Ola, preciso de ajuda.',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({ method: 'POST' })
    );
    expect(data.protocol).toBe('NATE-20250101-ABCD');
  });

  test('429 lanca mensagem de limite', async () => {
    global.fetch.mockResolvedValueOnce({
      status: 429,
      ok: false,
      json: async () => ({}),
    });
    await expect(
      window.api.sendContact({
        name: 'Maria Silva',
        email: 'maria@example.com',
        message: 'Ola',
      })
    ).rejects.toThrow(/Limite de envios atingido/);
  });

  test('navigator.onLine=false lanca erro OFFLINE', async () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      configurable: true,
    });
    await expect(
      window.api.sendContact({
        name: 'Maria Silva',
        email: 'maria@example.com',
        message: 'Ola',
      })
    ).rejects.toThrow(/OFFLINE/);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
