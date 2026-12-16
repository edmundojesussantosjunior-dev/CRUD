---
name: crud-cadastro-pessoas
description: Aprendizado vivo do sistema web local de cadastro de pessoas (TypeScript + SQLite) em C:\CRUD — regras de produto confirmadas no grill-me, decisões de implementação e lições dos subagentes. A coordenadora (nesta sessão) é a única escritora deste arquivo; todo retorno de subagente vira uma entrada datada abaixo, sem apagar o histórico.
---

# Skill viva — Cadastro de Pessoas (`C:\CRUD`)

## Como esta skill evolui

- **Única escritora:** coordenadora da run `RUN-20261214-cadastro-pessoas`.
- Subagentes **não** editam este arquivo: devolvem relatórios; a coordenadora cataloga.
- Toda entrada nova é **append** datado no "Diário de aprendizado" — nunca reescrever aprendizado anterior; correção vira entrada nova que cita a anterior.
- Fatos de ambiente só entram com comando/`Get-Date` real, nunca estimados.

## Verdades de produto (confirmadas pelo usuário, Q87 de 2026-12-14)

- Local, mono-usuário, sem login; abas **Pessoas**/**Auditoria**; formulário em 4 accordions (Dados pessoais, Contatos, Endereços, Informações adicionais).
- Contatos 1:N (Telefone fixo, **Celular** preselecionado — substituiu WhatsApp —, E-mail, Outro), textbox único por linha, colunas numérica+formatada para telefones; mínimo 1 contato válido.
- Endereços 1:N, grid CEP/Número/Buscar (ViaCEP só por clique, fallback manual), mínimo 1 válido, complemento único opcional.
- Salvar/Editar por linha nos dois 1:N: trava só se válida; Salvar principal exige todas salvas e grava tudo junto.
- CPF único no banco inteiro (inclusive soft-deleted), validação estrita; nascimento obrigatório não futuro; idade calculada, nunca gravada.
- Soft delete com `IsDeleted` + proveniência individual×cascata (`DeleteOrigin`/`CascadeGroupId`); restauração total (pessoa+cascata) antes da individual (pós-cascata, ato separado).
- Auditoria append-only por campo, 5 accordions abertos (Inserções, Atualizações, Soft deletes, Restaurar total, Restaurar individual), agrupada por operação/registro, mais recente primeiro.
- Toasts: cores semânticas, 20% maiores que o toast-base (×1,2 mensurável), sucesso ~5s, erro/aviso manual.
- Schema inglês PascalCase (`Persons`, `Contacts`, `Addresses`, `AuditLogs`); SQLite em `C:\CRUD\database.sqlite`.
- Visual administrativo sóbrio claro, responsivo 320px, acessibilidade AA.

## Ambiente (verificado)

- Node `v24.22.3`, npm `11.19.1` (2026-12-14 16:40:56).
- `C:\Templates\templates\ledger.md` e `delegation-prompts.md` não existem — fallback: formato do protocolo + skill-mãe.

## Diário de aprendizado

### 2026-12-14 — abertura da run
- Processo: Passo 0 (grill-me) concluído e confirmado **antes** de qualquer delegação, conforme §0 da skill-mãe e §0 do protocolo.
- Desenho de delegação da Fase A fatiado por arquivo para não colidir na mesma base: A1 scaffold+API, A2 client lib, A3 client UI — cada um com orçamento de microtarefa (~15 min, cenário único) e evidência declarada; revisão independente (Fase E) por instância nova antes de qualquer `VERIFIED`.

### 2026-12-14 16:46:11 — retorno A2 (client lib, `ses_d89ebfbf4ffdhBI6LmbwwG8Nc9`)

- Convenções da lib que a UI/revisão devem respeitar: validadores retornam `string | null` (mensagem pt-BR ou null); `calculateAge` retorna `0` para data vazia/inválida/futura; `formatDateLocal`/`formatAuditDateTime` retornam `''`/`—` para inválidas.
- Auditoria: usar `formatAuditFieldValue(fieldName, value)` para formatar valor antigo e novo separadamente; `formatAuditValue` sobrecarregado usa `newValue` com fallback para `oldValue`.
- Telefone: validar DDI `55` **somente** quando o total tem 12/13 dígitos — com 11 dígitos o `55` é DDD nacional, não código de país (armadilha real evitada pelo executor).
- Lição de ambiente: verificação estática sem `node_modules` deixa smoke/tsc INCONCLUSIVE — em frentes paralelas, a medição executável é responsabilidade do revisor após o scaffold instalar deps; declarar a limitação vale mais que simular execução.
- Lição de encoding: arquivo TS com texto pt-BR sofreu mojibake na escrita e precisou de reescrita — ao revisar, conferir ausência de `Ã` e integridade de regexes com diacríticos (`[\u0300-\u036f]`).

### 2026-12-14 16:49:04 — retorno A1 (scaffold/API, `ses_d89ebfbf4ffev2zw11Ok1Pelw7`)

- Convenções de resposta fixadas pelo executor (valem para UI e revisão): POST → 201 pessoa completa; PUT/restores → 200 recurso atualizado; DELETE → 200 `{message, id}`; erros sempre `{message}` (400/404/409).
- Semântica de bordas: restaurar pessoa já ativa → 400; item inexistente/ativo/em cascata na restauração individual → 404; `kind` inválido e JSON malformado → 400.
- Formatos: `GET /persons/:id` devolve CPF mascarado + `birthDate` ISO; `AuditLogs` guarda valores já legíveis (CPF mascarado, datas DD/MM/AAAA) — a UI não deve reformatar o que o log já traz pronto além do `auditDisplay`.
- `AuditLogs.Origin` é `NULL` em Insert/Update/Restore e `Individual`/`Cascade` só nos soft deletes.
- Processo: `node:sqlite` + Express no Node 24 funcionou para schema/typecheck/GET; servidor de teste encerrado com porta 3001 livre conferida antes de devolver.
- Lacuna assumida: mutações (POST/PUT/DELETE/restores) e `build`/`start` não exercitados nesta frente — evidência de GET + typecheck **não** valida o ciclo completo; a revisão independente deve exercitar mutações preservando o banco vazio entregue e rodar build/start.
- Aviso de ambiente: `npm install` emitiu aviso de install-script do `esbuild` não aprovado (`allowScripts`), sem bloquear typecheck nem `vite --version` (7.3.8) — registrar, não ignorar, na revisão do build.

### 2026-12-14 16:50:49 — retorno A3 (client UI, `ses_d89ebfbf3fferZdMBUihAcBB5T`)

- Toast ×1,2 ficou **mensurável em CSS**: tokens `--toast-*` definidos como `calc(var(--toast-base-*) * 1.2)` — a revisão deve conferir a razão nos valores computados/fonte, não só a presença de toasts.
- Accordion **Atualizações inclui `Operation=Restore`** (decisão Q68: restauração entra no histórico como update de `IsDeleted`); os accordions de restauração apenas listam candidatos com botão de ação. Se um dia for só `Update`, é filtro de uma linha no painel de auditoria.
- Extrapolação registrada: toast `info` fecha em ~5s igual ao sucesso; PRODUCT.md só normatiza sucesso (~5s) e erro/aviso (manual).
- Preservação de formulário ao trocar de aba: painel Pessoas permanece montado com `hidden` (não desmonta) — padrão a manter em refatorações de navegação por abas.
- Lacuna assumida: UI validada por inspeção + `tsc`/`vite build` apenas; runtime integrado (persistência, cascata, ViaCEP real, 409) é medição obrigatória do revisor independente, não desta frente.

### 2026-12-14 16:55:55 — Fase E Entrega 1 do revisor (`ses_d89e3fd42ffenxlE7Bu6M5xviL`), registrada antes da revelação

- Medição própria do revisor cobriu API real de ponta a ponta: 11 pessoas, paginação 10+1, buscas por nome sem acento e por dígitos, PUT com exatamente 3 updates de auditoria nos campos alterados, cascata e restores em duas fases com negativas (item em cascata → 404 no individual), ViaCEP real respondendo os campos mapeados.
- Banco de teste nunca toca o entregue: backup com SHA256 em TEMP → testar → restaurar → conferir hash + API vazia (feito duas vezes, uma por ciclo).
- Aprendizado de processo: escrever evidências de executores **no mesmo arquivo** dos critérios expõe o revisor a elas ao ler o Ledger (grep). Mitigação já aplicada: conclusão prévia datada registrada antes da Entrega 2; limitação "revisão não-cega" declarada no Ledger. Em runs futuras, manter critérios e evidências em arquivos/seções separados na medida do possível.
- Triagem: IMP-001 REJECTED (Atualizações incluir Restore foi decisão Q68 do usuário); IMP-002 DEFERRED com premissa (toast `info` = sucesso, ~5s, sem nenhum uso na v1).

### 2026-12-14 16:59:02 — Fase E Entrega 2 e gate final (IMP-003)

- Veredito do revisor: CP-01..CP-12 PASS, desvios A1/A2/A3 todos legítimos, triagens IMP-001/002 endossadas, nenhum finding novo. Discrepâncias reais foram só de **força de evidência** (PASS declarado sem exercitar mutações/build em A1; "medido" estático em A3) — supridas pela medição independente.
- Regra consolidada: `PASS` de executor sobre comportamento não exercitado é alegação estática; só vira evidência quando outra instância mede. Rotular inspeção de código como "medido" sem runtime é o mesmo vício com outro nome.
- Gate final aberto (IMP-003, APPROVED): contraste AA numérico sobre os hex finais, render/teclado em navegador a 320px, desempate por CPF e sondas 400 — medidos por instância nova (Fase F), com o banco entregue preservado/restaurado e hash conferido, antes de qualquer `VERIFIED`/encerramento.

### 2026-12-14 17:03:54 — IMP-003 medido: bordas neutras reprovam no não-texto

- Contraste: todos os pares de **texto** ≥4,5:1 (17/17) e foco/acento/bordas semânticas ≥3:1; mas `--border-strong` (1,70–1,89:1) e `--border` (1,31–1,46:1) **abaixo de 3:1** — e `--border-strong` é fronteira essencial (inputs/botões/aba/cabeçalho), logo WCAG 1.4.11 reprova. Lição: token de borda "sóbrio clarinho" passa despercebido em leitura estética; só o número sobre os hex finais pega. Vira IMP-004.
- Sem ferramenta de navegador no ambiente, Chrome headless via CDP substituiu com medição real (emulação 320/1280, `scrollWidth`, eventos de teclado reais, screenshots em TEMP) — substituto declarado é válido; simular leitura de código como se fosse observação, não é.
- Artefato de método CDP: Enter "puro" nem sempre ativa botão via `dispatchKeyEvent`; Espaço e Enter com `text='\r'` ativaram — operabilidade por teclado se prova observando `aria-expanded` alternar, não presumindo o evento.
- Desempate por CPF e as sondas 400 (restaurar ativa, kind inválido, JSON malformado) medidos PASS — itens antes "aceitos como declarados" agora têm número/status registrados.

### 2026-12-14 17:06:07 — IMP-004 executado: bordas corrigidas só nos tokens

- Correção mínima preservando matiz/hierarquia: escalonamento uniforme dos canais RGB do hex original até o hex mais claro que atinge a meta contra os três fundos; `--border-strong` manteve-se mais escura que `--border` (alvo 3,30, não o mínimo estrito 3,00 que as igualaria).
- Fundo vinculante para contraste não-texto é o **mais escuro** dos adjacentes (`#f3f3f0`, L=0,89447) — é contra ele que a razão mínima aparece; medir só contra branco superestima a razão.
- Margem de arredondamento importa: mirar exatamente 3,00 deixa a remedida independente à mercê de arredondamento de método; alvos 3,10/3,30 com a mesma aparência sóbria evitam falso FAIL por decimais.

### 2026-12-14 17:07:29 — encerramento da run (CONCLUÍDA_COM_DEFERRED)

- IMP-004 VERIFIED por remedida independente (`ses_d89d607beffevSgzwvjJuA12yJ`): `--border #8a8a86` mínimo 3,117:1, `--border-strong #83867f` mínimo 3,325:1 contra os três fundos; build exit 0; banco entregue intacto (SHA256 conferido).
- IMP-003 VERIFIED (critério 1 via IMP-004; critérios 2–5 PASS na medição via CDP: 320px sem overflow de página, teclado em abas/accordion, preservação de formulário, desempate por CPF, sondas 400).
- Totais: IMP-001 REJECTED (decisão do usuário), IMP-002 DEFERRED (premissa toast info), IMP-003/004 VERIFIED. CP-01..CP-12 PASS com as limitações registradas no Ledger (sem navegador dedicado — CDP; ViaCEP externo com fallback manual).
- Lição de fechamento: o único defeito real da run inteira (bordas <3:1) só apareceu porque o gate final exigiu **número sobre os hex finais**; leitura estética aprovava o visual. Em toda UI nova, contrastes não-textuais entram na bateria de verificação desde a primeira entrega, não só no gate final.

### 2026-12-14 17:15:29 — doctor impeccable na run RUN-20261214-toast-impeccable

- `impeccable doctor --json` (launcher `.cmd`, cwd `C:\CRUD`): 1 achado `route` (`product-schema-legacy` no `PRODUCT.md`), zero `auto` — nada foi reparado automaticamente.
- O gap fecha-se com `$impeccable init` interativo (preserva respostas confirmadas e preenche Positioning/Operating Context/Evidence on Hand/Product Principles + schema stamp); nunca reescrever o PRODUCT.md por inferência como efeito colateral de design.
- Drift de ferramenta é outra categoria (launcher 0.1.28 vs pin 0.1.42): resolve-se atualizando a ferramenta, não via doctor — e o aviso repetido a cada comando é ruído conhecido, não falha do projeto.
- **Init executado (2026-12-14 17:18:18):** usuário confirmou usuário principal = ele mesmo/uso pessoal, Positioning e Product Principles/Evidence propostos. `PRODUCT.md` ganhou schema stamp + Platform/Users/Product Purpose/Positioning/Operating Context/Product Principles/Evidence on Hand/Accessibility & Inclusion preservando o grill-me; doctor refeito: `findings: []`, `platform: web`. Lição: `init` em PRODUCT legado é aditivo — nunca reescrever o confirmado, só preencher gaps materiais com aprovação.

### 2026-12-14 17:18:18 — Assessment B do critique impeccable (`ses_d89cf721bffe62ng41LUUfnGKU`)

- Detector: `detect --json client/src index.html` exit 0 `[]` em 7 arquivos, mas escopo **regex-only** — regras de página parseada não rodaram nos arquivos; scans URL 1280/390 também `[]`. Probe sintético exit 2 (4 achados) provou engine viva. Regra: `[]` de detector em arquivos-fonte não é "página limpa" — declarar escopo sempre.
- Browser via CDP headless (sem ferramenta de navegador): 320/390/1280 sem overflow de página; tabela com scroll interno esconde Idade/Ações em telas estreitas. Overlay não existe nesta versão do detector (`--help` sem live flag) — nunca afirmar overlay sem sinal.
- Servidores dev pré-existentes não foram encerrados pelo subagente de leitura (para não derrubar a sessão dona) — desvio declarado; só o Chrome próprio morreu. Ao delegar inspeção, dizer explicitamente quem é dono de cada porta para não gerar "servidor órfão" falso nem matar servidor alheio.

### 2026-12-14 17:19:24 — critique impeccable sintetizado (run RUN-20261214-toast-impeccable)

- Baseline do alvo `client/src/App.tsx`: **21/40** (H10 Ajuda=1 é o pior; H5/H8=3 os melhores). Primeiro snapshot/impeccable da run — trend nasce aqui.
- Defeitos centrais medidos pela Assessment A via CDP: submissão vazia = 5 toasts permanentes (328px, ~40% do viewport, presentes após 6s); erros de validação sem vínculo com o campo; "Salvar" com dois significados (trava de tela × gravação) sem legenda; Cancelar descarta tudo sem confirmação; seções obrigatórias fechadas sem badge de pendência.
- Auditoria fala a língua do banco: campos em ordem inversa à do formulário, `Pessoa #N`, linha duplicada "somente dígitos" — leitura para o conferinte meses depois exige nome/CPF no cabeçalho e ordem do formulário.
- A 320px a página não transborda, mas Editar/Excluir somem na rolagem interna da tabela — "sem overflow" não é sinônimo de "usável"; ações primárias precisam estar visíveis sem rolar o quadro.
- Triagem virou IMP-006…IMP-015 (F2 = IMP-005 já aberto); execução dos fixes delegada só após a direção de escopo do usuário (perguntas do critique).

### 2026-12-14 17:29:16 — E1 executada (`ses_d89c6b9a2ffeiKdg4EwPuItBsz`): erros no campo + duas fases visíveis

- Padrão de Accordion controlável opcional (`open`/`onOpenChange`): formulário controla (auto-abrir seção com erro), Auditoria permanece não-controlada com seus conjuntos — um componente, dois regimes, sem duplicar accordion.
- Erros de validação **estruturados na origem** (`{fieldId, section, message}`) em vez de parsear strings da lib; toast fica só para servidor/rede. Endereço exigiu `addressFieldErrors` espelhando as mensagens da lib — **risco de drift** registrado: se `validateAddress` mudar texto, o espelho não acompanha (revisor deve conferir igualdade de mensagens).
- Cancelar seguro por snapshot serializado do estado ao abrir (excluindo chaves efêmeras de linha/`searching`): sujo→modal com foco no botão seguro; limpo→direto. Padrão reusável p/ qualquer formulário com descarte.
- Dedupe de toast por `kind+message` renovando o timer + viewport com `max-height`/scroll: pilha deixa de dominar a tela sem perder erro algum.
- Identidade das duas fases sem redesign: faixa de etapas + contadores "Confirmados X/Y" + Confirmar/Salvar pessoa + chips Salvo/Não salvo — o modelo vira leitura, não punição. Evidência declarada estática/build; tempos e foco reais ficam para o revisor CDP.

### 2026-12-14 17:33:24 — E2 executada (`ses_d89c07cd1ffegNYyCvY5hpLRrA`): auditoria humana + canal único de erro

- Apresentação de auditoria sem tocar o log: ordenação por tabela de ordem de campos do formulário dentro do grupo + supressão da linha `DigitsValue` redundante + identidade nome/CPF montada das próprias linhas Insert (fallback `Pessoa #N`). Limite da técnica: cabeçalho mostra o **nome de inserção** — renomeação posterior não se reflete; o valor mais recente de `Name` nos logs seria a fonte "atual" se o revisor exigir.
- `InlineReadError` único com a regra escrita em comentário (leitura→inline com retry; toast→mutação) aplicado em lista/edição/auditoria: canal de erro se aprende uma vez só.
- Ação em toast opcional (`action?` no tipo) sem refatorar o sistema: "Desfazer em Auditoria" troca de aba e foca o trigger via clique programático — barato, mas dependente de ids estáveis e da vida útil do toast de sucesso (~5s); falha silenciosa se o trigger sumir (guarda) deve ser medida em CDP.

### 2026-12-14 17:40:08 — E3 executada (`ses_d89bcbf8effeubtrlp1ne5M3xU`): 320px, teclado e micro-ajustes

- ≤560px a tabela vira blocos (thead visually-hidden + `data-label` nos `td`s) com Ações em linha cheia ≥44px — "sem overflow de página" vira "ação visível sem rolar o quadro", corrigindo o F9 da crítica.
- Enter-guard cirúrgico por tipo de alvo (INPUT/SELECT bloqueia, TEXTAREA e BUTTON nativos preservados) + Ctrl+Enter como atalho explícito: prevenção de erro sem amputar teclado.
- `useModalFocusTrap` compartilhado pelos 2 modais substituiu Esc duplicado; retorno de foco só vale p/ fechamentos não-destrutivos (gatilho segue no DOM) — confirmar exclusão/descarte cai no `body` por construção, registrado como observação, não defeito escondido.
- Lacuna de despacho: a E3 não recebeu o caminho completo do `craft-floor.md` e não o achou no workspace — restrição do prompt (sóbrio/tokens) cobriu o essencial, mas delegações futuras devem passar o path absoluto da referência sempre.

### 2026-12-14 17:53:25 — Revisor final Entrega 1 (`ses_d89b6f741ffe1sIlTODtoNpjtw`): 10 PASS, IMP-010 parcial

- Medição runtime real via CDP/sandbox: toast sucesso 5,01s; erro duplicado = 1 elemento (dedupe) removido ~8s após o 2º disparo; resumo de erros com foco/`aria-invalid` e links que reabrem accordion fechado; contadores das duas fases ao vivo; trap de foco dos 2 modais com retorno ao gatilho; inline+retry com Fetch abortado; 320px em blocos (Editar/Excluir visíveis, 44px); Enter×Ctrl+Enter; "Desfazer em Auditoria" foca o trigger certo.
- Sandbox em TEMP provou ser o isolamento certo quando há servidor dev alheio rodando: servidor próprio em porta livre sobre cópia do banco → banco entregue nunca escrito, hash conferido sem lock.
- Único FAIL: ordem Endereço na auditoria (CEP→Logradouro→Número) vs formulário medido por coordenadas (CEP→Número→Logradouro) — a sugestão textual do F6 e a ordem visual do form divergem; a Entrega 2 julga qual satisfaz o critério "ordem do formulário".
- Mensagens inline de endereço idênticas às da lib (medidas via `tsx`) — o risco de drift do `addressFieldErrors` está mitigado hoje, não eliminado.

### 2026-12-14 17:57:03 — Revisor Entrega 2: IMP-010 FAIL bloqueante (ordem), resto legítimo

- Hierarquia de fontes decidida: critério de aceitação aprovado na triagem > exemplo da crítica > declaração do executor. O F6 sugeria "(CEP, Logradouro, Número…)", mas o critério IMP-010 manda a ordem **do formulário** — que a medição por coordenadas provou ser CEP→Número→Logradouro. Executor que segue o exemplo errado contra o critério vigente não tem desvio legítimo; sem emenda formal, corrige-se o código (1 linha).
- Demais observações rebaixadas a pós-gate (IMP-017 DEFERRED): espelho de mensagens da lib, nome de inserção no cabeçalho histórico, foco no `body` pós-destruição, Enter em SELECT, clique programático do "Desfazer", craft-floor fora do workspace. Critério cumprido no resultado ≠ implementação robusta — registrar sem bloquear.
- `PRODUCT.md` atualizado pela coordenadora: toasts erro/aviso ~8s (decisão do usuário substitui a premissa Q52/IMP-002 de manual).

### 2026-12-14 17:59:12 — E4 (`ses_d89a771b0ffecFVwb6zCLcGmj7`): fix de 1 linha do IMP-016

- Troca de posição `street`/`number` em `AUDIT_FIELD_ORDER.addresses` — nenhum outro arquivo/linha; comentário genérico ("como no formulário") permaneceu verdadeiro sem edição, o que confirma que o defeito era só a ordem declarada no array, não a intenção documentada.
- Correção mínima prescrita pelo revisor executada por terceiro (autor ≠ executor ≠ revisor preservados até na microcorreção); remedida CDP é o critério (3) e fica com o revisor final.

### 2026-12-14 18:02:53 — encerramento da run RUN-20261214-toast-impeccable

- Remedida IMP-016 PASS: ordem exibida CEP→Número→Logradouro→Complemento→Bairro→Cidade→UF (sandbox/CDP, com Complemento; grupo histórico reordena retroativamente porque a ordenação é camada de exibição). IMP-010 e IMP-005…IMP-015 VERIFIED; IMP-016 VERIFIED; IMP-017 DEFERRED (robustez pós-gate).
- **Re-score 21/40 → 29/40 (+8)** pelo revisor final sobre as próprias medições: +1 em H1,H2,H3,H4,H6,H7,H9,H10; H5/H8 estáveis em 3. Nenhum 4 — hardening/copy/consistência sem redesenho de fluxo não compra o ponto máximo, e o teto prudente é parte do julgamento honesto.
- Detector pós-fixes (coordenadora): `[]` nos 3 escopos (URL 1280/390 + arquivos) com a mesma ressalva regex-only da baseline — snapshot de critique permanece o da baseline (`2026-12-14T20-21-24Z__client-src-app-tsx.md`); re-critique lite registrado no Ledger, não como novo snapshot completo.
- Lição de hierarquia de fontes: critério aprovado na triagem > exemplo da crítica > código/comentário. E a de escopo: pedir o path absoluto de toda referência externa no despacho (a E3 não achou o craft-floor no workspace; o revisor conferiu e nenhum ban tinha sido violado, mas a lacuna era evitável).

### 2026-12-14 — IMP-025 VERIFIED (restauração visível)

- Executor `ses_d88eb65d3ffekUQ8qrN4R0aYfB`; revisor independente `ses_d88e43e91ffeoXje9RPxMvyGN4` PASS (a)–(f) com teste próprio em sandbox: restore-total grava `origin=Cascade`, restore-item `Individual`; auditoria marca "Restaurado" sempre e origem plana só quando existe (null antigo sem invenção); prévias completas via `cascadeItems`/`label` aditivos.
- Correção de premissa que vale renovada: `label` de item era declarado no tipo mas `undefined` em runtime — conferir o campo no payload real, não só no tipo TS. Sem migração: `Origin` já era TEXT sem CHECK.
- Integridade repetida nas duas sessões: hash do banco real idêntico antes/depois, mutações só na cópia TEMP, servidores do dono intocados.

### 2026-12-14 — RUN visual-directions: 3 mãos, escolha e contrato

- Mãos 1–2 rejeitadas (2 re-rolls seguidos → pergunta "que qualidade falta?" = identidade própria → mão 3 bolder). Falha de processo registrada pelo próprio dono: reiniciar `--wait` a cada expiração de 60s vira ciclo que consome tokens — pausar a coleta e recolher quando o usuário disser "escolhi".
- Lição de serve-question: sketch gravado ANTES do serve da rodada é **STALE** e a página não o mostra; reescrever após o `--update` (arquivo novo, não só existir em disco). Arquivo em disco ≠ arquivo exibido.
- Escolha: challenger Metro map (transit), code-led; telemetria com `--kind challenger --chosen <catalogId>` = "choice recorded"; hero baixado para o workspace e aberto antes do código; contrato de 6 blocos no surface-brief com `seed:9560c2ed56b4186d` (nunca a chave crua, inclusive em DESIGN.md — grep limpo).

### 2026-12-14 — Build Metro map + finish SHIP + DESIGN.md

- Executor `ses_d88c6394bffeIPNZ71zIYZG4yI` (só `styles.css` + `App.tsx` mínimo: coluna Estação global, nó de auditoria, tag restored); types/build 0 mas **sem navegador** — declaração de limitação que o finish review supre.
- Finish reviewer `ses_d88c0d386ffeXGexSvM94hV1d6`: NEEDS FIX com 1 MAJOR medido (≤560px: Nascimento sem placement caía no trilho de 40px e sobrepunha Idade). Lição: adicionar coluna à tabela exige remapear TODOS os `nth-child` do modo bloco, não só inserir a célula.
- Fix por terceiro `ses_d88b9b4d4ffe6y4AKOw0lyVe42` (nunca o autor): `grid-column: 2/-1` em Nascimento/Idade + `--border #808a97` (3,50 branco / 3,32 surface-alt; a borda precisa passar ≥3:1 em TODOS os fundos adjacentes, não só no branco). Remeasure do revisor: interseção 0 em 390/320, vazio limpo, hash idêntico → **SHIP**.
- Detector pós-build: URL `[]`; fontes com 2 warnings `border-accent-on-rounded` = faixas intencionais do mundo — warning de detector em elemento-assinatura real não bloqueia, mas fica registrado com a justificativa.
- Documenter `ses_d88adb9e2ffeiaQarQwiy1N4HW`: `DESIGN.md` (17.301 B) + `.impeccable/design.json` (19.201 B, schemaVersion 2) escritos do mundo construído; drift menor aceito e documentado (CPF tabular-nums sem família mono do contrato) em vez de reabrir o gate por cosmético já aprovado no SHIP.

### 2026-12-15 — Encerramento da recritique: S1–S4 + IMP-026/027 SHIP

- Fatias sequenciais no mesmo arquivo (nunca paralelas): S1 IMP-018+IMP-023(1) (`ses_d86753…`), S2 IMP-019 proteção completa (`ses_d866d64…`), S3 IMP-020/021/022/023 (`ses_d866ac2…`), S4 IMP-024 (`ses_d8665ab…`), IMP-027 timeline (`ses_d8659fb…`); revisão única ao fim (`ses_d86562d…`) = SHIP, padrão E1–E4 reaproveitado.
- Decisões do dono que mudaram escopo no meio: IMP-019 completo (não mínimo), IMP-021 renomear (não restaurar de verdade), IMP-024 ocultar paginação de 1 página com emenda no PRODUCT.md pela coordenação, IMP-027 timeline por pessoa substituindo seções por tipo — relato de uso real (Adriana) vence a decisão abstrata anterior (Q45/Q68) quando o dono a revoga explicitamente.
- Lição de ordem na timeline: agrupamento por operação+pessoa com API DESC lê cada seção de trás para frente; história de registro pede capítulos ASC por pessoa e pessoas por atividade recente — a sequência certa se mede com massa real via API (criar→excluir→restaurar→atualizar→excluir), não só lendo o sort.
- Limitação aceita e registrada (não escondida): o revisor final não teve CDP — UI (foco, beforeunload, alturas renderizadas, console) conferida por código/strings, runtime só via API. SHIP com limitação declarada, como no re-score lite anterior; defeito futuro de uso real volta como IMP novo.
- DESIGN.md/design.json atualizados pelo documenter original (follow-up na mesma sessão) para não documentarem a apresentação antiga das seções nem os textos pré-IMP-018.
- **IMP-028 (mesmo dia, relato de uso):** timeline por pessoa expandida vira página longa demais → accordion por pessoa **fechado por padrão**, cabeçalho-sumário (nome/CPF · estado · nº de capítulos · período) para localizar sem abrir; miolo cronológico do IMP-027 intacto. Re-verificação curta em follow-up da sessão do revisor final (SHIP, mesma limitação sem CDP declarada); CSS órfão da migração (`.tag--status-*`) removido na mesma passada. Padrão: relato de uso real ganha um IMP novo com critério de "tela extensa" mensurável, não um retoque informal.
- **Validação runtime Tier 1 (2026-12-15, decisão do dono: validar antes de git/backup):** passe CDP real (Chrome headless próprio, eventos Input, sandbox DB em porta própria) = **11/11 PASS** — teclado/foco/modal, `beforeunload` real, rascunho pós-reload, desfazer remoção, alturas renderizadas 44px, IMP-026/028 em runtime, 320px sem overflow, console sem erros/404. Fecha a limitação "sem CDP" herdada dos SHIPs por leitura. Quirk de harness registrado: `dispatchKeyEvent` Enter sem `text:'\r'` não modela a tecla física completa (textarea/botão) — sondar com a sequência completa antes de declarar defeito. Fila restante registrada: Tier 0 git+backup, IMP-017 residual (2 itens), testes da API (`node:test`).
- **IMP-017R VERIFIED (2026-12-15, SHIP com CDP):** fonte única das mensagens de endereço na lib (`validateAddressFields`; divergência lib×App = nenhuma — conferir literal a literal antes de "alinhar" qualquer coisa) e ação do toast via nonce de estado + `triggerRef` (Accordion controlado; zero timer/clique sintético). Reabertura de deferred rendeu bem: 3 de 5 itens já absorvidos por fatias posteriores foram aposentados com evidência em vez de reexecutados — auditar absorção antes de reabrir escopo. Ramo "UF inválida." é inalcançável pelo `<select>` nativo: p/ medi-lo, semear só no sandbox.
- **Claudex-loop: 1ª validação geral pelo Codex (2026-12-15, IMP-029):** revisor read-only levantou 2 gaps médios reais não vistos nas revisões por fatia — rascunho com falha silenciosa de storage e corrida de respostas do ViaCEP (patch pós-await sem token). Lições: (1) revisão por fatias tende a não enxergar classes de defeito entre fluxos — uma varredura geral de outro provedor por ciclo vale o custo; (2) finding de inspeção pode ser falso-positivo por premissa errada (saves "assíncronos" que são síncronos) — rejeitar com evidência de código + prova empírica (CDP cenário de episódio) é arbitragem legítima, não leniência; (3) sem baseline git, `inspect` do runner não tem diff — snapshot pré-build + commit baseline viabiliza e ainda quita o versionamento (Tier 0 parcial). Runner: host OpenCode mapeado `--host claude` (revisor=Codex), modelo efetivo registrado pelo rollout (`gpt-6-luna/low`), `--skip-git-repo-check` da doc não existe na versão instalada (repo não-git foi aceito sem a flag). Findings só viraram código após arbitragem + autorização explícita do dono; inspeção final nunca cobriu edição posterior sem reinspeção.

### 2026-12-15 12:53:01 — IMP-030 VERIFIED + mini-fix Idade

- **Caça a defeitos Playwright fechou o ciclo:** suíte durável vermelha pinou D0–D5 → lote corrigiu → re-revisão independente SHIP com **42/42** e hash do DB real inalterado. Suíte adversarial é artefato do projeto: roda inteira (`prepare.mjs` zera o sandbox a cada run), nunca teste isolado como evidência de regressão.
- **Arbitragem de semântica de teste ≠ leniência:** Adv8 semeado direto no SQLite do sandbox (intenção "render seguro de legado hostil" preservada sem violar o D1) e Adv2a com sonda só-letras + CPF exato (busca OR nome/CPF é design) — corrigir a sonda, nunca o produto, quando o teste é que está errado.
- **Campo somente-leitura espelha a caixa do input:** texto estático (`<p>`) ao lado de inputs precisa de `margin: 0`, mesma fonte/cor e mesma altura (40px), com +1px de padding compensando o border ausente — senão herda margem UA e desalinham fonte e fileira (relato do dono no navegador, medido h=40/topo igual nos 4 campos).

### 2026-12-15 — IMP-031: teste manual do dono achou o que a suíte não pinou

- Cobrança do dono, justa: ele fez no navegador o teste exploratório que era do subagente adversarial — e achou "1 anos", idade "226 anos" exibida p/ 1800 (o D4 só bloqueava no Salvar) e idade falsa p/ futuro digitado. Suíte verde não é sinônimo de comportamento certo em dimensões não pinadas (texto renderizado, caixa do campo, valor exibido durante a digitação).
- Regras fixadas: idade ≤115 anos completos substitui piso de ano fixo (cliente+servidor, mesmo texto; `min` do input = hoje−116a+1d, `max`=hoje); idade calculada só é exibida se a data é válida (`isBirthDateValid`), senão `—` — inclusive p/ registro legado na lista; singular só em exatamente 1 (`formatAge` único no form e na lista).
- Sondas de busca com CPF parcial têm de ser determinísticas: CPFs sequenciais da suíte compartilham prefixo e a paginação (10/pag.) empurra o alvo p/ página 2 — parcial longo com o sequencial único preserva a intenção sem afrouxar asserção.
- Re-revisão independente tentou quebrar como usuário (1800/futuro/115/116/29-fev/API direta) e não quebrou: 44/44 nas duas medições.

### 2026-12-15 — IMP-032/033: efeitos vanilla do dono (toast + abas-pasta) e LOWs

- Efeitos JS puros em `public/efeitos/` (verbatim), carregados no fim do body; integração com React por API (`window.Efeitos.*`) em `useEffect`/call sites, nunca por atributo `data-efeito` em botão React (monta tarde + clique dispararia sucesso falso). Scripts em `index.html` só entram com reload completo da página.
- Toast: delegação total ao `Efeitos.avisar` com extensão retrocompatível de ação (`{rotulo, aoClicar}`, botão 44px, `textContent`); React ToastViewport só como fallback sem script (provado com abort). Defeito ao vivo do dono (exclusão mostrando o toast antigo) veio de manter toasts com ação no caminho antigo — ação é parte do aviso, não exceção.
- Abas-pasta: vanilla como camada idempotente sobre o estado React (classes espelhadas no JSX; handlers convergem sob o invariante roving). Divergência residual só com foco sintético em aba inativa — inalcançável por Tab/clique.
- LOWs fechados: guards de restore por alvo + `busyKeys` em Set; anti-drift cliente×servidor do teto de 115 pinado via API (mensagens exatas); comentário de `isBirthDateValid`; IMP-002 superseded (info = neutro com progresso/pausa).

### 2026-12-15 — IMP-034: Geist + cores dos efeitos derivadas dos tokens

- Lição do dono: efeito copiado com tons próprios do template denuncia-se como "corpo estranho" (azul diferente do cabeçalho/botões, fonte diferente). Cor de efeito deve DERIVAR dos tokens do sistema via `color-mix` (mesma família de matiz), fundo/texto por referência direta ao token — igualdade por construção, conferível em computed style (`rgb()` idêntico).
- Tipografia: Geist Variable auto-hospedada (29KB latin, wght 100–900) como token `--font` único; efeitos declaram `font-family: var(--font)` + tamanho do token em vez de valores do template. Sem CDN/dependência; fallbacks de sistema mantidos. Alternativas levantadas e não escolhidas: pilha sistema próxima geração (Segoe UI Variable/SF/Cantarell), Instrument Sans, Figtree, Atkinson Hyperlegible.

### 2026-12-15 — IMP-035/036/037: layout ao comprimir medido por screenshots, não só pela suíte

- **Slot de erro sempre montado** (`visibility:hidden` + `aria-hidden`, 1 linha reservada) zera o shift intra-linha sem gap fantasma visual; reservar a 2ª linha só onde o wrap é garantido (UF a 5ch). Medir shift *relativo à linha* — o resumo de erros empurrar o formulário uniforme é outro fenômeno (não reservar faixa morta permanente por causa dele).
- **Largura do componente ≠ largura da janela:** toast tem máx. 360px sempre, então o defeito de texto espremido aparecia até em 1280px — sonda de screenshots por componente em 1280/900/720/480/320 achou o que breakpoint de viewport não explicava. Botão de ação do toast foi para a 2ª linha incondicionalmente.
- **Regra do dono p/ grade ímpar (7 campos, 2 colunas):** os dois últimos campos dividem a célula da direita *na mesma linha* (Cidade flexível + UF `calc(5ch + 36px)`), não viram terceira coluna nem empilham (`≤720px` aí sim empilha). Botões de linha vão *depois* dos campos (pós-UF), com tab order conferido no DOM.
- **Pré-condição de busca pinada por contagem de requisições:** Buscar sem CEP+número = 0 hits na rota (interceptada no teste), erros inline por campo faltante. Suíte 52/52 no SHIP (`ses_d849…`), revisor repreparou o sandbox após o IMP-037 entrar no meio da revisão — defeito novo do dono no meio de uma medição pede re-prepare + veredicto único do estado final, não dois gates.

### 2026-12-15 — IMP-038: auditoria Modern Web Guidance (drifts baratos sim, troca de primitiva não)

- Workflow da skill invocada pelo dono: busca (queries curtas de ação, sem framework) → retrieve dos guias → cross-check no código → atribuição de uma linha no resumo ao usuário. Não rodar `legacy-scan` sem pedido amplo de modernização.
- Drifts corrigidos por serem baratos e seguros: `aria-invalid="false"` explícito até haver erro (ausente = SR anuncia `required` vazio como inválido no load em Firefox/Safari); `autocomplete` por token de campo, com contato dinâmico por tipo DEPOIS do spread de `fieldProps` (senão o spread sobrescreve); `font-size-adjust: from-font` no body (computed resolve p/ número — `0.53` na Geist — conferir computed, não a declaração).
- Toast vanilla: região de avisos ganha nome acessível (`role=region` + `aria-label`) sem perder o `aria-live` existente; ordem DOM deve ser a ordem visual/de Tab (ação DEPOIS do fechar) mesmo quando o CSS empurra a ação p/ a 2ª linha — `order` visual sozinho mente p/ teclado/AT.
- Migrações de primitiva (`<details>`/`hidden=until-found`, `<dialog>`, `popover=manual`) NÃO entram em lote de auditoria: mexem em arquivo verbatim do dono e em token travado — IMP próprio com autorização explícita. Auditoria boa separa "desvio de uma linha" de "troca de plataforma".

### 2026-12-15 — Grill-me da V2: uma pergunta por vez vence o formato da skill

- O dono invocou `grill-me` sobre "processo evolutivo natural do sistema", redirecionou para a evolução do **produto** ("começamos com um CRUD básico — o que implementar como V2?") e impôs **uma pergunta por vez** (a skill manda a fronteira inteira por rodada; a instrução do dono prevalece sobre o formato). Ritmo resultante: 34 decisões, uma por turno, cada uma com recomendação e "sim aceita X".
- Padrão de desenho que emergiu e vale registrar: **ondas com gatilho de evidência** — onda 1 entrega backup→vínculos→importação; anexos/lembretes/fusão só nascem de caso medido de uso real, não de antecipação. Decisões estruturais cedo (formato de backup antes de anexos; recusa de dois formatos de entrada), conveniência depois.
- Emendas do dono no meio do grill mudaram o desenho mais de uma vez (CSV sequencial por entidade em vez de colunas largas/abas; alerta de incompletude do importado; tela de conferência) — grill bom é o que deixa a recomendação ser substituída sem trauma: registrar a emenda como decisão, seguir a árvore a partir dela.
- Registro completo: `PRODUCT.md` §V2 + `IMPROVEMENT_LEDGER.md` RUN-20261215-v2-grill (IMP-039/040/041 APPROVED-desenho, onda 2 como candidatos nomeados).

### 2026-12-15 — IMP-039 VERIFIED: o canal que denuncia a falha não pode compartilhar o modo de falha

- Backup: snapshot `VACUUM INTO` a cada abertura (rotação 10, pré-restaurações fora dela), restore com pré-cópia + respawn guardado (`server-dist/index.js` e sem `CADASTRO_NO_RESTART`). Lições do executor/revisor: (1) respawn imediato morre em `EADDRINUSE` — spawn agendado a 300ms, antes da saída aos 400ms; (2) o REVISE real foi `listBackups` lançando `ENOTDIR` com `backups/` bloqueado e mascarando o `startupError` já capturado — **o endpoint que denuncia a falha de abertura precisa tolerar exatamente o diretório quebrado** (200 com lista vazia + erro preservado), senão o aviso desenhado nunca chega (medido: 0 toasts). Teste permanente 16b trava o cenário.
- Estado: suíte 54/54, revisor SHIP após fix; LOWs aceitos (janela de 400ms pós-restore, cópia pós-close sem resposta, dev sem auto-restart, export em memória).

### 2026-12-15 — IMP-040 VERIFIED: relação espelhada se modela como par, não como duas linhas soltas

- Vínculos: 2 linhas (uma por lado, mesmo `PairId`, tipo inverso) + `PairKey` direcional por linha — chave única igual nas duas linhas impediria o próprio espelho; a unicidade do par ativo vem de validação nos dois sentidos + índice parcial por direção. Editar/remover de qualquer lado reflete no outro; auditoria espelhada com origem ("lançado na ficha de…") nas duas Histórias resolve o "de onde veio este vínculo?" sem evento fantasma.
- Drift de completude pego na revisão: o export JSON da IMP-039 ficou sem `links` ao nascer a entidade nova — todo dump lógico "completo" precisa de checklist por tabela quando nasce entidade. Classificado LOW (binário é a base oficial), mas o padrão de conferência fica: entidade nova ⇒ varrer export, restaurações e prévia de restore-total.
- Migração aditiva sob `tsx watch` do dev aplica DDL no DB real no meio da execução — provar integridade por contagem de linhas de todas as tabelas, não só por hash (o hash muda pelo DDL, legitimamente).

### 2026-12-15 — IMP-041 VERIFIED (onda 1 fechada): prévia que mente é pior que prévia ausente

- A prévia da importação validava CPF por tamanho (11 dígitos) enquanto o confirm usava o `validateCpf` completo — checksum inválido passava na tela "visualizar" e só estourava no confirmar. O revisor mediu `canImport=true` p/ `12345678901` e deu REVISE estreito; fix = reutilizar `validateCpf` também na prévia (+ nomear CPF existente ativo/excluído). Lição dupla: (1) **toda etapa de pré-visualização que promete "o que vai acontecer" tem de rodar a mesma função de validação do caminho real** — re-checagem simplificada diverge calada; (2) a evidência do executor 041a declarou o cenário inválido como coberto ("CPF checksum nomeado"), mas a medição independente achou o desvio — evidência de executor se confere medindo, nunca pela narrativa.
- Fatiar executor grande funcionou: 041a (servidor, sonda API) → 041b (cliente+testes) evitou a morte por truncamento que derrubou as duas primeiras tentativas da IMP-041 inteira de uma vez.
- **Onda 1 da V2 encerrada** (IMP-039/040/041 VERIFIED, suíte 57/57): backup, vínculos, importação/conferência entregues; onda 2 (anexos, lembretes, fusão) registrada como candidata com gatilho de evidência.
