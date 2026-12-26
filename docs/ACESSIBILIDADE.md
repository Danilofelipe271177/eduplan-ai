# Acessibilidade — DocenteIA (fase 4, 2026-12-26)

## Portão no CI

`tests/e2e/accessibility.spec.ts` roda axe-core (WCAG 2.0/2.1/2.2 AA)
na página inteira, desktop e celular, em: boas-vindas, conta
(entrar/cadastrar/recuperar), Explorador, Novo Plano (DUA desligado e
ligado), Meus Planos, Caderno/turmas, grafo, diário e Painel do piloto
(administrador). Violação nova derruba o CI. O script do VLibras é
interceptado no teste (serviço externo fora do portão).

## VLibras (variante A flutuante oficial)

- Script oficial `https://vlibras.gov.br/app/vlibras-plugin.js`,
  posição direita (`position: 'R'`), carregado após o `load` em idle
  para não pesar a abertura. Se o serviço cair, o app segue sem ele.
- No celular o botão fica acima das abas inferiores; `scroll-padding`
  reserva espaço para o foco de teclado não ficar coberto.
- **CSP (fase 5):** liberar `frame-src https://vlibras.gov.br` e
  `font-src https://vlibras.gov.br https://cdn.jsdelivr.net`, além do
  `script-src` do domínio oficial.
- **LGPD:** o texto selecionado pelo professor é enviado ao serviço de
  tradução do VLibras — operação nova a registrar no dossiê da fase 0,
  principalmente com plano contendo dado de turma. Orientar não
  selecionar dado pessoal de aluno para traduzir.
- VLibras não substitui intérprete de Libras nem corrige contraste,
  foco ou rótulos — é camada adicional.

## Correções da fase 4

- Contraste AA no tema claro: texto azul/verde-água/âmbar escurecido
  só como texto, rótulos da sidebar sem opacidade, erro de
  sincronização mais escuro.
- Selects do Explorador e turma do Novo Plano com `label` ligado por
  `id`; botão de remover habilidade da cesta nomeado e com alvo 44px.
- Switch DUA com área clicável de 44px mantendo o trilho visual de
  30px aprovado; nome DUA legível desligado e ligado.
- Caderno sem interativo aninhado: card clicável por mouse, caminho de
  teclado pelos botões Grafo/Planejar nomeados por turma.
- Grafo com alternativa textual recolhível: lista de nós clicáveis e
  relações, mesmos detalhes do desenho.
- Contas com resumo de erro focável, com link para o campo inválido,
  além do erro inline.
- Foco visível global e `prefers-reduced-motion` global.
- ThemeToggle conferido: já tinha anel de foco visível equivalente.

## Limites honestos

- Axe não prova leitor de tela nem teclado de ponta a ponta; telas de
  plano aberto/exportar/compartilhar/perfil entram por componente e
  conferência visual, não por este portão e2e.
- Contraste do Painel do piloto em vidro foi medido pelo axe no
  estado vazio; com dados reais, conferir de novo no piloto.
