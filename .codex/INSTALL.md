# Dev Agents — Codex Installation

Dev Agents works in Codex as a plugin: Codex reads this repository's `.claude-plugin/marketplace.json`, so the same marketplace serves Claude Code and Codex. Tested with Codex CLI 0.177.

## Prerequisites

- [Codex CLI](https://github.com/openai/codex) installed and configured

## Install as a plugin (recommended)

```bash
codex plugin marketplace add saekyz/dev-agents
codex plugin add dev-agents@dev-agents-marketplace
```

For the Brazilian Portuguese version, install `dev-agents-pt-br@dev-agents-marketplace` instead.

To update later:

```bash
codex plugin marketplace upgrade
```

> **Install only one way and only one language.** Each install method and each language adds its own copy of all 13 skills. Two copies make Codex see every skill twice, and it may pick either one. If you switch, remove the old copy first (`codex plugin remove <plugin>`, or delete the folders you copied or linked).

## Install without the plugin system

Codex also loads [Agent Skills](https://developers.openai.com/codex/skills) from `.agents/skills/` folders. Use this if you can't use plugins.

For all your projects:

```bash
git clone https://github.com/saekyz/dev-agents.git ~/.dev-agents-plugin
mkdir -p ~/.agents/skills
for s in ~/.dev-agents-plugin/skills/*/; do ln -sfn "$s" ~/.agents/skills/"$(basename "$s")"; done
```

Update with `git -C ~/.dev-agents-plugin pull`.

For one project, run from its root:

```bash
git clone https://github.com/saekyz/dev-agents.git /tmp/dev-agents
mkdir -p .agents/skills
cp -R /tmp/dev-agents/skills/* .agents/skills/
```

Restart Codex if the skills do not show up right away.

## Usage

Start with the orchestrator skill: type `$dev-agents` (or pick it with `/skills`). It runs the full flow and switches between the 12 role skills (`cto`, `product-manager`, `principal-architect`, `staff-engineer`, `engineering-manager`, `senior-engineer`, `sde`, `dba`, `security-engineer`, `qa-engineer`, `devops-engineer`, `sre`). You can also call any role skill directly, such as `$cto`. The skills mention Claude Code's `/cto` syntax; in Codex use `$cto`.

The skills keep the team's shared state in `.dev-agents/` in your project. Codex can write there in its default sandbox.

## Known limitations

- The `/init-project` and `/commit` commands are Claude Code commands and are not available in Codex. You don't need `/init-project`: the skills create `.dev-agents/` on first use.
