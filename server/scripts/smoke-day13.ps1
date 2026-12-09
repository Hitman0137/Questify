param(
    [string]$BaseUrl = "http://localhost:5000"
)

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

function Invoke-ApiJson {
    param(
        [string]$Method,
        [string]$Url,
        [hashtable]$Headers = @{},
        [string]$Body = $null
    )
    try {
        $params = @{
            Uri             = $Url
            Method          = $Method
            Headers         = $Headers
            ContentType     = "application/json"
            TimeoutSec      = 15
            UseBasicParsing = $true
            ErrorAction     = "Stop"
        }
        if ($null -ne $Body -and $Body -ne "") {
            $params.Body = $Body
        }
        $res = Invoke-WebRequest @params
        $script:allRawBodies += $res.Content
        $parsed = $null
        if ($res.Content) {
            $parsed = $res.Content | ConvertFrom-Json
        }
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
                    if ($stream -and $stream.CanSeek) {
                        $stream.Position = 0
                    }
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

# 0. Check /api/health first
$health = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/health"
if ($health.StatusCode -ne 200 -or $health.Body.status -ne "ok") {
    Write-Host "server not reachable at $BaseUrl/api/health (HTTP $($health.StatusCode))" -ForegroundColor Red
    exit 1
}

# Register and log in throwaway user (never print token or password)
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$throwawayEmail = "day13smoke_$stamp@example.com"
$throwawayUsername = "day13smoke_$stamp"
$throwawayPassword = "SmokeTest!Password123"

$regPayload = @{
    username = $throwawayUsername
    email    = $throwawayEmail
    password = $throwawayPassword
} | ConvertTo-Json -Compress

$reg = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/auth/register" -Body $regPayload
if ($reg.StatusCode -ne 201) {
    Write-Host "Failed to register throwaway user (HTTP $($reg.StatusCode))" -ForegroundColor Red
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$loginPayload = @{
    email    = $throwawayEmail
    password = $throwawayPassword
} | ConvertTo-Json -Compress

$login = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/auth/login" -Body $loginPayload
$token = $null
if ($login.StatusCode -eq 200 -and $login.Body.data.token) {
    $token = $login.Body.data.token
}

if (-not $token) {
    Write-Host "Failed to obtain login token" -ForegroundColor Red
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$authHeaders = @{ Authorization = "Bearer $token" }

# Discover Quest 1 and Quest 2 IDs from /api/worlds
$worldsRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds" -Headers $authHeaders
$allMissions = @($worldsRes.Body.data.worlds | ForEach-Object { $_.missions })
$quest1 = $allMissions | Where-Object { $_.order -eq 1 } | Select-Object -First 1
$quest2 = $allMissions | Where-Object { $_.order -eq 2 } | Select-Object -First 1

if (-not $quest1 -or -not $quest2) {
    Write-Host "Could not find Quest 1 and Quest 2 from /api/worlds. Ensure curriculum is seeded." -ForegroundColor Red
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$q1Id = $quest1._id
$q2Id = $quest2._id

# (1) start without token -> 401
$unauthStart = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/start"
Add-Result "(1) start without token -> 401" ($unauthStart.StatusCode -eq 401) "HTTP $($unauthStart.StatusCode)"

# (2) start quest 1 -> 200 with 5 questions, raw body contains none of: correctIndex, correctAnswer, explanation
$startQ1 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/start" -Headers $authHeaders
$q1Questions = @($startQ1.Body.data.questions)
$noSecretKeys = -not ($startQ1.Raw | Select-String -Pattern '"correctIndex"|"correctAnswer"|"explanation"' -Quiet)
$startQ1Ok = ($startQ1.StatusCode -eq 200 -and $q1Questions.Count -eq 5 -and $noSecretKeys)
Add-Result "(2) start quest 1 -> 200, 5 questions, no secrets" $startQ1Ok "HTTP $($startQ1.StatusCode), count=$($q1Questions.Count)"

# (3) start quest 2 -> 403 QUEST_LOCKED with no "questions" in body
$startQ2 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q2Id/start" -Headers $authHeaders
$noQuestionsKey = -not ($startQ2.Raw | Select-String -Pattern '"questions"' -Quiet)
$startQ2Ok = ($startQ2.StatusCode -eq 403 -and $startQ2.Body.error.code -eq "QUEST_LOCKED" -and $noQuestionsKey)
Add-Result "(3) start quest 2 -> 403 QUEST_LOCKED" $startQ2Ok "HTTP $($startQ2.StatusCode) $($startQ2.Body.error.code)"

# (4) submit garbage body -> 400
$garbageSubmit = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body '{"answers":"garbage","score":999}'
Add-Result "(4) submit garbage body -> 400" ($garbageSubmit.StatusCode -eq 400) "HTTP $($garbageSubmit.StatusCode)"

# (5) submit with duplicate questionId -> 400
$dupId = if ($q1Questions.Count -gt 0) { $q1Questions[0].id } else { "000000000000000000000001" }
$dupBody = @{
    answers = @(
        @{ questionId = $dupId; selectedIndex = 0 },
        @{ questionId = $dupId; selectedIndex = 1 }
    )
} | ConvertTo-Json -Depth 4 -Compress
$dupSubmit = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $dupBody
Add-Result "(5) submit duplicate questionId -> 400" ($dupSubmit.StatusCode -eq 400) "HTTP $($dupSubmit.StatusCode)"

# Load local quizzes.json (test tooling only) to build all-wrong and all-correct payloads
$quizzesPath = Join-Path $PSScriptRoot "..\data\quizzes.json"
$quizzesJson = Get-Content -Path $quizzesPath -Raw | ConvertFrom-Json
$q1Slug = $quest1.slug
$q1Bank = @($quizzesJson.$q1Slug)

# (6) submit all-wrong answers -> 200 with passed false
$wrongAnswers = @()
for ($i = 0; $i -lt $q1Questions.Count; $i++) {
    $qObj = $q1Questions[$i]
    $bankEntry = $q1Bank | Where-Object { $_.order -eq $qObj.order } | Select-Object -First 1
    $wrongIdx = ($bankEntry.correctIndex + 1) % 4
    $wrongAnswers += @{ questionId = $qObj.id; selectedIndex = $wrongIdx }
}
$wrongBody = @{ answers = $wrongAnswers } | ConvertTo-Json -Depth 4 -Compress
$wrongSubmit = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $wrongBody
$wrongOk = ($wrongSubmit.StatusCode -eq 200 -and $wrongSubmit.Body.data.passed -eq $false -and $wrongSubmit.Body.data.score -eq 0)
Add-Result "(6) submit all-wrong -> 200 passed=false" $wrongOk "HTTP $($wrongSubmit.StatusCode), score=$($wrongSubmit.Body.data.score), passed=$($wrongSubmit.Body.data.passed)"

# (7) submit all-correct answers -> 200 with passed true and score 5
$correctAnswers = @()
for ($i = 0; $i -lt $q1Questions.Count; $i++) {
    $qObj = $q1Questions[$i]
    $bankEntry = $q1Bank | Where-Object { $_.order -eq $qObj.order } | Select-Object -First 1
    $correctAnswers += @{ questionId = $qObj.id; selectedIndex = [int]$bankEntry.correctIndex }
}
$correctBody = @{ answers = $correctAnswers } | ConvertTo-Json -Depth 4 -Compress
$correctSubmit = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $correctBody
$correctOk = ($correctSubmit.StatusCode -eq 200 -and $correctSubmit.Body.data.passed -eq $true -and $correctSubmit.Body.data.score -eq 5)
Add-Result "(7) submit all-correct -> 200 passed=true score=5" $correctOk "HTTP $($correctSubmit.StatusCode), score=$($correctSubmit.Body.data.score), passed=$($correctSubmit.Body.data.passed)"

# (8) after passing, GET /api/missions/<quest 2 id> is STILL 403
$q2After = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$q2Id" -Headers $authHeaders
Add-Result "(8) quest 2 still 403 after passing" ($q2After.StatusCode -eq 403 -and $q2After.Body.error.code -eq "QUEST_LOCKED") "HTTP $($q2After.StatusCode) $($q2After.Body.error.code)"

# (9) no response contains correctIndex, __v or passwordHash
$leaked = $false
foreach ($raw in $allRawBodies) {
    if ($raw -and ($raw | Select-String -Pattern '"correctIndex"|"__v"|"passwordHash"' -Quiet)) {
        $leaked = $true
        break
    }
}
Add-Result "(9) no response leaks correctIndex/__v/passwordHash" (-not $leaked) $(if ($leaked) { "Leak detected" } else { "Clean" })

$results | Format-Table -AutoSize
Write-Host "Throwaway user email: $throwawayEmail"

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0
