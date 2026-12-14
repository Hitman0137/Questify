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

function Invoke-AiPost {
    param(
        [string]$Url,
        [hashtable]$Headers = @{},
        [string]$Body = $null
    )
    try {
        $params = @{
            Uri             = $Url
            Method          = "POST"
            Headers         = $Headers
            ContentType     = "application/json"
            TimeoutSec      = 15
            UseBasicParsing = $true
            ErrorAction     = "Stop"
        }
        if ($null -ne $Body) { $params.Body = $Body }
        $res = Invoke-WebRequest @params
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

function Format-ErrorDetail {
    param([hashtable]$Response)
    $code = $null
    try {
        if ($Response.Body -and $Response.Body.error -and $Response.Body.error.code) {
            $code = [string]$Response.Body.error.code
        }
    } catch {
        $code = $null
    }
    if ($code) {
        return "HTTP $($Response.StatusCode) $code"
    }
    return "HTTP $($Response.StatusCode) (no body)"
}

# Quick reachability check
try {
    $null = Invoke-WebRequest -Uri "$BaseUrl/health" -Method GET -TimeoutSec 5 -UseBasicParsing -ErrorAction Stop
} catch {
    Write-Host "ai-service not reachable at $BaseUrl/health" -ForegroundColor Red
    exit 1
}

$authHeaders = @{ "X-Internal-Token" = $aiToken }

# (1) missing token -> 401
$p1 = @{ userId = "smoke-u1"; missionId = "smoke-m1"; recentAttempts = @() } | ConvertTo-Json -Compress
$r1 = Invoke-AiPost -Url "$BaseUrl/internal/adaptive/next-difficulty" -Body $p1
Add-Result "(1) no token -> 401" ($r1.StatusCode -eq 401) (Format-ErrorDetail $r1)

# (2) invalid input -> 400
$p2 = @{ userId = "smoke-u1"; missionId = "smoke-m1"; currentDifficulty = "invalid"; recentAttempts = @() } | ConvertTo-Json -Compress
$r2 = Invoke-AiPost -Url "$BaseUrl/internal/adaptive/next-difficulty" -Headers $authHeaders -Body $p2
Add-Result "(2) invalid difficulty -> 400" ($r2.StatusCode -eq 400 -and $r2.Body.error.code -eq "VALIDATION_ERROR") (Format-ErrorDetail $r2)

# (3) step up -> 200
$p3 = @{
    userId = "smoke-u1"
    missionId = "smoke-m4"
    currentDifficulty = "medium"
    recentAttempts = @(
        @{ questionId = "q1"; topicTag = "loops"; difficulty = "medium"; isCorrect = $true; timeTakenSec = 14 },
        @{ questionId = "q2"; topicTag = "loops"; difficulty = "medium"; isCorrect = $true; timeTakenSec = 16 },
        @{ questionId = "q3"; topicTag = "arrays"; difficulty = "medium"; isCorrect = $true; timeTakenSec = 18 }
    )
} | ConvertTo-Json -Depth 4 -Compress
$r3 = Invoke-AiPost -Url "$BaseUrl/internal/adaptive/next-difficulty" -Headers $authHeaders -Body $p3
$d3 = if ($r3.StatusCode -eq 200) { "HTTP 200 | next=$($r3.Body.data.recommendedDifficulty) conf=$($r3.Body.data.confidence)" } else { Format-ErrorDetail $r3 }
Add-Result "(3) step up -> 200" ($r3.StatusCode -eq 200 -and $r3.Body.data.recommendedDifficulty -eq "hard") $d3

# (4) step down -> 200
$p4 = @{
    userId = "smoke-u2"
    missionId = "smoke-m5"
    currentDifficulty = "medium"
    recentAttempts = @(
        @{ questionId = "q1"; topicTag = "closures"; difficulty = "medium"; isCorrect = $false; timeTakenSec = 70 },
        @{ questionId = "q2"; topicTag = "closures"; difficulty = "medium"; isCorrect = $false; timeTakenSec = 85 }
    )
} | ConvertTo-Json -Depth 4 -Compress
$r4 = Invoke-AiPost -Url "$BaseUrl/internal/adaptive/next-difficulty" -Headers $authHeaders -Body $p4
$d4 = if ($r4.StatusCode -eq 200) { "HTTP 200 | next=$($r4.Body.data.recommendedDifficulty) conf=$($r4.Body.data.confidence)" } else { Format-ErrorDetail $r4 }
Add-Result "(4) step down -> 200" ($r4.StatusCode -eq 200 -and $r4.Body.data.recommendedDifficulty -eq "easy") $d4

# (5) cold start -> 200
$p5 = @{ userId = "smoke-u3"; missionId = "smoke-m1"; currentDifficulty = "easy"; recentAttempts = @() } | ConvertTo-Json -Compress
$r5 = Invoke-AiPost -Url "$BaseUrl/internal/adaptive/next-difficulty" -Headers $authHeaders -Body $p5
$d5 = if ($r5.StatusCode -eq 200) { "HTTP 200 | next=$($r5.Body.data.recommendedDifficulty) conf=$($r5.Body.data.confidence)" } else { Format-ErrorDetail $r5 }
Add-Result "(5) cold start -> 200" ($r5.StatusCode -eq 200 -and $r5.Body.data.recommendedDifficulty -eq "easy") $d5

# (6) no response contains token
$leaked = $false
foreach ($raw in $allRawBodies) {
    if ($raw -and $raw.Contains($aiToken)) { $leaked = $true; break }
}
Add-Result "(6) no response leaks token" (-not $leaked) $(if ($leaked) { "Secret leaked" } else { "Clean" })

$results | Format-Table -AutoSize

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0