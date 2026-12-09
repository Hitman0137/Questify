# Questify

Project rules are in AGENTS.md. Project state is in PROGRESS.md and docs/. My roadmap in PROGRESS.md is the source of truth.

@AGENTS.md

## Workflow (Claude Code)
These rules apply to every task. They override any rule in AGENTS.md that says to give me commands instead of running them (that was for another tool).
1. Run commands yourself (git status/log/diff, node, npm lint/build/test, Invoke-WebRequest). I run the dev servers and the seed myself; never start long-running servers.
2. Never read or print .env files, tokens, passwords or mcp_config.json. Never write code that deletes data. Never use dangerouslySetInnerHTML.
3. The server decides XP, level, unlock state, scores and roles. The client only displays them. Client input never goes into a Mongo filter.
4. Read only the files the task lists plus what you need to follow existing conventions. Do not re-read the whole repo. Do not refactor outside the task.
5. Verify yourself: run the checks listed in the task, fix failures, re-run (max 3 rounds). Never report success without raw output.
6. No new npm packages unless the task allows them. No MCP unless the task says so.
7. Git: specific files only, never "git add .", never --force. Commit only after I write "approved". Push only after I write "reviewed" or "push".
8. Keep chat output short. Do not repeat the task back. Do not paste file contents except the evidence quotes the task asks for.

## Report format (end every task with exactly this, then STOP)
REPORT
1. Acceptance checklist: one line per task item: DONE / NOT DONE / PARTIAL plus evidence (file path and the key line, or the command output it relies on).
2. Raw outputs: the exact commands listed in the task, pasted unedited.
3. Git: git status -sb, git diff --stat, and the commit plan (message and exact file list per commit).
4. Deviations: anything changed outside the task scope, with the reason. Write "none" if none.
5. Not verified: what you could not check yourself.
6. Manual check for me: at most 6 short steps with the expected result each.

## Gates
"approved" = make the planned commits (specific files), show raw git log --oneline -5 and git status -sb, then stop.
"reviewed" = mark the task's roadmap day complete in PROGRESS.md only (tick no feature unless the task says so), commit it, run git push origin main, show raw git log --oneline -5 and git status -sb, then stop.
