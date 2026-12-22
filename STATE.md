# STATE — onde o projeto está agora
> Fonte única de "onde parei". Este arquivo é **reescrito** a cada checkpoint e não acumula histórico.
> O histórico fica no Diário de `PLAN.md` e em `IMPROVEMENT_LEDGER.md`.
> Teste de qualidade: uma sessão nova, lendo só este arquivo, sabe qual é a próxima ação concreta.
- **Atualizado em:** 2026-12-21 21:24
- **Sessão:** S07
- **Modo:** MULTIAGENTE
- **Estado:** PAUSADO

## Objetivo

Recuperar um estado confiável do cadastro de pessoas e entregar a importação por CPF. Detalhe em `PLAN.md` → "Plano atual — S01".

## Onde parei

- **Etapa ou fase atual:** S07: lista de tipos no celular entregue e enviada
- **Iteração:** 1 de 3
- **Execução no Ledger:** RUN-20261218-recuperacao
- **Última coisa concluída *e verificada*:** IMP-101 VERIFIED; suíte 115/115; banco real intacto.
## Próxima ação
Na próxima sessão, perguntar ao usuário a próxima frente; candidatas: sobras da crítica (CPF a 375 px, toasts de 8 s, seleção em lote em Grupos) e F14 (busca na Auditoria).
## Em andamento (pode estar incompleto)
| Item | Responsável (tipo + ID + sessão) | Arquivos / worktree / branch | Desde | O que se sabe |
|---|---|---|---|---|

## Aguardando o usuário

- Nada pendente.

## Bloqueios e riscos ativos

- claude-omni por `-p`: os modelos escolhidos pelo OmniRoute tratam as saídas das ferramentas como vazias; não confiar no relatório dele (Diário de 2026-12-21).
- Dependência circular `server/db.ts` ↔ `server/validation.ts` (só usada dentro de funções; a suíte passa).
## Não confiar sem checar

- Não testado: desfazer a gravação quando o arquivo de pessoas está bloqueado.
- Teste 6b: correção provável (espera a ficha fechar antes de navegar); a falha não foi reproduzida nem com a versão antiga (12/12), então a causa segue sem confirmação.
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

- `PLAN.md` — objetivo, critérios, decisões, etapas e diário (plano vigente: "Plano atual — S01")
- `IMPROVEMENT_LEDGER.md` — findings IMP-001…099
- `PRODUCT.md` e `DESIGN.md` — verdade do produto e sistema visual
- `client/`, `server/`, `tests/smoke/` — aplicação e suíte
