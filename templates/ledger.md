# IMPROVEMENT_LEDGER

> Escrito **apenas pela coordenadora**. Subagentes devolvem relatórios; a coordenadora transcreve.
> Só se acrescenta: nunca apague nem resuma execuções ou findings anteriores.
> Exceção: o bloco **Resumo** abaixo é um índice e é reescrito a cada checkpoint, para que a retomada não precise ler o arquivo inteiro.

## Resumo (reescrito a cada checkpoint)

- **Atualizado em:** <data real>
- **Execução ativa:** <RUN-AAAAMMDD-slug ou "nenhuma">
- **Fase / iteração:** <ex.: Fase E, iteração 2 de 3>
- **Próximo ID de finding livre:** IMP-<NNN>

| Status | Findings |
|---|---|
| IDENTIFIED | <IDs> |
| APPROVED | <IDs> |
| IN_PROGRESS | <IDs> |
| REVIEW_PENDING | <IDs> |
| REOPENED | <IDs> |
| VERIFIED | <IDs> |
| DEFERRED | <IDs> |
| REJECTED | <IDs> |

| Execução | Estado | Início | Fim |
|---|---|---|---|
| RUN-AAAAMMDD-slug | EM_ANDAMENTO | <data> | — |

---

<!-- ===================== MODELO DE EXECUÇÃO: copie a partir daqui ===================== -->

## RUN-AAAAMMDD-slug

- **Estado:** EM_ANDAMENTO | PAUSADA | CONCLUÍDA | CONCLUÍDA_COM_DEFERRED | CANCELADA
- **Início:** <data real> · **Fim:** —
- **Sessões que trabalharam nesta execução:** S<NN>, …
- **Tarefa-alvo:** <como o usuário pediu>
- **Objetivo e definição de pronto:** ver `PLAN.md` §1
- **Critérios gerais de aceitação:** ver `PLAN.md` §2 (C1…Cn). Critérios específicos desta execução:
  - <se houver>
- **Orçamento:** 3 iterações após a entrega inicial (ou o valor autorizado pelo usuário: <data e citação>)
- **Iteração atual:** 0 (entrega inicial) | 1 | 2 | 3

### Mecanismos de delegação verificados

<!-- Preencha com o que existe DE FATO nesta sessão. Refaça a verificação a cada sessão nova. -->

| Sessão | Ferramenta | Tipos de agente | Isolamento (worktree)? | Observações |
|---|---|---|---|---|
| S<NN> | <ex.: Agent> | <ex.: general-purpose, Explore> | sim/não | <limitações> |

### Premissas desta execução

| ID | Premissa | Motivo | Data |
|---|---|---|---|
| — | — | — | — |

### Atribuições (Fase A e frentes)

| Frente | Escopo / arquivos | Tipo de agente | ID da instância | Sessão | Isolamento | Estado | Data |
|---|---|---|---|---|---|---|---|
| F1 | <escopo> | <tipo> | <agentId> | S<NN> | worktree <branch> / — | ATRIBUÍDA / ENTREGUE / DEVOLVIDA / CONCLUÍDA / VERIFICADA / PARCIAL / ABORTADA / SUBSTITUÍDA / ÓRFÃ | <data e hora de início; timebox 15 min> |

### Log de iterações

| Iteração | Início | Discovery (instâncias) | Findings novos | Aprovados | Deferidos | Rejeitados | Fim |
|---|---|---|---|---|---|---|---|
| 1 | <data> | <IDs> | <IDs> | <IDs> | <IDs> | <IDs> | — |

### Perguntas ao usuário (uma por iteração)

| Data | Iteração | Itens | Pergunta | Resposta (citação) | Data da resposta |
|---|---|---|---|---|---|
| — | — | — | — | — | — |

### Findings

<!-- Um bloco por finding (modelo no fim deste arquivo). Ordem: por ID. -->

### Encerramento

- **Checklist do §6 do protocolo:** 1 [ ] 2 [ ] 3 [ ] 4 [ ] 5 [ ] 6 [ ]
- **Revisão final integrada:** <instância + resultado + evidência>
- **Itens encerrados em aberto com autorização:** <IDs + citação do usuário + data>
- **Hora de término:** <data real>

<!-- ===================== FIM DO MODELO DE EXECUÇÃO ===================== -->

---

<!-- ===================== MODELO DE FINDING: copie para dentro de "Findings" ===================== -->

#### IMP-NNN — <título curto>

- **Status:** IDENTIFIED
- **Priority:** — <!-- CRITICAL | HIGH | MEDIUM | LOW, definida na triagem -->
- **Execução / iteração:** RUN-… / <N>
- **Origem:** Discovery | Relatório de Execução | Relatório de Revisão
- **Autor:** <tipo> · <ID da instância> · S<NN>
- **Executor:** — <!-- tipo · ID · sessão; precisa ser diferente do Autor -->
- **Revisor:** — <!-- tipo · ID · sessão; precisa ser diferente do Executor -->
- **Local:** <arquivo:linha, componente ou artefato>
- **Problema:** <o que está errado ou faltando>
- **Motivo / impacto:** <por que importa>
- **Resultado verificável esperado:** <como saber que foi resolvido>
- **Critérios de aceitação (da coordenadora; o executor não os redefine):**
  - [ ] <critério verificável>
- **Evidência declarada pelo executor:** — <!-- ainda NÃO validada -->
- **Resultado da revisão:** — <!-- PASS | FAIL | INCONCLUSIVE, critério a critério, com evidência -->
- **Justificativa (REJECTED/DEFERRED):** — <!-- obrigatória nesses status, com o impacto -->

| Data | De → Para | Quem decidiu | Motivo |
|---|---|---|---|
| <data real> | — → IDENTIFIED | coordenadora | registrado a partir do relatório de <instância> |

<!-- ===================== FIM DO MODELO DE FINDING ===================== -->
