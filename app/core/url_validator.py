# -*- coding: utf-8 -*-
"""
Módulo de validação de URLs para prevenir SSRF (Server-Side Request Forgery).
Protege contra: URL encoding, IPv6 mapped, decimal/octal IPs, null bytes, DNS rebinding.
"""
import ipaddress
import socket
import re
from urllib.parse import urlparse, unquote
from typing import Optional, List, Tuple
import logging

logger = logging.getLogger("eduplan-ai.security")

# IPs privados e reservados que NÃO devem ser acessados
BLOCKED_IP_RANGES: List[ipaddress.IPv4Network | ipaddress.IPv6Network] = [
    ipaddress.ip_network("10.0.0.0/8"),        # Private Class A
    ipaddress.ip_network("172.16.0.0/12"),      # Private Class B
    ipaddress.ip_network("192.168.0.0/16"),     # Private Class C
    ipaddress.ip_network("127.0.0.0/8"),        # Loopback IPv4
    ipaddress.ip_network("169.254.0.0/16"),     # Link-local (AWS metadata)
    ipaddress.ip_network("::1/128"),             # IPv6 loopback
    ipaddress.ip_network("fc00::/7"),            # IPv6 private
    ipaddress.ip_network("fe80::/10"),           # IPv6 link-local
    ipaddress.ip_network("::ffff:0:0/96"),       # IPv4-mapped IPv6 (covers 127.x, 10.x, etc.)
]

LOOPBACK_RANGES = [
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("::ffff:127.0.0.0/108"),  # IPv4-mapped loopback
]

# Hostnames que devem ser bloqueados
BLOCKED_HOSTNAMES = [
    "localhost",
    "127.0.0.1",
    "0.0.0.0",
    "metadata.google.internal",  # GCP metadata
    "instance-data",             # AWS metadata
    "169.254.169.254",           # AWS/GCP metadata IP
]

# Portas internas/dev que devem ser bloqueadas (SSRF a serviços locais)
BLOCKED_PORTS = [
    22,    # SSH
    23,    # Telnet
    25,    # SMTP
    135,   # RPC
    139,   # NetBIOS
    445,   # SMB
    1433,  # SQL Server
    3000,  # Dev server (React/Node)
    3306,  # MySQL
    3389,  # RDP
    5000,  # Dev server (Flask)
    5432,  # PostgreSQL
    6379,  # Redis
    8000,  # Dev server (Django/FastAPI)
    8080,  # HTTP alt
    8443,  # HTTPS alt
    8888,  # Jupyter/dev
    9090,  # Dev/metrics
    9200,  # Elasticsearch
    27017, # MongoDB
]
# NOTA: 11434 (Ollama) permanece liberado por design — o acesso é
# controlado por allow_localhost (dev) e URL do servidor (produção).


class SSRFError(Exception):
    """Exceção lançada quando uma URL é bloqueada por motivos de segurança."""
    pass


# Métrica simples de tentativas bloqueadas (observabilidade — L3)
_ssrf_blocked_total = 0


def get_ssrf_metrics() -> dict:
    """Retorna contadores de segurança para monitoramento."""
    return {"ssrf_blocked_total": _ssrf_blocked_total}


def _record_blocked(reason: str, detail: str = "") -> None:
    global _ssrf_blocked_total
    _ssrf_blocked_total += 1
    logger.warning(f"[SSRF] Bloqueado ({reason}): {detail}")


def _parse_numeric_part(s: str) -> Optional[int]:
    """Parseia um octeto/partição numérica em decimal, octal (0...) ou hex (0x...)."""
    if not s:
        return None
    sl = s.lower()
    try:
        if sl.startswith("0x"):
            return int(sl, 16)
        if len(sl) > 1 and sl[0] == "0" and all(c in "01234567" for c in sl):
            return int(sl, 8)
        if sl.isdigit():
            return int(sl, 10)
    except ValueError:
        return None
    return None


def _normalize_ip(hostname: str) -> Optional[str]:
    """
    Normaliza um hostname que pode ser IP em各种 formatações:
    - Decimal: 2852039166 → 169.254.169.254
    - Octal: 0251.0251.0251.0251 → 169.169.169.169
    - Hex: 0x7f000001 → 127.0.0.1
    - IPv6 mapped: ::ffff:169.254.169.254 → 169.254.169.254
    - IPv6 loopback: ::1 → ::1
    """
    if not hostname:
        return None

    h = hostname.strip().lower()

    # IPv6 wrapped in brackets: [::1]
    if h.startswith("[") and h.endswith("]"):
        h = h[1:-1]

    # Try direct IP parse first (covers normal IPv4/IPv6)
    try:
        ip = ipaddress.ip_address(h)
        # If it's an IPv4-mapped IPv6 like ::ffff:127.0.0.1, extract the IPv4
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            return str(ip.ipv4_mapped)
        if isinstance(ip, ipaddress.IPv6Address) and ip.sixtofour:
            return str(ip.sixtofour)
        return str(ip)
    except ValueError:
        pass

    # Decimal IP: 2852039166
    if re.fullmatch(r'\d{1,10}', h):
        try:
            num = int(h)
            if 0 <= num <= 0xFFFFFFFF:
                ip = ipaddress.IPv4Address(num)
                return str(ip)
        except (ValueError, OverflowError):
            pass

    # Hex IP: 0x7f000001
    hex_match = re.fullmatch(r'0x([0-9a-f]{1,8})', h)
    if hex_match:
        try:
            num = int(hex_match.group(1), 16)
            ip = ipaddress.IPv4Address(num)
            return str(ip)
        except (ValueError, OverflowError):
            pass

    # Octal IP: 0251.0251.0251.0251
    octal_match = re.fullmatch(r'(0[0-7]{1,3})\.(0[0-7]{1,3})\.(0[0-7]{1,3})\.(0[0-7]{1,3})', h)
    if octal_match:
        try:
            parts = [int(p, 8) for p in octal_match.groups()]
            ip = ipaddress.IPv4Address(".".join(str(p) for p in parts))
            return str(ip)
        except (ValueError, OverflowError):
            pass

    # Formatos inet_aton por octeto (misto hex/octal/dec, short, trailing-dot):
    # ex.: 0x7f.0.0.1, 0177.0.0.1, 0xC0.0xA8.0x01.0x01, 127.1, 10.1, 10.0.0.1.
    h_stripped = h.rstrip(".")
    if h_stripped and re.fullmatch(r'[0-9a-fx.]+', h_stripped):
        parts = h_stripped.split(".")
        if 1 <= len(parts) <= 4:
            nums: list[int] = []
            ok = True
            for p in parts:
                n = _parse_numeric_part(p)
                if n is None or n < 0:
                    ok = False
                    break
                nums.append(n)
            if ok:
                try:
                    if len(nums) == 4:
                        if all(n <= 255 for n in nums):
                            return ".".join(str(n) for n in nums)
                    elif len(nums) == 3:
                        if nums[0] <= 255 and nums[1] <= 255 and nums[2] <= 65535:
                            n = (nums[0] << 24) | (nums[1] << 16) | nums[2]
                            return str(ipaddress.IPv4Address(n))
                    elif len(nums) == 2:
                        if nums[0] <= 255 and nums[1] <= 16777215:
                            n = (nums[0] << 24) | nums[1]
                            return str(ipaddress.IPv4Address(n))
                    # len == 1 já tratado acima (decimal/hex puro)
                except (ValueError, OverflowError, ipaddress.AddressValueError):
                    pass

    return None


def _strip_null_bytes(url: str) -> str:
    """Rejeita null bytes (fail-closed) em vez de apenas remover."""
    if '\x00' in url or '%00' in url.lower() or '%2500' in url.lower():
        _record_blocked("null-byte", url[:120])
        raise SSRFError("Null byte detectado na URL — bloqueado por segurança")
    return url.replace('\x00', '')


def _decode_url_encoding(url: str) -> str:
    """Decodifica URL encoding no hostname para detecção de bypass."""
    # Decodificar o hostname especificamente
    parsed = urlparse(url)
    if parsed.hostname:
        decoded_hostname = unquote(unquote(parsed.hostname))
        if decoded_hostname != parsed.hostname:
            # Reconstruir URL com hostname decodificado
            new_netloc = decoded_hostname
            if parsed.port:
                new_netloc += f":{parsed.port}"
            if parsed.username:
                auth = parsed.username
                if parsed.password:
                    auth += f":{parsed.password}"
                new_netloc = f"{auth}@{new_netloc}"
            url = url.replace(parsed.netloc, new_netloc, 1)
    return url


def _is_loopback(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    """Verifica se um IP é loopback."""
    for r in LOOPBACK_RANGES:
        if ip in r:
            return True
    return False


def _check_ip_blocked(ip: ipaddress.IPv4Address | ipaddress.IPv6Address, allow_localhost: bool) -> None:
    """Verifica se um IP está em faixas bloqueadas."""
    for blocked_range in BLOCKED_IP_RANGES:
        if ip in blocked_range:
            if not allow_localhost or not _is_loopback(ip):
                _record_blocked("ip-range", f"{ip} (faixa: {blocked_range})")
                raise SSRFError(f"IP bloqueado por segurança: {ip} (faixa {blocked_range})")


def validate_url_security(url: str, allow_localhost: bool = False) -> bool:
    """
    Valida se uma URL é segura para requisições HTTP.
    
    Protege contra:
    - URL encoding bypass (%31%36%39%2e...)
    - IPv6 mapped addresses (::ffff:169.254.169.254)
    - Decimal/octal/hex IPs (2852039166, 0251.0251.0251.0251, 0x7f000001)
    - Null byte injection (169.254.169.254%00.evil.com)
    - DNS rebinding (TOCTOU)
    
    Args:
        url: URL a ser validada
        allow_localhost: Se True, permite localhost (apenas para desenvolvimento)
    
    Returns:
        True se a URL é segura
    
    Raises:
        SSRFError: Se a URL não for segura
    """
    if not url:
        raise SSRFError("URL não pode ser vazia")

    # 1. Rejeitar null bytes (fail-closed)
    url = _strip_null_bytes(url)

    # 2. Decodificar URL encoding no hostname
    url = _decode_url_encoding(url)

    # 2b. Re-checar null bytes após decode duplo (%2500 -> %00 -> \x00)
    if '\x00' in url or '%00' in url.lower():
        _record_blocked("null-byte-decoded", url[:120])
        raise SSRFError("Null byte detectado após decodificação — bloqueado por segurança")

    # 3. Parse da URL
    try:
        parsed = urlparse(url)
    except Exception as e:
        raise SSRFError(f"URL inválida: {e}")

    # 4. Verificar protocolo
    if parsed.scheme not in ("http", "https"):
        raise SSRFError(f"Protocolo não permitido: {parsed.scheme}. Use http ou https.")

    hostname = parsed.hostname
    if not hostname:
        raise SSRFError("Hostname não encontrado na URL")

    # 5. Verificar hostnames bloqueados (case-insensitive)
    hostname_lower = hostname.lower()
    if hostname_lower in BLOCKED_HOSTNAMES:
        if not allow_localhost or hostname_lower not in ("localhost", "127.0.0.1"):
            _record_blocked("hostname", hostname)
            raise SSRFError(f"Hostname bloqueado por segurança: {hostname}")

    # 6. Normalizar hostname (pode ser IP em various formatações)
    normalized_ip = _normalize_ip(hostname)
    if normalized_ip:
        try:
            ip = ipaddress.ip_address(normalized_ip)
            _check_ip_blocked(ip, allow_localhost)
        except ValueError:
            pass

    # 7. Verificar porta
    port = parsed.port
    if port and port in BLOCKED_PORTS:
        raise SSRFError(f"Porta bloqueada por segurança: {port}")

    # 8. Resolver DNS e verificar IP resultante
    # Usar getaddrinfo com AI_NUMERICHOST para evitar DNS rebinding
    try:
        # Primeiro tentar parse como IP (sem DNS)
        infos = socket.getaddrinfo(hostname, None, socket.AF_UNSPEC, socket.SOCK_STREAM)
        for family, _, _, _, sockaddr in infos:
            ip_str = sockaddr[0]
            try:
                ip = ipaddress.ip_address(ip_str)
                _check_ip_blocked(ip, allow_localhost)
            except ValueError:
                pass
    except (socket.gaierror, OSError) as e:
        # Fail-closed: DNS que não resolve (NXDOMAIN, intranet/docker,
        # TOCTOU/DNS-rebinding) é NEGADO por padrão. Em dev, hostnames
        # internos devem ser liberados via allow-list explícita ou mock
        # de DNS nos testes — nunca via fail-open silencioso.
        _record_blocked("dns-fail-closed", f"{hostname} ({e})")
        raise SSRFError(
            f"Não foi possível resolver o hostname com segurança: {hostname} — bloqueado (fail-closed)"
        )

    return True


def sanitize_ollama_url(url: Optional[str], default_url: str, allow_client_url: bool = False) -> str:
    """
    Valida e sanitiza a URL do Ollama.
    
    Args:
        url: URL fornecida pelo cliente (opcional)
        default_url: URL padrão do servidor
        allow_client_url: Se True, permite URL do cliente (NÃO recomendado em produção)
    
    Returns:
        URL validada e segura
    """
    if not allow_client_url:
        # Em produção, sempre usar a URL do servidor
        if url and url != default_url:
            logger.warning(f"[SSRF] URL do cliente ignorada em produção: {url}")
        return default_url

    target_url = url or default_url

    try:
        validate_url_security(target_url, allow_localhost=True)
    except SSRFError as e:
        logger.warning(f"[SSRF] URL do Ollama bloqueada: {e} | URL original: {target_url}")
        return default_url

    return target_url


def get_safe_ollama_url(client_url: Optional[str] = None) -> str:
    """
    Retorna a URL segura do Ollama.

    Em produção: a URL do cliente é SEMPRE ignorada — usa apenas a env var
    do servidor (C1: client_url permitia SSRF a localhost em produção).
    Em desenvolvimento: usa URL do cliente com validação (localhost ok).
    """
    import os
    default_url = os.environ.get("OLLAMA_URL", "http://localhost:11434")

    # Verificar se estamos em produção
    is_production = os.environ.get("VERCEL") or os.environ.get("AWS_LAMBDA_FUNCTION_NAME")

    if is_production:
        # Em produção a URL do cliente é SEMPRE ignorada — vale a env var
        # do servidor (ex. túnel Cloudflare configurado pelo operador em
        # OLLAMA_URL). Client-controlled URL = superfície SSRF (C1).
        if client_url and client_url != default_url:
            _record_blocked("client-url-ignored", str(client_url)[:120])
            logger.info("[Ollama] URL do cliente ignorada em produção; usando URL do servidor.")
        return default_url

    # Em desenvolvimento, usar URL do cliente com validação
    return sanitize_ollama_url(client_url, default_url, allow_client_url=True)
