# CSP parcial — fase 5, rota C (github.io)

Decisão de Danilo em 2026-12-26: ficar no endereço atual
(`danilofelipe271177.github.io/eduplan-ai`) com CSP parcial via
`<meta>`, em vez de subdomínio institucional (rota A) ou domínio
próprio (rota B) neste momento.

## O que entrou

- O build (`scripts/build-frontend.mjs`) injeta a meta CSP no
  `public/index.html` gerado, logo após o charset. A fonte em
  `app/static/` não carrega a política, porque localmente ela ainda
  usa Babel no navegador.
- Política sem `'unsafe-eval'` e sem `'unsafe-inline'` em
  `script-src`: os três scripts inline (base da API, PWA e VLibras)
  foram extraídos para `app/static/js/boot/`.
- Origens liberadas são as reais: API na Vercel (e Fly como reserva
  de upload), ponte Apps Script (`script.google.com` e o redirect
  `script.googleusercontent.com`), VLibras oficial, fontes do Google,
  Phosphor via unpkg, html2pdf via cdnjs e VLibras via jsdelivr
  (o script oficial redireciona 302 para lá e a CSP valida a URL
  final: jsdelivr em `script-src`, não só em `font-src` — sem isso
  o botão sumiu em 2026-12-26; tradução nos subdomínios
  `traducao2`/`dicionario2`/`repositorio` em `connect-src`). O
  cabeçalho do `vercel.json` segue a mesma política. `style-src` mantém `'unsafe-inline'` pelos estilos
  dinâmicos — concessão declarada, apertar com medição depois.
- Texto anti-clone curto nas boas-vindas, somando à nota
  anti-phishing já existente nas telas de conta.

## Limites honestos da rota C

- GitHub Pages não permite cabeçalho personalizado: `frame-ancestors`,
  `report-uri` e modo report-only **não funcionam** em meta. A
  política só vale depois que a tag é lida.
- Endereço pessoal e longo continua fácil de imitar. **Endereço
  oficial institucional segue pendente antes de abrir para a rede** —
  a rota C fecha o piloto, não a fase 5 inteira.
- SPF/DKIM/DMARC do subdomínio e remetente de serviço dependem da TI
  (perguntas prontas no pacote da fase 5).
- A chave de API antiga achada no histórico público não é tratada
  aqui: rotação é ação de Danilo na conta Google dele, guiada quando
  ele quiser. Nenhum valor é reproduzido neste repositório.
