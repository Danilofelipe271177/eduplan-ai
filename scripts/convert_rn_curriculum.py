#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Importa o Currículo Potiguar (RN) — Ensino Fundamental e Ensino Médio —
para o catálogo canônico `app/static/bncc_all_skills.json`.

Regras (plano aprovado):

* **Restauração BNCC** — o texto oficial da BNCC volta para o registro canônico
  de todo código existente em `bncc_mcp/data/bncc_habilidades.csv`
  (a importação anterior havia sobrescrito 868 textos pelas reescritas do RN).
* **Granularidade por ano** — cada linha da planilha do EF que traz um texto
  distinto do canônico vira a variante `<BASE>-<N>ANO` (ex.: `EF06MA01-2ANO`)
  com `codigo_base`, preservando o texto do ano.
* **`curriculo`** (decisão D2) — somente em variantes e em registros
  exclusivos do RN; as habilidades oficiais da BNCC não são marcadas.
* **`tag` híbrida** — códigos nacionais mantêm `BNCC`; registros exclusivos do RN
  passam a valer `RN Ensino Fundamental` / `RN Ensino Médio` / `RN Educação Infantil`.
* **Invariante** — `diretriz_rn` é verdadeiro exatamente quando `curriculo` existe.

Uso:
    python scripts/convert_rn_curriculum.py            # regenera (idempotente)
    python scripts/convert_rn_curriculum.py --dry-run  # só valida, não grava

⚠️ HISTÓRICO / NÃO RODAR (2026-12-23): a planilha do EF importada por este
script continha 1.302 registros sintéticos (variantes -ANO e códigos
inventados com textos de molde, sem fonte na BNCC nem no Currículo
Potiguar), excluídos do catálogo por decisão do Danilo. Rodar este script
reintroduziria os sintéticos com tag BNCC. A trava de CI
tests/catalogo_bncc_oficial_test.py falha se isso acontecer. Para uma
futura importação do Currículo Potiguar, partir do documento oficial
(SEEC/RN), nunca da planilha de trabalho.
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

try:
    import openpyxl
except ImportError:  # pragma: no cover
    sys.exit("openpyxl é obrigatório: pip install openpyxl")

BASE = Path(__file__).resolve().parent.parent
CANONICO = BASE / "app" / "static" / "bncc_all_skills.json"
OFICIAL_CSV = BASE / "bncc_mcp" / "data" / "bncc_habilidades.csv"
XLSX_EF = BASE / "data" / "fontes" / "habilidades_curriculoRN_ensinofundamental.xlsx"
XLSX_EM = BASE / "data" / "fontes" / "habilidades_curriculoRN_ensinomedio.xlsx"
DIR_RN = BASE / "bncc_mcp" / "data" / "diretrizes_rn.json"
DIR_INEDITAS = BASE / "bncc_mcp" / "data" / "diretrizes_rn_ineditas.json"

CURR_EF = "RN Ensino Fundamental"
CURR_EM = "RN Ensino Médio"
CURR_EI = "RN Educação Infantil"
CURR_POR_ETAPA = {
    "Ensino Fundamental": CURR_EF,
    "Ensino Médio": CURR_EM,
    "Educação Infantil": CURR_EI,
}

# campos do registro canônico restaurados a partir da BNCC oficial
CAMPOS_OFICIAIS = (
    "habilidade",
    "unidade_tematica",
    "objeto_conhecimento",
    "campo_experiencia",
    "ano_ou_faixa",
    "componente",
)

# expectativas HISTÓRICAS do plano (D1: 925 variantes / catálogo 3.632,
# incluindo os 1.302 sintéticos excluídos em 2026-12-23 — não usar)
ESPERADO = {
    "total": 3632,
    "variantes": 925,
    "extras": 33,
    "restaurados": 868,
    "curriculo_ef": 1469,
    "curriculo_em": 469,
    "curriculo_ei": 4,
    # tags: BNCC = 1.969 pré-existentes + 913 variantes de base BNCC;
    # RN EF = 167 - 10, RN EM = 469 - 17, RN EI = 4 - 4. Os 31 extras
    # nacionais de
    # Computação (origem Nacional) são BNCC Computação (110 + 31 = 141,
    # total oficial do Complemento), adotados pela rede (curriculo mantido).
    "tag_bncc": 2882,
    "tag_rn_ef": 157,
    "tag_rn_em": 452,
    "tag_rn_ei": 0,
    "tag_comp": 141,
}


def _s(value) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value != value:
        return ""
    return str(value).strip()


def norm_text(value) -> str:
    return " ".join(_s(value).split())


def numero_de(valor: str) -> int | None:
    m = re.search(r"(\d+)", _s(valor))
    return int(m.group(1)) if m else None


# --------------------------------------------------------------------------- #
# leitura das fontes
# --------------------------------------------------------------------------- #
def load_oficial() -> dict[str, dict]:
    """BNCC oficial (csv enriquecido) indexada por código."""
    with OFICIAL_CSV.open(encoding="utf-8-sig") as fh:
        rows = list(csv.DictReader(fh))
    key = next(k for k in rows[0] if "dig" in k)
    campo_key = next((k for k in rows[0] if k.startswith("campo_exp")), "campo_experiencia")
    out: dict[str, dict] = {}
    for r in rows:
        code = _s(r.get(key)).upper()
        if not code:
            continue
        out[code] = {
            "habilidade": _s(r.get("habilidade")),
            "unidade_tematica": _s(r.get("unidade_tematica")),
            "objeto_conhecimento": _s(r.get("objeto_conhecimento")),
            "campo_experiencia": _s(r.get(campo_key)),
            "ano_ou_faixa": _s(r.get("ano_ou_faixa")),
            "componente": _s(r.get("componente")),
            "em_foco": _s(r.get("em_foco")).lower() == "sim",
        }
    return out


def _sheet_rows(path: Path, sheet_index: int, header_cell: str) -> list[dict]:
    """Lê a aba cuja linha de cabeçalho tem uma célula idêntica a `header_cell`."""
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        ws = wb.worksheets[sheet_index]
        header: list[str] | None = None
        rows: list[dict] = []
        for raw in ws.iter_rows(values_only=True):
            if header is None:
                if raw and any(_s(c) == header_cell for c in raw):
                    header = [_s(c) for c in raw]
                continue
            if not raw or all(c is None for c in raw):
                continue
            rows.append({header[j]: raw[j] for j in range(min(len(header), len(raw)))})
        if header is None:
            raise SystemExit(f"cabeçalho '{header_cell}' não encontrado em {path.name}")
        return rows
    finally:
        wb.close()


def load_ef_rows() -> list[dict]:
    """Aba 'Todas Habilidades (1.408)' — 1.408 linhas / 1.351 códigos únicos.

    A aba 'Habilidades Específicas RN' é subconjunto exato dela (106/106 linhas).
    """
    out = []
    for r in _sheet_rows(XLSX_EF, 1, "Código da Habilidade"):
        code = _s(r.get("Código da Habilidade")).upper()
        if not code:
            continue
        out.append(
            {
                "codigo": code,
                "componente": _s(r.get("Componente Curricular")),
                "ano_raw": _s(r.get("Ano / Série")),
                "unidade_raw": _s(r.get("Unidade Temática / Campo de Atuação")),
                "objeto": _s(r.get("Objeto de Conhecimento")),
                "habilidade": _s(r.get("Descrição da Habilidade")),
                "origem": _s(r.get("Abrangência / Origem")),
            }
        )
    return out


def load_em_rows() -> list[dict]:
    """Aba 'Matriz de Habilidades RN' — 452 linhas / 452 códigos únicos."""
    out = []
    for r in _sheet_rows(XLSX_EM, 1, "Código da Habilidade"):
        code = _s(r.get("Código da Habilidade")).upper()
        if not code:
            continue
        objetos = _s(r.get("Objetos do Conhecimento / Eixos"))
        partes = [p.strip() for p in objetos.split(";") if p.strip()]
        eixo = "; ".join(partes[1:]) if len(partes) > 1 else ""
        out.append(
            {
                "codigo": code,
                "area": _s(r.get("Área do Conhecimento")),
                "componente": _s(r.get("Componente Curricular (Disciplina)")),
                "habilidade": _s(r.get("Descrição da Habilidade Específica do RN")),
                "objeto": partes[0] if partes else "",
                "eixo": eixo,
                "unidade": (eixo.split(";")[0].strip() if eixo else (partes[0] if partes else "")),
                "serie": _s(r.get("Série / Etapa Recomendada")),
                "status": _s(r.get("Status no Planejamento")),
            }
        )
    return out


def split_unidade_campo(valor: str) -> tuple[str, str]:
    valor = _s(valor)
    if " / " in valor:
        a, b = valor.split(" / ", 1)
        return a.strip(), b.strip()
    return valor, ""


def build_variant(row: dict, base: dict, ano: str) -> dict:
    unidade, campo = split_unidade_campo(row["unidade_raw"])
    return {
        "codigo": f'{row["codigo"]}-{int(ano)}ANO',
        "codigo_base": row["codigo"],
        "etapa": "Ensino Fundamental",
        "componente": row["componente"] or base.get("componente", ""),
        "ano_ou_faixa": ano,
        "campo_experiencia": campo,
        "unidade_tematica": unidade,
        "objeto_conhecimento": row["objeto"],
        "habilidade": row["habilidade"],
        "em_foco": False,
        "tag": base.get("tag", "BNCC"),
        "curriculo": CURR_EF,
        "diretriz_rn": True,
        "origem": row["origem"] or "Regional (RN)",
    }


# --------------------------------------------------------------------------- #
# transformação
# --------------------------------------------------------------------------- #
def main() -> int:
    if "--forcar-historico" not in sys.argv:
        print(__doc__.split("⚠️")[1].strip())
        print("\nAbortado. Use --forcar-historico apenas para reproduzir o estado antigo.")
        return 2
    dry_run = "--dry-run" in sys.argv
    oficial = load_oficial()
    ef_rows = load_ef_rows()
    em_rows = load_em_rows()
    catalogo = json.loads(CANONICO.read_text(encoding="utf-8"))
    by_code: dict[str, dict] = {}
    for rec in catalogo:
        code = _s(rec.get("codigo")).upper()
        if code:
            by_code[code] = rec

    # 0. reset determinístico (idempotência): descarta variantes e campos derivados
    removidas = 0
    for code in [c for c, r in by_code.items() if r.get("codigo_base") and r["codigo_base"] != c]:
        del by_code[code]
        removidas += 1
    for rec in by_code.values():
        rec.pop("curriculo", None)
        rec.pop("codigo_base", None)
        rec.pop("diretriz_rn", None)

    # 1. textos oficiais da BNCC de volta para o canônico (regressão da importação anterior)
    file_codes = {r["codigo"] for r in ef_rows}
    restaurados = 0
    for code in sorted(file_codes & set(oficial)):
        rec = by_code.get(code)
        if rec is None:
            continue
        antes = dict(rec)
        for field in CAMPOS_OFICIAIS:
            rec[field] = oficial[code][field]
        rec["em_foco"] = oficial[code]["em_foco"]
        if rec != antes:
            restaurados += 1

    # 2. curriculo nos registros exclusivos do RN presentes na planilha (D2)
    for code in sorted(file_codes):
        rec = by_code.get(code)
        if rec is None:
            raise SystemExit(f"código do arquivo ausente do catálogo: {code}")
        rec["codigo_base"] = code
        if code not in oficial:
            rec["curriculo"] = CURR_EF

    # 3. Ensino Médio (452 códigos exclusivos do RN)
    for row in em_rows:
        rec = by_code.setdefault(row["codigo"], {"codigo": row["codigo"]})
        rec.update(
            {
                "etapa": "Ensino Médio",
                "componente": row["componente"],
                "area": row["area"],
                "ano_ou_faixa": row["serie"],
                "campo_experiencia": "",
                "unidade_tematica": row["unidade"],
                "objeto_conhecimento": row["objeto"],
                "habilidade": row["habilidade"],
                "eixo": row["eixo"],
                "em_foco": bool(rec.get("em_foco", False)),
                "codigo_base": row["codigo"],
                "curriculo": CURR_EM,
                "status_planejamento": row["status"],
            }
        )

    # 4. variantes por ano (linhas cujo texto difere do canônico)
    by_year: dict[str, list[dict]] = defaultdict(list)
    for row in ef_rows:
        by_year[row["codigo"]].append(row)
    variants: list[dict] = []
    for code, rows in by_year.items():
        canon = by_code[code]
        anos = [numero_de(r["ano_raw"]) for r in rows]
        if None in anos or len(set(anos)) != len(anos):
            raise SystemExit(f"(codigo, ano) não único para {code}: {anos}")
        base_text = norm_text(canon.get("habilidade"))
        for row in rows:
            if norm_text(row["habilidade"]) == base_text:
                continue
            variants.append(build_variant(row, canon, f'{numero_de(row["ano_raw"]):02d}'))

    # 5. extras (diretrizes + inéditas) que antes só existiam no backend
    extras_fonte: dict[str, dict] = {}
    for path in (DIR_RN, DIR_INEDITAS):
        for rec in json.loads(path.read_text(encoding="utf-8")):
            code = _s(rec.get("codigo")).upper()
            if code:
                extras_fonte.setdefault(code, rec)
    extras_adicionados = 0
    for code, rec in extras_fonte.items():
        if code in by_code:
            continue
        novo = {k: v for k, v in rec.items() if v not in ("", None)}
        novo["codigo"] = code
        novo["codigo_base"] = code
        novo["etapa"] = novo.get("etapa") or "Ensino Fundamental"
        novo["em_foco"] = bool(novo.get("em_foco", False))
        by_code[code] = novo
        extras_adicionados += 1

    # 6. tag híbrida + invariante curriculo <=> diretriz_rn
    for rec in by_code.values():
        etapa = rec.get("etapa") or "Ensino Fundamental"
        # Extras nacionais (Complemento BNCC Computação reproduzido nas
        # Diretrizes do RN) NÃO são exclusivos do RN: mantêm a tag nacional
        # e só ganham curriculo/diretriz_rn (adotados pela rede).
        nacional = rec.get("origem") == "Nacional (BNCC)"
        exclusivo_rn = (
            rec.get("tag") == "Diretrizes do RN" or rec.get("codigo") in extras_fonte
        ) and not nacional
        if exclusivo_rn:
            curriculo = rec.get("curriculo") or CURR_POR_ETAPA.get(etapa, CURR_EF)
            rec["tag"] = curriculo
        elif rec.get("codigo") in extras_fonte:
            curriculo = rec.get("curriculo") or CURR_POR_ETAPA.get(etapa, CURR_EF)
            rec["tag"] = "BNCC Computação"
        else:
            curriculo = rec.get("curriculo")
        if curriculo:
            rec["curriculo"] = curriculo
            rec["diretriz_rn"] = True
            if not rec.get("origem"):
                rec["origem"] = "Regional (RN)"
        rec.setdefault("codigo_base", rec.get("codigo"))
        if rec.get("tag") == "Diretrizes do RN":
            raise SystemExit(f'tag legada remanescente: {rec.get("codigo")}')

    # variantes herdam a tag do canônico
    for variant in variants:
        base = by_code.get(variant["codigo_base"])
        if base is None:
            raise SystemExit(f'canônico ausente para a variante {variant["codigo"]}')
        variant["tag"] = base.get("tag", variant["tag"])
        by_code[variant["codigo"]] = variant

    # 7. gravação
    final = sorted(by_code.values(), key=lambda r: r["codigo"])
    if not dry_run:
        CANONICO.write_text(
            json.dumps(final, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        for path in (DIR_RN, DIR_INEDITAS):
            dados = json.loads(path.read_text(encoding="utf-8"))
            alterado = False
            for rec in dados:
                etapa = rec.get("etapa") or "Ensino Fundamental"
                novo = CURR_POR_ETAPA.get(etapa, CURR_EF)
                # nacional reproduzido nas Diretrizes: tag nacional, curriculo RN
                tag = "BNCC Computação" if rec.get("origem") == "Nacional (BNCC)" else novo
                if rec.get("tag") != tag or rec.get("curriculo") != novo:
                    rec["tag"] = tag
                    rec["curriculo"] = novo
                    rec["diretriz_rn"] = True
                    rec.setdefault("codigo_base", rec.get("codigo"))
                    alterado = True
            if alterado:
                path.write_text(
                    json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
                )

    # 8. validação
    tags = Counter(r.get("tag") for r in final)
    curr = Counter(r.get("curriculo") for r in final if r.get("curriculo"))
    duplicados = [c for c, n in Counter(r["codigo"] for r in final).items() if n > 1]
    nao_restaurados = [
        c
        for c in sorted(file_codes & set(oficial))
        if norm_text(by_code[c].get("habilidade")) != norm_text(oficial[c]["habilidade"])
    ]
    cobertas = len(variants) + sum(1 for c in file_codes if c not in oficial)
    n_curriculo = sum(1 for r in final if r.get("curriculo"))
    n_diretriz = sum(1 for r in final if r.get("diretriz_rn"))

    checks = [
        ("códigos duplicados", not duplicados, duplicados[:5]),
        ("total de registros", len(final) == ESPERADO["total"], len(final)),
        ("variantes por ano", len(variants) == ESPERADO["variantes"], len(variants)),
        ("extras no catálogo", all(c in by_code for c in extras_fonte), sorted(extras_fonte)),
        ("textos oficiais restaurados", not nao_restaurados, nao_restaurados[:5]),
        ("linhas do EF cobertas", cobertas == len(ef_rows), (cobertas, len(ef_rows))),
        ("tag legada zerada", tags.get("Diretrizes do RN", 0) == 0, tags.get("Diretrizes do RN")),
        ("curriculo <=> diretriz_rn", n_curriculo == n_diretriz, (n_curriculo, n_diretriz)),
        ("curriculo RN EF", curr.get(CURR_EF) == ESPERADO["curriculo_ef"], curr.get(CURR_EF)),
        ("curriculo RN EM", curr.get(CURR_EM) == ESPERADO["curriculo_em"], curr.get(CURR_EM)),
        ("curriculo RN EI", curr.get(CURR_EI) == ESPERADO["curriculo_ei"], curr.get(CURR_EI)),
        ("tag BNCC", tags.get("BNCC") == ESPERADO["tag_bncc"], tags.get("BNCC")),
        ("tag RN EF", tags.get(CURR_EF) == ESPERADO["tag_rn_ef"], tags.get(CURR_EF)),
        ("tag RN EM", tags.get(CURR_EM) == ESPERADO["tag_rn_em"], tags.get(CURR_EM)),
        ("tag RN EI", tags.get(CURR_EI) == ESPERADO["tag_rn_ei"], tags.get(CURR_EI)),
        ("tag Computação", tags.get("BNCC Computação") == ESPERADO["tag_comp"],
         tags.get("BNCC Computação")),
        ("nenhuma tag órfã",
         set(tags) <= {"BNCC", "BNCC Computação", CURR_EF, CURR_EM, CURR_EI},
         set(tags)),
    ]

    print(f"{'[DRY-RUN]' if dry_run else '[GRAVADO]'} {CANONICO.relative_to(BASE)}")
    print(f"  registros          : {len(final)}")
    print(f"  variantes por ano  : {len(variants)} (reset: {removidas})")
    print(f"  extras (backend)   : {extras_adicionados} novos / {len(extras_fonte)} no total")
    print(f"  textos restaurados : {restaurados}")
    print(f"  tags               : {dict(tags)}")
    print(f"  curriculo          : {dict(curr)}")
    print("\nValidação:")
    falhas = 0
    for nome, ok, valor in checks:
        print(f"  {'[OK]    ' if ok else '[FALHA] '} {nome}{'' if ok else f' -> {valor}'}")
        falhas += 0 if ok else 1
    if falhas:
        print(f"\n{falhas} verificação(ões) falharam")
        return 1
    print("\nTodas as verificações passaram.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
