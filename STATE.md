# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** 2026-12-18 18:25
- **Sessão:** S01
- **Modo:** MULTIAGENTE
- **Estado:** CONCLUÍDO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas (Ledger completo, typecheck e suíte verdes) e depois retomar o IMP-042. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** etapa 1 de PLAN.md (corrigir typecheck)
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** IMP-050/052/053 entregues; build 0; suíte 62 passed (2026-12-18 16:55); banco real intacto.

## Próxima ação

Sessão S01 encerrada. Próxima sessão (S02): rotina de início e depois o teste de subagente com modelo gratuito. Para revisão visual por subagente, salvar screenshots dentro do projeto (pasta ignorada pelo git) para o revisor conseguir abrir.

## Em andamento (pode estar incompleto)

| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|
| — | — | — | — | — |

## Aguardando o usuário

- Nada.

## Bloqueios e riscos ativos

- Dependência circular `server/db.ts` ↔ `server/validation.ts` criada pela F3 (só usada dentro de funções); a suíte confirma ou não em execução.
- Arquivos do projeto alterados às 14:35 de 2026-12-18 por sessão desconhecida; o usuário confirmou seguir.

## Não confiar sem checar

- ~1.860 linhas sem commit em 9 arquivos (`App.tsx`, `api.ts`, `types.ts`, `styles.css`, `server/db.ts`, `server/import.ts`, `server/index.ts`, `tests/smoke/adversarial.spec.ts`), origem não auditada.
- IMP-044: edições da prévia (cpfEdits/contactEdits/addressEdits) não são aplicadas na importação em lote.
- IMP-042: entrega declarada (M1–M7, "tsc sem erros") é falsa; o código citado não existe.
- 64 arquivos não rastreados (logs, CSVs de stress, scripts avulsos, `App.tsx.restored`): não apagar sem pedido.
- Suíte Playwright em execução; teste 21 duplicado no spec; `adversarial.spec.ts` passou de CRLF para LF (efeito do sed do subagente).

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (o plano vigente está no fim, "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…042
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
