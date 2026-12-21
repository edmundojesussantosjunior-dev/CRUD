# STATE — onde o projeto está agora

> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.

- **Atualizado em:** 2026-12-21 16:33
- **Sessão:** S03
- **Modo:** MULTIAGENTE
- **Estado:** AGUARDANDO_USUÁRIO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas e entregar a importação por CPF. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** S03: crítica 2 encerrada (IMP-097)
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** IMP-097 VERIFIED; typecheck 0, build 0, suíte 98/99 e o teste 30 corrigido em seguida; Codex sem achados em 2026-12-21; banco real intacto.

## Próxima ação

Fechamento da sessão S03, levando ao kit o aprendizado do último Diário (arquivos permitidos do prompt têm de cobrir todos os itens do contrato).

## Em andamento (pode estar incompleto)

| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|

## Aguardando o usuário

- F14: permitir busca na Auditoria (contraria PRODUCT.md)?
- freebuff: pode gastar horas do saldo? Parado até a resposta.

## Bloqueios e riscos ativos

- claude-omni por `-p`: os modelos escolhidos pelo OmniRoute tratam as saídas das ferramentas como vazias; não confiar no relatório dele (Diário de 2026-12-21).
- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).

## Não confiar sem checar

- Commit e push de IMP-097 autorizados em 2026-12-21: conferir com `git status` e `git log origin/master`.
- Commit e push do kit atualizado autorizados em 2026-12-21: conferir com `git status` e `git log origin/master`.
- Commit e push de IMP-086 a 094 autorizados em 2026-12-21: conferir com `git status` e `git log origin/master`.
- Commit e push de IMP-084 e 085 autorizados em 2026-12-21: conferir com `git status` e `git log origin/master`.
- IMP-085: as correções posteriores à revisão do Codex foram conferidas só pela coordenadora (teste 44 e suíte); a transição não foi vista em Firefox, Safari nem em celular real.
- Importações gravadas antes do IMP-072 continuam com a hora em UTC (3 horas adiantada); não foram convertidas.
- IMP-065: a correção posterior à revisão do Codex (fila e CPF vazio) foi conferida só pela coordenadora, em teste fora da suíte.
- IMP-061: a correção do foco, posterior à revisão, foi conferida só pela coordenadora (teste 23 e suíte 65 passed).
- A correção pós-revisão do IMP-059 foi conferida só pela coordenadora (mutação do teste 18 e suíte 62 passed).
- `dados-exemplo/` (dados pessoais) e `scripts/` ficam fora do git de propósito: não commitar nem apagar sem pedido.
- IMP-057/058: a conferência visual foi feita só pela coordenadora; os revisores não viram a tela.

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (plano vigente: "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…097
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
