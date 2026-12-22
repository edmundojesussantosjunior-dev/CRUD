# PLAN — Revisão geral independente nº 2 (Codex caça gaps pós-IMP-038)

- **Modo:** `review` (claudex-loop, skill `codex-review`) — somente revisão read-only de plano+código. Nenhuma construção autorizada nesta invocação.
- **Host/coordenador:** sessão atual (OpenCode; mapeado `--host claude` no runner, como na rodada anterior registrada em `PLAN-REVIEW-LOG.md`). **Revisor:** Codex CLI, sessão fresh, read-only.
- **Rodadas:** máx. **4** (pedido explícito do usuário). Modelo/effort: sem pin (config do CLI; runner registra o efetivo quando legível; nada de fallback silencioso).

## Objetivo

Levantamento independente de **gaps materiais novos** no sistema cadastro-pessoas (`C:\CRUD`, HEAD `09b947f`) — não re-verificar o que já foi provado, e sim caçar classes de defeito entre fluxos/arquivos que revisões por fatia tendem a não enxergar (foi assim que a rodada nº 1 achou a corrida do ViaCEP e o rascunho silencioso, IMP-029).

## Baseline já verificado (não reabrir sem evidência nova)

- IMP-001…038 VERIFIED no `IMPROVEMENT_LEDGER.md`: CRUD completo, ViaCEP com token anti-corrida, rascunho com aviso único por episódio, restauração com proveniência, auditoria em timeline, suíte Playwright **52/52** (`tests/smoke/`, sandbox TEMP porta 3935), typecheck/build 0.
- IMP-032/033: efeitos vanilla do dono (`public/efeitos/aviso.js`, `abas-pasta.js`) integrados por API; IMP-034 Geist auto-hospedada + cores derivadas; IMP-035 slot de erro sempre montado; IMP-036 pré-condição CEP+número e grids comprimidos; IMP-037 cabeçalho da auditoria; IMP-038 `aria-invalid="false"` explícito, `autocomplete` por token, `font-size-adjust`, região de avisos nomeada.
- Runtime CDP já validou teclado/foco/modais/rascunho/desfazer a 320px (Tier 1, 11/11) e cenários R1/R2 (7/7).

## Pendências conhecidas (avaliar severidade; priorizar gaps novos)

- Backup automático do `database.sqlite` ainda pendente (Tier 0 parcial: git existe, backup não).
- Testes `node:test` da API ainda não escritos (Tier 3); hoje a rede de regressão é a suíte Playwright.
- Migrações de primitiva (`<details>`, `<dialog>`, `popover`) adiadas por decisão registrada (IMP-038) — não tratar como defeito novo sem evidência de dano concreto.
- LOWs aceitos: placeholder "Selecione" truncado na UF a 5ch; pré-condição do Buscar CEP por comprimento; erro de 2 linhas em campo comum desloca a linha pela 2ª linha.

## Escopo sugerido de inspeção (não exaustivo)

1. **Servidor** (`server/index.ts` e afins): validação de payloads além do cliente, atomicidade de criar/editar/excluir/restaurar, FK/cascata, binding, vazamento de internals, limites com payloads malformados/parciais, integridade do CPF no servidor.
2. **Integração React × vanilla** (`App.tsx` com `aviso.js`/`abas-pasta.js`): ciclos de vida (scripts carregados no fim do body × mount React), duplicação de listeners/inicializações, foco ao dispensar toast com ação, divergências foco sintético (LOW do IMP-033) em fluxos reais.
3. **Estado/rascunho/multi-abas:** races entre abas no `localStorage`, debounce × quota, restauração de rascunho malformado, `beforeunload` em fluxos de desfazer.
4. **ViaCEP:** token anti-corrida × pré-condição CEP+número (IMP-036) × fallback manual; respostas parciais/HTTP não-200/timeout.
5. **Acessibilidade residual:** semântica dos accordions aninhados, `aria-describedby` com slot sempre montado (IMP-035) × `aria-invalid=false` (IMP-038), ordem DOM × visual nos grids comprimidos, contraste dos tokens derivados (`color-mix`).
6. **Dados/operação/testes:** crescimento da auditoria × renderização sem limite, harness de teste (sandbox copia o DB real — risco de escrita fora do sandbox?), `dist` gerado × fontes, scripts de start.

## Critérios de aceite desta revisão

- Findings estruturados: id, severidade, path, evidência (trecho/comportamento), correção sugerida. Zero findings é válido se sustentado pela cobertura declarada.
- `coverage` declara o que foi realmente inspecionado; `limitations`, o resto (revisão estática, sem executar prova).
- Veredito APPROVED / REVISE / BLOCKED pelo protocolo do runner; aprovação vale só p/ o SHA-256 exato deste plano.

## Não-objetivos

- Sem edição de código, commit, servidor ou escrita no banco nesta rodada (revisor read-only).
- Finding não vira código: o host arbitra cada um com evidência e propõe IMPs ao dono. Sem build sem nova autorização.

## Verificação pelo host (pós-revisão)

- `result.json` do runner válido e turno completo; se APPROVED, `check` do runner contra este plano.
- Hash SHA-256 do `database.sqlite` real inalterado antes/depois; typecheck/build apenas se o plano os exigir como prova (revisor não os executa).

## Riscos/limitações

- Revisão estática do plano+código; runtime já coberto por CDP/suíte nas rodadas anteriores.
- CLI/modelo efetivo do revisor registrados pelo runner quando disponíveis; modelo não resolvido é reportado como não resolvido.

---

## Adendo — Arbitragem da rodada 1 (host, 2026-12-15)

- **REV-001 (high, PUT com IDs repetidos entre tabelas): REJEITADO com evidência.** Mapas nascem de filhos ativos da própria pessoa (`server/db.ts:200-210`, `PersonId = ? AND IsDeleted = 0`); PUT rejeita ID fora do mapa da própria tabela antes dos diffs (`server/index.ts:320-325`); UPDATEs são de tabela fixa (`Contacts` :202 × `Addresses` :221) dentro de transação. Endurecimento opcional (`PersonId` no WHERE) registrado como nota, não como defeito.
- **REV-002 (medium, rascunho sem base): ACEITO PARCIAL → LOW.** `loadFormDraft` saneia só formato; filho obsoleto no rascunho vira 400 transacional seguro no salvar ("não encontrado para esta pessoa") em vez de validação na restauração. Não é silencioso: toast com "Descartar rascunho" no restore (`App.tsx:759-764`). Candidato a IMP futuro: validar IDs de filhos do rascunho contra `initial` na restauração (modo edição) e descartar/avisar o que estiver obsoleto.
- **Rodada 2:** reavaliar este plano arbitrado + confirmar as disposições; findings novos seguem o mesmo protocolo (id/severidade/path/evidência/fix; teto de 4 rodadas; sem implementação sem autorização do dono).

## Adendo — Arbitragem da rodada 2 (host, 2026-12-15)

- **REV2-001 (medium, auditoria sem paginação): fato confirmado, DEFERRED por decisão de produto.** `GET /api/audit` ilimitado (`server/index.ts:388`) × `PRODUCT.md:100` "sem busca/filtro/paginação" (CP-08/IMP-027f) — paginar exige emenda do dono, não correção silenciosa. Gatilho de revisão: >~20 mil linhas em `AuditLogs` ou abertura da Auditoria >~2 s medidos. Nenhuma passagem do plano afirmava o contrário; sem mudança de comportamento.
- **Rodada 3:** confirmar esta disposição; reportar só findings novos com evidência concreta.

---

# Plano atual — S01 (2026-12-18), formato do kit de prompts

> Acrescentado em 2026-12-18. O conteúdo acima (revisão nº 2 de 2026-12-15) fica como histórico. A partir daqui, este projeto segue `AGENTS.md`.

## 1. Pedido e objetivo

- **Pedido:** continuar o projeto pelos novos prompts, com subagente Haiku (esforço baixo).
- **Objetivo desta etapa:** recuperar um estado confiável (Ledger restaurado, código compilando, suíte verde) antes de retomar o IMP-042.
- **Restrições:** não commitar sem pedido; não apagar os arquivos soltos sem pedido; não escrever no `database.sqlite` real.

## 2. Critérios

| ID | Critério | Como verificar | Status | Evidência |
|---|---|---|---|---|
| C1 | O código compila | `npm run typecheck` sai 0 | ATENDIDO | conferido pela coordenadora (2026-12-18 15:09: typecheck 0, build 0); falta revisão independente |
| C2 | A suíte de regressão passa | `npm run test:smoke` | ATENDIDO | — |
| C3 | O Ledger tem o histórico completo | `IMP-001…042` presentes; checador OK | PENDENTE | — |

## 3. Decisões e premissas

- **D1:** Ledger restaurado do commit `045593b`; bloco sobrescrito renumerado como IMP-042 (IDENTIFIED, entrega não verificada).
- **D3:** completar o código sem commit da onda 2 (decisão do dono, 2026-12-18), em vez de voltar ao commit.
- **D2:** coordenadora = Claude; subagente executor = Haiku via `Agent` (esforço baixo), timebox de 15 min.
- **D7 (usuário, 2026-12-19):** desenvolvimento pelo claude-omni e pelo opencode, em terminal; revisão de código pelo Codex; testes de tela pelo Haiku em esforço médio (`Agent`), com o Playwright. Vale no lugar da D2 para esses casos.
- **D8 (usuário, 2026-12-21):** kit de origem: `C:\Prompts`. O aprendizado entra primeiro no kit deste projeto e, no fechamento, vai para a origem.
- **D9 (2026-12-21, usuário):** próximas evoluções: Grupos de pessoas e Central de pendências, em duas frentes de três terminais (banco, servidor e tela). Executores por sorteio, com nota por entrega; nota ruim troca de terminal. Codex fica acima, como revisor. gemini e agy não funcionam. Commit e push seguem com a coordenadora e com OK a cada vez.
- **D10 (2026-12-21, usuário):** a terceira evolução, depois destas, é o acompanhamento de contatos (follow-up): registros com status, datas de retorno e visual kanban. Vai exigir emenda ao PRODUCT.md, que deixa atendimentos fora do escopo.
- **D11 (2026-12-21, usuário):** acompanhamento com quatro colunas fixas (A fazer, Em andamento, Aguardando retorno, Concluído); cartão muda de coluna por botão "Mover para…" e por arrastar com o mouse; aparece num quadro (aba nova) e numa seção da ficha da pessoa. Não entra em Pendências.
- **D12 (premissas da coordenadora, S05):** sem ordem manual dentro da coluna (ordena por data de retorno, sem data no fim, depois pela última mudança); Concluído mostra os 50 mais recentes; cada coluna traz no máximo 100 cartões e o total; atrasado = data de retorno antes de hoje e coluna diferente de Concluído; excluir é reversível com Desfazer; tudo auditado com a pessoa do cartão.
- **D13 (usuário, 2026-12-21 S06):** busca na Auditoria aprovada (F14): filtra a "História por pessoa" por nome ou CPF na própria tela, sem acento e sem pontuação; o resto da Auditoria não muda. Toasts de 8 s ficam como estão (decisão anterior do usuário no PRODUCT.md); "chips de estado" fica fora por falta de definição.

- **D14 (usuário, 2026-12-21 S07, grill-me):** próxima frente = qualidade da base, **estendendo a aba Pendências** (sem aba nova). Tipos novos no modelo existente (um item por pessoa, Fingerprint = valor repetido, `IgnoredPending` para "não é problema"): duplicata por e-mail, duplicata por nome+data, sem contato, sem endereço, dado suspeito. Mantidos: telefone repetido, sem e-mail (exclui quem não tem contato nenhum), importado pendente (sem prazo). Ações: Fundir (toda duplicata; abre a ficha com a fusão pré-escolhida), Abrir ficha, Criar acompanhamento ("A fazer"), Ignorar. Cálculo na hora, meta < 1 s com 100 mil pessoas. Local, nada corrigido sozinho. Ignorar e voltar a mostrar passam a gravar na Auditoria (usuário, S07: "incluindo a auditoria do ignorar").
- **D15 (usuário, 2026-12-22 S08, grill-me):** próxima frente = **saída de dados: exportar a lista de Pessoas em CSV**. Três arquivos no layout do modelo de importação (pessoas; contatos; endereços das pessoas filtradas), cada um com um botão num menu "Exportar CSV" na barra da lista, que mostra antes quantas pessoas vão sair. Exporta todos os resultados do filtro atual (a busca; não só a página), sem as excluídas, gerado no servidor. Separador `;` com BOM (abre no Excel brasileiro; a importação detecta o separador). Nome `pessoas_AAAA-MM-DD_HHMM.csv` (idem `contatos_`, `enderecos_`). Data dd/mm/aaaa; CPF com máscara. Célula que começa com `=`, `+`, `-` ou `@` sai com `'` na frente (anti-fórmula), e a importação passa a tirar esse `'` (não tira hoje; conferido). Cada exportação grava na Auditoria (tipo, quantidade, filtro). Fora: impressão e relatório. Grupo não é filtro da lista hoje (só a busca).
- **D16 (usuário, 2026-12-22 S09, grill-me):** frente = **conforto**, em duas entregas. (1) **Principal:** no máximo um contato e um endereço principal por pessoa, marcados na ficha (marcar um desmarca o outro); o primeiro cadastrado vira principal sozinho, inclusive na base existente, e se o principal sai o próximo assume (nunca fica pessoa sem principal tendo contatos). A lista ganha as colunas "Contato" (principal) e "Cidade" (do endereço principal); no celular, uma linha a mais no cartão; na ficha, o principal aparece primeiro. Marcar fica na Auditoria como atualização ("Principal: sim/não"). CSV de contatos e de endereços ganha a coluna final opcional `principal` (`sim` ou vazio); sem ela vale a regra do primeiro. Na fusão ficam os principais da pessoa mantida. Busca continua por nome e CPF; CSV de pessoas sem colunas novas. (2) **Modo escuro:** segue `prefers-color-scheme` e tem um seletor no cabeçalho (Sistema, Claro, Escuro) guardado no navegador; é uma segunda versão dos mesmos tokens, definida no `DESIGN.md` antes do código, com contraste AA medido em todas as telas; cobre as cinco abas, formulários, modais e toasts (impressão, quando vier, sempre clara).

## 4. Etapas (micro-tarefas)

| # | Etapa | Arquivos permitidos | Verificar | Depende de | Paralelo? | Status | Responsável | Evidência / onde |
|---|---|---|---|---|---|---|---|---|
| 1 | Corrigir o erro de sintaxe que quebra o typecheck | `client/src/App.tsx` | `npm run typecheck` sai 0 | — | não | FEITA | F1 · haiku · acf8f321bbb3f9c58 | TS1128 corrigido (App.tsx:2441); restam 22 erros independentes → aguarda decisão |
| 1b | Exportar tipos de anexo/aniversário (F2) | `client/src/lib/types.ts` | sem erros em api.ts | 1 | sim | VERIFICADA | F2 · haiku · a3a9bf4ec7c156c77 | — |
| 1c | Mover 4 funções do servidor para db.ts (F3) | `server/db.ts`, `server/import.ts`, `server/index.ts` | `tsc` servidor exit 0 | 1 | sim | VERIFICADA | F3 · haiku · ad49f8e627e029c92 | — |
| 1d | Corrigir tipos do ImportWizard (F4) | `client/src/App.tsx` | sem erros em App.tsx | 1 | sim | FEITA | F4 · haiku · a09889fc719a25908 | — |
| 1e | Corrigir sintaxe do spec (F5) | `tests/smoke/adversarial.spec.ts` | `playwright test --list` sem erro | — | sim | VERIFICADA | F5 · haiku · a6b07e5b90d265772 | — |
| 1f | IMP-043: merge nos updaters de endereço | `client/src/App.tsx` | grep + typecheck 0 | — | sim | FEITA | haiku · afa0c559a8069574f | — |
| 1g | Restaurar acentos do spec (F6, F6b) | `tests/smoke/adversarial.spec.ts` | 0 U+FFFD; linhas iguais ao HEAD | — | não | VERIFICADA | haiku · a700b532a9b6056e6 / a336385eedb6522dd | — |
| 2 | Rodar a suíte e triar falhas | — | `npm run test:smoke` | 1 | não | FEITA | coordenadora | 2026-12-18 15:33: 57/62; 5 falhas → IMP-044…047 |
| 2a | IMP-044 regressão da importação | `client/src/App.tsx` | teste 18 passa | 2 | sim | EM_ANDAMENTO | haiku · adac419db95560aae | — |
| 2b | IMP-047 testes de fusão | `tests/smoke/adversarial.spec.ts` | 21a/21 executam | 2 | sim | EM_ANDAMENTO | haiku · a52830c7088af6135 | — |
| 2c | IMP-045 UI de aniversários | `client/src/App.tsx` | teste 19 passa | 2a | não | PENDENTE | — | — |
| 2d | IMP-046 UI de anexos | `client/src/App.tsx` | teste 20 passa | 2c | não | PENDENTE | — | — |
| 4a | Módulo de leitura por stream (`nextPending`, `markImported`) | `server/import-stream.ts` (novo) | script de checagem com `*_stress.csv`: 1º pendente, contatos/endereços do CPF, memória < 150 MB | — | sim | FEITA | haiku · aeb255b90aa0f14a7 | 2026-12-18 15:48: RSS 103 MB; 0,5–0,7 s por chamada; typecheck 0 (conferido) |
| 4b | Rotas: upload cru, próximo, confirmar | `server/index.ts` | typecheck + chamadas com curl no sandbox | 4a, D6 | sim | FEITA | — | — |
| 4c | Assistente: upload cru + grade editável de 1 CPF | `client/src/App.tsx`, `client/src/lib/api.ts` | typecheck + teste manual `--headed` | D6 | sim | FEITA | — | — |
| 4d | Reescrever o teste 18 para o fluxo por CPF | `tests/smoke/adversarial.spec.ts` | teste 18 passa | 4c | não | FEITA | — | — |
| 3 | Verificação final contra C1–C3 | — | todos ATENDIDO | 1, 2 | não | PENDENTE | revisor independente | — |

## 5. Riscos

| Risco | Irreversível? | Mitigação |
|---|---|---|
| ~1.860 linhas sem commit de origem não auditada | não | não descartar; revisar antes de commitar |

## 6. Entregas

| Entrega | Onde está | Como usar / rodar | Verificado (evidência) | Não verificado / limitações |
|---|---|---|---|---|
| — | — | — | — | — |

## 7. Diário de sessões (só acrescenta)

### 2026-12-18 — S01

- **Feito:** kit instalado; Ledger restaurado do git (estava sobrescrito: 128 KB → 1,9 KB) com backup em `backups/`; bloco órfão virou IMP-042; STATE.md criado.
- **Verificado:** `npm run typecheck` falha em `App.tsx(2536)` TS1128; o código declarado no bloco sobrescrito não existe.
- **Decidido:** D1, D2.
- **Ficou para a próxima:** etapa 1 delegada ao Haiku.

### 2026-12-18 — S01 (checkpoint 15:04)

- **Feito:** F1 delegada ao Haiku (esforço baixo, 23 s, 8 chamadas): removido `};` duplicado em App.tsx:2441.
- **Verificado:** pela coordenadora — diff de 1 linha; TS1128 sumiu; `tsc` cliente 17 erros, servidor 5 (independentes).
- **Decidido:** nada; pergunta ao dono sobre o código sem commit da onda 2.
- **Ficou para a próxima:** conforme a resposta, quebrar os 22 erros em micro-tarefas ou voltar ao commit `045593b`.

### S01 — 2026-12-18 16:59 (fechamento parcial)

- Feito e verificado (revisão independente): importação por CPF por stream (IMP-042, contrato D5/D6), seções de aniversários (IMP-045) e anexos (IMP-046), correções IMP-043, 047–050, 052, 053; C1 e C2 ATENDIDO; suíte 62/62; base de stress: servidor ~93 MB, ~350 ms por registro.
- Decidido: D5 (fluxo por CPF), D6 (contrato HTTP), D7 (manter pastas de sessão), D4 (sobras de teste excluídas, backup em `backups/`). IMP-044 (lote) e IMP-051 (limpeza) rejeitados.
- Pendente: IMP-054 (rename após 'finish' no Windows), IMP-055 (baixo); `adversarial_clean.ts` fora da suíte não atualizado; nada commitado.

### 2026-12-18 18:10 — S01 (encerramento do dia)
- Merge fast-forward da branch na `master` e push. IMP-018–025 reconciliados para VERIFIED (já executados e aprovados em 15/12). IMP-002/017 revistos: seguem adiados.
- Raiz organizada: `dados-exemplo/` (CSVs; stress em `stress/`), `scripts/` (antigos em `antigos/`), `logs/antigos/`; `.gitignore` ampliado; teste de stress aponta para `dados-exemplo/stress/`.
- Kit: checador só ignora célula inteira `<...>`; protocolo com snapshot antes de delegar, permissão negada não se repassa, teste não manda no requisito, reconciliação de status desatualizado.
- Verificação: build 0; smoke 61/62 (teste 12 oscilou; repetido 3/3 passed); banco real com SHA intacto.
- Pendente: teste com modelo gratuito amanhã; reenvio das skills em plugin é com o usuário.

### 2026-12-18 18:25 — S01 (fechamento da sessão)
- **Feito depois do encerramento anterior:** conselheiro Codex revisou a onda de 18/12 e recomendou não encerrar sem tratar concorrência → IMP-056 (fila por sessão na importação) executado, revisado (PASS com ressalva corrigida: guarda para cliente que desiste na fila) e enviado (3cbaf02). Skills do kit atualizadas e copiadas para `.claude/skills/` deste projeto.
- **Aprendizados:**
  1. Correção que faz teste passar desfazendo o requisito é regressão (IMP-044): o teste obedece ao pedido do usuário, não o contrário.
  2. Status registrado pode mentir: IMP-018–025 estavam APPROVED mas já executados e aprovados; conferir o código antes de refazer.
  3. Snapshot antes de delegar e diff ao voltar pegaram escopo e evidência sem custo extra.
  4. Revisor com teste prático (sandbox, erro forçado, requisições paralelas) achou defeitos que a leitura não acha (IMP-054 item 3, IMP-056 item 3).
  5. Conselheiro externo na revisão final viu o risco transversal (concorrência) que as revisões por item não viram.
  6. Haiku em esforço baixo entrega bem micro-tarefas de 1–2 arquivos com contrato claro; estoura o timebox quando o prompt junta código e teste prático — o teste vai para o revisor.
  7. Permissão negada (acesso a pasta, commit com dados pessoais) se resolve perguntando ao usuário ou fazendo a versão segura, nunca repassando.
  8. O `gh` desta sessão não enxerga o login do terminal do usuário (AppData isolado): comandos de PR rodam no terminal dele.
- **O que esperar da próxima sessão:** começar pela rotina de início (`python tools/checar_estado.py --resumo`); não há finding aberto além de IMP-002/017 (adiados, sem falha atual). Primeira ação: repetir o teste de subagente com modelo gratuito (cota renova). Possíveis frentes, só com pedido: CSV com campo multilinha entre aspas (limitação do D5), custo por CPF proporcional ao arquivo em bases muito grandes, e o teste 12 que oscilou uma vez.
- **Não versionado de propósito:** `dados-exemplo/` (dados pessoais), `scripts/`, `logs/`, `importacoes/`.

### 2026-12-18 19:22 — S01 (trilha front: importação e refino visual)
- IMP-057: tela de importação no catálogo (Remover em danger-ghost com aria-label; grade `.import-grid` com estilo). IMP-058: refino visual pela linguagem do toast (raios 8/12/14px, três sombras suaves, sem faixas grossas em caixas arredondadas, botões 8×16px, botão do campo de arquivo no desenho do sistema); DESIGN.md atualizado; Geist registrada como exceção intencional do hook.
- Kit: planejar-tarefa com trilhas B (backend) e F (front, começando pela direção de arte), template do PLAN com prefixos B:/F:, revisão de front contra o DESIGN.md.
- Aprendizado: a revisão visual por subagente precisa de screenshots dentro do projeto (o app bloqueia leitura fora das pastas da sessão); o prompt do revisor não pode proibir o próprio sandbox de teste.
- Verificação: typecheck 0, build 0, smoke 62 passed, SHA do banco OK; conferência visual pela coordenadora.

### 2026-12-18 19:25 — S01 (fechamento final)
- Sessão encerrada; tudo na `master` (último commit da trilha front: 4ba21db). Kit: verificar-e-entregar orienta screenshots dentro do projeto (`.revisao/`, ignorada pelo git) para revisão visual por subagente.
- Próxima sessão (S02): rotina de início; depois o teste de subagente com modelo gratuito. Sem findings abertos além de IMP-002/017 (adiados).

### 2026-12-19 15:00 — S01 (revisão do PRODUCT.md, `impeccable init`)
- Feito: `PRODUCT.md` emendado com o uso confirmado (pessoal, bases grandes de CSV), a importação por CPF no lugar do lote, anexos e aniversários entregues, fusão com tela futura, e o visual apontando para o `DESIGN.md`.
- Corrigido: o `STATE.md` fechado em 2026-12-18 tinha seções antigas (typecheck, 1.860 linhas sem commit); reescrito por inteiro.
- Pendente com o usuário: ViaCEP automático ao sair do campo CEP na importação × regra "somente por clique".
- Não verificado: nenhum teste rodado (só documentação mudou).

### 2026-12-19 15:06 — S01 (CEP só por clique na importação)
- Decidido pelo usuário: na importação, o ViaCEP só é consultado por clique, como no formulário.
- Feito: botão "Buscar CEP" por endereço no lugar da busca ao sair do campo; CEP inválido e falha da busca avisam; Confirmar e Pular esperam a busca terminar. Grade de endereços ajustada (botões empilhados; em tela estreita rola a grade, não a página).
- Verificado: typecheck 0, build 0, suíte 62 passed (teste 18 ampliado: sair do campo não consulta, clicar consulta uma vez), banco real intacto, capturas em 1024 e 375 px.
- Não verificado: sem revisão independente; ViaCEP real não consultado (resposta simulada no teste).

### 2026-12-19 15:19 — S01 (revisão do IMP-059)
- REV-S01i (haiku): requisito confirmado na prática; achado médio corrigido (campos que a busca preenche ficam travados enquanto ela roda).
- Verificado: teste 18 falha com a busca automática reintroduzida e passa com a correção; typecheck 0; suíte 62 passed; banco real intacto.
- Não verificado: ViaCEP real; a correção não teve segunda revisão.

### 2026-12-19 15:32 — S02 (teste de modelo gratuito como subagente)
- Início: última sessão conferida no git (6c9a0ed, árvore limpa); nada órfão.
- Decidido (premissa, pode ser revista pelo usuário): na fusão, os vínculos passam para a pessoa mantida; par repetido ou vínculo entre as duas é excluído com origem Merge; os anexos passam com o arquivo.
- Delegado ao openrouter/free (opencode, esforço médio), em cópias sem dados pessoais: G1 (IMP-060, servidor) e G2 (IMP-061, tela). Testes de aceitação 22 e 23 escritos pela coordenadora, sem mostrar ao executor.
- **2026-12-19 16:02 · S02 (continuação):** fusão de pessoas (IMP-060/061, openrouter/free) e importação (IMP-062, 063 e 065, claude-omni) integradas; rota e tela dos órfãos feitas pela coordenadora; suíte 65 passed; SHA do banco real OK. Decisão da coordenadora: na fusão, se as duas pessoas têm vínculo com a mesma terceira, vale o da mantida. Pendente: revisão independente de IMP-061 e IMP-065, IMP-064 (baixa) e commit.
- **2026-12-19 16:18 · S02 (revisão):** REV-S02a (claude-omni, código) sem achado válido; REV-S02b (Haiku com Playwright) achou o foco perdido na fusão, corrigido; IMP-061 e IMP-065 VERIFIED; suíte 65 passed; SHA do banco real OK. Falta o commit.
- **2026-12-19 16:59 · S02 (revisão do Codex):** REV-S02c achou 2 defeitos reais em IMP-065 (fila da sessão e CPF vazio); O4 e O5 (claude-omni) falharam sem editar nada, G3 (opencode) resolveu; suíte 65 passed; SHA OK. Falta o commit.
- **2026-12-19 17:00 · S02:** commit autorizado pelo usuário; `dados-exemplo/` e `scripts/` ficam fora de propósito; sem push.
- **2026-12-19 17:16 · S02 (IMP-064):** vínculo com pessoa ainda excluída passa para a cascata dela e volta com ela; G4 (opencode) e teste 25; Codex sem achado válido; suíte 66 passed; SHA OK. Falta o commit.
- **2026-12-19 17:17 · S02:** commit e push do IMP-064 autorizados pelo usuário.
- **2026-12-19 17:27 · S02 (front):** critique do Impeccable com dois avaliadores isolados: 23/40 (21/40 em 2026-12-14), 30 achados (6 P1, 14 P2, 10 P3), sem mudança de código. A importação concentra os mais graves. Falta o usuário escolher o escopo.
- **2026-12-19 17:30 · S02 (front):** usuário escolheu "tudo, em ondas". Onda 1 (6 graves) delegada em 3 frentes, com os testes 26 a 28 escritos antes.
- **2026-12-19 17:42 · S02 (executores):** usuário pediu testar freebuff, Kilo e Qoder só nesta rodada, no lugar do claude-omni.
- **2026-12-19 17:54 · S02 (onda 1):** integrada com código do Qoder (importação, lista e avisos) e da coordenadora sobre o opencode (anexos e fusão). Comparação na mesma tarefa: Qoder 80 s, freebuff 4 min 12 s e Kilo (modelo gratuito automático) 4 min 50 s passaram no teste 27; opencode 15 min, incompleto; claude-omni, nenhuma edição.
- **2026-12-19 17:58 · S02 (decisão do usuário):** "Qoder e freebuff por enquanto" desenvolvem as ondas 2 e 3; revisão segue com o Codex e telas com o Haiku.
- **2026-12-19 18:00 · S02 (onda 2):** 4 frentes delegadas (IMP-069 a 072), com os testes 29 a 32 escritos antes.
- **2026-12-19 18:02 · S02 (telas da onda 1):** Haiku conferiu 1440, 600, 390 e 320 px: sem defeito real. O "aviso cortado à direita" era medição no meio da animação; parado, ele cabe nas três larguras medidas. Falta a suíte completa para fechar IMP-066 a 068.
- **2026-12-19 18:06 · S02 (onda 2, integração parcial):** importação, ficha e servidor integrados; testes 29, 31 e 32 passam. Ajuste meu: com uma linha nova em aberto, o foco vai para ela, porque o botão Adicionar fica desabilitado. Testes 18 e stress adaptados aos textos novos. Falta a Auditoria (W2B).
- **2026-12-19 18:08 · S02 (onda 2, revisão):** Codex achou 1 defeito médio na importação (erro de contato e endereço só no topo); corrigido e coberto pelo teste 29. A Auditoria passou do freebuff para o Qoder, porque o freebuff pediu para gastar 3 horas do saldo do usuário e não confirmei.
- **2026-12-19 18:11 · S02 (onda 2, Auditoria):** integrada; teste 30 passa; achado do Codex descartado com motivo. Suíte completa em andamento.
- **2026-12-19 18:13 · S02 (suíte das ondas 1 e 2):** 72 de 73. O teste 31 falhou por coincidência de dados: a busca também casa dígitos do CPF (PRODUCT.md), e os nomes de teste tinham o mesmo número dos CPFs. Gerador corrigido; suíte refeita em seguida. Telas da onda 2 com o Haiku.
- **2026-12-19 19:53 · S02 (onda 3):** suíte refeita: 72 de 73. O teste 6 revelou defeito antigo (IMP-075: o foco no primeiro erro roubava a digitação), reproduzido em teste e corrigido. Onda 3 delegada ao Qoder (IMP-073 e IMP-074), com os testes 33 e 34 escritos antes. F14 fora, à espera do usuário.
- **2026-12-19 19:58 · S02 (onda 3, integração):** fusão pela Conferência e acabamento integrados; testes 29, 33 e 34 passam; Codex sem defeitos na fusão. Suíte completa em andamento.
- **2026-12-19 20:01 · S02 (fim das três ondas):** suíte completa 75 de 75; IMP-066 a 075 VERIFIED. Depois dela só mudou o CSS da coluna de idade, conferido no teste 34, no smoke e em captura. Sem commit. Próximo: refazer o critique do Impeccable.
- **2026-12-19 20:09 · S02 (critique 2, parte A):** 26/40 (antes 23/40), 40 achados, 2 P1 na importação, confirmados no código e anteriores às ondas (IMP-076 e IMP-077). Falta a parte B e a síntese.
- **2026-12-19 20:20 · S02 (critique 2, fim):** 26/40 (antes 23/40). Dos 30 achados antigos, 28 corrigidos, F1 em parte, F14 com o usuário. Medições em 7 telas e 3 larguras sem defeito; a parte B estourou o tempo e foi completada e corrigida pela coordenadora. Sem commit. Próximo: IMP-076 e IMP-077, com o OK do usuário.
- **2026-12-19 20:32 · S02 (importação):** IMP-076 (data do CSV visível) e IMP-077 (arquivo trocado recusado) corrigidos pelo Qoder, revisados pelo Codex e VERIFIED; testes 35 e 36; suíte completa 77 de 77. Sem commit. Próximo: OK do commit.
- **2026-12-19 20:38 · S02 (commit):** o usuário autorizou commit e push das três ondas do front e da correção da importação (IMP-066 a 077). Conferir com `git log`.
- **2026-12-19 21:09 — S02 (seis achados da crítica 2):** IMP-078 a 083 VERIFIED (CEP, tipo de contato, vínculo, busca, atalho da Auditoria, total de pessoas); testes 37 a 42; suíte completa 83 de 83; Codex: 1 defeito real na correção do opencode, corrigido. Na primeira suíte, o teste 39 falhou porque o gerador de CPF dos testes repetia números a partir do 100º: gerador corrigido. Executores: Qoder 3 min 22 s e 50 s, sem ajuste; opencode 7 min 39 s, com ajuste; claude-omni estourou 18 min sem entregar. Sem commit. Próximo: OK do commit.
- **2026-12-19 22:02 — S02 (commit):** o usuário autorizou commit e push de IMP-078 a 083. Conferir com `git log`.
- **2026-12-19 23:32 — S02 (fechamento):** IMP-056 a 083 no GitHub (`6935156`); suíte completa 83 de 83. Aprendizados levados ao kit: cópia isolada, teste de aceitação não mostrado ao executor, sinal de vida e troca de executor, custo e permissões, confirmar o achado do revisor antes de corrigir, testar resposta rápida e lenta, dados de teste sem repetição. Para a próxima: achados restantes da crítica 2, F14 e freebuff com o usuário.
- **2026-12-19 23:46 — S02 (commit do fechamento):** o usuário autorizou commit e push dos registros e do kit atualizado. Conferir com `git log`.
- **2026-12-21 10:40 — S03 (vínculo e overdrive):** IMP-084 (alinhamento da linha de vínculo) e IMP-085 (transição "descer na estação", direção escolhida pelo usuário) VERIFIED; testes 43 e 44; suíte 87 de 87; Codex com 4 achados, 3 tratados. Teste 12 deixou de oscilar por erro de medição. Sem commit. Próximo: OK do commit.

### S03 — 2026-12-21 10:40

- **Feito:** IMP-084 e IMP-085.
- **Verificado:** suíte 87 de 87, typecheck 0, build 0, telas em 1440 e 390.
- **Decidido:** o usuário escolheu a direção "Descer na estação".
- **Ficou para a próxima:** OK do commit; achados restantes da crítica 2.
- **Commit (2026-12-21 15:32):** o usuário autorizou commit e push de IMP-084 e IMP-085. Conferir com `git log`.
- **Onda da crítica 2 (2026-12-21 15:39):** o usuário aprovou os 7 achados do uso diário e os 16 médios (IMP-086 a 094), com o claude-omni incluído. A39 e A40 ficam fora até ele decidir. Cinco frentes em paralelo (R1 a R5).
- **Onda da crítica 2 concluída (2026-12-21 16:00):** IMP-086 a 094 em VERIFIED, suíte 95/95, Codex sem achados, sem commit. O claude-omni fez o servidor em 12 min. A demora teve três causas: resposta lenta do modelo gratuito (uma levou cerca de 6 min), leituras que ele tomou por vazias e repetiu, e comandos barrados pela permissão (`cd … && npm run …`), que ele relatou como aprovados.
- **Diagnóstico do claude-omni (2026-12-21 16:05):** o registro da sessão mostra as saídas das ferramentas chegando completas ao Claude Code, mas os modelos que o OmniRoute escolheu (`nemotron-3.5-super-vl:free` e `agnes-2.5-flash`) as tratam como vazias. A permissão dos comandos foi corrigida e eles rodam; tirar o estilo Proactive não mudou nada. Suspeita, não confirmada: o OmniRoute perde ou resume os resultados.
- **A39 e A40 concluídos (2026-12-21 16:19):** o usuário aprovou as duas. Salvar aceita linhas válidas sem Confirmar (IMP-096) e as restaurações vêm antes da História (IMP-095); PRODUCT.md e DESIGN.md emendados. Suíte 97/97, Codex sem achados, sem commit.
- **Seis achados baixos concluídos (2026-12-21 16:33):** A19, A22, A23, A25, A28 e A37 (IMP-097). Com isso, a crítica 2 não tem mais achado aprovado pendente (F14 não foi aprovado). Aprendizado para o kit: conferir se os arquivos permitidos do prompt cobrem todos os itens do contrato. Sem commit.
- **Fechamento da S03 (2026-12-21 16:34):** IMP-095 a 097 no GitHub (`6fd737f` e `61c08d2`); crítica 2 encerrada. Kit deste projeto evoluído com duas regras no §4 do protocolo ("Escopo que fecha" e "Regra que muda leva os testes junto") e um lembrete no prompt de Execução. **Falta levar as duas a `C:\Prompts`:** o modo automático bloqueou a comparação das pastas. Próxima sessão: levar o kit, commit do fechamento e decisão do F14.
- **Kit levado à origem (2026-12-21 16:35):** com o OK do usuário, as duas regras e o lembrete foram para `C:\Prompts`; antes não havia diferença além delas, e agora os kits estão iguais. O fechamento da S03 segue sem commit.

### S04 — 2026-12-21 16:50

- **Feito:** sete terminais testados com a mesma tarefa mínima: Qoder 18 s, freellmapi 17 s, qwen 25 s, opencode 29 s, freebuff 31 s, Kilo 40 s e claude-omni 91 s; todos acertaram a edição, e o claude-omni declarou que a saída do comando veio vazia. Base de integração em `arena/int` com os encaixes prontos; seis frentes sorteadas.
- **Verificado (2026-12-21 17:42):** Grupos e Pendências no C:\crud; suíte 106/106; base real intacta (SHA). Placar: freebuff, Kilo e claude-omni certos na primeira; Qoder fez as duas telas (175 s e 99 s); opencode acertou o banco na segunda (937 s + 345 s); freellmapi e qwen estouraram 18 min na tela de Pendências e foram trocados. Das seis falhas de tela da primeira rodada, cinco eram dos meus testes ou da minha integração (abas em 320 px).
- **Ficou para a próxima:** commit com OK do usuário; terceira evolução (acompanhamento com kanban, D10); no fechamento, revisar as três skills e incluir `tools/` e `.claude/skills/` na evolução do kit (pedido do usuário).
- **Aprendizado (usuário, S04):** as falhas de freellmapi, qwen e opencode pedem tarefas menores e mais específicas. Evidência: a tela de Pendências (pedido de 6,7 mil caracteres, 8 regras de tela) derrubou dois terminais por tempo, e o único defeito do opencode foi numa das 9 regras do banco. Para o kit: uma tela vira duas micro-tarefas (lista e ações; estados e foco), cada pedido com no máximo uns 5 requisitos verificáveis, e modelo lento recebe o menor pedaço.
- **Crítica do Impeccable e última rodada (2026-12-21 18:10):** commit db9a048 enviado. Crítica em duas avaliações isoladas (Sonnet: 24/40, 18 findings; Haiku: detector 0 no código, 1 aviso de easing no navegador). Sete correções de um parágrafo cada (~800 caracteres, limite 10 min), do pior para o melhor placar: qwen 44 s (certo, mas repetiu o bloco), freellmapi 40 s, opencode 142 s, claude-omni 114 s, Kilo 60 s, Qoder 38 s (plural de 1 errado) e freebuff estourou 690 s sem mudar nada (feito pela coordenadora). Com pedidos pequenos, os que falharam antes acertaram. Suíte 106/106. Ficaram fora: seleção entre páginas (contrato), aba cortada a 375 px (faixa rola), CPF quebrando a 375 px, toasts de 8 s, ação em lote em Grupos, chips de estado.
- **Fechamento S04 (2026-12-21 18:28):** commit c2ee5ea com as correções da crítica. Kit evoluído no crud e levado a C:\Prompts (origem conferida antes: só diferia no fim de linha): micro-tarefa com poucos requisitos e pedido curto (AGENTS.md); nota por entrega, regra de troca e estados válidos das Atribuições (protocolo e templates/ledger.md); nota de tamanho de prompt (delegation-prompts.md); as três skills com contrato antes e etapa pequena, regra que muda leva os testes, pronto pelo teste e olhar a evidência antes de culpar; checador passa a recusar Estado inválido nas Atribuições (testado com um valor inventado); `tools/` e `.claude/skills/` entram explicitamente na evolução do kit.
- **Ficou para a próxima:** terceira evolução (acompanhamento de contatos com kanban, D10, exige emenda ao PRODUCT.md); sobras da crítica (CPF a 375 px, toasts de 8 s, lote em Grupos, chips de estado).

### S07 — 2026-12-21

- **Abertura (2026-12-21 20:49):** continuação direta da S06 na mesma conversa; fechamento da S06 enviado (5a0cacb). Grill-me da próxima frente → D14; plano na §9.
- **Disparo (2026-12-21 20:52):** auditoria do ignorar incluída (Q-g, Q7). Teste oculto `q-banco.mts` conferido falhando (15 de 17) no código atual. Tipos do cliente e limite da chave nas rotas feitos pela coordenadora. Q-a → Qoder, Q-d → Kilo, em cópias.
- **Entrega IMP-103 (2026-12-21 21:07):** os oito tipos na aba Pendências, Fundir com a outra pessoa já escolhida, Criar acompanhamento, Ignorar auditado e legível na Auditoria. Qoder 52/40/20 s, Kilo 198 s, todos aprovados de primeira; dois erros de teste da coordenadora (G contava auditoria de antes; 79 corria com a lista carregando). Codex: 2 de 6 achados procediam. Suíte 119/119. Barra de oito botões empilhada a 375 px funciona, mas ocupa a primeira tela inteira no celular (melhoria possível: lista de seleção).
- **Lista de tipos no celular (2026-12-21 21:24):** até 560 px os oito botões viram uma lista de seleção (teste 80). Qoder fez o `<select>` em 25 s mas não o CSS; completei.
- **Kit (2026-12-21 22:08):** skill de verificar ganhou "Todos os arquivos pedidos mudaram?" (entrega com um só dos dois arquivos; seletor por rótulo casando com o grupo de botões), no crud e no C:\Prompts.
- **Fechamento S07 (2026-12-21 22:09):** entregues e enviados IMP-103 (b1595b9) e a lista de tipos no celular (fea3bcb); suíte 120/120; banco real intacto. Kit (crud e C:\Prompts, iguais): planejar ganhou "procure o que já existe antes de propor"; verificar ganhou "todos os arquivos pedidos mudaram?". Placar: Qoder 4 de 5 de primeira (a quinta sem o CSS), Kilo 1 de 1; Codex 2 de 6 achados úteis. Fica para a próxima: nenhuma pendência de código; sem teste o desfazer da importação com arquivo bloqueado; causa do 6b não confirmada.

### S08 — 2026-12-21

- **Abertura (2026-12-21 22:19):** continuação na mesma conversa. Pedido do usuário: (1) fechar os dois pontos sem verificação, (2) crítica do Impeccable em Pendências, (3) grill-me da próxima frente entre saída de dados e conforto; operação (atalho e backup agendado) retirada. Achado: a "Próxima ação" do STATE estava parada desde a S06 por um padrão errado nos scripts de checkpoint; STATE reescrito.
- **Pontos sem verificação (2026-12-21 22:26):** teste 81 prova o desfazer da importação com `pessoas.csv` só leitura (contraprova sem o desfazer: a pessoa fica gravada). A primeira contraprova passou por engano: eu chamava `npm run build:server`, script que não existe, com a saída descartada, e o servidor não era recompilado. 6b: a versão antiga falhou 1 em 50 com `page.goto: net::ERR_ABORTED` (aviso de sair da página), a nova 50/50; causa confirmada. Primeira rodada enganada pelo filtro `6b.`, que também pegava o 16b.
- **Crítica de Pendências (2026-12-21 22:28):** duas avaliações isoladas (A design, B detector/navegador com Haiku). 25/40; veredito: genérica para o sistema (sem trilho/estações). 16 achados (3 P1: item sem a linguagem de metrô, lote antes da lista sem confirmação, Fundir só com a primeira pessoa). Corrigido na leitura: o detalhe já cita os nomes das outras pessoas, então F3 vale só para escolher quando há 3+. Detector: 0 no código (só regex), 1 aviso de easing antigo na URL, que abre em Pessoas.
- **Ajustes da crítica (IMP-104, 2026-12-21 22:36):** lote depois da lista com concordância, CPF sem quebra, seleção com borda de 2px, tipos zerados discretos (teste 82). Qoder fez de novo só o .tsx e não o .css; devolvido uma vez. Aprendizado: com este executor, um arquivo por pedido. Teste 83 (aba ativa visível) passou antes da mudança: achado descartado. Suíte 122/122.
- **Grill-me (2026-12-22 14:37):** próxima frente = exportar a lista em CSV (D15; plano na §10). Corrigido na conferência: a importação não tira o `'` anti-fórmula; entrou como micro-tarefa E3. O filtro da lista é só a busca (não há filtro por grupo).
- **Exportar CSV (D15, 2026-12-22 14:56):** E1 (export-csv.ts, 8/8 oculto), E3 (importação tira o `'`, 3/3), E2 (rota + auditoria, teste 83), E4 (menu + Auditoria, teste 84), todos pelo Qoder em 24–60 s e na primeira tentativa (um arquivo por pedido). Eu ajustei o painel do menu (suspenso, ancorado no botão; links sem sublinhado) depois de ver os prints a 1280 e 375 px; a Auditoria mostra a exportação num cartão "Exportação" com o capítulo "Lista exportada". Suíte 124/124; banco real intacto. Aprendizado: o servidor de teste usa uma cópia do `dist` feita no prepare; depois de um build, prepare de novo antes de olhar a tela.
- **Fechamento (2026-12-22 15:05):** S08 entregou teste 81 (desfazer da importação), causa do 6b, crítica de Pendências (25/40) e IMP-104, e a frente D15 (exportar CSV) com commits fc14bc4 e 0fea02e. Suíte 124/124. Kit (crud e C:\Prompts, skill verificar): contraprova que passa por build que não rodou; um arquivo por pedido quando o executor repete o esquecimento. Próxima sessão: escolher a próxima frente (conforto: contato/endereço principal, modo escuro; ou impressão/relatório) ou os achados maiores da crítica (trilho de metrô nos itens, ignorar todas de um tipo).

### S09 — 2026-12-22

- **Abertura (2026-12-22 15:11):** continuação na mesma conversa, depois do fechamento da S08 (f656410). Git em sincronia, sem mudanças de código pendentes; suíte 124/124 na S08. Grill-me da frente conforto → D16; plano na §11.
- **Principal (D16 parte 1, 2026-12-22 17:45):** P1–P6 pelo Qoder, todos de primeira (19–63 s, um arquivo por pedido). A coordenadora corrigiu três coisas que os testes ou a medição mostraram: preenchimento da base O(n²) sem índice (>120 s com 100 mil pessoas → 361 ms com GROUP BY + índice por pessoa); invólucro que deixava o GET da ficha sem isPrimary (o campo foi para contactToApi/addressToApi); criação que ganhava capítulo "Atualização" na Auditoria (withPrimary: pessoa nova já entra com a marca; smoke 8 pegou). Testes 85–88; suíte 128/128; banco real intacto. Aprendizado: migração que roda em toda inicialização precisa de medição com base grande antes de integrar.
- **Modo escuro (D16 parte 2, 2026-12-22 19:00):** paleta escura no DESIGN.md (tabela de tokens com contraste medido; menor par: borda 3,3:1) antes do código; M2 em duas partes (cores soltas viraram tokens sem mudar o claro; depois os valores escuros por prefers-color-scheme e [data-theme]); M3 seletor Sistema/Claro/Escuro no cabeçalho, guardado no navegador, mais script no index.html contra o clarão. Testes 89 (tema e CSS só com tokens fora da faixa do topo) e 90 (seletor). Suíte 130/130; banco intacto. Impressão: não existe tela de impressão hoje, nada a fazer.
- **Fechamento S09 (2026-12-22 19:15):** D16 entregue em b95ce09 e a93cd7a. Kit evoluído (crud e C:\Prompts, idênticos): executar-tarefa ganhou "o que roda em toda inicialização se mede com base grande" e "refatore sem mudar, depois mude"; verificar-e-entregar ganhou "medida de tela com folga". Checador sem regra nova. Próxima: frente a escolher com o usuário.

### S10 — 2026-12-22

- **Retomada (2026-12-22 16:15):** mesma conversa da S09; nada órfão. Correção: os horários de 17:25 a 19:15 registrados na S09 (Ledger p6–m3, Diário e STATE) foram estimados; o relógio real marcava 16:07 no início da S10. As linhas antigas ficam como estão.
- **Banco real:** cópia feita antes; servidor subido uma vez; migração aplicada; 2 pessoas, ambas com contato e cidade principais. Playwright: lista e duas fichas, claro e escuro, sem erro de console. Achado: o botão Principal marcado não tem diferença visual (só aria-pressed).
- **Haiku (h1):** tentar quebrar o sistema numa cópia de teste, a pedido do usuário.
- **Plano do usuário concluído (2026-12-22 17:20):** (1) Principal marcado ganhou destaque visual (fundo, borda de 2 px, negrito e ✓; teste 91). Haiku h1: nenhum achado alto; API aceita < e > em rua/cidade/contato/informações, sem XSS porque nenhuma tela insere HTML cru (registrado, não corrigido). (2) Impressão da ficha: botão "Imprimir ficha" na edição, @media print com tema claro forçado, sem controles, seções fechadas abertas, campos como texto, sem transição nem anel de foco (teste 92; PDF A4 de 3 páginas conferido). (3) Trilho de metrô nos itens de Pendências (teste 93). Suíte 133/133; banco real intacto depois da migração.
- **Correções antes do commit (2026-12-22 16:32, lido do relógio):** correção de horário: 16:35, 17:00 e 17:20 escritos acima na S10 foram estimados (o relógio marcava 16:31). A API passou a recusar "<" e ">" em logradouro, número, complemento, bairro, cidade, contato Outro, observação do vínculo e informações adicionais (antes, só o nome); banco real conferido só por leitura, sem nenhum registro afetado; importação usa a mesma validação. Teste 94. Rascunho ao recarregar: não é defeito (volta ao reabrir Nova pessoa, com aviso e Descartar); o Haiku olhou cedo demais. Suíte 134/134.
- **Fechamento S10:** kit evoluído (crud e C:\Prompts): AGENTS.md ganhou "todo horário escrito vem do relógio no momento de escrever" (erro repetido na S09 e na S10); verificar-e-entregar ganhou "achado de testador exploratório se reproduz antes de corrigir". Checador sem regra nova (horário estimado não se confere no arquivo).
- **Fechamento final S10 (2026-12-22 17:50, lido do relógio):** a pedido do usuário, o kit foi conferido contra o fluxo real antes de um novo teste e ganhou três peças (commit 38c3250, igual ao C:\Prompts): receita da cópia isolada no protocolo, prompt de testador exploratório nos templates, verificação visual e suíte paralela na skill de verificação. Nenhum aprendizado novo além desses. Próximo: o usuário vai testar o kit num projeto novo; o crud fica parado sem pendências.

## 8. Plano S05: acompanhamento de contatos (follow-up com kanban)

**Pedido (usuário, 2026-12-21):** "a tela de agenda de contatos pode trabalhar com formato de followup, inserindo registros com status, marcando datas de retornos e visual kanban". Decisões D10 a D12.

**Pronto quando:** dá para criar um acompanhamento para uma pessoa (título, observação, data de retorno), vê-lo no quadro na coluna certa, movê-lo por botão e por arrasto, ver os atrasados destacados, editar, excluir com Desfazer e ver os acompanhamentos da pessoa na ficha; tudo auditado, exportado e com a suíte verde.

**Critérios:**
- A1 Quadro com 4 colunas e contagem; cartão com nome, título, data de retorno e selo "Atrasado" (não só por cor). → teste de tela.
- A2 Criar e editar com validação (título 1–120, observação até 1000, data válida ou vazia). → testes de banco e de tela.
- A3 Mover por botão e por arrasto chamam a mesma função; Desfazer volta à coluna anterior. → teste de tela.
- A4 Seção "Acompanhamentos" na ficha lista os da pessoa e cria um novo já ligado a ela. → teste de tela.
- A5 Auditoria (tabela Followups, personId do cartão), exportação, fusão leva os cartões ao sobrevivente. → testes de API.
- A6 20 mil pessoas e 5 mil cartões: quadro carrega em menos de 1 s; 320 px sem rolagem lateral (colunas empilham). → medição e teste 320.

**Contrato (vai inteiro e só o pedaço necessário em cada prompt):**
- Tabela `Followups(Id, PersonId → Persons, Title, Notes, Status 'todo'|'doing'|'waiting'|'done', DueDate AAAA-MM-DD ou NULL, CreatedAt, UpdatedAt, DoneAt, IsDeleted)`; índices em (Status, IsDeleted, DueDate) e (PersonId).
- `server/followups-db.ts`: `initFollowups()`, `createFollowup(personId, title, notes, dueDate, status='todo')`, `updateFollowup(id, title, notes, dueDate)`, `moveFollowup(id, status)` → devolve o status anterior, `deleteFollowup(id)`, `restoreFollowup(id)`, `listBoard(search)` → `{columns: [{status, total, items}]}`, `listByPerson(personId)`, `moveFollowupsToPerson(loserId, survivorId, operationId, createdAt)`. Erros: 400 "Informe o título.", "O título aceita até 120 caracteres.", "A observação aceita até 1000 caracteres.", "Data de retorno inválida.", "Situação inválida."; 404 "Acompanhamento não encontrado." / pessoa inexistente ou excluída → 400 "Pessoa não encontrada.".
- Rotas: `GET /api/followups?search=`, `GET /api/persons/:id/followups`, `POST /api/followups` 201, `PUT /api/followups/:id`, `POST /api/followups/:id/move {status}`, `DELETE /api/followups/:id` 204, `POST /api/followups/:id/restore`.
- Item: `{id, personId, personName, title, notes, status, dueDate, overdue, updatedAt}`.

**Contrato de tela (textos exatos; testes ocultos 67–73 procuram por eles):**
- Quadro: `<h2>` "Acompanhamento"; botão "Novo acompanhamento"; campo "Buscar acompanhamento"; cada coluna `section.kanban-col` com `<h3>` "A fazer" / "Em andamento" / "Aguardando retorno" / "Concluído" e a contagem; cartão `li.followup-card` com nome da pessoa, título, "Retorno: dd/mm/aaaa" e o chip "Atrasado".
- Cartão: botões "Mover para…" (`aria-label` "Mover TÍTULO de NOME", abre menu `role=menu` com `menuitem` das outras três colunas), "Editar" (`aria-label` "Editar TÍTULO de NOME") e "Abrir ficha" (`aria-label` "Abrir ficha de NOME"). Toast "Movido para COLUNA." com "Desfazer". Cartão arrastável; soltar numa coluna chama a mesma ação.
- Formulário: "Pessoa *" (busca com lista `role=option`; não aparece quando a pessoa já vem da ficha), "Título *", "Observação", "Data de retorno" (`type=date`); "Salvar acompanhamento", "Cancelar" e, ao editar, "Excluir acompanhamento". Toasts "Acompanhamento criado.", "Acompanhamento atualizado.", "Acompanhamento excluído." (com "Desfazer"). Erro de validação junto do campo.
- Ficha: `section.person-followups` com `<h3>` "Acompanhamentos", a lista e o botão "Novo acompanhamento" (só para pessoa já salva).
- Rotas, mensagens de tipo errado: `personId` não inteiro positivo → "Pessoa não encontrada."; `title` não texto → "Informe o título."; `notes` nem texto nem null → "A observação aceita até 1000 caracteres."; `dueDate` nem texto nem null → "Data de retorno inválida."; `status` fora da lista → "Situação inválida."; `:id` ruim → 404 "Acompanhamento não encontrado.".

**Micro-tarefas (um arquivo, poucos requisitos, pedido de um parágrafo):**

| # | Tarefa | Arquivo | Depende | Paralelo |
|---|---|---|---|---|
| K0 | Coordenadora: emenda ao PRODUCT.md e DESIGN.md, stubs, aba "Acompanhamento", cliente `followupsApi.ts`, testes ocultos | vários | — | — |
| K1 | Banco: tabela, índices, criar e editar com validação e auditoria | server/followups-db.ts | K0 | com K4, K5 |
| K2 | Banco: mover, excluir, restaurar, fusão, auditoria de Status | server/followups-db.ts | K1 | com K6 |
| K3 | Banco: `listBoard` e `listByPerson` (limites, atrasado, ordem) | server/followups-db.ts | K2 | com K7 |
| K4 | Servidor: as sete rotas com validação de entrada | server/followups-routes.ts | K0 | sim |
| K5 | Tela: quadro só de leitura (4 colunas, contagens, cartões, selo Atrasado, busca) | client/src/Followups.tsx | K0 | sim |
| K6 | Tela: criar e editar cartão (formulário com busca de pessoa) | client/src/FollowupForm.tsx | K0 | sim |
| K7 | Tela: "Mover para…" com Desfazer e foco | client/src/Followups.tsx | K5 | não com K8 |
| K8 | Tela: arrastar entre colunas usando a mesma função de mover | client/src/Followups.tsx | K7 | — |
| K9 | Tela: seção "Acompanhamentos" na ficha | client/src/PersonFollowups.tsx | K0 | sim |
| K10 | Coordenadora: ligar tudo, exportação, fusão, rótulos da História, estilos em 320 px | App.tsx, index.ts, followups.css | K1–K9 | — |
| K11 | Verificação final: testes ocultos, suíte inteira, Codex, crítica do Impeccable | — | K10 | — |

**Executores (pelo placar da S04):** banco com freebuff e Kilo; servidor com Kilo; telas com Qoder, e as menores com claude-omni e opencode; qwen e freellmapi como reserva, só com pedidos mínimos. Uma tarefa por terminal; devolução única com o erro exato; troca na segunda falha.


### S05 — 2026-12-21 18:32

- **Feito:** plano do acompanhamento com kanban (§8), decisões D11 e D12 com as três respostas do usuário (quatro colunas, botões e arrastar, seção na ficha).
- **Ficou para a próxima:** K0 (emenda ao PRODUCT.md, stubs e testes ocultos) e o primeiro lote em paralelo (K1, K4, K5, K6, K9).
- **K0 feita (2026-12-21 18:56):** emendas no PRODUCT.md (acompanhamento entra no escopo, com limites) e no DESIGN.md (quadro); stubs `server/followups-db.ts`, `server/followups-routes.ts`, `client/src/Followups.tsx`, `FollowupForm.tsx`, `PersonFollowups.tsx`; cliente `lib/followupsApi.ts`; aba "Acompanhamento" ligada; teste 66 atualizado para cinco abas (passou). Testes ocultos fora do projeto, em `scratchpad/arena/oculto/k-banco.mts` (por etapa), `k-rotas.mts` e `k-tela.spec.ts` (67–73). Typecheck e build passam. Nada commitado.
- **K1–K10 integradas (2026-12-21 19:34):** banco (Qoder K1, Kilo K2 e K3), rotas (Kilo, 2ª tentativa), quadro (Qoder K5, K7, K8), formulário (claude-omni), seção da ficha (opencode); freebuff abortado por estourar o tempo. Coordenadora: ligação na subida, fusão, exportação, rótulos do Histórico, CSS, formulário sem `<form>` aninhado, Novo/Editar no quadro e Desfazer que recarrega. Testes: banco 24/24, rotas 24/24, tela 67–73 passam, suíte antiga 106/106 com o 6b intermitente em paralelo. Falta: K11 (revisão independente e olhar a tela) e commit.
- **K11 (2026-12-21 19:40):** revisão do Codex com 3 achados de tela, corrigidos; olho a 1280 e 375 px: chip com classe errada no contrato (meu erro) e botões em coluna, corrigidos; sem rolagem lateral. Suíte 113/113. Falta só commit e push.
- **Commit e kit (2026-12-21 19:43):** commit 510ff39 enviado. Kit evoluído (crud e C:\Prompts iguais): contrato de tela só com nomes que existem e com dono para cada ação (AGENTS.md); arquivo-modelo no pedido (planejar e delegation-prompts); "peças certas, junção errada" e "teste oculto aceita o que o contrato permite" (verificar). Checador sem regra nova: nada disso dá para conferir no arquivo.
- **Fechamento S05 (2026-12-21 19:45):** feito o acompanhamento com kanban (K0–K11) com cinco terminais e pedidos curtos com arquivo-modelo; verificado por testes ocultos, suíte 113/113, Codex e olho na tela. Decidido: freebuff fora até mostrar que não trava. Kit evoluído (b22822e). Para a próxima: escolher a frente com o usuário.
- **Impeccable audit e polish do acompanhamento (2026-12-21 19:50):** notas: acessibilidade 3, desempenho 4, tokens 3, responsivo 3, integridade 3; detector 0 no código (1 aviso de fonte fora da escala) e só o aviso antigo de easing na página. Corrigidos: setas, Home/End e foco na 1ª opção do menu "Mover para…"; foco devolvido ao fechar o formulário (quadro e ficha); "Carregando" da ficha com classe existente e role=status; fonte 14→15 px. Arrastar não funciona por toque, mas o botão equivale. Suíte 113/113, banco real intacto. Sem commit.
- **Fechamento final S05 (2026-12-21 19:53):** polish commitado (dcda543). Kit: skill de verificar ganhou "olhe a versão certa, na tela certa" (o servidor de teste servia o build antigo; o detector só varreu a aba inicial), no crud e em C:\Prompts. Para a próxima: escolher a frente com o usuário.

### S06 — 2026-12-21

- **Retomada (2026-12-21 20:05):** sessão aberta na mesma conversa, logo após o fechamento da S05; nada órfão, árvore limpa, HEAD 7ece26f. Pedido do usuário: itens 2, 3 e 4 dos próximos passos (teste 6b, sobras da crítica, busca na Auditoria).
- **Entrega S06 (2026-12-21 20:12):** busca na História por pessoa (Qoder, 32 s), "Selecionar todas desta página" nas duas listas de Grupos (Kilo, 214 s), CPF sem quebra (coordenadora) e teste 6b com espera pela ficha fechar (causa não confirmada). Testes 74 e 75 novos; teste 27 restrito ao painel de Pessoas. Suíte 115/115, banco real intacto, tela vista a 375 px. Sem commit.
- **Garimpo do Ledger (2026-12-21 20:17):** 85 findings (83 VERIFIED, 2 DEFERRED: IMP-002 e IMP-017; 3 REJECTED). Delegações com falha: S02 7/22 (pedidos longos, 15 min), S04 2/8 (pedido de 6,7 mil caracteres), S05–S06 1/12 (pedido curto com arquivo-modelo). Temas que mais voltaram: importação (20 títulos), foco (10), avisos (11), Auditoria (8). Erros dos testes da coordenadora superaram os das entregas (S04: 6, S05: 2, S06: 2). Kit: "Pedido curto" com checklist de tela em delegation-prompts.md e "teste o teste antes de mandar" na skill de verificar (crud e C:\\Prompts iguais). Sem commit.
- **Importação endurecida e adiados (IMP-102):** revisão adversária do Codex (7 achados; 4 confirmados no código, 3 descartados). Corrigidos: codificação Latin-1/UTF-16 convertida no upload (UTF-16 corrompido recusado), separador contado fora de aspas, confirmação recusa linha já importada/pulada (409), desfazer a gravação se a marca no arquivo falhar; nome atual no cartão da Auditoria. Executores: Kilo 95 s, Qoder 27 s, opencode 463 s, todos aprovados de primeira com o pedido curto. IMP-002 e IMP-017 encerrados como REJECTED (já resolvidos ou só organização). Suíte 118/118. Sem teste: desfazer com arquivo bloqueado; arquivo inteiro lido na memória (até 200 MB) aceito.
- **Fechamento S06 (2026-12-21 20:41):** entregues e enviados IMP-101 (0a8248a) e IMP-102 (73cb21e); suíte 118/118; banco real intacto. Kit evoluído no crud e no C:\Prompts (iguais): pedido curto com checklist de tela, "teste o teste antes de mandar", "achado de revisor é hipótese" e "código da coordenadora também passa por revisor". Fica para a próxima: nenhuma pendência de código; sem teste o desfazer com arquivo bloqueado; causa do 6b não confirmada.

## 9. Plano S07: qualidade da base (aba Pendências)

**Pedido (usuário, 2026-12-21):** grill-me "arquitetar a próxima frente de acordo com o que já existe" → D14.

**Pronto quando:** a aba Pendências mostra os oito tipos na ordem combinada, cada um com contador, lista paginada, Ignorar/Voltar a mostrar, Abrir ficha, Criar acompanhamento e, nas duplicatas, Fundir com a outra pessoa pré-escolhida; 100 mil pessoas carregam o resumo em menos de 1 s.

**Critérios:**
- Q1 Tipos e regras exatamente como no contrato; quem não tem contato não aparece em "Sem e-mail". → teste oculto de banco.
- Q2 Detalhe de duplicata cita as outras pessoas ("também está em …") e devolve `otherPersonIds`. → teste oculto de banco.
- Q3 Ignorar e voltar a mostrar funcionam em todos os tipos novos. → teste oculto de banco.
- Q4 Rotas aceitam os tipos novos e recusam tipo desconhecido com 400. → teste oculto de rotas.
- Q5 Fundir abre a ficha da pessoa do item com a outra já escolhida na fusão; Criar acompanhamento cria cartão "A fazer". → teste de tela.
- Q6 `pendingSummary()` com 100 mil pessoas em menos de 1 s. → medição no teste oculto.
- Q7 Ignorar e voltar a mostrar gravam na Auditoria, uma operação por chamada, só para o que mudou; a Auditoria mostra o rótulo "Pendência ignorada". → teste oculto de banco + tela.

**Contrato (copiar nos prompts):**
- `PendingKind` passa a ser, nesta ordem (`PENDING_KINDS`): `duplicate-phone`, `duplicate-email`, `duplicate-name`, `import-pending`, `no-contact`, `no-address`, `no-email`, `suspicious`.
- Só pessoas e contatos/endereços com `IsDeleted = 0`.
- `duplicate-email`: contato `Type = 'Email'`; Fingerprint = `lower(trim(FormattedValue))`; o mesmo valor em 2+ pessoas distintas; um item por pessoa e valor. Detalhe: `<e-mail> também está em <nomes>` (mesmo `formatOtherNames`).
- `duplicate-name`: Fingerprint = `normalizeText(Name) + '|' + BirthDate`, só pessoas com `BirthDate` preenchida; 2+ pessoas distintas. Agrupamento em JS (normalizeText é JS). Detalhe: `Mesmo nome e nascimento que <nomes>`.
- `no-contact`: nenhum contato ativo. Detalhe `Ficha sem contato`. `no-address`: nenhum endereço ativo. Detalhe `Ficha sem endereço`.
- `no-email`: como hoje, mas só para quem tem pelo menos um contato ativo.
- `suspicious`: Fingerprint = motivo: `birth-future` (BirthDate > hoje local), `birth-old` (BirthDate < hoje − 110 anos), `zip-no-street:<AddressId>` (ZipCode preenchido e Street vazia). Uma pessoa pode ter mais de um item. Detalhes: `Nascimento no futuro`, `Nascimento há mais de 110 anos`, `CEP <cep formatado> sem logradouro`.
- `PendingItem` ganha `otherPersonIds: number[]` (outras pessoas do mesmo valor, ordem de nome; vazio nos tipos que não são duplicata).
- Índices novos se a medição pedir: `Contacts(Type, Value)` parcial ativo, `Addresses(PersonId)`.
- Tela (`Pending.tsx`): rótulos `Telefone repetido` (já existe), `E-mail repetido`, `Mesmo nome e nascimento`, `Importado pendente` (já existe), `Sem contato`, `Sem endereço`, `Sem e-mail` (já existe), `Dado suspeito`. Botões novos por item: `Fundir` (só duplicatas; `aria-label="Fundir <nome> com outra pessoa"`) e `Criar acompanhamento` (`aria-label="Criar acompanhamento para <nome>"`). Props novas: `onMergePerson(personId, otherId)` e `onCreateFollowup(personId, personName)`; a ligação delas é da integração.

**Micro-tarefas:**

| # | Etapa | Arquivos | Depende | Paralelo? |
|---|---|---|---|---|
| Q-a | Banco: tipos duplicate-email e duplicate-name, `otherPersonIds` | server/pending-db.ts | contrato | não (mesmo arquivo de Q-b) |
| Q-b | Banco: no-contact, no-address, suspicious, no-email ajustado, índices | server/pending-db.ts | Q-a | não |
| Q-c | Rotas: aceitam os tipos novos via `PENDING_KINDS`; só o limite da chave sobe de 40 para 300 (feito pela coordenadora) | server/pending-routes.ts | contrato | VERIFICADA |
| Q-g | Banco: `setIgnored` audita (Insert/Delete, tabela `IgnoredPending`, campo `Pending`, valor `<kind>:<fingerprint>`, uma operação por chamada) | server/pending-db.ts | Q-b | não |
| Q-d | Tela: rótulos e ordem dos oito tipos, botões Fundir e Criar acompanhamento chamando as props | client/src/Pending.tsx | contrato | sim |
| Q-e | Coordenadora: ligar `onMergePerson` (ficha com `presetChoice`) e `onCreateFollowup` (FollowupForm com a pessoa fixa) no App, tipos no cliente | App.tsx, lib/types.ts, lib/pendingApi | Q-a–Q-d | — |
| Q-f | Verificação final: testes ocultos, testes de tela 79+, suíte inteira, Codex na Q-e | — | Q-e | — |

## 10. Plano S08: exportar a lista em CSV (D15)

**Contrato (vale para todos os prompts):**
- `server/export-csv.ts` (novo): `csvCell(v: string): string` (prefixa `'` se começa com `= + - @`; põe entre aspas se tem `;`, `"`, quebra de linha, dobrando `"`); `buildExportCsv(kind: 'pessoas'|'contatos'|'enderecos', db, personIds: number[]): string` com BOM, cabeçalho igual ao modelo, separador `;`, linhas `\r\n`; data dd/mm/aaaa e CPF mascarado.
- `server/index.ts`: o filtro da `GET /api/persons` vira função `filterPersons(search)` reaproveitada; nova `GET /api/export/:kind?search=` responde `text/csv; charset=utf-8` com `Content-Disposition: attachment; filename="<kind>_AAAA-MM-DD_HHMM.csv"`, 400 para kind inválido, e grava na Auditoria (TableName `Export`, FieldName `Export`, valor `<kind>:<N>:<busca>`).
- Importação: valor de célula que começa com `'` seguido de `= + - @` perde o `'`.

| # | Micro-tarefa | Arquivos | Verificar | Depende |
|---|---|---|---|---|
| E1 | `export-csv.ts` (funções puras) | server/export-csv.ts | teste unitário oculto de csvCell e buildExportCsv | — |
| E2 | Rota de exportação + auditoria + `filterPersons` | server/index.ts | teste de API (cabeçalhos, 400, Auditoria) | E1 |
| E3 | Importação tira o `'` anti-fórmula | server/import-stream.ts | teste: exportar e reimportar `=1+1` volta igual | — (paralela a E1) |
| E4 | Menu "Exportar CSV" com contagem na lista | client/src/App.tsx | teste de tela: 3 opções, contagem, download com nome certo | E2 |
| E5 | Verificação final contra D15 + suíte inteira | — | suíte; banco real intacto | E1–E4 |

**Status §10 (2026-12-22 14:56):** E1–E4 VERIFICADAS (testes ocultos e-unit, 83, 84); E5 feita: suíte 124/124, banco real intacto, prints a 1280 e 375 px sem rolagem lateral.

## 11. Plano S09: conforto (D16)

**Contrato do principal:** colunas `IsPrimary INTEGER NOT NULL DEFAULT 0` em `Contacts` e `Addresses` (migração idempotente). `ensurePrimary(personId, operationId, createdAt)` em `server/db.ts`: para contatos e para endereços ativos, se nenhum tem `IsPrimary = 1`, marca o de menor Id; se mais de um, deixa só o de menor Id; cada mudança grava Auditoria Update (`FieldName` `IsPrimary`, valores `0`/`1`). `setPrimary(table: 'Contacts'|'Addresses', personId, recordId, operationId, createdAt)` desmarca os outros e marca este, auditando cada linha que muda (nada se já era). Chamada depois de toda gravação que mexe em contatos ou endereços (criar, editar, excluir, restaurar, fundir, importar) e, na migração, para toda a base (sem auditoria). Na API, contatos e endereços levam `isPrimary: boolean`; o servidor aceita no máximo um `true` por lista (vale o primeiro) e depois chama `ensurePrimary`. `GET /api/persons` devolve também `primaryContact` (valor formatado ou null) e `city` (do endereço principal ou null).

| # | Micro-tarefa | Arquivos | Verificar | Depende |
|---|---|---|---|---|
| P1 | Migração `IsPrimary` + `ensurePrimary` + preenchimento da base | server/db.ts | teste oculto de banco | — |
| P2 | Salvar/ler `isPrimary` na ficha + `ensurePrimary` em criar, editar, excluir, restaurar, fundir | server/index.ts | teste de API | P1 |
| P3 | Lista devolve `primaryContact` e `city` | server/index.ts | teste de API | P2 |
| P4 | Coluna `principal` na exportação e na importação | server/export-csv.ts, server/import.ts | teste oculto e ida e volta | P1 |
| P5 | Ficha: marcar principal (contato e endereço) e mostrá-lo primeiro | client/src/App.tsx | teste de tela | P2 |
| P6 | Lista: colunas Contato e Cidade (cartão no celular) | client/src/App.tsx | teste de tela + prints 1280/375 | P3, P5 |
| M1 | Paleta escura no `DESIGN.md` (mesmos tokens) com contraste AA medido | DESIGN.md | cálculo de contraste | — |
| M2 | Tokens escuros em `styles.css` (`prefers-color-scheme` e `[data-theme]`) | client/src/styles.css | prints nas cinco abas | M1 |
| M3 | Seletor Sistema/Claro/Escuro no cabeçalho, guardado no navegador | client/src/App.tsx | teste de tela | M2 |
| V | Verificação final contra D16 + suíte inteira + contraste | — | suíte; banco real intacto | todas |

**Status §11 (2026-12-22 17:45):** P1–P6 VERIFICADAS (p-banco 9/9, e-unit 8/8, testes 85–88, suíte 128/128, prints 1280/375). Falta o modo escuro (M1–M3) e V.

**Status §11 (2026-12-22 19:00):** D16 completa. P1–P6, M1–M3 e V VERIFICADAS: testes 85–90, suíte 130/130, prints claro/escuro das cinco abas, ficha e 375 px, contraste AA calculado para todos os pares do DESIGN.md.
