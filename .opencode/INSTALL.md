# Dev Agents — OpenCode Installation

OpenCode loads [Agent Skills](https://opencode.ai/docs/skills) from `~/.config/opencode/skills/` (global) and `.opencode/skills/` (per project). It also reads `~/.claude/skills/`, `.claude/skills/` and `.agents/skills/`. Dev Agents ships its skills in `skills/`, so installing means making those folders visible to OpenCode.

## Prerequisites

- [OpenCode](https://opencode.ai) installed and configured
- `git`

## Install for all your projects

```bash
git clone https://github.com/saekyz/dev-agents.git ~/.dev-agents-plugin
mkdir -p ~/.config/opencode/skills
for s in ~/.dev-agents-plugin/skills/*/; do ln -sfn "$s" ~/.config/opencode/skills/"$(basename "$s")"; done
```

## Install for one project

Run from the root of the project that should use the skills:

```bash
git clone https://github.com/saekyz/dev-agents.git /tmp/dev-agents
mkdir -p .opencode/skills
cp -R /tmp/dev-agents/skills/* .opencode/skills/
```

## Usage

Start with the orchestrator skill, `dev-agents` (`skills/dev-agents/SKILL.md`). It runs the full flow and switches between the 12 role skills (`cto`, `product-manager`, `principal-architect`, `staff-engineer`, `engineering-manager`, `senior-engineer`, `sde`, `dba`, `security-engineer`, `qa-engineer`, `devops-engineer`, `sre`). You can also call any role skill directly.

## Update

```bash
git -C ~/.dev-agents-plugin pull
```

The symlinked install picks up changes automatically. For a per-project copy, repeat the copy step.
