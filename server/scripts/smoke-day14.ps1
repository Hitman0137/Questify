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

function Build-AnswersPayload {
    param(
        [array]$Questions,
        [array]$Bank,
        [bool]$AllCorrect
    )
    $answers = @()
    foreach ($qObj in $Questions) {
        $bankEntry = $Bank | Where-Object { $_.order -eq $qObj.order } | Select-Object -First 1
        $idx = if ($AllCorrect) { [int]$bankEntry.correctIndex } else { ([int]$bankEntry.correctIndex + 1) % 4 }
        $answers += @{ questionId = $qObj.id; selectedIndex = $idx }
    }
    return $answers
}

# 0. Health check
$health = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/health"
if ($health.StatusCode -ne 200 -or $health.Body.status -ne "ok") {
    Write-Host "server not reachable at $BaseUrl/api/health (HTTP $($health.StatusCode))" -ForegroundColor Red
    exit 1
}

# Register + login throwaway user (never print token or password)
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$throwawayEmail = "day14smoke_$stamp@example.com"
$throwawayUsername = "day14smoke_$stamp"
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
$token = if ($login.StatusCode -eq 200) { $login.Body.data.token } else { $null }
if (-not $token) {
    Write-Host "Failed to obtain login token" -ForegroundColor Red
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$authHeaders = @{ Authorization = "Bearer $token" }

# Discover Quest 1, 2, 3 from /api/worlds
$worldsRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds" -Headers $authHeaders
$allMissions = @($worldsRes.Body.data.worlds | ForEach-Object { $_.missions })
$quest1 = $allMissions | Where-Object { $_.order -eq 1 } | Select-Object -First 1
$quest2 = $allMissions | Where-Object { $_.order -eq 2 } | Select-Object -First 1
$quest3 = $allMissions | Where-Object { $_.order -eq 3 } | Select-Object -First 1

if (-not $quest1 -or -not $quest2 -or -not $quest3) {
    Write-Host "Could not find Quests 1-3 from /api/worlds. Ensure curriculum is seeded." -ForegroundColor Red
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$q1Id = $quest1._id
$q2Id = $quest2._id
$q3Id = $quest3._id

# Read xpReward for quest 1 from GET /api/missions/:id
$q1Detail = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$q1Id" -Headers $authHeaders
$q1XpReward = [int]$q1Detail.Body.data.mission.xpReward

# Load local quizzes.json (test tooling only)
$quizzesPath = Join-Path $PSScriptRoot "..\data\quizzes.json"
$quizzesJson = Get-Content -Path $quizzesPath -Raw | ConvertFrom-Json

# Start quest 1 to get question IDs
$startQ1 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/start" -Headers $authHeaders
$q1Questions = @($startQ1.Body.data.questions)
$q1Bank = @($quizzesJson.($quest1.slug))

$q1WrongAnswers = Build-AnswersPayload -Questions $q1Questions -Bank $q1Bank -AllCorrect $false
$q1CorrectAnswers = Build-AnswersPayload -Questions $q1Questions -Bank $q1Bank -AllCorrect $true

# (1) start quest 1 BEFORE completion returns alreadyCompleted false
Add-Result "(1) Q1 start before completion -> alreadyCompleted=false" ($startQ1.StatusCode -eq 200 -and $startQ1.Body.data.alreadyCompleted -eq $false) "HTTP $($startQ1.StatusCode), alreadyCompleted=$($startQ1.Body.data.alreadyCompleted)"

# (2) submit quest 1 all-wrong -> passed false, newlyCompleted false, /auth/me xp still 0
$q1WrongBody = @{ answers = $q1WrongAnswers } | ConvertTo-Json -Depth 4 -Compress
$sub1 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $q1WrongBody
$me1 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/auth/me" -Headers $authHeaders
$ok1 = (
    $sub1.StatusCode -eq 200 -and
    $sub1.Body.data.passed -eq $false -and
    $sub1.Body.data.completion.newlyCompleted -eq $false -and
    [int]$me1.Body.data.user.xp -eq 0
)
Add-Result "(2) Q1 all-wrong -> not completed, xp=0" $ok1 "passed=$($sub1.Body.data.passed), newlyCompleted=$($sub1.Body.data.completion.newlyCompleted), xp=$($me1.Body.data.user.xp)"

# (3) submit with extra body fields { answers: <wrong>, passed: true, score: 5, xp: 999 }
$tamperBody = @{ answers = $q1WrongAnswers; passed = $true; score = 5; xp = 999 } | ConvertTo-Json -Depth 4 -Compress
$sub2 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $tamperBody
$me2 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/auth/me" -Headers $authHeaders
$ok2 = (
    $sub2.StatusCode -eq 200 -and
    $sub2.Body.data.passed -eq $false -and
    $sub2.Body.data.completion.newlyCompleted -eq $false -and
    [int]$me2.Body.data.user.xp -eq 0
)
Add-Result "(3) Q1 tampered extra fields ignored" $ok2 "passed=$($sub2.Body.data.passed), newlyCompleted=$($sub2.Body.data.completion.newlyCompleted), xp=$($me2.Body.data.user.xp)"

# (4) submit quest 1 all-correct -> 200, newlyCompleted true, xpAwarded == q1XpReward, nextMission == quest 2
$q1CorrectBody = @{ answers = $q1CorrectAnswers } | ConvertTo-Json -Depth 4 -Compress
$sub3 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $q1CorrectBody
$ok3 = (
    $sub3.StatusCode -eq 200 -and
    $sub3.Body.data.passed -eq $true -and
    $sub3.Body.data.completion.newlyCompleted -eq $true -and
    [int]$sub3.Body.data.completion.xpAwarded -eq $q1XpReward -and
    $sub3.Body.data.completion.nextMission.id -eq $q2Id
)
Add-Result "(4) Q1 all-correct -> completed +XP +nextMission" $ok3 "newlyCompleted=$($sub3.Body.data.completion.newlyCompleted), xpAwarded=$($sub3.Body.data.completion.xpAwarded), next=$($sub3.Body.data.completion.nextMission.slug)"

# (5) start quest 1 AFTER completion returns alreadyCompleted true
$startQ1After = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/start" -Headers $authHeaders
Add-Result "(5) Q1 start after completion -> alreadyCompleted=true" ($startQ1After.StatusCode -eq 200 -and $startQ1After.Body.data.alreadyCompleted -eq $true) "HTTP $($startQ1After.StatusCode), alreadyCompleted=$($startQ1After.Body.data.alreadyCompleted)"

# (6) GET /api/auth/me xp equals q1XpReward
$me4 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/auth/me" -Headers $authHeaders
Add-Result "(6) /auth/me xp equals Q1 xpReward" ([int]$me4.Body.data.user.xp -eq $q1XpReward) "xp=$($me4.Body.data.user.xp) (expected $q1XpReward)"

# (7) GET /api/worlds: Q1 completed, Q2 unlocked, Q3 locked
$worldsAfterQ1 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds" -Headers $authHeaders
$mAfter = @($worldsAfterQ1.Body.data.worlds | ForEach-Object { $_.missions })
$wQ1 = $mAfter | Where-Object { $_._id -eq $q1Id } | Select-Object -First 1
$wQ2 = $mAfter | Where-Object { $_._id -eq $q2Id } | Select-Object -First 1
$wQ3 = $mAfter | Where-Object { $_._id -eq $q3Id } | Select-Object -First 1
$ok5 = (
    $wQ1.isCompleted -eq $true -and
    $wQ2.unlocked -eq $true -and
    $wQ2.isCompleted -eq $false -and
    $wQ3.unlocked -eq $false
)
Add-Result "(7) /api/worlds Q1 completed, Q2 unlocked, Q3 locked" $ok5 "Q1.comp=$($wQ1.isCompleted), Q2.unlk=$($wQ2.unlocked), Q3.unlk=$($wQ3.unlocked)"

# (8) submit quest 1 all-correct again -> alreadyCompleted true, xpAwarded 0, me xp unchanged
$sub6 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q1Id/submit" -Headers $authHeaders -Body $q1CorrectBody
$me6 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/auth/me" -Headers $authHeaders
$ok6 = (
    $sub6.StatusCode -eq 200 -and
    $sub6.Body.data.completion.alreadyCompleted -eq $true -and
    [int]$sub6.Body.data.completion.xpAwarded -eq 0 -and
    [int]$me6.Body.data.user.xp -eq $q1XpReward
)
Add-Result "(8) Q1 replay -> alreadyCompleted, 0 XP" $ok6 "alreadyCompleted=$($sub6.Body.data.completion.alreadyCompleted), xpAwarded=$($sub6.Body.data.completion.xpAwarded), xp=$($me6.Body.data.user.xp)"

# (9) quest 3 start is still 403 QUEST_LOCKED
$startQ3 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q3Id/start" -Headers $authHeaders
Add-Result "(9) Q3 start still 403 QUEST_LOCKED" ($startQ3.StatusCode -eq 403 -and $startQ3.Body.error.code -eq "QUEST_LOCKED") "HTTP $($startQ3.StatusCode) $($startQ3.Body.error.code)"

# (10) quest 2 all-correct sent 5 times IN PARALLEL -> exactly one newlyCompleted true; me xp == q1 + q2
$q2Detail = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$q2Id" -Headers $authHeaders
$q2XpReward = [int]$q2Detail.Body.data.mission.xpReward

$startQ2 = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/quizzes/$q2Id/start" -Headers $authHeaders
$q2Questions = @($startQ2.Body.data.questions)
$q2Bank = @($quizzesJson.($quest2.slug))
$q2CorrectAnswers = Build-AnswersPayload -Questions $q2Questions -Bank $q2Bank -AllCorrect $true
$q2CorrectBody = @{ answers = $q2CorrectAnswers } | ConvertTo-Json -Depth 4 -Compress

$jobs = @()
for ($i = 0; $i -lt 5; $i++) {
    $jobs += Start-Job -ScriptBlock {
        param($url, $jwt, $payload)
        $res = Invoke-WebRequest -Uri $url -Method POST -Headers @{ Authorization = "Bearer $jwt" } -ContentType "application/json" -Body $payload -UseBasicParsing -TimeoutSec 15 -ErrorAction Stop
        $res.Content
    } -ArgumentList "$BaseUrl/api/quizzes/$q2Id/submit", $token, $q2CorrectBody
}

$rawJobOutputs = $jobs | Wait-Job | Receive-Job
$jobs | Remove-Job -Force

$newlyCount = 0
foreach ($rawOut in $rawJobOutputs) {
    $allRawBodies += $rawOut
    $parsedOut = $rawOut | ConvertFrom-Json
    if ($parsedOut.data.completion.newlyCompleted -eq $true) {
        $newlyCount += 1
    }
}

$me8 = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/auth/me" -Headers $authHeaders
$expectedTotalXp = $q1XpReward + $q2XpReward
$ok8 = ($rawJobOutputs.Count -eq 5 -and $newlyCount -eq 1 -and [int]$me8.Body.data.user.xp -eq $expectedTotalXp)
Add-Result "(10) Q2 5x parallel -> 1 newlyCompleted, exact XP" $ok8 "responses=$($rawJobOutputs.Count), newlyCompleted=$newlyCount, xp=$($me8.Body.data.user.xp) (expected $expectedTotalXp)"

# (11) no response contains correctIndex, __v or passwordHash
$leaked = $false
foreach ($raw in $allRawBodies) {
    if ($raw -and ($raw | Select-String -Pattern '"correctIndex"|"__v"|"passwordHash"' -Quiet)) {
        $leaked = $true
        break
    }
}
Add-Result "(11) no response leaks correctIndex/__v/passwordHash" (-not $leaked) $(if ($leaked) { "Leak detected" } else { "Clean" })

$results | Format-Table -AutoSize
Write-Host "Throwaway user email: $throwawayEmail"

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0
