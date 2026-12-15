# PLAN — Validação geral independente (Codex lê gaps)

- **Modo:** `review` (claudex-loop) — somente revisão read-only. Nenhuma construção autorizada nesta rodada.
- **Host/coordenador:** sessão atual (OpenCode; mapeado `--host claude` no runner). **Revisor:** Codex CLI (0.172.0), fresh session, read-only.
- **Rodadas:** máx. 5 de revisão de plano; `inspect=on` (pós-build, quando/nunca houver build). Modelo: padrão da configuração do CLI (runner registra o efetivo quando disponível; sem pin explícito).

## Objetivo

Levantamento independente de **gaps** no sistema cadastro-pessoas (`C:\CRUD`): correção, robustez, segurança local, integridade de dados, acessibilidade residual e manutenibilidade — além do que já foi verificado.

## Baseline já verificado (fontes)

- Stack: React 19 + TS (Vite) / Express 5 + TS / SQLite (better-sqlite3), ViaCEP. Entradas: `client/src/App.tsx`, `client/src/lib/*`, `server/index.ts`, `package.json`.
- Produto definido em `PRODUCT.md`; histórico completo de correções em `IMPROVEMENT_LEDGER.md` (IMP-001…028 + IMP-017R).
- Verificado por revisão independente + runtime CDP (Tier 1, 11/11 PASS): teclado/foco/modais, beforeunload, rascunho localStorage, desfazer remoção, alvos ≥44px, 320px, console limpo; IMP-017R SHIP também com CDP.
- **Pendências conhecidas (decisões registradas, fila do dono):** sem repositório git; sem backup automático do `database.sqlite`; sem suíte de testes automatizados. O revisor pode avaliar severidade, mas trate-as como conhecidas — priorize gaps novos ou subestimados.

## Escopo sugerido de inspeção (não exaustivo)

1. **Servidor (`server/index.ts`):** validação server-side de payloads (o cliente é confiável?), checksum de CPF também no servidor, limites de tamanho/rate, binding (127.0.0.1?), mensagens de erro vazando internals, atomicidade/transações de criar/atualizar/excluir/restaurar, FKs e cascata no SQLite, índices, comportamento com payloads parciais/malformados.
2. **Cliente (`App.tsx` ~2,4k linhas, arquivo único):** riscos de manutenção/acoplamento; corrida/falha do ViaCEP (offline, resposta parcial); bordas do rascunho (quota localStorage, múltiplas abas); renderização da Auditoria com N grande (upload/processamento sem limite); estados de erro de rede não tratados.
3. **Acessibilidade residual:** hierarquia de headings com accordions aninhados (História → por pessoa), trilha de foco em fluxos de restauração, semântica da timeline (`<ol>`), contraste medido só por tokens (drift CPF tabular-nums sem mono, já documentado).
4. **Dados/operação:** `database.sqlite` único sem WAL/backup versionado (além da pendência conhecida), corrupção/lock, crescimento ilimitado da auditoria, `dist`/`server-dist` gerados vs. fontes, script `start`.

## Critérios de aceite desta revisão

- Findings estruturados: id, severidade, path, evidência (trecho/comportamento), correção sugerida.
- `coverage` declara o que foi realmente inspecionado; `limitations` declara o resto. Zero findings é válido se sustentado.
- Veredito APPROVED / REVISE / BLOCKED pelo protocolo do runner.

## Não-objetivos

- Sem edição de código, sem commit, sem servidor/banco nesta rodada (revisor read-only; não executa proof commands).
- Findings não viram código automaticamente: o host arbitra cada um e propõe IMPs ao dono.

## Verificação pelo host (pós-revisão)

- `npm run typecheck` e `npm run build` exit 0; hash SHA-256 do `database.sqlite` real inalterado; detector impeccable sem regressão nova.

## Riscos/limitações

- Revisão estática: não exercita runtime (CDP já validou os fluxos principais na rodada Tier 1).
- Modelo/CLI: Codex 0.172.0 no PATH; compatibilidade de modelo confirmada só pela execução real (probe de versão não prova).

---

## Phase 3 — Contrato do build (autorizado pelo dono, 2026-12-15)

> Adendum: findings R1/R2 do Round 1 mudaram o escopo — este contrato substitui, para o build, o escopo de inspeção acima. Baseline git pré-build autorizado pelo dono (snapshot SHA-256 `App.tsx` = `1C68D918…813276`).

**R2 — corrida do ViaCEP:** token por linha em `searchCep`; resposta obsoleta (outra busca iniciada, qualquer edição do usuário na linha durante o voo, ou remoção da linha) é ignorada por completo — sem patch de campos, sem toast da busca antiga. `searching` reflete a busca mais recente. Busca normal inalterada.

**R1 — rascunho visível:** falha de `localStorage.setItem` do rascunho exibe UMA vez por episódio um toast `warning` em linguagem plana explicando a consequência; sem repetição enquanto falhar; sucesso rearma. Caminho feliz intacto.

**Aceite:** somente `client/src/App.tsx` muda; `npm run typecheck` e `npm run build` exit 0; cenários CDP (A tardia × B, edição durante busca, quota simulada → 1 toast sem spam) verificados pelo inspetor/host. Sem server/banco/lib tocados.
