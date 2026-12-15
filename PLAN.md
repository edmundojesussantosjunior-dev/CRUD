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
