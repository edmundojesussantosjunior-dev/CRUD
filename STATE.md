# STATE — onde o projeto está agora
> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.
- **Atualizado em:** 2026-12-22 17:45
- **Sessão:** S09
- **Modo:** MULTIAGENTE
- **Estado:** AGUARDANDO_USUÁRIO

## Objetivo

Manter o cadastro de pessoas confiável e evoluí-lo por frentes pedidas pelo usuário. Histórico em `PLAN.md` (§8 S05, §9 S07 e Diário).

## Onde parei

- **Etapa ou fase atual:** S08: plano do usuário em ordem — (1) teste do desfazer com arquivo bloqueado e investigação do 6b, (2) crítica do Impeccable na aba Pendências, (3) grill-me da próxima frente entre saída de dados e conforto (operação ficou fora, decisão do usuário).
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** D16 parte 1 (principal) P1–P6: testes 85–88, suíte 128/128, prints conferidos.

## Próxima ação

Com o OK do usuário: commit e push do principal; depois M1 (paleta escura no DESIGN.md com contraste AA medido), M2 e M3.

## Em andamento (pode estar incompleto)
| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|

## Aguardando o usuário

- OK de commit e push do principal (D16 parte 1).

## Bloqueios e riscos ativos

- claude-omni por `-p`: os modelos escolhidos pelo OmniRoute tratam as saídas das ferramentas como vazias; não confiar no relatório dele (Diário de 2026-12-21).
- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).
## Não confiar sem checar

- Sem commit: D16 parte 1 (server/db.ts, server/index.ts, server/validation.ts, server/import.ts, server/export-csv.ts, client/src/App.tsx, client/src/styles.css, client/src/lib/types.ts, tests/smoke/s09.spec.ts) e registros da S09. O banco real ganha as colunas IsPrimary (com índice) na próxima vez que o servidor subir.
- O script `build:server` não existe no package.json; só `npm run build` recompila o servidor. Verificações finais sempre usaram `npm run build`.
- O `STATE.md` ficou com a "Próxima ação" desatualizada de S06 a S07: os scripts de checkpoint procuravam a seção com linha em branco e não a encontravam; corrigido nesta reescrita.

- Ao subir o app real, a tabela Followups será criada no database.sqlite real (além das de Grupos e Pendências).
- Ao subir o app real, as tabelas Groups, GroupMembers e IgnoredPending e dois índices de Contacts serão criados no database.sqlite real.
- IMP-085: as correções posteriores à revisão do Codex foram conferidas só pela coordenadora (teste 44 e suíte); a transição não foi vista em Firefox, Safari nem em celular real.
- Importações gravadas antes do IMP-072 continuam com a hora em UTC (3 horas adiantada); não foram convertidas.
- IMP-065: a correção posterior à revisão do Codex (fila e CPF vazio) foi conferida só pela coordenadora, em teste fora da suíte.
- IMP-061: a correção do foco, posterior à revisão, foi conferida só pela coordenadora (teste 23 e suíte 65 passed).
- A correção pós-revisão do IMP-059 foi conferida só pela coordenadora (mutação do teste 18 e suíte 62 passed).
- `dados-exemplo/` (dados pessoais) e `scripts/` ficam fora do git de propósito: não commitar nem apagar sem pedido.
- IMP-057/058: a conferência visual foi feita só pela coordenadora; os revisores não viram a tela.

## Arquivos do projeto

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…103
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
