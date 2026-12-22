---
name: Cadastro de Pessoas — Metro map
description: "Mapa de metrô operacional sobre folha branca: uma linha contínua de estações numeradas costura lista, formulário e auditoria."
colors:
  enamel: "#1b2a52"
  line-blue: "#1f4e9c"
  line-blue-deep: "#194382"
  amber-safe: "#9a6b00"
  metro-green: "#1e7a46"
  paper: "#ffffff"
  surface-alt: "#f7f9fc"
  ink: "#16222e"
  ink-soft: "#43536a"
  border: "#808a97"
  border-strong: "#6e7a89"
  success-bg: "#eef6f1"
  success-ink: "#14532d"
  error-bg: "#fbeae8"
  error-border: "#b42318"
  error-ink: "#7a1c14"
  danger: "#b42318"
  warning-bg: "#fff8e6"
  warning-ink: "#6b4708"
  info-bg: "#eef3fb"
typography:
  display:
    fontFamily: "Geist, \"Segoe UI Variable Text\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 650
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Geist, \"Segoe UI Variable Text\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "19px"
    fontWeight: 700
  body:
    fontFamily: "Geist, \"Segoe UI Variable Text\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "15px"
    lineHeight: 1.45
  label:
    fontFamily: "Geist, \"Segoe UI Variable Text\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0.06em"
  mono-station:
    fontFamily: "ui-monospace, \"Cascadia Mono\", Consolas, monospace"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tabular-nums"
  mono-audit:
    fontFamily: "ui-monospace, \"Cascadia Mono\", Consolas, monospace"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tabular-nums"
rounded:
  sm: "8px"
  panel: "12px"
  toast: "14px"
  modal: "14px"
  pill: "999px"
  circle: "50%"
spacing:
  field-gap: "4px"
  control-gap: "12px"
  panel-padding: "14px"
  app-gutter: "16px"
  table-cell-x: "12px"
components:
  button-primary:
    backgroundColor: "{colors.line-blue}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.line-blue-deep}"
    textColor: "{colors.paper}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-danger-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  button-danger-outline:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "44px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "7px 9px"
    height: "40px"
  tab:
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    padding: "8px 18px 10px"
    height: "44px"
  tab-active:
    textColor: "{colors.line-blue}"
    typography: "{typography.label}"
    padding: "8px 18px 10px"
    height: "44px"
  station-node:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.line-blue}"
    typography: "{typography.mono-station}"
    rounded: "{rounded.circle}"
    width: "32px"
    height: "32px"
  station-node-active:
    backgroundColor: "{colors.line-blue}"
    textColor: "{colors.paper}"
    typography: "{typography.mono-station}"
    rounded: "{rounded.circle}"
    width: "32px"
    height: "32px"
  tag-restored:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.metro-green}"
    rounded: "{rounded.pill}"
    padding: "1px 9px"
  row-chip-saved:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.metro-green}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  row-chip-pending:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.amber-safe}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  row-chip-neutral:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  toast-success:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success-ink}"
    rounded: "{rounded.toast}"
    padding: "12px 16.8px"
  toast-error:
    backgroundColor: "{colors.error-bg}"
    textColor: "{colors.error-ink}"
    rounded: "{rounded.toast}"
    padding: "12px 16.8px"
  toast-warning:
    backgroundColor: "{colors.warning-bg}"
    textColor: "{colors.warning-ink}"
    rounded: "{rounded.toast}"
    padding: "12px 16.8px"
  toast-info:
    backgroundColor: "{colors.info-bg}"
    textColor: "{colors.enamel}"
    rounded: "{rounded.toast}"
    padding: "12px 16.8px"
  modal:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.modal}"
    padding: "20px"
    width: "440px"
  accordion-trigger:
    backgroundColor: "{colors.surface-alt}"
    textColor: "{colors.ink}"
    padding: "10px 14px"
    height: "44px"
---

# Design System: Cadastro de Pessoas — Metro map

## Overview

**Creative North Star: "Mapa de Metrô Operacional"**

Como um mapa de metrô de uma linha só: cada pessoa é a próxima estação e o dono lê onde está pela cor da linha, sem dashboard genérico. A folha branca é o papel do mapa; a linha azul contínua costura tabela, formulário e auditoria, e abrir um registro é descer uma estação. O mundo empresta paleta, tipo e densidade do mapa de trânsito; os controles continuam os padrões de sempre e a tabela continua tabela.

Proveniência: build code-led a partir do sketch `.impeccable/mocks/decision/challenger-transit-r3.html` (hero `.impeccable/mocks/decision/chosen-transit-hero.webp` é referência, não imagem copiada); contrato em `.impeccable/surfaces/client-src-app-tsx.md`; marca `seed:9560c2ed56b4186d`; capturas de conferência em `.impeccable/review/*.png`. Atualização de encerramento (2026-12-15, IMP-018…024, IMP-026, IMP-027 — review final SHIP): chips de linha de quatro estados, piso de alvo de 44px, perigo danger-outline, obrigatórios honestos e Auditoria como História por pessoa.

**Key Characteristics:**

- Linha contínua azul (3px, `#1f4e9c`) com estações circulares numeradas (01, 02, …) na tabela e nos capítulos da História por pessoa (os acordeões não têm mais trilho lateral desde o refino de 2026-12-18) — nós reiniciando a cada pessoa.
- Faixa superior esmalte (`#1b2a52`) com título branco em caixa-alta; abas como linhas, com nó na aba ativa.
- Folha branca sóbria, um acento por vez: azul = linha/ação, âmbar = pendente, verde = concluído/restaurado/foco.
- Densidade administrativa honesta: botões com piso de 44px (inputs em 40px), tabela densa e cantos em escala 8/12/14px (controle/painel/overlay).

## Colors

Paleta de sinalização de trânsito sobre papel branco: esmalte profundo, um azul de linha, um âmbar seguro para texto e um verde de estado.

### Primary

- **Esmalte** (#1b2a52): faixa de topo (`.app-header`), tinta de informação (`--info-ink`) e véu de fundo do modal em `rgba(27, 42, 82, 0.45)`.
- **Azul da linha** (#1f4e9c): a linha-assinatura (3px), abas ativas, nós de estação, trilhos, botão primário e borda de toast de informação. Hover do primário: `#194382`.

### Secondary

- **Âmbar texto-seguro** (#9a6b00): pendente/não confirmado após interação, aviso e chip/badge pendente. É o âmbar mais claro permitido como tinta.

### Tertiary

- **Verde metrô** (#1e7a46): confirmado, restaurado, sucesso (borda) e anel `:focus-visible`.

### Neutral

- **Papel** (#ffffff): fundo (`--bg`) e superfície (`--surface`); nós de estação nascem brancos sobre a linha; chip de linha intocado também é papel com borda forte e tinta suave.
- **Superfície alternada** (#f7f9fc): cabeçalho de tabela, gatilhos de acordeão, linhas de contato/endereço e linhas de restauração.
- **Tinta** (#16222e): texto principal; **tinta suave** (#43536a) em contadores, metadados e texto secundário.
- **Borda** (#808a97, valor atual de `--border`) e **borda forte** (#6e7a89, `--border-strong`): hairlines de tabela, cards e inputs.
- Semânticos: sucesso fundo `#eef6f1` / tinta `#14532d`; erro fundo `#fbeae8` / borda `#b42318` / tinta `#7a1c14`; aviso fundo `#fff8e6` / tinta `#6b4708`; informação fundo `#eef3fb`; perigo `#b42318` (hover `#8f1d14`).

### Modo escuro (D16)

Mesmo mapa de metrô à noite: papel vira esmalte escuro, a linha azul clareia para continuar legível como tinta, e os semânticos trocam fundo claro por fundo profundo com tinta clara. Só os tokens mudam; nenhum componente ganha cor própria. Liga por `prefers-color-scheme: dark` ou por `[data-theme="dark"]` no `<html>`; `[data-theme="light"]` força o claro.

| Token | Claro | Escuro | Contraste no escuro |
|---|---|---|---|
| `--bg` | #ffffff | #0f1722 | tinta 15,3:1 |
| `--surface` | #ffffff | #16202d | tinta 13,9:1; tinta suave 8,0:1 |
| `--surface-alt` | #f7f9fc | #1c2836 | tinta 12,7:1; suave 7,3:1 |
| `--ink` / `--ink-soft` | #16222e / #43536a | #e6edf5 / #a9b6c6 | ver acima |
| `--primary-blue`, `--accent`, `--info-border` | #1f4e9c | #8ab4f8 | sobre superfície 7,8:1 |
| `--accent-ink` (texto sobre o azul) | #ffffff | #0b1320 | 8,8:1 |
| `--border` / `--border-strong` | #808a97 / #6e7a89 | #647184 / #7a8799 | 3,3:1 / 4,5:1 |
| `--top-stripe` (esmalte do topo) | #1b2a52 | #0b1320 | texto branco 15,8:1 |
| sucesso fundo / borda / tinta | #eef6f1 / #1e7a46 / #14532d | #10261a / #4fbf7f / #9fe0b8 | tinta 10,5:1 |
| erro fundo / borda (`--danger`) / tinta | #fbeae8 / #b42318 / #7a1c14 | #2e1412 / #f07a6e / #ffb4ab | tinta 10,1:1 |
| aviso fundo / borda (`--amber`) / tinta | #fff8e6 / #9a6b00 / #6b4708 | #2a2108 / #e0b040 / #f5d48a | tinta 11,1:1 |
| informação fundo / tinta | #eef3fb / #1b2a52 | #13233d / #cfe0fb | tinta 11,8:1 |
| `--row-hover` / `--row-focus` (linha da tabela, gatilho de acordeão) | #f2f6fc / #eef3fb | #1f2c3c / #223349 | tinta 12,0:1 / 10,9:1 |
| `--selection` | #cfe0f7 | #2a4a7a | tinta 7,5:1 |
| `--primary-hover` | #194382 | #a8c7fa | texto 10,8:1 |
| `--danger-hover` / `--on-danger` (texto do botão de perigo) | #8f1d14 / #ffffff | #f59a90 / #1a0a08 | 9,1:1 (sobre `--danger` 7,1:1) |
| `--backdrop` (véu do modal) | rgba(27,42,82,.45) | rgba(0,0,0,.6) | — |
| sombras | tinta 6–40% | preto 30–60% | — |

**The Night Line Rule.** No escuro, o azul da linha é tinta clara (#8ab4f8) e quem fica sobre ele (aba ativa, botão primário, nó de estação) usa `--accent-ink` escuro; nunca branco sobre o azul claro. A impressão, quando existir, é sempre clara.

### Named Rules

**The Border Floor Rule.** Toda borda estrutural ou de foco atende ≥3:1 sobre o fundo onde aparece; no build, `--border` (#808a97) e `--border-strong` (#6e7a89) medem 3,50 e 4,37 sobre branco — nunca clarear a hairline abaixo desse piso.

**The Safe-Amber Rule.** O âmbar #9a6b00 é a única forma de âmbar com papel de texto/estado (pendente, aviso); âmbar mais claro só como fundo (#fff8e6), nunca como tinta.

## Typography

**Body Font:** Geist auto-hospedada (variável wght 100–900, OFL 1.1, servida do próprio build em `/fonts/geist-latin.woff2`, sem CDN em runtime) + fallbacks (`"Segoe UI Variable Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`) — se o arquivo faltar, a pilha de sistema assume sem quebra.
**Mono Font:** `ui-monospace, "Cascadia Mono", Consolas, monospace`, restrita aos números de estação/auditoria.

### Hierarchy

- **Display** (22px, peso 650, caixa-alta, tracking −0.01em): título da faixa de topo.
- **Headline** (19px, peso 700): título do formulário; modal usa 18px.
- **Body** (15px / 1.45): texto corrido, inputs e tabela.
- **Label** (13px, peso 700, caixa-alta, tracking 0.06em): abas; cabeçalho de tabela em 12,5px com o mesmo tracking; rótulos de campo em 13,5px peso 600.
- **Mono tabular** (`font-variant-numeric: tabular-nums`): `station-node` (12px), `timeline__node` dos capítulos da História por pessoa (11px, reiniciando por pessoa) e a coluna de CPF (`td:nth-child(3)`, com tabular-nums sobre a Geist).

**The Tabular Station Rule.** Números de estação, auditoria e colunas numéricas usam tabular-nums para alinhar sem tremer; mono só nos nós de estação/auditoria.

## Layout

Contêiner `.app` com largura máxima de 1120px, centralizado, com respiro de 16px nas laterais e 48px ao fim (`padding: 0 16px 48px`); a faixa de topo sangra até a borda (`margin: 0 -16px`, `padding: 18px 20px 16px`) e as abas assentam sobre uma régua de 2px em azul. Densidade administrativa: grids e toolbar com gap de 12px, campos com gap de 4px, células de tabela com `8px 12px`, painéis de acordeão com 14px; alvos mínimos honestos — botões (incl. `.btn--small`, fechar e ação do toast) com piso de 44px, abas e gatilhos de acordeão em 44px, inputs em 40px.

Breakpoints reais do build: `720px` empilha grids (`grid--2`, cidade/UF e grade de endereço em 1 coluna), a toolbar vira coluna esticada, o contêiner cai para `padding: 0 10px 40px` e o cabeçalho para `padding: 14px 16px 12px`; `560px` troca a tabela rolável por blocos empilhados — `thead` sai visualmente, cada linha vira um grid `40px 1fr 1fr` com gap de 12px, a estação vira trilho lateral compacto de 40px (primeira linha recua 26px do topo, última tem 26px de altura), nome em 16px peso 650, nascimento/idade como linha secundária rotulada via `data-label`, e ações em botões flex de 44px. O desktop permanece intocado abaixo de 560px.

## Elevation & Depth

Folha plana com camadas tonais (`#ffffff` sobre `#f7f9fc`); profundidade só onde há superfície flutuante ou foco.

**Shadow Vocabulary:**

- Controle (botões com fundo): `0 1px 2px rgba(22, 34, 46, 0.10)` (`--shadow-control`); botões de perigo transparentes ficam sem sombra.
- Painel (tabela, acordeões): `0 1px 2px rgba(22, 34, 46, 0.06), 0 6px 16px -10px rgba(22, 34, 46, 0.22)` (`--shadow-panel`).
- Overlay (toast, modal, cartão de restauração): `0 18px 40px -14px rgba(22, 34, 46, 0.40)` (`--shadow-overlay`); o modal fica sobre véu `rgba(27, 42, 82, 0.45)`.
- Nó em foco/hover: `0 0 0 3px #ffffff, 0 0 0 5px #1f4e9c` — anel duplo que intensifica a estação sem mover layout.

**The Soft Depth Rule (refino 2026-12-18).** Profundidade vem de camadas tonais, da linha e de três sombras suaves com deslocamento (controle, painel, overlay), puxadas da linguagem do toast — nunca halos coloridos sem deslocamento nem sombra decorativa fora dessa escala.

## Shapes

Cantos em escala (refino 2026-12-18, a partir do toast): 8px (`--radius`) em botões e inputs; 12px (`--radius-panel`) em tabela, acordeões, cards e painéis; 14px (`--radius-overlay`) em toast, modal e cartão de restauração, sem filete lateral ou superior em caixa arredondada (borda inteira ou tinta); tags/chips em pill (999px); estações circulares (50%) — 32px na tabela, 28px nos capítulos da História por pessoa, 14px na aba ativa. Bordas de 1px em `--border`/`--border-strong`; a linha-assinatura é sempre um filete de 3px em `#1f4e9c` (vertical na estação, trilho esquerdo de acordeão, trilho da timeline em x=14px, régua das abas), nunca uma faixa decorativa mais grossa. A marca do mundo também vive no favicon: SVG inline em data-URI no `index.html` da raiz (círculo vazado + linha + nó cheio em `#1f4e9c`).

## Components

### Faixa de topo

Identidade em uma tira só: fundo esmalte `#1b2a52`, título branco 22px/650 em caixa-alta, sangrando sobre o gutter do contêiner. Sem logo, sem busca, sem ações — só o nome da estação-mãe.

### Abas como linhas

A régua da tablist é a linha (`border-bottom: 2px` em `#1f4e9c`); a aba ativa veste azul e ganha um nó circular de 14px (branco, borda 3px azul) sentado sobre a régua. Abas inertes em tinta suave, hover em azul. Operação preservada: `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, roving `tabIndex` e setas de teclado — sem `tabIndex` fantasma nos painéis (`tabpanel` não é parada de Tab).

### Busca

Campo `type="search"` rotulado (“Busca (nome ou CPF)”), 40px de altura, borda forte e raio 8px, ao lado do botão “Nova pessoa” na toolbar; o par aparece na primeira viewport, abaixo das abas. Placeholder: “Digite trecho do nome ou do CPF”.

### Botões

Piso de 44px em todos (`.btn` e `.btn--small`, `min-height: 44px`), raio 8px, padding 8×16px, sombra de controle, peso 600. Primário em azul da linha com hover `#194382`; secundário branco com hover em superfície alternada e tinta azul. Perigo tem três intensidades honestas: **Excluir de linha** (tabela) é danger-outline — fundo transparente, borda de **2px** em `#b42318`, texto em perigo; **Remover de linha do formulário** (contato/endereço) é danger-ghost transparente (hover em fundo de erro); o **sólido** em `#b42318` (hover `#8f1d14`) existe só dentro do modal de confirmação. Desabilitado: opacidade 0,55 e cursor `not-allowed`.

### Tabela + Estação (assinatura)

`people-table` densa (`min-width: 620px` no desktop, rolável no wrap) com cabeçalho em superfície alternada e caixa-alta de 12,5px. A primeira coluna, a estação (64px, com o título **Nº**), é a assinatura: filete vertical de 3px em azul atravessa as linhas (cortado a 50% na primeira/última) e cada registro ganha um nó circular branco de 32px com número 01, 02, … em mono tabular. Hover e `focus-within` preenchem o nó (fundo azul, número branco, anel duplo) e tingem a linha (`#f2f6fc` / `#eef3fb`). A tabela continua tabela: sem nós clicáveis, sem mapa. A paginação (“Página X de Y” com anterior/próxima) **só é renderizada com mais de uma página** — página única não ocupa espaço nem anuncia “1 de 1”.

### Formulário — campos, chips e salvamento

Obrigatórios são honestos em três camadas: campos com `required`/`aria-required="true"`, legenda “* obrigatórios” no topo do formulário e `aria-label`s que preservam o `*` para leitores de tela. **Idade não é caixa de input**: é texto estático — “— · calculada da data” sem nascimento, “N anos · calculada da data” com data. O botão principal se anuncia por inteiro: **“Salvar pessoa · Ctrl+Enter”** (o atalho é visível no rótulo). Cada linha de contato/endereço carrega um chip de quatro estados guiado pelas flags `touched × saved × fromServer`: **Salvo** (verde, fundo de sucesso — linha que já veio gravada do servidor e ainda não foi confirmada nesta tela), **Confirmado nesta tela** (verde, fundo de sucesso — confirmado na tela, ainda não gravado), **Em edição** (âmbar texto-seguro, só depois da primeira interação) e **Aguardando preenchimento** (neutro cinza: papel, borda forte, tinta suave — intocado, sem alarme de nascimento). Os badges de seção (pendente/concluído) resumem a seção; o chip da linha é a fonte de verdade por linha.

Segurança e erros, só no que muda o uso: o formulário guarda rascunho restaurável ao reabrir e avisa no `beforeunload` quando está sujo; remover linha com conteúdo oferece **Desfazer** no toast (snapshot da linha). O resumo de erros é só índice (links/contagem, sem repetir mensagens) — a mensagem mora uma vez, inline no campo, e só a primeira seção com erro abre sozinha.

### Acordeões de formulário, com trilho

Acordeão = card branco com borda inteira, raio 12px e sombra de painel (o trilho lateral de 3px saiu no refino de 2026-12-18); gatilho de 44px em superfície alternada com título, contagem e chevron, operado por teclado com `aria-expanded`/`aria-controls` e painel `role="region"`. Badges de estado por seção: pendente em branco/âmbar, concluído em fundo de sucesso/verde.

### Auditoria — História por pessoa

Leitura única em linha do tempo: um acordeão aberto por padrão, **“História por pessoa”**, dentro do qual cada pessoa é um acordeão próprio **fechado por padrão** — reutilizando o padrão genérico de acordeão do tema (botão de 44px ou mais, `aria-expanded`/`aria-controls`, chevron), com vários abertos ao mesmo tempo se você quiser e remontagem fechada ao voltar à aba. O cabeçalho-sumário diz tudo sem abrir: nome — CPF · **Ativa**/**Excluída** · nº de capítulos · período do primeiro ao último capítulo (DD/MM/AAAA; mesmo dia vira data única) — e as pessoas se ordenam pela atividade mais recente. Abrir uma pessoa revela a mesma `<ol>` cronológica ascendente: capítulos por operação — **Cadastro, Atualização, Exclusão, Restauração** (com selo **Restaurado**, tag de origem “Em cascata”/individual quando houver, e itens Contato/Endereço quando o capítulo só tem filhos). Cada capítulo abre com seu nó circular numerado (28px, mono tabular 11px, 01, 02, … **reiniciando por pessoa**) sentado sobre o trilho vertical azul de 3px (x=14px, recuado 14px nas pontas); o corpo indentado (40px) traz Pessoa primeiro, filhos depois, campos na ordem do formulário como “antes → depois” e CEP mascarado. Logo acima dela (IMP-095), os painéis **Restaurar total** e **Restaurar individual** continuam sendo as duas únicas ações de restauração.

### Tags

Pill de 999px, 12,5px. **Restaurado** (borda e tinta verdes `#1e7a46`, fundo de sucesso, peso 700) selo os capítulos de restauração; a origem (“Em cascata”/individual) é tag neutra ao lado; o estado da pessoa (Ativa/Excluída) compõe o sumário do cabeçalho de cada acordeão de pessoa — visível mesmo com a timeline fechada. Tag neutra em borda forte sobre branco fecha o conjunto.

### Toasts (×1,2)

Viewport fixa no canto inferior direito, empilhando, com todas as dimensões medidas sobre o toast-base (fonte 13px → 15,6px, padding 14×10px → 16,8×12px, gap 8px → 9,6px, ícone 16px → 19,2px; raio 14px, igual ao aviso de `public/efeitos/aviso.js`, que é o toast efetivo quando carregado — cartão esmalte escuro com sombra de overlay). Quatro peles semânticas (sucesso/erro/aviso/informação) com ícone tipográfico (✓/!/i), ação opcional sublinhada e fechar manual sempre disponível — com piso de alvo de 44px no fechar (44×44) e na ação. Tempos: sucesso e informação fecham em 5s; erro e aviso em 8s — todos com fechamento manual imediato. Ações exemplares do sistema: **Desfazer** (remoção de linha de contato/endereço, aviso de 8s) e **Restaurar em Auditoria** (após excluir pessoa). Região viva `aria-live="polite"` com `role="status"` (alerta em erro).

### Modais

Véu esmalte a 45% com card branco de até 440px, borda inteira, raio 14px e sombra de overlay. Dois usos existentes (excluir pessoa; descartar formulário) compartilham o mesmo comportamento: Tab preso dentro do diálogo, Esc fecha, foco inicial no primeiro botão e retorno do foco ao elemento que abriu (`aria-modal="true"`). É também o único lugar do botão de perigo sólido.

### Quadro de acompanhamento

Quatro colunas lado a lado a partir de 900px; abaixo disso empilham na ordem A fazer → Concluído, cada uma com título e contagem. Cartão = superfície `surface-alt`, borda 1px, raio 8px: nome da pessoa (peso 650), título, data de retorno; atrasado leva o chip âmbar "Atrasado" (`row-chip row-chip--pending`), concluído fica em `ink-soft`. Ações do cartão num único botão "Mover para…" (menu com as outras três colunas) e "Editar". Arrastar mostra a coluna de destino com borda azul tracejada; soltar chama a mesma ação do botão. Sem sombras novas, sem cores por coluna.

### Pendências

Tipos escolhidos por botões com contagem (`pending-choice`, `aria-pressed`) em grade de 3 colunas; até 560px viram uma lista de seleção "Tipo de pendência" com os mesmos textos (oito botões empilhados ocupavam a primeira tela do celular). Cada item: nome em negrito, CPF, detalhe em `ink-soft` e ações pequenas secundárias (Abrir ficha, Fundir nas duplicatas, Criar acompanhamento, Ignorar). O formulário de acompanhamento abre acima da lista e devolve o foco ao botão que o abriu.

### Movimento e foco

Quase nada se move. Há um único momento autoral, **descer na estação** (2026-12-21): ao abrir uma pessoa pela tabela, o nó numerado e o nome viajam até o topo da ficha; ao cancelar ou salvar, voltam para a mesma linha, com a rolagem e o foco de antes (View Transitions, 260ms, `cubic-bezier(0.22, 1, 0.36, 1)`; a folha nova surge em 160ms sobre a antiga opaca). Sem suporte no navegador ou com movimento reduzido, a tela só troca. Não repetir o efeito em outras telas. Fora isso, apenas `background-color 120ms ease` em abas, botões e gatilhos, e somente sob `prefers-reduced-motion: no-preference`. Foco visível único em tudo que é operável: `outline: 3px solid #1e7a46` com deslocamento de 2px; ao abrir o formulário o foco cai no primeiro campo (Nome) e, ao voltar, retorna ao botão que lançou (Nova pessoa ou o Editar da linha) — com “Abrindo…” só no botão clicado e `aria-busy` na tabela durante a abertura. Na tabela, o foco dentro da linha intensifica o nó da estação (preenchimento + anel duplo) em vez de apenas pintar a linha.

## Do's and Don'ts

### Do:

- Do manter a linha contínua de 3px em `#1f4e9c` com estações numeradas em mono tabular (01, 02, …) na tabela e nos capítulos da História por pessoa, com os nós reiniciando por pessoa.
- Do usar a faixa esmalte `#1b2a52` só no topo, com título branco em caixa-alta, e as abas como linhas com nó na ativa.
- Do manter bordas no piso medido: `--border` #808a97 (3,50) e `--border-strong` #6e7a89 (4,37) sobre branco, sempre ≥3:1.
- Do reservar o âmbar `#9a6b00` ao papel texto-seguro e o verde `#1e7a46` a confirmado, restaurado e foco visível (3px, offset 2px).
- Do garantir piso de 44px em todo botão (incl. `.btn--small`, fechar e ação do toast), mantendo inputs em 40px.
- Do usar os chips de linha de quatro estados honestos — Salvo / Confirmado nesta tela / Em edição / Aguardando preenchimento — guiados por touched×saved (com fromServer distinguindo o “Salvo”), sem alarme âmbar antes da primeira interação.
- Do marcar obrigatórios com `required`/`aria-required`, legenda “* obrigatórios” e rótulos acessíveis com `*`; Idade sempre como texto estático (“— · calculada da data”).
- Do usar danger-outline (2px, transparente) no Excluir de linha e sólido só no modal; ghost só no Remover de linha do formulário.
- Do preservar teclado e ARIA: `aria-selected`/`aria-controls` nas abas sem `tabIndex` fantasma nos painéis, `aria-expanded` nos acordeões, região viva nos toasts e armadilha de foco nos modais.
- Do manter toasts em canto inferior direito, dimensionados ×1,2 sobre a base, com 5s (sucesso/informação) e 8s (erro/aviso) e fechar manual sempre disponível.
- Do ler a Auditoria como História por pessoa — acordeões por pessoa fechados por padrão, com sumário (nome/CPF · estado · capítulos · período) ordenado por atividade recente e aberto sob demanda; restauração só nos painéis Restaurar total/individual.
- Do respeitar os cortes em 720px (grids empilham) e 560px (blocos com trilho lateral de 40px), sem rolagem horizontal da lista em telas pequenas; paginação só com mais de uma página.

### Don't:

- Don't usar tema escuro: o tema claro é fixo e único, do papel `#ffffff` à tinta `#16222e`.
- Don't transformar a tabela em mapa: sem zoom, pan, nós clicáveis ou geografias — a linha é wayfinding tipográfico, a grade continua grade.
- Don't vestir figurino de trem: nada de ícones de trem, trilhos decorativos, vagões ou estações ilustradas além da linha e dos nós circulares.
- Don't fazer cara de SaaS: sem gradiente roxo, glassmorphism, cards decorativos, métricas ou sombras fora da escala controle/painel/overlay.
- Don't clarear hairlines, âmbar ou foco abaixo dos pisos medidos (bordas ≥3:1; âmbar de texto só `#9a6b00`; foco só `#1e7a46` 3px).
- Don't voltar a agrupar o histórico por tipo de operação em seções separadas: a única leitura vigente é História por pessoa.
- Don't chamar de gravado o que só foi confirmado nesta tela, nem acender âmbar em linha intocada.
- Don't mostrar paginação com uma página só, nem botão sólido de perigo fora do modal de confirmação.
- Don't inventar tokens, superfícies ou estados fora do build: se não está em `styles.css`/`App.tsx`, não entra no sistema.
