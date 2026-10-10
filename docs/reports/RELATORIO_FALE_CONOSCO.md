# Relatório Fale Conosco — Adequação ao Padrão da Aplicação

**Data:** 2026-09-17 (UTC) | **Equipe:** S01 Stitch Designer, S02 Frontend Crafter, S03 Backend Contact, S04 QA A11y, S05 Lead
**Decisões do plano:** backend próprio `POST /api/contact` + escopo HelpCenter inteira.

## S01 — Referência visual (Stitch MCP indisponível nesta sessão)
Criado `stitch_contact.html` (raiz): Hero canônico `#1E085A→#3B1291→#0284C7`, card 2 colunas (info NATE + formulário com labels, erro Amber, focus ring Indigo 2px, 4 estados de botão), FAQ com `aria-expanded`, tokens `primary #3525cd / surface #f8f9ff / on-surface #0b1c30`, zero emojis, targets 44px, mobile 1 coluna. Base: skill `stitch-design-taste` + `stitch_rubrica.html` + `DESIGN_RUBRICAS.md`.

## S02 — Frontend (`HelpCenter.jsx`, `app.jsx`, `services/api.js`, `index.html`)
- Seção reescrita com `id="nate-contact-section"` (corrige CTA NATE que apontava p/ âncora inexistente), grid 2 col (info + form), labels, erros inline `role="alert"`, contador `X/2000` com `aria-describedby`, select Assunto, honeypot `website` oculto, estados idle/sending/sent/error, protocolo exibido, fallback mailto no erro, botão `indigo-600` 44px.
- `window.api.sendContact` (timeout 15s, guard offline, msg amigável p/ 429/422).
- `app.jsx`: estado unificado `{name,email,subject,message,website}` (antes chaves divergentes `nome/mensagem`); `totalSkills` passado ao HelpCenter; `index.html` HelpCenter `v=5.1→v=5.2`.
- Higiene HelpCenter inteira: 31× `✓` → ícone `check_circle`, 13 dicas FAQ sem emojis, 3× `1.739` → `formattedTotal` dinâmico.

## S03 — Backend (`app/routes/contact.py`, `web_server.py`, `tests/test_contact.py`)
`POST /api/contact` público com `rate_limit(5, 3600)`, Pydantic `ContactIn` (name/email/subject≤60/message≤2000/page/honeypot), protocolo `NATE-YYYYMMDD-XXXX`, log com e-mail mascarado, honeypot retorna 200 sem `destination`/log. **12/12 testes verdes.**

## S04 — QA (execução real)
- `pytest tests/test_contact.py`: **12 passed**; `jest`: **7 suites, 58 passed** (inclui novo `contact.test.js` com 4 testes).
- Estática HelpCenter 8/8 PASS (âncora, 4 labels, zero emojis/`✓`/`1.739`, `indigo-600`, honeypot, alert/status).
- Fluxo TestClient: `POST /api/contact 200` + `GET /` e `/explorer` 200.
- Correções pós-QA aplicadas: janela rate `60s→3600s` (texto "5/hora" agora verdadeiro), campo `subject` persistido no model+log, `aria-describedby` no contador.

## Validação final
`npm test` 58/58 + `pytest` contato+server+routes 53/53. Fora de escopo (registrado, não alterado): `1.739`/`✓`/emojis em LandingPage, SecondBrain, NovoPlano, ViewMaterial, Explorer (`🎯 Foco`).

## Contrato
`POST /api/contact {name,email,subject?,message,page?,website?}` → `200 {status:"success", protocol, destination?}`; `422` validação; `429` limite.
