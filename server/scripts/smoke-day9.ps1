param(
    [string]$BaseUrl = "http://localhost:5000"
)

$ErrorActionPreference = "Stop"
$results = @()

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
        if ($Body) { $params.Body = $Body }
        $res = Invoke-WebRequest @params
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
                    $rawBody = $rawText | ConvertFrom-Json
                }
            } catch {
                $rawBody = $null
            }
        } else {
            Write-Host "Request error ($Method $Url): $($_.Exception.Message)" -ForegroundColor Yellow
        }
        return @{ StatusCode = $statusCode; Body = $rawBody; Raw = $rawText }
    }
}

function Test-NoForbiddenFields {
    param([string]$JsonText)
    if (-not $JsonText) { return $true }
    return -not ($JsonText | Select-String -Pattern '"isPublished"|"passwordHash"|"correctAnswer"|"__v"' -Quiet)
}

# 1. Health check -> 200 and status = "ok"
$health = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/health"
$healthOk = ($health.StatusCode -eq 200 -and $health.Body.status -eq "ok")
Add-Result "GET /api/health" $healthOk "HTTP $($health.StatusCode), status=$($health.Body.status)"

# 2. Protected route without token -> 401
$unauth = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds"
Add-Result "GET /api/worlds (no token)" ($unauth.StatusCode -eq 401) "HTTP $($unauth.StatusCode)"

# 3. Register throwaway user + login (never print token or password)
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$throwawayEmail = "smoke_day9_$stamp@example.com"
$throwawayUsername = "smokeday9_$stamp"
$throwawayPassword = "SmokeTest!Password123"

$registerPayload = @{
    username = $throwawayUsername
    email    = $throwawayEmail
    password = $throwawayPassword
} | ConvertTo-Json -Compress

$reg = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/auth/register" -Body $registerPayload
$regOk = ($reg.StatusCode -eq 201 -and $reg.Body.success -eq $true)
Add-Result "POST /api/auth/register" $regOk "HTTP $($reg.StatusCode)"

$token = $null
if ($regOk) {
    $loginPayload = @{
        email    = $throwawayEmail
        password = $throwawayPassword
    } | ConvertTo-Json -Compress

    $login = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/auth/login" -Body $loginPayload
    if ($login.StatusCode -eq 200 -and $login.Body.data.token) {
        $token = $login.Body.data.token
    }
    Add-Result "POST /api/auth/login" ([bool]$token) "HTTP $($login.StatusCode)"
}

if (-not $token) {
    Write-Host "token missing, skipping authed checks" -ForegroundColor Red
    $results | Format-Table -AutoSize
    Write-Host "Throwaway user email: $throwawayEmail"
    exit 1
}

$authHeaders = @{ Authorization = "Bearer $token" }

# 4. GET /api/worlds (authed) -> 200, 5 worlds, 32 missions, only 1st unlocked, finalProject locked
$worldsRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds" -Headers $authHeaders
$worlds = @($worldsRes.Body.data.worlds)
$allMissions = @($worlds | ForEach-Object { $_.missions })
$firstMission = $allMissions[0]
$secondMission = $allMissions[1]
$otherUnlockedCount = (@($allMissions | Select-Object -Skip 1 | Where-Object { $_.unlocked -eq $true })).Count
$worldsClean = Test-NoForbiddenFields $worldsRes.Raw
$worldsOk = (
    $worldsRes.StatusCode -eq 200 -and
    $worlds.Count -eq 5 -and
    $allMissions.Count -eq 32 -and
    $firstMission.unlocked -eq $true -and
    $otherUnlockedCount -eq 0 -and
    $worldsRes.Body.data.finalProjectUnlocked -eq $false -and
    $worldsClean
)
Add-Result "GET /api/worlds (authed)" $worldsOk "HTTP $($worldsRes.StatusCode), worlds=$($worlds.Count), missions=$($allMissions.Count), otherUnlocked=$otherUnlockedCount"

# 5. GET /api/missions/:id (first mission) -> 200 with lessonSections
$m1Res = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$($firstMission._id)" -Headers $authHeaders
$m1 = $m1Res.Body.data.mission
$m1Clean = Test-NoForbiddenFields $m1Res.Raw
$m1Ok = ($m1Res.StatusCode -eq 200 -and $m1.unlocked -eq $true -and $null -ne $m1.lessonSections -and $m1Clean)
Add-Result "GET /api/missions/:id (1st)" $m1Ok "HTTP $($m1Res.StatusCode)"

# 6. GET /api/missions/:id (second mission) -> 403 QUEST_LOCKED, no lessonSections/description
$m2Res = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$($secondMission._id)" -Headers $authHeaders
$m2NoLeak = ($null -eq $m2Res.Body.data) -and (-not ($m2Res.Raw | Select-String -Pattern '"lessonSections"|"description"' -Quiet))
$m2Clean = Test-NoForbiddenFields $m2Res.Raw
$m2Ok = ($m2Res.StatusCode -eq 403 -and $m2Res.Body.error.code -eq "QUEST_LOCKED" -and $m2NoLeak -and $m2Clean)
Add-Result "GET /api/missions/:id (2nd locked)" $m2Ok "HTTP $($m2Res.StatusCode) $($m2Res.Body.error.code)"

# 7. GET /api/missions/abc -> 400 VALIDATION_ERROR
$badIdRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/abc" -Headers $authHeaders
$badIdClean = Test-NoForbiddenFields $badIdRes.Raw
Add-Result "GET /api/missions/abc" ($badIdRes.StatusCode -eq 400 -and $badIdRes.Body.error.code -eq "VALIDATION_ERROR" -and $badIdClean) "HTTP $($badIdRes.StatusCode) $($badIdRes.Body.error.code)"

# 8. GET /api/missions/<valid unknown ObjectId> -> 404 NOT_FOUND
$missingRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/000000000000000000000000" -Headers $authHeaders
$missingClean = Test-NoForbiddenFields $missingRes.Raw
Add-Result "GET /api/missions/<unknown>" ($missingRes.StatusCode -eq 404 -and $missingRes.Body.error.code -eq "NOT_FOUND" -and $missingClean) "HTTP $($missingRes.StatusCode) $($missingRes.Body.error.code)"

# 9. Protected mission route without token -> 401
$unauthMission = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$($firstMission._id)"
Add-Result "GET /api/missions/:id (no token)" ($unauthMission.StatusCode -eq 401) "HTTP $($unauthMission.StatusCode)"

$results | Format-Table -AutoSize
Write-Host "Throwaway user email: $throwawayEmail"

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0
