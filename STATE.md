# STATE — onde o projeto está agora
> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.
- **Atualizado em:** 2026-12-22 17:50
- **Sessão:** S10
- **Modo:** MULTIAGENTE
- **Estado:** CONCLUÍDO

## Objetivo

Manter o cadastro de pessoas confiável e evoluí-lo por frentes pedidas pelo usuário. Histórico em `PLAN.md` (§8 S05, §9 S07 e Diário).

## Onde parei

- **Etapa ou fase atual:** S10: plano do usuário em ordem — (1) subir com o banco real e conferir no Playwright, mais um Haiku tentando quebrar o sistema numa cópia; (2) impressão da ficha; (3) trilho de metrô em Pendências.
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** S10 completa: destaque do Principal, impressão, trilho em Pendências, recusa de < e > na API; testes 91–94; suíte 134/134.

## Próxima ação

Na S11: escolher com o usuário a próxima frente do crud (o usuário está testando o kit num projeto novo).

## Em andamento (pode estar incompleto)
| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|

## Aguardando o usuário

- Nada pendente.

## Bloqueios e riscos ativos

- claude-omni por `-p`: os modelos escolhidos pelo OmniRoute tratam as saídas das ferramentas como vazias; não confiar no relatório dele (Diário de 2026-12-21).
- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).
## Não confiar sem checar

- Sem commit: só dados-exemplo/, scripts/ e .revisao/haiku/ (fora do git de propósito).
- Os horários de 17:25 a 19:15 nos registros da S09 foram estimados, não lidos do relógio (o real era antes das 16:07); corrigido no Diário da S10.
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
