# Conta segura (fase 1 antes da rede)

- Ponte v6 (pacote fora do repo, publicação guiada por Danilo antes do
  merge): ações `validar_sessao`, `sair` e `excluir_conta`; e-mail
  `+tag` normalizado para a mesma conta.
- API: `require_auth` confere a revogação na ponte com cache de 60s.
  Ponte v5/inacessível não derruba o piloto; com a v6 publicada, token
  revogado recebe 401 também na API.
- Sair revoga no servidor (incrementa `token_version`) e limpa o local.
- Excluir conta exige senha, apaga linhas do dono, anonimiza a conta e
  libera o e-mail. Retenção de cópias/backups aguarda registro
  institucional (fase 0) e a tela declara isso.
- Erros das rotas genéricos, sem detalhe interno; `/api/metrics` atrás
  de login; override local da URL da ponte só no domínio oficial.
