# Instruções do projeto (Claude Code)

<!-- KIT-PROMPTS:INÍCIO — se o projeto já tiver um CLAUDE.md, cole este bloco no topo dele. -->

As regras de sessão do projeto (início, checkpoints, fim de sessão, quem escreve o quê e fluxo de trabalho) estão em `AGENTS.md`, a fonte única compartilhada com Codex, opencode e outros harnesses. Elas são importadas abaixo e valem integralmente:

@AGENTS.md

Particularidades do Claude Code:

- As skills `planejar-tarefa`, `executar-tarefa` e `verificar-e-entregar` podem estar instaladas como plugins. Se a versão instalada não mencionar `STATE.md`/`PLAN.md`, ela está desatualizada: siga o `SKILL.md` correspondente em `.claude/skills/`.
- No modo multiagente, a delegação é feita pela ferramenta `Agent`, com instâncias novas. Nunca use `fork` para executar ou revisar (regra 1.2 do protocolo).
- O modelo dos subagentes é o que o usuário pedir para o projeto (instâncias do `Agent` com `model`, ou modelos externos por CLI). Chamadas externas vão pela ferramenta Bash, **em segundo plano**, com `timeout` e `< /dev/null`. Você é notificada quando terminam; não fique esperando em primeiro plano.
- A lista de tarefas visível do app espelha `PLAN.md`; quando os dois divergirem, vale o arquivo.

<!-- KIT-PROMPTS:FIM -->
