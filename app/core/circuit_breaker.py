# -*- coding: utf-8 -*-
"""
Módulo de Circuit Breaker com Memória de Curto Prazo (TTL).
Evita latência cumulativa e timeouts em cascata quando um provedor de IA está instável ou indisponível.
"""
import time
import logging
from enum import Enum
from typing import Dict, Any, Optional

logger = logging.getLogger("eduplan-ai.circuit-breaker")


class CircuitState(Enum):
    CLOSED = "CLOSED"        # Operação normal
    OPEN = "OPEN"            # Bloqueado devido a falhas recentes (curto-circuito)
    HALF_OPEN = "HALF_OPEN"  # Testando recuperação com uma requisição experimental


class CircuitBreaker:
    def __init__(
        self,
        name: str,
        failure_threshold: int = 2,
        recovery_timeout: float = 60.0,
        expected_exceptions: tuple = (Exception,)
    ):
        self.name = name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.expected_exceptions = expected_exceptions

        self.state = CircuitState.CLOSED
        self.failure_count = 0
        self.last_failure_time: Optional[float] = None
        self.last_success_time: Optional[float] = None
        self.success_count = 0

    def can_execute(self) -> bool:
        now = time.time()
        if self.state == CircuitState.OPEN:
            if self.last_failure_time and (now - self.last_failure_time >= self.recovery_timeout):
                logger.info(f"[CircuitBreaker:{self.name}] Transição OPEN -> HALF_OPEN (testando recuperação).")
                self.state = CircuitState.HALF_OPEN
                return True
            return False
        return True

    def record_success(self):
        self.failure_count = 0
        self.last_success_time = time.time()
        if self.state != CircuitState.CLOSED:
            logger.info(f"[CircuitBreaker:{self.name}] Provedor recuperado. Transição -> CLOSED.")
            self.state = CircuitState.CLOSED

    def record_failure(self, error: Optional[Exception] = None):
        self.failure_count += 1
        self.last_failure_time = time.time()
        logger.warning(
            f"[CircuitBreaker:{self.name}] Falha registrada ({self.failure_count}/{self.failure_threshold}). "
            f"Erro: {type(error).__name__ if error else 'Erro não especificado'}"
        )
        if self.failure_count >= self.failure_threshold:
            if self.state != CircuitState.OPEN:
                logger.error(
                    f"[CircuitBreaker:{self.name}] LIMITE DE FALHAS ATINGIDO! Transição -> OPEN "
                    f"(bloqueando chamadas por {self.recovery_timeout}s)."
                )
                self.state = CircuitState.OPEN

    def get_status(self) -> Dict[str, Any]:
        now = time.time()
        time_until_retry = 0.0
        if self.state == CircuitState.OPEN and self.last_failure_time:
            time_until_retry = max(0.0, self.recovery_timeout - (now - self.last_failure_time))
        # Puro: não muta estado (can_execute() transitava OPEN->HALF_OPEN).
        # Disponibilidade sem efeito colateral:
        if self.state == CircuitState.OPEN:
            is_available = bool(
                self.last_failure_time
                and (now - self.last_failure_time >= self.recovery_timeout)
            )
        else:
            is_available = True

        return {
            "name": self.name,
            "state": self.state.value,
            "failure_count": self.failure_count,
            "is_available": is_available,
            "time_until_retry_seconds": round(time_until_retry, 1)
        }


class CircuitBreakerRegistry:
    def __init__(self):
        self._breakers: Dict[str, CircuitBreaker] = {}

    def get(self, name: str, failure_threshold: int = 2, recovery_timeout: float = 60.0) -> CircuitBreaker:
        if name not in self._breakers:
            self._breakers[name] = CircuitBreaker(
                name=name,
                failure_threshold=failure_threshold,
                recovery_timeout=recovery_timeout
            )
        return self._breakers[name]

    def get_all_status(self) -> Dict[str, Any]:
        return {name: cb.get_status() for name, cb in self._breakers.items()}


circuit_registry = CircuitBreakerRegistry()
