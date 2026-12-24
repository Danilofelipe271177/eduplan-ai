# -*- coding: utf-8 -*-
"""Ponte de geração para a suíte promptfoo offline (casos dourados).

Processo persistente: lê um cenário JSON por linha em stdin e responde uma
linha JSON com o envelope ``{"capturas": [...], "resultado": ...}``.

O provedor de IA é substituído por um falso determinístico que captura
``system``/``prompt``/``temperature`` de cada chamada e devolve a resposta
controlada do cenário (fila ``respostas``: dict vira JSON, string vai crua —
é assim que o caso de JSON truncado entra). Nenhuma rede, nenhuma chave.

Geradores exercitados (os reais, só o provedor é falso):
  plano            ai_engine._generate_pedagogical_lesson_plan_async
  objetivos        ai_engine._generate_learning_objectives_async
  material         material_engine.generate_material_async
  rubrica          rubrics_generator.generate_analytical_rubric
  ficha            rubrics_generator.generate_student_worksheet
  roteiro_professor rubrics_generator.generate_teacher_guide
  validar_codigos  source_guard.extract_bncc_codes + verify_bncc_codes

O job ``frontend`` do CI roda ``npm run test:ia`` sem ``pip install``:
``ai_engine`` importa ``httpx`` no topo, então um stub mínimo entra em
``sys.modules`` quando o pacote está ausente. O stub nunca é chamado —
o provedor falso substitui ``_aexecute_universal_ai``/``_execute_universal_ai``
antes de qualquer gerador rodar.
"""
from __future__ import annotations

import asyncio
import inspect
import json
import sys
import types
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))


def _instalar_stub_httpx() -> None:
    """Stub mínimo de httpx p/ importar ai_engine sem o pacote (CI frontend)."""
    try:
        import httpx  # noqa: F401

        return
    except ImportError:
        pass
    stub = types.ModuleType("httpx")

    class _NuncaChamado:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            raise RuntimeError(
                "httpx stub da ponte de geração: provedor real não pode ser chamado"
            )

    stub.AsyncClient = _NuncaChamado  # type: ignore[attr-defined]
    stub.Timeout = _NuncaChamado  # type: ignore[attr-defined]
    stub.HTTPError = RuntimeError  # type: ignore[attr-defined]
    sys.modules["httpx"] = stub


_instalar_stub_httpx()

from app.services import ai_engine, material_engine, rubrics_generator  # noqa: E402
from bncc_mcp import source_guard  # noqa: E402

_CATALOGO: Dict[str, Dict[str, Any]] | None = None


def _catalogo() -> Dict[str, Dict[str, Any]]:
    global _CATALOGO
    if _CATALOGO is None:
        skills = json.loads(
            (ROOT / "app/static/bncc_all_skills.json").read_text(encoding="utf-8")
        )
        _CATALOGO = {str(s["codigo"]).upper(): s for s in skills}
    return _CATALOGO


class _ProvedorFalso:
    """Captura system/prompt/temperatura e devolve respostas controladas."""

    def __init__(self, respostas: List[Any]) -> None:
        self._respostas = list(respostas or [])
        self.capturas: List[Dict[str, Any]] = []

    def _proxima(self, prompt: str, system: str, temperature: float,
                 provider: str) -> tuple[str, str]:
        self.capturas.append(
            {
                "system": system or "",
                "prompt": prompt or "",
                "temperature": temperature,
                "provider": provider or "",
            }
        )
        if not self._respostas:
            return "", "fake/sem-resposta"
        resposta = self._respostas.pop(0)
        if isinstance(resposta, str):
            return resposta, "fake/controlado"
        return json.dumps(resposta, ensure_ascii=False), "fake/controlado"

    async def aexecute(self, prompt: str = "", system: str = "",
                       temperature: float = 0.7, provider: str = "auto",
                       **_kwargs: Any) -> tuple[str, str]:
        return self._proxima(prompt, system, temperature, provider)

    def execute(self, prompt: str = "", system: str = "",
                temperature: float = 0.7, provider: str = "auto",
                **_kwargs: Any) -> tuple[str, str]:
        return self._proxima(prompt, system, temperature, provider)


def _filtrar_entrada(func: Any, entrada: Dict[str, Any]) -> Dict[str, Any]:
    """Passa só os parâmetros que o gerador aceita (robustez entre frentes).

    Se a assinatura tiver **kwargs, passa tudo; senão, descarta chaves
    desconhecidas em vez de quebrar o cenário quando um gerador muda.
    """
    params = inspect.signature(func).parameters
    if any(p.kind is inspect.Parameter.VAR_KEYWORD for p in params.values()):
        return dict(entrada)
    return {k: v for k, v in entrada.items() if k in params}


def _validar_codigos(entrada: Dict[str, Any]) -> Dict[str, Any]:
    texto = str(entrada.get("texto") or "")
    extraidos = source_guard.extract_bncc_codes(texto)
    verificacao = source_guard.verify_bncc_codes(extraidos, _catalogo())
    return {
        "extraidos": extraidos,
        "validos": verificacao["validos"],
        "invalidos": verificacao["invalidados"],
    }


async def _executar_async(gerador: str, entrada: Dict[str, Any]) -> Any:
    if gerador == "plano":
        func = ai_engine._generate_pedagogical_lesson_plan_async
        return await func(**_filtrar_entrada(func, entrada))
    if gerador == "objetivos":
        func = ai_engine._generate_learning_objectives_async
        return await func(**_filtrar_entrada(func, entrada))
    if gerador == "material":
        func = material_engine.generate_material_async
        material, engine = await func(**_filtrar_entrada(func, entrada))
        if isinstance(material, dict):
            material.setdefault("_ai_engine", engine)
        return material
    raise ValueError(f"gerador async desconhecido: {gerador}")


def _executar_sync(gerador: str, entrada: Dict[str, Any]) -> Any:
    if gerador == "rubrica":
        func = rubrics_generator.generate_analytical_rubric
        return func(**_filtrar_entrada(func, entrada))
    if gerador == "ficha":
        func = rubrics_generator.generate_student_worksheet
        return func(**_filtrar_entrada(func, entrada))
    if gerador == "roteiro_professor":
        func = rubrics_generator.generate_teacher_guide
        return func(**_filtrar_entrada(func, entrada))
    if gerador == "validar_codigos":
        return _validar_codigos(entrada)
    raise ValueError(f"gerador desconhecido: {gerador}")


def executar_cenario(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Executa um cenário e devolve o envelope capturas+resultado.

    ``payload``: {"gerador": str, "entrada": {...}, "respostas": [...]}.
    Erro do gerador vira ``{"erro_execucao": ...}`` no envelope — a asserção
    reprova com a causa, sem derrubar a ponte.
    """
    gerador = str(payload.get("gerador") or "")
    entrada = dict(payload.get("entrada") or {})
    entrada.setdefault("provider", "fake")
    falso = _ProvedorFalso(payload.get("respostas") or [])

    # Substitui só o provedor, em cada namespace que o importou por nome.
    originais = (
        ai_engine._aexecute_universal_ai,
        ai_engine._execute_universal_ai,
        material_engine._aexecute_universal_ai,
        rubrics_generator._execute_universal_ai,
    )
    ai_engine._aexecute_universal_ai = falso.aexecute
    ai_engine._execute_universal_ai = falso.execute
    material_engine._aexecute_universal_ai = falso.aexecute
    rubrics_generator._execute_universal_ai = falso.execute
    try:
        if gerador in ("plano", "objetivos", "material"):
            resultado = asyncio.run(_executar_async(gerador, entrada))
        else:
            resultado = _executar_sync(gerador, entrada)
        return {"gerador": gerador, "capturas": falso.capturas,
                "resultado": resultado}
    except Exception as exc:  # erro honesto, sem derrubar a ponte
        return {"gerador": gerador, "capturas": falso.capturas,
                "resultado": None,
                "erro_execucao": f"{type(exc).__name__}: {exc}"}
    finally:
        (
            ai_engine._aexecute_universal_ai,
            ai_engine._execute_universal_ai,
            material_engine._aexecute_universal_ai,
            rubrics_generator._execute_universal_ai,
        ) = originais


def main() -> None:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            out = executar_cenario(json.loads(line))
        except Exception as exc:  # payload ilegível: responde e segue vivo
            out = {"capturas": [], "resultado": None,
                   "erro_execucao": f"{type(exc).__name__}: {exc}"}
        sys.stdout.write(json.dumps(out, ensure_ascii=False, default=str) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
