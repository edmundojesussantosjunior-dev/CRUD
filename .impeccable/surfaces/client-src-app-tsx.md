---
version: 1
slug: "client-src-app-tsx"
primary_target: "client/src/App.tsx"
related_targets: ["client/src/styles.css"]
---

# Surface brief — Cadastro de Pessoas

- **Scope:** substituir o mundo visual da tela principal (abas Pessoas/Auditoria, lista, formulário e auditoria) de `client/src/App.tsx` + `client/src/styles.css`.
- **Mode:** Operate, code-led. Mundo empresta paleta/tipo/densidade/assinatura; controles padrão; a tabela continua tabela.
- **Audience/job:** dono solo, uso local; sucesso = cadastrar sem fricção. Pode reorganizar telas se ficar mais rápido. Errado = cara de SaaS.
- **Proof:** sketch escolhido `.impeccable/mocks/decision/challenger-transit-r3.html`; hero `.impeccable/mocks/decision/chosen-transit-hero.webp`.
- **Constraints:** PRODUCT.md — tema claro, AA (texto ≥4,5:1, não-texto ≥3:1), 320px, teclado/aria; build só-cliente (sem API/banco); preservar todos os comportamentos, incl. visibilidade de restauração (IMP-025) e toasts auto-dismiss.

## Direction contract

- **THESIS:** Como um mapa de metrô: cada área é uma linha colorida, estações onde as coisas se encontram — a lista de pessoas é uma linha contínua de estações numeradas, não um dashboard genérico de cards.
- **OWN-WORLD:** Folha branca, faixa superior azul-esmalte `#1b2a52`, tinta `#1b2a52/#16222e`, linha azul `#1f4e9c`, âmbar texto-seguro `#9a6b00` (pendente/restaurável), verde `#1e7a46` (concluído/restaurado); nós-estação circulares com número mono tabular sobre a linha; hairlines discretas.
- **STORY:** O dono entende de relance onde está na "linha": cada pessoa é a próxima estação; abrir uma pessoa ou saltar da estação para seu registro na Auditoria é descer uma estação. Ele cadastra sem fricção e confere o estado pela cor da linha.
- **FIRST VIEWPORT:** Faixa esmalte no topo com título branco; abaixo, barra de controles com abas como linhas (Pessoas ativa sublinhada em azul com nó), busca e "Nova pessoa" primário visíveis; tabela com coluna Estação (nó + 01..N sobre linha vertical contínua), Nome, CPF mono, Nascimento, Idade, Ações. Ação primária acima da dobra.
- **FORM:** Challenger de re-roll bolder 2 (alternate mais forte): diagrama de linhas de metrô (`wayfinding-cartography-signage-midnight-transit-diagram`); `seed:9560c2ed56b4186d`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
