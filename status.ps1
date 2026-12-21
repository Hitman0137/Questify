"== GIT =="
git status -sb | Select-Object -First 30
git log --oneline -5
"== DAYS 19-30 =="
Get-Content PROGRESS.md | Where-Object { $_ -match '^\|\s*(19|2[0-9]|30)\s*\|' } | ForEach-Object {
  $c = ($_.Split('|') | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
  $s = [regex]::Matches($_, 'Complete|Pending|In Progress') | Select-Object -Last 1
  $t = $c[1]; if ($t.Length -gt 40) { $t = $t.Substring(0,40) }
  "{0,-3} {1,-42} {2}" -f $c[0], $t, $s.Value
}
"== ART FILES (_reference) =="
Get-ChildItem client\public\assets\_reference -Directory | Where-Object { $_.Name -ne '_third_party' } | ForEach-Object { "$($_.Name): $((Get-ChildItem $_.FullName -File).Count) files" }
"== LAST AGENT RUNS =="
Get-ChildItem $env:TEMP\*notes*.txt | Sort-Object LastWriteTime -Descending | Select-Object -First 3 | ForEach-Object { "$($_.Name): " + (Get-Content $_ -Tail 1) }
