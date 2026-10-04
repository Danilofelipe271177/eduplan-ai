# SSRF Protection Coverage Audit Report

**Application:** EduPlan AI & BNCC Explorer
**Auditor:** Security Architect (Automated)
**Date:** 2026-09-11
**Scope:** SSRF defense-in-depth analysis across all attack surfaces

---

## Executive Summary

The SSRF protection implemented in `app/core/url_validator.py` is **well-designed and correctly applied** at its two primary entry points. However, the attack surface is narrow by design -- only the Ollama provider accepts user-influenced URLs. No additional unguarded URL-fetching endpoints were found. The fix is **complementary** to existing rate limiting and circuit breaker protections.

**Overall Risk Rating: LOW** (post-fix)

---

## 1. Coverage Gap Analysis

### 1.1 Server-Side HTTP Requests (`httpx` usage)

| File | Context | User-Supplied URL? | SSRF Risk | Status |
|------|---------|-------------------|-----------|--------|
| `app/services/ai_engine.py:15` | Global `httpx.AsyncClient` | No -- hardcoded provider URLs (Gemini, Groq) | **None** | N/A |
| `app/routes/ai.py:79` | `test_connection` endpoint | Yes -- `req.get("ollama_url")` | **Mitigated** | `get_safe_ollama_url()` called at line 82 |
| `app/services/ai_engine.py:212-217` | `_acall_ollama()` | Yes -- `base_url` parameter from `_aexecute_universal_ai` | **Mitigated** | `get_safe_ollama_url()` called at line 217 |
| `test_ollama_debug.py` | Test file | N/A (not production) | N/A | -- |
| `test_ollama_complete.py` | Test file | N/A (not production) | N/A | -- |
| `test_ollama_models.py` | Test file | N/A (not production) | N/A | -- |

**Finding:** Only two production code paths accept user-influenced URLs, and both are protected by `get_safe_ollama_url()`.

### 1.2 Other Attack Surfaces Checked

| Attack Vector | Present? | Notes |
|---------------|----------|-------|
| File download endpoints | **No** | `documents.py` only has upload (POST), no download/fetch-from-URL |
| Webhook receivers | **No** | No callback/webhook endpoints exist in any route file |
| URL import/proxy endpoints | **No** | No generic "fetch this URL" functionality |
| Redirect-based SSRF | **No** | No redirect-following logic for user-supplied URLs |
| GraphQL subscriptions | **No** | REST API only |

**Conclusion:** The Ollama URL path is the **only** SSRF attack surface.

---

## 2. Defense in Depth Analysis

### 2.1 Rate Limiter (`app/core/rate_limiter.py`)

| Protection | Effective Against SSRF? | Details |
|------------|------------------------|---------|
| Global sliding window | **Yes** | 120 req/min per IP (line 98). Limits brute-force SSRF scanning. |
| Per-route rate limits | **Yes** | `/test-connection`: 30 req/60s; `/generate-lesson-plan`: 20 req/60s |
| Rate limit logging | **Partial** | Logs IP + path on exceeded (line 72), but no separate SSRF-specific alert |

**Assessment:** Rate limiting reduces SSRF enumeration velocity but is not SSRF-specific. An attacker can still make 30 `/test-connection` requests per minute with different URLs.

### 2.2 Circuit Breaker (`app/core/circuit_breaker.py`)

| Protection | Effective Against SSRF DoS? | Details |
|------------|----------------------------|---------|
| Ollama circuit breaker | **Yes** | Opens after 3 failures, 60s recovery timeout (line 296) |
| Gemini/Groq breakers | N/A | URLs are hardcoded, not user-controlled |

**Assessment:** If an attacker sends a URL that causes the Ollama provider to hang/fail repeatedly, the circuit breaker will open after 3 failures, preventing cascading timeouts. This is effective DoS mitigation.

### 2.3 Validator vs. Existing Protections

The URL validator **complements** (does not replace) existing protections:
- **Rate limiter** throttles request volume
- **Circuit breaker** prevents provider DoS cascades
- **URL validator** prevents the actual SSRF exploitation

All three layers are necessary and correctly layered.

---

## 3. Logging and Monitoring Analysis

### 3.1 SSRF Attempt Logging

| Location | Logged? | Log Format | Sufficient? |
|----------|---------|------------|-------------|
| `url_validator.py:140` | **Yes** | `[SSRF] Tentativa de usar URL do Ollama do cliente bloqueada: {url}` | Warning level, includes URL |
| `url_validator.py:148` | **Yes** | `[SSRF] URL do Ollama bloqueada: {e}` | Warning level, includes error detail |
| `ai_engine.py:219` | **Yes** | `[Ollama] URL bloqueada por segurança: {e}` | Warning level |
| `ai.py:99` | **No** | Returns error to client but no separate log entry | **Gap** |

### 3.2 Alerting

| Component | Alert Present? | Notes |
|-----------|---------------|-------|
| Application-level alerting | **No** | No integration with external alerting (PagerDuty, Slack, etc.) |
| Log aggregation | **Inherent** | Logs go to `eduplan-ai.security` logger; consumer depends on deployment |
| Metrics/export | **No** | No Prometheus counters or similar for SSRF blocks |

**Gaps Identified:**
1. **`ai.py:99`** -- The `test-connection` endpoint catches `SSRFError` but only returns it to the client; it does not emit a warning-level log. This means SSRF attempts via `/test-connection` are **silently blocked** without server-side audit trail.
2. **No structured metrics** -- No counter for total SSRF blocks (e.g., `ssrf_blocked_total`), making it harder to detect attack patterns in aggregate.
3. **No alerting integration** -- Repeated SSRF attempts from the same IP are not escalated.

---

## 4. Configuration Security Analysis

### 4.1 `OLLAMA_URL` Environment Variable

| Check | Status | Details |
|-------|--------|---------|
| Exposed in `vercel.json`? | **No** | `vercel.json` contains no `env` or `buildEnv` blocks -- env vars are not leaked to build output |
| Exposed in API response? | **Partially** | `/api/ai/status` (line 60) returns `DEFAULT_OLLAMA_URL` in the response body. In production on Vercel this is `http://localhost:11434`, which is harmless since Vercel blocks localhost outbound |
| Default value safe? | **Yes** | `http://localhost:11434` -- safe in production (Vercel/serverless blocks localhost). Safe in dev (only accessible locally) |
| Production override safe? | **Yes** | In production, `get_safe_ollama_url()` ignores client-supplied URLs entirely (line 168-169 in `url_validator.py`) |

### 4.2 `allow_localhost` Bypass Risk

The `get_safe_ollama_url()` function calls `validate_url_security(url, allow_localhost=True)` (line 146 in `url_validator.py`). This means:
- In **production** (`VERCEL` or `AWS_LAMBDA_FUNCTION_NAME` set): client URLs are **ignored entirely** (line 168-169). No bypass possible.
- In **development**: `allow_localhost=True` permits `localhost` and `127.0.0.1` but still blocks all other private IPs and blocked ports.

**Risk:** In a self-hosted production environment (not Vercel/AWS Lambda), the `is_production` check (line 165) would be `False`, and `allow_client_url=True` would be used. This would allow client-supplied URLs with localhost access. **This is acceptable only if the deployment is not publicly accessible.**

---

## 5. Validator Correctness Analysis

### 5.1 DNS Rebinding Protection

The validator resolves DNS **before** making the request (line 112-118). This correctly blocks:
- DNS rebinding attacks where a hostname initially resolves to a public IP but later resolves to `127.0.0.1`
- TOCTOU (time-of-check-time-of-use) attacks on DNS

**However:** The validation happens once, but the actual HTTP request happens later. A fast DNS rebinding attack could theoretically change the DNS between validation and the request. **Mitigation:** The httpx client resolves DNS independently, so there is a small TOCTOU window. This is a known limitation of URL validation and is extremely difficult to exploit in practice.

### 5.2 IPv6 Handling

| Check | Status |
|-------|--------|
| IPv6 loopback (`::1`) | Blocked (line 20) |
| IPv6 private (`fc00::/7`) | Blocked (line 21) |
| IPv6 link-local (`fe80::/10`) | Blocked (line 22) |
| IPv6 DNS resolution | **Gap** | `socket.gethostbyname()` (line 113) only returns IPv4 addresses. An attacker could use a hostname that resolves to an IPv6-only address to bypass the DNS check. |

**Recommendation:** Use `socket.getaddrinfo()` instead of `socket.gethostbyname()` to support IPv6 DNS resolution.

### 5.3 Blocked Port List

The blocked ports list (lines 36-52) covers common internal services. However:
- Port `9090` (common admin panel) is **not blocked**
- Port `8888` (Jupyter) is **not blocked**
- Port `5000` / `8000` (common dev servers) are **not blocked**
- Ports `80` and `443` are not blocked (correctly -- these are valid web ports)

### 5.4 URL Encoding Bypass

The validator uses `urlparse()` which handles standard URL encoding. However:
- Double URL encoding (`%252F` for `/`) may bypass hostname extraction
- Unicode/IDN hostnames could bypass string-based hostname checks
- Null bytes (`%00`) in URLs may cause truncation in some parsers

These are edge cases that are difficult to exploit in practice with `httpx` as the HTTP client.

---

## 6. Summary of Findings

### Critical Issues
None.

### High Issues
None.

### Medium Issues
| ID | Finding | File:Line | Recommendation |
|----|---------|-----------|----------------|
| M-1 | IPv6 DNS resolution bypass | `url_validator.py:113` | Replace `socket.gethostbyname()` with `socket.getaddrinfo()` |
| M-2 | Missing SSRF log in `test-connection` | `routes/ai.py:99` | Add `logger.warning(f"[SSRF] ...")` in the `SSRFError` except block |

### Low Issues
| ID | Finding | File:Line | Recommendation |
|----|---------|-----------|----------------|
| L-1 | No structured SSRF metrics | `url_validator.py` | Add a counter (e.g., `ssrf_blocked_total`) for monitoring |
| L-2 | Missing common ports | `url_validator.py:36-52` | Add ports 5000, 8000, 8888, 9090 to `BLOCKED_PORTS` |
| L-3 | Self-hosted production risk | `url_validator.py:165` | Document that `VERCEL`/`AWS_LAMBDA_FUNCTION_NAME` must be set for production deployments |
| L-4 | `/api/ai/status` leaks `OLLAMA_URL` | `routes/ai.py:60` | Redact or omit URL in production responses |

### Informational
| ID | Finding | Notes |
|----|---------|-------|
| I-1 | No webhook/file-download endpoints | Attack surface is minimal by design |
| I-2 | No DNS rebinding TOCTOU mitigation | Known limitation; acceptable risk |
| I-3 | URL encoding edge cases | `httpx` provides reasonable protection; low practical risk |

---

## 7. Recommendations Summary

1. **Fix M-1:** Replace `socket.gethostbyname()` with `socket.getaddrinfo()` to block IPv6 DNS resolution bypass.
2. **Fix M-2:** Add SSRF warning log in `ai.py:99` `SSRFError` catch block.
3. **Enhance L-1:** Add a simple counter for SSRF blocks (e.g., in-memory counter or logging metric).
4. **Enhance L-2:** Expand `BLOCKED_PORTS` to include additional common internal service ports.
5. **Enhance L-3:** Add deployment documentation clarifying that self-hosted production deployments must set the `VERCEL` or `AWS_LAMBDA_FUNCTION_NAME` environment variable to enable strict SSRF protection.
6. **Enhance L-4:** Consider redacting the Ollama URL from the `/api/ai/status` response in production.

---

## 8. Conclusion

The SSRF fix is **correct and comprehensive** for the identified attack surface. The two entry points where user-influenced URLs are accepted (`/test-connection` and `_acall_ollama`) are both protected by `get_safe_ollama_url()`. The fix correctly layers on top of existing rate limiting and circuit breaker protections.

The identified medium-risk issues (IPv6 DNS bypass, missing log in test-connection) should be addressed but do not represent immediate exploitation risk due to the narrow attack surface and the production-mode URL rejection behavior.
