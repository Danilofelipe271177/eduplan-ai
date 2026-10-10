# Testes de Integração - EduPlan AI (localhost:8001)
$baseUrl = "http://localhost:8001"
$results = @()

function Test-Endpoint {
    param($name, $method, $url, $body = $null)
    try {
        $params = @{ Uri = $url; Method = $method; UseBasicParsing = $true }
        if ($body) {
            $params.Body = ($body | ConvertTo-Json -Depth 10)
            $params.ContentType = "application/json"
        }
        $resp = Invoke-WebRequest @params -TimeoutSec 30
        $results += [PSCustomObject]@{ Test = $name; Status = "PASS"; Code = $resp.StatusCode; Time = (Get-Date).ToString("HH:mm:ss") }
        Write-Host "  PASS  $name (HTTP $($resp.StatusCode))" -ForegroundColor Green
    } catch {
        $code = if ($_.Exception.Response) { $_.Exception.Response.StatusCode.value__ } else { 0 }
        $results += [PSCustomObject]@{ Test = $name; Status = "FAIL"; Code = $code; Time = (Get-Date).ToString("HH:mm:ss") }
        Write-Host "  FAIL  $name (HTTP $code - $($_.Exception.Message))" -ForegroundColor Red
    }
}

Write-Host "`n=== TESTES DE INTEGRACAO - EduPlan AI ===" -ForegroundColor Cyan
Write-Host "Base URL: $baseUrl`n"

# 1. Health Check
Write-Host "--- Health & Status ---" -ForegroundColor Yellow
Test-Endpoint "Health Check" "GET" "$baseUrl/api/health"

# 2. Static Files
Write-Host "`n--- Static Files ---" -ForegroundColor Yellow
Test-Endpoint "Index HTML" "GET" "$baseUrl/"
Test-Endpoint "CSS" "GET" "$baseUrl/static/styles.css"
Test-Endpoint "App.jsx" "GET" "$baseUrl/static/app.jsx"
Test-Endpoint "App.js (orchestrator)" "GET" "$baseUrl/static/app.jsx"

# 3. API - Skills
Write-Host "`n--- API: Skills ---" -ForegroundColor Yellow
Test-Endpoint "Skills search" "GET" "$baseUrl/api/skills?q=ciencia&limit=5"
Test-Endpoint "Semantic search" "GET" "$baseUrl/api/semantic-search?q=matematica&limit=5"

# 4. API - Filters
Write-Host "`n--- API: Filters ---" -ForegroundColor Yellow
Test-Endpoint "Filters" "GET" "$baseUrl/api/filters"

# 5. API - AI (Ollama diagnostic)
Write-Host "`n--- API: AI ---" -ForegroundColor Yellow
Test-Endpoint "Ollama diagnostic" "GET" "$baseUrl/api/ai/ollama-diagnostic"

# 6. JS Modules - Verify all files load
Write-Host "`n--- JS Modules (Lazy Loading) ---" -ForegroundColor Yellow
$jsFiles = @(
    "static/js/constants/presets.js",
    "static/js/constants/seed-data.js",
    "static/js/constants/concepts.js",
    "static/js/utils/formatters.js",
    "static/js/utils/semantic-search.js",
    "static/js/utils/plan-normalizer.js",
    "static/js/utils/json-parser.js",
    "static/js/utils/lazy-loader.js",
    "static/js/services/indexeddb.js",
    "static/js/services/chrome-ai.js",
    "static/js/services/api.js",
    "static/js/services/exports.js"
)
foreach ($f in $jsFiles) {
    Test-Endpoint $f "GET" "$baseUrl/$f"
}

# 7. JSX Components & Views
Write-Host "`n--- JSX Components & Views ---" -ForegroundColor Yellow
$jsxFiles = @(
    "static/js/components/EduPlanLogo.jsx",
    "static/js/components/ThemeToggle.jsx",
    "static/js/components/RubricaView.jsx",
    "static/js/components/Sidebar.jsx",
    "static/js/components/MobileNav.jsx",
    "static/js/components/ViewLoader.jsx",
    "static/js/views/LandingPage.jsx",
    "static/js/views/Dashboard.jsx",
    "static/js/views/Explorer.jsx",
    "static/js/views/NovoPlano.jsx",
    "static/js/views/EditPlan.jsx",
    "static/js/views/LessonPlan.jsx",
    "static/js/views/SecondBrain.jsx",
    "static/js/views/SavedPlans.jsx",
    "static/js/views/CreateMaterial.jsx",
    "static/js/views/ViewMaterial.jsx",
    "static/js/views/HelpCenter.jsx"
)
foreach ($f in $jsxFiles) {
    Test-Endpoint $f "GET" "$baseUrl/$f"
}

# 8. Export endpoints (POST)
Write-Host "`n--- API: Export ---" -ForegroundColor Yellow
Test-Endpoint "Export DOCX (no body)" "POST" "$baseUrl/api/export/docx" @{ title = "Teste"; plan = @{} }

# Summary
$pass = ($results | Where-Object Status -eq "PASS").Count
$fail = ($results | Where-Object Status -eq "FAIL").Count
$total = $results.Count
Write-Host "`n=== RESUMO ===" -ForegroundColor Cyan
Write-Host "Total: $total | Pass: $pass | Fail: $fail" -ForegroundColor $(if ($fail -eq 0) { "Green" } else { "Yellow" })
Write-Host ""
