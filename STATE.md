# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** 2026-12-19 15:32
- **Sessão:** S02
- **Modo:** MULTIAGENTE
- **Estado:** EXECUTANDO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas e entregar a importação por CPF. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** S02: teste de modelo gratuito como subagente, com a fusão de pessoas (IMP-060 servidor, IMP-061 tela)
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** S02: fusão com vínculos e anexos, tela de fusão, CSV com quebra de linha, índice por CPF e aviso de contatos e endereços sem pessoa e vínculo preservado na restauração (IMP-060 a 065); typecheck 0, build 0 e suíte 66 passed em 2026-12-19 17:00; conferir o último commit com `git log`.

## Próxima ação

Nenhuma pendente: o trabalho da S02, com o IMP-064, está commitado e no GitHub (confira com `git log` e `git status -sb`). Findings adiados: IMP-002 e IMP-017.

## Em andamento (pode estar incompleto)

| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|
| — | — | — | — | — |

## Aguardando o usuário

- Nada.

## Bloqueios e riscos ativos

- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).
- Teste 12 da suíte oscilou uma vez em 2026-12-18 e passou 3 de 3 na repetição.

## Não confiar sem checar

- IMP-065: a correção posterior à revisão do Codex (fila e CPF vazio) foi conferida só pela coordenadora, em teste fora da suíte.
- IMP-061: a correção do foco, posterior à revisão, foi conferida só pela coordenadora (teste 23 e suíte 65 passed).
- A correção pós-revisão do IMP-059 foi conferida só pela coordenadora (mutação do teste 18 e suíte 62 passed).
- `dados-exemplo/` (dados pessoais) e `scripts/` ficam fora do git de propósito: não commitar nem apagar sem pedido.
- IMP-057/058: a conferência visual foi feita só pela coordenadora; os revisores não viram a tela.
- `DESIGN.md` diz que o toast fica no canto superior direito; o código usa o inferior direito.

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (plano vigente: "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…065
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
