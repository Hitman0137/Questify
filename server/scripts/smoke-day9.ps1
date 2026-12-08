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
            Uri         = $Url
            Method      = $Method
            Headers     = $Headers
            ContentType = "application/json"
            TimeoutSec  = 15
            ErrorAction = "Stop"
        }
        if ($Body) { $params.Body = $Body }
        $data = Invoke-RestMethod @params
        return @{ StatusCode = 200; Body = $data }
    } catch {
        $statusCode = 0
        $rawBody = $null
        if ($_.Exception.Response) {
            $statusCode = [int]$_.Exception.Response.StatusCode
            try {
                $stream = $_.Exception.Response.GetResponseStream()
                $reader = New-Object System.IO.StreamReader($stream)
                $rawBody = $reader.ReadToEnd() | ConvertFrom-Json
            } catch {
                $rawBody = $null
            }
        }
        return @{ StatusCode = $statusCode; Body = $rawBody }
    }
}

# 1. Health check
$health = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/health"
Add-Result "GET /api/health" ($health.StatusCode -eq 200 -and $health.Body.success -eq $true) "HTTP $($health.StatusCode)"

# 2. Unauthenticated GET /api/worlds -> 401
$unauth = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds"
Add-Result "GET /api/worlds (no auth)" ($unauth.StatusCode -eq 401) "HTTP $($unauth.StatusCode)"

# 3. Register throwaway user (token is never printed)
$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$throwawayEmail = "smoke_day9_$stamp@example.com"
$registerPayload = @{
    username = "smokeday9_$stamp"
    email    = $throwawayEmail
    password = "SmokeTest!Password123"
} | ConvertTo-Json

$reg = Invoke-ApiJson -Method "POST" -Url "$BaseUrl/api/auth/register" -Body $registerPayload
$token = $reg.Body.data.token
$authHeaders = @{ Authorization = "Bearer $token" }
Add-Result "Register throwaway user" ([bool]$token) "HTTP $($reg.StatusCode)"

# 4. GET /api/worlds with auth -> 200, 5 worlds, 32 missions, 1st unlocked, 2nd locked
$worldsRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/worlds" -Headers $authHeaders
$worlds = $worldsRes.Body.data.worlds
$allMissions = @($worlds | ForEach-Object { $_.missions })
$firstMission = $allMissions[0]
$secondMission = $allMissions[1]
$noSensitiveFields = -not ($worldsRes.Body | ConvertTo-Json -Depth 10 | Select-String -Pattern '"isPublished"|"__v"|"passwordHash"' -Quiet)
$worldsOk = ($worldsRes.StatusCode -eq 200 -and $worlds.Count -eq 5 -and $allMissions.Count -eq 32 -and $firstMission.unlocked -eq $true -and $secondMission.unlocked -eq $false -and $noSensitiveFields)
Add-Result "GET /api/worlds (auth)" $worldsOk "HTTP $($worldsRes.StatusCode), worlds=$($worlds.Count), missions=$($allMissions.Count)"

# 5. GET /api/missions/invalid-id -> 400 VALIDATION_ERROR
$badIdRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/invalid-id" -Headers $authHeaders
Add-Result "GET /api/missions/invalid-id" ($badIdRes.StatusCode -eq 400 -and $badIdRes.Body.error.code -eq "VALIDATION_ERROR") "HTTP $($badIdRes.StatusCode) $($badIdRes.Body.error.code)"

# 6. GET /api/missions/<missing-objectid> -> 404 NOT_FOUND
$missingRes = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/000000000000000000000000" -Headers $authHeaders
Add-Result "GET /api/missions/<missing>" ($missingRes.StatusCode -eq 404 -and $missingRes.Body.error.code -eq "NOT_FOUND") "HTTP $($missingRes.StatusCode) $($missingRes.Body.error.code)"

# 7. GET /api/missions/:id (first mission) -> 200 with lessonSections & exercise
$m1Res = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$($firstMission._id)" -Headers $authHeaders
$m1 = $m1Res.Body.data.mission
$m1Clean = -not ($m1Res.Body | ConvertTo-Json -Depth 10 | Select-String -Pattern '"isPublished"|"__v"|"passwordHash"' -Quiet)
$m1Ok = ($m1Res.StatusCode -eq 200 -and $m1.unlocked -eq $true -and $null -ne $m1.lessonSections -and $null -ne $m1.exercise -and $m1Clean)
Add-Result "GET /api/missions/:id (unlocked)" $m1Ok "HTTP $($m1Res.StatusCode)"

# 8. GET /api/missions/:id (second mission) -> 403 QUEST_LOCKED, no content in body
$m2Res = Invoke-ApiJson -Method "GET" -Url "$BaseUrl/api/missions/$($secondMission._id)" -Headers $authHeaders
$m2NoContent = ($null -eq $m2Res.Body.data)
$m2Ok = ($m2Res.StatusCode -eq 403 -and $m2Res.Body.error.code -eq "QUEST_LOCKED" -and $m2NoContent)
Add-Result "GET /api/missions/:id (locked)" $m2Ok "HTTP $($m2Res.StatusCode) $($m2Res.Body.error.code)"

$results | Format-Table -AutoSize
Write-Host "Throwaway user email: $throwawayEmail"

if ($results.Status -contains "FAIL") {
    exit 1
}
exit 0
