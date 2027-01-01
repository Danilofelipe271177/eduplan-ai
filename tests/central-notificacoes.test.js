/**
 * Central de Notificações (2026-12-30): regras determinísticas sobre
 * o catálogo real, redação sempre via Gemini Nano com validação
 * anti-divergência, teto de 2 novos/semana, estado sem Nano honesto.
 */
const fs = require('fs');
const path = require('path');

global.window = global;
require('../app/static/js/utils/coverage.js');
const CN = require('../app/static/js/utils/central-notificacoes.js');

const catalogo = JSON.parse(fs.readFileSync(
  path.join(__dirname, '../app/static/bncc_all_skills.json'), 'utf8'));

const turmas = [{
  id: 'class-7c-cienc', name: '7º Ano C - Integral', subject: 'Ciências',
  grade: '7º Ano - Ensino Fundamental', taught_skills: ['EF07CI07', 'EF07CI08'],
}];
const planos = [{
  id: 'plan-1', class_id: 'class-7c-cienc', class_name: '7º Ano C - Integral',
  disciplina: 'Ciências', tema: 'Misturas e separação', created_at: '2026-12-29',
  habilidades: [{ codigo: 'EF07CI07' }],
}];

describe('candidatos determinísticos', () => {
  const candidatos = CN.gerarCandidatos({ turmas, planos, catalogo });

  test('gera os três tipos com códigos reais do catálogo', () => {
    expect(candidatos.map((c) => c.tipo).sort())
      .toEqual(['cobertura', 'lacunas', 'pedagogica']);
    const codigosCatalogo = new Set(catalogo.map((s) => s.codigo));
    candidatos.forEach((c) => c.codigos.forEach((cod) => {
      expect(codigosCatalogo.has(cod)).toBe(true);
    }));
  });

  test('cobertura usa denominador real (Ciências 7º: 2 de 16, 12,5%)', () => {
    const c = candidatos.find((x) => x.tipo === 'cobertura');
    expect(c.fatos).toMatchObject({ trabalhadas: 2, total: 16, percentual: '12,5%' });
    expect(c.codigos).toEqual(['EF07CI01', 'EF07CI02']);
  });

  test('lacunas sugere habilidade real não trabalhada da dimensão', () => {
    const c = candidatos.find((x) => x.tipo === 'lacunas');
    expect(['BNCC Computação', 'Diretrizes do RN']).toContain(c.fatos.dimensao);
    expect(turmas[0].taught_skills).not.toContain(c.acaoCodigo);
  });

  test('sem catálogo ou sem dados, nenhum candidato inventado', () => {
    expect(CN.gerarCandidatos({ turmas, planos, catalogo: [] })).toEqual([]);
    expect(CN.gerarCandidatos({ turmas: [], planos: [], catalogo })).toEqual([]);
  });
});

describe('validação anti-divergência da redação do Nano', () => {
  const c = CN.gerarCandidatos({ turmas, planos, catalogo })
    .find((x) => x.tipo === 'cobertura');
  const fiel = 'Sua turma 7º Ano C - Integral já trabalhou 2 de 16 habilidades de ' +
    'Ciências da BNCC, ou seja, 12,5% do caminho. Que tal planejar EF07CI01 e ' +
    'EF07CI02 como próximos passos?';

  test('redação fiel passa', () => {
    expect(CN.validarRedacao(fiel, c)).toEqual({ ok: true });
  });
  test('código inventado reprova', () => {
    expect(CN.validarRedacao(fiel.replace('EF07CI02', 'EF07CI99'), c).ok).toBe(false);
  });
  test('número alterado reprova', () => {
    expect(CN.validarRedacao(fiel.replace('12,5%', '40%'), c).ok).toBe(false);
  });
  test('número novo reprova', () => {
    expect(CN.validarRedacao(fiel + ' São 30 alunos animados.', c).ok).toBe(false);
  });
  test('omitir código reprova', () => {
    expect(CN.validarRedacao(fiel.replace(' e EF07CI02', ''), c).ok).toBe(false);
  });
});

describe('redigirComNano com mock', () => {
  const c = CN.gerarCandidatos({ turmas, planos, catalogo })
    .find((x) => x.tipo === 'cobertura');
  const fiel = 'Sua turma 7º Ano C - Integral já trabalhou 2 de 16 habilidades de ' +
    'Ciências da BNCC, ou seja, 12,5% do caminho. Que tal planejar EF07CI01 e ' +
    'EF07CI02 como próximos passos?';

  test('divergiu uma vez, tenta de novo e aceita a fiel', async () => {
    let chamadas = 0;
    const gerar = async () => (++chamadas === 1 ? 'Texto com EF99XX99 inventado e mais palavras aqui.' : fiel);
    await expect(CN.redigirComNano(c, gerar)).resolves.toBe(fiel);
    expect(chamadas).toBe(2);
  });

  test('divergiu duas vezes, descarta (null), nunca mostra', async () => {
    const gerar = async () => 'Sua turma fez 99% de tudo, parabéns pelo trabalho incrível!';
    await expect(CN.redigirComNano(c, gerar)).resolves.toBeNull();
  });

  test('Nano falhando também descarta sem redação alternativa', async () => {
    const gerar = async () => { throw new Error('indisponível'); };
    await expect(CN.redigirComNano(c, gerar)).resolves.toBeNull();
  });
});

describe('frequência e preferências', () => {
  const candidatos = CN.gerarCandidatos({ turmas, planos, catalogo });
  const agora = new Date(2026, 11, 30); // quarta-feira

  test('teto de 2 novos por semana', () => {
    const estado = CN.estadoPadrao();
    expect(CN.selecionarNovos(candidatos, estado, agora)).toHaveLength(2);
    estado.geradasPorSemana[CN.semanaKey(agora)] = 2;
    expect(CN.selecionarNovos(candidatos, estado, agora)).toEqual([]);
  });

  test('não repete candidato já gerado/dispensado', () => {
    const estado = CN.estadoPadrao();
    estado.notificacoes = candidatos.slice(0, 2)
      .map((c) => ({ candidatoId: c.id, tipo: c.tipo, dispensada: true }));
    const novos = CN.selecionarNovos(candidatos, estado, agora);
    expect(novos.map((c) => c.id)).toEqual([candidatos[2].id]);
  });

  test('preferência desligada filtra seleção e contador', () => {
    const estado = CN.estadoPadrao();
    estado.preferencias.cobertura = false;
    estado.notificacoes = [
      { candidatoId: 'a', tipo: 'cobertura', lida: false },
      { candidatoId: 'b', tipo: 'lacunas', lida: false },
      { candidatoId: 'c', tipo: 'lacunas', lida: true },
    ];
    expect(CN.selecionarNovos(candidatos, estado, agora)
      .some((c) => c.tipo === 'cobertura')).toBe(false);
    expect(CN.naoLidas(estado)).toBe(1);
  });

  test('chave de armazenamento é chaveada pelo professor', () => {
    expect(CN.chaveArmazenamento('prof-1')).not.toBe(CN.chaveArmazenamento('prof-2'));
  });
});

describe('integração na barra superior', () => {
  const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  const app = ler('app/static/app.jsx');
  const componente = ler('app/static/js/components/CentralNotificacoes.jsx');
  const index = ler('app/static/index.html');

  test('sino entre Instalar e Modo Claro, tema por último (desktop e celular)', () => {
    const desktop = app.slice(app.indexOf('topbar-desktop-app'), app.indexOf('TOP BAR MOBILE'));
    expect(desktop.indexOf('Instalar')).toBeLessThan(desktop.indexOf('CentralNotificacoesBell'));
    expect(desktop.indexOf('CentralNotificacoesBell')).toBeLessThan(desktop.indexOf('<window.ThemeToggle'));
    const mobile = app.slice(app.indexOf('TOP BAR MOBILE'), app.indexOf('TELA: NOVO PLANO'));
    expect(mobile.indexOf('CentralNotificacoesBell')).toBeLessThan(mobile.indexOf('<window.ThemeToggle'));
  });

  test('sem Nano: estado vazio honesto, contador zero, sem redação alternativa', () => {
    expect(componente).toContain('Não disponível neste aparelho/navegador');
    expect(componente).toContain('var contador = nanoOk ? CN.naoLidas(estado) : 0');
    expect(componente).not.toContain('Sem Gemini Nano');
  });

  test('scripts registrados no index', () => {
    expect(index).toContain('central-notificacoes.js?v=1.1');
    expect(index).toContain('CentralNotificacoes.jsx?v=1.2');
  });
});

describe('layout do painel (print de Danilo, 2026-12-30)', () => {
  const css = fs.readFileSync(
    path.join(__dirname, '..', 'app/static/styles.css'), 'utf8');
  const bloco = css.slice(css.indexOf('CENTRAL DE NOTIFICAÇÕES'));

  test('toggle não é inflado pela regra global de alvo mínimo', () => {
    const input = bloco.match(/\.central-notif-pref input \{([^}]*)\}/)[1];
    expect(input).toContain('width: 52px');
    expect(input).toContain('height: 28px');
    expect(input).toContain('min-width: 0');
    expect(input).toContain('min-height: 0');
  });

  test('legend sem float (não esmaga a primeira preferência)', () => {
    const legend = bloco.match(/\.central-notif-preferencias legend \{([^}]*)\}/)[1];
    expect(legend).not.toContain('float');
  });

  test('painel sem rolagem horizontal e ações proporcionais', () => {
    expect(bloco).toContain('overflow-x: hidden');
    expect(bloco).toContain('box-sizing: border-box');
    const principal = bloco.match(/\.central-notif-acao-principal \{([^}]*)\}/)[1];
    expect(principal).toContain('flex: 1 1 auto');
    const base = bloco.match(/\.central-notif-acao-principal,\n\.central-notif-acao-secundaria \{([^}]*)\}/)[1];
    expect(base).toContain('white-space: nowrap');
  });
});

describe('botões modernizados (Impeccable, print de Danilo 2026-12-30)', () => {
  const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  const css = ler('app/static/styles.css');
  const bloco = css.slice(css.indexOf('CENTRAL DE NOTIFICAÇÕES'));
  const componente = ler('app/static/js/components/CentralNotificacoes.jsx');

  test('hierarquia: Planejar em destaque, Ver lacunas tonal', () => {
    expect(componente).toContain('central-notif-acao-principal central-notif-acao-destaque');
    expect(componente).toContain('central-notif-acao-principal central-notif-acao-tonal');
    expect(bloco).toContain('.central-notif-acao-tonal');
    expect(bloco).toContain('.dark .central-notif-acao-tonal');
  });

  test('raio consistente com os cards, sem pílula gigante', () => {
    const base = bloco.match(/\.central-notif-acao-principal,\n\.central-notif-acao-secundaria \{([^}]*)\}/)[1];
    expect(base).toContain('border-radius: 12px');
    expect(base).toContain('min-height: 44px');
    expect(base).not.toContain('999px');
  });

  test('secundárias com cara de botão e ícones em todos', () => {
    const sec = bloco.match(/\.central-notif-acoes \.central-notif-acao-secundaria \{([^}]*)\}/)[1];
    expect(sec).not.toContain('border: 0');
    ['ICONES.lacunas', 'ICONES.planejar', 'ICONES.lida',
     'ICONES.dispensar', 'ICONES.todas'].forEach((i) => {
      expect(componente).toContain(i);
    });
    expect(componente).toContain('central-notif-marcar-todas');
  });
});

describe('sino sem círculo (print de Danilo 2026-12-30)', () => {
  const ler = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  const css = ler('app/static/styles.css');
  const bloco = css.slice(css.indexOf('CENTRAL DE NOTIFICAÇÕES'));

  test('sem borda nem fundo circular, alvo de 44px mantido', () => {
    const sino = bloco.match(/\.central-notif-sino \{([^}]*)\}/)[1];
    expect(sino).toContain('border: none');
    expect(sino).toContain('background: transparent');
    expect(sino).not.toContain('999px');
    expect(sino).toContain('width: 44px');
    expect(sino).toContain('height: 44px');
  });

  test('vidro do Painel também sem círculo', () => {
    const vidro = bloco.match(/\.bi-glass-ativo \.central-notif-sino \{([^}]*)\}/)[1];
    expect(vidro).toContain('background: transparent');
    expect(vidro).not.toContain('border-color');
  });
});
