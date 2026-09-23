import json
import os
from openpyxl import load_workbook

XLSX_PATH = r"C:\Users\danil\OneDrive\Área de Trabalho\BNCC\habilidades_ineditas_rn.xlsx"
OUTPUT_PATH = r"C:\Users\danil\OneDrive\Área de Trabalho\BNCC\bncc_mcp\data\diretrizes_rn_ineditas.json"

wb = load_workbook(XLSX_PATH, read_only=True)
ws = wb.active

records = []
for row in ws.iter_rows(min_row=2, values_only=True):
    codigo = row[0]
    if codigo is None:
        continue
    codigo = str(codigo).strip()
    ano_etapa = str(row[1]).strip() if row[1] else ""
    eixo = str(row[2]).strip() if row[2] else ""
    objeto = str(row[3]).strip() if row[3] else ""
    habilidade_desc = str(row[4]).strip() if row[4] else ""
    tipo_oferta = str(row[5]).strip() if row[5] else ""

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

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
    json.dump(records, f, ensure_ascii=False, indent=2)

print(f"Total records: {len(records)}")

eixo_counts = {}
codes = []
for r in records:
    eixo_counts[r["eixo"]] = eixo_counts.get(r["eixo"], 0) + 1
    codes.append(r["codigo"])

print("\nCount by eixo:")
for e, c in eixo_counts.items():
    print(f"  {e}: {c}")

print(f"\nAll codes ({len(codes)}):")
for c in codes:
    print(f"  {c}")

print(f"\nOutput saved to: {OUTPUT_PATH}")
