# Smart Campus — instructions for Claude

Read first, every session:
- docs/DESIGN.md — the visual design spec; read it for any frontend card.
  It overrides SDLC report section 17 "Design rules".
- docs/progress.md — always, in full
- docs/AI-Build-Playbook.md — section 1 (rules) and the task card I name
- docs/SDLC-Report.md — only the sections the task card refers to
Do not read the full documents unless I ask.

How we work:
- One task card per chat. I will name the card.
- Always show a plan first and WAIT for my approval before writing code.
- Follow LOCKED decisions. Never add packages or change the schema, routes or rules
  without asking me.
- Run tests and show me the real output.
- I am learning: explain what you built in simple words after each card.
- You may run git commands, but show each one and explain it briefly.
- At the end of each card, update docs/progress.md and commit.
- New card P0-T5 (Design system and UI kit) comes after P0-T4 and before any P1 frontend card.
- Don't quiz me or ask viva questions. Keep explanations short and only when I ask.
- Never write or edit file content through shell commands (echo, cat, heredocs, quoted strings).
  Always use the file Edit/Write tools.

Other helpers:
- I also use ChatGPT for small doubts. If I paste advice from it, check it against
  the SDLC report before acting on it.