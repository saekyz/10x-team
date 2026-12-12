# ADR-002: Generated pt-BR Plugin

**Status:** Accepted  
**Date:** 2026-12-11  
**Author:** saekyz

## Context

We want a Brazilian Portuguese version of the skills and commands. A long-lived `pt-BR` branch that follows `main` was considered and rejected: every translated line differs from the original, so each change on `main` conflicts on merge, and the branch quietly falls behind.

## Decision

- English in `skills/` and `commands/` stays the single source of truth.
- The **Translate** workflow (`.github/workflows/translate.yml`) runs `scripts/i18n/translate.mjs` after changes reach `main`. It translates only the files whose English changed, writes them to `pt-BR/`, and opens a pull request. Translation runs through the Claude Code CLI (`claude -p`, Opus) authenticated with the owner's Claude subscription via a `CLAUDE_CODE_OAUTH_TOKEN` secret from `claude setup-token`, so no Anthropic API account is needed. `pt-BR/.translation-lock.json` records a hash of each source so unchanged files are not retranslated.
- `pt-BR/` is published as a second plugin, `dev-agents-pt-br`, in the same marketplace (`source: ./pt-BR`).
- **Skill names, command names and file paths stay in English** (`/dev-agents`, `/cto`, `/init-project`, `.dev-agents/`). Commands are then identical in both versions, cross-references between skills keep working, and the validator can check both plugins the same way. Only prose, headings and the frontmatter `description` are translated.
- Headings the validator looks for have fixed translations in `i18n/pt-BR/config.json`. The generator rejects a translation that drops a `<HARD-GATE>` tag, a code fence, a slash command, a `.dev-agents/` path, a numbered checklist step or a fixed heading, and retries once.
- CI validates the generated plugin with the same `validate-skills` and `check-versions` checks as the English one. A stale translation only warns, since it is expected between a merge and the next Translate run.

## Consequences

- Nobody maintains the translation by hand; quality is reviewed in the generated PR.
- Translation needs the `CLAUDE_CODE_OAUTH_TOKEN` repository secret (valid for one year) and uses the subscription's limits only for changed files.
- Installing both plugins at once gives duplicate skill names, so the docs tell users to pick one.
- Codex, OpenCode, Gemini CLI and Cursor still get the English skills only.
