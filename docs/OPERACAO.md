# Operação — DocenteIA

## Rodar local

```bash
python -m venv .venv && .venv/bin/pip install -r requirements.lock
npm ci
npm run build:frontend          # gera public/ a partir de app/static/
.venv/bin/uvicorn app.web_server:app --port 8000
```

Sem o build, o servidor cai para a fonte `app/static/` (desenvolvimento,
com Babel no navegador). Em produção, sirva sempre o build.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `EDUPLAN_ENV=production` | Liga fail-closed de auth, fecha `/docs`, ignora `ollama_url` do cliente |
| `EDUPLAN_AUTH_USERS` | `usuario:hash_pbkdf2` (gerar: `python -m app.core.auth --create-user NOME`) |
| `EDUPLAN_DATA_DIR` | Diretório do SQLite (no Fly: `/data`, volume) |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | Provedores cloud (só servidor, nunca cliente) |
| `OLLAMA_URL` / `OLLAMA_MODEL` | Provedor local |
| `EDUPLAN_AI_DAILY_QUOTA` | Gerações pagas de IA por usuário/dia (padrão 100) |
| `EDUPLAN_AI_GLOBAL_DAILY_QUOTA` | Teto global de gerações pagas/dia, America/Fortaleza (padrão 100, decisão de Danilo em 2026-12-26; contador persistente na ponte v7, reserva local declarada antes dela; Nano local fora do teto pago) |
| `EDUPLAN_AI_CASCADE_TIMEOUT_SECONDS` | Orçamento total da cascata de IA (padrão 240) |
| `EDUPLAN_DOCUMENT_TTL_DAYS` | Retenção de documentos enviados (padrão 30) |
| `CORS_ORIGINS` | Origens permitidas (nunca `*` com credenciais) |

## Deploy

- **Vercel:** serve `public/` (gerado) + `api/index.py`. Rode
  `npm run build:frontend` e commite `public/` antes do deploy.
- **Fly:** `fly volumes create data -r gru -n 1 --size 1` uma vez, depois
  `fly deploy`. O workflow `docs/workflows/fly-deploy.yml` publica após
  CI verde — copie os dois arquivos de `docs/workflows/` para
  `.github/workflows/` (a integração do Muse não altera workflows).

## Testes

```bash
.venv/bin/pytest -q        # Python
pip install ruff==0.17.8   # lint Python (versão fixada, config no pyproject.toml)
ruff check .               # erros reais, imports, bugbear e segurança básica
ruff format <arquivos>     # formata só o que você alterou (rodada completa pendente)
npx jest --coverage        # frontend (thresholds no package.json)
npx playwright test        # E2E + a11y
```

## Licenças e dados

Acervo curricular: BNCC (MEC), complemento Computação (Parecer
CNE/CEB 2/2022), diretrizes do RN (SEEC/RN) e Mapa de Foco (Reúna —
verificar termos de uso antes de uso comercial). Contagens por fonte:
`GET /api/stats`. Privacidade: `docs/PRIVACIDADE-LGPD.md`.
