# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** <saída real de Get-Date / date>
- **Sessão:** S<NN> <!-- incremente a cada sessão nova: S01, S02… -->
- **Modo:** SIMPLES | MULTIAGENTE
- **Estado:** NÃO_INICIADO | PLANEJANDO | EXECUTANDO | VERIFICANDO | AGUARDANDO_USUÁRIO | BLOQUEADO | PAUSADO | CONCLUÍDO <!-- PAUSADO = sessão encerrada no meio; a próxima retoma pela "Próxima ação" -->

<!-- Um único valor acima. Se houver nuance, escreva-a em "Onde parei", não no campo Estado. -->

## Objetivo

<1–2 linhas. O detalhe está em PLAN.md.>

## Onde parei

- **Etapa ou fase atual:** <ex.: etapa 4 de PLAN.md / Fase D do protocolo>
- **Iteração:** <N de 3, só no modo multiagente>
- **Execução no Ledger:** <RUN-AAAAMMDD-slug, só no modo multiagente>
- **Última coisa concluída *e verificada*:** <o quê + onde está a evidência>

## Próxima ação

<Uma ação concreta, executável sem outro contexto. Ex.: "Delegar IMP-004 (APPROVED) a um executor novo com o prompt de Execução" ou "Rodar `npm test` e corrigir a falha em auth.spec.ts".>

## Em andamento (pode estar incompleto)

<!-- Na retomada, tudo o que estiver aqui é ÓRFÃO: inspecione antes de reatribuir. -->

| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|
| — | — | — | — | — |

## Aguardando o usuário

<Perguntas feitas e ainda sem resposta, com a data. "Nada" se não houver.>

## Bloqueios e riscos ativos

<"Nada" se não houver.>

## Não confiar sem checar

<Coisas declaradas e não verificadas: evidência só declarada por um executor, mudanças sem commit, testes não rodados, suposições abertas.>

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário
- `IMPROVEMENT_LEDGER.md` — findings (só no modo multiagente)
- <entregáveis principais e onde estão>
