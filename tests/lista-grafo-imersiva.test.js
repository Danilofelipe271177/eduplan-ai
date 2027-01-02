// Lista textual do grafo imersiva (prévia aprovada 2026-12-27):
// trava estrutural do painel-constelação sem quebrar a alternativa
// acessível ao canvas.
const fs = require('fs');
const path = require('path');
const ler = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

describe('lista do grafo imersiva', () => {
  const secondBrain = ler('app/static/js/views/SecondBrain.jsx');
  const styles = ler('app/static/styles.css');
  const index = ler('app/static/index.html');

  test('painel constelação com título, subtítulo e contadores reais', () => {
    expect(secondBrain).toContain('nb-graph-constellation');
    expect(secondBrain).toContain('Nós e relações');
    expect(secondBrain).toContain('Lista textual do grafo');
    expect(secondBrain).toContain('filteredNodes.length');
    expect(secondBrain).toContain('filteredEdges.length');
  });

  test('busca, filtro por tipo presente, ordenação e estado vazio honesto', () => {
    expect(secondBrain).toContain('Buscar nó por nome ou código');
    expect(secondBrain).toContain('Filtrar por tipo de nó');
    expect(secondBrain).toContain('presentTypes');
    expect(secondBrain).toContain('Mais conectados');
    expect(secondBrain).toContain('Nenhum nó encontrado com essa busca ou filtro.');
    expect(secondBrain).toContain('Limpar busca e filtro');
  });

  test('relações expansíveis com direção escrita e seleção sincronizada', () => {
    expect(secondBrain).toContain('aria-expanded={isExpanded}');
    expect(secondBrain).toContain('Saindo para');
    expect(secondBrain).toContain('Chegando de');
    expect(secondBrain).toContain('setHoveredGraphNodeId(n.id)');
    expect(secondBrain).toContain('is-neighbor');
    expect(secondBrain).toContain('data-graph-list-node');
  });

  test('teclado: setas, Home/End e Esc limpa sem fechar o grafo', () => {
    expect(secondBrain).toContain("'ArrowDown', 'ArrowUp', 'Home', 'End'");
    expect(secondBrain).toContain('Esc limpa busca e filtro');
    expect(secondBrain).toContain('e.stopPropagation()');
  });

  test('CSS imersivo com alvos de 44px, foco visível e movimento reduzido', () => {
    expect(styles).toContain('.nb-graph-constellation');
    expect(styles).toContain('min-height: 44px');
    expect(styles).toContain('.nb-graph-constellation :focus-visible');
    expect(styles).toContain('nb-constellation-pulse');
    expect(styles).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.nb-constellation__card\.is-selected/);
    expect(index).toContain('styles.css?v=11.0');
    expect(index).toContain('SecondBrain.jsx?v=8.9');
  });
});
