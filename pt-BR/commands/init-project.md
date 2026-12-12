# /init-project — Inicializar o Estado do Projeto para os Dev Agents

Configure os arquivos de estado compartilhado do projeto que permitem a comunicação entre todas as skills dos Dev Agents.

## Passos

1. **Verifique se o estado já existe** — Procure um diretório `.dev-agents/` na raiz do projeto. Se ele existir, avise o usuário e pergunte se ele quer resetá-lo.

2. **Crie o diretório `.dev-agents/`**, a subpasta `adrs/` e três arquivos de estado:

### Diretório `.dev-agents/adrs/`

Crie esta pasta para os Architecture Decision Records. Adicione um arquivo `.gitkeep` para que ela seja rastreada pelo git. Os ADRs serão escritos aqui durante a fase de Design, antes de qualquer implementação começar.

### `.dev-agents/decisions.md`

```markdown
# Decisões do Projeto

> Este arquivo é o cérebro compartilhado dos Dev Agents. Todo papel o lê antes de agir e escreve nele depois de decidir. Apenas acrescente — nunca apague nem sobrescreva as decisões de outro papel.

## Projeto: [Pergunte ao usuário o nome do projeto]
Iniciado em: [Data de hoje]

---

<!-- As decisões são acrescentadas abaixo por cada papel. Formato:
### [Data] — [Papel]: [Título da Decisão]
- **Decisão:** O que foi decidido
- **Por quê:** Justificativa técnica/de negócio
- **Alternativas consideradas:** O que mais foi avaliado
- **Trade-offs aceitos:** Do que estamos abrindo mão
- **Impactos:** Quais papéis/componentes isso afeta
-->
```

### `.dev-agents/status.md`

```markdown
# Status do Projeto

## Projeto: [Mesmo nome do projeto]
**Fase Atual:** Brainstorming
**Última Atualização:** [Data de hoje] por init-project
**Saúde:** No Prazo

## Progresso

### Concluído
(nada ainda)

### Em Andamento
(nada ainda)

### Pendente
- [ ] CTO: Direção estratégica e decisões de tecnologia
- [ ] PM: Requisitos e definição de escopo
- [ ] Arquiteto: Design do sistema
- [ ] Staff Engineer: Padrões de código e patterns
- [ ] EM: Quebra de tarefas e estimativas
- [ ] Engenheiro Sênior: Planejamento da implementação
- [ ] SDE: Implementação do código
- [ ] DBA: Schema e modelagem de dados
- [ ] Segurança: Modelo de ameaças e revisão de segurança
- [ ] QA: Estratégia de testes e verificação
- [ ] DevOps: CI/CD e deploy
- [ ] SRE: Monitoramento e confiabilidade

### Bloqueado
(nada)

## Riscos
(nenhum identificado ainda)
```

### `.dev-agents/handoff.md`

```markdown
# Handoff Atual

> Este arquivo registra o contexto passado de um papel para o próximo. Cada papel sobrescreve a seção "Handoff Atual" ao passar o trabalho adiante. Os handoffs anteriores são preservados na seção Histórico abaixo.

## De: init-project → Para: Primeiro papel ativo
**Data:** [Data de hoje]
**Fase:** Setup → Brainstorming

### Contexto
Estado do projeto inicializado. Pronto para o primeiro papel começar o trabalho.

### Perguntas em Aberto
- O que estamos construindo?
- Que problema isso resolve?
- Quem é o usuário-alvo?

---

## Histórico de Handoffs
(nada ainda)
```

3. **Verifique a adição de `.dev-agents/` ao `.gitignore`** — Pergunte ao usuário: "Devo adicionar o estado em `.dev-agents/` ao `.gitignore` (estado privado) ou deixá-lo rastreado (compartilhado com o time)?" O padrão é rastreado. Se ele escolher privado, adicione `.dev-agents/*` e `!.agents/skills/` para que as skills do projeto que o Codex ou o OpenCode carregam de `.agents/skills/` continuem rastreadas.

4. **Faça commit dos arquivos de estado** — Faça stage e commit com a mensagem: `chore(dev-agents): initialize project state`

5. **Confirme** — Diga ao usuário: "Estado do projeto inicializado. Todas as skills dos Dev Agents agora vão ler e escrever em `.dev-agents/` para compartilhar decisões, acompanhar o progresso e passar contexto entre os papéis."
