<!-- Arquivo gerado por scripts/i18n/translate.mjs. Não edite à mão. -->
# Dev Agents (pt-BR)

Esta é a versão em português do Brasil do plugin [Dev Agents](../README.md). As skills e os comandos são traduzidos automaticamente da versão em inglês pela CI sempre que a `main` muda, então o conteúdo acompanha o original.

## Instalação

```
/plugin marketplace add saekyz/dev-agents
/plugin install dev-agents-pt-br@dev-agents-marketplace
```

Instale só uma das duas versões (`dev-agents` ou `dev-agents-pt-br`), porque as duas têm skills com os mesmos nomes.

## O que muda em relação à versão em inglês

- As instruções das skills e dos comandos estão em português, então o Claude responde e escreve os arquivos de `.dev-agents/` em português.
- Os nomes das skills e dos comandos continuam em inglês (`/dev-agents`, `/cto`, `/init-project`...). Assim os comandos são os mesmos nas duas versões e as referências entre as skills continuam funcionando.

## Skills

Use `/dev-agents` para o time completo, ou chame um papel específico:

| Skill |
|-------|
| `/cto` |
| `/dba` |
| `/devops-engineer` |
| `/engineering-manager` |
| `/principal-architect` |
| `/product-manager` |
| `/qa-engineer` |
| `/sde` |
| `/security-engineer` |
| `/senior-engineer` |
| `/sre` |
| `/staff-engineer` |

## Como contribuir

Não edite os arquivos desta pasta: eles são sobrescritos a cada geração. Para mudar uma skill, edite o original em inglês em `skills/` ou `commands/`. Para ajustar a tradução de títulos e termos fixos, edite `i18n/pt-BR/config.json`.
