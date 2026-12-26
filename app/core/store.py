# -*- coding: utf-8 -*-
"""
Persistência SQLite + cache em arquivo (Fase 2).

- SQLite via stdlib `sqlite3` (sem nova dependência).
  Path: env EDUPLAN_DATA_DIR ou ./data/eduplan.db
  Tabelas: jobs(id, type, status, payload, result, created_at, updated_at),
           documents(id, owner, filename, text, created_at),
           plans(id, owner, data, created_at).
- DiskCache simples em arquivos (dict + TTL em ./data/cache/*.json)
  com get/set para semantic-search e stats: get_cache/set_cache.

NOTA: não remove REGISTROS nem os caches em memória (TTLDict/_semantic_cache);
apenas fornece a infra para migração gradual (SQLite = L2, memória = L1).
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import sqlite3
import threading
import time
from typing import Any, Dict, List, Optional

logger = logging.getLogger("eduplan-ai.store")

# ----------------------------------------------------------------------------
# Paths
# ----------------------------------------------------------------------------

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def get_data_dir() -> str:
    """Diretório de dados: EDUPLAN_DATA_DIR ou <repo>/data.

    Em serverless (Vercel) o filesystem do projeto é somente leitura:
    se o diretório não for gravável, cai para /tmp (efêmero, mas
    funcional — persistência real é o volume do Fly)."""
    env_dir = os.environ.get("EDUPLAN_DATA_DIR", "").strip()
    base = env_dir if env_dir else os.path.join(_ROOT, "data")
    try:
        os.makedirs(base, exist_ok=True)
        probe = os.path.join(base, ".write-probe")
        with open(probe, "w", encoding="utf-8") as fh:
            fh.write("ok")
        os.remove(probe)
        return base
    except OSError:
        fallback = os.path.join("/tmp", "eduplan-data")  # noqa: S108 -- fallback serverless (Vercel), sem dado sensível
        os.makedirs(fallback, exist_ok=True)
        return fallback


def get_db_path() -> str:
    return os.path.join(get_data_dir(), "eduplan.db")


def get_cache_dir() -> str:
    d = os.path.join(get_data_dir(), "cache")
    os.makedirs(d, exist_ok=True)
    return d


# ----------------------------------------------------------------------------
# SQLite
# ----------------------------------------------------------------------------

_db_lock = threading.Lock()

_SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    payload TEXT DEFAULT '{}',
    result TEXT DEFAULT '',
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL DEFAULT 'anonymous',
    filename TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL DEFAULT '',
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL DEFAULT 'anonymous',
    data TEXT NOT NULL DEFAULT '{}',
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS contacts (
    protocol TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    page TEXT NOT NULL DEFAULT '',
    created_at REAL NOT NULL
);
"""


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(get_db_path(), check_same_thread=False, timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> str:
    """Cria diretório/tabelas se necessário. Retorna o path do .db."""
    get_data_dir()  # garante diretório
    with _db_lock:
        conn = _connect()
        try:
            conn.executescript(_SCHEMA)
            # Migração EDU-02: TTL de documentos em bancos já existentes.
            cols = [r[1] for r in conn.execute("PRAGMA table_info(documents)")]
            if "expires_at" not in cols:
                conn.execute("ALTER TABLE documents ADD COLUMN expires_at REAL")
            conn.commit()
        finally:
            conn.close()
    return get_db_path()


def _now() -> float:
    return time.time()


# -- jobs -------------------------------------------------------------------

def save_job(job_id: str, job_type: str, status: str = "pending",
             payload: Any = None, result: Any = None) -> Dict[str, Any]:
    """Upsert de job (cria ou atualiza status/payload/result)."""
    init_db()
    now = _now()
    payload_s = payload if isinstance(payload, str) else json.dumps(payload or {}, ensure_ascii=False)
    result_s = result if isinstance(result, str) else json.dumps(result or {}, ensure_ascii=False)
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute("SELECT id, created_at FROM jobs WHERE id = ?", (job_id,))
            row = cur.fetchone()
            if row is None:
                conn.execute(
                    "INSERT INTO jobs (id, type, status, payload, result, created_at, updated_at)"
                    " VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (job_id, job_type, status, payload_s, result_s, now, now),
                )
            else:
                conn.execute(
                    "UPDATE jobs SET type = ?, status = ?, payload = ?, result = ?, updated_at = ?"
                    " WHERE id = ?",
                    (job_type, status, payload_s, result_s, now, job_id),
                )
            conn.commit()
        finally:
            conn.close()
    return get_job(job_id) or {"id": job_id, "type": job_type, "status": status}


def get_job(job_id: str) -> Optional[Dict[str, Any]]:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,))
            row = cur.fetchone()
            return dict(row) if row else None
        finally:
            conn.close()


def update_job_status(job_id: str, status: str, result: Any = None) -> Optional[Dict[str, Any]]:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            if result is not None:
                result_s = result if isinstance(result, str) else json.dumps(result, ensure_ascii=False)
                conn.execute(
                    "UPDATE jobs SET status = ?, result = ?, updated_at = ? WHERE id = ?",
                    (status, result_s, _now(), job_id),
                )
            else:
                conn.execute(
                    "UPDATE jobs SET status = ?, updated_at = ? WHERE id = ?",
                    (status, _now(), job_id),
                )
            conn.commit()
        finally:
            conn.close()
    return get_job(job_id)


# -- documents ---------------------------------------------------------------

def document_ttl_seconds() -> float:
    """TTL de retenção de documentos enviados (LGPD/minimização, EDU-02).

    Padrão 30 dias; configurável via EDUPLAN_DOCUMENT_TTL_DAYS (>0).
    """
    try:
        days = float(os.environ.get("EDUPLAN_DOCUMENT_TTL_DAYS", "30"))
    except ValueError:
        days = 30.0
    return max(days, 0.0) * 86400.0


def purge_expired_documents() -> int:
    """Apaga documentos vencidos. Retorna quantos foram removidos."""
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute(
                "DELETE FROM documents WHERE expires_at IS NOT NULL AND expires_at <= ?",
                (_now(),),
            )
            conn.commit()
            return cur.rowcount or 0
        finally:
            conn.close()


def save_document(doc_id: str, owner: str, filename: str, text: str) -> Dict[str, Any]:
    """Upsert de documento extraído (L2 persistente; L1 continua sendo o TTLDict).

    Não permite sobrescrever documento de outro dono (EDU-02).
    """
    init_db()
    owner = (owner or "anonymous").strip() or "anonymous"
    now = _now()
    expires_at = now + document_ttl_seconds()
    with _db_lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT owner FROM documents WHERE id = ?", (doc_id,)
            ).fetchone()
            if row is not None and row["owner"] != owner:
                raise PermissionError("documento pertence a outro usuário")
            conn.execute(
                "INSERT OR REPLACE INTO documents (id, owner, filename, text, created_at, expires_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (doc_id, owner, filename or "", text or "", now, expires_at),
            )
            conn.commit()
        finally:
            conn.close()
    return {"id": doc_id, "owner": owner, "filename": filename, "expires_at": expires_at}


def get_document(doc_id: str) -> Optional[Dict[str, Any]]:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
            row = cur.fetchone()
            if row is None:
                return None
            out = dict(row)
            expires_at = out.get("expires_at")
            if expires_at is not None and float(expires_at) <= _now():
                conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
                conn.commit()
                return None
            return out
        finally:
            conn.close()


def delete_document(doc_id: str, owner: str) -> bool:
    """Apaga documento somente se pertencer ao owner. True se apagou."""
    init_db()
    owner = (owner or "anonymous").strip() or "anonymous"
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute(
                "DELETE FROM documents WHERE id = ? AND owner = ?", (doc_id, owner)
            )
            conn.commit()
            return (cur.rowcount or 0) > 0
        finally:
            conn.close()


def list_documents(owner: Optional[str] = None, limit: int = 50) -> List[Dict[str, Any]]:
    init_db()
    limit = max(1, min(int(limit or 50), 200))
    with _db_lock:
        conn = _connect()
        try:
            if owner:
                cur = conn.execute(
                    "SELECT id, owner, filename, created_at FROM documents"
                    " WHERE owner = ? ORDER BY created_at DESC LIMIT ?",
                    (owner, limit),
                )
            else:
                cur = conn.execute(
                    "SELECT id, owner, filename, created_at FROM documents"
                    " ORDER BY created_at DESC LIMIT ?",
                    (limit,),
                )
            return [dict(r) for r in cur.fetchall()]
        finally:
            conn.close()


# -- plans -------------------------------------------------------------------

def save_plan(plan_id: str, owner: str, data: Any) -> Dict[str, Any]:
    """Salva plano do owner. Não sobrescreve plano de outro dono (EDU-03)."""
    init_db()
    owner = (owner or "anonymous").strip() or "anonymous"
    data_s = data if isinstance(data, str) else json.dumps(data or {}, ensure_ascii=False)
    with _db_lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT owner, created_at FROM plans WHERE id = ?", (plan_id,)
            ).fetchone()
            if row is not None and row["owner"] != owner:
                raise PermissionError("plano pertence a outro usuário")
            created_at = row["created_at"] if row is not None else _now()
            conn.execute(
                "INSERT OR REPLACE INTO plans (id, owner, data, created_at)"
                " VALUES (?, ?, ?, ?)",
                (plan_id, owner, data_s, created_at),
            )
            conn.commit()
        finally:
            conn.close()
    return {"id": plan_id, "owner": owner}


def get_plan(plan_id: str) -> Optional[Dict[str, Any]]:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            cur = conn.execute("SELECT * FROM plans WHERE id = ?", (plan_id,))
            row = cur.fetchone()
            if not row:
                return None
            out = dict(row)
            try:
                out["data"] = json.loads(out.get("data") or "{}")
            except Exception as exc:
                logger.debug("plano %s com data ilegível; devolvendo linha crua: %s", exc)
            return out
        finally:
            conn.close()


def delete_plan(plan_id: str, owner: str) -> bool:
    init_db()
    owner = (owner or "anonymous").strip() or "anonymous"
    with _db_lock:
        conn = _connect()
        try:
            conn.execute(
                "DELETE FROM plans WHERE id = ? AND owner = ?",
                (plan_id, owner),
            )
            conn.commit()
            # Always return True para idempotência: o frontend já trata a remoção
            # otimista + tombstone (Task 2), então não importa se a linha já estava ausente.
            return True
        finally:
            conn.close()


def list_plans(owner: Optional[str] = None, limit: int = 50) -> List[Dict[str, Any]]:
    init_db()
    limit = max(1, min(int(limit or 50), 200))
    with _db_lock:
        conn = _connect()
        try:
            if owner:
                cur = conn.execute(
                    "SELECT id, owner, data, created_at FROM plans WHERE owner = ?"
                    " ORDER BY created_at DESC LIMIT ?",
                    (owner, limit),
                )
            else:
                cur = conn.execute(
                    "SELECT id, owner, data, created_at FROM plans WHERE 1=1"
                    " ORDER BY created_at DESC LIMIT ?",
                    (limit,),
                )
            plans = []
            for r in cur.fetchall():
                item = dict(r)
                try:
                    item["data"] = json.loads(item.get("data") or "{}")
                except Exception:
                    item["data"] = {}
                plans.append(item)
            return plans
        finally:
            conn.close()


# -- contacts ----------------------------------------------------------------

def save_contact(protocol: str, name: str, email: str, subject: str,
                 message: str, page: str = "") -> Dict[str, Any]:
    """Persiste mensagem do Fale Conosco ANTES de confirmar sucesso (EDU-04)."""
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            conn.execute(
                "INSERT INTO contacts (protocol, name, email, subject, message, page, created_at)"
                " VALUES (?, ?, ?, ?, ?, ?, ?)",
                (protocol, name, email, subject or "", message, page or "", _now()),
            )
            conn.commit()
        finally:
            conn.close()
    return {"protocol": protocol}


def get_contact(protocol: str) -> Optional[Dict[str, Any]]:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            row = conn.execute(
                "SELECT * FROM contacts WHERE protocol = ?", (protocol,)
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()


# ----------------------------------------------------------------------------
# DiskCache (arquivos ./data/cache/*.json, dict + TTL)
# ----------------------------------------------------------------------------

_KEY_RE = re.compile(r"[^A-Za-z0-9_.-]+")
_cache_lock = threading.Lock()


def _cache_path(key: str) -> str:
    safe = _KEY_RE.sub("_", key).strip("._")[:120] or "default"
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:16]
    return os.path.join(get_cache_dir(), f"{safe}.{digest}.json")


def set_cache(key: str, value: Any, ttl_seconds: int = 3600) -> None:
    """Persiste `value` (JSON-serializável) em disco com TTL."""
    path = _cache_path(key)
    payload = {"value": value, "expires_at": time.time() + max(1, int(ttl_seconds))}
    with _cache_lock:
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False)
        os.replace(tmp, path)


def get_cache(key: str, default: Any = None) -> Any:
    """Lê cache em disco; retorna `default` se ausente/expirado/corrompido."""
    path = _cache_path(key)
    try:
        with open(path, encoding="utf-8") as f:
            payload = json.load(f)
        if not isinstance(payload, dict) or "value" not in payload:
            return default
        if time.time() > float(payload.get("expires_at", 0)):
            try:
                os.remove(path)
            except OSError:
                pass
            return default
        return payload["value"]
    except (FileNotFoundError, ValueError, OSError):
        return default


def invalidate_cache(key: str) -> None:
    try:
        os.remove(_cache_path(key))
    except OSError:
        pass


# -- quota de IA por usuário + idempotência (EDU-11) --------------------------

_AI_SCHEMA = """
CREATE TABLE IF NOT EXISTS ai_usage (
    user TEXT NOT NULL,
    day TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user, day)
);
CREATE TABLE IF NOT EXISTS idempotency (
    user TEXT NOT NULL,
    key TEXT NOT NULL,
    response TEXT NOT NULL,
    created_at REAL NOT NULL,
    PRIMARY KEY (user, key)
);
"""


def _init_ai_tables(conn) -> None:
    conn.executescript(_AI_SCHEMA)


def dia_fortaleza() -> str:
    """Dia-calendário America/Fortaleza (mesma borda da ponte)."""
    import datetime
    from zoneinfo import ZoneInfo

    return datetime.datetime.now(ZoneInfo("America/Fortaleza")).date().isoformat()


# Escopo do teto global na mesma tabela ai_usage (reserva local;
# o contador persistente compartilhado vive na ponte v7).
AI_QUOTA_GLOBAL_USER = "__global__"


def reservar_quota_local(user: str, user_limit: int, global_limit: int) -> bool:
    """Reserva 1 geração nos contadores local (usuário + global).

    Atômico sob o lock do processo. False se qualquer teto já foi
    atingido (nada é incrementado). É o caminho de reserva quando a
    ponte v7 ainda não está no ar ou a sessão não é da ponte —
    declarado: em serverless este contador é por instância/efêmero,
    a persistência de verdade é a ponte.
    """
    init_db()
    day = dia_fortaleza()
    with _db_lock:
        conn = _connect()
        try:
            _init_ai_tables(conn)

            def _atual(escopo: str) -> int:
                row = conn.execute(
                    "SELECT count FROM ai_usage WHERE user = ? AND day = ?",
                    (escopo, day),
                ).fetchone()
                return row[0] if row else 0

            if _atual(AI_QUOTA_GLOBAL_USER) >= global_limit:
                conn.commit()
                return False
            if _atual(user) >= user_limit:
                conn.commit()
                return False
            for escopo in (AI_QUOTA_GLOBAL_USER, user):
                conn.execute(
                    "INSERT INTO ai_usage (user, day, count) VALUES (?, ?, 1) "
                    "ON CONFLICT(user, day) DO UPDATE SET count = count + 1",
                    (escopo, day),
                )
            conn.commit()
            return True
        finally:
            conn.close()


def liberar_quota_local(user: str) -> None:
    """Estorna uma reserva local (contingência/recusa/erro)."""
    init_db()
    day = dia_fortaleza()
    with _db_lock:
        conn = _connect()
        try:
            _init_ai_tables(conn)
            for escopo in (AI_QUOTA_GLOBAL_USER, user):
                conn.execute(
                    "UPDATE ai_usage SET count = MAX(count - 1, 0) "
                    "WHERE user = ? AND day = ?",
                    (escopo, day),
                )
            conn.commit()
        finally:
            conn.close()


def consume_ai_quota(user: str, daily_limit: int) -> bool:
    """Incrementa o uso diário do usuário; False se o teto já foi atingido."""
    init_db()
    day = dia_fortaleza()
    with _db_lock:
        conn = _connect()
        try:
            _init_ai_tables(conn)
            row = conn.execute(
                "SELECT count FROM ai_usage WHERE user = ? AND day = ?", (user, day)
            ).fetchone()
            current = row[0] if row else 0
            if current >= daily_limit:
                conn.commit()
                return False
            conn.execute(
                "INSERT INTO ai_usage (user, day, count) VALUES (?, ?, 1) "
                "ON CONFLICT(user, day) DO UPDATE SET count = count + 1",
                (user, day),
            )
            conn.commit()
            return True
        finally:
            conn.close()


def get_idempotent_response(user: str, key: str, ttl_seconds: float = 86400):
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            _init_ai_tables(conn)
            conn.execute(
                "DELETE FROM idempotency WHERE created_at < ?", (_now() - ttl_seconds,)
            )
            row = conn.execute(
                "SELECT response FROM idempotency WHERE user = ? AND key = ?",
                (user, key),
            ).fetchone()
            conn.commit()
            return json.loads(row[0]) if row else None
        finally:
            conn.close()


def save_idempotent_response(user: str, key: str, response) -> None:
    init_db()
    with _db_lock:
        conn = _connect()
        try:
            _init_ai_tables(conn)
            conn.execute(
                "INSERT OR REPLACE INTO idempotency (user, key, response, created_at) "
                "VALUES (?, ?, ?, ?)",
                (user, key, json.dumps(response, ensure_ascii=False), _now()),
            )
            conn.commit()
        finally:
            conn.close()
