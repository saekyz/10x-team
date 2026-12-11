# /commit — Gerador Inteligente de Mensagens de Commit

Analise todas as alterações staged e unstaged e, em seguida, crie um commit bem estruturado.

## Passos

1. **Reúna o contexto** — Execute estes comandos para entender o panorama completo:
   - `git status` para ver todos os arquivos alterados, staged e untracked
   - `git diff` para ver as alterações unstaged
   - `git diff --cached` para ver as alterações staged
   - `git log --oneline -5` para ver o estilo dos commits recentes

2. **Analise as alterações** — Para cada arquivo alterado, entenda:
   - O que foi adicionado, removido ou modificado
   - A intenção por trás da alteração (feature, fix, refactor, docs, test, chore)
   - Se há múltiplas responsabilidades misturadas (sugira dividir, se for o caso)

3. **Faça o stage dos arquivos** — Se nada estiver staged, faça o stage dos arquivos relevantes pelo nome. Nunca use `git add -A` ou `git add .`. Ignore arquivos que pareçam conter segredos (`.env`, credenciais, tokens).

4. **Escreva a mensagem de commit** usando este formato:

   ```
   <type>(<scope>): <short summary>

   <body — what changed and why, not how>

   Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
   ```

   **Tipos**: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`, `perf`, `ci`, `build`

   **Regras**:
   - Linha de resumo: modo imperativo, letras minúsculas, sem ponto final, com menos de 50 caracteres
   - Corpo: quebre as linhas em 72 caracteres, explique o PORQUÊ e não O QUÊ
   - Se as alterações abrangem múltiplas responsabilidades, sugira commits separados
   - Siga o estilo de commit já existente no projeto, conforme o `git log`

5. **Mostre a mensagem de commit proposta** ao usuário e peça confirmação antes de fazer o commit.

6. **Faça o commit** usando um HEREDOC para preservar a formatação:
   ```bash
   git commit -m "$(cat <<'EOF'
   <the message>
   EOF
   )"
   ```

## Exemplos

```
feat(auth): add OAuth2 login flow

Users can now sign in with Google and GitHub. Session tokens
are stored in HTTP-only cookies per security requirements.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
```

```
fix(api): prevent duplicate webhook deliveries

Race condition in the queue consumer caused the same event to
fire twice when processing lagged. Added idempotency key check.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
```

```
refactor(db): extract query builder from repository layer

Reduces duplication across 6 repository files. No behavior change.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
```

## Antipadrão

- Nunca escreva mensagens vagas como "update files" ou "fix stuff"
- Nunca faça commit de segredos ou arquivos `.env` — avise o usuário se forem detectados
- Nunca combine alterações não relacionadas em um único commit sem sinalizar isso
- Nunca faça amend de commits anteriores, a menos que isso seja explicitamente solicitado
- Nunca pule os pre-commit hooks
