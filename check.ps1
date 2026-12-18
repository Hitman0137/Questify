"== CLIENT TEST =="
npm --prefix client test 2>&1 | Select-String "(tests|pass|fail) [0-9]+|not ok"
"== SERVER TEST =="
npm --prefix server test 2>&1 | Select-String "(tests|pass|fail) [0-9]+|not ok"
"== LINT =="
npm --prefix client run lint 2>&1 | Select-Object -Last 4
"== BUILD =="
npm --prefix client run build 2>&1 | Select-Object -Last 2
"== BUNDLE LEAKS (sab 0 hone chahiye) =="
$js = (Get-Content client\dist\assets\*.js -Raw) -join "`n"
foreach ($w in "combat-demo","DEMO OUTCOME PROVIDER","Debug: fill meter","game-demo","AI_SERVICE","exercise.solution") {
  "$w=" + [regex]::Matches($js,[regex]::Escape($w)).Count
}
"== LEFTOVERS =="
Get-ChildItem client\src\game,client\src\pages\PlayQuest.jsx -Recurse -File | Where-Object { $_.Name -ne "sandboxWorker.js" -and $_.Name -notlike "*.test.js" } | Select-String -Pattern "console\.log|TODO|FIXME|eval\(|new Function|dangerouslySetInnerHTML"
git status -sb
