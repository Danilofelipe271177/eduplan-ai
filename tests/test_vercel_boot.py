# -*- coding: utf-8 -*-
"""
Boot Vercel/API (H3 — Task 3): fail-closed sem EDUPLAN_JWT_SECRET,
boot OK com secret forte + /api/health 200.

Isolamento via subprocess (interpretador fresco): evita cache de
sys.modules entre cenários com/sem secret no mesmo processo pytest.
"""
import os
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STRONG_SECRET = "vercel-boot-test-secret-0123456789abcdef-forte"


def _scrubbed_env(extra):
    env = {k: v for k, v in os.environ.items() if k != "EDUPLAN_JWT_SECRET"}
    env.update(extra)
    env["PYTHONPATH"] = ROOT + os.pathsep + env.get("PYTHONPATH", "")
    return env


def test_vercel_missing_secret_fails_fast_with_actionable_message():
    """VERCEL=1 sem EDUPLAN_JWT_SECRET: import deve falhar fail-closed
    com RuntimeError citando a env + como gerar o segredo (acionável)."""
    proc = subprocess.run(
        [sys.executable, "-c", "import app.web_server; print('BOOT_OK')"],
        capture_output=True, text=True,
        env=_scrubbed_env({"VERCEL": "1"}), cwd=ROOT, timeout=180,
    )
    assert proc.returncode != 0, f"boot deveria falhar sem secret, stdout={proc.stdout!r}"
    assert "BOOT_OK" not in proc.stdout
    err = proc.stderr
    assert "RuntimeError" in err, f"esperava RuntimeError, stderr={err[-2000:]}"
    assert "EDUPLAN_JWT_SECRET" in err, f"mensagem deve citar a env, stderr={err[-2000:]}"
    # Mensagem acionável: diz COMO gerar o segredo (não apenas que falta).
    assert "token_hex" in err or "secrets.token" in err, (
        f"mensagem deve ensinar a gerar o segredo, stderr={err[-2000:]}"
    )


def test_vercel_strong_secret_boots_and_health_200():
    """VERCEL=1 com secret forte: import OK + GET /api/health -> 200."""
    proc = subprocess.run(
        [sys.executable, "-c",
         "from fastapi.testclient import TestClient; "
         "from app.web_server import app; "
         "r = TestClient(app).get('/api/health'); "
         "assert r.status_code == 200, r.text; "
         "assert r.json()['status'] == 'healthy'; "
         "print('HEALTH_OK')"],
        capture_output=True, text=True,
        env=_scrubbed_env({"VERCEL": "1", "EDUPLAN_JWT_SECRET": STRONG_SECRET}),
        cwd=ROOT, timeout=180,
    )
    assert proc.returncode == 0, f"boot com secret forte falhou: {proc.stderr[-2000:]}"
    assert "HEALTH_OK" in proc.stdout
