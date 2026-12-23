---
name: multiagent-improvement
description: Protocolo de execução multiagente com melhoria iterativa. Subagentes levantam melhorias, a sessão coordenadora registra tudo no IMPROVEMENT_LEDGER.md e delega cada melhoria a uma instância de subagente diferente da que a levantou, com revisão independente antes de encerrar. Use quando o usuário pedir para "executar o protocolo multiagente", "rodar o ciclo de melhorias com subagentes" ou citar este arquivo.
---

# Protocolo Multiagente de Melhoria Iterativa

## 0. Acionamento

Todos os caminhos deste protocolo são relativos à **raiz do projeto**.

- A tarefa-alvo é a que o usuário descreveu na mensagem de acionamento (ou a tarefa inequívoca imediatamente anterior). Se não houver uma, **pergunte**; não escolha por suposição.
- Se `STATE.md` ou `IMPROVEMENT_LEDGER.md` já existirem, leia-os primeiro. Se houver uma execução com `Estado: EM_ANDAMENTO` ou `PAUSADA`, **retome-a pelo §0.1**: não reinicie etapas concluídas nem apague histórico.
- Arquivos usados por este protocolo:

| Arquivo | Papel | Modelo |
|---|---|---|
| `STATE.md` | Onde a execução está agora e qual é a próxima ação (reescrito a cada checkpoint) | `templates/state.md` |
| `PLAN.md` | Objetivo, critérios gerais de aceitação, decisões, etapas e diário de sessões | `templates/plan.md` |
| `IMPROVEMENT_LEDGER.md` | Execuções, atribuições e findings (só acrescenta) | `templates/ledger.md` |
| `templates/delegation-prompts.md` | Prompts de Execução, Discovery, Revisão e Revisão final, com o formato de relatório obrigatório | — |

Ler este arquivo não é executar o protocolo. Ele só foi executado quando há trabalho e evidências reais no Ledger.

### 0.1. Retomada em uma sessão nova

Uma sessão nova não tem memória da anterior. Tudo o que importa precisa estar em disco, e o que está em disco precisa ser conferido. Ao retomar:

1. **Data real** (`Get-Date` / `date`). Atribua à sessão o próximo número (`S<NN>`) e registre-o em `STATE.md` e em "Sessões que trabalharam" da execução.
2. **Leia, nesta ordem:** a saída de `python tools/checar_estado.py --resumo`; `STATE.md` inteiro; `PLAN.md` §1–§3 e as duas últimas entradas do Diário; o `Resumo` do Ledger e a seção da execução ativa (atribuições, log de iterações, perguntas e os findings que não estão em status terminal).
3. **Refaça a verificação dos mecanismos de delegação** (§2.4) e acrescente a linha desta sessão à tabela da execução. O que existia na sessão anterior pode não existir agora.
4. **Confira o disco contra a realidade.** Se o projeto usa git: `git status`, `git log --oneline -10`, `git worktree list`. Abra os arquivos citados em "Em andamento". Quando arquivo e realidade divergem, vale a realidade: corrija `STATE.md` e registre a divergência no Histórico dos itens afetados.
5. **Trate os itens órfãos.** IDs de instâncias de outra sessão estão mortos e não podem ser continuados. Para cada item:

| Status ao retomar | O que fazer |
|---|---|
| Frente `ATRIBUÍDA` sem relatório | Marque `ÓRFÃ`. Inspecione os arquivos ou o worktree e reatribua a uma instância nova com o aviso de retomada do prompt de Execução. |
| `IN_PROGRESS` sem relatório | `IN_PROGRESS → APPROVED` (motivo: "órfão da sessão S<NN>", onde S<NN> é a sessão que fez a atribuição, não a atual). Inspecione o que já está feito e delegue a uma instância nova, diferente do Autor, com o aviso de retomada. |
| `REVIEW_PENDING` sem revisão | Continua `REVIEW_PENDING`. Delegue a revisão a uma instância nova. A evidência declarada pode estar desatualizada, então o revisor confere o estado atual. |
| Revisão em andamento sem relatório | Descarte. Dispare uma revisão nova com outra instância. |
| Pergunta ao usuário sem resposta | Reapresente-a (uma pergunta só) antes de seguir com os itens que dependem dela. |
| `APPROVED` (ou outro status) cujo bloco já registra execução e revisão `PASS` | Status desatualizado, não trabalho pendente. Confira no código que a mudança está lá e rode a verificação barata; se bater, reconcilie para `VERIFIED` com uma linha no Histórico citando a revisão original. Não reexecute. Se não bater, trate como `APPROVED` comum. |
| Worktree com mudanças não integradas | Não apague nem integre às cegas. Registre em `STATE.md` → "Não confiar sem checar" e trate na revisão. |

6. **Confirme a fase e a iteração** pelo Log de iterações e pelos status dos findings, e não só pelo que `STATE.md` diz.
7. **Faça o checkpoint de retomada** (§3.2), conferindo item a item o checklist do passo 7 de `AGENTS.md`, e termine com `python tools/checar_estado.py` até sair `OK`. Os pontos em que os testes de retomada mais falharam:
   - reescrever `STATE.md` por inteiro, sem acrescentar uma seção "Checkpoint S<NN>";
   - usar um único valor no campo `Estado`;
   - tirar os órfãos tratados de "Em andamento";
   - registrar, em cada finding que mudou, o `Status` **e** a linha do Histórico;
   - acrescentar a sessão em "Sessões que trabalharam";
   - escrever a entrada no Diário de `PLAN.md`;
   - marcar como `ÓRFÃ` toda atribuição `ATRIBUÍDA` sem relatório, inclusive revisões que o `STATE.md` não cita;
   - nunca alterar linhas de histórico (veja a tabela "Muda no lugar / Só acrescenta" em `AGENTS.md`).
8. Diga ao usuário, em até 5 linhas: onde parou, o que confirmou, o que reabriu e qual é a próxima ação. Depois siga o fluxo da fase atual.

Se o contexto for compactado ou resumido no meio da execução, trate isso como uma retomada: refaça os passos 2, 4, 5, 6 e 7.

---

## 1. Regras rígidas (não negociáveis)

1. **Separação autor ≠ executor ≠ revisor.** Um finding nunca é implementado pela instância que o levantou, e nunca é revisado pela instância que o implementou. Não há exceção do tipo "se houver outro agente adequado": se não houver outro *tipo* de agente, abra uma **nova instância** do mesmo tipo.
2. **Independência = instância, não tipo.** Dois subagentes `general-purpose` são agentes diferentes se forem instâncias distintas, com contexto limpo. Portanto:
   - Registre no Ledger o **ID da instância** retornado pela ferramenta de delegação (ex.: o `agentId` do Agent), não apenas o tipo.
   - **Proibido** usar `SendMessage`/continuação para pedir ao autor de um finding que o implemente, ou ao executor que se revise.
   - **Proibido** usar `fork` (ou qualquer modo que herde o contexto da coordenadora) para executar ou revisar — o fork carrega o raciocínio do autor.
   - O prompt do executor e do revisor não inclui o raciocínio do autor além do texto do finding.
3. **A coordenadora é a única escritora do Ledger, de `STATE.md` e de `PLAN.md`.** Subagentes devolvem relatórios; a coordenadora transcreve. Subagentes não editam esses arquivos.
4. **Discovery não edita.** Agentes de levantamento só leem, inspecionam e executam comandos sem efeito colateral.
5. **Nada vira `VERIFIED` sem `PASS` documentado** de um revisor independente.
6. **Honestidade operacional.** Use apenas os mecanismos reais de delegação disponíveis. Não simule subagentes, resultados, testes ou evidências. Se não houver delegação disponível, registre a limitação, avise o usuário e **não** apresente autoavaliação como revisão independente.
7. **O objetivo original não muda em silêncio.** Mudança de escopo, arquitetura, segurança ou custo exige autorização do usuário (§5.3).
8. **Permissão negada não se repassa.** Se o harness ou o usuário negar uma ação a um subagente, a coordenadora não a delega a outra instância nem a executa por conta própria para contornar. Pergunte ao usuário e registre.
9. **Teste não manda no requisito.** Se fazer um teste passar exige mudar o comportamento que o usuário pediu (as decisões em `PLAN.md` §3), o teste é que está errado ou desatualizado. Corrija o teste, ou pergunte ao usuário.

---

## 2. Preparação

Siga as fases 1 a 4 da skill `planejar-tarefa` (ou `.claude/skills/1-Planejar tarefa/skills/planejar-tarefa/SKILL.md`), com estes acréscimos:

1. Entenda o objetivo e o resultado esperado. Registre-os em `PLAN.md` §1. Se o arquivo já existe, edite-o pontualmente, nunca o recrie. Só se não existe, crie-o a partir de `templates/plan.md`.
2. Inspecione o projeto; não presuma estrutura ou tecnologias não verificadas.
3. Defina **critérios gerais de aceitação** observáveis e registre-os em `PLAN.md` §2 (C1…Cn). É desses critérios que os revisores partem. Mudá-los depois exige uma entrada em `PLAN.md` §3 com o motivo.
4. Verifique quais tipos de agente e ferramentas de delegação existem de fato; registre-os na tabela "Mecanismos de delegação verificados" da execução.
5. Defina o **orçamento** da execução (padrão, se o usuário não disser outro):
   - Máximo de **3 iterações** de melhoria após a entrega inicial.
   - Exceder o orçamento exige autorização do usuário.
6. Ambiguidade que altera muito o escopo → pergunte antes. Decisão pequena e reversível → adote a mais conservadora e registre como premissa (em `PLAN.md` §3 e nas premissas da execução).
7. Reescreva `STATE.md` com `Modo: MULTIAGENTE` (ou crie-o a partir de `templates/state.md`, se ainda não existir) e faça o primeiro checkpoint.

---

## 3. Ledger

Antes de acionar qualquer subagente, verifique se `IMPROVEMENT_LEDGER.md` existe na raiz do projeto.

- **Se existe, abra e acrescente.** Uma execução nova é uma seção `## RUN-…` nova, colada no fim do arquivo, e o `Resumo` é atualizado. Nunca recrie o arquivo, nunca o substitua pelo template e nunca apague execuções antigas.
- **Só se não existe**, crie-o a partir de `templates/ledger.md`.

No Ledger, use apenas edições pontuais (trocar um campo, acrescentar uma linha ou um bloco), nunca uma regravação do arquivo inteiro.

- Uma seção por execução, com ID `RUN-AAAAMMDD-slug`.
- Um **bloco por finding** (não uma tabela larga), com ID global sequencial `IMP-001`, `IMP-002`…
- Datas e horas vêm de um comando real (`date` / `Get-Date`), nunca estimadas.
- Atualize durante o trabalho, não só no final. Nunca apague nem resuma execuções anteriores.
- **Exceção:** o bloco `Resumo` no topo do Ledger é um índice (execução ativa, fase, iteração, IDs por status, próximo ID livre). Ele é reescrito a cada checkpoint para que a retomada não precise ler o arquivo inteiro. O histórico abaixo dele nunca é editado para encurtar.
- Registre o ID da instância **assim que a ferramenta devolvê-lo**, antes mesmo do relatório. Se a sessão cair durante a delegação, a próxima sessão sabe que aquele item ficou órfão.

### 3.1. Máquina de estados (campo `Status`, único)

```
IDENTIFIED ──► APPROVED ──► IN_PROGRESS ──► REVIEW_PENDING ──► VERIFIED
     │             │                               │
     ├──► REJECTED  └──► DEFERRED                  └──► REOPENED ──► IN_PROGRESS
     └──► DEFERRED

Retomada de órfão (§0.1): IN_PROGRESS ──► APPROVED
```

| Status | Significado |
|---|---|
| `IDENTIFIED` | Registrado, ainda não triado. |
| `APPROVED` | Aprovado, com critérios de aceitação, aguardando executor. |
| `IN_PROGRESS` | Executor trabalhando. |
| `REVIEW_PENDING` | Executor entregou; ainda **não** validado. |
| `VERIFIED` | Revisor independente deu `PASS` com evidências. |
| `REOPENED` | Revisão deu `FAIL` ou `INCONCLUSIVE`; volta para um executor. |
| `REJECTED` | Não será feito; justificativa obrigatória. |
| `DEFERRED` | Válido, mas adiado; motivo e impacto obrigatórios. |

Cada transição recebe uma linha no `Histórico` do finding (data, de → para, quem decidiu, motivo).

A transição `IN_PROGRESS → APPROVED` só é usada na retomada de um item órfão (§0.1), com o motivo "órfão da sessão S<NN>", citando a sessão que fez a atribuição (a anterior), não a atual.

### 3.2. Checkpoints

Um checkpoint atualiza três coisas: o `Resumo` do Ledger, a seção da execução ativa e `STATE.md` (reescrito: fase, iteração, próxima ação, em andamento, pendências com o usuário, "não confiar sem checar"). Faça um checkpoint:

- antes de cada delegação (registrando a atribuição) e logo depois de cada relatório recebido;
- a cada transição de status, de fase ou de iteração;
- ao fazer uma pergunta ao usuário e ao receber a resposta;
- antes de qualquer operação longa ou arriscada;
- antes de encerrar ou pausar a sessão (§8).

O teste é: **uma sessão nova, lendo só `STATE.md`, sabe qual é a próxima ação concreta?** Se não sabe, o checkpoint está incompleto.

Todo checkpoint termina com `python tools/checar_estado.py`, que deve sair `OK`. O script confere a coerência entre os três arquivos, detecta histórico apagado e, quando sai OK, guarda em `.checkpoint/` a cópia de referência.

---

## 4. Fluxo

### Fase A — Entrega inicial

1. Decomponha a tarefa em **micro-tarefas** delegáveis e registre-as como etapas em `PLAN.md` §4, com os arquivos permitidos, a checagem e as dependências de cada uma. Cada micro-tarefa tem um resultado verificável, de 1 a 3 arquivos, é estimada em **até 15 minutos** de subagente e cabe num prompt de Execução e numa revisão. Cada uma vira uma frente `F<n>`.
2. Delegue usando o **prompt de Execução** de `templates/delegation-prompts.md`. Ele já carrega a disciplina da skill `executar-tarefa`: mudanças mínimas, nada de melhoria de carona e calcular em vez de estimar.
3. Paralelize frentes independentes. Para evitar conflito de edição:
   - Use isolamento por worktree (`isolation: "worktree"`) quando executores paralelos tocarem a mesma base; **ou**
   - Garanta **um executor por arquivo** de cada vez.
4. Registre no Ledger a atribuição (frente, tipo de agente, ID da instância, sessão, escopo, isolamento, estado e **hora de início**) e faça um checkpoint (§3.2).

### Timebox das micro-tarefas (vale para Execução, Discovery e Revisão)

Subagentes podem travar ou rodar por horas sem entregar. Por isso, toda delegação tem um **timebox de 15 minutos**.

1. **No subagente.** Todo prompt de `templates/delegation-prompts.md` traz o bloco de timebox: o subagente anota a hora de início e, ao passar de 15 minutos ou de cerca de 25 chamadas de ferramenta, para e devolve um **Relatório Parcial**. Essa camada funciona mesmo quando a delegação é bloqueante e a coordenadora não consegue interromper.
2. **Na coordenadora.** Se o harness permite rodar subagentes em segundo plano e pará-los (por exemplo, `Agent` em segundo plano e parada da tarefa no Claude Code), confira o tempo a cada checkpoint e **aborte** o que passar de **20 minutos** sem relatório. Nunca fique esperando indefinidamente.
3. **Ao receber um Relatório Parcial, ou ao abortar:**
   - marque a atribuição como `PARCIAL` ou `ABORTADA`, com a hora;
   - inspecione o que ficou no disco (diff, worktree) e registre em `STATE.md` → "Não confiar sem checar";
   - **quebre** a micro-tarefa em partes menores em `PLAN.md` §4 (ex.: etapa 3 → 3a e 3b), usando o "O que falta" e a "Divisão sugerida" do relatório. Se for um finding, ele volta a `APPROVED` com uma linha no Histórico;
   - delegue cada parte a uma instância nova, com o aviso de retomada.
   - exceção: se a tarefa já é pequena e o problema foi o executor (travou sem editar, deixou código quebrado), não a quebre. Reatribua o mesmo contrato a **outro** modelo ou harness dos que o usuário autorizou. Não insista pela terceira vez no mesmo executor;
   - exceção: se o código ficou pronto e só faltou a verificação (teste em sandbox, por exemplo), não quebre a tarefa. Mande o finding para `REVIEW_PENDING` e inclua a verificação que faltou no prompt do revisor.
4. **Limite de quebras.** Se a mesma tarefa estourar o timebox depois de **duas quebras**, pare e pergunte ao usuário, listando o que foi tentado. Pode haver um bloqueio que não se resolve dividindo.

Estados de uma atribuição: `ATRIBUÍDA` → `ENTREGUE` → `VERIFICADA` (revisão que pede ajuste: `DEVOLVIDA`; trabalho aceito sem revisão própria: `CONCLUÍDA`), ou `PARCIAL` / `ABORTADA` / `ÓRFÃ`, que levam a uma quebra ou reatribuição, e `SUBSTITUÍDA` quando outra atribuição assume a frente. A lista completa está em "Estados da tabela Atribuições", abaixo.

### Subagentes externos e conselheiro

O kit não prefere modelo nem harness. **O usuário escolhe** qual modelo faz cada papel (subagente executor, revisor, conselheiro) e pode trocar a cada sessão. Registre a escolha como decisão em `PLAN.md` §3 e a ferramenta usada em "Mecanismos de delegação verificados". Sem indicação, use instâncias novas do próprio harness.

**Subagente externo** é um modelo chamado por linha de comando. Cada chamada é uma instância nova, com contexto limpo, e conta como delegação real.

- **Chamada:** na raiz do projeto (ou no worktree da frente), em segundo plano, com corte rígido de tempo e stdin fechado:
  `timeout 1200 <cli do modelo escolhido> "<prompt completo>" < /dev/null`
  O `timeout` é a camada 2 do timebox: o processo morre aos 20 minutos, mesmo que o modelo trave. Saída 124 = `ABORTADA`. Sem o `< /dev/null`, algumas CLIs esperam entrada e saem sem responder.
- **Exemplos de CLI** (só ilustrativos; use a que o usuário indicar): `opencode run -m <provedor/modelo>`, `codex exec --sandbox <modo>`, `claude -p --model <modelo>`, `agy -p`.
- **ID da instância:** `<cli>:<modelo>:<hora de início>` (ou o ID que a ferramenta devolver). Registre-o na tabela Atribuições antes de esperar.
- **O prompt precisa ser autossuficiente.** O subagente não vê a conversa da coordenadora. Inclua objetivo, critério, arquivos permitidos, contexto mínimo (trechos ou caminhos exatos) e o formato do relatório. O prompt começa com "Você é um subagente", o que o faz ignorar a rotina de sessão do `AGENTS.md`.
- **Escopo que fecha.** Antes de disparar, passe por cada item do contrato e confirme que o arquivo que ele altera está na lista de permitidos, no texto do prompt **e** na permissão da ferramenta. Prompt reaproveitado de outra frente costuma trazer a lista antiga, e o subagente para no meio.
- **Regra que muda leva os testes junto.** Quando a tarefa muda um comportamento ou layout de propósito, procure antes os testes e documentos que afirmam a regra antiga e atualize-os na mesma frente. Só ajuste um teste que falhou depois de confirmar que ele cobra a regra antiga, e não que achou um defeito.
- **Snapshot antes de delegar.** Copie os arquivos permitidos **antes** de disparar o subagente (alguns terminam em segundos); só assim o diff mostra o que ele fez.
- **Cópia isolada.** Modelo externo trabalha numa cópia do projeto só com os arquivos versionados (ex.: `git archive`), sem banco, backups nem dados pessoais. A coordenadora integra o diff depois de conferi-lo.
- **Nota por entrega e troca de executor.** Registre de cada entrega o tempo, o resultado do teste oculto e o que a coordenadora precisou corrigir. Conta como falha: teste oculto vermelho, timebox estourado ou entrega fora do contrato. Na primeira falha de lógica, devolva uma vez com o erro exato e a causa; na segunda, ou depois de um estouro com código fora do contrato, passe a outro executor, começando da base limpa. Antes de trocar por estouro, veja se o pedido não é grande demais: reduzir o pedido costuma resolver mais que trocar o modelo.
- **Estados da tabela Atribuições:** `ATRIBUÍDA`, `ENTREGUE`, `DEVOLVIDA`, `CONCLUÍDA`, `VERIFICADA`, `PARCIAL`, `ABORTADA`, `SUBSTITUÍDA` e `ÓRFÃ`. O checador recusa outro valor.
- **Teste de aceitação escrito antes e não mostrado.** Escreva o teste a partir do contrato, guarde-o fora da cópia e rode-o depois de integrar. Ele revela o "pronto" que não funciona. O contrato, esse sim, vai completo no prompt.
- **Sinal de vida.** Na metade do timebox, veja se já há diff na cópia. Sem nenhuma edição, deixe o próximo executor preparado, mas antes de abortar olhe o registro da sessão da CLI, se houver: ele separa quem travou de quem está lento, relendo arquivos ou batendo em permissão negada.
- **Nunca confie no relatório sozinho.** Modelos podem errar o formato, estimar horas, declarar o que não fizeram ou "consertar" um erro de tipo escondendo um bug. Confira o diff (`git diff`, comparação com o snapshot) e rode a checagem da micro-tarefa antes de marcar `ENTREGUE`. Arquivo alterado fora dos permitidos → reverta essa parte e registre.
- **Teste antes do primeiro uso.** Com um modelo, CLI ou roteador novo, faça uma chamada curta, sem edição: ler um arquivo, rodar a checagem do projeto e copiar a última linha real da saída. Se ele disser que veio vazia, não está recebendo os resultados das ferramentas: use outro executor ou confira tudo pelo diff.
- **Permissão e custo.** Libere por chamada só as ferramentas e os comandos necessários; nunca use a opção que pula todas as permissões. Numa chamada não interativa ninguém aprova na hora: o que não foi liberado é negado. Libere a forma exata de cada comando em todos os shells que a CLI oferece e escreva essa mesma forma no prompt, porque compostos como `cd pasta && comando` costumam ser barrados. Se a CLI gasta saldo ou créditos do usuário, ou pode usar os dados para treino, peça o OK antes.
- **Compare com a mesma régua.** Ao experimentar executores, registre em "Mecanismos de delegação verificados" o tempo, se a entrega veio completa e quanto ajuste exigiu. Uma tarefa só não define um modelo: o mesmo executor pode ir bem numa rodada e falhar na seguinte.
- **Modelo indisponível** (cota esgotada, 429, timeouts repetidos): avise o usuário e use o modelo alternativo que ele indicar, ou instâncias do próprio harness. Registre a troca em "Mecanismos de delegação verificados".

**Receita da cópia isolada** (bash; adapte nomes e a CLI). Guarde os scripts numa pasta de trabalho fora do projeto e registre o caminho em `PLAN.md` §3, porque pasta temporária some.

```bash
# 1. Cópia: só o versionado mais o novo que não é dado pessoal; sem banco, backups, estado nem o teste oculto.
{ git ls-files; git ls-files -o --exclude-standard; } | grep -vE '<dados pessoais|backups|banco|STATE.md|PLAN.md|IMPROVEMENT_LEDGER.md|teste-oculto>' > lista.txt
D=<pasta-de-trabalho>/<frente>          # uma pasta NOVA por frente; reaproveitar traz histórico velho
mkdir -p "$D" && tar -cf - -T lista.txt | tar -xf - -C "$D"
cp -r node_modules "$D"/ 2>/dev/null    # ou o equivalente da stack, para a checagem rodar
(cd "$D" && git init -q && git add -A && git -c user.name=x -c user.email=x@x commit -qm base)
# 2. Chamada: em segundo plano, com tempo-limite, stdin fechado e só o arquivo permitido liberado.
(cd "$D" && timeout 600 <cli> <libera só arquivo e checagem> -p "$(cat prompt.txt)" < /dev/null > ../saida.txt 2>&1; echo "exit=$?")
# 3. Conferência: o que mudou e se é só o permitido.
(cd "$D" && git status --short && git diff HEAD --stat)
# 4. Integração: patch contra a base da cópia, aplicado no projeto; depois checagem, teste oculto e suíte.
(cd "$D" && git diff HEAD -- <pastas do código>) > frente.patch
git apply --ignore-whitespace frente.patch
```

Duas partes no mesmo executor (ex.: tela e CSS) rodam **em sequência na mesma cópia**, uma por pedido; o patch final compara com a base (`git diff HEAD` antes de qualquer commit intermediário, ou com o primeiro commit da cópia nova). Teste oculto que precisa de base de dados roda numa pasta temporária própria, nunca no banco do projeto.

O **conselheiro** é opcional e chamado **só para opinar**, em momentos definidos:

- revisar o plano e a quebra em micro-tarefas (fim do §2), antes da Fase A;
- desempatar uma triagem difícil (Fase C) ou uma divergência entre executor e revisor;
- quando a mesma tarefa estourou o timebox duas vezes, antes de perguntar ao usuário;
- opcionalmente, na revisão final integrada (§6), como segunda opinião.

Chamada: como a de um subagente externo, em modo somente leitura quando a CLI permitir, com `timeout 600`, usando o prompt de Conselheiro de `templates/delegation-prompts.md`. O conselheiro não edita arquivos e não conta como revisor independente de finding. A opinião dele vai para o Log de iterações; a decisão continua com a coordenadora.

### Fase B — Discovery

Depois da entrega inicial (e após cada iteração), acione **subagentes de Discovery** com o **prompt de Discovery**:

- Somente leitura. Cada um avalia um recorte (ex.: corretude, testes, segurança, aderência aos critérios) e devolve **até 3 findings** no formato obrigatório.
- A partir da iteração 2, o Discovery avalia **apenas o delta** da iteração anterior, não o projeto inteiro.
- Nenhum finding = declaração explícita "nenhum finding acionável", com o que foi avaliado.

Findings também chegam, como subproduto, dos relatórios de executores e revisores. Todos passam pela mesma triagem.

### Fase C — Triagem (coordenadora)

Para cada finding:

1. Descarte duplicata (cite o ID existente) ou finding vago sem local, motivo e resultado verificável → `REJECTED`.
2. Avalie impacto, risco, esforço e relação com o escopo; defina `Priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
3. Aplique a **regra de convergência** (§5.1).
4. Se aprovado, escreva **critérios de aceitação** verificáveis. O executor não pode redefini-los.
5. Registre decisão e justificativa.

### Fase D — Execução das melhorias

1. Para cada finding `APPROVED`, escolha uma instância **nova** (§1.1–1.2). Registre `Autor` e `Executor` com IDs diferentes; se coincidirem, a delegação é inválida.
2. Agrupe findings relacionados no mesmo executor quando isso não prejudicar a rastreabilidade; os IDs continuam individuais.
3. O executor recebe: texto do finding, critérios, arquivos permitidos e limites. Devolve o relatório de Execução.
4. A coordenadora move os findings para `REVIEW_PENDING` e registra a evidência **declarada** (ainda não validada).
5. **Antes de cada delegação**, guarde uma cópia dos arquivos permitidos (snapshot fora do projeto). Quando o relatório voltar, compare o diff com o snapshot: só os arquivos permitidos mudaram, e o que mudou bate com o relatório. Um diff fora do escopo invalida a entrega.

### Fase E — Revisão independente

Em etapa de front (trilha F), o revisor confere a tela renderizada contra o `DESIGN.md` (tokens, catálogo de componentes, tamanhos e estados), e não só o código. Sem navegador ou screenshot disponível, registre essa limitação como "não verificado".

1. Acione um revisor (instância nova, diferente do executor e, se possível, do autor) com o **prompt de Revisão**. O revisor verifica conforme o tipo de resultado, como no Passo 1 da skill `verificar-e-entregar`.
2. **Ordem anti-viés:** o revisor recebe primeiro o finding, os critérios e o diff ou os arquivos (etapa 1, cega). Ele forma a sua conclusão inspecionando e testando por conta própria. Só depois recebe a evidência declarada pelo executor e compara (etapa 2, enviada à mesma instância revisora). Se a ferramenta não permitir continuar a instância, registre no Ledger que a ordem foi parcial.
3. Resultado por finding:
   - `PASS` → `VERIFIED`.
   - `FAIL` ou `INCONCLUSIVE` → `REOPENED`, com motivo preciso. Volta para a Fase D: a correção pode ficar com o mesmo executor (nunca com o autor do finding), e a nova revisão é feita por uma instância diferente desse executor. Para `CRITICAL`, use um segundo revisor quando possível.
4. O revisor pode devolver até 3 findings novos, que entram na Fase C.
5. **Parecer não é ordem.** Antes de corrigir, a coordenadora confirma cada achado: reproduza-o com um teste que falha, ou compare-o com o contrato. Achado que contraria o contrato ou não se reproduz é descartado, com o motivo no Histórico. O mesmo vale para os ajustes da própria coordenadora: se o teste já passa sem o ajuste, desfaça-o.

### Fase F — Próxima iteração ou encerramento

Volte à Fase B se ainda houver, dentro do orçamento, algum finding `APPROVED` ou `REOPENED`, ou um finding novo que passe pela regra de convergência. Caso contrário, vá para o §6.

---

## 5. Convergência e autorização

### 5.1. Regra de convergência

- **Iteração 1:** podem ser aprovados findings de qualquer prioridade dentro do escopo.
- **Iteração 2 em diante:** só `CRITICAL` e `HIGH` são aprovados; `MEDIUM` e `LOW` viram `DEFERRED` com o motivo "convergência".
- Finding sobre algo fora do delta da iteração → `DEFERRED`, salvo se for `CRITICAL`.
- Preferência subjetiva sem critério verificável → `REJECTED`.

### 5.2. Orçamento

Ao atingir o orçamento (§2.5) com itens ainda abertos, pare e pergunte ao usuário se deve continuar, listando os pendentes. Não ultrapasse o orçamento sem resposta.

### 5.3. O que exige o usuário

A coordenadora aprova sozinha o que estiver **dentro do escopo e for reversível**. Mudanças de escopo, arquitetura, segurança, dependências novas ou custo relevante vão para o usuário em **uma única pergunta por iteração**, reunindo todos os itens, e não em interrupções avulsas.

---

## 6. Encerramento

Só encerre quando **todas** as condições forem verdadeiras:

1. Os critérios gerais de aceitação foram verificados por um revisor independente.
2. Nenhum finding está em `APPROVED`, `IN_PROGRESS`, `REVIEW_PENDING` ou `REOPENED`.
3. Todo finding executado está `VERIFIED`, ou o usuário autorizou explicitamente encerrar com ele em aberto (registrado).
4. Todo `REJECTED`/`DEFERRED` tem justificativa e impacto.
5. Uma **revisão final da entrega integrada** (não só de mudanças isoladas) foi feita por instância independente, com o prompt de Revisão final integrada, e não trouxe finding novo que passe pela regra de convergência.
6. O Ledger está coerente: Autor, Executor e Revisor registrados com IDs, sem coincidências proibidas.

Ausência de sugestões não prova qualidade; o que encerra é a verificação dos critérios.

Marque a execução como `Estado: CONCLUÍDA` (ou `CONCLUÍDA_COM_DEFERRED`) e registre a hora de término. Depois:

- marque os critérios em `PLAN.md` §2 como `ATENDIDO`, com a evidência do revisor, e preencha `PLAN.md` §6 Entregas;
- reescreva `STATE.md` com `Estado: CONCLUÍDO`, os itens `DEFERRED` como próximos passos possíveis e a "Próxima ação" como "nenhuma; aguardando o usuário";
- acrescente uma entrada ao Diário de `PLAN.md`.

---

## 7. Relatório final ao usuário

Seja curto e separe **feito**, **validado** e **não validado**:

- Resultado da tarefa e onde estão os entregáveis.
- Subagentes acionados (quantidade, por papel) e iterações feitas.
- Findings: total, `VERIFIED`, `REJECTED`, `DEFERRED` (com os motivos relevantes).
- Resultado da revisão final integrada e testes executados.
- Limitações e riscos remanescentes.
- Caminhos de `IMPROVEMENT_LEDGER.md`, `PLAN.md` e `STATE.md`.

Não declare sucesso sem evidência.

---

## 8. Pausa ou fim de sessão no meio da execução

Quando a sessão vai acabar e a execução não terminou (o usuário encerra, o orçamento acaba, você espera uma resposta ou o contexto está perto do limite):

1. **Não deixe delegação "no ar" sem registro.** Se um subagente ainda não devolveu o relatório, registre a atribuição como pendente, com o ID e a hora. A próxima sessão vai tratá-la como órfã (§0.1).
2. **Feche o que já voltou.** Transcreva no Ledger todo relatório recebido, com as transições de status correspondentes.
3. **Faça o checkpoint completo** (§3.2):
   - execução com `Estado: PAUSADA` (ou mantida `EM_ANDAMENTO`, se outra sessão continua logo);
   - `STATE.md` com a próxima ação concreta, o que está em andamento (com arquivos, worktree e branch), a pergunta pendente e o que não foi verificado.
4. **Acrescente uma entrada ao Diário** de `PLAN.md`: o que foi feito, verificado e decidido, e o que ficou para a próxima.
5. **Diga ao usuário**, em uma linha, que o estado foi salvo e qual é a próxima ação quando ele retomar.
