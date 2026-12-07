@echo off
setlocal
cd /d "%~dp0"
where claude >nul 2>nul
if errorlevel 1 (
  echo Claude Code was not found. Open CLAUDE_ASSIGNMENT_KO.md and paste its prompt into Claude.
  pause
  exit /b 1
)
set "ANTHROPIC_API_KEY="
set "ANTHROPIC_AUTH_TOKEN="
set "CLAUDE_CODE_USE_BEDROCK="
set "CLAUDE_CODE_USE_VERTEX="
set "CLAUDE_CODE_USE_FOUNDRY="
set "CLAUDE_CODE_OAUTH_TOKEN="
call claude "Read CLAUDE_ASSIGNMENT_KO.md in this directory. Follow its Korean assignment, implement the requested feature, and run the tests. Use the current Claude account. Report actual changes and evidence in Korean."
