# PLAN — <nome do projeto>

- **Criado em:** <data real>
- **Atualizado em:** <data real>

> As seções são atualizadas no lugar, exceto o **Diário**, que só recebe acréscimos (a entrada mais recente fica no fim).
> Critérios e decisões registrados aqui não mudam em silêncio: mudar exige registro em "Decisões" com o motivo.

## 1. Pedido e objetivo

- **Pedido literal:** <o que o usuário pediu, com formato, prazo e público>
- **Objetivo por trás:** <para que o resultado vai servir>
- **Definição de pronto:** <o que o usuário recebe e usa como está>
- **Restrições:** <o que não pode ser tocado, as ferramentas e os limites>
- **Fora de escopo:** <o que foi explicitamente deixado de fora>

## 2. Critérios de aceitação

<!-- Observáveis e verificáveis. "Funcionar" não é critério; "o teste X passa" é. -->

| ID | Critério | Como verificar | Status | Evidência |
|---|---|---|---|---|
| C1 | <critério> | <comando, checagem ou leitura> | PENDENTE | — |

Status: `PENDENTE` · `ATENDIDO` (verificado, com evidência) · `FALHOU`

No modo multiagente, `ATENDIDO` exige o `PASS` de um **revisor independente** (§6 do protocolo). A verificação da coordenadora ou do executor vale como evidência, mas o status fica `PENDENTE` até a revisão. Escreva na coluna Evidência: "conferido pela coordenadora; falta revisão independente".

## 3. Decisões e premissas

| ID | Decisão ou premissa | Por quê | Quem decidiu | Data | Reversível? |
|---|---|---|---|---|---|
| D1 | <ex.: "caindo" = receita, 3 meses contra 3 meses> | <motivo> | usuário / sessão | <data> | sim/não |

## 4. Etapas (micro-tarefas)

<!-- Cada etapa = uma micro-tarefa: UM resultado verificável, 1 a 3 arquivos permitidos, cabe num prompt de Execução e numa revisão. Mais de 3 arquivos ou duas checagens diferentes → divida.
     Ordene por dependência; "Paralelo?" = sim só se não depende de outra e não divide arquivos com ela. No modo multiagente, cada etapa vira uma frente F<n> no Ledger. A última etapa é sempre a verificação final. -->

<!-- Projeto com interface: agrupe as etapas em trilhas — B (backend: dados, regras, contrato da API, testes) antes de F (front). A trilha F começa por "Direção de arte → PRODUCT.md e DESIGN.md (tokens + catálogo de componentes)", e cada etapa de tela cita os componentes do DESIGN.md que usa. Na coluna Etapa, prefixe "B:" ou "F:". -->

| # | Etapa | Arquivos permitidos | Verificar | Depende de | Paralelo? | Status | Responsável | Evidência / onde |
|---|---|---|---|---|---|---|---|---|
| 1 | <etapa> | <arquivos> | <checagem> | — | — | PENDENTE | — | — |
| N | Verificação final contra os critérios da §2 | — | Todos os C* em ATENDIDO | todas | não | PENDENTE | revisor independente | — |

Status: `PENDENTE` · `EM_ANDAMENTO` · `FEITA` (não verificada) · `VERIFICADA` · `BLOQUEADA` (motivo em STATE.md)

## 5. Riscos

| Risco | Irreversível? | Mitigação |
|---|---|---|
| <risco> | sim/não | <mitigação> |

## 6. Entregas

<!-- Preencha na entrega (e atualize se houver entregas parciais). É o que o usuário lê para usar o resultado. -->

| Entrega | Onde está | Como usar / rodar | Verificado (evidência) | Não verificado / limitações |
|---|---|---|---|---|
| — | — | — | — | — |

## 7. Diário de sessões (só acrescenta)

### <data real> — S01

- **Feito:**
- **Verificado:**
- **Decidido:** <IDs de §3>
- **Ficou para a próxima:**
