# Produto — Cadastro de Pessoas (confirmação Q87, 2026-12-14)

<!-- impeccable:product-schema 1 -->

Sistema web **local, mono-usuário, sem login**, em `C:\CRUD`, com React/TypeScript no front-end, API Node/TypeScript, SQLite em `C:\CRUD\database.sqlite` e ViaCEP para CEP. Inicia por comando no terminal; sem instalador/serviço na v1.

## Platform

web

## Users

Usuário principal: **você mesmo, em uso pessoal** (confirmado no `impeccable init`, 2026-12-14). Situação: na sua própria máquina, com **bases grandes vindas de CSV**, que vão além do círculo próximo (emenda 2026-12-19). Job: manter um cadastro pessoal confiável — importar e corrigir registro a registro, encontrar rápido, editar sem perder histórico e recuperar o que foi excluído por engano. Sem públicos secundários confirmados.

## Product Purpose

Manter um registro local de pessoas (dados pessoais, contatos e endereços 1:N) com exclusão recuperável e auditoria campo a campo. Sucesso = cadastrar, buscar, editar, excluir/restaurar e auditar sem sair da máquina e sem perder informação.

## Positioning

Registro local de pessoas em um único arquivo SQLite, sem conta, nuvem ou login, com auditoria campo a campo e exclusão recuperável em duas fases — um SaaS genérico de cadastro não entrega esse conjunto neste escopo local mono-usuário.

## Operating Context

Uso em máquina única, iniciado por comando no terminal em `C:\CRUD` (sem instalador/serviço na v1). Fluxo nas abas **Pessoas** (que abre também Importar e Conferência) e **Auditoria**; trocar de aba preserva formulário não salvo. Busca de CEP via ViaCEP (serviço externo gratuito) somente por clique, com preenchimento manual como fallback obrigatório. Banco `C:\CRUD\database.sqlite` nasce vazio, sem dados de exemplo.

## Product Principles

1. **Local-first** — o dado fica na sua máquina, em um único arquivo SQLite.
2. **Reversibilidade** — nada se perde: soft delete com proveniência e auditoria append-only.
3. **Simplicidade operacional** — uma pessoa usuária, um arquivo, um comando para rodar.
4. **Evidência antes de conclusão** — comportamento só é dado como verificado quando medido independentemente.

## Evidence on Hand

Evidências reais disponíveis: o aplicativo funcionando em `C:\CRUD`; este `PRODUCT.md` (definição confirmada Q87); `IMPROVEMENT_LEDGER.md` (medições, revisões independentes e gates da run); `skill/SKILL.md` (aprendizados datados dos subagentes). Ausências a **não fabricar**: depoimentos, dados reais de terceiros/usuários além do uso pessoal, benchmarks, números de mercado ou casos de sucesso.

## Accessibility & Inclusion

Critérios confirmados (detalhes na seção "Visual e acessibilidade" abaixo): tema claro único, contraste AA verificável numericamente (texto ≥4,5:1; não-texto essencial ≥3:1), accordions e abas operáveis por teclado com `aria-expanded`/`aria-selected`, foco visível, rótulos em todos os campos, alvos tocáveis adequados e responsivo até 320px.

## Telas

Duas abas: **Pessoas** e **Auditoria**; trocar de aba preserva formulário não salvo.

### Pessoas — lista

- Somente `IsDeleted=0`; colunas Nome, CPF (máscara), Nascimento, Idade calculada, Ações (Editar, Excluir).
- Busca única instantânea: trecho do nome normalizado sem acento/caixa **ou** trecho dos dígitos do CPF. Texto com letra busca só no nome.
- Ordenação nome A–Z, desempate CPF. Paginação 10/página; Anterior/Próxima + “Página X de Y” visíveis apenas quando há mais de uma página (emenda 2026-12-15 — IMP-024); busca volta à página 1; excluir último item da página recua.
- Sem botão de visualização separado: Editar abre o formulário completo.

### Pessoas — formulário (cadastro e edição)

Quatro accordions independentes, vários abertos ao mesmo tempo:

1. **Dados pessoais** — Nome (obrigatório, trim, sem exigir sobrenome); CPF (obrigatório, máscara, dígitos verificadores estritos, rejeita repetidos, único no banco inteiro inclusive soft-deleted); Data de nascimento (obrigatória, não futura); Idade calculada somente leitura, recalculada da data.
2. **Contatos** (`Contacts`, 1:N) — cabeçalho com contagem. Mínimo **1 contato válido**. Cadastro novo começa com 1 linha vazia destravada; “Adicionar contato” abaixo das linhas.
3. **Endereços** (`Addresses`, 1:N) — cabeçalho com contagem. Mínimo **1 endereço válido**. Cadastro novo começa com 1 grid vazio; “Adicionar endereço” abaixo do grid.
4. **Informações adicionais** — textarea multilinha opcional.

Ordem de exibição dos filhos: ordem de inserção; sem reordenar; sem “principal”.

Estados iniciais: cadastro novo abre **só Dados pessoais**; edição abre **os quatro**, com contatos/endereços existentes **travados/salvos** exibindo Editar.

#### Linhas de contato

- Tipo em lista fechada (UI pt-BR → valor DB inglês): Telefone (fixo) → `LandlinePhone`; **Celular** (pré-selecionado) → `CellPhone`; E-mail → `Email`; Outro → `Other`.
- Um único textbox por linha. Telefone/Celular: gravar `DigitsValue` (só dígitos, DDI `55` opcional preservado) e `FormattedValue` canônica `(00) 0000-0000` / `(00) 00000-0000` / `+55 ...`. E-mail/Outro: `FormattedValue` = texto digitado, `DigitsValue = NULL`.
- Validação por tipo: fixo = DDD + 8 dígitos; celular = DDD + 9 dígitos começando com 9; DDI 55 opcional nos dois; e-mail válido; Outro = texto não vazio.
- Botões por linha: **Salvar** (valida a linha inteira; só trava se válida) → vira **Editar**; **Remover** disponível travada ou destravada.

#### Linhas de endereço

- Grid: coluna 1 CEP, coluna 2 Número, coluna 3 botão **Buscar**, última coluna de ações (**Salvar/Editar**, **Remover**).
- Buscar dispara **somente por clique** na ViaCEP; preenche logradouro, bairro, cidade, UF. Campos retornados continuam **editáveis**; número e complemento são do usuário.
- Falha da API/CEP não encontrado: toast de erro informando a falha da busca e a necessidade de preenchimento manual; salvar manual continua permitido.
- Obrigatórios: CEP (8 dígitos), Número, Logradouro, Bairro, Cidade, UF (27 UFs, maiúsculas). Complemento é o único opcional.
- “Adicionar endereço” abaixo do grid; remover direto em qualquer estado.

#### Salvar/Cancelar

- Salvar da linha = confirma/trava **só na tela**, com validação completa da linha. Gravação definitiva apenas no **Salvar principal**, que exige todas as linhas presentes **válidas** e aceita as que ainda não foram confirmadas (emenda 2026-12-21 — IMP-096).
- Remoção de linha existente só persiste (como soft delete individual) no Salvar principal.
- Cancelar descarta alterações não salvas e volta à lista. Salvar volta à lista: criação → página 1 sem busca; edição → preserva busca/página.

## Soft delete e restauração

- Coluna `IsDeleted` (0 visível / 1 excluído) em `Persons`, `Contacts`, `Addresses`; registro some das telas ativas, permanece no banco.
- Excluir pessoa pede confirmação com nome/CPF e aplica `IsDeleted=1` na pessoa + filhos ainda ativos, em **cascata**.
- Proveniência persistida por registro: `DeleteOrigin` = `Individual` | `Cascade`, com `CascadeGroupId` ligando os filhos apagados na mesma cascata da pessoa.
- CPF de pessoa soft-deleted continua reservado: criar/editar outra pessoa com esse CPF é bloqueado.
- Restauração em duas fases, imediata e sem modal: (1) **total** — pessoa + filhos da sua cascata; (2) **individual** — contato/endereço excluído individualmente, somente com a pessoa ativa, em ato separado.
- Registrar no histórico toda mutação persistida, inclusive restaurações como `IsDeleted: 1 => 0`.

## Auditoria

Três accordions **abertos por padrão** (emenda 2026-12-15 — IMP-027): História por pessoa (linha do tempo cronológica; um accordion por pessoa, fechados por padrão — emenda 2026-12-15, IMP-028), Restaurar total (cascata), Restaurar individual (pós-cascata). As duas restaurações vêm **antes** da História, para não ficarem abaixo de uma lista longa (emenda 2026-12-21 — IMP-095).

- Granularidade **por campo**, uniforme para inserir/atualizar/soft-delete/restaurar; agrupada por pessoa em linha do tempo cronológica (capítulos por operação, do cadastro à última exclusão), pessoa mais recentemente movimentada primeiro entre os cartões; sem busca/filtro/paginação; rolagem contínua por accordion. **Emenda 2026-12-21 (S06, D13):** a "História por pessoa" ganha um campo de busca por nome ou CPF (sem acento e sem pontuação), que só filtra os cartões já carregados; sem filtro por data, operação ou campo, e sem paginação.
- Só mutações persistidas e campos alterados geram linha. Leitura, busca, validação e travar linha na tela não geram auditoria. Inserção registra somente campos preenchidos.
- Append-only: sem editar/excluir/restaurar linhas pela interface, mesmo com a pessoa excluída/restaurada.
- Valores legíveis como nas telas (CPF mascarado, datas DD/MM/AAAA, telefone formatado) com data/hora locais. Seção Soft deletes mostra origem **individual** ou **em cascata**.
- Listas de restauração identificam a pessoa dona (nome/CPF) e o item.

## Banco (inglês PascalCase)

- Tabelas: `Persons`, `Contacts`, `Addresses`, `AuditLogs`. Colunas PascalCase em inglês.
- `Persons`: `Id, Name, Cpf, BirthDate, AdditionalInfo, IsDeleted, DeleteOrigin, CascadeGroupId`.
- `Contacts`: `Id, PersonId, Type, FormattedValue, DigitsValue, IsDeleted, DeleteOrigin, CascadeGroupId`.
- `Addresses`: `Id, PersonId, ZipCode, Street, Number, Complement, Neighborhood, City, State, IsDeleted, DeleteOrigin, CascadeGroupId`.
- V2: `PersonLinks` (vínculos), `PersonAttachments` (anexos) e, em `Persons`, `ImportedPending` e `ImportedAt` (conferência).
- `AuditLogs`: `Id, OperationId, Operation, Origin, PersonId, TableName, RecordId, FieldName, OldValue, NewValue, CreatedAt` — `Operation`: `Insert|Update|Delete|Restore`.
- Banco nasce vazio, sem dados de exemplo.

## Alertas (toasts)

Todos os alertas do sistema são toasts no canto **inferior direito**, empilhando, com cores semânticas (sucesso/erro/aviso/informação). Todos os toasts são renderizados via `efeitos/aviso.js` (empilha máx. 4, barra de progresso-relógio, pausa com mouse/foco/aba oculta, respeita `prefers-reduced-motion`; tipos ok/erro/neutro; sucesso·info ~5s, erro·aviso ~8s, fechar manual), inclusive os **com ação** (Desfazer remoção, Descartar rascunho, Restaurar em Auditoria), que levam botão de ação no mesmo aviso. As dimensões **20% maiores** (×1,2 em tokens CSS) valem no caminho React, que é só o fallback quando o efeito está ausente. Sucesso/informação fecham em ~5s; erro/aviso em ~8s — com fechamento manual imediato disponível para todos os tipos (decisão do usuário na rodada impeccable de 2026-12-14, que substitui a premissa anterior de erro/aviso manual).

## Visual e acessibilidade

Administrativo sóbrio “anti-cara de IA”. O sistema visual (cores, tipografia, cantos, sombras e componentes) está no `DESIGN.md`, que é a fonte vigente. Tema claro único. Responsivo até 320px (grids empilham). Accordions operáveis por teclado com `aria-expanded`, rótulos em todos os campos, foco visível, contraste AA, alvos tocáveis adequados.

## Fora de escopo da v1

Lista original da v1. Saíram dela, na V2: exportar/importar, backup automático e anexos (emendas abaixo).

Login/permissões, acesso em rede/internet, modo escuro, instalador/serviço Windows, exportar/importar, backup automático, impressão/relatórios, anexos/fotos, reordenação de itens, contato/endereço “principal”, dados de exemplo em produção.

## V2 — evolução decidida (grill-me, 2026-12-15)

Emenda ao escopo da v1 acima ("exportar/importar, backup automático" saem do fora-de-escopo). Centro da V2: **aprofundar o cadastro de pessoas + vínculos entre pessoas**; sem atendimentos/protocolos, sem multiusuário/permissões (premissa mono-usuário local permanece). Ordem de entrega em **ondas**: **Onda 1** = os três blocos abaixo, nesta ordem — backup → vínculos → importação; **Onda 2** (emenda 2026-12-19): anexos, aniversários e fusão de duplicatas entregues (veja "Onda 2" abaixo). V2 concluída = onda 1 entregue e provada (testes/restauração real), com suíte verde.

### Backup (onda 1, primeiro)

- Híbrido: **snapshot binário** do `database.sqlite` (via `VACUUM INTO`, súbase oficial) + **exportação JSON** lógica sob demanda (intercâmbio).
- Automático **a cada abertura do servidor** (sem agendamento por relógio), mantendo as últimas **10** cópias datadas, em `backups/` ao lado do banco; botão manual de cópia/exportação.
- Falha da cópia automática **avisa uma vez por abertura**, com a consequência nomeada (contrato do IMP-029/R1).
- Restaurar: confirmação com metadados do snapshot → **cópia do banco atual antes** (rótulo pré-restauração) → troca o arquivo → servidor volta; falha do reinício automático orienta reabrir manualmente.

### Vínculos entre pessoas (onda 1, segundo)

- Tipos **fechados familiares**: cônjuge/companheiro, pai, mãe, filho, filha, irmão, irmã + **observação livre** opcional por vínculo; sem rótulo livre na onda 1.
- **Reverso automático** com inversão (mãe↔filho, cônjuge simétrico): um lançamento, rede consistente dos dois lados.
- **Um vínculo por par de pessoas**: duplicado ou tipo conflitante bloqueia nomeando o vínculo existente.
- Exclusão de pessoa entra em **cascata com proveniência** (Cascata×Individual), como contatos/endereços; restauração total traz os vínculos; restauração individual de vínculo só com as **duas pessoas ativas**.
- Superfície: **quinto accordion "Vínculos"** no formulário (cadastro novo — grava junto no Salvar — e edição), seletor com busca **só de pessoas ativas**; sem tela de rede/grafo na onda 1.
- Auditoria **espelhada nas duas Histórias**, marcando em qual ficha o vínculo foi lançado/removido.

### Importação por CPF + conferência (onda 1, terceiro — emenda 2026-12-19)

Substitui o lote atômico "tudo ou nada", que carregava os arquivos inteiros e esgotava a memória em bases grandes.

- **Fases**: Selecionar → Conferir → Concluir. Entrada: três CSVs em sequência (pessoas → contatos → endereços), ligados pelo **CPF**, com modelos baixáveis.
- **Um CPF por vez**: o servidor lê os arquivos linha a linha, traz o próximo registro pendente e busca os contatos e endereços dele. Os arquivos nunca são carregados inteiros na memória.
- **Correção na tela**, como em planilha: pessoa, contatos e endereços são editáveis, com adicionar e remover linhas. **Buscar CEP** consulta o ViaCEP somente por clique (decisão do usuário, 2026-12-19); sair do campo não altera o endereço.
- **Confirmar e próximo** grava a pessoa com as validações do formulário (inclusive ao menos 1 contato e 1 endereço) e marca `isimported=1` no CSV de pessoas. **Pular** marca `isimported=2`. Erro mantém o registro na tela para correção.
- A gravação é atômica **por pessoa**: o que já foi confirmado permanece se a importação for interrompida.
- Os CSVs de cada sessão ficam em `importacoes/<sessão>/` e **não são apagados** (decisão do usuário, 2026-12-18). A marca `isimported` é feita nessa cópia, não no arquivo original do usuário.
- Todo importado nasce **pendente de conferência**. A tela **Conferência de importação** permite abrir a ficha ou marcar como conferidos em lote, com auditoria.
- Duplicatas prováveis são **sinalizadas na conferência, sem bloquear e sem fundir**; CPF já existente no banco impede a gravação do registro.
- **Arquivos de planilha do Windows** (emenda S06, IMP-102): CSV em Latin-1 ou UTF-16 é convertido para UTF-8 ao ser enviado; UTF-16 corrompido é recusado com mensagem. O separador (`;` ou `,`) é escolhido contando só o que está fora de aspas.
- **Confirmação segura** (IMP-102): a mesma linha não é importada duas vezes ("Este registro já foi importado ou pulado."); se o arquivo não aceitar a marca (aberto em outro programa), a gravação daquela pessoa é desfeita e a mensagem pede para fechar o arquivo e tentar de novo.
- **Limitações conhecidas:** campo com quebra de linha entre aspas é aceito até 200 linhas, mas uma aspa aberta por engano pode juntar linhas sem aviso; a primeira pessoa de cada sessão demora mais, porque monta o índice por CPF; contatos e endereços sem pessoa correspondente não são importados, e a tela mostra quantos são e as 50 primeiras linhas de cada arquivo; a tela não retoma uma sessão interrompida.

### Onda 2 (emenda 2026-12-19)

- **Anexos por pessoa** (entregue): até 2 MB por arquivo, guardados em `anexos/` ao lado do banco. Excluir a pessoa preserva os arquivos; remover um anexo individualmente apaga o arquivo **em definitivo**, com registro na auditoria.
- **Aniversários próximos** (entregue): na tela Pessoas, os próximos 30 dias, com atalho para a ficha. 29/02 vale 28/02 em ano não bissexto.
- **Fusão de pessoas** (na ficha da pessoa que fica, em "Fundir com outra pessoa"): contatos e endereços passam para a pessoa mantida, sem repetir os iguais; vínculos e anexos também passam, e se as duas já tinham vínculo com a mesma pessoa vale o da mantida; dados pessoais e informações adicionais não são copiados; a outra é excluída com origem `Merge`, e o CPF dela continua reservado.

## Contrato de API (para os executores)

Base `/api`. Erros: `{ "message": "..." }` com 400 validação, 404 não encontrado, 409 CPF duplicado.

- `GET /api/persons?search=&page=1` → `{ total, page, pageSize: 10, items: [{id,name,cpf,birthDate}] }` (ativos, ordenados).
- `GET /api/persons/:id` → pessoa ativa completa com `contacts[]` e `addresses[]` ativos por ordem de inserção.
- `POST /api/persons` / `PUT /api/persons/:id` — payload:
  `{ name, cpf, birthDate, additionalInfo, contacts: [{ id?, type, value, digitsValue }], addresses: [{ id?, zipCode, street, number, complement, neighborhood, city, state }] }`
  (PUT: contato/endereço existente ausente no payload = soft delete individual; sem `id` = inserção.)
- `DELETE /api/persons/:id` → soft delete em cascata com confirmação prévia na UI.
- `GET /api/audit` → linhas de `AuditLogs` decrescentes (a UI agrupa por `OperationId` + registro).
- `GET /api/restores/persons` → pessoas `IsDeleted=1` restauráveis em total.
- `GET /api/restores/items` → contatos/endereços `IsDeleted=1` com `DeleteOrigin=Individual` e pessoa ativa, com dados da pessoa dona.
- `POST /api/persons/:id/restore-total` → restaura pessoa + filhos do seu `CascadeGroupId`.
- `POST /api/restores/items/:kind/:id` (`kind`: `contacts`|`addresses`) → restauração individual.
- V2 (emenda 2026-12-19):
  - `POST /api/import/sessions`; `PUT /api/import/sessions/:id/files/:kind`; `GET /api/import/sessions/:id/next`; `POST /api/import/sessions/:id/confirm` e `/skip`.
  - `GET /api/import/pending`; `POST /api/import/confirm-pending`.
  - `GET` e `POST /api/persons/:id/attachments`; `GET /api/attachments/:id/download`; `DELETE /api/attachments/:id`.
  - `GET /api/birthdays?days=30`; `POST /api/merge` (`survivorId`, `loserId`).

Layout de arquivos autorizado:

- A1: `package.json`, `tsconfig.json`, `tsconfig.client.json`, `tsconfig.server.json`, `vite.config.ts`, `index.html`, `server/**`, `.gitignore`
- A2: `client/src/lib/**`
- A3: `client/src/main.tsx`, `client/src/App.tsx`, `client/src/styles.css`

## Acompanhamento de contatos (emenda 2026-12-21, S05)

Emenda ao "sem atendimentos/protocolos" da V2: entra um **acompanhamento simples** por pessoa, para lembrar de retornar a ela. Não é protocolo nem atendimento com fila, prazo legal ou responsável: um usuário, registros curtos.

- Cada acompanhamento tem título, observação, **data de retorno** opcional e uma de quatro situações fixas: **A fazer, Em andamento, Aguardando retorno, Concluído**.
- Aparece num **quadro kanban** (aba própria) e numa seção da ficha da pessoa. Muda de situação por botão "Mover para…" (teclado e toque) ou arrastando com o mouse; toda mudança tem Desfazer.
- **Atrasado** = data de retorno antes de hoje fora de Concluído, sinalizado por texto, não só por cor.
- Sem ordem manual dentro da coluna, sem colunas editáveis, sem lembrete por e-mail ou notificação, sem responsável.
- Auditado como o resto do cadastro, incluído na exportação; a fusão de duplicadas leva os acompanhamentos para a pessoa que fica.

## Qualidade da base na aba Pendências (emenda D14, S07)

- Oito tipos, nesta ordem: telefone repetido, e-mail repetido, mesmo nome e nascimento, importado não conferido, sem contato, sem endereço, sem e-mail (só para quem tem algum contato), dado suspeito (nascimento no futuro ou há mais de 110 anos; CEP sem logradouro).
- Em cada item: Abrir ficha, Criar acompanhamento (cartão "A fazer") e Ignorar; nas duplicatas também Fundir, que abre a ficha com a outra pessoa já escolhida na fusão.
- Ignorar e voltar a mostrar ficam na Auditoria ("Pendência ignorada" / "Pendência voltou a aparecer"). Nada é corrigido sozinho.
