# Dev Agents — Codex Installation

Codex loads [Agent Skills](https://developers.openai.com/codex/skills) from `.agents/skills/` folders. Dev Agents ships its skills in `skills/`, so installing means making those folders visible to Codex.

## Prerequisites

- [Codex CLI](https://github.com/openai/codex) installed and configured
- `git`

## Install for all your projects

```bash
git clone https://github.com/saekyz/dev-agents.git ~/.dev-agents
mkdir -p ~/.agents/skills
for s in ~/.dev-agents/skills/*/; do ln -sfn "$s" ~/.agents/skills/"$(basename "$s")"; done
```

## Install for one project

Run from the root of the project that should use the skills:

```bash
git clone https://github.com/saekyz/dev-agents.git /tmp/dev-agents
mkdir -p .agents/skills
cp -R /tmp/dev-agents/skills/* .agents/skills/
```

Restart Codex if the skills do not show up right away.

## Usage

Start with the orchestrator skill, `dev-agents` (`skills/dev-agents/SKILL.md`). It runs the full flow and switches between the 12 role skills (`cto`, `product-manager`, `principal-architect`, `staff-engineer`, `engineering-manager`, `senior-engineer`, `sde`, `dba`, `security-engineer`, `qa-engineer`, `devops-engineer`, `sre`). You can also call any role skill directly.

## Update

```bash
git -C ~/.dev-agents pull
```

The symlinked install picks up changes automatically. For a per-project copy, repeat the copy step.
