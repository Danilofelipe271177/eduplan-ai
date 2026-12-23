# -*- coding: utf-8 -*-
"""
Build do catálogo curado de recursos digitais (EduPlan/BNCC).

Canônico: app/static/recursos_catalog.json. Fonte de dados: todos os
fragmentos em data/recursos_fragments/*.json (glob ordenado), gravados
pelos curadores. Este script valida cada entrada contra o contrato,
faz merge e sobrescreve o canônico, replicando-o para os espelhos
servidos (public/static, static). Curadores DEVEM editar apenas os
fragmentos e rodar este script — nunca escrever no canônico/nos espelhos.

Uso: python scripts/build_recursos_catalog.py [--check] [--dry-run]
  --check    só valida fragmentos, canônico e espelhos (não escreve)
  --dry-run  valida e mostra o que seria gravado, sem escrever

Sai com exit 1 listando TODOS os erros (arquivo/id). Se o diretório de
fragmentos não existir, termina com mensagem amigável (exit 1). Diretório
existente sem nenhum .json gera catálogo vazio (recursos: []).
"""
import argparse
import datetime
import glob
import hashlib
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRAGMENTS_DIR = os.path.join(ROOT, "data", "recursos_fragments")
CANONICAL = os.path.join(ROOT, "app", "static", "recursos_catalog.json")
MIRRORS = [
    os.path.join(ROOT, "public", "static", "recursos_catalog.json"),
    os.path.join(ROOT, "static", "recursos_catalog.json"),
]

VERSION = 1
MAX_TITULO = 90
MIN_TAGS = 2
MAX_TAGS = 5

TIPOS = ("video", "app", "ferramenta", "dica")
DISCIPLINAS = (
    "Matemática",
    "Língua Portuguesa",
    "Ciências",
    "Ciências da Natureza",
    "História",
    "Geografia",
    "Computação",
    "Arte",
    "Educação Física",
    "Língua Inglesa",
    "Língua Espanhola",
    "Física",
    "Química",
    "Biologia",
    "Filosofia",
    "Sociologia",
    "Ensino Religioso",
)
SERIES = ("anos_iniciais", "anos_finais", "ensino_medio", "educacao_infantil")
ID_PREFIX = {"video": "yt-", "app": "app-", "ferramenta": "fer-", "dica": "dic-"}
# EF07CI07, EM13LP01 e também EM13CHS101/EM13CNT206 (área EM: 3 letras
# + 3 dígitos) — sem isso Filosofia/Sociologia ficavam sem habilidade.
HABILIDADE_RE = re.compile(
    r"^(EF|EI|EM)\d{2}[A-Z]{2,3}\d{2,3}[A-Z]?$|^[A-Z]{2}\d{2}[A-Z]{2}\d{2}$"
)
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

STR_FIELDS = (
    "id",
    "tipo",
    "titulo",
    "url",
    "fonte",
    "descricao",
    "dica_professor",
    "dica_aluno",
    "disciplina",
)
LIST_FIELDS = ("serie_faixa", "habilidades", "tags")
REQUIRED_FIELDS = STR_FIELDS + LIST_FIELDS


def rel(path):
    return os.path.relpath(path, ROOT).replace(os.sep, "/")


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def validate_entry(entry):
    """Retorna lista de erros de uma entrada (vazia = válida)."""
    if not isinstance(entry, dict):
        return ["entrada não é um objeto JSON"]
    missing = [f for f in REQUIRED_FIELDS if f not in entry]
    if missing:
        return [f"campo obrigatório ausente: '{f}'" for f in missing]
    bad = [f for f in STR_FIELDS if not isinstance(entry[f], str)]
    bad += [f for f in LIST_FIELDS if not isinstance(entry[f], list)]
    if bad:
        return [
            "tipo de campo inválido: "
            + ", ".join(
                f"'{f}' esperado {'string' if f in STR_FIELDS else 'lista'}"
                for f in bad
            )
        ]

    errors = []
    if not entry["id"].strip():
        errors.append("'id' vazio")
    elif not SLUG_RE.match(entry["id"]):
        errors.append(f"'id' deve ser slug minúsculo com hifens: {entry['id']!r}")
    if entry["tipo"] not in TIPOS:
        errors.append(
            f"'tipo' inválido: {entry['tipo']!r} (esperado um de: {', '.join(TIPOS)})"
        )
    if entry["disciplina"] not in DISCIPLINAS:
        errors.append(f"'disciplina' inválida: {entry['disciplina']!r}")
    if not entry["titulo"].strip():
        errors.append("'titulo' vazio")
    elif len(entry["titulo"]) > MAX_TITULO:
        errors.append(
            f"'titulo' com {len(entry['titulo'])} caracteres (máx. {MAX_TITULO})"
        )
    for field in ("fonte", "descricao", "dica_professor", "dica_aluno"):
        if not entry[field].strip():
            errors.append(f"'{field}' vazio")
    url = entry["url"]
    if url == "":
        if entry["tipo"] != "dica":
            errors.append("'url' vazia só é permitida para tipo 'dica'")
    elif not url.startswith("https://"):
        errors.append(f"'url' deve começar com https://: {url!r}")
    serie = entry["serie_faixa"]
    if not serie:
        errors.append("'serie_faixa' deve ter ao menos 1 item")
    for item in serie:
        if item not in SERIES:
            errors.append(
                f"'serie_faixa' inválida: {item!r} (esperado um de: {', '.join(SERIES)})"
            )
    for code in entry["habilidades"]:
        if not isinstance(code, str) or not HABILIDADE_RE.match(code):
            errors.append(f"código de 'habilidades' com formato inválido: {code!r}")
    tags = entry["tags"]
    if not MIN_TAGS <= len(tags) <= MAX_TAGS:
        errors.append(
            f"'tags' deve ter {MIN_TAGS}–{MAX_TAGS} itens (tem {len(tags)})"
        )
    for tag in tags:
        if not isinstance(tag, str) or not tag.strip():
            errors.append(f"'tags' com item vazio ou não-string: {tag!r}")
    return errors


def lint_entry(entry):
    """Avisos não bloqueantes (formato sugerido pelo contrato)."""
    if not isinstance(entry, dict):
        return []
    warns = []
    prefix = ID_PREFIX.get(entry.get("tipo"))
    if prefix and isinstance(entry.get("id"), str):
        if not entry["id"].startswith(prefix):
            warns.append(f"'id' deveria começar com {prefix!r} para tipo '{entry['tipo']}'")
    tags = entry.get("tags")
    if isinstance(tags, list):
        mixed = [t for t in tags if isinstance(t, str) and t != t.lower()]
        if mixed:
            warns.append(f"'tags' com itens não minúsculos: {mixed}")
    return warns


def check_unique_ids(entries):
    errors = []
    seen = {}
    for origin, entry in entries:
        if not isinstance(entry, dict):
            continue
        rid = entry.get("id")
        if not isinstance(rid, str) or not rid.strip():
            continue
        if rid in seen:
            errors.append(f"id duplicado '{rid}' ({seen[rid]} e {origin})")
        else:
            seen[rid] = origin
    return errors


def extract_items(data):
    if isinstance(data, list):
        return data, []
    if isinstance(data, dict):
        if "recursos" in data:
            if not isinstance(data["recursos"], list):
                return [], ["'recursos' deve ser lista"]
            return data["recursos"], []
        if "id" in data and "tipo" in data:
            return [data], []
    return [], [
        "estrutura inesperada (esperado lista, objeto com 'recursos' ou um recurso)"
    ]


def load_fragments():
    paths = sorted(glob.glob(os.path.join(FRAGMENTS_DIR, "*.json")))
    entries, errors = [], []
    for path in paths:
        origin_file = rel(path)
        try:
            with open(path, "r", encoding="utf-8-sig") as f:
                data = json.load(f)
        except (OSError, ValueError) as exc:
            errors.append(f"{origin_file}: não foi possível ler JSON ({exc})")
            continue
        items, struct_errors = extract_items(data)
        errors.extend(f"{origin_file}: {e}" for e in struct_errors)
        for index, item in enumerate(items):
            entries.append((f"{origin_file}#{index}", item))
    return paths, entries, errors


def build_document(recursos):
    return {
        "version": VERSION,
        "updated_at": datetime.date.today().isoformat(),
        "recursos": recursos,
    }


def dumps_document(doc):
    return json.dumps(doc, ensure_ascii=False, indent=2) + "\n"


def write_outputs(text):
    os.makedirs(os.path.dirname(CANONICAL), exist_ok=True)
    with open(CANONICAL, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    with open(CANONICAL, "rb") as src:
        payload = src.read()
    for mirror in MIRRORS:
        os.makedirs(os.path.dirname(mirror), exist_ok=True)
        with open(mirror, "wb") as dst:
            dst.write(payload)


def check_outputs(recursos):
    errors = []
    if not os.path.exists(CANONICAL):
        return [f"canônico ausente: {rel(CANONICAL)} (rode o build sem --check)"]
    try:
        with open(CANONICAL, "r", encoding="utf-8-sig") as f:
            doc = json.load(f)
    except ValueError as exc:
        return [f"{rel(CANONICAL)}: JSON inválido ({exc})"]
    if not isinstance(doc, dict) or doc.get("recursos") != recursos:
        errors.append(f"{rel(CANONICAL)} dessincronizado dos fragmentos (rode o build)")
    canon_sha = sha(CANONICAL)
    for mirror in MIRRORS:
        if not os.path.exists(mirror):
            errors.append(f"espelho ausente: {rel(mirror)}")
        elif sha(mirror) != canon_sha:
            errors.append(f"espelho dessincronizado: {rel(mirror)}")
    return errors


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Build do catálogo de recursos digitais (EduPlan/BNCC)."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="só valida fragmentos, canônico e espelhos (não escreve)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="valida e mostra o que seria gravado, sem escrever",
    )
    args = parser.parse_args(argv)
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")

    if not os.path.isdir(FRAGMENTS_DIR):
        print(f"Nenhum fragmento encontrado: {rel(FRAGMENTS_DIR)} não existe.")
        print("Peça aos curadores para gravarem data/recursos_fragments/*.json e rode de novo.")
        return 1

    paths, entries, errors = load_fragments()
    errors.extend(check_unique_ids(entries))
    for origin, entry in entries:
        errors.extend(f"{origin}: {e}" for e in validate_entry(entry))
    warnings = [
        f"{origin}: {w}" for origin, entry in entries for w in lint_entry(entry)
    ]

    if errors:
        print(f"FALHA: {len(errors)} erro(s) no catálogo de recursos:")
        for err in errors:
            print(f"  - {err}")
        return 1
    if warnings:
        print(f"Aviso(s) não bloqueante(s): {len(warnings)}")
        for warn in warnings:
            print(f"  ! {warn}")

    recursos = [entry for _, entry in entries]
    doc = build_document(recursos)
    if not paths:
        print(f"Nenhum fragmento JSON em {rel(FRAGMENTS_DIR)} — catálogo vazio (recursos: []).")
    print(f"OK: {len(paths)} fragmento(s), {len(recursos)} recurso(s) válido(s)")

    if args.check:
        out_errors = check_outputs(recursos)
        if out_errors:
            print(f"FALHA na sincronização ({len(out_errors)} erro(s)):")
            for err in out_errors:
                print(f"  - {err}")
            return 1
        print("OK: canônico e espelhos válidos e sincronizados")
        return 0

    if args.dry_run:
        print("Dry-run: nada gravado. Seria gravado:")
        print(f"  > {rel(CANONICAL)}")
        for mirror in MIRRORS:
            print(f"  > {rel(mirror)}")
        return 0

    write_outputs(dumps_document(doc))
    print(f"  > {rel(CANONICAL)} gravado (version={VERSION}, updated_at={doc['updated_at']})")
    for mirror in MIRRORS:
        print(f"  > {rel(mirror)} sincronizado")
    return 0


if __name__ == "__main__":
    sys.exit(main())
