"""Scripts clássicos do index.html compartilham o escopo global: dois
`const` com o mesmo nome em arquivos diferentes = SyntaxError e tela
branca (regressão do deploy no GitHub Pages, 2026-12-21)."""
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"


def test_sem_colisao_de_globais_entre_scripts_classicos():
    html = (PUBLIC / "index.html").read_text(encoding="utf-8")
    # scripts clássicos (sem type="module", que tem escopo próprio)
    tags = re.findall(r"<script(?![^>]*type=\"module\")[^>]*src=\"(\./[^\"]+)\"", html)
    decl = defaultdict(set)
    for src in tags:
        rel = src[2:].split("?")[0]
        f = PUBLIC / rel
        if not f.exists():
            continue
        text = f.read_text(encoding="utf-8", errors="ignore")
        if text.lstrip().startswith(("(function", "(() =>", '"use strict";\n(function')):
            continue  # encapsulado em IIFE: sem vazamento global
        for m in re.finditer(r"^(?:const|let|class)\s+([A-Za-z_$][\w$]*)", text, re.M):
            decl[m.group(1)].add(rel)
        for m in re.finditer(r"^(?:const|let)\s*\{([^}]+)\}\s*=", text, re.M):
            for part in m.group(1).split(","):
                name = part.split(":")[-1].split("=")[0].strip()
                if re.fullmatch(r"[A-Za-z_$][\w$]*", name):
                    decl[name].add(rel)
    colisoes = {k: sorted(v) for k, v in decl.items() if len(v) > 1}
    assert not colisoes, f"globais duplicados entre scripts: {colisoes}"


def test_sem_contagens_antigas_nas_views():
    """Números do acervo antigo (1.739 etc.) não voltam como literal."""
    # 1.580 saiu da lista em 2026-12-23: voltou a ser a contagem certa
    # (BNCC oficiais) após a exclusão dos 1.302 sintéticos.
    antigos = ["1.739", "1739", "1.447", "3.632", "2.882", "1.942"]
    for rel in ["app/static/app.jsx", "app/static/js/views/Explorer.jsx",
                "app/static/js/views/SecondBrain.jsx"]:
        texto = (ROOT / rel).read_text(encoding="utf-8")
        for numero in antigos:
            assert numero not in texto, f"{numero} ainda em {rel}"


def test_index_sem_url_escapada():
    """href com \\? quebra o CSS no Pages (tema some)."""
    for rel in ["app/static/index.html", "public/index.html"]:
        texto = (ROOT / rel).read_text(encoding="utf-8")
        assert "\\?" not in texto, f"URL escapada em {rel}"
        assert "static/styles.css?v=" in texto
