# Privacidade e LGPD — registro de tratamento (EDU-09)

> Documento técnico de apoio. A definição de controlador, base legal e
> encarregado (DPO) é decisão institucional (Danilo/NATE/SEEC-RN) e deve
> ser registrada aqui quando tomada.

## Dados tratados

| Dado | Finalidade | Onde fica | Retenção |
|---|---|---|---|
| Descrição da turma (texto livre do professor) | Contextualizar o plano gerado (DUA/AEE) | Não é persistida no backend; transita no prompt ao provedor de IA e pode voltar ecoada no plano salvo pelo professor | Sem retenção no servidor |
| Documento enviado (extract) | Contexto RAG do plano | SQLite do servidor, com dono | TTL de 30 dias (configurável) + exclusão pelo dono |
| Plano salvo | Reuso pelo professor | SQLite, com dono | Até exclusão pelo dono |
| Contato (Fale Conosco) | Responder à mensagem | SQLite | Definir prazo institucional |
| Uso de IA (contador diário) | Quota e custo | SQLite (usuário, dia, contagem) | Agregado, sem conteúdo |

## Minimização aplicada no código

- A UI orienta não incluir nomes de estudantes nem diagnósticos
  identificados; descrever necessidades de forma agregada.
- Antes de ir a qualquer provedor, a descrição da turma passa por
  remoção de CPF, e-mail, telefone e sequências longas de dígitos
  (`app/core/privacy.py`). Isso não substitui a orientação acima:
  nomes em texto livre não são detectáveis com segurança.
- Chaves de API são só do servidor; nenhum dado do professor é usado
  para treinar modelo por esta aplicação.

## Provedores de IA

A geração pode ocorrer no aparelho (Gemini Nano/Chrome), em servidor
local (Ollama) ou em nuvem (Gemini/Groq, conforme configuração do
servidor). Quando a nuvem é usada, o texto do prompt — incluindo a
descrição da turma minimizada — sai do ambiente da escola. A decisão de
permitir nuvem com descrição de turma preenchida é do controlador.

## Pendências institucionais

- [ ] Definir controlador e encarregado (DPO)
- [ ] Registrar base legal do tratamento
- [ ] Prazo de retenção do Fale Conosco
- [ ] Canal para direitos do titular (acesso, exclusão)
