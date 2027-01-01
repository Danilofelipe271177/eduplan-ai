# -*- coding: utf-8 -*-
"""Retirada do Mapa de Foco (escopo B, decisão de Danilo em 2027-01-01).

Remove a camada de priorização (`em_foco`) e os textos pedagógicos de
`fonte=reuna` (Instituto Reúna) do catálogo canônico, dos JSONs RN e do
CSV de fallback. Os textos complementares do próprio projeto
(`fonte=eduplan_complementar`) ficam, renomeados para
`conteudo_complementar` — sem a marca Mapa de Foco.

Idempotente: rodar de novo sobre o dado já retirado não muda nada.
Depois de rodar, sincronize os espelhos com scripts/sync_bncc_data.py.

Uso: python scripts/retirar_mapa_foco.py
"""
import csv
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOGO = os.path.join(ROOT, "app", "static", "bncc_all_skills.json")
RN_JSONS = [
    os.path.join(ROOT, "bncc_mcp", "data", "diretrizes_rn.json"),
    os.path.join(ROOT, "bncc_mcp", "data", "diretrizes_rn_ineditas.json"),
]
CSV_FALLBACK = os.path.join(ROOT, "bncc_mcp", "data", "bncc_habilidades.csv")
COLUNAS_CSV_FORA = {"em_foco"}


def limpar_registro(rec: dict) -> dict:
    """Remove em_foco/mapa_foco; preserva só o complementar do projeto."""
    rec.pop("em_foco", None)
    mf = rec.pop("mapa_foco", None)
    if isinstance(mf, dict) and mf.get("fonte") == "eduplan_complementar":
        rec["conteudo_complementar"] = mf
    return rec


def limpar_json(path: str) -> tuple[int, int]:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    regs = data if isinstance(data, list) else []
    antes_reuna = sum(
        1 for r in regs
        if isinstance(r.get("mapa_foco"), dict)
        and r["mapa_foco"].get("fonte") == "reuna"
    )
    for rec in regs:
        limpar_registro(rec)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    complementares = sum(1 for r in regs if "conteudo_complementar" in r)
    return antes_reuna, complementares


def limpar_csv(path: str) -> list[str]:
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        campos = [c for c in (reader.fieldnames or [])
                  if c not in COLUNAS_CSV_FORA and not c.startswith("mf_")]
        linhas = [{c: r.get(c, "") for c in campos} for r in reader]
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=campos)
    writer.writeheader()
    writer.writerows(linhas)
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        f.write(buffer.getvalue())
    return campos


def main() -> None:
    for path in [CATALOGO, *RN_JSONS]:
        reuna, complementares = limpar_json(path)
        print(f"{os.path.relpath(path, ROOT)}: textos Reúna removidos={reuna}, "
              f"complementares mantidos={complementares}")
    campos = limpar_csv(CSV_FALLBACK)
    print(f"{os.path.relpath(CSV_FALLBACK, ROOT)}: colunas restantes={campos}")


if __name__ == "__main__":
    main()
