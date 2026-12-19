# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** 2026-12-19 20:38
- **Sessão:** S02
- **Modo:** MULTIAGENTE
- **Estado:** EXECUTANDO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas e entregar a importação por CPF. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** S02: melhorias do front a partir do critique do Impeccable de 2026-12-19 (23/40), em três ondas
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** ondas 1, 2 e 3 do front e importação (IMP-066 a 077 VERIFIED); typecheck 0, build 0 e suíte 77 passed em 2026-12-19 20:32; banco real intacto.

## Próxima ação

Tratar os 38 achados restantes do critique 2 (o mais recente em `.impeccable/critique/`), conforme a escolha do usuário.

## Em andamento (pode estar incompleto)

| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|

## Aguardando o usuário

- F14: permitir busca na Auditoria (contraria PRODUCT.md)?
- Os outros 38 achados do critique 2 (26/40): quais corrigir?

## Bloqueios e riscos ativos

- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).
- Teste 12 da suíte oscilou uma vez em 2026-12-18 e passou 3 de 3 na repetição.

## Não confiar sem checar

- Importações gravadas antes do IMP-072 continuam com a hora em UTC (3 horas adiantada); não foram convertidas.
- IMP-065: a correção posterior à revisão do Codex (fila e CPF vazio) foi conferida só pela coordenadora, em teste fora da suíte.
- IMP-061: a correção do foco, posterior à revisão, foi conferida só pela coordenadora (teste 23 e suíte 65 passed).
- A correção pós-revisão do IMP-059 foi conferida só pela coordenadora (mutação do teste 18 e suíte 62 passed).
- `dados-exemplo/` (dados pessoais) e `scripts/` ficam fora do git de propósito: não commitar nem apagar sem pedido.
- IMP-057/058: a conferência visual foi feita só pela coordenadora; os revisores não viram a tela.
- `DESIGN.md` diz que o toast fica no canto superior direito; o código usa o inferior direito.

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (plano vigente: "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…077
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
