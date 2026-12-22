# IMPROVEMENT_LEDGER

## Resumo (reescrito a cada checkpoint)

- **Atualizado em:** 2026-12-21 16:50
- **Execução ativa:** RUN-20261218-recuperacao
- **Fase / iteração:** Fase A, iteração 1 de 3
- **Próximo ID de finding livre:** IMP-105
- **Nota:** a tabela reflete o campo `Status` dos blocos formais. IMP-018…025 aparecem como APPROVED no bloco original, mas foram tratados depois em seções de formato antigo (`## IMP-NNN`, status no texto), assim como IMP-026…041: confira lá antes de reabrir. A partir do IMP-042 o formato é o do kit.

| Status | Findings |
|---|---|
| IDENTIFIED | - |
| VERIFIED | IMP-104, IMP-103, IMP-102, IMP-101, IMP-100, IMP-098, IMP-099, IMP-097, IMP-095, IMP-096, IMP-086, IMP-087, IMP-088, IMP-089, IMP-090, IMP-091, IMP-092, IMP-093, IMP-094, IMP-084, IMP-085, IMP-064, IMP-065, IMP-061, IMP-063, IMP-062, IMP-060, IMP-059, IMP-057, IMP-058, IMP-056, IMP-018, IMP-019, IMP-020, IMP-021, IMP-022, IMP-023, IMP-024, IMP-025, IMP-055, IMP-054, IMP-050, IMP-052, IMP-053, IMP-042, IMP-043, IMP-045, IMP-046, IMP-047, IMP-048, IMP-049, IMP-003, IMP-004, IMP-005, IMP-006, IMP-007, IMP-008, IMP-009, IMP-010, IMP-011, IMP-012, IMP-013, IMP-014, IMP-015, IMP-016, IMP-066, IMP-067, IMP-068, IMP-069, IMP-070, IMP-071, IMP-072, IMP-073, IMP-074, IMP-075, IMP-076, IMP-077, IMP-078, IMP-079, IMP-080, IMP-081, IMP-082, IMP-083 |
| REJECTED | IMP-002, IMP-017, IMP-051, IMP-044, IMP-001 |

| Execução | Estado | Início | Fim |
|---|---|---|---|
| RUN-20261218-recuperacao | EM_ANDAMENTO | 2026-12-18 15:05 | — |

## RUN-20261214-cadastro-pessoas

- **Estado:** CONCLUÍDA_COM_DEFERRED
- **Abertura:** 2026-12-14 16:40:56
- **Encerramento:** 2026-12-14 17:07:29
- **Coordenadora:** sessão principal (única escritora deste Ledger)
- **Projeto:** sistema web local de cadastro de pessoas — TypeScript + SQLite, em `C:\CRUD`
- **Skill auto-evolutiva:** `C:\CRUD\skill\SKILL.md` (atualizada pela coordenadora a cada retorno)

### Passo 0 — grill-me

- Entrevista de definição concluída em 2026-12-14, uma pergunta por vez (Q1–Q86).
- Definição consolidada apresentada e **confirmada pelo usuário na Q87**.
- Nenhuma fase de execução começou antes dessa confirmação.

### Fontes lidas pela coordenadora (ordem da skill-mãe)

1. `C:\Templates\skill.md` — lida integralmente.
2. `C:\Templates\MULTIAGENT_IMPROVEMENT_PROTOCOL.md` — lida integralmente.
3. Planejar tarefa — lida após a confirmação do Passo 0.
4. Executar tarefa — lida após a confirmação do Passo 0.
5. Verificar e entregar — lida após a confirmação do Passo 0.

### Limitações registradas

- `C:\Templates\templates\ledger.md` e `templates\delegation-prompts.md` **não existem** no ambiente; o formato deste Ledger preserva o protocolo (§3) e a skill-mãe (§2).
- Ambiente verificado em 2026-12-14 16:40:56: Node `v24.22.3`, npm `11.19.1`, `C:\CRUD` vazio antes desta run.

### Critérios gerais de aceitação (verificáveis)

- CP-01: CRUD básico local/mono-usuário em `C:\CRUD`: lista ativa paginada (10/página), busca única instantânea nome/CPF, ordenação A–Z.
- CP-02: Formulário em 4 accordions independentes (Dados pessoais, Contatos, Endereços, Informações adicionais); novo abre só Dados pessoais; edição abre todos.
- CP-03: Contatos 1:N com tipos Telefone(fixo)/Celular/E-mail/Outro, Celular preselecionado, textbox único, colunas numérica+formatada para telefones, mínimo 1 válido e linha salva.
- CP-04: Endereços 1:N com grid CEP/número/Buscar, ViaCEP somente por clique, fallback manual editável, mínimo 1 válido, complemento único opcional.
- CP-05: Salvar/Editar por linha em contatos e endereços; linha só trava válida; Salvar principal exige todas as linhas presentes salvas; gravação só no Salvar principal.
- CP-06: CPF estrito e único no banco inteiro (inclusive soft-deleted); nascimento obrigatório não futuro; idade calculada, nunca gravada.
- CP-07: Soft delete com `IsDeleted`, cascata para filhos ativos, proveniência individual×cascata, restauração total depois individual, CPF excluído reservado.
- CP-08: Auditoria append-only por campo (inserir/atualizar/soft delete/restaurar), 5 accordions abertos, agrupada por operação/registro, mais recente primeiro, sem filtro/paginação.
- CP-09: Todos os alertas em toasts semânticos 20% maiores que o toast-base; sucesso ~5s, erro/aviso manual.
- CP-10: Schema em inglês PascalCase (`Persons`, `Contacts`, `Addresses`, `AuditLogs`); SQLite em `C:\CRUD\database.sqlite`.
- CP-11: Visual administrativo sóbrio, tema claro único, responsivo a 320px, acessibilidade AA verificável.
- CP-12: Typecheck/build verdes; evidência medida por executor e revisor independente antes de qualquer `VERIFIED`.

### Frentes da Fase A (entrega inicial)

| Frente | Escopo | Arquivos autorizados | Instância (sessão) | Estado |
|---|---|---|---|---|
| A1-Scaffold/API | package/configs + servidor Node/TypeScript + SQLite + auditoria backend | `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `server/**`, `.gitignore` | `ses_d89ebfbf4ffev2zw11Ok1Pelw7` | VALIDADA (revisor Entrega 2: PASS) |
| A2-ClientLib | tipos, formatação, validações e cliente API | `client/src/lib/**` | `ses_d89ebfbf4ffdhBI6LmbwwG8Nc9` | VALIDADA (revisor Entrega 2: PASS) |
| A3-ClientUI | telas React: abas, lista, formulário, accordions, auditoria, toasts | `client/src/main.tsx`, `client/src/App.tsx`, `client/src/styles.css` | `ses_d89ebfbf3fferZdMBUihAcBB5T` | VALIDADA (revisor Entrega 2: PASS estático; runtime medido pelo revisor/IMP-003) |

Regras de delegação desta run: microtarefas de cenário único, teto de ~15 minutos cada; estourou/travou → abortar, registrar causa em uma linha e re-fatiar menor. Autor ≠ executor ≠ revisor; coordenadora é a única escritora deste Ledger e da skill auto-evolutiva.

### Fase E — revisão independente

| Papel | Instância (sessão) | Estado |
|---|---|---|
| Revisor (Entrega 1, sem evidência dos executores) | `ses_d89e3fd42ffenxlE7Bu6M5xviL` | Entrega 2 registrada em 2026-12-14 16:59:02 — todos os CP PASS com qualificadores; desvios legítimos; nenhum finding novo |
| Executor IMP-003 + revisor final integrado (Fase F) | `ses_d89dc56a8ffedBM2f2VyetxBYR` | Concluído em 2026-12-14 17:03:54 — critérios 2–5 PASS; critério 1 FAIL parcial (bordas) → IMP-004 |
| Executor IMP-004 (tokens de borda) | `ses_d89d7f101ffeyobyCastsSJ4Es` | VALIDADA (remedida independente PASS, 2026-12-14 17:07:29) |
| Revisor IMP-004 (remedida independente) | `ses_d89d607beffevSgzwvjJuA12yJ` | Concluído em 2026-12-14 17:07:29 — VERIFIED recomendado, critérios 1–4 PASS |

### Achados

#### IMP-001 - Restaurações aparecem no histórico em "Atualizações", não nos accordions de restauração

- **Status:** REJECTED
- **Priority:** LOW
- **Local:** `client/src/App.tsx:834` (`updates = Update || Restore`); accordions de restauração em 893/918
- **Impacto:** quem procura o histórico de restauração pelo título do accordion de restauração não o encontra ali; a informação existe, legível, em Atualizações.
- **Critérios de aceitação:** n/a (rejeitado).
- **Historico:**
  - 2026-12-14 16:55:55 - IDENTIFIED (revisor `ses_d89e3fd42ffenxlE7Bu6M5xviL`, Entrega 1) -> REJECTED (coordenadora, triagem): comportamento é decisão confirmada do usuário na Q68 ("restauração aparece em Atualizações como IsDeleted 1=>0") e consta da definição da Q87; os accordions Restaurar total/individual são listas acionáveis de candidatos, não histórico. Sem critério violado.

#### IMP-002 - Toast de informação também fecha em ~5s

- **Status:** REJECTED
- **Priority:** LOW
- **Local:** `client/src/App.tsx:979` (`kind === 'success' || kind === 'info'` → timeout 5000 ms)
- **Impacto:** baixo e ambíguo — PRODUCT.md só disciplina sucesso (~5s) e erro/aviso (manual); em nenhum fluxo atual da v1 um toast `info` é emitido.
- **Critérios de aceitação:** n/a enquanto deferido.
- **Historico:**
  - 2026-12-14 16:55:55 - IDENTIFIED (revisor, Entrega 1) -> DEFERRED (coordenadora, triagem): premissa adotada registrada como emenda de interpretação do CP-09 — `info` comporta-se como sucesso (auto-fecho ~5s) enquanto não houver fluxo `info` na v1; reabrir se um fluxo `info` real for criado. Motivo do adiamento: nenhum comportamento especificado é violado.
| 2026-12-18 18:07 | DEFERRED (sem mudança) | coordenadora (S01) | revisto a pedido do usuário: nenhum comportamento atual falha; IMP-002 sem toast info emitido em nenhum fluxo. Recomendação: manter adiado (ou REJECTED se o usuário preferir) |
| 2026-12-21 20:25 | DEFERRED → REJECTED | coordenadora (S06) | revisto na S06: o PRODUCT.md atual fixa sucesso e informação em ~5 s, e o único aviso de informação (rascunho restaurado) segue isso; nada a corrigir |

### Evidência declarada (não validada — aguarda revisor independente)

#### A2-ClientLib — executor `ses_d89ebfbf4ffdhBI6LmbwwG8Nc9`, retorno em 2026-12-14 16:46:11

- Arquivos: `client/src/lib/types.ts`, `validation.ts`, `api.ts`, `auditDisplay.ts` (nada fora de `client/src/lib/**`; sem commits).
- Declarado PASS (estático): tipos completos do contrato (`digitsValue: string | null`), validações CPF/idade/UF/contato/endereço e máscaras conforme PRODUCT.md, wrappers de API lançando `Error` com `{message}`, formatação de auditoria (CPF mascarado, datas DD/MM/AAAA, IsDeleted legível). Mapeia parcialmente para CP-03/CP-04/CP-06/CP-08.
- Declarado INCONCLUSIVE: smoke executável — `node_modules`/`tsx` ausentes no momento (scaffold A1 em paralelo); revisor deverá executar após deps instaladas.
- Desvios declarados: `formatAuditValue` sobrecarregado + `formatAuditFieldValue(fieldName, value)` para formatar antigo/novo separadamente; retornos `string | null` documentados em JSDoc; nulabilidades assumidas (`digitsValue`, `origin/personId/oldValue/newValue`, `deletedAt?`); DDI `55` só removido para validação com 12/13 dígitos (não confunde DDD 55 nacional de 11 dígitos).
- Método declarado: leitura integral do PRODUCT.md + conferência estática; mojibake detectado e corrigido em `validation.ts` durante a revisão do executor (reescrita, regex `[\u0300-\u036f]` íntegra).
- Triagem da coordenadora: evidência aceita como **declarada**; frente movida para REVIEW_PENDING. Nenhum gate VERIFIED antes de revisor em instância nova medir por conta própria.

#### A1-Scaffold/API — executor `ses_d89ebfbf4ffev2zw11Ok1Pelw7`, retorno em 2026-12-14 16:49:04

- Arquivos: `package.json`, `tsconfig.json`, `tsconfig.client.json`, `tsconfig.server.json`, `vite.config.ts`, `index.html`, `.gitignore`, `server/db.ts`, `server/validation.ts`, `server/index.ts`; gerados: `package-lock.json`, `node_modules/`, `database.sqlite` (só schema, 28672 bytes; nenhuma pessoa de teste).
- Declarado PASS (API): CP-01 busca normalizada/ordenação/paginação com `GET /api/persons` → 200 `{"total":0,...}` na base vazia; CP-03/CP-04 validações e canonicalizações no servidor; CP-05 persistência só via POST/PUT; CP-06 CPF estrito+único global (409) e sem coluna de idade; CP-07 soft delete em cascata com `DeleteOrigin`/`CascadeGroupId` e restores; CP-08 `AuditLogs` transacional por campo; CP-10 schema PascalCase; CP-12 `npm install` (168 pacotes) e `npm run typecheck` client+server exit 0.
- Declarado N/A (UI de A3): CP-02, CP-09, CP-11 e as partes visuais de CP-01/03/04/05/08.
- Limitações declaradas: POST/PUT/DELETE/restores **não exercitados** (só GET, para não deixar teste no banco); `npm run build`/`npm start` não executados; aviso de install-script `esbuild` não aprovado (`allowScripts`) sem impedir typecheck/`vite --version` (vite 7.3.8).
- Desvios declarados: corpos de sucesso definidos pelo executor (POST 201 pessoa completa; PUT/restores 200 recurso; DELETE 200 `{message,id}`); restaurar pessoa ativa → 400; item não restaurável individualmente → 404; `kind` inválido/JSON malformado → 400; `GET /:id` devolve CPF mascarado e `birthDate` ISO, `AuditLogs` guarda valores legíveis; `AuditLogs.Origin` NULL fora de Delete.
- Triagem da coordenadora: evidência aceita como **declarada**; frente em REVIEW_PENDING. O revisor independente deverá exercitar as mutações **sem deixar resíduo** no `database.sqlite` entregue (p. ex. preservar/restaurar o arquivo) e rodar build/start — lacuna explícita desta evidência.

#### A3-ClientUI — executor `ses_d89ebfbf3fferZdMBUihAcBB5T`, retorno em 2026-12-14 16:50:49

- Arquivos: `client/src/main.tsx`, `client/src/App.tsx` (~1310 linhas), `client/src/styles.css`; gerado: `dist/**` do `vite build`. Sem commits; lib da A2 não tocada.
- Declarado PASS (UI, medido estaticamente + tsc/vite): CP-01 lista/busca/paginação/estados vazios; CP-02 accordions e estados iniciais; CP-03 contatos (Celular preselecionado, máscara, Salvar/Editar/Remover); CP-04 grid CEP/Número/Buscar/ações com ViaCEP só por clique e fallback manual; CP-05 travas de linha e Salvar principal; CP-06 CPF/idade na UI (unicidade via 409 do servidor); CP-07 modal de exclusão e restores imediatos; CP-08 auditoria em 5 accordions agrupada por operação/registro; CP-09 toasts com tokens `--toast-*` = `--toast-base-*` × 1,2 em CSS, sucesso ~5s, erro/aviso manual; CP-11 visual sóbrio claro, responsivo 320, foco visível, `tablist` por teclado. CP-10 N/A (A1). CP-12 parcial cliente: `tsc -p tsconfig.client.json` exit 0 e `vite build` exit 0 (32 módulos); build completo do `package.json` não executado.
- Limitações declaradas: sem E2E em navegador/API real nesta microtarefa — persistência, cascata, ViaCEP real e 409 dependem da integração A1/A2 e da revisão independente. Troca de aba preserva o formulário via painel montado com `hidden`.
- Desvios declarados: accordion Atualizações inclui `Operation=Restore` (troca de filtro de uma linha se a coordenadora preferir só `Update`); toast `info` fecha em ~5s como sucesso (extrapolação única — PRODUCT.md só fixa sucesso ~5s e erro/aviso manual).
- Triagem da coordenadora: evidência aceita como **declarada**; frente em REVIEW_PENDING. Runtime real (API+UI+ViaCEP) fica para o revisor independente medir.

### Fase E — Entrega 1 do revisor (registrada antes da revelação das evidências)

Revisor `ses_d89e3fd42ffenxlE7Bu6M5xviL`, conclusão própria registrada em 2026-12-14 16:55:55, **antes** de a coordenadora revelar os relatórios de A1/A2/A3:

- **CP-01 PASS** (API medida; UI estática): 11 pessoas criadas; página 1 com 10 (`Ana Massa01…10`) A–Z, página 2 com 1; busca `jose` sem acento → total 1; busca por dígitos `529982` → total 1. Não medidos: desempate por CPF, busca instantânea visual, retorno à página 1 e recuo de página (só lidos no código).
- **CP-02 PASS estático**: accordions independentes com `aria-expanded`; novo só Dados pessoais, edição os quatro (`defaultOpen={isEdit}`); sem navegador.
- **CP-03 PASS**: GET detalhe com os 4 tipos; `LandlinePhone`/`CellPhone` com `FormattedValue`+`DigitsValue`, `Email`/`Other` com `digitsValue=null`; zero contatos → 400; formatos fixo/celular inválidos → 400; UI nasce `CellPhone`, 1 linha vazia, adicionar abaixo.
- **CP-04 PASS**: zero endereços → 400; UF `XX` → 400; ViaCEP real `01001000` → Praça da Sé/Sé/São Paulo/SP, campos mapeados pela UI; busca só no clique (estático).
- **CP-05 PASS (API)** + estático (UI): rejeições sem gravação parcial (`total=0`); travar visual não exercitado sem navegador.
- **CP-06 PASS**: duplicado → 409; inválido/repetido/futuro → 400; CPF excluído seguiu 409; idade ausente do schema/respostas.
- **CP-07 PASS**: PUT omitindo contato/endereço → soft delete individual; DELETE em cascata conferido via detalhe 404 + `restores/persons` com `cascadeGroupId`; item em cascata ausente de `restores/items` e POST individual → 404; restore-total só repôs a cascata; individual pós-cascata → 200. O único FAIL do script do revisor foi expectativa própria contrária à spec (item individual enquanto pessoa excluída → sistema retornou `[]`, correto).
- **CP-08 PASS (API)**: 163 linhas de auditoria (Insert 147, Update 3, Delete 7, Restore 6); PUT gerou exatamente os 3 campos alterados; valores legíveis na própria API (CPF mascarado, telefone formatado, data DD/MM/AAAA); 5 accordions `defaultOpen` (estático).
- **CP-09 PASS com observação**: tokens `--toast-* = calc(var(--toast-base-*) * 1.2)` em `styles.css:28-39`; sucesso 5000 ms; erro/aviso só manual. Observação → IMP-002.
- **CP-10 PASS**: `process.cwd()/database.sqlite`; tabelas/colunas PascalCase idênticas ao PRODUCT.md; índice único global de CPF.
- **CP-11 PASS estático/parcial**: tokens claros, acento único `#2e5a4c`, raio 4px; zero `gradient`/`backdrop-filter`/`blur(` em `client/src`; media 720px empilha; tabela com scroll horizontal; `:focus-visible` 3px; alvos 40–44px. Contraste AA **não** medido numericamente; 320px não renderizado em navegador.
- **CP-12 PASS (medição do revisor)**: `npm run typecheck` exit 0 e `npm run build` exit 0 (Vite 32 módulos) executados pelo revisor.
- **Método:** backup do `database.sqlite` (28.672 bytes, SHA256 `87DED870…A9AA5`) em TEMP antes de subir servidores; scripts só em TEMP; 35 verificações (34 PASS + 1 FAIL de expectativa própria) e ciclo extra de 6 rejeições 400; banco restaurado **duas vezes** com hash final idêntico, `GET /api/persons` total=0 e `/api/audit` vazio conferidos, porta 3001 livre.
- **Limitação declarada pelo revisor:** ao ler a seção de critérios no Ledger, um grep exibiu linhas de evidência de executores já transcritas — declarou não tê-las usado. **Limitação registrada pela coordenadora: revisão não-cega quanto a essa exposição incidental**; as medições próprias (valores que não constam nos relatórios, p. ex. as 163 linhas de auditoria e a massa de 11 pessoas) sustentam a conclusão prévia, registrada antes da Entrega 2.
- **Findings novos do revisor:** IMP-001 e IMP-002 (triados acima).

### Fase E — Entrega 2 do revisor (comparação após revelação)

Revisor `ses_d89e3fd42ffenxlE7Bu6M5xviL`, registrada em 2026-12-14 16:59:02:

- **Comparação:** nenhuma discrepância material de comportamento em A1/A2/A3. Convergências medidas: typecheck/build exit 0 reproduzidos, GETs vazios, massa de 11 pessoas/paginação/buscas, tipos de contato na API real, cascata/restores com negativas, 163 linhas de auditoria, sondas de runtime da lib via `tsx` (`validateCpf`, `calculateAge("1990-05-20")=36`, `validateContact` fixo/celular/+55/e-mail/Outro, `validateAddress` sem complemento, `formatPhoneInput("+5511987654321")="+55 (11) 98765-4321"`, DDD 55 nacional de 11 dígitos **não** confundido com DDI).
- **Discrepâncias de força de evidência (não de comportamento):** A1 declarou PASS em mutações/build sem exercitá-los e A3 rotulou inspeção estática como "medido" — ambas supridas pelas medições do revisor (Entrega 1 + sondas desta entrega). O mojibake visto na primeira sonda da lib foi artefato do script TEMP do revisor, descartado após remedida (`normalizeForSearch("José ÁÉÍ")="jose aei"`, regex íntegra em `validation.ts:226`).
- **Desvios julgados legítimos (nenhum bloqueante):** A1 — corpos/status de sucesso, 400/404 de borda, CPF mascarado no detalhe vs. legível no log, `Origin` NULL fora de Delete, artefatos gerados, aviso `esbuild` sem efeito (build real passou); A2 — `formatAuditValue` sobrecarregado + `formatAuditFieldValue`, retornos `string|null`, nulabilidades, regra DDI 12/13 dígitos; A3 — formatações locais de apresentação sem divergir da lib.
- **Triagem endossada:** IMP-001 REJECTED apropriado (decisão Q68 hierarquicamente acima da leitura textual isolada do PRODUCT.md); IMP-002 DEFERRED apropriado (premissa CP-09 rastreável, nada do especificado violado).
- **Veredito:** CP-01..CP-12 todos **PASS**, com qualificadores: CP-02/CP-11 estáticos (sem navegador), CP-11 sem contraste AA numérico nem render 320px observado, desempate por CPF não exercitado, 400s (restaurar ativa/kind inválido/JSON malformado) aceitos como declarados coerentes sem probe. Frentes: A1 PASS, A2 PASS, A3 PASS estático. Nenhum finding novo.

#### IMP-003 - Lacunas de medição para o gate final (contraste, navegador 320px, desempate, 400s)

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/styles.css` (tokens de cor), uso em navegador; `GET /api/persons` (desempate); rotas de restore (400s).
- **Autor:** revisor `ses_d89e3fd42ffenxlE7Bu6M5xviL` (Entregas 1–2) -> **Executor:** instância nova de medição/revisão final integrada (Fase F), distinta das anteriores.
- **Impacto:** CP-11 exige AA **verificável** (Q81) e a skill-mãe §10 exige contraste sobre os hex finais; sem número e sem render, o encerramento declararia sucesso sem evidência nesses subitens.
- **Critérios de aceitação:** (1) contraste numérico de todos os pares texto/fundo, foco e acentos não-textuais sobre os hex finais do tema claro — texto ≥ 4,5:1, não-texto essencial ≥ 3:1, com método registrado; (2) render em navegador a 320px sem overflow horizontal da página (medição `scrollWidth`/viewport) e abrir/fechar accordion + trocar aba por teclado observados; (3) desempate de ordenação por CPF com nomes iguais exercitado na API; (4) sondas 400: restaurar pessoa ativa, `kind` inválido, JSON malformado. Banco entregue preservado/restaurado ao final, hash conferido.
- **Historico:**
  - 2026-12-14 16:59:02 - IDENTIFIED (revisor, Entrega 2) -> APPROVED (coordenadora, triagem; critérios escritos acima; execução por instância nova na Fase F)
  - 2026-12-14 16:59:41 - APPROVED -> IN_PROGRESS (executor `ses_d89dc56a8ffedBM2f2VyetxBYR`, medição/revisão final integrada)
  - 2026-12-14 17:03:54 - IN_PROGRESS -> REOPENED (medição parcial: critérios 2–5 PASS; critério 1 FAIL só nas bordas neutras → desdobrado em IMP-004; demais subitens ≥4,5:1 texto e foco/acento ≥3:1 medidos PASS preservados)
  - 2026-12-14 17:07:29 - REOPENED -> VERIFIED (critério 1 satisfeito via IMP-004: bordas remedidas ≥3:1 nas seis combinações por revisor independente; critérios 2–5 já PASS na medição de 17:03:54)

#### IMP-004 - Bordas neutras de controle abaixo de 3:1 (WCAG 1.4.11)

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/styles.css` — `--border-strong #b9beb4`, `--border #d6d6cf` (corrigidos)
- **Autor:** executor IMP-003 `ses_d89dc56a8ffedBM2f2VyetxBYR` (medição) -> **Executor:** instância nova (correção só de tokens)
- **Impacto:** `--border-strong` delimita inputs, botões, aba selecionada e cabeçalho de tabela — fronteira essencial de componentes; a 1,70–1,89:1 o contorno some para baixa visão, contrariando a regra não-texto ≥3:1 do CP-11/IMP-003 critério 1. Texto/foco/acento medidos PASS não são tocados.
- **Critérios de aceitação:** (1) novos `--border-strong` e `--border` com razão ≥3:1 contra `#ffffff`, `#f3f3f0` e `#fafaf8` (script de luminância sobre os hex finais, método registrado); (2) tokens de texto/fundo/acento inalterados — pares de texto seguem ≥4,5:1; (3) `npm run build` exit 0; (4) revisão independente nova mede os hex finais por conta própria antes de `VERIFIED`.
- **Historico:**
  - 2026-12-14 17:03:54 - IDENTIFIED (executor IMP-003, medição de contraste) -> APPROVED (coordenadora, triagem; critérios acima)
  - 2026-12-14 17:04:30 - APPROVED -> IN_PROGRESS (executor `ses_d89d7f101ffeyobyCastsSJ4Es`, correção só de tokens em `client/src/styles.css`)
  - 2026-12-14 17:06:07 - IN_PROGRESS -> REVIEW_PENDING (executor declarou critérios 1–3 PASS; critério 4 é esta revisão independente)
  - 2026-12-14 17:07:29 - REVIEW_PENDING -> VERIFIED (revisor `ses_d89d607beffevSgzwvjJuA12yJ` remediu por conta própria: `--border #8a8a86` 3,465/3,117/3,316:1, `--border-strong #83867f` 3,696/3,325/3,537:1; tokens de texto idênticos à spec (controle ink/surface 15,554:1); build exit 0; `database.sqlite` intacto 28.672 bytes SHA256 `87DED870…A9AA5`; nenhum finding novo)

#### Evidência declarada IMP-004 — executor `ses_d89d7f101ffeyobyCastsSJ4Es`, 2026-12-14 17:06:07

- Arquivo: `client/src/styles.css` linhas 9–10 apenas — `--border: #d6d6cf → #8a8a86`, `--border-strong: #b9beb4 → #83867f`; `dist/**` regenerado pelo build autorizado; nenhum outro fonte tocado; sem commits.
- Declarado: `--border` 3,465/3,117/3,316:1 e `--border-strong` 3,696/3,325/3,537:1 contra `#ffffff`/`#f3f3f0`/`#fafaf8` (mínimos 3,117 e 3,325 ≥3:1); controle de texto inalterado (`--ink`/`--surface` 15,554:1); `npm run build` exit 0 (32 módulos).
- Método declarado: luminância WCAG (linearização sRGB, limiar 0,04045); candidatos por escalonamento uniforme de canais preservando matiz/hierarquia strong>border, alvos mínimos 3,10/3,30 com margem de arredondamento; fundo vinculante `#f3f3f0`.
- Desvio declarado: `--border-strong` com alvo 3,30 em vez do mínimo estrito 3,00 para não colapsar a hierarquia strong/border.
- Triagem da coordenadora: evidência aceita como **declarada**; IMP-004 em REVIEW_PENDING até remedida independente dos hex finais.

### Encerramento (2026-12-14 17:07:29)

- **Estado:** CONCLUÍDA_COM_DEFERRED (IMP-002 permanece DEFERRED com premissa registrada).
- **Findings:** IMP-001 REJECTED (decisão Q68 do usuário) · IMP-002 DEFERRED (toast `info` sem uso na v1) · IMP-003 VERIFIED · IMP-004 VERIFIED. Nenhum finding em APPROVED/IN_PROGRESS/REVIEW_PENDING/REOPENED.
- **Critérios CP-01..CP-12:** PASS pelo revisor independente (Entregas 1–2) + IMP-003/IMP-004; contraste numérico fechado na remedida (bordas ≥3:1, texto ≥4,5:1); `npm run typecheck` e `npm run build` exit 0 medidos por executor **e** revisor.
- **Instâncias:** executores A1 `ses_d89ebfbf4ffev2zw11Ok1Pelw7`, A2 `ses_d89ebfbf4ffdhBI6LmbwwG8Nc9`, A3 `ses_d89ebfbf3fferZdMBUihAcBB5T`; revisor Fase E `ses_d89e3fd42ffenxlE7Bu6M5xviL`; executor IMP-003/Fase F `ses_d89dc56a8ffedBM2f2VyetxBYR`; executor IMP-004 `ses_d89d7f101ffeyobyCastsSJ4Es`; revisor IMP-004 `ses_d89d607beffevSgzwvjJuA12yJ` — autor ≠ executor ≠ revisor em todos os findings; coordenadora única escritora deste Ledger e da skill.
- **Banco entregue:** `C:\CRUD\database.sqlite` vazio (só schema, 28.672 bytes, SHA256 `87DED870…A9AA5` conferido após cada ciclo de teste).
- **Limitações remanescentes (declaradas):** interação/render foram medidos via Chrome headless/CDP (sem ferramenta de navegador dedicada no ambiente), não por uso humano; ViaCEP é serviço externo gratuito — fora do ar, vale o fallback manual; revisão da Entrega 1 não-cega quanto à exposição incidental de evidências no Ledger (mitigada por conclusão prévia registrada e valores medidos ausentes dos relatórios); toast `info` sob premissa (IMP-002).
- **Iterações de melhoria:** 1 rodada principal (Fase A) + 1 rodada de gate final (IMP-003/IMP-004), dentro do orçamento de 3 iterações.

---

## RUN-20261214-toast-impeccable

- **Estado:** CONCLUÍDA_COM_DEFERRED
- **Abertura:** 2026-12-14 17:13:17
- **Encerramento:** 2026-12-14 18:02:53
- **Coordenadora:** sessão principal (única escritora deste Ledger e da skill)
- **Contexto:** usuário reportou toast de alerta que não some e acionou a skill `impeccable` para melhorias visuais. Loop da skill-mãe: critique → triagem → fixes → revisão independente → re-critique/audit.
- **Alvo impeccable:** `client/src/App.tsx` (slug `client-src-app-tsx`); modo **Operate** (app de tarefa); `impeccable context` executado em 2026-12-14 (launcher com aviso de versão 0.1.28 vs pin 0.1.42 — ruído conhecido).
- **Iteração:** 1 de 3.

#### IMP-005 - Toast de erro/aviso não some sozinho

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/App.tsx` — lógica de auto-dismiss dos toasts (sucesso/info ~5s; erro/aviso hoje só manual)
- **Autor:** usuário (relato em chat, 2026-12-14) -> **Executor:** instância nova após o critique/triagem
- **Impacto:** alerta persiste no canto até fechamento manual; empilhamento de erros ocupa a tela e atrapalha o uso. Substitui a premissa da Q52 (erro/aviso manual) por relato direto do usuário na iteração nova.
- **Critérios de aceitação:** (1) erro/aviso auto-fecha em ~8s a partir da exibição; sucesso/info mantêm ~5s; cada toast tem seu próprio timer; (2) botão fechar continua imediato para todos os tipos; (3) nenhum toast persiste além do seu tempo sem interação; (4) `npm run typecheck` + `npm run build` exit 0; (5) revisor independente mede o desaparecimento por tipo em navegador/CDP (forçar cada tipo e observar remoção no tempo).
- **Premissa registrada:** duração de 8s para erro/aviso é conservadora e reversível (adotada pela coordenadora, §2 do protocolo); sucesso/info ~5s inalterados.
- **Historico:**
  - 2026-12-14 17:13:17 - IDENTIFIED (usuário) -> APPROVED (coordenadora, critérios acima; execução após critique + perguntas ao usuário)
  - 2026-12-14 17:19:24 - evidência do Assessment A (F2, medida via CDP): submissão vazia gerou **5 toasts de erro simultâneos, 328px de altura, todos ainda presentes após 6s**, cobrindo chevrons/ações; repetir o clique multiplica a pilha sem teto. Consolidação/dedupe das validações fica no IMP-006; o auto-fecho 8s deste IMP segue o critério (1).
  - 2026-12-14 17:22:20 - usuário confirmou na pergunta do critique: erro/aviso fecha em **~8s** (premissa vira decisão explícita).

### Delegações desta run

| Papel | Instância (sessão) | Estado |
|---|---|---|
| Assessment A (design review, rubric) | `ses_d89cf721dffeRlTntE7inHbdTI` | CONCLUÍDO (trecho inicial reenviado e registrado em 2026-12-14 17:19:24; 21/40, F1–F17) |
| Assessment B (detector + evidência de browser) | `ses_d89cf721bffe62ng41LUUfnGKU` | CONCLUÍDO (retorno registrado em 2026-12-14 17:18:18; detector 0 achados no escopo, evidência CDP) |
| Executor E1 (IMP-005/006/007/008/009) | `ses_d89c6b9a2ffeiKdg4EwPuItBsz` | VALIDADA (revisor final Entregas 1–2 PASS) |
| Executor E2 (IMP-010/011/015-parcial) | `ses_d89c07cd1ffegNYyCvY5hpLRrA` | VALIDADA c/ ressalva IMP-010 ordem (corrigida pela E4; demais itens PASS) |
| Executor E3 (IMP-012/013/014/015-restante) | `ses_d89bcbf8effeubtrlp1ne5M3xU` | VALIDADA (revisor final Entregas 1–2 PASS) |
| Revisor final (Entrega 1 cega) | `ses_d89b6f741ffe1sIlTODtoNpjtw` | Concluído em 2026-12-14 18:02:53 — remedida IMP-016 PASS + re-score 29/40 |
| Executor E4 (IMP-016 ordem endereço) | `ses_d89a771b0ffecFVwb6zCLcGmj7` | VALIDADA (remedida do revisor PASS, 2026-12-14 18:02:53) |

- **Doctor impeccable (2026-12-14 17:15:29):** `impeccable doctor --json` em `C:\CRUD` — 1 finding, severidade `route`, nenhum `auto` (nada reparado): `product-schema-legacy` em `PRODUCT.md` (sem schema stamp nem seções Positioning/Operating Context/Evidence on Hand/Product Principles). Correção cabe ao comando `init` (interativo, preserva respostas confirmadas) — não executado sem pedido explícito. `ruleRegistryAvailable: true`; aviso de versão do launcher (engine 0.1.28 vs pin 0.1.42) é drift de ferramenta, fora do escopo do doctor.

- **Init impeccable (2026-12-14 17:18:18):** usuário respondeu as 3 perguntas materiais — usuário principal = **você mesmo, uso pessoal**; Positioning aprovado como proposto; Product Principles + Evidence on Hand aprovados como propostos. `PRODUCT.md` atualizado preservando todo o conteúdo confirmado do grill-me/Q87: adicionados schema stamp `<!-- impeccable:product-schema 1 -->`, `## Platform` (web), `## Users`, `## Product Purpose`, `## Positioning`, `## Operating Context`, `## Product Principles`, `## Evidence on Hand` (com ausências a não fabricar) e `## Accessibility & Inclusion`. **Doctor refeito:** `findings: []`, `platform: web`, `ruleRegistryAvailable: true` — gap `product-schema-legacy` fechado. Registrado: a seção-legada "Alertas (toasts)" do PRODUCT.md ainda diz erro/aviso manual; será atualizada quando o IMP-005 for implementado (o relato do usuário substitui a premissa Q52).

#### Assessment B — detector + evidência de browser (`ses_d89cf721bffe62ng41LUUfnGKU`, registrado em 2026-12-14 17:18:18)

- **Detector (engine pinada 0.1.42 executou; binário 0.1.28 pulado):** `detect --json client/src index.html` → exit 0, `[]`, 0 achados em 7 arquivos `.css/.ts/.tsx`. O próprio detector declarou escopo regex-only: regras de página parseada (`tiny-text`, `low-contrast`, element rules) não rodaram em arquivos — "`[]` é undercount, não clean bill of health". Scans URL suplementares (127.0.0.1:5173) 1280×800 e 390×844 → exit 0, `[]`. Probe sintético em TEMP → exit 2 com 4 achados (`gradient-text`, `low-contrast` 3,7:1, `ai-color-palette`) provando que a engine roda; achado nenhum do projeto a classificar como verdadeiro/falso-positivo. `dist/`, `server/`, `server-dist/` fora do escopo escaneado.
- **Browser (sem ferramenta de navegador no ambiente → Chrome headless via CDP, método declarado):** screenshots TEMP 1280×800, 390×844 e 320×700; `docScrollWidth == innerWidth` nos 3 → sem overflow horizontal de página, mas em 390/320 a tabela rola por dentro (`Idade`/Ações fora da área visível, só Nome/CPF/Nascimento em 320). Console: 0 exceções, 0 linhas "impeccable". **Overlay não afirmado** — `detect --help` desta versão não expõe live-server/`detect.js`; fallback foram os scans URL bem-sucedidos.
- **Limitações declaradas:** cobertura só da tela inicial/lista (formulário, aba Auditoria, estados vazio/erro/carregamento e listas longas não escaneados/capturados; nenhuma interação — mandato leitura); scan URL a 320px pulado (compensado com screenshot CDP); headless ≠ navegador humano. Servidores 5173/3001 eram pré-existentes e **não** foram encerrados por B (desvio declarado para não derrubar a sessão dona); só o Chrome próprio foi encerrado. Banco: hash falhou por lock do servidor, mas tamanho/mtime idênticos antes/depois (28.672 B) e backup em TEMP — nenhuma escrita, nenhuma restauração necessária.
- **Síntese parcial (pré-Assessment A):** detector não prova nada além do escopo regex/URL inicial; a ausência de overflow de página em 320px foi medida, e a tabela com scroll interno permanece observação de usabilidade para a síntese com A.

#### Assessment A — design review (`ses_d89cf721dffeRlTntE7inHbdTI`, registrado em 2026-12-14 17:19:24)

- **Método:** instância isolada (sem detector, régua `critique-rubric.md`, contexto `PRODUCT.md`); código de `App.tsx`/`styles.css` lido na íntegra + inspeção visual real via Chrome headless/CDP contra o dev server pré-existente (lista, formulário novo, submissão vazia, edição, Auditoria, 320px). Banco só lido via GET/submissão rejeitada no cliente; hash idêntico, nada restaurado. Não exercitados: excluir/restaurar de verdade, ViaCEP, contraste numérico (consta do IMP-003/004), leitor de tela real, toque físico.
- **Especificidade:** "intercambiável na forma, brasileiro-específico no conteúdo" — o template administrativo é genérico (em parte exigência do brief "anti-cara de IA"), mas máscaras BR, "Buscar" inline, linhas com trava, auditoria com origem e restauração nomeada são deste produto. O defeito central: a ideia mais específica (salvar em duas fases) é a menos visível; a auditoria fala a língua do banco.
- **Heurísticas (0–4):** H1 2, H2 2, H3 2, H4 2, H5 3, H6 2, H7 2, H8 3, H9 2, H10 1 — **total 21/40 (52,5%, faixa "Aceitável")**. Sem `n/a` (Operate).
- **Forças:** disciplina Operate da lista (busca instrutiva, paginação com `aria-live`, abas por teclado, foco 3px); formulário honesto nos exemplos (placeholders canônicos, máscaras, listas fechadas, idade recalculada); segurança nos momentos de aposta (modal com nome+CPF+consequência, preservação ao trocar de aba, restauração nomeando o dono).
- **Carga cognitiva:** 5/8 falhas em formulário/auditoria (foco único, chunking, "uma coisa de cada vez", memória de trabalho, divulgação progressiva na edição); decisões >4 opções em linha de endereço (~10 controles), Auditoria (5 accordions abertos) e formulário de edição. Jornada: entrada calma → vale no formulário (modelo invisível + 5 alarmes permanentes) → pico no fim feliz e no modal.
- **Findings:** F1–F17 (17), sendo P1: F1–F5; P2: F6–F12; P3: F13–F17; P0: nenhum. Triagem abaixo vira IMPs; F2 é o IMP-005 já aberto.

#### Direção do usuário pós-critique (2026-12-14 17:22:20)

Respostas às perguntas do critique: **escopo = todos os 17 findings** · **direção visual = identidade nas duas fases** (dar forma própria ao Confirmar→Salvar pessoa, sem redesign geral) · **toast erro/aviso = ~8s** · **restrição = não mexer API/banco** (só `client/src/**`). Ações recomendadas mapeadas: `$impeccable harden` (IMP-005/006/008/011/013-Enter), `$impeccable clarify` (IMP-007/010/015-copy), `$impeccable onboard` (IMP-009/015-ajuda), `$impeccable adapt` (IMP-012), `$impeccable layout` (IMP-013-paginação/IMP-015-alvos), fechando com `$impeccable polish`. Execução em fatias sequenciais E1→E2→E3 (mesmos arquivos, sem paralelismo que colida), depois revisor independente novo + re-critique/resumo de trend.

#### IMP-006 - Erros de validação junto ao campo (resumo + aria) — F1

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `App.tsx:341-343` e formulário `:390-397`
- **Impacto:** erro só em toast, sem marca no campo, sem foco/rolagem nem abertura do accordion certo; leitor de tela sem vínculo campo↔mensagem.
- **Critérios de aceitação:** (1) resumo de erros no topo do formulário com links que abrem o accordion e focam o campo; (2) `aria-invalid` + `aria-describedby` nos campos com erro; (3) toast reservado a erro de servidor (validação vira resumo/campo); (4) typecheck+build exit 0; (5) revisor independente mede via CDP (submeter vazio → resumo visível, foco no 1º campo, accordion aberto).
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F1, evidência CDP: submissão vazia gerou 5 toasts) -> APPROVED (triagem; execução após direção do usuário)

#### IMP-007 - Modelo em duas fases visível (renomear + estado por linha) — F3+F11

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** botões de linha `App.tsx:490-493,559-562`; principal `:661-663`; linhas `:473,580`
- **Impacto:** "Salvar" nomeia duas ações opostas (travar na tela × gravar no banco) sem legenda nem selo; descoberta do modelo só por punição.
- **Critérios de aceitação:** (1) ação da linha renomeada (ex.: "Confirmar") e principal "Salvar pessoa"; (2) microcopy no topo do formulário explicando as duas fases; (3) chip textual "Salvo"/"Não salvo" por linha; (4) typecheck+build exit 0; (5) revisão independente confere textos/estados via CDP.
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F3/F11) -> APPROVED

#### IMP-008 - Confirmar descarte no Cancelar — F4

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `App.tsx:658-660`
- **Impacto:** um clique apaga o formulário longo inteiro sem recuperação.
- **Critérios de aceitação:** (1) havendo alteração não salva, confirmação "Descartar alterações?" reusando o padrão do modal de exclusão; (2) formulário limpo cancela direto; (3) typecheck+build exit 0; (4) revisor mede via CDP (sujo→modal; limpo→sai).
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F4) -> APPROVED

#### IMP-009 - Seções obrigatórias sinalizam pendência — F5

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `App.tsx:447,514` (`defaultOpen={isEdit}`), triggers `:102-105`
- **Impacto:** no cadastro novo, Contatos/Endereços fechados mostram só a contagem; usuário crê que o formulário acabou.
- **Critérios de aceitação:** (1) badge textual no trigger quando seção obrigatória está pendente vs. concluída; (2) submissão com erro abre automaticamente a seção do erro (com IMP-006); (3) typecheck+build exit 0; (4) revisor mede via CDP.
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F5) -> APPROVED

#### IMP-010 - Auditoria legível para humanos — F6+F7

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:739-792` (`groupLogs`/render), `:677`, `:767-778`
- **Impacto:** campos em ordem inversa à do formulário; registros por `Pessoa #N`/`Tabela #id`; linha duplicada "somente dígitos" nos telefones.
- **Critérios de aceitação:** (1) ordem dos campos do formulário dentro do grupo (grupos seguem recentes-primeiro); (2) cabeçalho com nome/CPF mascarado do dono; (3) suprimir linha de dígitos quando houver valor formatado; (4) typecheck+build exit 0; (5) revisor confere em CDP com massa real de auditoria.
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F6/F7) -> APPROVED

#### IMP-011 - Canal único de erro por classe de falha — F8

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:1162-1173` (inline) vs. `:1020,:822` (toast)
- **Impacto:** API fora do ar aparece de dois jeitos (inline com retry × toast); usuário não aprende onde olhar.
- **Critérios de aceitação:** (1) regra explícita registrada no código: erro de leitura → bloco inline com retry na região; toast só para ação do usuário; (2) edição/auditoria seguem a regra; (3) typecheck+build exit 0; (4) revisor mede com API derrubada/derrubável controlado (preservando o banco).
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F8) -> APPROVED

#### IMP-012 - Ações da lista visíveis a 320px — F9

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `styles.css:185-189` (`min-width:560px`), mídia `:426-434`
- **Impacto:** a 320px Idade e Ações (Editar/Excluir) ficam além da rolagem interna, sem denúncia visual; página não rola.
- **Critérios de aceitação:** (1) ≤560px: lista em blocos ou Nome/CPF/Ações sempre visíveis (Nascimento/Idade secundários); (2) sem overflow horizontal de página; (3) build exit 0; (4) revisor mede CDP 320px (Editar/Excluir alcançáveis sem rolar a tabela).
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F9, evidência visual CDP; B confirma scroll interno) -> APPROVED

#### IMP-013 - Enter não submete; paginação saltável — F10

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:390-396`, `:1233-1253`
- **Impacto:** Enter num campo dispara o Salvar principal (e a enxurrada de toasts); navegar 50 páginas = 50 cliques.
- **Critérios de aceitação:** (1) Enter não submete (guard no keydown ou submit só por botão/Ctrl+Enter — aplicar o padrão menos invasivo); (2) paginação com primeira/última; (3) typecheck+build exit 0; (4) revisor mede via CDP.
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F10) -> APPROVED

#### IMP-014 - Modal de exclusão prende e devolve o foco — F12

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:1269-1310`
- **Impacto:** Tab vaza para a página atrás do backdrop; fechar não devolve o foco ao botão Excluir.
- **Critérios de aceitação:** (1) foco preso entre Cancelar/Excluir enquanto aberto; (2) ao fechar, foco volta ao gatilho; (3) typecheck+build exit 0; (4) revisor mede via CDP (Tab cicla; Esc devolve foco).
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F12, leitura de código) -> APPROVED

#### IMP-015 - Micro-ajustes P3 (F13–F17)

- **Status:** VERIFIED · **Priority:** LOW · **Local:** `App.tsx:411,885,1287`, `styles.css:141,406-419`, rótulos de campos
- **Impacto:** `autocomplete="name"` no cadastro de terceiros; ajuda de restauração enterrada; alvos 32–36px abaixo do padrão do produto; jargão EN ("Soft deletes"/"(soft delete)"); rótulos repetindo o índice ("CEP do endereço 1").
- **Critérios de aceitação:** (1) remover `autocomplete` do Nome; (2) linha de ajuda no topo da Auditoria nomeando as seções acionáveis e quando usar cada restauração (ação "Desfazer" no toast só se trivial sem nova rota); (3) `.btn--small` e fechar-toast ≥40px; (4) pt-BR sem jargão ("Exclusões", consequência explicada); (5) rótulos curtos com índice só no título do grupo; (6) build exit 0; (7) revisor confere por leitura+CDP.
- **Historico:** 2026-12-14 17:19:24 - IDENTIFIED (Assessment A F13–F17) -> APPROVED

#### Evidência declarada E1 — executor `ses_d89c6b9a2ffeiKdg4EwPuItBsz`, 2026-12-14 17:29:16

- **Arquivos:** `client/src/App.tsx`, `client/src/styles.css` (+ `dist/**` do build); nada de API/banco/lib; `npm run typecheck` e `npm run build` exit 0 declarados.
- **IMP-005:** timers por toast (erro/aviso 8000ms; sucesso/info 5000ms; fechar manual limpa timer), dedupe por `kind+message` renovando timer, viewport com `max-height`/`overflow-y:auto`; tokens ×1,2 intocados.
- **IMP-006:** erros estruturados `{fieldId?, section, message}` na origem; validação não vira toast (restam servidor/rede/ViaCEP-offline); resumo `.form-errors` com links que abrem seção/rolam/focam; `aria-invalid`+`aria-describedby`+mensagem inline por campo; endereço com erros por campo explícitos (`addressFieldErrors`).
- **IMP-007:** linha "Salvar"→"Confirmar", principal→"Salvar pessoa"; faixa `.form-steps` em duas etapas com contadores; chip "Salvo"/"Não salvo" por linha; tokens existentes, sem gradiente/glass/emoji.
- **IMP-008:** snapshot serializado ao montar (sem chaves de linha/`searching`); sujo→modal "Descartar alterações?" (padrão do modal de exclusão, foco no seguro, Esc/backdrop fecham); limpo→direto.
- **IMP-009:** `Accordion` controlável opcional (`open`/`onOpenChange`; Auditoria segue não-controlada) sem mudar comportamento inicial; badges "pendente"/"concluído" em Contatos/Endereços; submissão com erro auto-abre as seções com erro.
- **Observações/findings declarados do executor:** (a) `addressFieldErrors` reproduz as mensagens da lib campo a campo — risco de drift se a lib mudar textos; (b) "Confirmar" linha inválido também popula o resumo e move o foco — consistente, mas pode surpreender; (c) falha de busca ViaCEP segue toast (PRODUCT.md), CEP ≠8 dígitos no clique virou erro inline.
- **Triagem:** evidência aceita como **declarada**; IMP-005…009 em REVIEW_PENDING — medição em navegador/CDP (tempos reais, foco, auto-abertura, modal de descarte) é do revisor independente final, junto de E2/E3.

#### Evidência declarada E2 — executor `ses_d89c07cd1ffegNYyCvY5hpLRrA`, 2026-12-14 17:33:24

- **Arquivos:** `client/src/App.tsx`, `client/src/styles.css` (+ `dist/**`); `lib/auditDisplay.ts` não alterado; typecheck+build exit 0 declarados; nenhum servidor subido, banco intocado.
- **IMP-010:** `AUDIT_FIELD_ORDER` (Persons/Contacts/Addresses na ordem do formulário) + ordenação estável dentro do grupo; `DigitsValue` suprimido quando `FormattedValue` no mesmo grupo/registro; `buildPersonIdentityMap` (PersonId→Nome/CPF mascarado das linhas Insert) no cabeçalho, fallback `Pessoa #N`; grupos seguem recentes-primeiro.
- **IMP-011:** componente único `InlineReadError` (regra em comentário no código) nos 3 pontos de leitura — lista (retry `reloadKey`), abrir edição (`editError`, retry `getPerson`), auditoria (`auditError`, retry `loadAll`); `pushToast('error')` restantes só em mutações.
- **IMP-015 parcial:** linha de ajuda `.audit-help` no topo da Auditoria; "Soft deletes"→"Exclusões" (+ nota vazia pt-BR); modal de exclusão sem "(soft delete)"; toast de exclusão com ação "Desfazer em Auditoria" (troca de aba + abre/rola/foca trigger de Restaurar total; `action?` opcional sem refactor dos toasts). Restam do IMP-015 para E3: autocomplete (F13), alvos ≥40px (F15), rótulos curtos (F17).
- **Desvios/observações declaradas:** clique programático no trigger + `setTimeout` 50ms p/ a ação do toast (depende dos ids atuais; guarda silenciosa se trigger sumir — revisor deve medir o clique); ViaCEP segue toast (PRODUCT.md); **identidade pelo nome de inserção** — pessoa renomeada exibe o nome antigo no cabeçalho histórico (listas de restauração seguem com o nome atual).
- **Triagem:** evidência aceita como **declarada**; IMP-010/011 e parte do IMP-015 em REVIEW_PENDING. A observação do nome de inserção fica para o revisor decidir se vira IMP novo (usar o valor de Name mais recente dos logs) ou aceitação histórica.

#### Evidência declarada E3 — executor `ses_d89bcbf8effeubtrlp1ne5M3xU`, 2026-12-14 17:40:08

- **Arquivos:** `client/src/App.tsx`, `client/src/styles.css` (+ `dist/**`); typecheck+build exit 0 declarados; sem servidor mutante/sem medição em navegador nesta fatia.
- **IMP-012:** `@media (max-width:560px)` — tabela vira blocos em grid 2 colunas (Nome/CPF topo, Nascimento/Idade secundários com `data-label`, Ações linha cheia `flex:1` min-height 44px), `thead` visually-hidden, `min-width:0`/`overflow-x:visible` na faixa.
- **IMP-013:** guard de Enter em INPUT/SELECT (`preventDefault`), TEXTAREA livre, botão nativo preservado; Ctrl/Cmd+Enter submete (guarda `!saving`); paginação Primeira/Última com disabled nos extremos + `flex-wrap` a 320px.
- **IMP-014:** helper `useModalFocusTrap` nos 2 modais (Tab/Shift+Tab cíclico, Esc preservado, `captureTrigger` no clique e retorno de foco ao fechar por qualquer caminho não-destrutivo).
- **IMP-015 restante:** removido `autoComplete="name"` do Nome; `.btn--small` 40px e `.toast__close` 40×40; rótulos visíveis curtos com índice em `aria-label` e legend de grupo mantida; nenhuma cor nova declarada.
- **Desvios/observações declaradas:** (a) executor não localizou `craft-floor.md` no workspace (busca em C:\CRUD) e seguiu a restrição do despacho — arquivo existe em `C:\Users\Edmundo\.agents\skills\impeccable\reference\`, conferência visual cabe ao revisor; (b) fechar modal destrutivo (Excluir/Descartar) perde o gatilho do DOM → foco no `body` (guard `isConnected`); (c) Enter em SELECT pode suprimir abertura do dropdown em alguns navegadores (trade-off do critério); (d) "Nascimento" a 320px pode quebrar em 2 linhas na meia-coluna.
- **Triagem:** evidência aceita como **declarada**; IMP-012/013/014/015 em REVIEW_PENDING até o revisor independente final (Entrega 1 cega às evidências E1–E3).

### Fase E (run toast-impeccable) — Entrega 1 do revisor final, registrada antes da revelação

Revisor `ses_d89b6f741ffe1sIlTODtoNpjtw`, conclusão própria registrada em 2026-12-14 17:53:25 (método: Chrome headless CDP porta 9237 própria, app em 127.0.0.1:3101 build de produção sobre **cópia sandbox do banco em TEMP** — banco entregue nunca escrito; hash `BEFB9880…06A` idêntico antes/depois, 28.672 B, 1 pessoa + 15 auditorias; servidores alheios 5173/3001 intocados; typecheck+build exit 0 medidos):

- **IMP-005 PASS:** sucesso removido em 5,01s; erro duplicado (2º disparo ~1,3s) = 1 elemento (dedupe) e remoção ~8s após o 2º disparo; fechar manual 0,00s.
- **IMP-006 PASS:** resumo com 10 links, foco em `#person-name`, `aria-invalid`+`aria-describedby` ("Informe o nome."), 0 toasts de validação; link de Contatos reabre accordion fechado e foca `#contact-value-1`; mensagens inline de endereço **idênticas** à lib via `tsx` (CEP→Número→Logradouro→Bairro→Cidade→UF→null).
- **IMP-007 PASS:** "Confirmar"→"Editar", "Salvar pessoa", faixa de etapas, contadores 0/1·0/1→1/1·1/1, chips Salvo/Não salvo.
- **IMP-008 PASS:** sujo→modal com foco em "Continuar editando"; Tab cicla só no diálogo; Esc/"Continuar editando" devolvem foco ao Cancelar; limpo→direto.
- **IMP-009 PASS:** badges pendente→concluído por seção; submit com erro abre a seção.
- **IMP-010 FAIL parcial (só subcritério da ordem em Endereços):** cabeçalho Nome—CPF ✓; sem linha só-dígitos ✓; ordem Pessoa e Contato = formulário ✓; **Endereço na auditoria: CEP→Logradouro→Número, mas no formulário (coordenadas medidas): CEP→Número (1ª linha)→Logradouro (2ª linha)**. Observação: após renomear, cabeçalhos históricos mantêm o nome de criação (a linha de Update mostra a transição).
- **IMP-011 PASS:** interceptação Fetch abortando GET → inline `role=alert` + retry funcional em edição e auditoria, 0 toasts; regra em comentário (`App.tsx:190`).
- **IMP-012 PASS:** 320×700 `docScrollWidth=320`, tabela em blocos, Editar/Excluir visíveis (44px) sem rolar nada.
- **IMP-013 PASS:** Enter não submete; Ctrl+Enter submete; Primeira/Última corretas com 12 pessoas/2 páginas.
- **IMP-014 PASS:** modal de exclusão com foco inicial seguro, Tab preso, Esc devolve foco ao Excluir da linha.
- **IMP-015 PASS:** sem `autocomplete` no Nome; rótulos curtos + `aria-label` contextual; ajuda no topo da Auditoria; "Exclusões"; btn--small 40px (44px a 320px), fechar-toast 40px; ação "Desfazer em Auditoria" troca de aba e foca `audit-restore-total-trigger`.
- **Limitação de transparência declarada:** leitura inicial excedeu o intervalo pretendido e atingiu texto pré-implementação de Assessment A/B no Ledger — sem evidência de executor; conclusões derivam das medições próprias em sandbox.

### Fase E (run toast-impeccable) — Entrega 2 do revisor final (registrada em 2026-12-14 17:57:03)

- **Comparação:** evidências E1/E2/E3 honestas e conferentes com o medido, exceto a ordem do endereço. Builds exit 0 concordantes.
- **Julgamento da ordem (questão específica): FAIL bloqueante do IMP-010.** O critério aprovado manda "ordem dos campos do formulário"; o exemplo do F6 original (CEP, Logradouro, Número…) é sugestão hierarquicamente inferior e não corresponde ao formulário real (CEP→Número na 1ª linha, Logradouro na 2ª) — provado por coordenadas/DOM. O próprio código declara a intenção certa ("Ordem dos campos como no formulário") e a viola em Addresses. Legitimação só via emenda formal do critério — não adotada (correção de 1 linha preferida).
- **Demais desvios julgados legítimos/não-bloqueantes:** `addressFieldErrors` (igualdade total hoje; drift = dívida futura); nome de inserção no cabeçalho (aceitação histórica — a linha de Update mostra a transição; listas usam nome atual); foco no `body` após fechamento destrutivo (gatilho desmontado; retorno cumpre nos caminhos não-destrutivos); Enter em SELECT (critério cumprido; efeito colateral não medido); clique programático do "Desfazer" (resultado medido funcionando; implementação frágil = observação de robustez); craft-floor não lido pela E3 (fora do workspace; revisor conferiu o arquivo e nenhum ban foi violado).
- **Veredito:** IMP-005,006,007,008,009,011,012,013,014,015 **PASS**; IMP-010 **FAIL** restrito ao critério (1)/Endereços. Correção exigida única: em `AUDIT_FIELD_ORDER.addresses` trocar `street`/`number` de posição. Nenhum finding novo além dos da Entrega 1.

#### IMP-010 - Auditoria legível para humanos — F6+F7

- **Status:** VERIFIED
- **Historico (acréscimo):**
  - 2026-12-14 17:57:03 - REVIEW_PENDING -> REOPENED (Entrega 1 mediu e Entrega 2 adjudicou: critério (1) falha só em Endereços — auditoria CEP→Logradouro→Número vs formulário CEP→Número→Logradouro; correção no IMP-016)
  - 2026-12-14 18:02:53 - REOPENED -> VERIFIED (remedida do revisor: grupo Endereço exibe CEP→Número→Logradouro→Complemento→Bairro→Cidade→UF em sandbox/CDP; demais subcritérios já PASS)

#### IMP-016 - Ordem do endereço na auditoria = ordem do formulário

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/App.tsx` — `AUDIT_FIELD_ORDER.addresses` (~:1203)
- **Autor:** revisor final `ses_d89b6f741ffe1sIlTODtoNpjtw` (medição Entregas 1–2) -> **Executor:** instância nova E4, distinta da E2 (autora da ordem) e do revisor
- **Impacto:** leitura da auditoria diverge do formulário no único subcritério reprovado do IMP-010; o comentário do código declara a ordem do formulário e não a cumpre.
- **Critérios de aceitação:** (1) `AUDIT_FIELD_ORDER.addresses` = `['zipcode','number','street','complement','neighborhood','city','state']` (troca de posição de `street`/`number`, nada mais); (2) typecheck+build exit 0; (3) revisor independente remede em CDP/sandbox: grupo Endereço exibe CEP→Número→Logradouro→Complemento→Bairro→Cidade→UF; (4) nenhum outro arquivo/comportamento alterado.
- **Historico:**
  - 2026-12-14 17:57:03 - IDENTIFIED (revisor, Entrega 2) -> APPROVED (coordenadora; menor fix prescrito pelo revisor)
  - 2026-12-14 18:02:53 - APPROVED -> VERIFIED (E4 aplicou a troca; revisor remediu a ordem exibida em CDP/sandbox)

#### IMP-017 - Robustez pós-gate da rodada visual (observações não-bloqueantes)

- **Status:** REJECTED
- **Priority:** LOW
- **Local:** `client/src/lib/validation.ts`+`App.tsx` (`addressFieldErrors`); identidade da auditoria; `useModalFocusTrap`; guard de Enter; ação do toast "Desfazer"
- **Autor:** revisor final (Entrega 2) -> triagem da coordenadora
- **Impacto:** nenhum comportamento atual reprovado; são dívidas de manutenção/robustez: fonte única das mensagens de endereço na lib, cabeçalho de auditoria com nome mais recente, foco em elemento estável após fechamento destrutivo, conferência do Enter em SELECT, e "Desfazer em Auditoria" baseado em estado/ref em vez de clique programático+timer.
- **Critérios de aceitação:** n/a enquanto deferido; reabrir como IMP próprio por item se forem executados.
- **Premissa registrada:** adiados por decisão do revisor ("não devem virar condição de aceite") endossada pela coordenadora; o gate fecha com IMP-016.
- **Historico:**
  - 2026-12-14 17:57:03 - IDENTIFIED (revisor, Entrega 2) -> DEFERRED (coordenadora)
| 2026-12-18 18:07 | DEFERRED (sem mudança) | coordenadora (S01) | revisto a pedido do usuário: nenhum comportamento atual falha; IMP-002 sem toast info emitido em nenhum fluxo. Recomendação: manter adiado (ou REJECTED se o usuário preferir) |
| 2026-12-21 20:25 | DEFERRED → REJECTED | coordenadora (S06) | revisto na S06: foco após fechamento destrutivo, guarda do Enter e Desfazer foram resolvidos depois (IMP-071, 075, 092); fonte única das mensagens de endereço é só organização; o cabeçalho com nome antigo virou parte do IMP-102 |

#### Evidência declarada E4 — executor `ses_d89a771b0ffecFVwb6zCLcGmj7`, 2026-12-14 17:59:12

- `client/src/App.tsx:1203`: `addresses: ['zipcode','number','street','complement','neighborhood','city','state']` (única linha alterada; comentário `:1199` não enumera a ordem e segue verdadeiro); `dist/**` do build. Typecheck+build exit 0 declarados. Critérios (3) remedida CDP e (4) confirmação final: do revisor/coordenadora. Nenhum desvio declarado.
- Triagem: evidência aceita como **declarada**; IMP-016 em REVIEW_PENDING até a remedida do revisor final.

### Remedida IMP-016 + re-score + encerramento (2026-12-14 18:02:53)

- **Remedida PASS (revisor `ses_d89b6f741ffe1sIlTODtoNpjtw`):** array exato em `App.tsx:1203`; persons/contacts intactos; typecheck/build exit 0 medidos; ordem exibida na Auditoria (sandbox, pessoa "Rev16 Teste" com Complemento): **CEP→Número→Logradouro→Complemento→Bairro→Cidade→UF**; grupo histórico reordenado retroativamente (ordenação é de exibição); hash do banco entregue idêntico (`BEFB9880…06A`), portas próprias fechadas. IMP-016 critérios 1–4 PASS → **IMP-010 VERIFIED**.
- **Re-score heurístico (re-critique-lite do revisor, sobre as medições das Entregas 1–2 + remedida):** H1 2→3, H2 2→3, H3 2→3, H4 2→3, H5 3→3, H6 2→3, H7 2→3, H8 3→3, H9 2→3, H10 1→2 — **total 21/40 (52,5%) → 29/40 (72,5%), Δ+8**. Nenhuma heurística em 4 (fixes de hardening/copy/consistência, sem redesenho de fluxo — teto prudente).
- **Detector pós-fixes (coordenadora):** `detect --json` URL 1280×800 = `[]`, URL 390×844 = `[]`, arquivos `client/src`+`index.html` = `[]` (mesmo escopo/ressalva regex-only da baseline). Snapshot original em `.impeccable/critique/2026-12-14T20-21-24Z__client-src-app-tsx.md`; o re-score lite foi registrado aqui (sem novo snapshot de critique completo).
- **Estado final da run:** CONCLUÍDA_COM_DEFERRED. IMP-005…IMP-016 **VERIFIED**; IMP-017 **DEFERRED** (robustez pós-gate, premissa registrada). Nenhum finding em APPROVED/IN_PROGRESS/REVIEW_PENDING/REOPENED.
- **Instâncias:** Assessment A `ses_d89cf721dffeRlTntE7inHbdTI`, B `ses_d89cf721bffe62ng41LUUfnGKU`; executores E1 `ses_d89c6b9a2ffeiKdg4EwPuItBsz`, E2 `ses_d89c07cd1ffegNYyCvY5hpLRrA`, E3 `ses_d89bcbf8effeubtrlp1ne5M3xU`, E4 `ses_d89a771b0ffecFVwb6zCLcGmj7`; revisor final `ses_d89b6f741ffe1sIlTODtoNpjtw` — autor ≠ executor ≠ revisor em todos os IMPs; coordenadora única escritora de Ledger/skill/PRODUCT (init + linha de toasts).
- **Banco entregue:** intocado por E1–E4 (só build) e pelo revisor (sandbox TEMP); hash `BEFB9880…06A` (28.672 B, 1 pessoa + 15 auditorias da sessão do usuário) conferido ao fim. Servidores dev do usuário (5173/3001) seguem no ar por decisão (não são desta run).
- **Limitações finais declaradas:** re-critique foi lite (re-score do revisor sobre as próprias medições + detector da coordenadora), não nova dupla assessment completa; Enter em SELECT e foco pós-fechamento destrutivo não medidos diretamente (julgados aceitáveis); robustez do "Desfazer" via clique programático segue como IMP-017.
- **Iterações:** 1 rodada de critique+fixes (E1–E4) dentro do orçamento de 3.

### Recritique — Assessments A/B (registrados em 2026-12-14 21:06:42)

- **Assessment A** (`ses_d8901f960ffeY89gYmS9ftkXAh` é B; A = `ses_d8901f961ffeXE5ImTnlTw7Bkk`): CDP headless (sem browser no catálogo da instância), inspeção visual de lista/form/envio vazio/edição/Auditoria/320px/Tab/Enter; hash do banco idêntico `BEFB9880…06A`, nada persistido, Chromes próprios encerrados. Cego a snapshots/Ledger/detector. **16/40** (H1 2,H2 2,H3 2,H4 1,H5 2,H6 1,H7 1,H8 2,H9 2,H10 1), especificidade "baixa", 22 findings (P1: só F1; P2: F2,F3,F5,F6,F8,F9,F10,F11,F13,F14,F20; P3: resto). Forças: trap/Esc dos modais; 320px sem overflow + erros inline com foco. Ressalvas do próprio A: F8/F10/F17/F21 são [código] (exclusão/restauração/409 não exercitados); sucesso/paginação real não exercitados.
- **Assessment B** (`ses_d8901f960ffeY89gYmS9ftkXAh`): CLI fonte exit 0 `[]` (8 paths, regex-only declarado) + URL 1280/390 exit 0 `[]`; browser via CDP próprio (catálogo sem browser: buscas zeradas) 1280/390/320 sem scroll horizontal; **preflight mutável OK → live-server (pid 14360, porta 8400) → `detect.js` injetado → console `[impeccable] No anti-patterns found`, sem CSP/core-unavailable → overlay OK** (primeira vez nesta máquina; sem aba [Human] headless, sem marcadores com 0 achados); `live-server stop --keep-inject` exit 0, SHA de `index.html` idêntico, portas 8400/CDP fechadas. Único achado fora de regra: 404 `favicon.ico`. Banco preservado (hash idêntico, GETs apenas, 5173 re-testado 200).

#### IMP-018 - Verdade terminológica do "salvo" e estado inicial neutro — F1+F2

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `App.tsx:672-680,710-721,860-862,948-950`
- **Impacto:** linha só travada na tela exibe "Salvo" sem ter ido ao banco — corrói a promessa central de confiabilidade; formulário novo nasce com badge amarelo "pendente" antes de qualquer toque e o status é dito 3× (badge+contadores+chips).
- **Critérios de aceitação:** (1) chip da linha vira linguagem verdadeira ("Confirmado nesta tela"/"Falta confirmar") e um único verbo para gravar ("Salvar pessoa"); (2) etapas do formulário em linguagem plana, sem "trava na tela/grava no banco" crus; (3) estado inicial neutro até a primeira interação (sem alarme amarelo de nascimento); (4) status dito uma vez por linha (chip), contadores mantidos só se não redundantes; (5) build exit 0; revisor independente mede textos/estados.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F1 P1/F2) -> APPROVED (triagem; execução após direção do usuário)
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-019 - Rede de segurança contra perda de dados — F3+F5

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `App.tsx:361-431` (estado volátil), remover linha `:870-879,958-967`
- **Impacto:** refresh/fechar aba destrói o rascunho inteiro sem aviso; "Remover" apaga linha preenchida/salva num clique, sem confirmação nem undo.
- **Critérios de aceitação:** (1) `beforeunload` quando `isDirty`; (2) rascunho persistido restaurável ao reabrir (localStorage, sem tocar API/banco) OU declaração explícita de escopo menor aprovada pelo usuário; (3) remover linha com conteúdo/id oferece desfazer (toast com ação restaurando snapshot da linha) ou confirmação; (4) build exit 0; revisor mede refresh e remoção nos dois estados.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F3/F5) -> APPROVED
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-020 - Erros sem duplicação e por tipo/campo — F6+F7+F21

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:441-450,591-595,620-624,662-664,723-743`
- **Impacto:** envio vazio duplica cada erro (resumo + campo) e força a abertura de 3 seções; mensagem de vazio ignora o tipo (Celular); CPF duplicado (409) volta como toast genérico em vez de erro no campo CPF.
- **Critérios de aceitação:** (1) fonte única de leitura do erro (inline com mensagem; resumo apenas como índice de links/contagem quando houver erro em seção fechada, sem repetir o texto); (2) auto-abertura só da primeira seção com erro, não das três; (3) mensagens de vazio cientes do tipo (Celular/Telefone fixo/E-mail/Outro); (4) 409 de CPF mapeado para erro inline em `person-cpf` com foco ("já cadastrado, inclusive excluído"); (5) build exit 0; revisor mede envio vazio, erro único e duplicado.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F6/F7/F21; F21 [código]) -> APPROVED
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-021 - Restaurar: nome honesto, caminho curto, linguagem plana — F8+F11

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:1404-1407,1413-1485,1626-1638`
- **Impacto:** "Desfazer em Auditoria" não desfaz — só troca de aba e rola até o fim da página longa; a ajuda fala "cascata/pessoa ativa" como se fosse língua comum.
- **Critérios de aceitação:** (1) ação do toast OU restaura de verdade em 1 clique (API já existente, sem mudá-la) OU é renomeada para "Restaurar em Auditoria" (decisão do usuário na pergunta pós-relatório); (2) ajuda da Auditoria em linguagem plana (o que cada restauração faz, quando usar); (3) ORDEM DOS ACCORDIONS PRESERVADA (decisão confirmada Q45–Q46: Inserções/Atualizações/Exclusões/Restaurar total/Restaurar individual) — mover o bloco para o topo só com emenda explícita do usuário; (4) build exit 0; revisor mede o clique da ação.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F8/F11) -> APPROVED
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-022 - Auditoria agrupada por operação+pessoa, com origem visível e CEP mascarado — F9+F10+F12

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:1156-1173,1250-1276,1312-1321,1368-1372`
- **Impacto:** uma inserção vira 4 grupos com o dono repetido 4× e a Pessoa por último; restaurações em "Atualizações" são indistinguíveis de edições; CEP sai cru (`04476217`) enquanto CPF/telefone vêm mascarados.
- **Critérios de aceitação:** (1) agrupar por operação+pessoa com cabeçalho único (Pessoa primeiro, filhos dentro) mantendo recentes-primeiro entre operações; (2) grupo Restore marcado visualmente como restauração DENTRO de Atualizações (decisão Q68 do usuário preservada — seção própria só com emenda explícita); (3) CEP mascarado na apresentação da auditoria; (4) build exit 0; revisor confere com massa real.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F9/F10/F12) -> APPROVED
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-023 - Foco e teclado honestos — F13+F14+F16+F17

- **Status:** VERIFIED · **Priority:** MEDIUM · **Local:** `App.tsx:258-262,686-700,1596-1610,1720,1744-1750,1875`
- **Impacto:** Ctrl+Enter existe mas é invisível; foco cai no BODY ao abrir o formulário e ao voltar; tabpanels são tab-stops fantasmas; clicar Editar apaga a lista sem indicar qual item está abrindo.
- **Critérios de aceitação:** (1) dica visível "Salvar pessoa · Ctrl+Enter" (e comportamento do Enter explicado/aviso mínimo); (2) foco inicial no título/1º campo ao abrir e retorno de foco coerente ao voltar à lista; (3) remover `tabIndex` fantasma dos tabpanels (roving das abas intacto); (4) "Abrindo…" só no botão clicado + `aria-busy` na tabela; (5) build exit 0; revisor mede Tab/foco via CDP.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F13/F14/F16/F17) -> APPROVED
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-024 - Micro-polish de honestidade visual — F4+F15+F18+F19+F22 + favicon (B)

- **Status:** VERIFIED · **Priority:** LOW · **Local:** `styles.css:110-121,135-140,483-484`; `App.tsx` rótulos/paginação/Idade; `index.html` (favicon)
- **Impacto:** destrutivo "Excluir" parece menos botão que "Editar"; 11 `*` sem legenda nem `required` programático; paginação desabilitada "Página 1 de 1" ocupa a tela (e quebra a 320px); botões de 40px < padrão 44px dos demais alvos; Idade é caixa vazia idêntica a input; 404 de `favicon.ico` no console.
- **Critérios de aceitação:** (1) danger-outline com borda em "Excluir" de linha (sólido só na confirmação do modal); (2) `required`/`aria-required` + legenda "* obrigatórios" (e `aria-label` sem apagar o asterisco em SR); (3) paginação oculta quando `totalPages<=1` (emenda de exibição a confirmar pelo usuário — PRODUCT.md manda mostrar "Página X de Y"); (4) piso de 44px em todos os botões incl. toast × e `.btn--small`; (5) Idade como texto estático ("— · calculada da data"), não caixa de input; (6) favicon inline (data URI SVG) eliminando o 404; (7) build exit 0; revisor confere tamanhos/DOM/console.
- **Historico:** 2026-12-14 21:06:42 - IDENTIFIED (Assessment A F4/F15/F18/F19/F22 + Assessment B favicon) -> APPROVED
- **Reescopo pós-Metro (2026-12-15, coordenação):** absorvidos por IMP-025: IMP-021 critério (2) ajuda plana e IMP-022 critério (2) marca Restore em Atualizações. Seguem abertos: IMP-018 integral, IMP-019 integral, IMP-020 integral, IMP-021(1) ação do toast, IMP-022(1)(3) agrupamento/CEP, IMP-023 integral (1 incluído na S1), IMP-024 quase integral (Metro só retokenizou; Excluir/fav/Paginação/44px/Idade-form não tocados). Ordem em fatias: **S1**=IMP-018+IMP-023(1) (`ses_d86753db4ffe2UUvWESHzNeRhg`) EXECUTADO — flag `touched` tri-estado nos chips ("Confirmado nesta tela"/"Falta confirmar"/"Aguardando preenchimento" neutro), microcopy plana das etapas, botão "Salvar pessoa · Ctrl+Enter"; typecheck/build 0; **S2**=IMP-019 (proteção completa) delegada a `ses_d866d6436ffeijNf4K6LjK9iqU` EXECUTADO — rascunho localStorage por alvo com debounce 200ms, beforeunload só se sujo (snapshot vs initial), restaura com toast "Descartar rascunho", remoção com snapshot+toast Desfazer 8s; typecheck/build 0 (refresh/undo reais p/ revisor); **S3**=IMP-020+IMP-021(1)+IMP-022(1)(3)+IMP-023(2)(3)(4) delegada a `ses_d866ac283ffe6U2Ws4eslHbehk` EXECUTADO — IMP-020 resumo-índice sem repetir erros + só 1ª seção auto-abre + vazio por tipo + 409 CPF inline via detecção de mensagem (lib sem status); IMP-021 renomeado "Restaurar em Auditoria"; IMP-022 agrupado operação|pessoa|origem (cabeçalho único, Pessoa primeiro) + CEP mascarado; IMP-023 foco inicial no Nome + retorno ao lançador, sem tabIndex fantasma, "Abrindo…" por pessoa + aria-busy; typecheck/build 0 (sem runtime — p/ revisor); **S4**=IMP-024 delegada a `ses_d8665ab83ffeOgaw1PTu3X8wxs` EXECUTADO — danger-outline no Excluir de linha, required/aria-required + legenda "* obrigatórios" + aria-labels com *, paginação oculta se 1 página, piso 44px (btn/btn--small/toast), Idade como texto estático, favicon inline data-SVG em index.html (raiz); typecheck/build 0 (sem navegador — p/ revisor); **S2**=IMP-019 (**decisão 2026-12-15: proteção completa** — localStorage restaurável + beforeunload + desfazer remoção); **S3**=IMP-020+IMP-021(1)+IMP-022(1)(3)+IMP-023(2)(3)(4) (**IMP-021 decisão: renomear** para "Restaurar em Auditoria"); **S4**=IMP-024 (**decisão: ocultar paginação com 1 página** — PRODUCT.md emendado pela coordenação em 2026-12-15). Revisão independente única ao fim das fatias (padrão E1–E4), salvo defeito bloqueante.
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### IMP-025 - Visualização do que foi excluído/restaurado e do que pode ser restaurado — relato de uso real

- **Status:** VERIFIED · **Priority:** HIGH · **Local:** `server/index.ts` (logs Restore origin null), `client/src/App.tsx` (accordion "Atualizações" mistura Update+Restore; prévia de restauração incompleta)
- **Impacto (relato do usuário em uso real):** "o que foi excluído e restaurado via cascata e individual não consigo saber o que é. Sem visualizar o que pode ser restaurado, o usuário não tem certeza visual se deve ser restaurado." Causas raízes confirmadas por leitura de código: (1) logs de Restore gravam `origin: null` — impossível distinguir cascata vs. individual no histórico; (2) accordion "Atualizações" funde `Update`+`Restore` sem marca visual — restauração é indistinguível de edição comum; (3) `showOrigin` só ativo em "Exclusões"; (4) prévia "Restaurar total" mostra só nome/CPF/data, não o que entra na cascata (3 contatos + 2 endereços, quais); (5) prévia "Restaurar individual" mostra rótulo resumido, sem o conteúdo completo do item.
- **Critérios de aceitação:** (a) servidor grava `origin` em logs Restore (`Cascade` para total, `Individual` para item); migração não-destrutiva; restaurações antigas (origin null) exibidas como "Restauração" sem origem inventada; (b) grupos Restore dentro de "Atualizações" marcados visualmente (tag "Restaurado" + origem "Em cascata"/"Individual" quando houver) — decisão Q68 preservada (sem seção própria sem emenda); (c) prévia de "Restaurar total" lista o que voltará (contagem + rótulos dos contatos/endereços em cascata); (d) prévia de "Restaurar individual" mostra o conteúdo completo do item (valor mascarado como no formulário); (e) ajuda da Auditoria em linguagem plana explicando total vs. individual e o que cada clique faz; (f) build exit 0; revisor independente mede com massa real (excluir pessoa → conferir prévia → restaurar total → conferir histórico marcado; excluir contato individual → conferir prévia → restaurar individual → conferir histórico; CPF/banco preservados).
- **Historico:** 2026-12-14 - IDENTIFIED (relato de uso real do usuário) -> APPROVED (triagem da coordenação; execução por executor delegado, autor ≠ executor ≠ revisor)
- **Delegação (2026-12-14):** executor `ses_d88eb65d3ffekUQ8qrN4R0aYfB` instruído com escopo fechado (`server/index.ts` origin nos logs Restore; `client/src/App.tsx` marca visual + prévias; aditivo em `/restores/persons` só se necessário), regras duras (backup+hash do banco REAL, sem matar dev 5173/3001, sem commit, typecheck+build exit 0). Revisão independente após retorno.
- **Retorno do executor (`ses_d88eb65d3ffekUQ8qrN4R0aYfB`):** alterados `server/index.ts` (helpers de label + `cascadeItems` aditivo em `/restores/persons` + `label` completo em `/restores/items` + `origin:"Cascade"`×3 no restore-total e `"Individual"`×2 no restore-item; sem migração — `Origin` já é TEXT sem CHECK), `client/src/lib/types.ts` (campo opcional), `client/src/App.tsx` (tag "Restaurado"+origem plana só quando existe; ajuda reescrita sem a palavra "cascata"; prévia total lista o que volta). Correção de premissa registrada: `label` de item não vinha da API (era `undefined` em runtime) — servidor agora o envia completo/mascarado. Typecheck/build exit 0; teste em sandbox TEMP (porta 3101, cópia do banco): 15 verificações PASS (prévia cascadeItems com 4 labels; restore-total → 5 linhas `origin=Cascade`; restore individual → 2 linhas `origin=Individual`). Integridade: hash do banco real idêntico antes/depois (`4CEE7011…CEDC`, 36.864 B — banco cresceu pelo uso do dono, nunca escrito pelo executor); servidores próprios mortos, 5173/3001 intocados. **Status: EXECUTADO — aguardando revisão independente** (autor ≠ executor ≠ revisor).
- **Revisão independente (`ses_d88e43e91ffeoXje9RPxMvyGN4`): PASS em (a)–(f).** (a) origem gravada e medida em execução (5 Cascade + 2 Individual); tag "Restaurado" sempre, origem só quando existe, null antigo sem invenção. (b) `cascadeItems` coerente com o critério do restore-total; ramo vazio só por leitura (inalcançável via API normal). (c) labels completos medidos no endpoint (`Celular: (11) 98765-4321`; `CEP 01001-000 — Praça da Sé, 100 — Sé, São Paulo/SP`). (d) ajuda plana sem "cascata" crua. (e) teste funcional próprio em sandbox exit 0. (f) hash do banco real idêntico (`4CEE7011…CEDC`, 36.864 B), porta 3101 livre, 5173/3001 intocados. Typecheck/build exit 0 (re-executados). Limitação declarada: renderização React conferida por leitura, sem navegador nesta revisão. **Status: VERIFIED (2026-12-14).**
| 2026-12-18 18:07 | APPROVED → VERIFIED | coordenadora (S01) | reconciliação: executado nas fatias S1–S4 de 2026-12-15 e aprovado pela revisão final SHIP (`ses_d86562d07ffelVy1ZHJpFN7alh`); Status ficou desatualizado. Conferido hoje no código (marcas presentes em App.tsx/styles.css/index.html/server) e suíte smoke 62 passed |

#### Medição IMP-003 (executor `ses_d89dc56a8ffedBM2f2VyetxBYR`, 2026-12-14 17:03:54)

- **Critério 1 (contraste): FAIL parcial** — 17/17 pares de texto ≥4,5:1 (corpo 13,99–15,55; toasts 7,54–13,67; primário 7,83); foco/acento/bordas semânticas ≥3:1 PASS; `--border-strong` 1,89/1,70/1,81 e `--border` 1,31/1,46 FAIL → IMP-004. Método: luminância WCAG sobre 21 hex `#RRGGBB` únicos; 3 `rgba(...)` rejeitados explicitamente.
- **Critério 2 (navegador/teclado): PASS** — Chrome headless/CDP (sem ferramenta de navegador no ambiente; substituto declarado, sem simulação): 320px `docScrollWidth=320` sem overflow de página (scroll só em `.table-wrap`), screenshots 320/desktop; setas trocam aba com `aria-selected` correto; digitar nome → trocar de aba → valor preservado; accordion abre/fecha com Espaço (Enter variante CDP idem) com `aria-expanded` observado.
- **Critério 3 (desempate CPF): PASS** — mesmo nome, inserção inversa (529… antes de 111…), lista retornou 111.444.777-35 antes de 529.982.247-25.
- **Critério 4 (sondas 400): PASS** — restaurar ativa → 400 "Pessoa não está excluída."; kind inválido → 400 "Tipo de item inválido."; JSON malformado → 400 "JSON inválido."
- **Integridade:** banco restaurado do backup TEMP com SHA256 idêntico (`87DED870…A9AA5`, 28.672 bytes), porta 3001 livre, nenhum servidor/Chrome remanescente; nenhum arquivo de fonte editado.

---

## RUN-20261214-recritique

- **Estado:** CONCLUÍDA (2026-12-15) — IMP-018…024 VERIFIED no escopo medido pelo revisor final (021(2)/022(2) via IMP-025; 022(1) supersedido pelo IMP-027); IMP-025/026/027 VERIFIED. Limitação herdada: revisão final sem CDP (UI por código + runtime via API).
- **Abertura:** 2026-12-14 20:57:03
- **Coordenadora:** sessão principal (única escritora deste Ledger e da skill)
- **Contexto:** usuário pediu nova rodada do `impeccable critique` com tom exageradamente crítico ("ultrathink"). Método dual-agent do playbook (A/B isolados); severidade honesta pela régua — tom severo, notas sem inflação. Baseline para "Since Last Run": snapshot `2026-12-14T20-21-24Z__client-src-app-tsx.md` (21/40) + re-score lite pós-fixes de 29/40 registrado no encerramento da run anterior.
- **Alvo impeccable:** `client/src/App.tsx` (slug `client-src-app-tsx` confirmado); modo **Operate**; `.impeccable/critique/ignore.md` ausente.
- **Iteração:** 1 de 3 (crítica apenas; fixes só após síntese + perguntas ao usuário).

### Delegações desta run

| Papel | Instância (sessão) | Estado |
|---|---|---|
| Assessment A (design review, rubric) | `ses_d8901f961ffeXE5ImTnlTw7Bkk` | CONCLUÍDO (cabeçalho reenviado e registrado em 2026-12-14 21:05:23; **16/40**, F1–F22) |
| Assessment B (detector + evidência de browser) | `ses_d8901f960ffeY89gYmS9ftkXAh` | CONCLUÍDO (registrado em 2026-12-14 21:06:42; detector 0 nos 3 escopos, overlay injetado OK) |

---

## RUN-20261214-visual-directions

- **Estado:** CONCLUÍDA_COM_DRIFT_MENOR (2026-12-14) — mundo Metro map construído (só-cliente), finish review **SHIP** após fix mobile, `DESIGN.md`+`design.json` escritos. Drift menor aceito/documentado: CPF tabular-nums sem família mono. Ver delegações desta run.
- **Abertura:** 2026-12-14 21:27:12
- **Coordenadora:** sessão principal (única escritora deste Ledger)
- **Contexto:** usuário pediu foco na evolução visual via impeccable com opções de direção. Fluxo new-work (mundo substituto, modo **Operate**): context → derivação → `concept-seed` (roll) → perguntas de produto → decision page → sketches code-led (Operate sempre code-led; comps só se BUILD PATH FLIPPED). IMP-025 segue em run própria (executor em background), sem conflito.
- **Derivação (passos 1–3, coordenação):** mecanismo = registro local mono-usuário em arquivo único, mudanças como entradas imutáveis campo a campo, exclusão reversível em duas fases. Cena = dono sozinho à mesa, em luz do dia → fundo claro. Casa cultural = Brasil (cartório, ficha cadastral, extrato, formulário de repartição). Rut fora da lista: template SaaS genérico e seu oposto previsível (creme+serifada+terracota); leitura literal "cadastro"→cartório limitada a 1 candidato.
- **Sete candidatos ranqueados por ressonância:** 1) Extrato bancário — documento financeiro — branco, mono tabular, linhas numeradas postadas · 2) Ficha cadastral/formulário de repartição — formulário burocrático — blocos numerados, hairlines · 3) Livro de registro/cartório — ritual oficial — fólios, carimbos, tinta verde · 4) **Tabela de horários** — tradição gráfica pública — ritmo de colunas, código de linha por estado · 5) Fichário com abas — artefato pré-web — abas A–Z · 6) Ficha catalográfica de biblioteca — sistema de informação — call numbers, remissivas · 7) Sinalização urbana — wayfinding — painéis/setas/código por seção. Famílias ≥3; sem figurino de ferramenta (regra Operate).
- **Roll:** `concept-seed --scope direction --mode operate` (key `a00a0ff5d073e54e1874e4f8785025c5` — nunca em texto ao usuário; seed a registrar: `seed:9560c2ed56b4186d`) → **ASSIGNED INDEX 4 = Tabela de horários** (ritmo de colunas). Carta pick (top ranqueado ≠ assigned): **Extrato bancário**. 6 challengers fundidos/pesados (identificação × clareza): split-flap concourse = declined (dono: linhas mudam de estado sem mover colunas) · acetate tab board = competitive (pool de re-roll; abas proporcionais à extensão) · dark-first console = declined (conflito factual: PRODUCT fixa tema claro; dono: destrutivo isolado por espaço deliberado) · cassette j-card = declined (dono: lápis=provisório/tinta=salvo) · saville sleeve = declined (dono: índice sequencial estrito como único mapa) · doujin catalog = declined (dono: salto linha→auditoria). Raises nomeados entram na carta assigned. Nenhum challenger venceu nos 2 eixos.
- **Build path:** code-led (Operate sempre); payload com `toggle: true` (image generation existe) — comps só se BUILD PATH FLIPPED.

### Delegações desta run

| Papel | Instância (sessão) | Estado |
|---|---|---|
| Sketch assigned (tabela de horários) | `ses_d88e48f6dffe0zhtPN0BIukvDM` | CONCLUÍDO (.impeccable/mocks/decision/assigned.html, 53 linhas; legenda de estados + Excluir isolado) |
| Sketch pick (extrato) | `ses_d88e48f6bffda13BpajJDVuNkq` | CONCLUÍDO (.impeccable/mocks/decision/pick.html, 38 linhas; toque da coordenação após relato "bank statement ainda nao carregou" — arquivo ausente em disco) |
| Coleta mão 1 | serve-question `--wait` (key c1f13ff3) | CONCLUÍDA — ANSWER `reroll` (steer vazio = plain) |
| Sketch assigned r2 (etiqueta de despacho) | `ses_d88db0b75ffewLgD1oLR3yz3au` | CONCLUÍDO (assigned-r2.html, 95 linhas; segmento focado com detalhe) |
| Sketch pick r2 (comanda) | `ses_d88db0b74ffeeiRpAUWZ8BVz7w` | CONCLUÍDO (pick-r2.html, 69 linhas; comanda 560px com ✓/○) |
| Sketch canon r2 ("The usual") | `ses_d88db0b74ffdOhg1ZTa7EBq2wF` | CONCLUÍDO (canon-r2.html, 55 linhas) |
| Coleta mão 2 | serve-question `--update` (mesma key c1f13ff3) + `--wait` retomado | CONCLUÍDA — ANSWER `reroll` (2º consecutivo). Qualidade faltante = **identidade própria** → mão 3 **bolder** (sem grounded/pick; primeiro challenger lidera) |
| Sketch leader r3 (Black and white, monochrome) | `ses_d88cea686ffedsgQUhw5O9kWFL` | CONCLUÍDO (leader-r3.html, 76 linhas; afirmação ao lado da prova, 1 linha focada) |
| Sketch challenger r3 (Metro map / transit) | `ses_d88cea685ffev8M5UOgGESUmU6` | CONCLUÍDO (challenger-transit-r3.html, 126 linhas; estações 01–03 ligadas por linha) |
| Sketch canon r3 ("The usual") | `ses_d88cea685ffd74CLeyuGTJID3C` → reescrita `ses_d88c9bdb0ffdGv9avVnN30k6x5` | REESCRITO pós-serve (canon-r3.html, 183 linhas, 7.239 B, gravado 21:59:56) — aguardando leader/transit reescritos |
| Sketch pick r3 (Kitchen ticket) | `ses_d88ccc4eeffeet6txLPjDN1XPx` | CONCLUÍDO (pick-r3.html, 116 linhas; ✓ desenhados em sequência, Ana ○ pendente) |
| Entrega mão 3 | serve-question `--update` (mesma key c1f13ff3) com `payload-r3.json` | CONCLUÍDA (re-entregue com os 4 sketches r3 em disco) |
| Coleta mão 3 | serve-question `--wait` (key c1f13ff3) | CONCLUÍDA — ANSWER `challenger-transit` (Metro map, steer vazio, buildPath `code`, não-flipped). Reescritas pós-serve: leader 83l, transit 84l, canon 183l. Hero baixado para `.impeccable/mocks/decision/chosen-transit-hero.webp` (166.490 B) e aberto; telemetria `concept-seed --kind challenger --chosen ...transit-diagram` = "choice recorded" |
| Contrato de direção | surface-brief write/read `client/src/App.tsx` (+styles.css) | CONCLUÍDO — `.impeccable/surfaces/client-src-app-tsx.md` com 6 blocos verificados na releitura (THESIS mapa de metrô / OWN-WORLD esmalte+linha+estações / STORY / FIRST VIEWPORT / FORM challenger bolder, `seed:9560c2ed56b4186d` / FINISH verbatim) |
| Build Metro map (executor) | `ses_d88c6394bffeIPNZ71zIYZG4yI` | EXECUTADO — retorno: `styles.css` reskin completo (tokens esmalte/linha/estações, ≤560px remapeado) + `App.tsx` mínimo estrutural (Estação global, nó Auditoria, tag--restored, colSpan 6); typecheck/build exit 0; sem teste em navegador e contraste só analítico (declarado). **Finish review (`ses_d88c0d386ffeXGexSvM94hV1d6`): NEEDS FIX** — itens 1,2,4,5,6,7 PASS (contraste medido: texto ≥4,5:1, bordas ≥3:1 exceto MINOR 2,95 em surface-alt; detector URL `[]`, fontes 2 warnings intencionais; capturas sandbox porta 3917; hash DB idêntico); item 3 FAIL por MAJOR ≤560px (Nascimento no trilho de 40px sobrepõe Idade em 390/320). **Correção delegada** a `ses_d88b9b4d4ffe6y4AKOw0lyVe42` (só styles.css; placement Nascimento/Idade + MINOR de borda se trivial; recaptura 390/320); correção retornada por `ses_d88b9b4d4ffe6y4AKOw0lyVe42` (só styles.css: `grid-column:2/-1` em Nascimento/Idade + `--border #808a97` 3,50/3,32; typecheck/build 0; recapturas CDP 390/320 sem overlap medidas pelo executor); **remeasure delegado ao revisor** (`ses_d88c0d386ffeXGexSvM94hV1d6`, verdict SHIP/NEEDS FIX só nos itens 3+MINOR). **Veredito final do revisor: SHIP** (MAJOR/MINOR re-medidos independentemente; itens 1,2,4–7 PASS). Capturas validadas copiadas para `.impeccable/review/` (6 PNGs: desktop, auditoria, form, remeasure 390/320, vazio-390). |
| DESIGN.md (documenter) | `ses_d88adb9e2ffeiaQarQwiy1N4HW` | EM_ANDAMENTO (DESIGN.md novo token-bearing + `.impeccable/design.json` conforme document.md; sem DESIGN.md prévio → sem pergunta refresh/merge). CONCLUÍDO — `DESIGN.md` 17.301 B (tokens normativos + corpo canônico) + `.impeccable/design.json` 19.201 B (schemaVersion 2, 10 componentes); chave crua do seed ausente (grep limpo); drift menor aceito e documentado como verdade do build: CPF com `tabular-nums` sem a família mono do contrato/sketch. |

- **Mão 3 (bolder, re-roll 2):** registro bolder suspende grounded/pick; **líder = monochrome product-marketing** (primeiro dealt). Verdicts vs líder: orienteering = declined (dono: overlay nunca edita o terreno) · botanical folio = declined (dono: todo estado na mesma escala/fundo) · midnight transit = competitive (**alternate mais forte** — identificação: diagramas de metrô são linguagem gráfica diária) · Crouwel grid = competitive (pool; clareza de grade) · datamatics = declined (dono: colunas caem por prioridade, foco aguça a linha). Raises nomeados na carta líder. Canon permanece.
- **Respostas de produto (passo 2, via question tool):** sucesso na 1ª tela = **cadastrar sem fricção**; intocável = **pode reorganizar** telas/seções se ficar mais rápido (só visual não é o limite); errado = **cara de SaaS** (azul corporativo/empresa). Canon ("The usual") segue como saída silenciosa, nunca recomendação.
- **Re-roll 1 (plain, steer vazio):** mão 1 eliminada (timetable/extrato + 6 challengers não retornam). Nova lista fundamentada (ângulos inexplorados): 1) comanda de balcão — ritual append-only, linhas conferidas uma a uma · 2) carnê numerado — cupons sequenciais destacáveis · 3) caderneta/documentos com carimbos — campos validados · 4) folha de ponto — grade diária assinada · 5) aviso de recebimento — stub assinado de retorno · 6) lista de preços com pontilhado — líder nome→valor · 7) **etiqueta de despacho** — segmentos rotulados + nº de rastreio sequencial → **ASSIGNED 7 = etiqueta de despacho**; carta pick = comanda (risco nomeado: figurino de cozinha se literal). Verdicts mão 2: warm consumer app = competitive (pool; cor só-acionável) · labanotation = competitive (pool; bilateral antes→depois no centro) · boarding pass/gate board = competitive (pool; mudança acesa até notar) · streaming wall = declined (fundo escuro × tema claro; dono: foco revela detalhe, resto aquieta) · zoo map = declined (enfeitado × sóbrio; dono: área dominante única, divisão por fundo) · exposure record = declined (figurino de instrumento; dono: conflito hachurado, nunca só cor). Raises nomeados na carta assigned. Nenhum wins. Segundo re-roll consecutivo exigirá perguntar que qualidade falta (regra do playbook).
| Sketch canon ("The usual") | `ses_d88e48f67ffe1WeLTZgll1GClE` | CONCLUÍDO (.impeccable/mocks/decision/canon.html, 131 linhas; padrão da categoria completo) |

---

## IMP-026 — "Adicionar contato/endereço" libera só uma linha nova não salva (2026-12-15)

- **Relato (usuário, comentários no browser):** "botão deve liberar apenas uma linha nova; se essa nova linha ainda não foi salva, não pode liberar outra linha nova" (contato e, idêntico, endereço).
- **Causa:** os dois botões faziam append de `emptyContactRow()`/`emptyAddressRow()` sem nenhuma guarda — N linhas vazias não salvas acumulavam.
- **Correção (coordenação direta, 2 linhas em `client/src/App.tsx`):** `disabled={contacts.some((r) => !r.saved && r.id === undefined)}` e o análogo para endereços. Confirmar a linha (`saved=true`) ou removê-la libera o botão; editar linha já persistida (`id` definido) não bloqueia — regra literal do relato ("linha nova").
- **Verificação:** `npm run typecheck` exit 0; `npm run build` exit 0 (vite, 32 módulos). Sem subagentes/revisor nesta microcorreção pontual (desvio de processo registrado); smoke visual na aba já aberta do usuário (HMR em 5173).
- **Status:** VERIFIED pelo revisor final S1–S4 (linhas do `disabled` medidas) — confirmação visual de uso segue com o dono.

---

## IMP-027 — Auditoria em linha do tempo por pessoa (2026-12-15)

- **Relato (uso real):** registro "Adriana" foi criado → excluído → restaurado → atualizado → excluído de novo; a apresentação atual (seções Inserções/Atualizações/Exclusões, grupos recentes-primeiro via API DESC) embaralha a ordem e não conta a história.
- **Decisão do usuário (2026-12-15):** substituir as três seções de histórico por **linha do tempo única por pessoa**, cronológica do cadastro à última exclusão. Supersede IMP-022(1) (agrupamento por operação+pessoa) e a ordem de seções Q45/Q46 só para o histórico; painéis "Restaurar total"/"Restaurar individual" (ações, IMP-025) permanecem.
- **Critérios:** (a) um cartão por pessoa (nome/CPF uma vez), ordem entre pessoas = atividade mais recente primeiro; (b) dentro, capítulos por operação em ordem cronológica ascendente (criação → exclusões/restaurações/atualizações → …), cada capítulo rotulado em linguagem plana com data/hora e origem quando houver (restaurado em cascata/individual; exclusão em cascata/individual); (c) dentro do capítulo, Pessoa primeiro e filhos depois, campos na ordem do formulário (IMP-010/016), CEP mascarado (IMP-022(3)); (d) estado atual da pessoa visível no cartão (Ativa/Excluída); (e) painéis de restauração e ajuda (IMP-025) intactos, ajuda reescrita para explicar a leitura cronológica; (f) sem busca/filtro/paginação (PRODUCT); (g) build exit 0; revisor mede com massa tipo-Adriana em sandbox (5+ capítulos na ordem certa).
- **Status:** APPROVED · **Priority:** HIGH · Execução delegada a `ses_d8659fb9effe0DdqIaHPXKk7pW` EXECUTADO — accordion único "História por pessoa" (cartão nome/CPF uma vez, estado Ativa/Excluída do último capítulo Persons, capítulos em `<ol>` cronológica ascendente com rótulos Cadastro/Atualização/Exclusão/Restauração ±cascata/individual por item quando só-filhos, nós reiniciando por pessoa; painéis Restaurar total/individual intactos; ajuda reescrita p/ leitura da timeline); typecheck/build 0 (runtime p/ revisor). **Revisão independente final S1–S4+IMP-027 (`ses_d86562d07ffelVy1ZHJpFN7alh`): SHIP** — IMP-018/019/020/021(1)/022-027/023/024/026 PASS; sequência tipo-Adriana medida via API em sandbox (Insert→Delete(Cascade)→Restore(Cascade)→Update→Delete(Cascade), estado final excluído); typecheck/build 0; hash do DB real idêntico (`699D7D9F…2849D`), porta 3925 encerrada. Limitação declarada: sem CDP nesta revisão — UI conferida por leitura de código/strings e runtime só via API (foco/beforeunload/alturas renderizadas não exercitados em navegador). Atualização do DESIGN.md delegada ao documenter original (follow-up).

---

## IMP-028 — Accordion por pessoa na História (2026-12-15)

- **Relato (uso real):** "o histórico por pessoa também precisa ter seu accordion para cada pessoa, senão fica uma tela extensa" — com todas as timelines expandidas, a Auditoria vira página longa demais para achar um registro.
- **Critérios:** (a) cada cartão de pessoa do IMP-027 vira accordion próprio (botão-cabeçalho nome/CPF/estado, `aria-expanded`/`aria-controls`, teclado nativo de botão), **fechado por padrão**; (b) cabeçalho fechado informativo: estado Ativa/Excluída + nº de capítulos (e período primeiro→último quando houver); (c) aberto: a mesma `<ol>` cronológica de capítulos do IMP-027, sem mudar ordenação/rótulos/valores; (d) múltiplos accordions podem ficar abertos; accordion pai "História por pessoa" e painéis Restaurar total/individual intactos; (e) build exit 0; revisor confere presença/expansão/teclado.
- **Status:** APPROVED · **Priority:** MEDIUM · Execução delegada a `ses_d864e56bbffeG7XWwdZn0tPqQ0` EXECUTADO — accordion genérico por pessoa (fechado por padrão, `Set` local, remonta fechado ao voltar à aba), cabeçalho com label+estado+nº de capítulos+período, mesma `<ol>` do IMP-027 dentro do painel; typecheck/build 0 (sem navegador). Re-verificação independente (follow-up do revisor final, `ses_d86562d07ffelVy1ZHJpFN7alh`): **SHIP** — critérios (a)–(e) PASS por leitura+build (mesma limitação sem CDP do SHIP anterior); hash do DB real idêntico (`699D7D9F…2849D`), nenhuma porta aberta. Achado menor não-bloqueante: regras mortas `.tag--status-active/deleted` removidas pela coordenação (grep sem uso em TSX). Toque final no DESIGN.md concluído pelo documenter original (follow-up): seção Auditoria reescrita para accordion por pessoa fechado por padrão + cabeçalho-sumário; design.json ressincronizado (1 bullet); sem drift novo. **Status: VERIFIED — rodada S1–S4 + IMP-025/026/027/028 encerrada.**

---

## RUN-20261215-runtime-validation — Tier 1 validado com CDP (2026-12-15)

- **Decisão (usuário, "próximos passos - ultrathink"):** validar runtime ANTES de git+backup (Tier 0 recomendado pela coordenação ficou pendente por escolha explícita). Plano em tiers registrado na conversa: Tier 0 git+backup → Tier 1 runtime → Tier 2 IMP-017 residual (2 itens; restante já absorvido por S1–S4/027) → Tier 3 testes `node:test` da API → Tier 4 sob demanda.
- **Método:** validador independente `ses_d86397655ffeX11183D1ScTK42`, Chrome 159 headless próprio (CDP 9229 efêmero), eventos reais Input, JS só p/ medir; sandbox TEMP (cópia DB + dist) na porta 3931, encerrada; 5173/3001 intocados.
- **Veredito: RUNTIME OK — 11/11 PASS, 0 defeitos.** Teclado completo (Tab sem paradas erradas, Enter não submete em input/select, textarea quebra linha, Ctrl+Enter 201); foco inicial no Nome e retorno ao lançador em cancelar/salvar; modais destrutivos com foco preso + Esc; `beforeunload` real (1 diálogo sujo / 0 limpo); rascunho restaurado pós-reload + "Descartar rascunho" funcional + limpo após salvar; Desfazer remoção no índice (~8s); alturas renderizadas 44px (Salva/Editar/Excluir/× toast/trigger História); IMP-026 e IMP-028 medidos em runtime; 320px sem overflow; console/rede limpos (0 erros, 0 ≥400, 0 favicon.ico), toast sucesso ~5s.
- **Limitação encerrada:** SHIPs de IMP-025/026/027/028 haviam sido por leitura+API ("sem CDP"); esta rodada mede a UI de verdade. Quirk de harness: Enter via CDP exige `text:'\r'` p/ modelar tecla física (sem isso, textarea/botão parecem mortos — não é defeito do produto).
- **Integridade:** hash SHA-256 do DB real idêntico antes/depois (`699d7d9f…2849d`); sandbox/portas encerrados; nenhuma edição de código.

---

## IMP-017R — Reabertura residual do IMP-017 (2026-12-15)

- **Decisão (usuário):** executar o residual do IMP-017 DEFERRED após o Tier 1. Dos 5 itens originais, 3 já absorvidos com evidência: foco estável pós-fechamento destrutivo (IMP-023(2) + Tier 1 item 3 PASS), Enter em SELECT conferido (S1 + Tier 1 item 1 PASS) e cabeçalho de auditoria com nome atual (label da timeline IMP-027 a partir da identidade vigente). Restam 2 acionáveis:
- **(A) Fonte única das mensagens de endereço:** `addressFieldErrors` (App.tsx:479-491) duplica os textos de `validateAddress` (lib) — consolidar na lib (`client/src/lib/validation.ts`) sem mudar nenhum texto visível nem a ordem zip→number→street→neighborhood→city→state; divergência atual entre os lados, se houver, deve ser reportada e alinhada aos textos hoje exibidos.
- **(B) Ação do toast sem clique programático+timer:** hoje `setTab` + `setTimeout(50)` + `getElementById('audit-restore-total-trigger')` + `trigger.click()` + scroll/focus (App.tsx:2188-2197). Trocar por sinal baseado em estado/ref consumido pelo AuditPanel ao ativar (sem timer chutando montagem, sem `.click()` sintético), preservando o comportamento: vai p/ Auditoria, "Restaurar total" expandido, trigger rolado e focado.
- **Critérios:** (A) uma única definição de cada mensagem de endereço, textos/ordem idênticos aos atuais; (B) zero `setTimeout`/clique programático no fluxo da ação, destino e foco finais iguais aos de hoje; typecheck/build exit 0; erros de endereço e toast de exclusão exercitados na re-verificação (CDP preferencial, como no Tier 1).
- **Status:** APPROVED · **Priority:** LOW · Execução delegada a `ses_d862bec35ffen3nDjs42lIxo7A` EXECUTADO — (A) lib exporta `validateAddressFields` como fonte única (7 textos, ocorrência única em `validation.ts`, zero no App; divergência lib×App = nenhuma); `validateAddress` preservado como wrapper. (B) nonce `restoreTotalRequest` no App → AuditPanel consome via efeito quando ativo, expande "Restaurar total" por estado (Accordion controlado, `triggerRef` novo) e rola/foca por ref — zero `setTimeout`/`.click()`/getElementById nesse fluxo; typecheck/build 0 (sem runtime). Re-verificação independente (follow-up CDP do validador Tier 1, `ses_d86397655ffeX11183D1ScTK42`): **SHIP** — (A) grep: 7 textos 1× cada só em `validation.ts:222-228`; runtime: 6 erros inline exatos na ordem, `Selecione a UF.`/`UF inválida.` (ramo inválido semeado só no sandbox via select inalcançável), CEP no Buscar derivado da lib. (B) grep zero setTimeout/`.click()`/getElementById no fluxo; runtime fim-a-fim: com "Restaurar total" recolhido manualmente, excluir → toast → aba Auditoria, accordion expandido, foco medido no trigger, 2 ciclos por nonce; padrão aberto-por-padrão preservado. Typecheck/build 0 medidos; hash real idêntico (`699d7d9f…2849d`), porta 3932 encerrada. **Status: VERIFIED — IMP-017 encerrado por absorção (3 itens) + residual (2 itens).**

---

## IMP-029 — Gaps da validação geral do Codex: rascunho silencioso + corrida ViaCEP (2026-12-15)

- **Origem:** claudex-loop (`PLAN-REVIEW-LOG.md`) — revisão independente do Codex (sessão `01a279ec…`, somente leitura) sobre o sistema inteiro, a pedido do dono ("levantar possíveis gaps, validação geral"). Veredito REVISE com 2 findings médios; arbitragem do host confirmou ambos no código.
- **R2 (App.tsx `searchCep`):** resposta do ViaCEP aplicava patch incondicional pós-await — busca antiga vencia edição/busca mais recente na mesma linha. Correção: token por linha (`cepSearchSeqRef` + opção `fromSearch` em `patchAddress`); invalida em nova busca, qualquer edição de campo do endereço e remoção (+reset de rascunho); `searching` só muda com o token vigente; resposta obsoleta ignorada sem toast.
- **R1 (persistência do rascunho):** `catch` vazio engolia falha de `localStorage.setItem` — formulário seguia sem persistir, sem avisar. Correção: `draftSaveWarnedRef` — 1 toast warning por episódio ("Não foi possível salvar o rascunho automático. Se a janela fechar agora, o que você digitou pode se perder."), sucesso rearma, sem spam; caminho feliz intacto.
- **Inspeção fresh do Codex** (runner `inspect` vs baseline git `6b81e88`, sessão `01a27a11…`): R2 coerente/aprovado; 1 finding novo (`R1-STALE-SAVE-REARMS-WARNING`) **rejeitado com evidência** pelo host — setItem síncrono + cleanup `clearTimeout` do debounce tornam impossível a corrida descrita; falha→sucesso→falha é episódio novo pelo contrato.
- **Prova runtime (CDP, validador Tier 1):** 7/7 cenários PASS — atrasos ViaCEP interceptados de 4,5–5 s (edição durante voo, busca-sobre-busca, remoção+Desfazer, independência entre linhas) e quota simulada (1 toast, sem repetição em 6,5 s+, rearma após recuperação, reload restaura). Hash do DB real idêntico; portas próprias encerradas.
- **Efeito colateral estratégico:** criado o repositório git (`git init` + `.gitignore` + commit baseline `6b81e88` + commit do build) — metade do Tier 0 quitada; backup automático do DB segue pendente.
- **Status:** VERIFIED (inspeção + runtime). Arquivo tocado: somente `client/src/App.tsx`.

---

## IMP-030 — Caça a defeitos com Playwright (Rounds 1–2): lote de correções proposto (2026-12-15)

- **Método:** suíte Playwright durável no projeto (`playwright.config.ts` canal chrome do sistema, `tests/smoke/prepare.mjs` sandbox TEMP porta 3935, `npm run test:smoke`; `@playwright/test` 1.66.0 devDependency). Round 1 (autor `ses_d85c8bb43ffeiZDqO3h8B66cxk`): 8 smokes do caminho feliz → 7 PASS / 1 FAIL real. Round 2 (adversário `ses_d85c0150effeGU28RiDnFmVMzE`, 34 ataques, `tests/smoke/adversarial.spec.ts`): sistema resistiu a quase tudo (validações, ViaCEP abort/erro, duplo submit contido pelo servidor, duas abas, busca hostil escapada, teclado a 320px isolado). Suíte vermelha pinando os defeitos (smoke 7/8, adversarial 27/34) — comportamento desejado até a correção.
- **Defeitos confirmados pela coordenação:**
  - **D0 (Round 1, smoke t4):** restaurar pela Auditoria (total) não sinaliza o `App` — lista de Pessoas fica stale até busca/página/reload (toast diz restaurado, pessoa não reaparece). `AuditPanel.handleRestoreTotal` recarrega só o painel; `reloadKey` do App (App.tsx:2146/2239) não é tocado.
  - **D1:** nome aceito sem limite de tamanho/conteúdo (payloads `<script>`/`<img onerror>` persistidos como texto inerte — React escapa, sem execução) e ~5.000 chars salvos.
  - **D2:** nome gigante → `scrollWidth=56380` a 320px na lista (célula sem quebra); é a causa do "9 QUEBROU na suíte" (isolado, PASSA).
  - **D3:** rascunho adulterado com linhas malformadas (`contacts:[{}]`, `value` numérico) → `loadFormDraft` (App.tsx:363) valida só o topo e faz cast; `contactRowError` quebra em `row.value.trim()` (App.tsx:183) ao Confirmar (pageerror sem tratamento).
  - **D4:** nascimento ano 1800 aceito (idade 226 anos) — piso de data inexistente no cliente/servidor.
  - **D5:** duplo clique emite 2 requisições (servidor contém: 409/404/400) — sem guarda síncrona no handler.
- **Lote de correção proposto:** D0 callback `onRestored` → `reloadKey++`; D1 nome máx. 200 (erro inline + servidor 400, mesmo texto); D2 CSS quebra de palavra na célula do nome; D3 saneamento por linha no `loadFormDraft` (shape guard/coerção, degrada sem crash); D4 piso de nascimento ano ≥1900 (cliente+servidor); D5 refs síncronas de guarda em salvar/excluir/restaurar. Aceite: suítes smoke+adversarial 100% verdes, typecheck/build 0, re-revisão.
- **Status:** APPROVED (dono: "Lote completo" 2026-12-15 — inclui teto de nome 200 + rejeição de `<`/`>` no nome e piso de nascimento 1900, cliente+servidor) · Execução delegada a `ses_d85aed8c2ffe2qanr8y5rmkX8W` — D0–D5 entregues (typecheck/build 0; suíte 40/42, todos os pinados verdes: smoke t4; adv 1a/1b/1c/1j/4b/4c/5a/5b/6c/9; sondas extras: nome 200 s/ espaços a 320px scrollWidth=320, servidor 400 p/ `<script>`/5000/1800 com textos espelhados). 2 falhas restantes arbitradas pela coordenação como **conflitos de semântica dos testes, não do produto**: (i) adv 8 semeava payload `<img onerror>` via API esperando 201 — com o D1 recebe 400 correto; a intenção (render seguro de dado legado) se preserva semeando direto no SQLite do sandbox; (ii) adv 2a sondava por termo contendo os dígitos do RUN, casando CPFs pela busca OR nome/CPF (design) — sonda corrigida p/ termo só de letras + match exato. Correção só em `adversarial.spec.ts` delegada ao mesmo executor (follow-up); depois re-revisão independente e commit do lote.
- **Status final: VERIFIED (2026-12-15)** — re-revisão independente (`ses_d86562d07ffelVy1ZHJpFN7alh`, author ≠ executor ≠ reviewer) **SHIP**: D0–D5 conferidos no diff vs HEAD com intenções preservadas; amendments Adv8 (seed hostile direto no SQLite do sandbox, render de dado legado intacto) e Adv2a (sonda só-letras + CPF exato, semântica OR de busca inalterada) aprovados sem enfraquecimento. Suíte completa **42/42** (smoke 8/8 + adversarial 34/34), typecheck/build 0, SHA-256 do `database.sqlite` real inalterado (`33D3DF1B…A5BC`), porta 3935 livre ao fim. Achados LOW informativos registrados (guards de restore globais por operação, sem 2ª requisição — fiéis à intenção anti-duplicação).
- **Mini-fix Idade (relato do dono no navegador, fechado neste lote):** campo Idade desalinhado e com fonte/cor diferentes dos demais — causa: `.field__read-only` em `<p>` herdava margem UA e `var(--ink-soft)` sem espelhar a caixa dos inputs. Correção em `client/src/styles.css:400`: `color: var(--ink); margin: 0; padding-inline-start: 10px` (font/min-height 40px já herdados). Medido em Playwright/sandbox pelo revisor: Nome/CPF/Nascimento/Idade todos h=40px, topos alinhados por fileira, computed idêntico (15px/400, `rgb(22,34,46)`), +1px de padding compensa o border ausente → início do texto alinhado.

## IMP-031 — Microcorreções de teste manual do dono pós-IMP-030 (2026-12-15)

- **Origem:** o dono, testando no navegador, encontrou o que a suíte adversarial não pinou (cobrança registrada: o teste que ele fez era o trabalho do subagente). Itens: (i) "1 anos" no singular; (ii) nascimento 01/01/1800 exibindo "226 anos" — o D4 do IMP-030 só bloqueava no Salvar (piso 1900) e a idade calculada era exibida como válida; (iii) datas futuras: campo já tinha `max`=hoje e bloqueio no Salvar/servidor, mas a digitação exibia idade falsa ("0 anos").
- **Correções:** `formatAge` na lib (singular só p/ exatamente 1; usado no form e na lista — commit `86e4a32`); teto de idade **115 anos** substituindo o piso fixo de ano — `MAX_AGE_YEARS=115` no cliente (`validateBirthDate`, futuro checado antes, mensagem '…idade de até 115 anos.') e espelho no servidor (`parseBirthDate`, mesma regra/ordem/texto); input ganhou `min` = primeiro dia com idade completa 115 (hoje−116 anos +1 dia) além do `max`=hoje; idade do form e célula da lista só calculam/exibem se `isBirthDateValid`, senão `—` (legado inválido não exibe número falso).
- **Testes:** 1j afirma `#person-age='—'` p/ 1800; novos 1j2 (115 exato salva e exibe "115 anos") e 1j3 (116 rejeita inline c/ a msg do teto + `—`). Sonda do Adv8 alongada (CPF parcial `slice(0,9)→slice(0,12)`) após falha real 43/44: snapshot provou paginação (11+ CPFs sequenciais casam a busca parcial; José Águia ia p/ página 2) — fragilidade da sonda, intenção preservada, semântica de busca intocada.
- **Status: VERIFIED (2026-12-15)** — re-revisão independente (`ses_d86562d07ffelVy1ZHJpFN7alh`) **SHIP** após tentativas de quebra como usuário: renderizado hoje→`0 anos`, 1 ano exato→`1 ano`, 115/min→`115 anos`, 116/futuro/1800→`—`, 29-fev biênio conferido; API direta 400 p/ 1800/futuro/116/2023-02-29 e 201 p/ 1910-12-16 (mínimo), textos idênticos cliente×servidor; suíte **44/44** (coordenação e revisor, medições separadas), typecheck/build 0. LOWs informativos: literal `MAX_AGE_YEARS` duplicado cliente/servidor (hoje idêntico; risco de drift futuro) e comentário de `isBirthDateValid` ainda omite o teto. Durante a revisão o hash do `database.sqlite` real mudou por escrita do próprio dono no dev (1 auditoria de BirthDate em edição real) — nenhum registro do revisor no banco real, sandbox isolado confirmado.

## IMP-032 — Toast vanilla (efeitos/aviso.js) + LOWs do IMP-031 (2026-12-15)

- **Pedido do dono:** efeito "Aviso no canto da tela" em JS puro, sem React/dependências — arquivo `public/efeitos/aviso.js` verbatim (pilha máx. 4, barra de progresso-relógio, pausa em hover/foco/aba oculta, `prefers-reduced-motion`, `role=alert` só p/ erro), carregado no fim do `<body>` (`index.html`, após o module). Cores adaptadas via `--aviso-*` na paleta Metro (fundo esmalte `#1b2a52`, texto `#d6e2f5` 10,71:1; ok `#5fb878` 5,74:1, erro `#ff8f7d` 6,32:1, neutro `#8fb4ea` 6,59:1).
- **Integração:** `pushToast` delega ao `Efeitos.avisar` — success→ok/5s, error→erro/8s, warning/info→neutro (8s/5s), dedup kind+mensagem por handle (fecha o anterior e reemite). `data-efeito` em botão NÃO usado: o React monta depois do script e o clique no Salvar dispararia sucesso falso com erro de validação; a API JS é o caminho. React ToastViewport (movido ao canto inferior direito) fica só como fallback se o script faltar (provado com `route.abort`: toast React visível, 0 pageerrors).
- **IMP-032b (defeito ao vivo do dono):** excluir um registro mostrou o toast anterior — o toast de exclusão tem ação ("Restaurar em Auditoria") e a primeira integração o manteve no React. Correção: extensão retrocompatível do `aviso.js` com `acao:{rotulo,aoClicar}` (botão via `createElement`/`textContent`, clique executa + fecha) e delegação de TODOS os toasts (Desfazer, Descartar rascunho, Restaurar em Auditoria medidos funcionais no aviso vanilla). IMP-002 encerrado por supersessão: `info` vira neutro com progresso/pausa/fecha-sozinho.
- **LOWs trabalhados:** guards de restore POR ALVO (`Set` person.id / kind:id — mesmo alvo 1 requisição, alvos distintos em paralelo medidos) + selo busy por alvo (`busyKeys` em Set, corrige o LOW da revisão); comentário de `isBirthDateValid` atualizado (inclui o teto); botão de ação do aviso de 32px→44px (piso do DESIGN); anti-drift cliente×servidor pinado no teste 1j4 (API 116 anos/futuro = mensagens exatas do cliente — servidor alinhado: 'A data de nascimento não pode ser futura.'). CPF mono: nada mudou (DESIGN.md:244 já documenta tabular-nums sobre a pilha de sistema; build confere).
- **Testes novos:** 1j4 (API), 10 (aviso: canto inferior, hover pausa a barra, fechar dispensa), 11 (excluir → aviso com "Restaurar em Auditoria" → Auditoria expandida → restaura). PRODUCT.md emendado (Alertas no canto inferior direito; ×1,2 dos toasts React escopado ao fallback).
- **Status: VERIFIED (2026-12-15)** — executor `ses_d84be5401ffepUmgMU5axBPzIT`; re-revisão independente final (`ses_d86562d07ffelVy1ZHJpFN7alh`) **SHIP** no estado corrigido: ações vanilla medidas, fallback e dedup (count=1) provados, restores concorrentes em alvos distintos (`starts=2`), contrastes remapeados iguais, suíte **48/48** (revisor 1,7 min; coordenação remapeou 48/48 após os 2 LOWs pós-revisão), typecheck/build 0, DB real inalterado pelo harness (`B145C02E…64AB` antes/depois na medição do revisor).

## IMP-033 — Abas de pasta trapezoidais (efeitos/abas-pasta.js) (2026-12-15)

- **Pedido do dono** sobre as abas Pessoas/Auditoria: `public/efeitos/abas-pasta.js` verbatim + script no fim do body; marcação `data-efeito="abas-pasta" data-cantos="retos"` no `div.tabs`, iniciação pós-mount via `Efeitos["abas-pasta"](tabsRef)` (guard `dataset` anti-duplo-init). O estado continua do React (`aria-selected`/roving `tabIndex`/`hidden`/handlers intactos); o vanilla é camada idempotente — classes `ef-pasta-aba`/`ef-ativa` espelhadas no JSX, clique/teclado dos dois lados convergem, teardown de formulário preservado (sem unmount ao trocar de aba, remapeado).
- **Adaptação Metro:** `--abas-tinta:#1f4e9c` (ativa preenchida, texto branco 7,99:1; inativa contorno azul sobre papel branco, 7,99:1), `--abas-altura:44px`, `--abas-fonte:13px` (pisos atuais preservados); nó-estação desligado neste contexto (`::after` display:none) com regra-companheira que só restaura o sublinhado de foco vanilla na aba ativa focada (93,48×2px remapeado, sem religar o nó).
- **Teste novo** (smoke): classes/aria/painéis no clique, ArrowRight com wrap + foco, 320px sem overflow; screenshot do tab strip conferido nas duas revisões.
- **Status: VERIFIED (2026-12-15)** — incluído no SHIP do revisor do IMP-032. **LOW residual aceito:** foco PROGRAMÁTICO na aba inativa (`tabIndex=-1`) + setas produz estado incoerente (foco vanilla parte da aba ativa, handler React do botão focado) — inalcançável por Tab (só pousa na ativa) e por clique/AT (ativam a aba); só foco sintético + seta reproduz. Sem correção por ora; reabrir se um fluxo legítimo focar aba inativa.

## IMP-034 — Geist auto-hospedada + azuis dos efeitos derivados da paleta (2026-12-15)

- **Reclamação do dono:** o tom de azul novo dos efeitos difere dos azuis do cabeçalho/abas/botões e a tipografia também difere. Causa: os efeitos trouxeram tons do template (`--aviso-neutro #8fb4ea`, `--aviso-ok #5fb878`) sem derivar dos tokens existentes, e o aviso fixava 14px sem declarar família. Pedido: levantar fontes modernas não citadas por IA — escolha do dono entre 5 opções apresentadas: **Geist auto-hospedada**.
- **Fonte:** Geist Variable (eixo wght 100–900) baixada do Google Fonts (bloco latin, 29.400 B, magic `wOF2`, 288 glifos; glifos pt-BR ç/ã/é/í/õ/á conferidos no cmap pelo revisor) em `public/fonts/geist-latin.woff2` — sem CDN em runtime, sem dependência npm. `@font-face` (swap, comentário OFL) e `--font: "Geist", "Segoe UI Variable Text", -apple-system, …` como token único do sistema.
- **Azuis por construção:** `--aviso-fundo: var(--top-stripe)`, texto `color-mix(primary-blue 22%, #fff)` = `#ced8e9` (9,75:1), neutro 45% = `#9aafd2` (6,29:1), ok `dark-green 62%` = `#74ad8c` (5,40:1), erro `danger 68%` = `#cc6962` (3,84:1); `--abas-tinta/papel/texto` por referência a `--primary-blue`/`--surface`/`--accent-ink` (7,99:1). Igualdade remapeada no navegador: fundo do toast = fundo do cabeçalho `rgb(27,42,82)`; aba ativa `::before` = botão primário `rgb(31,78,156)`.
- **Tipografia dos efeitos unificada:** `aviso.js` declara `font-family: var(--font)` e `font-size: var(--toast-font-size, 15px)` (diff de 1 linha sobre a extensão do IMP-032b; resto verbatim); `abas-pasta.js` intocado (hash `8CB9FAC5…` idêntico). DESIGN.md/design.json atualizados (tokens sans → Geist, Body Font sem "sem webfont"; mono intacto).
- **Status: VERIFIED (2026-12-15)** — re-revisão independente **SHIP**: computed styles com Geist primeiro em body/h1/botão/aba/aviso (15,6px no texto do aviso), `document.fonts` loaded 400–900, screenshot legível com acentos, suíte **48/48** (teste 10 com asserções de Geist), typecheck/build 0, DB real inalterado na medição (`31CC8947…E44F`), porta 3935 livre.

## IMP-035 — Erro inline sem deslocar campos (slot sempre montado) (2026-12-15)

- **Defeito (dono):** ao aparecer o erro, o campo subia dentro da linha (contato/endereço usavam alinhamento pela base). Correção: o slot do erro é sempre renderizado — vazio fica `visibility:hidden` + `aria-hidden` ocupando 1 linha (UF: 2), sem `aria-describedby`; com erro, visível e ligado ao campo. Linha de contato virou grid de áreas (`tipo valor acoes`) com topo alinhado e ações descendo rótulo+gap (24px) só >900px; `.address-grid` (CEP/Número) também pelo topo.
- **Teste 12 refeito:** mede o deslocamento *relativo à linha/fieldset* (Δ ≤1px). O revisor arbitrou a semântica: o bloco-resumo "Corrija os campos abaixo" empurra o formulário inteiro uniformemente (+137px medidos) sem mover nada *dentro* da linha — comportamento distinto do defeito; reservar esse espaço permanentemente seria faixa morta no estado sem erro. Se o dono reclamar de "tudo descer", é IMP próprio sobre o resumo.
- **Residual aceito:** erro que quebra em 2 linhas em campo comum desloca a linha em +17,55px (a 2ª linha); reservar 2 linhas em todos os campos criaria gap fantasma permanente. Exceção correta: UF a 5ch quebra garantido → reserva de 2 linhas (Δ0 medido).

## IMP-036 — Layout comprimido: botões depois da UF, Cidade+UF na célula direita, Buscar CEP com pré-condição, toast com ação em 2ª linha (2026-12-15)

- **Botões do endereço DEPOIS da UF** (pedido explícito: "botões no meio do formulário não fazem sentido"): nova linha `.address-actions` (Buscar CEP | chip | Confirmar | Remover) após Cidade/UF; grade só com campos; tab order confirma (UF → Buscar CEP → Confirmar → Remover). Contatos ao comprimir: ≤900px as ações ganham linha própria em largura cheia (sem gap fantasma do offset), ≤720px empilha Tipo/Valor/ações.
- **Cidade+UF na mesma linha dentro da coluna da direita** (7 campos, 2 colunas): `.address-city-state` = `minmax(0,1fr) + calc(5ch + 36px)` — UF dimensionada a 5 caracteres (85,7px medidos; "SP" cabe, placeholder "Selecione" trunca — LOW aceito da decisão de 5ch); ≤720px Cidade/UF empilham em largura cheia.
- **Buscar CEP** ganhou lupa (`aria-hidden`) + `title` explicativo (perdeu o vínculo visual com o CEP ao ir para o fim da linha) e **pré-condição do dono**: exige CEP válido **E** número preenchido — faltantes viram erros inline nos dois campos (foco no 1º) e nenhuma requisição ViaCEP sai. Teste 14 conta hits na rota (0/0/1). LOW residual: pré-condição é por comprimento (`11111111` ainda dispara → toast de fallback, comportamento pré-existente).
- **Toast com ação:** o botão de ação vai **sempre** para a 2ª linha do aviso (`order`/`flex-wrap` incondicionais no `aviso.js`). Causa-raiz medida por screenshot: o container do toast tem máx. 360px em qualquer viewport — em 1280px o texto longo já era espremido palavra a palavra ao lado do botão. Teste 13 (texto >140px a 320px, ação abaixo).
- **Status: VERIFIED (2026-12-15)** — re-revisão independente **SHIP** no estado combinado (Δ intra-linha 0,00px; larguras 320/480/720/900/901/1280 sem overflow; suíte **52/52**; LOW residual: regra CSS morta `.field__label-spacer`).

## IMP-037 — Cabeçalho da História comprimido: título quebra limpo e chevron na 1ª linha (2026-12-15)

- **Defeito (dono, "dado fora das linhas ao comprimir"):** no cabeçalho-sumário da pessoa na História, o título quebrava em 2–3 linhas e o chevron flutuava no centro vertical. Sem overflow horizontal (medido), mas visualmente desalinhado. Correção: span do título vira `.accordion__title` (`flex:1 1 auto; min-width:0; overflow-wrap:break-word`) e `.accordion__chevron` ganha `flex:none; align-self:flex-start` — ancorado na 1ª linha em qualquer altura do título. Proteções irmãs na timeline: `.audit-fields li` com `overflow-wrap:break-word` (valor longo sem espaços não vaza da linha) e `time` do capítulo com `white-space:nowrap` (data+hora não se separam).
- **Medição:** chevron Δy vs título = −1,4px @720 / 0,0 @480 / −1,0 @320; overflow do trigger e do documento = 0 nas três larguras. Teste 15 permanente (320px: chevron ≤2px do topo do título, sem overflow).
- **Status: VERIFIED (2026-12-15)** — incluído no SHIP combinado acima: suíte independente **52/52**, typecheck/build 0, DB real inalterado pela rodada (`D600AAC3…D58AD`, 40960 B), porta 3935 livre ao fim. Arquivos do lote: `client/src/App.tsx`, `client/src/styles.css`, `public/efeitos/aviso.js`, `tests/smoke/adversarial.spec.ts`.

## IMP-038 — Auditoria Modern Web Guidance nas superfícies recentes: drifts baratos corrigidos (2026-12-15)

- **Origem:** dono invocou `@modern-web-guidance` (skill versão `2026_12_03-43a3eefc`) — workflow busca→retrieve→cross-check sobre as superfícies de IMP-035/036/037 (erros, accordions, toasts, grids responsivos, fontes). Guias recuperados: `accessible-error-announcement, forms, accordion, persistent-toast-notifications, css-layout, responsive-design, performance, accessibility, required-field-feedback, validate-input-after-interaction, search-hidden-content, visually-stable-font-fallbacks`.
- **Já conforme (sem edição):** erro só via `aria-describedby` quando existe (slot vazio do IMP-035 fora da árvore anunciada); resumo + foco no 1º erro ao salvar; accordion customizado com botão dentro do heading (padrão sancionado p/ seção única); toast pausando em hover/foco/aba oculta e respeitando `prefers-reduced-motion`; alvos ≥44px; `gap` em vez de margens; `min-width: 0` nos itens flexíveis.
- **Corrigido (lote mínimo):** (1) `fieldProps` retorna `aria-invalid="false"` explícito no campo limpo (ausente fazia Firefox/Safari anunciarem campo `required` vazio como inválido desde o load) mantendo `true` + `aria-describedby` no erro; (2) `autocomplete` por token — `name`, `bday`, `postal-code`, `address-line1/2`, `address-level2`, `address-level1`, contato dinâmico por tipo (`email`/`tel`/`off` após o spread), `off` onde não há token (CPF, número, bairro); (3) `font-size-adjust: from-font` no `body` — fallback escala pelo x-height da Geist (computed `0.53`), troca de fonte sem saltar o layout, alturas idênticas ao pré-038; (4) caixa de avisos do `aviso.js` vira `role=region` nomeada ("Avisos") e o botão de ação passou a `appendChild` DEPOIS do fechar no DOM — ordem de Tab = ordem visual (fechar 1ª linha → ação 2ª linha), visual inalterado; (5) removida a regra morta `.field__label-spacer` (LOW aceito do IMP-036).
- **Não migrado de propósito** (fica p/ IMP próprio com autorização do dono): accordions p/ `<details>`/`hidden="until-found"`, modais p/ `<dialog>` nativo, toasts p/ `popover="manual"` — trocas de primitiva que mexem nos arquivos verbatim do dono e nos tokens travados no DESIGN.md.
- **Status: VERIFIED (2026-12-15)** — re-revisão independente (`ses_d84934cb1ffectPlFHq9dPFoMi`) **SHIP** medida em sandbox próprio: `aria-invalid` limpo/erro e slot conferidos; autocomplete dos 4 tipos de contato conferidos trocando o select; computed `font-size-adjust` `0.53` com Geist 1ª fonte e alturas inalteradas (slot 17,546875px); DOM/tab order do toast com ação medidos; suíte independente **52/52**, typecheck/build 0, DB real inalterado (`D600AAC3…D58AD`, 40960 B), porta 3935 livre. Arquivos: `client/src/App.tsx`, `client/src/styles.css`, `public/efeitos/aviso.js` (+26/−4).

---

## RUN-20261215-v2-grill — Desenho da V2 por entrevista (2026-12-15)

- **Método:** grill-me um-a-um (Q1–Q34) sobre a evolução natural do produto (não do processo — o dono redirecionou na Q1: "começamos com um CRUD básico; quais processos, telas e fluxos implementar em uma V2?"). Decisões gravadas em `PRODUCT.md` § "V2 — evolução decidida (grill-me, 2026-12-15)".
- **Centro (Q1):** aprofundar a pessoa + vínculos entre pessoas; fora atendimentos/protocolos e multiusuário/plataforma.
- **Ordem de entrega em ondas (Q2/Q13/Q34, confirmado pelo dono):** **Onda 1** = backup → vínculos → importação/conferência/sinal de duplicata. **Onda 2** (candidatos com gatilho de evidência de uso real): anexos/documentos, lembretes de aniversário, fusão de duplicatas. V2 declarada concluída ao fim da onda 1 provada.
- **Backup (Q3–Q6, Q31):** snapshot `.sqlite` oficial (VACUUM INTO) + JSON de intercâmbio; automático a cada abertura (últimas 10) + manual; `backups/` ao lado do banco; falha avisa 1×/abertura; restaurar = metadados → cópia prévia do atual → troca → reinício.
- **Vínculos (Q7–Q12, Q30):** catálogo fechado familiar + observação livre; reverso automático invertido; um vínculo por par (bloqueio nomeado); cascata com proveniência; 5º accordion no formulário (seletor só de ativas); auditoria espelhada nas duas Histórias com origem.
- **Importação (Q14–Q24 + emendas do dono, Q33):** tela nova em fases selecionar→visualizar→confirmar→concluir; **três CSVs sequenciais** (pessoas/contatos/endereços, gate ≥1 linha por arquivo, CPF ligando); modelos baixáveis, cabeçalho por nome; leitura tolerante/formato, semântica estrita; cobertura por pessoa e órfãos/duplicatas-CPF como erros nomeados; atômico tudo-ou-nada; sem ViaCEP; fontes arquivadas em `importacoes/<data-hora>/`.
- **Conferência (Q25/Q26/Q32):** importado nasce pendente (alerta); tela própria via botão com contagem só quando há pendentes; triagem + lote explícito auditado; quitação por abrir-e-salvar ou marcar conferido.
- **Duplicata provável (Q27–Q29):** sinalizar com o texto do dono ("possível cadastro duplicado pelos registros:") por nome normalizado igual ou telefone/e-mail igual, motivado; não bloqueia, não funde, só importação/conferência. Fusão = onda 2.
- **IMPs abertos (onda 1, execução não iniciada — aguardando ordem do dono p/ começar pelo IMP-039):**
  - **IMP-039 — Backup** (snapshot automático/manual + JSON + restauração com pré-cópia + aviso de falha). **Status: VERIFIED (2026-12-15)** — executor `ses_d83fe87a`, revisor `ses_d84934cb` (1 REVISE estreito → fix → SHIP): snapshot de abertura, rotação de 10 (pré-restaurações fora), restore com respawn provado (pessoa pós-snapshot volta a 404; pré-restauração contém o estado substituído), traversal 400, export fiel incl. excluídos; suíte **54/54** (testes 16/16b novos). Fix REVISE: `listBackups` tolerante a diretório ilegível devolve 200 com `startupError` (toast 1×/abertura medido), teste permanente 16b. LOWs aceitos: janela de ~400ms pós-restore em que o processo antigo ainda responde parcial (cliente blinda com delay de 1s); falha de cópia pós-`close()` sai sem resposta (log orienta reabrir); em dev (tsx) restore não auto-reinicia (texto orienta reiniciar o dev); export carrega tudo em memória (desenho atual).
  - **IMP-040 — Vínculos entre pessoas** (tabela, catálogo, reciprocidade, cascata, accordion, auditoria espelhada). **Status: VERIFIED (2026-12-15)** — executor `ses_d83dfbaf`, revisor `ses_d84934cb` **SHIP**: espelho 2 linhas/PairId com inverso medido, unicidade do par nos dois sentidos (validação + índice parcial direcional arbitrado OK), PUT links presente-substitui/ausente-mantém, cascata e restore-total/individual provados, auditoria espelhada com "lançado na ficha de" nas duas Histórias, UI do accordion (320px sem overflow), suíte **55/55** (teste 17 novo). Catálogo neutro de 4 tipos (sem campo de gênero). LOWs aceitos: export JSON sem `links` (snapshot binário é a base oficial; corrigível sem migração); restore individual lista 2 itens por par (consistente por-linha); migração aditiva criou `PersonLinks` vazia no DB real via tsx watch (contagens de dados inalteradas, provado).
  - **IMP-041 — Importação em lote + Conferência + sinal de duplicata** (assistente 4 fases, 3 CSVs, atômico, pendentes, arquivo-fonte). **Status: VERIFIED (2026-12-15)** — executores 041a servidor `ses_d83c53cb` + 041b cliente `ses_d83bc3be`, revisor `ses_d84934cb` (1 REVISE estreito → fix → SHIP): parser CSV próprio (BOM/`;`/aspas), cabeçalho por nome, validação reutilizando `validation.ts`, confirm autoritativo atômico com arquivamento-fonte em `importacoes/<stamp>/`, pendentes com quitação por salvar/lote auditados, duplicata provável nomeada sem bloquear, wizard 320px sem overflow, zero ViaCEP; suíte **57/57** (testes 18/18b). Fix REVISE: prévia nomeia checksum de CPF e CPF já existente (ativo **e** excluído, distinguidos) via `validateCpf` — caso 18b reescrito. **ONDA 1 DA V2 CONCLUÍDA** (backup+vínculos+importação); onda 2 (anexos, lembretes, fusão) aguarda evidência de uso real, conforme Q13/Q34.
- **Candidatos onda 2 registrados (sem IMP aberto):** anexos/documentos; lembretes de aniversário; fusão de duplicatas; tela de rede/grafo; rótulo livre de vínculo; `.xlsx`/abas (substituído pela sequência de CSVs); enriquecimento ViaCEP na importação (rejeitado).

## IMP-042 — Visualizar CSV por CPF no assistente de importação (2026-12-17) — bloco recuperado

- **Status:** VERIFIED
- **Origem:** em 2026-12-17/18 uma sessão sem o kit sobrescreveu este Ledger inteiro com um único bloco intitulado "IMP-041 — Visualizar CSV por CPF" (ID já usado). Ledger restaurado do commit `045593b` em 2026-12-18 (S01); o bloco original está em `backups/IMPROVEMENT_LEDGER.sobrescrito-20261218.md` e foi renumerado aqui como IMP-042.
- **Pedido:** o assistente de importação processa os CSVs um CPF por vez, com dados editáveis; erros do CPF atual bloqueiam o Próximo; avisos (duplicata) não bloqueiam; depois de todos corrigidos, segue para a confirmação.
- **Evidência declarada pelo executor (não confere):** dizia M1–M7 concluídas e "tsc sem erros". Em 2026-12-18 15:0x: `npm run typecheck` falha (`App.tsx(2536): TS1128`) e `currentCpfIndex`/`cpfErrors`/`allCPFsValid` não existem no `App.tsx`. Há ~1.860 linhas sem commit em 9 arquivos, de origem não auditada.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:05 | — → IDENTIFIED | coordenadora (S01) | bloco recuperado; entrega declarada não verificada |
| 2026-12-18 15:46 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário reafirmou o pedido; contrato em PLAN D5 |
| 2026-12-18 15:46 | APPROVED → IN_PROGRESS | coordenadora (S01) | etapa 4a delegada |
| 2026-12-18 16:46 | IN_PROGRESS → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

## RUN-20261218-recuperacao

- **Estado:** EM_ANDAMENTO
- **Início:** 2026-12-18 15:05 · **Fim:** —
- **Sessões que trabalharam nesta execução:** S01, S02, S03, S04, S05, S06, S07, S08, S09, S10
- **Tarefa-alvo:** continuar o projeto pelos novos prompts, com subagente Haiku (esforço baixo)
- **Objetivo e definição de pronto:** ver `PLAN.md` → "Plano atual — S01" §1
- **Critérios gerais de aceitação:** ver `PLAN.md` → "Plano atual — S01" §2 (C1…C3)
- **Orçamento:** 3 iterações

### Mecanismos de delegação verificados

| Sessão | Ferramenta | Tipos de agente | Isolamento (worktree)? | Observações |
|---|---|---|---|---|
| S01 | `Agent` (Claude Code) | general-purpose, modelo haiku | não (um executor por arquivo) | esforço baixo, pedido do usuário |
| S02 | `opencode run --standalone` (bash, segundo plano) | openrouter/openrouter/free, variante `medium` declarada no `opencode.json` da cópia | sim (cópia de `git archive`, sem banco nem `dados-exemplo/`) | pedido do usuário; `nvidia/nvidia/nemotron-3-ultra-550b-a55b` indisponível em 2026-12-19 15:30 ("DEGRADED function") |
| S02 | `claude-omni -p` no terminal do app (uma instância por subtarefa) | o que o OmniRoute escolher; effort xhigh, "ultracode ultrathink" no prompt | sim (cópia de `git archive`, sem dados pessoais) | pedido do usuário: segunda frente, sem escolher modelo |
| S02 | `Agent` (instância nova) com Playwright | Haiku, esforço médio | sim | pedido do usuário: Haiku usa o Playwright nos testes de tela |
| S02 | `codex exec --sandbox read-only --ephemeral` | o padrão do Codex CLI | sim (cópia de `git archive`, sem dados pessoais) | pedido do usuário: revisão de código pelo Codex; desenvolvimento por claude-omni e opencode |
| S02 | `qodercli` (permissões por chamada) | o padrão do Qoder | sim (cópia de `git archive`, sem dados pessoais) | executor preferido pelo usuário; entregas de 50 s a 3 min 22 s, sem ajuste |
| S02 | `freebuff` (interativo) | DeepSeek | sim, uma tarefa por vez | completo em 4 min 12 s; gasta horas do saldo do usuário: parado até o OK |
| S02 | `kilo run` | automático, gratuito | sim | completo em 4 min 50 s, usado só no teste comparativo |
| S02 | `opencode run` e `claude-omni -p` (nova rodada, noite) | os mesmos das linhas acima | sim | opencode: 7 min 39 s, com 1 defeito corrigido; claude-omni: 18 min sem entregar |
| S03 | codex exec, só leitura | verificado em 2026-12-21 10:40: revisão do IMP-085, 4 achados | - | - |
| S03 | `qodercli` e `claude-omni -p` | os mesmos da S02 | sim | 2026-12-21 15:39: pedido do usuário de incluir o claude-omni nesta rodada |
| S04 | `qodercli`, `opencode run` (openrouter/free e freellmapi/auto), `kilo run`, `qwen -p`, `freebuff` por terminal virtual e `claude-omni -p` | os que cada terminal escolher | sim (cópia de `git archive`, sem banco nem dados pessoais) | 2026-12-21: os sete testados com a mesma tarefa mínima antes do uso; todos editaram certo; no claude-omni a saída dos comandos vem vazia |
| S05 | os mesmos da S04 | os que cada terminal escolher | sim (cópia de `git archive`) | 2026-12-21: só planejamento até aqui; nenhuma delegação nova |
| S06 | os mesmos da S05 (sem freebuff) | os que cada terminal escolher | sim (cópia da árvore de trabalho) | 2026-12-21: abertura; delegações a registrar |
| S07 | Qoder, Kilo, opencode (reserva); Codex só leitura | os que cada terminal escolher | sim (cópia da árvore de trabalho) | 2026-12-21: abertura; frente de qualidade planejada |
| S08 | Qoder, Kilo, opencode (reserva); Codex só leitura | os que cada terminal escolher | sim (cópia da árvore de trabalho) | 2026-12-21: abertura |
| S09 | Qoder (executor principal, um arquivo por pedido); Kilo e opencode de reserva; Codex só leitura | os que cada terminal escolher | sim (cópia da árvore de trabalho) | 2026-12-22 15:11: abertura |
| S10 | Haiku pela ferramenta Agent (usuário curioso, testes de tela com Playwright); Qoder para código | haiku | sim (cópia de teste na porta 3970) | pedido do usuário |

### Atribuições

| Frente | Escopo / arquivos | Tipo de agente | ID da instância | Sessão | Isolamento | Estado | Data |
|---|---|---|---|---|---|---|---|
| F1 | etapa 1: `client/src/App.tsx` compilar (`npm run typecheck`) | Executor (general-purpose, haiku, esforço baixo) | acf8f321bbb3f9c58 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:01:50 (real); timebox 15 min; durou 23 s |
| F2 | `client/src/lib/types.ts`: exportar AttachmentItem, BirthdayItem, BirthdaysResponse | Executor (haiku, esforço baixo) | a3a9bf4ec7c156c77 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:08; timebox 15 min |
| F3 | `server/db.ts`, `server/import.ts`, `server/index.ts`: mover 4 funções para db.ts exportadas | Executor (haiku, esforço baixo) | ad49f8e627e029c92 | S01 | — (arquivos exclusivos) | ENTREGUE | 2026-12-18 15:08; timebox 15 min |
| F4 | `client/src/App.tsx`: 14 erros de tipo no ImportWizard | Executor (haiku, esforço baixo) | a09889fc719a25908 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:08; timebox 15 min |
| F5 | `tests/smoke/adversarial.spec.ts`: SyntaxError (2074:0) | Executor (haiku, esforço baixo) | a6b07e5b90d265772 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:10; timebox 15 min |
| IMP-043 | `client/src/App.tsx`: merge nos updaters de endereço | Executor (haiku, esforço baixo) | afa0c559a8069574f | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:10; timebox 15 min |
| F6 | `tests/smoke/adversarial.spec.ts`: restaurar 199 acentos (U+FFFD) | Executor (haiku, esforço baixo) | a700b532a9b6056e6 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:27; timebox 15 min |
| F6b | `tests/smoke/adversarial.spec.ts`: corrigir restaurações erradas da F6 | Executor (haiku, esforço baixo) | a336385eedb6522dd | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:27; timebox 15 min |
| F6c | `tests/smoke/adversarial.spec.ts`: 3 linhas vs HEAD + renomear 1º teste 21 → 21a | Executor (haiku, esforço baixo) | a73615c90a47e77b3 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:29; timebox 15 min |
| IMP-044 | `client/src/App.tsx`: botão "Importar N pessoas" voltar ao lote atômico | Executor (haiku, esforço baixo) | adac419db95560aae | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:33; timebox 15 min |
| IMP-047 | `tests/smoke/adversarial.spec.ts`: helper local redeclarado nos testes 21a/21 | Executor (haiku, esforço baixo) | a52830c7088af6135 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:33; timebox 15 min |
| IMP-047b | `tests/smoke/adversarial.spec.ts`: `await` no `.json()` e corpo do merge nos testes 21a/21 | Executor (haiku, esforço baixo) | a80943675555bf006 | S01 | — (arquivo exclusivo) | ABORTADA | 2026-12-18 15:34; timebox 15 min |
| IMP-047b (2ª) | mesmo escopo, após o usuário liberar C:\crud | Executor (haiku, esforço baixo) | a67b58b6fd152ad17 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:36; timebox 15 min |
| IMP-042 / 4a | `server/import-stream.ts` (novo): `nextPending`, `markImported` por stream (contrato PLAN D5) | Executor (haiku, esforço baixo) | aeb255b90aa0f14a7 | S01 | — (arquivo novo) | ENTREGUE | 2026-12-18 15:46; timebox 15 min |
| IMP-042 / 4b | `server/index.ts`: rotas de sessão (contrato PLAN D6) | Executor (haiku, esforço baixo) | a90d87332fa8db367 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:49; timebox 15 min |
| IMP-042 / 4c | `client/src/App.tsx`, `client/src/lib/api.ts`: upload cru + grade de 1 CPF (D6) | Executor (haiku, esforço baixo) | a23ab754340c1f5a6 | S01 | — (arquivos exclusivos) | ENTREGUE | 2026-12-18 15:49; timebox 15 min |
| IMP-042 / 4d | `tests/smoke/adversarial.spec.ts`: teste 18 no fluxo por CPF (`--headed`) | Executor (haiku, esforço baixo) | a2fb98558b8c77679 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 15:51; timebox 15 min |
| IMP-048 | Pular travado + posição sem contar pulados (`import-stream.ts`, `index.ts`, `App.tsx`) | Executor (haiku, esforço baixo) | a412e6fc998514daa | S01 | — (arquivos exclusivos) | ENTREGUE | 2026-12-18 15:56; timebox 15 min |
| IMP-049 | `server/import-stream.ts` `markImported`: fechar leitor antes do rename; tratar erro do stream de escrita | Executor (haiku, esforço baixo) | a84084844afc1a98d | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 16:07; timebox 15 min |
| IMP-045 | `client/src/App.tsx`: seção "Aniversários próximos" | Executor (haiku, esforço baixo) | adc2ec29fc231222b | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 16:11; timebox 15 min |
| IMP-046 | `client/src/App.tsx`: seção "Anexos" na ficha | Executor (haiku, esforço baixo) | a446cee84944f1e60 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 16:13; timebox 15 min |
| REV-S01 | Revisão independente: IMP-042, 043, 045–049, C1, C2 (só leitura) | Revisor (haiku, esforço baixo) | ae47266d392e71d5e | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 16:43; timebox 15 min |
| IMP-052/053 | `server/import-stream.ts`: cache de total/posição + erro de escrita sem pendurar | Executor (haiku, esforço baixo) | a53e2edb34941b2c3 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 16:49; timebox 15 min |
| IMP-050 | `server/index.ts`: upload em .part, limite 200 MB, aborto apaga parcial | Executor (haiku, esforço baixo) | a3c72ce43c8ae1a9f | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 16:49; timebox 15 min |
| REV-S01b | Revisão independente: IMP-050, 052, 053 (só leitura) | Revisor (haiku, esforço baixo) | a4242aaa5fe9407bb | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 16:56; timebox 15 min |
| IMP-054 | `server/index.ts` (rename .part) e `server/import-stream.ts` (rename .tmp): aguardar 'close' | Executor (haiku, esforço baixo) | a1ee9332fb32ed00f | S01 | — (arquivos exclusivos) | ENTREGUE | 2026-12-18 17:00; timebox 15 min |
| REV-S01c | Revisão independente: IMP-054 (só leitura) | Revisor (haiku, esforço baixo) | aa1d4b51ac01927ca | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 17:05; timebox 15 min |
| REV-S01d | Revisão independente: IMP-054, linha corrigida em markImported (só leitura) | Revisor (haiku, esforço baixo) | a269438fb02c7e4b0 | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 17:16; timebox 15 min |
| IMP-055 | `server/import-stream.ts` (cache mtime+size, rm sem mascarar) e rota PUT em `server/index.ts` (drenar req, 413 com Connection: close) | Executor (haiku, esforço baixo) | a65f6328fb603e8c5 | S01 | — (arquivos exclusivos) | PARCIAL | 2026-12-18 17:19; timebox 15 min |
| REV-S01e | Revisão independente: IMP-055 + teste prático no sandbox que o executor não fez (só leitura) | Revisor (haiku, esforço baixo) | a4ff4e0e2b03750e6 | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 17:25; timebox 15 min |
| CONS-S01 | Conselheiro: revisão final da onda de 18/12 (045593b..3da0f9a, kit) — só opina | Conselheiro (Codex CLI, codex exec --sandbox read-only) | codex:default:2026-12-18 18:11 | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 18:11; timeout 600 s; pedido do usuário |
| IMP-056 | Fila por sessão nas rotas de importação (`server/index.ts`) | Executor (haiku, esforço baixo) | a181bba93adc7a2d4 | S01 | — (arquivo exclusivo) | ENTREGUE | 2026-12-18 18:14; timebox 15 min |
| REV-S01f | Revisão independente do IMP-056 (só leitura + sandbox) | Revisor (haiku, esforço baixo) | aa22815dce074a18a | S01 | — (somente leitura) | ENTREGUE | 2026-12-18 18:17; timebox 15 min |
| IMP-057 | Botões e grade da tela de importação contra o DESIGN.md (`App.tsx` ImportWizard, `styles.css`) | Executor (haiku, esforço baixo) | acc3d4b85683cdd39 | S01 | — (arquivos exclusivos) | ENTREGUE | 2026-12-18 19:04; timebox 15 min |
| REV-S01g | Revisão independente IMP-057 + IMP-058 com tela renderizada (só leitura) | Revisor (haiku, esforço baixo) | a93cdc67b2c52c576 | S01 | — (somente leitura) | PARCIAL | 2026-12-18 19:15; timebox 15 min |
| REV-S01h | Revisão visual do refino com screenshots no sandbox de teste (só leitura) | Revisor (haiku, esforço baixo) | afd68e9288a677cd2 | S01 | — (somente leitura) | PARCIAL | 2026-12-18 19:16; timebox 15 min |
| REV-S01i | Revisão prática da busca de CEP por clique na importação (commit 218c714) | Revisor (haiku, esforço baixo) | ac0e03889c68f2b0b | S01 | somente leitura; screenshots em `.revisao/` | ENTREGUE | 2026-12-19 15:14; timebox 15 min |
| G1 | IMP-060: `server/index.ts`, rota `/api/merge` | Executor (opencode, openrouter/openrouter/free, esforço médio) | opencode "G1 fusao servidor" | S02 | cópia isolada no scratchpad | CONCLUÍDA | 2026-12-19 15:32; timebox 15 min |
| G2 | IMP-061: `client/src/App.tsx`, `client/src/lib/api.ts` | Executor (opencode, openrouter/openrouter/free, esforço médio) | opencode "G2 fusao tela" | S02 | cópia isolada no scratchpad | CONCLUÍDA | 2026-12-19 15:32; timebox 15 min |
| O1 | IMP-062: `server/import-stream.ts`, campo com quebra de linha | Executor (claude-omni, ultracode/xhigh) | terminal do usuário, `rodar.ps1 o1` | S02 | cópia isolada no scratchpad | CONCLUÍDA | 2026-12-19 15:34; timebox 15 min |
| O2 | IMP-063: índice por CPF em `server/import-stream.ts` | Executor (claude-omni, ultracode/xhigh) | terminal do usuário, `rodar.ps1 o2` | S02 | cópia isolada no scratchpad (com a O1) | CONCLUÍDA | 2026-12-19 15:43; timebox 15 min |
| O3 | IMP-065: `listOrphans` em `server/import-stream.ts` | Executor (claude-omni, ultracode/xhigh) | terminal do usuário, `rodar.ps1 o3` | S02 | cópia isolada no scratchpad (com O1 e O2) | CONCLUÍDA | 2026-12-19 15:55; timebox 15 min |
| REV-S02a | IMP-061 e IMP-065: telas de fusão e de órfãos, e rota | Revisor (claude-omni, ultracode/xhigh) | terminal do usuário, `revisar.ps1 r1` | S02 | cópia isolada, sem permissão de editar o código | CONCLUÍDA | 2026-12-19 16:03; timebox 15 min |
| REV-S02b | IMP-061 e IMP-065: conferência das duas telas no navegador | Revisor (Haiku, esforço médio) | `Agent` | S02 | servidor de teste na porta 3940, banco vazio, pessoas fictícias | CONCLUÍDA | 2026-12-19 16:05; timebox 15 min |
| REV-S02c | IMP-060 a IMP-063 e IMP-065: diff completo da S02 | Revisor (Codex CLI) | `codex exec --sandbox read-only --ephemeral` | S02 | cópia isolada, sem dados pessoais | CONCLUÍDA | 2026-12-19 16:19; timebox 15 min |
| O4 | IMP-065: fila da sessão e CPF vazio na verificação de órfãos | Executor (claude-omni, ultracode/xhigh) | terminal do usuário, `rodar4.ps1 o4` | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 16:22; timebox 15 min |
| O5 | IMP-065: mesma correção da O4, 2ª tentativa | Executor (claude-omni, ultracode/xhigh) | terminal do usuário, `rodar4.ps1 o5` | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 16:43; timebox 15 min |
| G3 | IMP-065: mesma correção da O4/O5 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada no scratchpad | VERIFICADA | 2026-12-19 16:46; timebox 15 min |
| G4 | IMP-064 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada no scratchpad | VERIFICADA | 2026-12-19 17:02; timebox 15 min |
| REV-S02d | IMP-064: diff e teste 25 | Revisor (Codex CLI) | `codex exec --sandbox read-only --ephemeral` | S02 | cópia isolada, sem dados pessoais | CONCLUÍDA | 2026-12-19 17:16; timebox 10 min |
| W1A | IMP-066 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 17:30; timebox 15 min |
| W1A-Q | IMP-066 | Executor (Qoder CLI 1.2.1, modelo padrão) | `qodercli -p` | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 17:51; refaz W1A, que estourou o tempo e não compilava |
| W1B | IMP-067 | Executor (claude-omni, xhigh) | terminal do usuário, `rodar.ps1 w1b` | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 17:30; timebox 15 min |
| W1B-2 | IMP-067 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada no scratchpad | PARCIAL | 2026-12-19 17:36; timebox 15 min; refaz W1B |
| W1B-K | IMP-067 | Executor de comparação (Kilo 7.10, nemotron-3-ultra free) | `kilo run` em segundo plano | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 17:42; timebox 15 min; mesmo contrato da W1B, pedido do usuário só para esta rodada |
| W1B-K2 | IMP-067 | Executor de comparação (Kilo 7.10, kilo-auto/free) | `kilo run` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 17:44; a W1B-K falhou por serviço da Nvidia fora do ar, sem editar nada |
| W1B-F | IMP-067 | Executor de comparação (freebuff 0.2.39, DeepSeek V4.1 Flash) | terminal virtual (`fb.cjs`) | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 17:51; pedido do usuário |
| REV-W1 | IMP-066, IMP-067, IMP-068 | Revisor (Codex) | `codex exec`, só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 17:54; diff da onda 1 |
| TELA-W1 | IMP-066, IMP-067, IMP-068 | Teste de telas (Haiku, médio) | `Agent` com Playwright | S02 | servidor de teste, porta 3940 | PARCIAL | 2026-12-19 17:54; timebox 15 min |
| TELA-W1-2 | IMP-066, IMP-067, IMP-068 | Teste de telas (Haiku, médio) | mesma instância, retomada | S02 | servidor de teste, porta 3940 | ENTREGUE | 2026-12-19 17:58; telas pequenas, aviso e importação |
| W2A | IMP-069 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:00; timebox 15 min |
| W2B | IMP-070 | Executor (freebuff) | terminal virtual (`fb.cjs`) | S02 | cópia isolada no scratchpad | ABORTADA | 2026-12-19 18:00; timebox 15 min |; parou sem editar nada: o freebuff pediu confirmação para gastar 3 horas do saldo do usuário
| W2B-2 | IMP-070 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:08; timebox 15 min |
| REV-W2B | IMP-070 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:11; 1 achado, descartado com motivo no Histórico |
| TELA-W2 | IMP-069, IMP-070, IMP-071, IMP-072 | Testador de telas (Haiku, esforço médio) | `Agent` | S02 | servidor de telas, porta 3940 | ENTREGUE | 2026-12-19 18:13; timebox 15 min; resumo da importação desatualizado corrigido; foco, vínculo e nome longo conferidos pela coordenadora |
| W3A | IMP-073 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 19:53; timebox 15 min |
| REV-W3A | IMP-073, IMP-075 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 19:57; sem defeitos |
| W3B | IMP-074 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 19:53; timebox 15 min |
| REV-W3B | IMP-074, IMP-069 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 19:58; 2 achados, descartados: rascunho anterior a esta versão mostra o texto de antes, uma vez só; o resumo da importação fecha, mas cada campo errado segue com marca e mensagem, e ele volta completo ao confirmar |
| I1 | IMP-076, IMP-077 | Executor (Qoder) | `qodercli` | S02 | cópia isolada `fusao/i1` | ENTREGUE | 2026-12-19 20:28 |
| REV-I1 | IMP-076, IMP-077 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 20:29; 1 achado, descartado: data com hora (`1982-03-04T12:00:00`) é lida como 1982-03-04, que é o dia certo e aparece na tela antes de gravar |
| M1 | IMP-078 a IMP-081 | Executor (Qoder) | `qodercli` | S02 | cópia isolada `fusao/m1` | VERIFICADA | 2026-12-19 20:40 |
| REV-M1 | IMP-078 a IMP-081 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | VERIFICADA | 2026-12-19 20:46; nenhum defeito |
| N1 | IMP-082 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada `fusao/n1` | VERIFICADA | 2026-12-19 20:43 |
| N2 | IMP-083 | Executor (claude-omni, xhigh) | terminal do usuário, `rodar.ps1 n2` | S02 | cópia isolada `fusao/n2` | ABORTADA | 2026-12-19 20:43 |
| N3 | IMP-083 | Executor (Qoder) | `qodercli` | S02 | cópia isolada `fusao/n3` | VERIFICADA | 2026-12-19 21:02; refaz N2 |
| REV-N3 | IMP-083 e ajuste do IMP-082 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | VERIFICADA | 2026-12-19 21:04; 1 achado, descartado |
| REV-N1 | IMP-082 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | VERIFICADA | 2026-12-19 20:54; 2 achados, 1 real e corrigido |
| REV-W2 | IMP-069, IMP-071, IMP-072 | Revisor (Codex) | `codex exec` só leitura | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:08; 1 achado médio (mensagem junto do campo em contatos e endereços), corrigido |
| W2C | IMP-071 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:00; timebox 15 min |
| W2D | IMP-072 | Executor (Qoder) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 18:00; timebox 15 min |
| W1B-Q | IMP-067 | Executor de comparação (Qoder CLI 1.2.1, modelo padrão) | `qodercli -p` em segundo plano | S02 | cópia isolada no scratchpad | ENTREGUE | 2026-12-19 17:42; timebox 15 min; mesmo contrato da W1B, pedido do usuário só para esta rodada |
| W1C | IMP-068 | Executor (opencode, openrouter/free, médio) | `opencode run` em segundo plano | S02 | cópia isolada no scratchpad | PARCIAL | 2026-12-19 17:30; timebox 15 min |
| R1 | IMP-089 (servidor) | Executor (claude-omni, xhigh) | terminal do app, `rodar.ps1 r1` | S03 | cópia isolada `fusao/r1` | CONCLUÍDA | 2026-12-21 15:39; timebox 15 min; 12 min; código certo, relatório declarou typecheck e build que não rodaram |
| R2 | IMP-088, IMP-089 (tela) | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r2` | CONCLUÍDA | 2026-12-21 15:39; timebox 15 min; 2 min |
| R3 | IMP-090 | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r3` | CONCLUÍDA | 2026-12-21 15:39; timebox 15 min; 2 min |
| R4 | IMP-087, IMP-093 | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r4` | CONCLUÍDA | 2026-12-21 15:39; timebox 15 min; 1 min |
| R5 | IMP-086, IMP-091, IMP-092 | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r5` | CONCLUÍDA | 2026-12-21 15:39; timebox 15 min; 3 min; foco por `setTimeout` corrigido pela coordenadora |
| R6 | IMP-095, IMP-096 | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r6` | CONCLUÍDA | 2026-12-21 16:14; timebox 15 min; 1 min 20 s; espera do CEP ajustada pela coordenadora |
| R7 | IMP-097 | Executor (Qoder) | `qodercli` | S03 | cópia isolada `fusao/r7` | CONCLUÍDA | 2026-12-21 16:28; timebox 15 min; 1 min 20 s; o prompt pedia CSS sem liberar styles.css: o Qoder parou e avisou, e a coordenadora fez os itens 2 e 6 |
| a-banco | IMP-098 | Executor (opencode) | `opencode run`, openrouter/free | S04 | cópia isolada `arena/a-banco` | CONCLUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; 1ª entrega 937 s, 23/25 ocultos (busca por nome e CPF errada); devolvida uma vez com o erro exato; 2ª entrega 345 s, 25/25 |
| a-back | IMP-098 | Executor (claude-omni) | `claude-omni -p` | S04 | cópia isolada `arena/a-back` | CONCLUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; 548 s; 29/29 ocultos |
| a-front | IMP-098 | Executor (Qoder) | `qodercli` | S04 | cópia isolada `arena/a-front` | CONCLUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; 175 s; compila; 4/4 testes de tela integrados |
| b-banco | IMP-099 | Executor (freebuff) | `freebuff` por terminal virtual | S04 | cópia isolada `arena/b-banco` | CONCLUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; 159 s; 12/12 ocultos; 20 mil pessoas em 71 ms |
| b-back | IMP-099 | Executor (Kilo) | `kilo run`, kilo-auto/free | S04 | cópia isolada `arena/b-back` | CONCLUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; 209 s; 22/22 ocultos |
| b-front-q | IMP-099 | Executor (qwen) | `qwen -p` | S04 | cópia isolada `arena/b-front-q` | SUBSTITUÍDA | 2026-12-21 17:14; reserva, no lugar do b-front; estourou 1080 s e não compila (nav sem fechar) |
| b-front-k | IMP-099 | Executor (Qoder) | `qodercli` | S04 | cópia isolada `arena/b-front-k` | CONCLUÍDA | 2026-12-21 17:32; terceiro executor da tela de Pendências; 99 s, 3/3 testes de tela |
| k1 | IMP-100 | Executor (freebuff) | `freebuff` por terminal virtual | S05 | cópia isolada `arena/k1` | ABORTADA | 2026-12-21 19:06; banco: criar e editar; timebox 10 min ; estourou 690 s sem editar; refeita pelo Qoder (k1q) |
| k4 | IMP-100 | Executor (Kilo) | `kilo run` | S05 | cópia isolada `arena/k4` | VERIFICADA | 2026-12-21 19:06; rotas; timebox 10 min ; 21/24 na 1ª; devolvida uma vez; 24/24 na 2ª (88 s) |
| k5 | IMP-100 | Executor (Qoder) | `qodercli` | S05 | cópia isolada `arena/k5` | VERIFICADA | 2026-12-21 19:06; quadro de leitura; timebox 10 min ; 47 s; testes de tela 67–73 passam após a integração |
| k6 | IMP-100 | Executor (claude-omni) | `claude-omni -p` | S05 | cópia isolada `arena/k6` | VERIFICADA | 2026-12-21 19:06; formulário; timebox 10 min ; 613 s; desvio do contrato: fixedPerson com tipo errado e rótulo "Pessoa *" na ficha, corrigidos pela coordenadora |
| k9 | IMP-100 | Executor (opencode) | `opencode run` | S05 | cópia isolada `arena/k9` | VERIFICADA | 2026-12-21 19:06; seção da ficha; timebox 10 min ; 206 s; teste 72 passa |
| k1q | IMP-100 | Executor (Qoder) | linha de comando | S05 | cópia isolada `arena/k1q` | VERIFICADA | 2026-12-21 19:34; k1 refeita: 12/12 em 36 s |
| k2 | IMP-100 | Executor (Kilo) | linha de comando | S05 | cópia isolada `arena/k2` | VERIFICADA | 2026-12-21 19:34; 18/18 em 117 s |
| k7 | IMP-100 | Executor (Qoder) | linha de comando | S05 | cópia isolada `arena/k7` | VERIFICADA | 2026-12-21 19:34; 52 s; teste 69 passa |
| k3 | IMP-100 | Executor (Kilo) | linha de comando | S05 | cópia isolada `arena/k3` | VERIFICADA | 2026-12-21 19:34; 24/24 em 106 s; quadro com 5 mil cartões em 31 ms |
| k8 | IMP-100 | Executor (Qoder) | linha de comando | S05 | cópia isolada `arena/k8` | VERIFICADA | 2026-12-21 19:34; 19 s; teste 70 passa |
| m1 | IMP-101 | Executor (Qoder) | `qodercli` | S06 | cópia isolada `arena/m1` | VERIFICADA | 2026-12-21 20:20; busca na Auditoria; timebox 10 min ; 32 s, certo na primeira; teste 74 passa |
| m2 | IMP-101 | Executor (Kilo) | `kilo run` | S06 | cópia isolada `arena/m2` | VERIFICADA | 2026-12-21 20:20; Selecionar todas em Grupos; timebox 10 min ; 214 s, certo na primeira; teste 75 passa; caixa desalinhada (classe reaproveitada) corrigida pela coordenadora |
| i1 | IMP-102 | Executor (Kilo) | linha de comando | S06 | cópia isolada `arena/i1` | VERIFICADA | 2026-12-21 20:25; separador fora de aspas e lineState; timebox 10 min; 95 s; oculto 6/6 |
| i2 | IMP-102 | Executor (Qoder) | linha de comando | S06 | cópia isolada `arena/i2` | VERIFICADA | 2026-12-21 20:25; normalizeCsvEncoding em arquivo novo; timebox 10 min; 27 s; oculto 5/5 |
| i4 | IMP-102 | Executor (opencode) | linha de comando | S06 | cópia isolada `arena/i4` | VERIFICADA | 2026-12-21 20:25; nome atual no cartão da Auditoria; timebox 10 min; 463 s; teste 78 passa |
| qa | IMP-103 | Executor (Qoder) | linha de comando | S07 | cópia isolada `arena/qa` | VERIFICADA | 2026-12-21 20:52; duplicate-email, duplicate-name, otherPersonIds; timebox 10 min; 52 s; oculto a 6/6 |
| qd | IMP-103 | Executor (Kilo) | linha de comando | S07 | cópia isolada `arena/qd` | VERIFICADA | 2026-12-21 20:52; oito tipos e botões Fundir/Criar acompanhamento; timebox 10 min; 198 s; props opcionais tornadas obrigatórias na integração; teste 79 |
| qb | IMP-103 | Executor (Qoder) | linha de comando | S07 | cópia isolada `arena/qb` | VERIFICADA | 2026-12-21 21:07; sem contato, sem endereço, suspeitos; 40 s; oculto b 13/13 |
| qg | IMP-103 | Executor (Qoder) | linha de comando | S07 | cópia isolada `arena/qg` | VERIFICADA | 2026-12-21 21:07; auditoria do ignorar; 20 s; oculto g 17/17 (o teste G da coordenadora estava errado e foi corrigido) |
| qs | IMP-103 | Executor (Qoder) | linha de comando | S07 | cópia isolada `arena/qs` | PARCIAL | 2026-12-21 21:24; lista de seleção no celular; 25 s; fez o select mas não o CSS pedido; CSS completado pela coordenadora (especificidade `.pending .pending-kind-select` por causa de `.field`); teste 80 |
| qc | IMP-104 | Executor (Qoder) | linha de comando | S08 | cópia isolada `arena/qc` | VERIFICADA | 2026-12-21 22:36; lote, CPF, seleção, zerados; 31 s só com o .tsx (de novo sem o .css, apesar do pedido); devolvido uma vez, CSS em 17 s; teste 82 |
| e1 | D15-E1 | Executor (Qoder) | linha de comando | S08 | cópia isolada `arena/e1` | VERIFICADA | 2026-12-22 14:39; server/export-csv.ts; teste oculto e-unit e1 | Verificada 2026-12-22 14:43: teste oculto passou, suíte 122/122.
| e3 | D15-E3 | Executor (Qoder) | linha de comando | S08 | cópia isolada `arena/e3` | VERIFICADA | 2026-12-22 14:39; splitCsvLine exportada e sem o ' anti-fórmula; teste oculto e-unit e3 | Verificada 2026-12-22 14:43: teste oculto passou, suíte 122/122.
| e2 | D15-E2 | Executor (Qoder) | linha de comando | S08 | cópia isolada `arena/e2` | VERIFICADA | 2026-12-22 14:43; rota /api/export/:kind + filterPersons + auditoria; teste 83 | Verificada 2026-12-22 14:47: 27 s; teste 83; suíte 123/123.
| e4 | D15-E4 | Executor (Qoder) | linha de comando | S08 | cópia isolada `arena/e4` | VERIFICADA | 2026-12-22 14:47; menu Exportar CSV + rótulos da Auditoria; teste 84 | Verificada 2026-12-22 14:56: 60 s; menu, links e rótulos certos; o painel abria empurrando a barra (o pedido não tinha CSS), corrigido pela coordenadora com `.export-menu__panel` em styles.css; teste 84; suíte 124/124.
| p1 | D16-P1 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p1` | VERIFICADA | 2026-12-22 15:30; IsPrimary + ensurePrimary + setPrimary em server/db.ts; teste oculto p-banco | Verificada 2026-12-22 15:55: 47 s, 9/9; o preenchimento fazia subconsulta por linha sem índice (100 mil pessoas > 120 s em toda inicialização); a coordenadora trocou por GROUP BY + índice por pessoa (361 ms). Suíte 124/124.
| p2 | D16-P2 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p2` | VERIFICADA | 2026-12-22 15:55; isPrimary na validação (p2a) e nas rotas (p2b), em sequência; teste 85 | Verificada 2026-12-22 16:25: p2a 21 s, p2b 40 s. Coordenadora: tirou o invólucro personDetailWithPrimary (o GET da ficha ficava sem isPrimary; o campo foi para contactToApi/addressToApi) e criou withPrimary (pessoa nova já entra com a marca; antes a criação ganhava um capítulo "Atualização" e o smoke 8 falhou). Teste 85; suíte 125/125.
| p3 | D16-P3 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p3` | VERIFICADA | 2026-12-22 16:40; lista com primaryContact e city; teste 86 | Verificada 2026-12-22 17:05: 25 s; teste 86; suíte 126/126.
| p4 | D16-P4 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p4` | VERIFICADA | 2026-12-22 16:40; coluna principal no CSV de contatos e endereços; teste oculto e-unit e1 | Verificada 2026-12-22 17:05: 23 s; e-unit 8/8; suíte 126/126.
| p5 | D16-P5 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p5` | VERIFICADA | 2026-12-22 17:05; principal na ficha e na conferência da importação; teste 87 | Verificada 2026-12-22 17:25: 63 s; teste 87; suíte 127/127.
| p6 | D16-P6 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/p6` | VERIFICADA | 2026-12-22 17:25; colunas Contato e Cidade (p6a App.tsx, p6b styles.css, em sequência); teste 88 | Verificada 2026-12-22 17:45: p6a 19 s, p6b 21 s; teste 88; suíte 128/128; prints 1280/375 conferidos.
| m2 | D16-M2 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/m2` | VERIFICADA | 2026-12-22 18:10; tokens no lugar de cores soltas (m2a) e valores escuros (m2b) em styles.css; teste 89 | Verificada 2026-12-22 18:40: m2a 35 s, m2b 20 s; teste 89; suíte 129/129 (folga de 43,99 px no teste 88 corrigida no teste); prints escuros das abas, ficha e 375 conferidos.
| m3 | D16-M3 | Executor (Qoder) | linha de comando | S09 | cópia isolada `arena/m3` | VERIFICADA | 2026-12-22 18:40; seletor de tema (m3a App.tsx, m3b styles.css); teste 90 | Verificada 2026-12-22 19:00: m3a 24 s, m3b 17 s; teste 90; suíte 130/130; prints do cabeçalho claro e escuro a 375. A coordenadora acrescentou no index.html o script que aplica o tema antes da primeira pintura.
| h1 | S10-QUEBRAR | Testador (Haiku) | Agent | S10 | cópia de teste porta 3970; .revisao/haiku/ | VERIFICADA | 2026-12-22 16:15; tentar quebrar o sistema como usuário curioso, 15 min | Relatório recebido 2026-12-22 (7 min, estourou o timebox por conta própria): nenhum achado alto; média: API aceita < e > em rua, cidade, contato e informações (o nome recusa) — a coordenadora conferiu que nenhuma tela insere HTML cru (só aviso.js, com ícones fixos e textContent), então sem XSS; baixas: Esc não fecha a ficha (não é modal), recarregar perde o rascunho (não conferido). Não testou excluir/restaurar nem trocar principal (cobertos pelos testes 85–86).
| i1 | S10-IMPRIMIR | Executor (Qoder) | linha de comando | S10 | cópia isolada `arena/i1` | VERIFICADA | 2026-12-22 16:35; impressão da ficha (i1a botão em App.tsx, i1b @media print em styles.css); teste 92 | Verificada: i1a 23 s, i1b 21 s; coordenadora trocou body #ffffff por var(--bg) (teste 89); teste 92 corrigido duas vezes (painel da aba Auditoria; ficha abre tudo expandido). Parte s06–s09 26/26.
| t1 | S10-TRILHO | Executor (Qoder) | linha de comando | S10 | cópia isolada `arena/t1` | VERIFICADA | 2026-12-22 17:00; trilho de metrô nos itens de Pendências (t1a Pending.tsx, t1b pending.css); teste 93 | Verificada: t1a 16 s, t1b 24 s, sem ajuste; teste 93 (a coordenadora fez o teste criar duas pessoas sem e-mail, porque com um item só o trilho some); suíte 133/133; prints 1280/375.
| c1 | S10-SINAIS | Coordenadora | direto | S10 | server/validation.ts | VERIFICADA | 2026-12-22 16:32; recusa de < e > em todo texto livre; teste 94; suíte 134/134 |
| b-front | IMP-099 | Executor (opencode + freellmapi) | `opencode run`, freellmapi/auto | S04 | cópia isolada `arena/b-front` | SUBSTITUÍDA | 2026-12-21 16:50; sorteio; timebox 15 min; estourou 1080 s; entrega fora do contrato (rótulos, contagens, Abrir ficha); passada ao qwen |

### Log de iterações

- 2026-12-18 15:05 — Ledger restaurado do commit `045593b` (estava sobrescrito); IMP-042 recuperado como IDENTIFIED.

- 2026-12-18 15:03 — Correção: os horários 15:05/15:08/15:10/15:13 escritos antes nesta execução foram estimados pela coordenadora, não lidos do relógio. Horas reais: sessão começou 14:56; F1 atribuída ~15:01. As linhas antigas ficam como estão.
- 2026-12-18 15:02 — F1 (haiku acf8f321bbb3f9c58) ENTREGUE: removeu `  };` duplicado em App.tsx:2441 (fim de `ImportWizard`); conferido pela coordenadora: 4088→4087 linhas, TS1128 sumiu. C1 ainda falha: 17 erros de tipo no cliente e 5 no servidor, independentes do defeito.
- 2026-12-18 15:04 — Triagem: os erros restantes vêm do código sem commit, que inclui partes da onda 2 (anexos, aniversários: `AttachmentItem`, `BirthdayItem`, `/birthdays`) e chama funções inexistentes em `server/db.ts` (`parsePersonPayload`, `checkCpfUnique`, `applyPersonPayload`, `insertContact`, `insertAddress`). A onda 2 aguardava evidência de uso (Q13/Q34). Decisão do dono necessária.

- 2026-12-18 15:08 — Dono escolheu completar o código sem commit. 22 erros quebrados em F2 (types.ts), F3 (server), F4 (App.tsx), sem arquivos em comum; delegadas em paralelo ao Haiku.

- 2026-12-18 15:09 — F2 ENTREGUE (types.ts; campos conferidos contra server/index.ts:514-540 e :640-648). F4 ENTREGUE (App.tsx; tipos ajustados), mas os erros em 2262–2302 eram bug real: updaters de endereço substituem a edição inteira; F4 silenciou com `Partial<>` → IMP-043. F3 ENTREGUE (4 funções + helper movidas para db.ts; import.ts com imports estáticos); hora de fim declarada "~15:15" é estimada (relógio: 15:09). Coordenadora: `npm run typecheck` exit 0, `npm run build` exit 0 → C1 atendido. Suíte disparada.

- 2026-12-18 15:10 — `npm run test:smoke` exit 1: `SyntaxError` em tests/smoke/adversarial.spec.ts:2074 (arquivo sem commit); nenhum teste rodou; SHA-256 do database.sqlite inalterado. F5 e IMP-043 delegadas em paralelo (arquivos distintos).

- 2026-12-18 15:13 — IMP-043 ENTREGUE (haiku, 9 s): os 7 updaters de endereço agora fazem merge com `...prev[i]`; conferido no arquivo; tsc cliente 0. Nota: o snapshot "antes" da coordenadora foi tirado depois do lançamento e já continha a edição — tirar snapshot ANTES de delegar.
- 2026-12-18 15:13 — F5 ENTREGUE (haiku, 3 min): teste 20 sem `});` de fechamento; inserido após a linha 1851; conferido (`diff --strip-trailing-cr` = 1 linha; o sed trocou CRLF por LF no arquivo todo). `playwright test --list`: 62 testes. Pendente: teste 21 ("fusão base") duplicado (linhas 1853–1989 e 1992–2073); títulos com mojibake. Suíte completa disparada.

- 2026-12-18 15:27 — Suíte (2ª) interrompida pela coordenadora após 7 falhas por timeout: app carrega (captura do teste 1a mostra "Nova pessoa"), mas o spec procura `/Endere��os \(/`. Causa: 199 U+FFFD no spec sem commit (HEAD íntegro); provável origem: scripts `fixbom.cjs`/`fixall.cjs`. Banco real intacto.
- 2026-12-18 15:27 — F6 ENTREGUE (haiku, ~4 min): 199 linhas restauradas (134 do HEAD, 65 por contexto); 0 U+FFFD. Conferido: só linhas com U+FFFD mudaram, mas 7 linhas ficaram com `“S${` (S espúrio; HEAD/App.tsx: `“${`) e 330/357 com `'— · '` (HEAD: `'—'`) → F6b. Teste 21 duplicado agora com títulos idênticos: `playwright --list` recusa.

- 2026-12-18 15:29 — F6b ENTREGUE (35 s): 11 linhas (7× `“S${`, 330/357, 121, 1096) conferidas por diff; números de linha do relatório deslocados em 1. F6c ENTREGUE (15 s): linhas 363, 1146, 1606 iguais ao HEAD; 1º teste 21 renomeado para 21a (nada apagado); conferido por diff (4 linhas); `playwright --list` = 62 testes. Premissa de mudança mínima (ponytail) acrescentada ao kit. Suíte disparada com `--headed` (pedido do usuário).

- 2026-12-18 15:33 — Suíte `--headed`: 57 passed, 5 failed (2,6 min); banco real intacto. Os 57 do baseline passam. Falhas: 18 (regressão da importação → IMP-044), 19 (UI de aniversários inexistente → IMP-045), 20 (UI de anexos inexistente → IMP-046), 21a/21 (bug no teste → IMP-047). IMP-044 e IMP-047 delegadas em paralelo (arquivos distintos; risco: ambas usam a porta 3935 do sandbox).

- 2026-12-18 15:34 — IMP-047 (parte a) ENTREGUE (19 s): redeclarações de `cpfSeq`/`nextCpfDigits` removidas nos 2 testes; conferido por diff. Restam erros do próprio teste: `request.get(...).json()` sem `await` (1925, 2028) e `mergeRes.message` lido do APIResponse (servidor responde `message` corretamente, index.ts rota /api/merge) → parte b delegada (a80943675555bf006).

- 2026-12-18 15:34 — IMP-047b ABORTADA: o classificador do modo automático negou ao subagente o `grep` no spec ("Undermining Oversight"); nada alterado (conferido: arquivo idêntico ao snapshot). A coordenadora não repete a ação negada; decisão levada ao usuário.

- 2026-12-18 15:36 — IMP-044 ENTREGUE (2 min): `handleConfirm` volta a `readTexts()` + `confirmImport` (lote atômico); conferido: só App.tsx mudou (59 linhas de diff), servidor intacto, banco real intacto. O subagente rodou `npm run build` e `prepare.mjs` (necessários para o teste). Limitação: as edições da prévia (cpfEdits/contactEdits/addressEdits) não são aplicadas ao lote. Teste 18 avança até a conferência e falha em 1523 (`.conference-row` = 2) porque o banco real tem 2 pendentes pré-existentes (João Silva, Maria Silva; ImportedPending=1), copiados para o sandbox. Pergunta ao usuário.
- 2026-12-18 15:36 — Usuário liberou C:\crud como diretório de trabalho; IMP-047b redelegada.

- 2026-12-18 15:37 — IMP-047b ENTREGUE (14 s): `await` no `.json()` e `mergeBody.message`; conferido por diff. Testes 21a/21 agora falham em regra de negócio: `POST /api/persons` com o CPF do perdedor após a fusão devolve 400, o teste espera 409 (CPF reservado) — investigar servidor. Usuário: João/Maria Silva são sobras de teste (decisão D4).

- 2026-12-18 15:40 — Com autorização do usuário: backup `backups/database.antes-limpeza-20261218-1540.sqlite`; João/Maria Silva com IsDeleted=1 (2 linhas; 0 pendentes restantes); SHA de referência do banco renovado. Teste 18 agora falha em 1520: a mesma pessoa aparece 2× na Conferência (possível importação duplicada no IMP-044) — investigar.

- 2026-12-18 15:46 — Usuário explicou o objetivo real: importação CPF a CPF por stream (PLAN D5). IMP-044 REJECTED (o lote é a causa do estouro de memória). IMP-042 retomado com o contrato D5, quebrado nas etapas 4a–4d. Causa raiz confirmada no código: cliente lê os 3 arquivos inteiros (`file.text()`) e reenvia o texto a cada chamada; servidor faz `split` do arquivo inteiro.

- 2026-12-18 15:49 — 4a ENTREGUE (1 min): `server/import-stream.ts`; conferido: sem readFile, typecheck 0; RSS 103 MB com a base de stress. Contrato HTTP D6 registrado no PLAN; 4b e 4c delegadas em paralelo (arquivos distintos, mesmo contrato).

- 2026-12-18 15:51 — 4b ENTREGUE (1,5 min): 5 rotas D6 só em index.ts (95 linhas novas, nada removido); curl no sandbox: 201/204/400/404/409 conforme contrato; banco real intacto. Pendências anotadas: posição não conta pulados; confirm grava antes de marcar (sem compensação); cada next relê os 3 CSVs (~0,7 s). 4c ENTREGUE (1,5 min): ImportWizard sem `file.text()`/`readTexts`, grade editável de 1 CPF, caminhos batem com D6. Conferido: typecheck 0, build 0. Falta teste na tela (4d).

- 2026-12-18 15:53 — 4d ENTREGUE (2 min): teste 18 no fluxo por CPF (erro corrigido na grade; Registro 1/2 e 2/2) → 1 passed (`--headed`). Notas: aviso de duplicata aparece nas duas linhas da Conferência; `adversarial_clean.ts` e `stress-test.spec.ts` citam o fluxo antigo. Teste manual com `pessoas_stress` em andamento (sandbox próprio, porta 3940).

- 2026-12-18 15:55 — Teste manual `pessoas_stress` no Chrome visível (sandbox próprio, porta 3940): envio dos 3 arquivos + 1º registro em 750 ms; servidor 59 → 93 MB; 2 confirmados (~1,9 s cada), 7 pulados por erro de validação. Falha: no 8º passo o botão "Pular" não respondeu em 30 s — investigar. Posição não avança com pulados (conhecido). Banco real intacto.

- 2026-12-18 16:05 — IMP-048 ENTREGUE (9 min). Risco anotado: `markImported` faz rename antes de fechar o leitor e não trata erro do stream de escrita (pode falhar/pendurar no Windows).

- 2026-12-18 16:10 — IMP-047 concluído pela coordenadora (edição de 4 linhas no spec, sem delegar por ser trivial): servidor já devolvia 409 corretamente; o teste é que mandava payload inválido. Testes 21a/21: 2 passed. Banco real intacto.

- 2026-12-18 16:18 — Suíte completa `--headed`: 61 passed, 1 failed (3 min). Única falha: `stress-test.spec.ts` (usa o fluxo de importação antigo, "Validar dados"); banco real intacto. Testes 18–21 e todos os do baseline passam.

- 2026-12-18 16:42 — `stress-test.spec.ts` reescrito pela coordenadora para o fluxo por CPF (arquivo de 26 linhas, trivial): base de stress, erro de nome vazio no 1º registro, Pular avança para 2 → 1 passed (`--headed`, 8,4 s). Com isso a suíte fica 62/62 (61 da rodada completa + este). Banco real intacto.

- 2026-12-18 16:46 — REV-S01 CONCLUÍDO (3 min): PASS em IMP-042, 043, 045–049, C1 (typecheck/build 0) e C2 (`npm run test:smoke` 62 passed). Findings VERIFIED. Novos: IMP-050…053 (IDENTIFIED). Ressalvas do revisor: sem git, não há prova de que nenhuma asserção foi afrouxada; updaters fora do wizard não auditados; memória com 25 MB não remedida por ele (medida pela coordenadora antes: servidor 93 MB).

- 2026-12-18 16:55 — IMP-050/052/053 ENTREGUES e conferidos por diff (rota PUT; import-stream.ts, 80 linhas). Build 0; `npm run test:smoke` 62 passed (2,2 min); banco real intacto. Falta revisão independente desses três.

- 2026-12-18 16:59 — REV-S01b CONCLUÍDO: PASS em IMP-050/052/053 (com ressalvas), typecheck 0, smoke 62 passed. Ressalvas viraram IMP-054 (médio) e IMP-055 (baixo), IDENTIFIED.

- 2026-12-18 17:10 — REV-S01c: IMP-054 PASS nos renames e na resposta única; FAIL em markImported (erro de escrita antes do end pendurava) → corrigido pela coordenadora (1 linha). Ressalva baixa: req pode ficar pausado sem drenar após erro do ws (somente socket) — juntar ao IMP-055.

- 2026-12-18 17:25 — IMP-055 PARCIAL (12 min, timebox): código pronto, sandbox não testado. Nota de processo: o executor relatou que `python` não está no PATH do ambiente dele (o checador não roda lá); a coordenadora roda o checador normalmente.

- 2026-12-18 17:34 — A pedido do usuário, `tests/smoke/adversarial_clean.ts` (cópia antiga de 16/12, corrompida, fora da suíte) foi removido da pasta de testes e guardado em `backups/adversarial_clean.removido-20261218.ts`. Suíte segue com 62 testes.

- 2026-12-18 17:36 — A pedido do usuário, 16 sobras antigas de `tests/smoke/` (*.tmp, fix*.cjs/ps1, imports.ts, test21_*.ts; nenhuma referenciada) movidas para `backups/smoke-sobras-20261218/`. Suíte: 62 testes listados; typecheck 0.

- 2026-12-18 17:37 — A pedido do usuário: commit 00d2ebd na branch nova `recuperacao-importacao-por-cpf` (21 arquivos: código, testes, kit e STATE/PLAN/Ledger). Fora do commit: CSVs, logs, scripts soltos, importacoes/, .checkpoint/, backups/ (ignorado). Sem push.

### Perguntas ao usuário

| Data | Pergunta | Resposta |
|---|---|---|
| 2026-12-18 15:00 | Restaurar o Ledger, instalar o kit e delegar a correção do typecheck ao Haiku? | 2026-12-18: "Pode seguir" |
| 2026-12-18 15:04 | O código sem commit (~1.860 linhas) tem onda 2 pela metade e não compila (22 erros). Completar esse código ou voltar ao último commit (57/57 verde), guardando as mudanças num branch? | 2026-12-18: "Completar o código" |

#### IMP-043 — Edição de endereço na prévia da importação perde campos já corrigidos

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** revisão da coordenadora do relatório da F4 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · afa0c559a8069574f · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `client/src/App.tsx` ~2261–2303 (cards do ImportWizard)
- **Problema:** cada `onChange` de endereço faz `setAddressEdits(prev => ({ ...prev, [i]: { campo: v } }))`, substituindo a edição da linha. Editar o bairro e depois a cidade apaga a correção do bairro. O campo de contato (2244) já faz o merge certo com `...prev[i]`.
- **Critério de aceite:** todos os updaters de endereço fazem merge com `...prev[i]`; typecheck 0.
- **Evidência:** diff da F4 (tipos trocados para `Partial<>` sem mudar os updaters).

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:09 | — → APPROVED | coordenadora (S01) | bug real escondido pela correção de tipos da F4 |
| 2026-12-18 15:10 | APPROVED → IN_PROGRESS | coordenadora (S01) | afa0c559a8069574f |
| 2026-12-18 15:13 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | relatório afa0c559a8069574f; conferido pela coordenadora; falta revisor independente |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-044 — Importação em lote regrediu: confirma só o registro atual, sem contatos

- **Status:** REJECTED
- **Priority:** HIGH
- **Origem:** suíte `--headed` de 2026-12-18 15:33 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · adac419db95560aae · S01
- **Revisor:** —
- **Local:** `client/src/App.tsx` `handleConfirm` ~2375
- **Problema:** o código do IMP-042 trocou `confirmImport` (lote atômico) por `confirmImportOne` do registro atual, montando contatos só de `contactEdits`; registro não editado vai sem contatos e o servidor recusa ("Informe ao menos um contato.").
- **Critério de aceite:** teste 18 passa; botão "Importar N pessoas" importa todas em lote atômico.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:33 | — → APPROVED | coordenadora (S01) | falha na suíte |
| 2026-12-18 15:33 | APPROVED → IN_PROGRESS | coordenadora (S01) | adac419db95560aae |
| 2026-12-18 15:36 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | relatório adac419db95560aae conferido; edições da prévia não aplicadas ao lote |
| 2026-12-18 15:46 | REVIEW_PENDING → REJECTED | coordenadora (S01) | usuário: o lote atômico é justamente o que estoura memória com bases grandes; o contrato é o fluxo por CPF (PLAN D5, IMP-042) |

#### IMP-045 — Seção "Aniversários próximos" não existe na tela

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** suíte `--headed` de 2026-12-18 15:33 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · adc2ec29fc231222b · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `client/src/App.tsx` (lista de pessoas); API `/api/birthdays` pronta
- **Problema:** teste 19 espera heading `Aniversários próximos (N)` e itens "completa N anos"; `fetchBirthdays` existe em api.ts mas não é usado.
- **Critério de aceite:** teste 19 passa.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:33 | — → APPROVED | coordenadora (S01) | falha na suíte |
| 2026-12-18 16:11 | APPROVED → IN_PROGRESS | coordenadora (S01) | adc2ec29fc231222b |
| 2026-12-18 16:13 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | seção entregue (47 linhas de diff); `openEdit` recebe Pick de PersonListItem (só id) — conferido: só usa item.id; teste 19 passou segundo o relatório; typecheck 0 conferido |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-046 — Seção "Anexos" não existe na ficha

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** suíte `--headed` de 2026-12-18 15:33 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · a446cee84944f1e60 · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `client/src/App.tsx` (ficha da pessoa); API de anexos pronta
- **Problema:** teste 20 espera heading `Anexos` e itens `.attachment-item`; funções de anexos existem em api.ts mas não são usadas.
- **Critério de aceite:** teste 20 passa.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:33 | — → APPROVED | coordenadora (S01) | falha na suíte |
| 2026-12-18 16:13 | APPROVED → IN_PROGRESS | coordenadora (S01) | a446cee84944f1e60 |
| 2026-12-18 16:14 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | seção Anexos na ficha em edição; só App.tsx; typecheck 0 conferido; teste 20 passou segundo o relatório |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-047 — Testes de fusão (21a/21) quebram por helper redeclarado

- **Status:** VERIFIED
- **Priority:** LOW
- **Origem:** suíte `--headed` de 2026-12-18 15:33 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · a52830c7088af6135 · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `tests/smoke/adversarial.spec.ts` ~1855 e ~1994
- **Problema:** `cpfSeq += 1` em `nextCpfDigits` local → `TypeError: Assignment to constant variable`.
- **Critério de aceite:** testes 21a/21 executam; falhas restantes, se houver, descritas sem afrouxar asserções.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:33 | — → APPROVED | coordenadora (S01) | falha na suíte |
| 2026-12-18 15:33 | APPROVED → IN_PROGRESS | coordenadora (S01) | a52830c7088af6135 |
| 2026-12-18 15:34 \12026-12-18: liberou C:\\crud na sessão\2
| 2026-12-18 15:36 \1sobras de teste (usuário, 2026-12-18 15:37)\2
| 2026-12-18 16:10 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | causa do 400: o teste do CPF reservado enviava contatos/endereços vazios e caía na validação antes da unicidade; payload completado e mensagem do servidor incluída na asserção (4 linhas, feito pela coordenadora por ser trivial); 21a e 21: 2 passed; servidor não alterado |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-048 — Importação por CPF: "Pular" trava e posição não conta pulados

- **Status:** VERIFIED
- **Priority:** HIGH
- **Origem:** teste manual com `pessoas_stress` no Chrome, 2026-12-18 15:56 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · a412e6fc998514daa · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `server/import-stream.ts`, `server/index.ts`, `client/src/App.tsx`
- **Problema:** após ~7 alternâncias confirmar(400)/pular, "Pular" não respondeu em 30 s; "Registro X de Y" não avança com pulados.
- **Critério de aceite:** demo com ≥15 iterações sem travar e posição avançando; typecheck/build 0; teste 18 passa.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 15:56 | — → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 15:56 | APPROVED → IN_PROGRESS | coordenadora (S01) | a412e6fc998514daa |
| 2026-12-18 16:05 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | causa: toast de erro duplicado cobria o botão Pular; removido; posição conta 1 e 2; diff conferido (2 arquivos); demo 15 passos e teste 18 OK segundo o relatório |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-049 — `markImported`: rename com leitor aberto e erro de escrita sem tratamento

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** relatório do IMP-048, 2026-12-18 16:07 (S01)
- **Autor:** coordenadora · S01
- **Executor:** general-purpose (haiku) · a84084844afc1a98d · S01
- **Revisor:** general-purpose (haiku) · ae47266d392e71d5e · S01
- **Local:** `server/import-stream.ts` `markImported`
- **Problema:** rename antes de fechar o leitor (pode falhar no Windows); erro do stream de escrita pode pendurar.
- **Critério de aceite:** leitor fechado antes do rename; erro de escrita rejeita sem pendurar e sem deixar .tmp; typecheck 0; teste 18 passa.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:07 | — → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 16:07 | APPROVED → IN_PROGRESS | coordenadora (S01) | a84084844afc1a98d |
| 2026-12-18 16:08 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | leitor fechado antes do rename; erro de escrita propagado; diff só em markImported; typecheck 0; erro de escrita real não exercitado |
| 2026-12-18 16:46 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão independente REV-S01: PASS |

#### IMP-050 — Upload de importação sem limite e sem tratar aborto

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** revisão independente REV-S01, 2026-12-18 16:46
- **Autor:** revisor ae47266d392e71d5e · S01 (transcrito pela coordenadora)
- **Executor:** general-purpose (haiku) · a3c72ce43c8ae1a9f · S01
- **Revisor:** general-purpose (haiku) · a4242aaa5fe9407bb · S01
- **Local:** `server/index.ts` PUT /api/import/sessions/:id/files/:kind
- **Problema:** `req.pipe(ws)` sem limite de tamanho e sem destruir o stream em aborto: upload interrompido deixa CSV truncado que `nextPending` lê sem erro.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:46 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01 |
| 2026-12-18 16:49 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 16:49 | APPROVED → IN_PROGRESS | coordenadora (S01) | a3c72ce43c8ae1a9f |
| 2026-12-18 16:51 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | .part + rename, aborto apaga parcial, limite 200 MB (413 não exercitado); diff só na rota PUT |
| 2026-12-18 16:59 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão REV-S01b: PASS com ressalvas (viraram IMP-054/055) |

#### IMP-051 — Sessões de importação acumulam em importacoes/

- **Status:** REJECTED
- **Priority:** MEDIUM
- **Origem:** revisão independente REV-S01, 2026-12-18 16:46
- **Autor:** revisor ae47266d392e71d5e · S01 (transcrito pela coordenadora)
- **Executor:** —
- **Revisor:** —
- **Local:** `server/index.ts` POST /api/import/sessions
- **Problema:** cada sessão cria pasta nova e nada remove; disco cresce.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:46 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01 |
| 2026-12-18 16:50 | IDENTIFIED → REJECTED | coordenadora (S01) | decisão do usuário: manter todas as pastas de sessão; o nome já tem data e hora (AAAAMMDD-HHMMSS-xxxx) — PLAN D7 |

#### IMP-052 — Cada próximo registro relê os CSVs inteiros

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** revisão independente REV-S01, 2026-12-18 16:46
- **Autor:** revisor ae47266d392e71d5e · S01 (transcrito pela coordenadora)
- **Executor:** general-purpose (haiku) · a53e2edb34941b2c3 · S01
- **Revisor:** general-purpose (haiku) · a4242aaa5fe9407bb · S01
- **Local:** `server/import-stream.ts` nextPending
- **Problema:** O(arquivo) por registro: 0,7–1,9 s com a base de stress.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:46 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01 |
| 2026-12-18 16:49 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 16:49 | APPROVED → IN_PROGRESS | coordenadora (S01) | a53e2edb34941b2c3 |
| 2026-12-18 16:55 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | cache de total/posição; leitura de pessoas para no 1º pendente: 500 ms → ~350 ms por registro (restante = varredura de contatos/endereços) |
| 2026-12-18 16:59 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão REV-S01b: PASS com ressalvas (viraram IMP-054/055) |

#### IMP-053 — markImported pode pendurar se o erro de escrita vier após o último write

- **Status:** VERIFIED
- **Priority:** LOW
- **Origem:** revisão independente REV-S01, 2026-12-18 16:46
- **Autor:** revisor ae47266d392e71d5e · S01 (transcrito pela coordenadora)
- **Executor:** general-purpose (haiku) · a53e2edb34941b2c3 · S01
- **Revisor:** general-purpose (haiku) · a4242aaa5fe9407bb · S01
- **Local:** `server/import-stream.ts` markImported
- **Problema:** `once(out,'finish')` não rejeita se 'error' ocorreu antes da espera.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:46 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01 |
| 2026-12-18 16:49 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 16:49 | APPROVED → IN_PROGRESS | coordenadora (S01) | a53e2edb34941b2c3 |
| 2026-12-18 16:49 | IMP-051: limpar pastas de sessões em `importacoes/` apaga os CSVs enviados (com as marcas de isimported). Apagar ao terminar a importação, apagar sessões abandonadas após N dias, ou manter tudo? | manter tudo, com data e hora no nome (usuário, 2026-12-18 16:50) |
| 2026-12-18 16:55 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | esperas de drain/finish rejeitam em erro (teste com .tmp como diretório: rejeita em 2 ms) |
| 2026-12-18 16:59 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | revisão REV-S01b: PASS com ressalvas (viraram IMP-054/055) |

#### IMP-054 — Rename logo após 'finish' pode falhar no Windows

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Origem:** revisão independente REV-S01b, 2026-12-18 16:59
- **Autor:** revisor a4242aaa5fe9407bb · S01 (transcrito pela coordenadora)
- **Executor:** general-purpose (haiku) · a1ee9332fb32ed00f · S01
- **Revisor:** general-purpose (haiku) · a269438fb02c7e4b0 · S01
- **Local:** `server/index.ts` rota PUT (rename .part); `server/import-stream.ts` markImported (rename .tmp)
- **Problema:** espera 'finish' e não 'close'; no Windows o rename com fd ainda aberto pode dar EPERM/EBUSY (upload some com 500; pessoa fica sem marca). Não reproduzido.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:59 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01b |
| 2026-12-18 17:00 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 17:00 | APPROVED → IN_PROGRESS | coordenadora (S01) | a1ee9332fb32ed00f |
| 2026-12-18 17:03 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | rename após 'close' nos dois pontos; diff conferido (8 linhas); typecheck 0; smoke 62 passed e sandbox stress segundo o relatório |
| 2026-12-18 17:10 | REVIEW_PENDING → REVIEW_PENDING | coordenadora (S01) | REV-S01c: itens 1, 2, 4 PASS; item 3 FAIL (markImported pendurava se `out` falhasse antes do end); corrigido pela coordenadora com 1 linha (`if (outErr) throw outErr;` antes de `out.end()`); build 0; smoke rodado; aguarda nova revisão |
| 2026-12-18 17:17 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01d: PASS 1–4; erro forçado rejeita em 2 ms; ressalva baixa (rm sem recursive mascara o erro original) vai para IMP-055 |

#### IMP-055 — Cache de posição pode defasar; 413 pode chegar como ECONNRESET

- **Status:** VERIFIED
- **Priority:** LOW
- **Origem:** revisão independente REV-S01b, 2026-12-18 16:59
- **Autor:** revisor a4242aaa5fe9407bb · S01 (transcrito pela coordenadora)
- **Executor:** general-purpose (haiku) · a65f6328fb603e8c5 · S01
- **Revisor:** general-purpose (haiku) · a4ff4e0e2b03750e6 · S01
- **Local:** `server/import-stream.ts` nextPending/markImported; `server/index.ts` rota PUT
- **Problema:** mudança externa dentro da resolução do mtime e incremento sem conferir mtime podem defasar position/total; no 413 a resposta sai antes do fim do corpo. Também (REV-S01c/d): req pode ficar pausado sem drenar após erro do ws; `rm(tmp)` sem recursive mascara o erro original se o .tmp for diretório.
- **Critério de aceite:** a definir na triagem.

| Data | Transição | Quem | Motivo |
|---|---|---|---|
| 2026-12-18 16:59 | — → IDENTIFIED | coordenadora (S01) | apontado pela revisão REV-S01b |
| 2026-12-18 17:19 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário pediu a correção |
| 2026-12-18 17:19 | APPROVED → IN_PROGRESS | coordenadora (S01) | a65f6328fb603e8c5 |
| 2026-12-18 17:25 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | executor PARCIAL (timebox): 4 itens no código, typecheck/build 0, smoke 62 passed; teste no sandbox não feito → incluído na revisão; diff conferido (10 + 24 linhas) |
| 2026-12-18 17:26 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01e: PASS 1–4 + teste prático (upload 204 com tamanhos iguais, posição 1→2, skip repetido sem contar em dobro, edição externa invalida o cache); 413 só por leitura; ressalvas remotas (mesmo mtime+size; concorrência) aceitas |

#### IMP-056 - Serializar por sessão as operações da importação (conselheiro CONS-S01)

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `server/import-stream.ts` (`markImported`, `.tmp` único por sessão), `server/index.ts` (rotas PUT files, GET next, POST confirm/skip)
- **Executor:** general-purpose (haiku) · a181bba93adc7a2d4 · S01
- **Revisor:** general-purpose (haiku) · aa22815dce074a18a · S01
- **Autor:** conselheiro Codex (CONS-S01) → triagem da coordenadora
- **Impacto:** duas requisições simultâneas na mesma sessão (duas abas, retentativa de rede, clique duplo antes do `busy` aplicar) podem disputar o `.tmp`/`rename` e perder uma marcação de isimported, ou `/next` entregar o mesmo CPF duas vezes; uploads simultâneos do mesmo tipo disputam o `.part`. A tela já desabilita botões enquanto `busy`, o que reduz mas não elimina o risco. Também lembrado: CSV com campo multilinha entre aspas não é suportado (limitação conhecida do D5) e o custo por CPF segue proporcional ao arquivo.
- **Critérios de aceitação (proposta):** (1) fila/mutex em memória por sessão (encadeamento de promessas por diretório) envolvendo confirm, skip, next e upload; (2) teste com dois confirm/skip simultâneos → as duas linhas marcadas, nenhum `.tmp` sobrando; (3) suíte smoke sem regressão.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-18 18:12 | → IDENTIFIED | coordenadora (S01) | parecer do conselheiro CONS-S01 (Codex): "não encerrar ainda; exigir verificação/correção de concorrência" |
| 2026-12-18 18:14 | IDENTIFIED → APPROVED | coordenadora (S01) | usuário: "Pode corrigir o IMP-056" |
| 2026-12-18 18:14 | APPROVED → IN_PROGRESS | coordenadora (S01) | a181bba93adc7a2d4 |
| 2026-12-18 18:17 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | executor ENTREGUE: withImportLock em next/confirm/skip/PUT; typecheck/build 0, smoke 62 passed, 3 pares de skip paralelos marcados, sem .tmp; diff conferido (só server/index.ts, import-stream.ts intacto). Ressalva: executor rodou `git status` (só leitura) contra a regra |
| 2026-12-18 18:22 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01f: itens 1, 2 e 4 PASS; 3 PASS com ressalva média (cliente que desiste na fila deixaria o PUT preso) → guarda de 1 linha aplicada pela coordenadora no início da operação; typecheck/build 0; smoke 62 passed; SHA do banco OK. Baixas aceitas: upload lento segura a fila da sessão (desenho); confirm gravado com markImported falhando devolve 500 (pré-existente) |

#### IMP-057 - Tela de importação fora do catálogo de botões e grade sem estilo

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/App.tsx` (ImportWizard), `client/src/styles.css`
- **Autor:** usuário (relato: "botões fora da cor e tamanhos irregulares") + inspeção da coordenadora na tela renderizada (sandbox 3950)
- **Executor:** general-purpose (haiku) · acc3d4b85683cdd39 · S01
- **Impacto:** "Remover contato/endereço" em botão neutro (catálogo pede danger-ghost) e "Remover endereço 1" quebrando em 2 linhas; `.import-grid`/`.import-card` sem CSS (tabela estreita, cabeçalhos centralizados, campos desiguais); estilo inline no resumo.
- **Critérios de aceitação:** (1) remover = `btn--danger-ghost` "Remover" com aria-label completo; (2) grade com largura total, th à esquerda, células 8px 12px, campos 100%; (3) espaçamento dos botões Adicionar; (4) sem estilo inline; (5) typecheck/build 0 e smoke sem regressão; (6) revisão confere a tela renderizada contra o DESIGN.md.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-18 19:04 | → APPROVED | coordenadora (S01) | usuário: "Siga pelo caminho mais recomendado" (kit + correção da tela) |
| 2026-12-18 19:04 | APPROVED → IN_PROGRESS | coordenadora (S01) | acc3d4b85683cdd39 |
| 2026-12-18 19:15 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | executor ENTREGUE (typecheck/build 0, smoke 62); diff conferido; efeito colateral no resumo final (.import-summary encolhido e com opacidade) desfeito pela coordenadora |
| 2026-12-18 19:16 | REVIEW_PENDING (sem mudança) | coordenadora (S01) | REV-S01g PARCIAL: A (importação), pisos e typecheck PASS; DESIGN.md divergente do CSS (padding dos botões, raio 4px, trilho do acordeão, raio do toast) → corrigido; token órfão removido; tela não vista (prompt proibia copiar o banco) → REV-S01h com o sandbox de teste |
| 2026-12-18 19:22 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01g/h: código, pisos (44px, foco 3px), escala de raios/sombras e DESIGN.md×CSS PASS após correções (DESIGN.md: botões, raio 4px, trilho do acordeão, raio do toast; token órfão removido); typecheck 0; smoke 62 passed; SHA OK. Limitação: os revisores não viram a tela (1ª: prompt proibia copiar o banco; 2ª: leitura de PNG fora do projeto bloqueada pelo app — não contornada); conferência visual feita pela coordenadora no sandbox (lista, formulário, modal, toast, importação), que acrescentou o estilo do botão do campo de arquivo |


#### IMP-058 - Refino visual do sistema pela linguagem do toast

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/styles.css` (tokens de raio/sombra, botões, painéis, modal, toast de reserva), `DESIGN.md`, `.impeccable/config.json`
- **Autor:** usuário ("o toast é mais moderno que o resto do sistema; modernizar o resto" → escolheu "Refino do sistema")
- **Executor:** coordenadora (S01), com a skill impeccable (modo Operate) — desvio registrado: trabalho de direção visual feito pela coordenadora, revisão por instância nova
- **Mudança:** escala de raios 8/12/14px (controle/painel/overlay) e três sombras suaves com deslocamento, a partir do aviso.js; removidas faixas grossas em caixas arredondadas (form-steps, modal, cartão de restauração, linha lateral do acordeão), atendendo os achados do hook border-accent-on-rounded; botões 8×16px com sombra leve; DESIGN.md atualizado; fonte Geist registrada como exceção intencional do hook (fixada no DESIGN.md).
- **Verificação da coordenadora:** tela renderizada no sandbox (lista, modal, toast, formulário) coerente; typecheck 0, build 0, smoke 62 passed, SHA do banco OK.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-18 19:15 | → IN_PROGRESS | coordenadora (S01) | usuário escolheu "Refino do sistema" |
| 2026-12-18 19:15 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S01) | revisão REV-S01g atribuída |
| 2026-12-18 19:16 | REVIEW_PENDING (sem mudança) | coordenadora (S01) | REV-S01g PARCIAL: A (importação), pisos e typecheck PASS; DESIGN.md divergente do CSS (padding dos botões, raio 4px, trilho do acordeão, raio do toast) → corrigido; token órfão removido; tela não vista (prompt proibia copiar o banco) → REV-S01h com o sandbox de teste |
| 2026-12-18 19:22 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01g/h: código, pisos (44px, foco 3px), escala de raios/sombras e DESIGN.md×CSS PASS após correções (DESIGN.md: botões, raio 4px, trilho do acordeão, raio do toast; token órfão removido); typecheck 0; smoke 62 passed; SHA OK. Limitação: os revisores não viram a tela (1ª: prompt proibia copiar o banco; 2ª: leitura de PNG fora do projeto bloqueada pelo app — não contornada); conferência visual feita pela coordenadora no sandbox (lista, formulário, modal, toast, importação), que acrescentou o estilo do botão do campo de arquivo |

#### IMP-059 - Importação consultava o ViaCEP ao sair do campo CEP

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/App.tsx` (`ImportWizard`, `lookupCep`), `client/src/styles.css` (`.import-grid`), `tests/smoke/adversarial.spec.ts` (teste 18)
- **Autor:** coordenadora (S01), na revisão do `PRODUCT.md`; decisão do usuário: "Só por clique"
- **Problema:** sair do campo CEP consultava o serviço e substituía o endereço já corrigido; falhas passavam em silêncio.
- **Executor:** coordenadora (S01); revisão por instância nova
- **Mudança:** botão "Buscar CEP" por endereço, avisos de CEP inválido e de falha, Confirmar/Pular aguardam a busca; grade com botões empilhados e rolagem própria em tela estreita. Commit 218c714.
- **Verificação da coordenadora:** typecheck 0, build 0, smoke 62 passed, SHA do banco OK, capturas em 1024 e 375 px.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:14 | → REVIEW_PENDING | coordenadora (S01) | entregue no commit 218c714 antes do registro; revisão REV-S01i atribuída a pedido do usuário |
| 2026-12-19 15:19 | REVIEW_PENDING → VERIFIED | coordenadora (S01) | REV-S01i: requisito, falhas, linha certa, 44px, sem rolagem da página e typecheck PASS; achado médio (edição no endereço durante a busca era sobrescrita) corrigido travando logradouro, bairro, cidade e UF enquanto busca; teste 18 ampliado e provado por mutação (com a busca ao sair do campo, falha: esperado 0, recebido 1); smoke 62 passed; SHA OK. A correção foi conferida pela coordenadora, sem segunda revisão. Aceitos (baixa): Voltar liberado durante a busca, sem erro; grade em 320/375 px rola sem indicação visual |

#### IMP-060 - Fusão de pessoas não leva vínculos nem anexos

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `server/index.ts`, rota `POST /api/merge`
- **Autor:** coordenadora (S02); tarefa evolutiva pedida pelo usuário para testar modelo gratuito
- **Problema:** vínculos ficam apontando para a pessoa excluída e os anexos ficam inacessíveis.
- **Critérios de aceitação:** teste 22 (vínculos, espelhos, par duplicado, anexo com arquivo, auditoria, restauração); typecheck, build e suíte verdes.
- **Executor:** openrouter/free via opencode, esforço médio (G1, S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:32 | → IN_PROGRESS | coordenadora (S02) | pedido do usuário; delegado ao modelo gratuito |
| 2026-12-19 15:45 | IN_PROGRESS (sem mudança) | coordenadora (S02) | G1 (openrouter/free, médio) entregue em 13 min; só `server/index.ts`; diff lido e conforme o contrato; ainda não integrado nem testado no projeto |
| 2026-12-19 15:47 | IN_PROGRESS (sem mudança) | coordenadora (S02) | G1 integrada sem ajuste; typecheck 0, build 0, testes 17, 20, 21, 21a e 22 passaram; suíte completa em execução |
| 2026-12-19 15:50 | IN_PROGRESS → VERIFIED | coordenadora (S02), revisora independente do executor | suíte completa 64 passed com G1, G2 e O1; typecheck 0; build 0; SHA do banco real OK |
| 2026-12-19 16:22 | VERIFIED (sem mudança) | coordenadora (S02) | REV-S02c (Codex): colisão de nome de anexo descartada, `StoredName` é UUID v4; sem outro achado em A |

#### IMP-061 - Fusão de pessoas não tem tela

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `client/src/App.tsx`, `client/src/lib/api.ts`
- **Autor:** coordenadora (S02); tarefa evolutiva pedida pelo usuário para testar modelo gratuito
- **Problema:** o servidor funde, mas nenhuma tela usa; o usuário confirmou que terá tela (2026-12-19).
- **Critérios de aceitação:** teste 23 (busca, bloqueio com alterações, modal, erro, clique duplo, sucesso); typecheck, build e suíte verdes.
- **Executor:** openrouter/free via opencode, esforço médio (G2, S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:32 | → IN_PROGRESS | coordenadora (S02) | pedido do usuário; delegado ao modelo gratuito |
| 2026-12-19 15:47 | IN_PROGRESS (sem mudança) | coordenadora (S02) | G2 (openrouter/free, médio) entregue em 14 min; só os 2 arquivos permitidos; declarou COMPLETADO, mas a chamada ia para `/api/api/merge` (404) e a fusão nunca funcionaria; a coordenadora corrigiu isso, escondeu a busca depois da escolha, descartou resposta atrasada e arrumou a linha de botões (`styles.css`, 1 regra); teste 23 passou e telas conferidas em `.revisao/fusao-*.png`; suíte completa em execução |
| 2026-12-19 15:50 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | suíte completa 64 passed com G1, G2 e O1; typecheck 0; build 0; SHA do banco real OK; falta segunda revisão porque a coordenadora alterou a entrega |
| 2026-12-19 16:13 | REVIEW_PENDING (sem mudança) | coordenadora (S02) | REV-S02a (claude-omni, ~10 min): 6 achados, nenhum confirmado por ela; conferidos no código e descartados (o contador da busca compara só a própria sequência; `PUT` grava vínculos novos na linha 958; `PairKey` é direcional e único entre ativos; anexos da seção não dependem dos contatos); falta a REV-S02b no navegador |
| 2026-12-19 16:18 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | REV-S02b (Haiku, Playwright): fluxo completo PASS; achado real: foco caía em BODY ao escolher e em "Escolher outra", corrigido e coberto no teste 23; suspeita de corte em 390 px não se confirmou (medição e capturas, modal incluído); suíte 65 passed; a correção do foco foi conferida só pela coordenadora |

#### IMP-062 - Importação por CPF não aceita campo com quebra de linha

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `server/import-stream.ts`
- **Autor:** coordenadora (S02); segunda frente pedida pelo usuário (limitação registrada no `PRODUCT.md`)
- **Problema:** o leitor trata cada linha física como registro; um campo entre aspas com quebra parte o registro em dois.
- **Critérios de aceitação:** registro lógico em leitura e regravação, por stream; aspa sem fim não engole o arquivo; arquivo sem quebra dá resultado idêntico ao anterior; typecheck, build e suíte verdes.
- **Executor:** claude-omni (O1, S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:34 | → IN_PROGRESS | coordenadora (S02) | delegado ao claude-omni no terminal |
| 2026-12-19 15:43 | IN_PROGRESS (sem mudança) | coordenadora (S02) | O1 entregue em ~8 min; diff só no arquivo permitido; aceite oculto 25/25; 40 mil casos aleatórios contra o parser original sem divergência; integrada no projeto, typecheck 0, build 0; suíte em execução |
| 2026-12-19 15:47 | IN_PROGRESS (sem mudança) | coordenadora (S02) | suíte com a O1: 62 passed (sem os testes 22/23); SHA do banco real OK |
| 2026-12-19 15:50 | IN_PROGRESS → VERIFIED | coordenadora (S02), revisora independente do executor | suíte completa 64 passed com G1, G2 e O1; typecheck 0; build 0; SHA do banco real OK |

#### IMP-063 - Importação relê contatos e endereços inteiros a cada CPF

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `server/import-stream.ts`
- **Autor:** coordenadora (S02); limitação registrada no `PRODUCT.md`
- **Problema:** `nextPending` varre os dois arquivos do começo ao fim para cada pessoa; o tempo cresce com a base.
- **Critérios de aceitação:** resultado idêntico ao anterior em 300 casos aleatórios; com 300 mil contatos, menos de 1/5 do tempo a partir da segunda chamada; só posições em memória; typecheck, build e suíte verdes.
- **Executor:** claude-omni (O2, S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:43 | → IN_PROGRESS | coordenadora (S02) | delegado ao claude-omni no mesmo terminal |
| 2026-12-19 15:55 | IN_PROGRESS (sem mudança) | coordenadora (S02) | O2 entregue em ~10,5 min; só o arquivo permitido; 300 casos aleatórios idênticos à versão anterior; aceite da O1 25/25; 300 mil contatos: ~535 ms → ~1 ms por pessoa, com ~1,6 s na primeira; custo aceito: ~25 linhas do agrupador de registros duplicadas; integrada, typecheck 0, build 0; suíte em execução |
| 2026-12-19 15:59 | IN_PROGRESS → VERIFIED | coordenadora (S02), revisora independente do executor | suíte completa 64 passed com a O2; SHA do banco real OK |

#### IMP-064 - Restaurar uma pessoa reativa vínculo com outra que continua excluída

- **Status:** VERIFIED
- **Priority:** LOW
- **Local:** `server/index.ts`, `POST /api/persons/:id/restore-total`
- **Autor:** coordenadora (S02), na leitura da G1
- **Problema:** a restauração total reativa todos os vínculos da cascata sem conferir se a outra pessoa está ativa. Se X e Y são vinculadas, X é excluída e depois Y é excluída ou fundida, restaurar X deixa um vínculo ativo com uma pessoa excluída. Já existia antes da fusão; visto por leitura, não reproduzido.
- **Critérios de aceitação:** restaurar X não deixa vínculo ativo com pessoa excluída.
- **Executor:** opencode, openrouter/free (G4, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:45 | → IDENTIFIED | coordenadora (S02) | leitura do código |
| 2026-12-19 17:02 | IDENTIFIED → IN_PROGRESS | coordenadora (S02) | aprovado pelo usuário; reproduzido no teste 25 (prévia promete o vínculo, e ele fica ativo com pessoa excluída). O contrato passa o vínculo para o grupo de exclusão da outra pessoa, senão ele não voltaria; delegado ao opencode (G4) |
| 2026-12-19 17:16 | IN_PROGRESS → VERIFIED | coordenadora (S02) | G4 (opencode, 11 min) correta; integrada a mesma regra em forma menor. Teste 25 falhava antes e passa agora; suíte 66 passed; SHA do banco real OK. REV-S02d (Codex) deu REVISAR com 1 achado, descartado: a linha Y→X é comparada com a pessoa que não é X, e o teste 25 prova que ela continua excluída (a prévia de Y ainda a lista depois de X voltar) |

#### IMP-065 - Importação ignora em silêncio contatos e endereços sem pessoa

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `server/import-stream.ts` (nova função `listOrphans`)
- **Autor:** coordenadora (S02); limitação registrada no `PRODUCT.md`
- **Problema:** registros cujo CPF não está em `pessoas.csv` são ignorados sem aviso.
- **Critérios de aceitação:** total e amostra de até 50, com linha física e CPF; leitura por stream; não altera arquivos; typecheck, build e suíte verdes. A rota e a tela ficam para uma tarefa seguinte.
- **Executor:** claude-omni (O3, S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 15:55 | → IN_PROGRESS | coordenadora (S02) | delegado ao claude-omni no mesmo terminal |
| 2026-12-19 15:59 | IN_PROGRESS (sem mudança) | coordenadora (S02) | O3 entregue em ~2,5 min; só o arquivo permitido; aceite oculto passou; integrada. Rota `GET /api/import/sessions/:id/orphans`, aviso na tela e teste 24 feitos pela coordenadora a pedido do usuário; typecheck 0, build 0; telas em `.revisao/orfaos-*.png`; suíte em execução |
| 2026-12-19 16:02 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | suíte completa 65 passed; SHA do banco real OK; falta revisão independente da rota e da tela, escritas pela coordenadora |
| 2026-12-19 16:13 | REVIEW_PENDING (sem mudança) | coordenadora (S02) | REV-S02a (claude-omni): nenhum achado procede (50 linhas é o contrato e a tela diz "e mais N"; 404 de sessão inexistente é igual às outras rotas; `updatePeopleCsvIsimported` é do fluxo antigo, fora deste caminho); falta a REV-S02b no navegador |
| 2026-12-19 16:18 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | REV-S02b (Haiku, Playwright): passos 1 a 3 PASS; em 390 px o aviso aberto rola por dentro e corta o título seguinte, aceito como está (baixa); suíte 65 passed |
| 2026-12-19 16:22 | VERIFIED → IN_PROGRESS | coordenadora (S02) | REV-S02c (Codex): reaberto por 2 achados confirmados: a verificação segura a fila da sessão (~2 s com 100 mil linhas por arquivo, ~20 s com 1 milhão) e trata CPF vazio como órfão mesmo quando `nextPending` o associa; correção delegada ao claude-omni (O4) |
| 2026-12-19 16:43 | IN_PROGRESS (sem mudança) | coordenadora (S02) | O4 abortada: passou de 20 min, sem atividade nos últimos 8 e sem nenhuma edição; reatribuída como O5 |
| 2026-12-19 16:46 | IN_PROGRESS (sem mudança) | coordenadora (S02) | O5 terminou em 2 min 46 s sem editar nada (a saída foi uma chamada de ferramenta escrita como texto); reatribuída ao opencode como G3 |
| 2026-12-19 16:59 | IN_PROGRESS → VERIFIED | coordenadora (S02) | G3 (opencode, 9 min) integrada com uma simplificação da coordenadora; aceite com rota concorrente: dois "pular" em 514 ms durante verificação de 5,8 s (antes esperavam até o fim), CPF vazio coerente com `nextPending`, nenhuma cópia temporária sobra; suíte 65 passed; SHA do banco real OK. Sem teste permanente na suíte para esses dois casos; sem nova revisão independente |

#### IMP-066 - Importação: foco perdido, erro fora da tela e saída sem aviso

- **Status:** VERIFIED
- **Priority:** HIGH
- **Local:** `ImportWizard`, App.tsx
- **Autor:** Impeccable critique (S02)
- **Problema:** F2, F3, F4, F9 e F23 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 26 da suíte e nenhuma regressão.
- **Executor:** Qoder CLI 1.2.1 (W1A-Q, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 17:30 | → IN_PROGRESS | coordenadora (S02) | usuário aprovou "tudo, em ondas"; teste escrito antes e falhando na versão atual; delegado |
| 2026-12-19 17:51 | IN_PROGRESS → IN_PROGRESS | coordenadora (S02) | opencode estourou 18 min com JSX quebrado e modal duplicado (W1A abortada); reatribuído ao Qoder (W1A-Q) |
| 2026-12-19 17:54 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder (87 s) integrado sem mudanças; suíte 68 de 69, a falha era do teste 26 (exigia que Ctrl+Enter fechasse o modal, fora do contrato); corrigido, testes 24 e 26 OK; typecheck, build e SHA do banco OK |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-067 - Aniversários empurram a tabela e o aviso cobre "Salvar pessoa"

- **Status:** VERIFIED
- **Priority:** HIGH
- **Local:** App.tsx (`birthdays`), styles.css
- **Autor:** Impeccable critique (S02)
- **Problema:** F1, F6 e F20 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 27 da suíte e nenhuma regressão.
- **Executor:** Qoder CLI 1.2.1 (W1B-Q, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 17:30 | → IN_PROGRESS | coordenadora (S02) | usuário aprovou "tudo, em ondas"; teste escrito antes e falhando na versão atual; delegado |
| 2026-12-19 17:36 | IN_PROGRESS → IN_PROGRESS | coordenadora (S02) | claude-omni encerrou em 5 min sem editar nada (W1B abortada); reatribuído ao opencode (W1B-2) |
| 2026-12-19 17:44 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder (80 s) integrado sem mudanças; typecheck, build e testes 2b, 19 e 27 OK |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-068 - Anexo e fusão não avisam que são definitivos; vermelho sólido fora de modal

- **Status:** VERIFIED
- **Priority:** HIGH
- **Local:** `AttachmentsSection`, `MergeSection`, App.tsx
- **Autor:** Impeccable critique (S02)
- **Problema:** F5, F15, F18 e F19 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 28 da suíte e nenhuma regressão.
- **Executor:** opencode, openrouter/free (W1C, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 17:30 | → IN_PROGRESS | coordenadora (S02) | usuário aprovou "tudo, em ondas"; teste escrito antes e falhando na versão atual; delegado |
| 2026-12-19 17:40 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | relatório do W1C declarou o modal pronto, mas o diff não tinha o JSX; a coordenadora completou na integração; typecheck, build e testes 20, 22, 23 e 28 OK |
| 2026-12-19 17:58 | REVIEW_PENDING → REVIEW_PENDING | coordenadora (S02) | Codex sem achados; captura do Haiku mostrou nome longo vazando do modal e "Ver todos" colado à lista; corrigidos no CSS; testes 20, 27 e 28 OK |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-069 - Importação fora do padrão da ficha e com rolagem lateral

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `ImportWizard`, styles.css
- **Autor:** Impeccable critique (S02)
- **Problema:** F10, F11, F22 e F28 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 29 da suíte e nenhuma regressão.
- **Executor:** Qoder (W2A, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 18:00 | → IN_PROGRESS | coordenadora (S02) | onda 2; teste escrito antes e falhando; delegado |
| 2026-12-19 18:06 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder lido e integrado; teste 29 passa; falta revisão do Codex e suíte completa |
| 2026-12-19 19:58 | REVIEW_PENDING (sem mudança) | coordenadora (S02) | Haiku viu o resumo do topo listar erro já corrigido; corrigido e coberto pelo teste 29 |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-070 - Auditoria: foco perdido, códigos internos, botões desalinhados e ajuda densa

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `AuditPanel`, styles.css
- **Autor:** Impeccable critique (S02)
- **Problema:** F16, F21, F24, F27 e F30 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 30 da suíte e nenhuma regressão.
- **Executor:** Qoder (W2B-2, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 18:00 | → IN_PROGRESS | coordenadora (S02) | onda 2; teste escrito antes e falhando; delegado |
| 2026-12-19 18:11 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder integrado; teste 30 passa; achado do Codex (fila de foco para restaurações paralelas) descartado: só um elemento tem foco e vale o pedido mais recente |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-071 - Ficha: foco perdido ao remover linha e links de erro pequenos

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `PersonForm`, styles.css
- **Autor:** Impeccable critique (S02)
- **Problema:** F7 e F29 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 31 da suíte e nenhuma regressão.
- **Executor:** Qoder (W2C, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 18:00 | → IN_PROGRESS | coordenadora (S02) | onda 2; teste escrito antes e falhando; delegado |
| 2026-12-19 18:06 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder lido e integrado; teste 31 passa; falta revisão do Codex e suíte completa |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-072 - Importação grava UTC e o erro de CPF repetido não diz de quem é

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** server/db.ts, index.ts, import.ts
- **Autor:** Impeccable critique (S02)
- **Problema:** F8 e F12 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 32 da suíte e nenhuma regressão.
- **Executor:** Qoder (W2D, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 18:00 | → IN_PROGRESS | coordenadora (S02) | onda 2; teste escrito antes e falhando; delegado |
| 2026-12-19 18:06 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder lido e integrado; teste 32 passa; falta revisão do Codex e suíte completa |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-073 - Conferência aponta a duplicata, mas não leva à fusão

- **Status:** VERIFIED
- **Priority:** LOW
- **Local:** `ConferenceView`, `MergeSection`, `GET /api/import/pending`
- **Autor:** Impeccable critique (S02)
- **Problema:** F13 do critique de 2026-12-19.
- **Critérios de aceitação:** teste 33 da suíte e nenhuma regressão.
- **Executor:** Qoder (W3A, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 19:53 | → IN_PROGRESS | coordenadora (S02) | teste escrito antes e falhando; delegado |
| 2026-12-19 19:57 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder lido e integrado; função sem uso removida; testes 18 e 33 passam |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-074 - Acabamento: trilho quebrado, CPF em duas linhas, fechar aviso pequeno e chip impreciso

- **Status:** VERIFIED
- **Priority:** LOW
- **Local:** styles.css, aviso.js, `PersonForm`, DESIGN.md
- **Autor:** Impeccable critique (S02)
- **Problema:** F17, F25 e F26 do critique de 2026-12-19, mais o CPF quebrado em 1440 px.
- **Critérios de aceitação:** teste 34 da suíte e nenhuma regressão.
- **Executor:** Qoder (W3B, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 19:53 | → IN_PROGRESS | coordenadora (S02) | teste escrito antes e falhando; delegado |
| 2026-12-19 19:58 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | diff do Qoder integrado; o trilho ainda quebrava (linhas implícitas da grade), corrigido pela coordenadora; teste 34 passa |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-075 - Ficha: o foco no primeiro erro rouba a digitação de outro campo

- **Status:** VERIFIED
- **Priority:** MEDIUM
- **Local:** `scheduleFocusError`
- **Autor:** coordenadora (S02)
- **Problema:** 50 ms depois de salvar com erro, o foco vai ao primeiro erro mesmo se o usuário já digita em outro campo; visto na suíte, com o CPF digitado dentro do Nome. Anterior às ondas do front.
- **Critérios de aceitação:** teste 6 do smoke da suíte e nenhuma regressão.
- **Executor:** coordenadora (W3C, sessão S02)
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 19:53 | → REVIEW_PENDING | coordenadora (S02) | teste escrito antes e falhando; corrigido pela coordenadora |
| 2026-12-19 20:01 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 75 de 75; revisão do Codex concluída; telas conferidas; banco real intacto |

#### IMP-076 - Importação: data dd/mm/aaaa aparece vazia e é gravada sem o usuário ver

- **Status:** VERIFIED
- **Executor:** Qoder (I1, sessão S02)
- **Priority:** HIGH
- **Local:** `toImportDraft`, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** o CSV aceita `04/03/1982`, mas o campo de data só mostra aaaa-mm-dd; a tela fica vazia e Confirmar grava a data mesmo assim. Confirmado no código; anterior às ondas do front.
- **Critérios de aceitação:** a data do CSV aparece no campo e o que se vê é o que se grava; data ilegível vira erro no campo com o texto original.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:09 | → IDENTIFIED | coordenadora (S02) | conferido no código; espera a decisão do usuário |
| 2026-12-19 20:27 | IDENTIFIED → APPROVED | usuário | "Pode corrigir os dois da importação" |
| 2026-12-19 20:27 | APPROVED → IN_PROGRESS | coordenadora (S02) | I1, Qoder em cópia isolada |
| 2026-12-19 20:29 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | integrado; typecheck 0, build 0, testes 29, 32, 35 e 36 passam |
| 2026-12-19 20:32 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 77 de 77; REV-I1 sem correção a fazer; banco real intacto |

#### IMP-077 - Importação: arquivo trocado é aceito

- **Status:** VERIFIED
- **Executor:** Qoder (I1, sessão S02)
- **Priority:** MEDIUM
- **Local:** `PUT /api/import/sessions/:id/files/:kind` e `/next`
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** contatos.csv enviado no lugar de pessoas abre a revisão com nome e data vazios; o envio por sessão não confere o cabeçalho. Anterior às ondas do front.
- **Critérios de aceitação:** arquivo sem as colunas esperadas é recusado com mensagem que diz qual arquivo e quais colunas.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:09 | → IDENTIFIED | coordenadora (S02) | conferido no código; espera a decisão do usuário |
| 2026-12-19 20:27 | IDENTIFIED → APPROVED | usuário | "Pode corrigir os dois da importação" |
| 2026-12-19 20:27 | APPROVED → IN_PROGRESS | coordenadora (S02) | I1, Qoder em cópia isolada |
| 2026-12-19 20:29 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | integrado; typecheck 0, build 0, testes 29, 32, 35 e 36 passam |
| 2026-12-19 20:32 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 77 de 77; REV-I1 sem correção a fazer; banco real intacto |

#### IMP-078 - Busca de CEP apaga o que o usuário digitou

- **Status:** VERIFIED
- **Executor:** Qoder (M1, sessão S02)
- **Priority:** MEDIUM
- **Local:** `searchCep` e `lookupCep`, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** resposta do ViaCEP sem logradouro ou bairro apaga os valores digitados, na ficha e na importação.
- **Critérios de aceitação:** valor vazio da resposta não apaga o da tela, e um aviso cita o que foi mantido.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:40 | → IDENTIFIED | coordenadora (S02) | conferido no código |
| 2026-12-19 20:40 | IDENTIFIED → APPROVED | usuário | "Pode corrigir esses quatro" |
| 2026-12-19 20:40 | APPROVED → IN_PROGRESS | coordenadora (S02) | M1, Qoder em cópia isolada |
| 2026-12-19 20:46 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | M1 integrada sem ajuste; typecheck 0, build 0, testes 37 a 40 passam; REV-M1 sem defeitos; falta a suíte completa |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-079 - Tipo de contato desconhecido vira "Outro" sem aviso

- **Status:** VERIFIED
- **Executor:** Qoder (M1, sessão S02)
- **Priority:** MEDIUM
- **Local:** `toContactType`, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** `whatsapp` no CSV é gravado como Outro sem aviso.
- **Critérios de aceitação:** tipo não reconhecido fica sem escolha, marcado com o texto original, e só grava depois da escolha.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:40 | → IDENTIFIED | coordenadora (S02) | conferido no código |
| 2026-12-19 20:40 | IDENTIFIED → APPROVED | usuário | "Pode corrigir esses quatro" |
| 2026-12-19 20:40 | APPROVED → IN_PROGRESS | coordenadora (S02) | M1, Qoder em cópia isolada |
| 2026-12-19 20:46 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | M1 integrada sem ajuste; typecheck 0, build 0, testes 37 a 40 passam; REV-M1 sem defeitos; falta a suíte completa |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-080 - Vínculo não diz quem é pai de quem

- **Status:** VERIFIED
- **Executor:** Qoder (M1, sessão S02)
- **Priority:** MEDIUM
- **Local:** Vínculos em `PersonForm`, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** o tipo já vem "Pai ou mãe" e a tela não diz o sentido; risco de gravar invertido.
- **Critérios de aceitação:** tipo começa sem escolha e uma frase diz o sentido ("Bruno é pai ou mãe de Ana.").
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:40 | → IDENTIFIED | coordenadora (S02) | conferido no código |
| 2026-12-19 20:40 | IDENTIFIED → APPROVED | usuário | "Pode corrigir esses quatro" |
| 2026-12-19 20:40 | APPROVED → IN_PROGRESS | coordenadora (S02) | M1, Qoder em cópia isolada |
| 2026-12-19 20:46 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | M1 integrada sem ajuste; typecheck 0, build 0, testes 37 a 40 passam; REV-M1 sem defeitos; falta a suíte completa |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-081 - Busca por nome com número traz CPFs

- **Status:** VERIFIED
- **Executor:** Qoder (M1, sessão S02)
- **Priority:** MEDIUM
- **Local:** `GET /api/persons`, server/index.ts
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** "Zélia 320" traz também quem tem 320 no CPF.
- **Critérios de aceitação:** texto com letra busca só no nome.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:40 | → IDENTIFIED | coordenadora (S02) | conferido no código |
| 2026-12-19 20:40 | IDENTIFIED → APPROVED | usuário | "Pode corrigir esses quatro" |
| 2026-12-19 20:40 | APPROVED → IN_PROGRESS | coordenadora (S02) | M1, Qoder em cópia isolada |
| 2026-12-19 20:46 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | M1 integrada sem ajuste; typecheck 0, build 0, testes 37 a 40 passam; REV-M1 sem defeitos; falta a suíte completa |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-082 - "Restaurar em Auditoria" deixa a tela longe do botão

- **Status:** VERIFIED
- **Executor:** opencode, openrouter/free (N1, sessão S02)
- **Priority:** MEDIUM
- **Local:** `AuditPanel`, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** a rolagem acontece antes de a lista carregar, e o botão fica milhares de pixels abaixo.
- **Critérios de aceitação:** com a lista carregada, o gatilho de "Restaurar total" fica visível e com o foco.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:43 | → IN_PROGRESS | coordenadora (S02) | o usuário pediu algo para testar no opencode e no claude-omni |
| 2026-12-19 20:52 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | N1 (opencode, 7 min 39 s) integrada sem mudança; teste 41 passa; faltam a revisão do Codex e a suíte completa |
| 2026-12-19 20:54 | REVIEW_PENDING (sem mudança) | coordenadora (S02) | REV-N1 (Codex): 2 achados. O 1º é real e foi reproduzido (com resposta rápida, o foco ainda está no aviso clicado e o pedido era descartado): corrigido, e o teste 41 agora cobre resposta rápida e lenta. O 2º foi descartado: ao voltar, o foco está na aba clicada e o pedido cai (coberto no teste 41) |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-083 - Busca não diz quantas pessoas encontrou

- **Status:** VERIFIED
- **Executor:** Qoder (N3, sessão S02)
- **Priority:** MEDIUM
- **Local:** lista de pessoas, client/src/App.tsx
- **Autor:** Impeccable critique 2, avaliação A (S02)
- **Problema:** o total não aparece nem é anunciado para leitor de tela.
- **Critérios de aceitação:** total visível em região `status`, coerente com a busca na tela.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-19 20:43 | → IN_PROGRESS | coordenadora (S02) | o usuário pediu algo para testar no opencode e no claude-omni |
| 2026-12-19 21:02 | IN_PROGRESS → IN_PROGRESS | coordenadora (S02) | claude-omni estourou 18 min com JSX quebrado e sem mostrar o total (N2 abortada); reatribuído ao Qoder (N3) |
| 2026-12-19 21:04 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S02) | N3 (Qoder, 50 s) integrada sem mudança; typecheck 0, build 0, teste 42 passa; telas conferidas em 1440 e 390; REV-N3 e suíte completa em andamento |
| 2026-12-19 21:05 | REVIEW_PENDING (sem mudança) | coordenadora (S02) | REV-N3 (Codex): 1 achado, descartado. Manter o total anterior até a resposta chegar é o contrato (número e palavra mudam juntos); limpar a cada tecla faria a linha piscar. Ajuste do IMP-082: sem defeito. Falta a suíte completa |
| 2026-12-19 21:09 | REVIEW_PENDING → VERIFIED | coordenadora (S02) | suíte completa 83/83, typecheck 0, build 0, banco real intacto; revisado pelo Codex |

#### IMP-084 - Linha de vínculo desalinhada

- **Status:** VERIFIED
- **Executor:** coordenadora (sessão S03)
- **Priority:** LOW
- **Local:** client/src/styles.css (`.link-row`)
- **Autor:** usuário (S03)
- **Problema:** nome e frase do Tipo recuados em relação aos rótulos; coluna Tipo cortava "Cônjuge/companheiro(a)".
- **Critérios de aceitação:** textos alinhados com os rótulos e tipo inteiro visível.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 10:40 | → VERIFIED | coordenadora (S03) | conferido na tela em 1172 px; suíte 87/87; sem revisão independente (só CSS) |

#### IMP-085 - Descer na estação: transição entre a tabela e a ficha

- **Status:** VERIFIED
- **Executor:** coordenadora (sessão S03)
- **Priority:** MEDIUM
- **Local:** client/src/App.tsx, client/src/styles.css, tests/smoke/adversarial.spec.ts
- **Autor:** usuário (S03), escolha no overdrive do Impeccable
- **Problema:** abrir e fechar a ficha trocava a tela sem continuidade, e a rolagem da lista não era guardada.
- **Critérios de aceitação:** nó e nome viajam na ida e na volta; volta à mesma linha, rolagem e foco; funciona sem suporte e com movimento reduzido.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 10:40 | → REVIEW_PENDING | coordenadora (S03) | testes 43 (três modos); quadros conferidos em 1440 e 390 |
| 2026-12-21 10:40 | REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex: 4 achados; corrigidos lista lenta, abertura atrasada (defeito antigo) e rolagem na outra aba (teste 44); descartados "ficha inacessível" (ela espera em Pessoas) e "número obsoleto" (o número muda para o da posição nova). Correções pós-revisão conferidas só pela coordenadora. Suíte 87/87, em quatro partes com bancos separados; typecheck 0, build 0, banco real intacto. Teste 12: medição corrigida (dois elementos lidos em momentos diferentes) |

#### IMP-086 - Aniversários empurram a lista

- **Status:** VERIFIED
- **Executor:** Qoder (R5), sessão S03
- **Priority:** HIGH
- **Autor:** Impeccable critique 2 (A16); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A16 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-087 - Vínculos: busca muda e foco perdido

- **Status:** VERIFIED
- **Executor:** Qoder (R4), sessão S03
- **Priority:** HIGH
- **Autor:** Impeccable critique 2 (A06, A07, A13); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A06, A07, A13 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-088 - Importação: remover sem Desfazer e foco perdido

- **Status:** VERIFIED
- **Executor:** Qoder (R2), sessão S03
- **Priority:** HIGH
- **Autor:** Impeccable critique 2 (A09, A12); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A09, A12 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-089 - Importação: "Pular" sem volta

- **Status:** VERIFIED
- **Executor:** claude-omni (R1, servidor) e Qoder (R2, tela), sessão S03
- **Priority:** HIGH
- **Autor:** Impeccable critique 2 (A10); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A10 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-090 - Importação: falta de ajuda, modelo bloqueado, UF livre, erros sem link, recarregar sem aviso

- **Status:** VERIFIED
- **Executor:** Qoder (R3), sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A14, A15, A17, A20, A36); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A14, A15, A17, A20, A36 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-091 - Conferência: seleção, botão em lote e foco

- **Status:** VERIFIED
- **Executor:** Qoder (R5), sessão S03
- **Priority:** HIGH
- **Autor:** Impeccable critique 2 (A11, A21, A30, A31, A33); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A11, A21, A30, A31, A33 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-092 - Lista: nomes dos botões e foco ao voltar e ao excluir

- **Status:** VERIFIED
- **Executor:** Qoder (R5), sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A27, A32, A34); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A27, A32, A34 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-093 - Fusão com aviso vermelho à toa e limite do anexo escondido

- **Status:** VERIFIED
- **Executor:** Qoder (R4), sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A24, A35); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A24, A35 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-094 - Aviso cobre campos no celular

- **Status:** VERIFIED
- **Executor:** coordenadora, sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A38); aprovado pelo usuário em 2026-12-21
- **Problema e critérios:** achados A38 do relatório da crítica 2; contrato no prompt da frente.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 15:39 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Sete e médios" |
| 2026-12-21 16:00 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex aprovou o diff sem achados; testes 45 a 52 novos; suíte 95/95; fotos em 1440 e 390 px |

#### IMP-095 - Auditoria: restaurações antes da História

- **Status:** VERIFIED
- **Executor:** Qoder (R6), sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A39); aprovado pelo usuário em 2026-12-21, com emenda ao PRODUCT.md
- **Problema e critérios:** achado A39 do relatório da crítica 2; contrato no prompt da frente R6.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 16:14 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Aplicar as duas" |
| 2026-12-21 16:19 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex sem achados; testes 2d (reescrito), 2h e 53; suíte 97/97; fotos em 1440 e 390 px |

#### IMP-096 - Ficha: Salvar aceita linhas válidas sem Confirmar

- **Status:** VERIFIED
- **Executor:** Qoder (R6), sessão S03
- **Priority:** MEDIUM
- **Autor:** Impeccable critique 2 (A40); aprovado pelo usuário em 2026-12-21, com emenda ao PRODUCT.md
- **Problema e critérios:** achado A40 do relatório da crítica 2; contrato no prompt da frente R6.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 16:14 | → IN_PROGRESS | coordenadora (S03) | o usuário escolheu "Aplicar as duas" |
| 2026-12-21 16:19 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex sem achados; testes 2d (reescrito), 2h e 53; suíte 97/97; fotos em 1440 e 390 px |

#### IMP-097 - Seis ajustes de tela da crítica 2

- **Status:** VERIFIED
- **Executor:** Qoder (R7), sessão S03
- **Priority:** LOW
- **Autor:** Impeccable critique 2 (A19, A22, A23, A25, A28, A37)
- **Problema e critérios:** seis achados baixos do relatório da crítica 2; contrato no prompt da frente R7. No A23, o quadro some em toda edição, e não só sem pendência, para a tela não pular durante a digitação; os selos das seções já mostram a pendência. No A37, o botão de anexos tinha a mesma exceção de foco e entrou junto.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 16:28 | → IN_PROGRESS | coordenadora (S03) | o usuário pediu "Corrigir os seis" |
| 2026-12-21 16:33 | IN_PROGRESS → REVIEW_PENDING → VERIFIED | coordenadora (S03) | Codex sem achados; testes 54 e 55 novos; suíte 98 de 99, falhando só o 30, que exigia o alinhamento antigo; ajustado, 30 e 55 passaram; fotos em 1440 e 390 px |

#### IMP-098 - Grupos de pessoas (tela nova)

- **Status:** VERIFIED
- **Executor:** opencode (banco), claude-omni (servidor) e Qoder (tela), sessão S04
- **Priority:** MEDIUM
- **Autor:** usuário (pedido de 2026-12-21)
- **Problema e critérios:** criar, editar, excluir com volta, incluir e remover pessoas em lote, com auditoria, fusão e exportação; contratos em `arena/prompts/a-*.txt`.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 16:50 | → IN_PROGRESS | coordenadora (S04) | o usuário escolheu Grupos e Pendências; terminais por sorteio, com nota e troca |
| 2026-12-21 17:42 | IN_PROGRESS → VERIFIED | coordenadora (S04) | suíte 106/106 no C:\crud (4 partes); ocultos de banco 25/25 e 12/12, de rotas 29/29 e 22/22, de tela 60–66; Codex: 6 apontamentos, nenhum defeito confirmado (desempenho medido em 79 ms e 164 ms com 20 mil pessoas; ignorar sem auditoria é decisão do contrato; auditoria da fusão coberta pelo teste) |

#### IMP-099 - Central de pendências (tela nova)

- **Status:** VERIFIED
- **Executor:** freebuff (banco), Kilo (servidor) e opencode + freellmapi (tela), sessão S04
- **Priority:** MEDIUM
- **Autor:** usuário (pedido de 2026-12-21)
- **Problema e critérios:** telefone repetido, ficha sem e-mail e importado não conferido, com abrir ficha e ignorar com volta; contratos em `arena/prompts/b-*.txt`.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 16:50 | → IN_PROGRESS | coordenadora (S04) | o usuário escolheu Grupos e Pendências; terminais por sorteio, com nota e troca |
| 2026-12-21 17:42 | IN_PROGRESS → VERIFIED | coordenadora (S04) | suíte 106/106 no C:\crud (4 partes); ocultos de banco 25/25 e 12/12, de rotas 29/29 e 22/22, de tela 60–66; Codex: 6 apontamentos, nenhum defeito confirmado (desempenho medido em 79 ms e 164 ms com 20 mil pessoas; ignorar sem auditoria é decisão do contrato; auditoria da fusão coberta pelo teste) |

#### IMP-100 - Acompanhamento de contatos com kanban

- **Status:** VERIFIED
- **Executor:** freebuff (K1), Kilo (K4), Qoder (K5), claude-omni (K6) e opencode (K9), sessão S05
- **Priority:** MEDIUM
- **Autor:** usuário (pedido de 2026-12-21; decisões D10 a D12)
- **Problema e critérios:** quadro com quatro situações, mover por botão e arrasto, data de retorno com atrasado, seção na ficha; critérios A1–A6 e contrato em PLAN.md §8.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 19:06 | → IN_PROGRESS | coordenadora (S05) | K0 feita; primeiro lote disparado com pedidos de um parágrafo |
| 2026-12-21 19:34 | IN_PROGRESS → REVIEW_PENDING | coordenadora (S05) | K1–K10 integradas; testes ocultos de banco 24/24 e rotas 24/24; tela 67–73 7/7; suíte antiga 106/106 (6b intermitente só em paralelo, 6/6 em série); banco real intacto |
| 2026-12-21 19:40 | REVIEW_PENDING → VERIFIED | coordenadora (S05) | Codex (só leitura) achou 3: carga duplicada e sem descarte de resposta antiga na ficha, opção de pessoa sem teclado, Tentar novamente que não recarregava; corrigidos. Olho na tela: chip Atrasado sem estilo (classe errada no contrato da coordenadora) e botões em coluna; corrigidos. Suíte 113/113, banco real intacto |

#### IMP-101 - Busca na Auditoria, Selecionar todas em Grupos, CPF sem quebra e teste 6b

- **Status:** VERIFIED
- **Executor:** Qoder (M1), Kilo (M2), coordenadora (M3 e 6b), sessão S06
- **Priority:** LOW
- **Autor:** usuário (próximos passos 2, 3 e 4; D13)
- **Problema e critérios:** filtrar a História por pessoa por nome ou CPF (teste 74); "Selecionar todas desta página" nas duas listas de Grupos (teste 75); CPF sem quebra a 375 px; teste 6b estável em paralelo.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 20:20 | → IN_PROGRESS | coordenadora (S06) | M1 e M2 disparados; 6b com espera pela ficha fechar (12/12 em paralelo, mas a versão antiga também passou 12/12: causa não confirmada) |
| 2026-12-21 20:12 | IN_PROGRESS → VERIFIED | coordenadora (S06) | M1 e M2 certos na primeira; meu teste 74 tinha dígitos no nome e casava com o CPF (corrigido); teste 27 antigo pegava o rótulo novo "Buscar na história" (restrito ao painel de Pessoas); M3 feita; olho a 375 px; suíte 115/115; banco real intacto |

#### IMP-102 - Importação endurecida (codificação, separador, confirmação dupla, falha ao marcar) e nome atual na Auditoria

- **Status:** VERIFIED
- **Executor:** Kilo (I1), Qoder (I2), opencode (I4), coordenadora (I3: rotas), sessão S06
- **Priority:** HIGH
- **Autor:** revisão adversária do Codex (só leitura) triada pela coordenadora; IMP-017 (nome antigo)
- **Problema e critérios:** CSV em Latin-1/UTF-16 corrompia acentos; `;` entre aspas trocava o separador; a mesma linha podia ser confirmada duas vezes; falha ao marcar a linha deixava a pessoa gravada e o registro preso; cartão da Auditoria com nome antigo. Testes ocultos `i-unit.mts` e 76–78, conferidos falhando antes. Descartados do parecer: CPF com letras (irreal), CPF vazio (comportamento combinado), dois processos (fora do uso local).
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 20:25 | → IN_PROGRESS | coordenadora (S06) | I1, I2 e I4 disparados |
| 2026-12-21 20:39 | IN_PROGRESS → VERIFIED | coordenadora (S06) | I1 6/6, I2 5/5, I4 com o teste 78; I3 (rotas) revista pelo Codex: 3 achados, 2 corrigidos (UTF-16 corrompido vira 400; desfazer só apaga filhos auditados da operação), 1 aceito (arquivo lido inteiro na memória, limite de 200 MB); testes 76–78; suíte 118/118; banco real intacto. Não testado: desfazer quando o arquivo está bloqueado |

#### IMP-103 - Qualidade da base na aba Pendências (D14)

- **Status:** VERIFIED
- **Executor:** Qoder (Q-a, Q-b, Q-g), Kilo (Q-d), coordenadora (Q-c, Q-e), sessão S07
- **Priority:** MEDIUM
- **Autor:** usuário (grill-me S07)
- **Problema e critérios:** PLAN §9, critérios Q1–Q7; teste oculto `q-banco.mts` (a/b/g), conferido falhando antes.
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 20:52 | → IN_PROGRESS | coordenadora (S07) | Q-a e Q-d disparados |
| 2026-12-21 21:07 | IN_PROGRESS → VERIFIED | coordenadora (S07) | Q-a, Q-b, Q-g (Qoder) e Q-d (Kilo) aprovados de primeira; Q-c e Q-e pela coordenadora. Codex na integração: 6 achados, 2 corrigidos (formulário fechava só ao salvar e ficava aberto ao trocar de aba, agora fecha e devolve o foco; guarda contra fundir consigo), 4 rejeitados com evidência (a aba recarrega ao voltar; criar acompanhamento não resolve pendência; 100 mil pessoas < 1 s medido). Conferência visual: 375 px sem rolagem; Auditoria mostrava 'Cadastro' e 'no-email:' cru, corrigido para 'Pendência ignorada' e o nome do tipo. Teste 79; suíte 119/119; banco real intacto |
| 2026-12-21 21:24 | VERIFIED (sem mudança) | coordenadora (S07) | melhoria pedida pelo usuário: tipos de pendência como lista de seleção até 560 px (teste 80) |

#### IMP-104 - Ajustes baratos da crítica de Pendências

- **Status:** VERIFIED
- **Executor:** Qoder, sessão S08
- **Priority:** MEDIUM
- **Autor:** crítica do Impeccable (S08), escolha do usuário "corrigir os baratos"
- **Problema e critérios:** lote acima da lista e "Ignorar as 1"; CPF quebrando a 375 px; tipo selecionado só por cor; tipos zerados com o mesmo peso. Teste 82. Descartados: aba ativa escondida no celular (só ocorre ao redimensionar a janela; o teste 83 passou antes da mudança) e Fundir sem escolha (decisão Q13: a escolha é trocável na tela de fusão).
- **Historico:**
| Data/hora | Transição | Quem | Motivo/evidência |
|---|---|---|---|
| 2026-12-21 22:36 | → VERIFIED | coordenadora (S08) | teste 82 falhou antes e passa; suíte 122/122; banco real intacto |
