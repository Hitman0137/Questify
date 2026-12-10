$ErrorActionPreference = "Stop"
$results = @()
$allRawBodies = @()

function Add-Result {
    param([string]$Name, [bool]$Passed, [string]$Detail)
    $script:results += [PSCustomObject]@{
        Test   = $Name
        Status = if ($Passed) { "PASS" } else { "FAIL" }
        Detail = $Detail
    }
}

# Read AI_PORT and AI_INTERNAL_TOKEN from ai-service/.env at runtime (never print token)
$envPath = Join-Path $PSScriptRoot "..\.env"
if (-not (Test-Path $envPath)) {
    Write-Host "Missing ai-service/.env" -ForegroundColor Red
    exit 1
}

$aiPort = "8000"
$aiToken = $null
foreach ($line in Get-Content -Path $envPath) {
    if ($line -match '^\s*AI_PORT\s*=\s*(\d+)\s*$') {
        $aiPort = $Matches[1]
    }
    if ($line -match '^\s*AI_INTERNAL_TOKEN\s*=\s*(.+?)\s*$') {
        $aiToken = $Matches[1].Trim('"', "'")
    }
}

if (-not $aiToken) {
    Write-Host "AI_INTERNAL_TOKEN is missing in ai-service/.env" -ForegroundColor Red
    exit 1
}

$BaseUrl = "http://127.0.0.1:$aiPort"

function Invoke-AiApi {
    param(
        [string]$Method,
        [string]$Url,
        [hashtable]$Headers = @{}
    )
    try {
        $res = Invoke-WebRequest -Uri $Url -Method $Method -Headers $Headers -TimeoutSec 10 -UseBasicParsing -ErrorAction Stop
        $script:allRawBodies += $res.Content
        $parsed = if ($res.Content) { $res.Content | ConvertFrom-Json } else { $null }
        return @{ StatusCode = [int]$res.StatusCode; Body = $parsed; Raw = $res.Content }
    } catch {
        $statusCode = 0
        $rawText = ""
        $rawBody = $null
        if ($_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode.value__
            try {
                if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
                    $rawText = $_.ErrorDetails.Message
                } else {
                    $stream = $_.Exception.Response.GetResponseStream()
                    if ($stream -and $stream.CanSeek) { $stream.Position = 0 }
                    $reader = New-Object System.IO.StreamReader($stream)
                    $rawText = $reader.ReadToEnd()
                }
                if ($rawText) {
                    $script:allRawBodies += $rawText
                    $rawBody = $rawText | ConvertFrom-Json
                }
            } catch {
                $rawBody = $null
            }
        }
        return @{ StatusCode = $statusCode; Body = $rawBody; Raw = $rawText }
    }
}

# (1) GET /health -> 200 and status ok
$health = Invoke-AiApi -Method "GET" -Url "$BaseUrl/health"
if ($health.StatusCode -eq 0) {
    Write-Host "ai-service not reachable at $BaseUrl/health" -ForegroundColor Red
    exit 1
}
Add-Result "(1) GET /health -> 200 ok" ($health.StatusCode -eq 200 -and $health.Body.status -eq "ok") "HTTP $($health.StatusCode), status=$($health.Body.status)"

# (2) GET /internal/ping without token -> 401
$noTok = Invoke-AiApi -Method "GET" -Url "$BaseUrl/internal/ping"
Add-Result "(2) GET /internal/ping (no token) -> 401" ($noTok.StatusCode -eq 401 -and $noTok.Body.error.code -eq "UNAUTHORIZED") "HTTP $($noTok.StatusCode) $($noTok.Body.error.code)"

# (3) GET /internal/ping with wrong token -> 401
$badTok = Invoke-AiApi -Method "GET" -Url "$BaseUrl/internal/ping" -Headers @{ "X-Internal-Token" = "wrong-token-value" }
Add-Result "(3) GET /internal/ping (wrong token) -> 401" ($badTok.StatusCode -eq 401 -and $badTok.Body.error.code -eq "UNAUTHORIZED") "HTTP $($badTok.StatusCode) $($badTok.Body.error.code)"

# (4) GET /internal/ping with right token -> 200 and pong true
$okTok = Invoke-AiApi -Method "GET" -Url "$BaseUrl/internal/ping" -Headers @{ "X-Internal-Token" = $aiToken }
Add-Result "(4) GET /internal/ping (valid token) -> 200" ($okTok.StatusCode -eq 200 -and $okTok.Body.data.pong -eq $true) "HTTP $($okTok.StatusCode), pong=$($okTok.Body.data.pong)"

# (5) Unknown route -> 404 uniform shape
$notFound = Invoke-AiApi -Method "GET" -Url "$BaseUrl/does-not-exist"
$nfOk = ($notFound.StatusCode -eq 404 -and $notFound.Body.success -eq $false -and $notFound.Body.error.code -eq "NOT_FOUND")
Add-Result "(5) Unknown route -> 404 uniform shape" $nfOk "HTTP $($notFound.StatusCode) $($notFound.Body.error.code)"

# (6) No response contains the token string
$leaked = $false
foreach ($raw in $allRawBodies) {
    if ($raw -and $raw.Contains($aiToken)) {
        $leaked = $true
        break
    }
}
Add-Result "(6) No response contains token" (-not $leaked) $(if ($leaked) { "Token leaked" } else { "Clean" })

$results | Format-Table -AutoSize

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0
