// Fase 4 — acessibilidade completa: trava estrutural das correções.
const fs = require('fs');
const path = require('path');
const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('fase 4 acessibilidade', () => {
  const index = ler('app/static/index.html');
  const styles = ler('app/static/styles.css');
  const novoPlano = ler('app/static/js/views/NovoPlano.jsx');
  const explorer = ler('app/static/js/views/Explorer.jsx');
  const secondBrain = ler('app/static/js/views/SecondBrain.jsx');
  const login = ler('app/static/js/components/LoginModal.jsx');

  test('VLibras oficial variante A, posição direita, carga tardia', () => {
    // Fase 5 rota C: loader extraído para boot/vlibras.js (CSP sem
    // unsafe-inline em script-src); o index só referencia o arquivo.
    const loader = ler('app/static/js/boot/vlibras.js');
    expect(index).toContain('static/js/boot/vlibras.js');
    expect(loader).toContain('https://vlibras.gov.br/app/vlibras-plugin.js');
    expect(loader).toContain("position: 'R'");
    expect(loader).toContain('requestIdleCallback');
    expect(index).toContain('dossiê LGPD');
  });

  test('foco não obscurecido, movimento reduzido e VLibras acima das abas', () => {
    expect(styles).toContain('scroll-padding-bottom');
    expect(styles).toContain('@media (prefers-reduced-motion: reduce)');
    expect(styles).toContain('#vlibras-access-wrapper');
    expect(styles).not.toContain('[vw] { bottom: 88px !important; }');
  });

  test('switch DUA com alvo de 44px e trilho visual de 30px', () => {
    expect(novoPlano).toContain("height: '44px', minWidth: '52px', minHeight: '44px'");
    expect(novoPlano).toContain("width: '52px', height: '30px'");
    expect(novoPlano).toContain("color: '#007a52'");
  });

  test('selects rotulados e cesta nomeada', () => {
    for (const id of ['explorer-ano', 'explorer-componente', 'explorer-etapa']) {
      expect(explorer).toContain(`htmlFor="${id}"`);
      expect(explorer).toContain(`id="${id}"`);
    }
    expect(novoPlano).toContain('htmlFor="novo-plano-turma"');
    expect(novoPlano).toContain('Remover habilidade ');
  });

  test('caderno sem interativo aninhado e grafo com alternativa textual', () => {
    expect(secondBrain).not.toContain('aria-label={`Caderno ${cls.name}');
    expect(secondBrain).toContain('Abrir grafo do caderno');
    expect(secondBrain).toContain('Lista textual dos nós e relações do grafo');
    expect(secondBrain).toContain('Relações entre os nós');
  });

  test('contas com resumo de erro focável ligado ao campo', () => {
    expect(login).toContain('id="conta-erro-resumo"');
    expect(login).toContain('resumoErroRef');
    expect(login).toContain('Há um problema');
    expect(login).toContain("mostrarErro('Use seu e-mail institucional");
  });
});
