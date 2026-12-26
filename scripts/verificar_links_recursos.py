# -*- coding: utf-8 -*-
"""
Verificação periódica dos links do catálogo curado de recursos digitais.

Fora do caminho do professor: roda semanalmente (workflow
`.github/workflows/verificar-links-recursos.yml`) ou à mão, confere cada URL
única de `app/static/recursos_catalog.json` e grava o resultado em
`app/static/recursos_link_status.json` (+ espelhos servidos). A seleção de
recursos (backend e cliente) lê esse arquivo: link confirmado quebrado sai
da seleção de planos novos e entra na fila de curadoria do relatório —
nunca é excluído do catálogo por esta checagem.

Classificação honesta (falso positivo não aposenta recurso):
- ``ok``: respondeu 2xx/3xx (YouTube: oEmbed público respondeu). Só aqui
  ``verificado_em`` ganha a data da checagem real.
- ``quebrado``: 404/410 confirmados em duas checagens seguidas (YouTube:
  oEmbed 401 = vídeo privado/removido). Sai da seleção; curadoria decide
  substituir/aposentar. Um único 404 de robô não aposenta recurso: domínio
  pode responder diferente para robô e para navegador (Kaggle Learn,
  26/12/2026: 404 para o robô, página no ar no navegador).
- ``inconclusivo``: timeout, DNS, 403/429/5xx, primeiro 404/410 aguardando
  segunda confirmação, ou 404/410 em recurso com ``confirmado_manual_em``
  (curadoria conferiu no navegador que está no ar). Continua selecionável,
  sem data nova, e aparece na fila do relatório.

Uso:
  python scripts/verificar_links_recursos.py [--limit N] [--ids id1,id2]
      [--dry-run] [--report CAMINHO.md] [--workers 4]
"""
import argparse
import datetime
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG = os.path.join(ROOT, "app", "static", "recursos_catalog.json")
STATUS = os.path.join(ROOT, "app", "static", "recursos_link_status.json")
MIRRORS = [
    os.path.join(ROOT, "public", "static", "recursos_link_status.json"),
    os.path.join(ROOT, "static", "recursos_link_status.json"),
]
USER_AGENT = "DocenteIA-link-check/1.0 (+https://danilofelipe271177.github.io/eduplan-ai/)"
TIMEOUT = 15


def _request(url, method):
    if urllib.parse.urlparse(url).scheme != "https":
        return None, url
    req = urllib.request.Request(url, method=method, headers={  # noqa: S310 - esquema https validado acima
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/json;q=0.9,*/*;q=0.5",
        **({"Range": "bytes=0-1023"} if method == "GET" else {}),
    })
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:  # noqa: S310 - idem
            if method == "GET":
                resp.read(1024)
            return resp.status, resp.geturl()
    except urllib.error.HTTPError as e:
        return e.code, url


def check_url(url):
    """Devolve (status, http_status): ok | quebrado | inconclusivo."""
    host = urllib.parse.urlparse(url).netloc
    try:
        if host.endswith("youtube.com") and "watch" in url:
            oembed = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe="")
            code, _ = _request(oembed, "GET")
            if code == 200:
                return "ok", code
            if code in (401, 404):
                return "quebrado", code
            return "inconclusivo", code
        code, _ = _request(url, "HEAD")
        if code in (403, 405, 501):
            code, _ = _request(url, "GET")
        if 200 <= code < 400:
            return "ok", code
        if code in (404, 410):
            return "quebrado", code
        return "inconclusivo", code
    except Exception:
        return "inconclusivo", None


def confirmar_quebrado(estado, http, anterior):
    """Segunda confirmação antes de aposentar por 404/410.

    ``anterior`` é a entrada prévia do recurso no arquivo de status.
    Recurso confirmado manualmente no navegador (``confirmado_manual_em``)
    nunca cai por 404/410 de robô; nos demais, o primeiro 404/410 vira
    inconclusivo e só o segundo seguido confirma ``quebrado``.
    """
    if estado != "quebrado" or http not in (404, 410):
        return estado
    anterior = anterior if isinstance(anterior, dict) else {}
    if anterior.get("confirmado_manual_em"):
        return "inconclusivo"
    if anterior.get("status") in ("quebrado", "inconclusivo") \
            and anterior.get("http_status") in (404, 410):
        return "quebrado"
    return "inconclusivo"


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit", type=int, default=0, help="checa só as N primeiras URLs (teste)")
    parser.add_argument("--ids", default="", help="ids separados por vírgula")
    parser.add_argument("--dry-run", action="store_true", help="não grava o arquivo de status")
    parser.add_argument("--report", default="", help="caminho do relatório/fila de curadoria (.md)")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--date", default="", help="data da checagem AAAA-MM-DD (padrão: hoje, America/Fortaleza)")
    args = parser.parse_args(argv)

    hoje = args.date or datetime.datetime.now(
        datetime.timezone(datetime.timedelta(hours=-3))).date().isoformat()
    catalog = load_json(CATALOG, {"recursos": []})
    recursos = [r for r in catalog.get("recursos", []) if isinstance(r, dict) and r.get("url")]
    if args.ids:
        wanted = {i.strip() for i in args.ids.split(",") if i.strip()}
        recursos = [r for r in recursos if r.get("id") in wanted]
    urls = []
    seen = set()
    for r in recursos:
        if r["url"] not in seen:
            seen.add(r["url"])
            urls.append(r["url"])
    if args.limit:
        urls = urls[: args.limit]
        keep = set(urls)
        recursos = [r for r in recursos if r["url"] in keep]

    previous = load_json(STATUS, {}).get("recursos", {})
    if not isinstance(previous, dict):
        previous = {}

    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        results = dict(zip(urls, pool.map(check_url, urls), strict=True))

    status_recursos = dict(previous)
    contagem = {"ok": 0, "quebrado": 0, "inconclusivo": 0}
    fila = []
    for r in recursos:
        estado, http = results[r["url"]]
        anterior = previous.get(r["id"], {}) if isinstance(previous.get(r["id"]), dict) else {}
        estado = confirmar_quebrado(estado, http, anterior)
        contagem[estado] += 1
        entry = {
            "status": estado,
            "ultima_tentativa": hoje,
            "http_status": http,
        }
        if estado == "ok":
            entry["verificado_em"] = hoje
        elif anterior.get("verificado_em"):
            entry["verificado_em"] = anterior["verificado_em"]
        if anterior.get("substituido_por"):
            entry["substituido_por"] = anterior["substituido_por"]
        if anterior.get("confirmado_manual_em"):
            entry["confirmado_manual_em"] = anterior["confirmado_manual_em"]
        status_recursos[r["id"]] = entry
        if estado != "ok":
            fila.append((estado, r, http))

    doc = {
        "version": 1,
        "checked_at": hoje,
        "cobertura": {
            "recursos_com_url": len(recursos),
            "urls_unicas_checadas": len(urls),
            **contagem,
        },
        "recursos": {k: status_recursos[k] for k in sorted(status_recursos)},
    }
    text = json.dumps(doc, ensure_ascii=False, indent=2) + "\n"
    if not args.dry_run:
        for path in [STATUS, *MIRRORS]:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)

    linhas = [
        f"# Fila de curadoria — links de recursos ({hoje})",
        "",
        f"Checados {len(recursos)} recursos / {len(urls)} URLs únicas: "
        f"{contagem['ok']} ok, {contagem['quebrado']} quebrados confirmados, "
        f"{contagem['inconclusivo']} inconclusivos.",
        "",
        "Quebrado confirmado (404/410 em duas checagens seguidas, ou vídeo "
        "privado/removido) sai da seleção de planos novos até a curadoria "
        "substituir/aposentar. Inconclusivo continua selecionável (pode ser "
        "bloqueio a robô, primeiro 404 aguardando segunda confirmação ou "
        "recurso confirmado manualmente) e não ganha data nova.",
        "",
    ]
    for estado, r, http in sorted(fila, key=lambda x: (x[0], x[1].get("id", ""))):
        linhas.append(f"- [{estado}] `{r.get('id')}` — {r.get('titulo')} "
                      f"({r.get('fonte')}) — HTTP {http or 'sem resposta'} — {r['url']}")
    if not fila:
        linhas.append("Nenhum link na fila.")
    report = "\n".join(linhas) + "\n"
    if args.report:
        with open(args.report, "w", encoding="utf-8") as f:
            f.write(report)
    print(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
