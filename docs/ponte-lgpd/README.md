# Ponte LGPD — registro da ciência do aviso de privacidade

Pacote para Danilo publicar na ponte Apps Script quando quiser fechar o
registro da ciência no servidor. **Sem esta publicação, nada quebra**: o
front já envia `ciencia_privacidade: { versao, data }` no cadastro (ponte
atual ignora campo desconhecido) e guarda o registro neste aparelho,
declarado na exportação de dados. A ciência **não** é consentimento
genérico nem base legal — é só o registro de que o professor leu o aviso
na versão vigente ao criar a conta.

## O que já funciona sem mexer na ponte

- Aviso de privacidade no cadastro/login/perfil e resumo no manual.
- Checkbox de ciência obrigatório no cadastro, com versão e data
  enviados à ponte e guardados no aparelho.
- Exportar meus dados (JSON) no perfil, a partir da ponte
  (`listar_tudo`, `listar_compartilhamentos`, `listar_comentarios`) com
  reserva para o estado local.
- Excluir conta já existia na ponte (v6+: `excluir_conta` com senha,
  apaga linhas do dono e anonimiza a conta); a tela ganhou confirmação
  forte (digitar EXCLUIR + senha) e declaração honesta sobre backups.

## Para registrar a ciência na conta (publicação de Danilo)

1. Na planilha privada, aba `usuarios`, acrescentar as colunas
   `ciencia_privacidade_versao` e `ciencia_privacidade_em` (texto).
2. No script-ponte, no tratador da ação `cadastrar`, ao gravar a linha
   do novo usuário, preencher essas colunas a partir de
   `dados.ciencia_privacidade` — trecho pronto em
   `ciencia-privacidade.gs` neste diretório (adaptar os nomes das
   variáveis ao código atual da ponte).
3. Validar a versão antes de gravar: aceitar só formato `^\d+\.\d+$` e
   data ISO; qualquer outra coisa grava vazio (nunca recusar o cadastro
   por causa da ciência).
4. Publicar nova versão da implantação (mesmo endereço) e testar com
   uma conta de teste: cadastrar marcando a ciência e conferir as duas
   colunas preenchidas na aba `usuarios`.
5. Opcional, depois: devolver `ciencia_privacidade` na resposta de
   `sessao`/`login` para o perfil mostrar a versão aceita mesmo em
   outro aparelho. O front atual não depende disso.

## O que continua dependendo de decisão institucional

Controlador, encarregado (DPO), base legal por finalidade, canal
oficial de direitos com prazo, retenção formal (conta excluída,
auditoria, Fale Conosco, backups/versões) e regra oficial sobre dado de
aluno. O aviso no produto declara essas pendências sem inventar campo;
abrir para a rede continua esperando essas definições.
