# -*- coding: utf-8 -*-
"""
Converte habilidades inéditas do RN (xlsx) para bncc_mcp/data/diretrizes_rn_ineditas.json.

Uso:
  python convert_habilidades_ineditas.py [--xlsx habilidades_ineditas_rn.xlsx]
                                        [--out bncc_mcp/data/diretrizes_rn_ineditas.json]

B1: sem paths absolutos; valida cabeçalho; ignora linhas sem código/habilidade.
"""
import argparse
import json
import os
import sys

EXPECTED_HEADERS = ["codigo", "ano", "eixo", "objeto", "habilidade"]


def parse_args():
    p = argparse.ArgumentParser(description="Converter xlsx de habilidades inéditas do RN para JSON")
    p.add_argument("--xlsx", default=os.path.join("data", "fontes", "habilidades_ineditas_rn.xlsx"), help="Arquivo xlsx de entrada")
    p.add_argument("--out", default=os.path.join("bncc_mcp", "data", "diretrizes_rn_ineditas.json"),
                   help="JSON de saída")
    return p.parse_args()


def main():
    from openpyxl import load_workbook

    args = parse_args()
    if not os.path.exists(args.xlsx):
        print(f"Entrada não encontrada: {args.xlsx}")
        sys.exit(1)

    wb = load_workbook(args.xlsx, read_only=True)
    ws = wb.active

    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        print("Planilha vazia.")
        sys.exit(1)

    header = [(str(c) or "").strip().lower() for c in rows[0]]
    for i, expected in enumerate(EXPECTED_HEADERS):
        actual = header[i] if i < len(header) else ""
        if expected not in actual and actual not in (expected, ""):
            print(f"AVISO: coluna {i + 1} esperava '{expected}', encontrou '{actual}'")

    records = []
    skipped = 0
    for row in rows[1:]:
        codigo = str(row[0]).strip() if row[0] is not None else ""
        habilidade_desc = str(row[4]).strip() if len(row) > 4 and row[4] is not None else ""
        if not codigo or not habilidade_desc:
            skipped += 1
            continue
        ano_etapa = str(row[1]).strip() if len(row) > 1 and row[1] is not None else ""
        eixo = str(row[2]).strip() if len(row) > 2 and row[2] is not None else ""
        objeto = str(row[3]).strip() if len(row) > 3 and row[3] is not None else ""
        tipo_oferta = str(row[5]).strip() if len(row) > 5 and row[5] is not None else ""

        record = {
            "codigo": codigo,
            "etapa": "Ensino Fundamental",
            "ano_ou_faixa": ano_etapa,
            "componente": "Computação",
            "eixo": eixo,
            "unidade_tematica": eixo,
            "objeto_conhecimento": objeto,
            "habilidade": habilidade_desc,
            "origem": "Estadual (RN)",
            "tag": "Diretrizes do RN",
            "diretriz_rn": True,
            "em_foco": False,
            "tipo_oferta": tipo_oferta,
            "descricao_explicacao": "",
            "mapa_foco": {
                "objetivos_aprendizagem": "",
                "comentarios": "",
                "conhecimento_previo": ""
            }
        }
        records.append(record)

    wb.close()

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)

    print(f"Total records: {len(records)} (ignoradas: {skipped})")

    eixo_counts = {}
    codes = []
    for r in records:
        eixo_counts[r["eixo"]] = eixo_counts.get(r["eixo"], 0) + 1
        codes.append(r["codigo"])

    print("\nCount by eixo:")
    for e, c in eixo_counts.items():
        print(f"  {e}: {c}")

    print(f"\nOutput saved to: {args.out}")


if __name__ == "__main__":
    main()
