# -*- coding: utf-8 -*-
"""
Fonte única de dados BNCC (B1).

Canônico: app/static/bncc_all_skills.json (o que bncc_mcp/server.py carrega primeiro).
Este script valida o contrato (schema/contagem/unicidade) e replica para os
espelhos servidos (public/static, static). Pipelines DEVEM editar o canônico
e rodar este script — nunca escrever nos espelhos diretamente.

Uso: python scripts/sync_bncc_data.py [--check]  (--check só valida, sem copiar)
"""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
MIRRORS = [
    os.path.join(ROOT, "public", "static", "bncc_all_skills.json"),
    os.path.join(ROOT, "static", "bncc_all_skills.json"),
]

MIN_REGISTROS = 1700
REQUIRED_FIELDS = ("codigo", "habilidade")


def load_canonical():
    with open(CANONICAL, "r", encoding="utf-8") as f:
        data = json.load(f)
    return data


def validate(data):
    """Retorna lista de erros (vazia = válido)."""
    errors = []
    regs = data if isinstance(data, list) else data.get("habilidades", data.get("registros", []))
    if not isinstance(regs, list):
        return ["formato raiz inesperado (esperado lista ou {habilidades:[...]})"]
    if len(regs) < MIN_REGISTROS:
        errors.append(f"registros={len(regs)} abaixo do mínimo {MIN_REGISTROS}")
    seen, dupes = set(), set()
    for i, r in enumerate(regs):
        if not isinstance(r, dict):
            errors.append(f"registro[{i}] não é objeto")
            continue
        for field in REQUIRED_FIELDS:
            if not str(r.get(field) or "").strip():
                errors.append(f"registro[{i}] sem '{field}'")
                break
        code = str(r.get("codigo", "")).strip().upper()
        if code in seen:
            dupes.add(code)
        seen.add(code)
        for k, v in r.items():
            if v == "None" or (isinstance(v, str) and v.strip() == "None"):
                errors.append(f"registro[{i}] ({code or '?'}) campo '{k}' com string 'None'")
                break
    if dupes:
        errors.append(f"códigos duplicados: {sorted(dupes)[:10]}")
    return errors


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    check_only = "--check" in sys.argv
    data = load_canonical()
    errors = validate(data)
    if errors:
        print(f"FALHA no contrato ({len(errors)} erros):")
        for e in errors[:20]:
            print(f"  - {e}")
        sys.exit(1)
    regs = data if isinstance(data, list) else data.get("habilidades", data.get("registros", []))
    print(f"OK: canônico válido ({len(regs)} registros, sha={sha(CANONICAL)[:12]})")
    if check_only:
        return
    for mirror in MIRRORS:
        if os.path.exists(mirror) and sha(mirror) == sha(CANONICAL):
            print(f"  = {mirror} já sincronizado")
            continue
        os.makedirs(os.path.dirname(mirror), exist_ok=True)
        with open(CANONICAL, "r", encoding="utf-8") as src, open(mirror, "w", encoding="utf-8") as dst:
            dst.write(src.read())
        print(f"  > {mirror} sincronizado")


if __name__ == "__main__":
    main()
