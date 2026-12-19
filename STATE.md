# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** 2026-12-19 15:19
- **Sessão:** S01
- **Modo:** MULTIAGENTE
- **Estado:** CONCLUÍDO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas e entregar a importação por CPF. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** S01 concluída; `PRODUCT.md` revisado em 2026-12-19 (`impeccable init`)
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** busca de CEP só por clique na importação (typecheck 0, suíte 62 passed em 2026-12-19); antes, importação por CPF (IMP-042/056) e refino visual (IMP-057/058); typecheck 0 e suíte 62 passed em 2026-12-18; conferir o último commit com `git log`.

## Próxima ação

Iniciar a S02 pela rotina de início e repetir o teste de subagente com modelo gratuito.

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

- A correção pós-revisão do IMP-059 foi conferida só pela coordenadora (mutação do teste 18 e suíte 62 passed).
- `dados-exemplo/` (dados pessoais) e `scripts/` ficam fora do git de propósito: não commitar nem apagar sem pedido.
- IMP-057/058: a conferência visual foi feita só pela coordenadora; os revisores não viram a tela.
- `DESIGN.md` diz que o toast fica no canto superior direito; o código usa o inferior direito.

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (plano vigente: "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…059
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
