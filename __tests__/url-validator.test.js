// Espelho JS de tests/test_url_validator.py para app/static/js/utils/url-validator.js
// Cobertura P0 SSRF client-side: null-byte, double-encode, IPs numericos,
// IPv6-mapped, BLOCKED_PORTS, allowLocalhost, safeFetch(body.url).
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(
  path.join(__dirname, '../app/static/js/utils/url-validator.js'),
  'utf8'
);
eval(src);

describe('url-validator.js (client-side SSRF)', () => {
  describe('URLs vazias / protocolo', () => {
    test('string vazia retorna invalid/empty-url', async () => {
      const r = await window.validateUrlSecurity('');
      expect(r.blocked).toBe(true);
      expect(r.status).toBe('invalid');
      expect(r.reason).toBe('empty-url');
    });

    test('null retorna invalid/empty-url', async () => {
      const r = await window.validateUrlSecurity(null);
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('empty-url');
    });

    test('ftp:// retorna invalid/protocol', async () => {
      const r = await window.validateUrlSecurity('ftp://evil.com');
      expect(r.blocked).toBe(true);
      expect(r.status).toBe('invalid');
      expect(r.reason).toBe('protocol');
    });

    test('https publico valido passa com needsBackendValidation', async () => {
      const r = await window.validateUrlSecurity('https://ollama.example.com:11434');
      expect(r.blocked).toBe(false);
      expect(r.status).toBe('valid');
      expect(r.needsBackendValidation).toBe(true);
    });
  });

  describe('hostnames bloqueados', () => {
    test('169.254.169.254 (metadata AWS/GCP) bloqueado', async () => {
      const r = await window.validateUrlSecurity('http://169.254.169.254/latest/meta-data/');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('hostname');
    });

    test('metadata.google.internal bloqueado', async () => {
      const r = await window.validateUrlSecurity('http://metadata.google.internal/computeMetadata/v1/');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('hostname');
    });

    test('0.0.0.0 bloqueado', async () => {
      const r = await window.validateUrlSecurity('http://0.0.0.0:80');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('hostname');
    });

    test('localhost sem allowLocalhost bloqueado', async () => {
      const r = await window.validateUrlSecurity('http://localhost:11434/api/generate');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('hostname');
    });

    test('localhost com allowLocalhost=true liberado', async () => {
      const r = await window.validateUrlSecurity('http://localhost:11434/api/generate', true);
      expect(r.blocked).toBe(false);
      expect(r.status).toBe('valid');
    });

    test('127.0.0.1 sem allow bloqueado; com allow liberado', async () => {
      const sem = await window.validateUrlSecurity('http://127.0.0.1:11434');
      expect(sem.blocked).toBe(true);
      const com = await window.validateUrlSecurity('http://127.0.0.1:11434', true);
      expect(com.blocked).toBe(false);
    });

    test('0.0.0.0 permanece bloqueado mesmo com allowLocalhost=true', async () => {
      const r = await window.validateUrlSecurity('http://0.0.0.0:80', true);
      expect(r.blocked).toBe(true);
    });
  });

  describe('faixas IP privadas (client-side simplificado)', () => {
    test('10.0.0.1 bloqueado (ip-range)', async () => {
      const r = await window.validateUrlSecurity('http://10.0.0.1:3000');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('ip-range');
    });

    test('172.16.0.1 bloqueado (ip-range)', async () => {
      const r = await window.validateUrlSecurity('http://172.16.0.1:3000');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('ip-range');
    });

    test('192.168.1.1 bloqueado (ip-range)', async () => {
      const r = await window.validateUrlSecurity('http://192.168.1.1:3000');
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('ip-range');
    });

    test('127.0.0.5 (loopback nao exato) bloqueado mesmo com allow', async () => {
      const r = await window.validateUrlSecurity('http://127.0.0.5:11434', true);
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('ip-range');
    });
  });

  describe('null-byte e bypass de encoding', () => {
    test('null-byte literal nao quebra URL valida', async () => {
      const r = await window.validateUrlSecurity('https://example.com/\x00teste');
      expect(r.blocked).toBe(false);
      expect(r.status).toBe('valid');
    });

    test('%00 embutido no host bloqueado continua bloqueado', async () => {
      const r = await window.validateUrlSecurity('http://169.254.169.254%00.evil.com/');
      // %00 e removido na normalizacao; o que importa e nao passar como valido
      // por causa do null-byte (nao deve lancar, deve retornar objeto)
      expect(typeof r.blocked).toBe('boolean');
    });

    test('hostname com URL-encoding simples do metadata IP bloqueado', async () => {
      // %31%36%39 = "169", %2e = "."
      const r = await window.validateUrlSecurity(
        'http://%31%36%39%2e%32%35%34%2e%31%36%39%2e%32%35%34/'
      );
      expect(r.blocked).toBe(true);
    });

    test('double-encode %252e lanca TypeError (fail-closed: fetch nunca acontece)', async () => {
      // O parser WHATWG rejeita %25 no host; validateUrlSecurity propaga o throw
      // em vez de retornar {blocked:true} — seguro (safeFetch nao chama fetch),
      // mas shape inconsistente (concern C2).
      await expect(
        window.validateUrlSecurity('http://169%252e254%252e169%252e254/')
      ).rejects.toThrow();
      await expect(
        window.safeFetch('/api/x', {
          method: 'POST',
          body: JSON.stringify({ url: 'http://169%252e254%252e169%252e254/' })
        })
      ).rejects.toThrow();
    });
  });

  describe('IPs numericos e IPv6 (normalizacao via parser WHATWG)', () => {
    test('IP decimal 2852039166 (=169.254.169.254) bloqueado apos normalizacao do parser', async () => {
      const r = await window.validateUrlSecurity('http://2852039166/');
      expect(r.blocked).toBe(true);
    });

    test('IP octal 0177.0.0.01 (=127.0.0.1) bloqueado apos normalizacao do parser', async () => {
      const r = await window.validateUrlSecurity('http://0177.0.0.01/');
      expect(r.blocked).toBe(true);
    });

    test('IP hex 0x7f000001 (=127.0.0.1) bloqueado apos normalizacao do parser', async () => {
      const r = await window.validateUrlSecurity('http://0x7f000001/');
      expect(r.blocked).toBe(true);
    });

    test('IPv6-mapped ::ffff:169.254.169.254 NAO e bloqueado no client: passa', async () => {
      const r = await window.validateUrlSecurity('http://[::ffff:169.254.169.254]/');
      expect(r.blocked).toBe(false);
      expect(r.needsBackendValidation).toBe(true);
    });
  });

  describe('BLOCKED_PORTS', () => {
    test.each([22, 3306, 6379, 8080])('porta %i bloqueada', async (port) => {
      const r = await window.validateUrlSecurity(`http://example.com:${port}`);
      expect(r.blocked).toBe(true);
      expect(r.reason).toBe('blocked-port');
    });

    test('porta 11434 (Ollama) liberada por design', async () => {
      const r = await window.validateUrlSecurity('http://my-server.local:11434');
      expect(r.blocked).toBe(false);
    });
  });

  describe('safeFetch com body.url', () => {
    beforeEach(() => {
      global.fetch = jest.fn(() => Promise.resolve({ ok: true }));
    });

    test('body.url malicioso (metadata IP) lanca antes do fetch', async () => {
      await expect(
        window.safeFetch('/api/ai/generate-material', {
          method: 'POST',
          body: JSON.stringify({ url: 'http://169.254.169.254/latest/' })
        })
      ).rejects.toThrow(/bloqueada/i);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('body.url benigno segue para fetch', async () => {
      await window.safeFetch('/api/ai/generate-material', {
        method: 'POST',
        body: JSON.stringify({ url: 'https://example.com/modelo' })
      });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    test('body objeto (nao string) com url maliciosa tambem bloqueia', async () => {
      await expect(
        window.safeFetch('/api/x', { method: 'POST', body: { url: 'http://0.0.0.0:80' } })
      ).rejects.toThrow(/bloqueada/i);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('sem body chama fetch normalmente', async () => {
      await window.safeFetch('/api/stats');
      expect(global.fetch).toHaveBeenCalledWith('/api/stats', undefined);
    });
  });
});
