# -*- coding: utf-8 -*-
"""Regressões da Fase 2 (EDU-12 a EDU-16)."""
import io
import os

from fastapi.testclient import TestClient

from app.web_server import app

client = TestClient(app, raise_server_exceptions=False)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def test_index_publico_sem_babel_no_navegador():
    html = open(os.path.join(ROOT, "public", "index.html"), encoding="utf-8").read()
    assert "text/babel" not in html
    assert "@babel/standalone" not in html
    # Phosphor Icons (CSS da referência) é a única exceção no unpkg;
    # script de CDN continua proibido.
    assert 'src="https://unpkg.com' not in html
    assert html.count("unpkg.com") == html.count("@phosphor-icons/web")
    assert "vendor/react.production.min.js" in html


def test_csp_sem_unsafe_eval():
    resp = client.get("/")
    csp = resp.headers.get("content-security-policy", "")
    assert "unsafe-eval" not in csp
    assert resp.status_code == 200
    assert "text/babel" not in resp.text


def test_sw_precache_gerado_e_versao_hash():
    sw = open(os.path.join(ROOT, "public", "sw.js"), encoding="utf-8").read()
    assert "/static/js/views/Explorer.js" in sw
    assert "@babel/standalone" not in sw
    assert "docenteia-pwa-" in sw


def test_upload_allowlist_e_teto_streaming():
    # extensão fora da allowlist
    resp = client.post(
        "/api/documents/upload",
        files={"file": ("evil.exe", io.BytesIO(b"MZ"), "application/octet-stream")},
    )
    assert resp.status_code in (400, 401, 403)
    # acima de 10 MB (se auth liberada no ambiente de teste)
    big = io.BytesIO(b"x" * (10 * 1024 * 1024 + 1))
    resp = client.post(
        "/api/documents/upload",
        files={"file": ("grande.txt", big, "text/plain")},
    )
    assert resp.status_code in (401, 403, 413)
