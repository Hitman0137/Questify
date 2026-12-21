$email = Read-Host "Email"
$sec = Read-Host "Password" -AsSecureString
$pw = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
$id = Read-Host "Mission id (browser URL se)"
$tests = Read-Host "Us mission ke Public Tests kitne hain"
$b = "http://localhost:5000/api"
$res = Invoke-RestMethod -Method POST -Uri "$b/auth/login" -ContentType "application/json" -Body (@{email=$email;password=$pw} | ConvertTo-Json)
$token = if ($res.token) { $res.token } else { $res.data.token }
$h = @{ Authorization = "Bearer $token" }
$ok = (@{passedCount=[int]$tests;total=[int]$tests} | ConvertTo-Json -Compress)
"-- before"; (Invoke-RestMethod "$b/me/progress" -Headers $h).data | ConvertTo-Json -Compress
Invoke-RestMethod -Method POST "$b/missions/$id/battle/start" -Headers $h | Out-Null
Start-Sleep 6
"-- clear 1 (reward aana chahiye)"; (Invoke-RestMethod -Method POST "$b/missions/$id/battle/attack" -Headers $h -ContentType "application/json" -Body $ok).data | ConvertTo-Json -Depth 5 -Compress
Start-Sleep 2
"-- clear 2 (reward NAHI aana chahiye)"; (Invoke-RestMethod -Method POST "$b/missions/$id/battle/attack" -Headers $h -ContentType "application/json" -Body $ok).data | ConvertTo-Json -Depth 5 -Compress
"-- after"; (Invoke-RestMethod "$b/me/progress" -Headers $h).data | ConvertTo-Json -Compress
