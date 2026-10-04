# Frontend SSRF Analysis - EduPlan AI

## 1. URL Input Handling

### 1.1 Text Input Field

**Location:** `public/static/app.jsx:11978-11984`

The Ollama URL is collected via a plain `<input type="text">` element:

```jsx
<input
  type="text"
  value={aiSettings.ollamaUrl || 'http://localhost:11434'}
  onChange={(e) => setAiSettings({ ...aiSettings, ollamaUrl: e.target.value })}
  placeholder="http://localhost:11434"
  className="..."
/>
```

**Key observations:**
- The input is **only visible** when `aiSettings.provider === 'ollama'` (line 11973)
- Default value is `http://localhost:11434`
- No `pattern` attribute, no `type="url"`, no `maxLength`
- The input accepts **arbitrary user text** with zero client-side constraints

### 1.2 Client-Side Validation

**None.** There is absolutely no client-side validation:
- No URL format validation (regex or URL constructor)
- No hostname allowlisting
- No protocol restriction (http/https only)
- No port restrictions
- No SSRF-specific checks before sending to server

### 1.3 Browser DevTools Modification

**Trivially exploitable.** The settings are stored in `localStorage` under the key `eduplan_ai_settings` (line 1709). An attacker can:

1. Open DevTools → Application → Local Storage
2. Edit `eduplan_ai_settings` directly:
   ```json
   {
     "provider": "ollama",
     "ollamaUrl": "http://169.254.169.254/latest/meta-data/"
   }
   ```
3. Any subsequent AI generation request will send this malicious URL to the backend

Alternatively, via console:
```js
localStorage.setItem('eduplan_ai_settings', JSON.stringify({
  provider: 'ollama',
  ollamaUrl: 'http://169.254.169.254/latest/meta-data/'
}));
```

---

## 2. Request Construction

### 2.1 POST to `/api/ai/generate-lesson-plan`

**Location:** `public/static/app.jsx:2608-2627`

The Ollama URL is sent as a direct JSON field:

```javascript
body: JSON.stringify({
  skill_codes: basket,
  target_grade: novoPlanoForm.serie,
  // ... other fields ...
  provider: aiSettings.provider || 'auto',
  ai_provider: aiSettings.provider || 'auto',
  gemini_key: aiSettings.geminiKey || null,
  groq_key: aiSettings.groqKey || null,
  ollama_url: aiSettings.ollamaUrl || null    // <-- SSRF vector
})
```

### 2.2 POST to `/api/ai/test-connection`

**Location:** Backend `app/routes/ai.py:66-115`

The frontend does NOT have a visible "test connection" button in the UI, but the backend endpoint exists and accepts:
```python
ollama_url = req.get("ollama_url")
```
The backend validates it via `get_safe_ollama_url(ollama_url)` at line 82.

### 2.3 Other Endpoints Receiving User URLs

| Endpoint | Sends `ollama_url`? | Sends `gemini_key`? | Sends `groq_key`? |
|---|---|---|---|
| `/api/ai/generate-lesson-plan` | **YES** (line 2626) | YES | YES |
| `/api/ai/generate-objectives` | No (line 2542-2556) | YES | YES |
| `/api/ai/refine-field` | No (line 3726-3742) | YES | YES |
| `/api/ai/generate-material` | No (line 2726-2729) | No | No |

**Critical finding:** `generate-lesson-plan` is the **only** endpoint that forwards `ollama_url` to the backend, but it's the primary AI generation path.

---

## 3. Additional Attack Vectors

### 3.1 Provider Field Manipulation

The `provider` field is sent as a plain string from the frontend (`aiSettings.provider`). A user can:

1. Set `provider: 'ollama'` via DevTools even if the UI dropdown shows "auto"
2. Set `provider: 'auto'` while having a malicious `ollamaUrl` — the cascade logic in `_aexecute_universal_ai()` (line 328-365 of `ai_engine.py`) will try Ollama **third** after Gemini and Groq fail
3. The backend does NOT validate that the `provider` value matches the UI selection

**Attack scenario:** Set provider to `auto` with `ollamaUrl: 'http://169.254.169.254/'`. If Gemini and Groq fail (no keys), the cascade falls through to Ollama, triggering the SSRF.

### 3.2 WebSocket Connections

**No WebSocket connections found.** The frontend uses exclusively HTTP `fetch()` calls. No `ws://` or `wss://` protocols are used.

### 3.3 Other Fetch Calls Accepting User URLs

The only other user-controlled data sent to the backend is:
- **API keys** (`gemini_key`, `groq_key`) — sent to multiple endpoints but NOT used for SSRF
- **File upload** (`/api/ai/upload-context`) — sends a `FormData` with a file, not a URL
- **Refine field** (`/api/ai/refine-field`) — sends `provider` but not `ollama_url`

**The `ollama_url` is only sent to `/api/ai/generate-lesson-plan`.**

### 3.4 localStorage Persistence Attack

The settings are persisted in `localStorage` with key `eduplan_ai_settings`. This means:
- A malicious URL persists across sessions
- If an attacker has XSS access, they can silently set a malicious Ollama URL
- The URL survives page refreshes and browser restarts

---

## 4. Backend Protection Analysis

The backend has a **layered defense** via `app/core/url_validator.py`:

### 4.1 Production Mode (`get_safe_ollama_url`)

```python
# url_validator.py:167-169
if is_production:
    return default_url  # Always uses env OLLAMA_URL, ignores client URL
```

On Vercel/AWS Lambda, the client URL is **completely ignored**. This is the primary defense.

### 4.2 Development Mode (`sanitize_ollama_url`)

When `allow_client_url=True`, the validator checks:
- Protocol must be `http` or `https`
- Hostname must not be in `BLOCKED_HOSTNAMES` (localhost, 127.0.0.1, 169.254.169.254, etc.)
- IP must not be in `BLOCKED_IP_RANGES` (10.x, 172.16.x, 192.168.x, 127.x, link-local)
- Port must not be in `BLOCKED_PORTS` (22, 3306, 6379, 27017, etc.)
- DNS resolution is verified against blocked IP ranges

### 4.3 Test-Connection Endpoint

Uses `get_safe_ollama_url()` at line 82 of `ai.py`, which applies the same validation.

### 4.4 Remaining Bypass Risks

| Risk | Status |
|---|---|
| DNS rebinding (hostname resolves to private IP after validation) | **NOT MITIGATED** — validation resolves DNS before the actual request, but there's a TOCTOU race window |
| IPv6 bypass (e.g., `[::ffff:169.254.169.254]`) | **PARTIALLY MITIGATED** — blocked by `ip_address()` parsing but edge cases possible |
| HTTP redirect to internal service | **NOT MITIGATED** — `httpx.AsyncClient` follows redirects by default |
| Protocol downgrade (HTTP → file://) | **MITIGATED** — only `http`/`https` allowed |
| URL encoding bypass | **PARTIALLY MITIGATED** — `urlparse()` normalizes most cases |

---

## 5. Recommendations

### 5.1 Frontend Changes (High Priority)

1. **Add client-side URL validation** before sending requests:
   ```javascript
   function validateOllamaUrl(url) {
     try {
       const parsed = new URL(url);
       if (!['http:', 'https:'].includes(parsed.protocol)) return false;
       if (['localhost', '127.0.0.1', '0.0.0.0'].includes(parsed.hostname)) return false;
       // Check for private IP ranges
       return true;
     } catch { return false; }
   }
   ```

2. **Change input type to `url`** (line 11979):
   ```jsx
   <input type="url" ... />
   ```
   This adds native browser URL validation.

3. **Add `pattern` attribute** for basic format enforcement:
   ```jsx
   <input
     type="url"
     pattern="https?://.*"
     required
     ...
   />
   ```

4. **Display user-friendly error** when the backend blocks a URL — the frontend currently has no feedback when `test-connection` fails with SSRF error.

5. **Restrict provider selection** — when `ollama` is selected, show a warning that only `localhost:11434` is supported in production.

### 5.2 Frontend Changes (Medium Priority)

6. **Add URL validation helper** imported from a shared module:
   ```javascript
   // utils/urlValidation.js
   export function isSafeOllamaUrl(url) {
     const BLOCKED = ['localhost', '127.0.0.1', '0.0.0.0', '169.254.169.254'];
     try {
       const u = new URL(url);
       return u.protocol === 'http:' && !BLOCKED.includes(u.hostname);
     } catch { return false; }
   }
   ```

7. **Don't persist `ollamaUrl` in localStorage** if the user is not in development mode — use `sessionStorage` or only send it per-request.

### 5.3 Backend Changes (Already Implemented)

The backend already has:
- ✅ `url_validator.py` with comprehensive IP/hostname/port blocking
- ✅ Production mode ignores client URL entirely
- ✅ DNS resolution verification
- ✅ Rate limiting on all AI endpoints (20-30 req/min)
- ✅ Circuit breaker pattern for Ollama failures

### 5.4 Backend Improvements (Recommended)

8. **Follow-redirects disabled** for Ollama calls:
   ```python
   client = httpx.AsyncClient(follow_redirects=False)
   ```

9. **DNS pinning** — resolve DNS once and verify, then use the resolved IP for the connection (prevents DNS rebinding).

10. **Timeout on DNS resolution** — add a timeout to `socket.gethostbyname()` to prevent DoS via slow DNS responses.

---

## 6. Summary

| Aspect | Finding |
|---|---|
| **Input collection** | Plain text input, no validation, no type restriction |
| **Client-side security** | Zero validation — all filtering is server-side |
| **DevTools exposure** | Trivially modifiable via localStorage or console |
| **Primary SSRF vector** | `/api/ai/generate-lesson-plan` accepts `ollama_url` in POST body |
| **Backend defense** | Strong — production ignores client URL; dev mode validates thoroughly |
| **Attack surface** | Limited by backend; main risk is dev environments and DNS rebinding |
| **WebSocket risk** | None — no WebSocket connections exist |
| **Provider bypass** | Possible — setting `provider: 'auto'` with malicious URL triggers Ollama fallback |

**Overall risk: LOW in production (Vercel/AWS), MEDIUM in self-hosted development deployments.**

The backend's `url_validator.py` is the primary defense and works correctly. Frontend hardening would add defense-in-depth but is not strictly required for production deployments.
