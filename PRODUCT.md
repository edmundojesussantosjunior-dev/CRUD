# Produto — Cadastro de Pessoas (confirmação Q87, 2026-12-14)

<!-- impeccable:product-schema 1 -->

Sistema web **local, mono-usuário, sem login**, em `C:\CRUD`, com React/TypeScript no front-end, API Node/TypeScript, SQLite em `C:\CRUD\database.sqlite` e ViaCEP para CEP. Inicia por comando no terminal; sem instalador/serviço na v1.

## Platform

web

## Users

Usuário principal: **você mesmo, em uso pessoal** (confirmado no `impeccable init`, 2026-12-14). Situação: na sua própria máquina, quando precisa registrar ou consultar pessoas do seu círculo. Job: manter um cadastro pessoal confiável — encontrar rápido, editar sem perder histórico e recuperar o que foi excluído por engano. Sem públicos secundários confirmados.

## Product Purpose

Manter um registro local de pessoas (dados pessoais, contatos e endereços 1:N) com exclusão recuperável e auditoria campo a campo. Sucesso = cadastrar, buscar, editar, excluir/restaurar e auditar sem sair da máquina e sem perder informação.

## Positioning

Registro local de pessoas em um único arquivo SQLite, sem conta, nuvem ou login, com auditoria campo a campo e exclusão recuperável em duas fases — um SaaS genérico de cadastro não entrega esse conjunto neste escopo local mono-usuário.

## Operating Context

Uso em máquina única, iniciado por comando no terminal em `C:\CRUD` (sem instalador/serviço na v1). Fluxo nas abas **Pessoas** e **Auditoria**; trocar de aba preserva formulário não salvo. Busca de CEP via ViaCEP (serviço externo gratuito) somente por clique, com preenchimento manual como fallback obrigatório. Banco `C:\CRUD\database.sqlite` nasce vazio, sem dados de exemplo.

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
- Busca única instantânea: trecho do nome normalizado sem acento/caixa **ou** trecho dos dígitos do CPF.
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

- Salvar da linha = confirma/trava **só na tela**, com validação completa da linha. Gravação definitiva apenas no **Salvar principal**, que exige todas as linhas presentes salvas e válidas.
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

Três accordions **abertos por padrão** (emenda 2026-12-15 — IMP-027): História por pessoa (linha do tempo cronológica; um accordion por pessoa, fechados por padrão — emenda 2026-12-15, IMP-028), Restaurar total (cascata), Restaurar individual (pós-cascata).

- Granularidade **por campo**, uniforme para inserir/atualizar/soft-delete/restaurar; agrupada por pessoa em linha do tempo cronológica (capítulos por operação, do cadastro à última exclusão), pessoa mais recentemente movimentada primeiro entre os cartões; sem busca/filtro/paginação; rolagem contínua por accordion.
- Só mutações persistidas e campos alterados geram linha. Leitura, busca, validação e travar linha na tela não geram auditoria. Inserção registra somente campos preenchidos.
- Append-only: sem editar/excluir/restaurar linhas pela interface, mesmo com a pessoa excluída/restaurada.
- Valores legíveis como nas telas (CPF mascarado, datas DD/MM/AAAA, telefone formatado) com data/hora locais. Seção Soft deletes mostra origem **individual** ou **em cascata**.
- Listas de restauração identificam a pessoa dona (nome/CPF) e o item.

## Banco (inglês PascalCase)

- Tabelas: `Persons`, `Contacts`, `Addresses`, `AuditLogs`. Colunas PascalCase em inglês.
- `Persons`: `Id, Name, Cpf, BirthDate, AdditionalInfo, IsDeleted, DeleteOrigin, CascadeGroupId`.
- `Contacts`: `Id, PersonId, Type, FormattedValue, DigitsValue, IsDeleted, DeleteOrigin, CascadeGroupId`.
- `Addresses`: `Id, PersonId, ZipCode, Street, Number, Complement, Neighborhood, City, State, IsDeleted, DeleteOrigin, CascadeGroupId`.
- `AuditLogs`: `Id, OperationId, Operation, Origin, PersonId, TableName, RecordId, FieldName, OldValue, NewValue, CreatedAt` — `Operation`: `Insert|Update|Delete|Restore`.
- Banco nasce vazio, sem dados de exemplo.

## Alertas (toasts)

Todos os alertas do sistema são toasts no canto **inferior direito**, empilhando, com cores semânticas (sucesso/erro/aviso/informação). Todos os toasts são renderizados via `efeitos/aviso.js` (empilha máx. 4, barra de progresso-relógio, pausa com mouse/foco/aba oculta, respeita `prefers-reduced-motion`; tipos ok/erro/neutro; sucesso·info ~5s, erro·aviso ~8s, fechar manual), inclusive os **com ação** (Desfazer remoção, Descartar rascunho, Restaurar em Auditoria), que levam botão de ação no mesmo aviso. As dimensões **20% maiores** (×1,2 em tokens CSS) valem no caminho React, que é só o fallback quando o efeito está ausente. Sucesso/informação fecham em ~5s; erro/aviso em ~8s — com fechamento manual imediato disponível para todos os tipos (decisão do usuário na rodada impeccable de 2026-12-14, que substitui a premissa anterior de erro/aviso manual).

## Visual e acessibilidade

Administrativo sóbrio “anti-cara de IA”: fundo claro neutro, texto escuro, um único acento sóbrio, bordas finas, sombra mínima, cantos pouco arredondados, tipografia legível, tabelas densas; sem gradiente roxo, glassmorphism, emojis ou cards decorativos. Tema claro único. Responsivo até 320px (grids empilham). Accordions operáveis por teclado com `aria-expanded`, rótulos em todos os campos, foco visível, contraste AA, alvos tocáveis adequados.

## Fora de escopo da v1

Login/permissões, acesso em rede/internet, modo escuro, instalador/serviço Windows, exportar/importar, backup automático, impressão/relatórios, anexos/fotos, reordenação de itens, contato/endereço “principal”, dados de exemplo em produção.

## V2 — evolução decidida (grill-me, 2026-12-15)

Emenda ao escopo da v1 acima ("exportar/importar, backup automático" saem do fora-de-escopo). Centro da V2: **aprofundar o cadastro de pessoas + vínculos entre pessoas**; sem atendimentos/protocolos, sem multiusuário/permissões (premissa mono-usuário local permanece). Ordem de entrega em **ondas**: **Onda 1** = os três blocos abaixo, nesta ordem — backup → vínculos → importação; **Onda 2** (candidatos, só com evidência de uso real da onda 1): anexos/documentos, lembretes de aniversário, fusão de duplicatas. V2 concluída = onda 1 entregue e provada (testes/restauração real), com suíte verde.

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

### Importação em lote + conferência (onda 1, terceiro)

- **Tela nova em fases**: selecionar → visualizar (validação) → confirmar → concluir. Nada grava antes da confirmação; gravação **atômica tudo-ou-nada**; linhas-problema identificadas em tela (linha, campo, motivo).
- Entrada: **três CSVs em sequência** na fase selecionar — pessoas → contatos → endereços (gate por arquivo: presente e ≥1 linha de dados) — ligados pelo **CPF**. Modelos baixáveis com cabeçalho exato; conferência **por nome de coluna** (ordem livre; faltante bloqueia nomeando; extra avisa e ignora).
- Leitura tolerante, significado estrito: CPF/CEP por dígitos (máscara ok); data ISO ou `dd/mm/aaaa`; UF em duas letras; `tipo` de contato lê os rótulos da tela com caixa/acento indiferentes. Validações de significado = as do formulário (checksum de CPF, e-mail, nascimento não futuro, teto de 115 anos etc.).
- Cobertura mínima **por pessoa** cobrada na validação (≥1 contato e ≥1 endereço válidos); contato/endereço **órfão** (CPF fora da lista de pessoas) e **CPF duplicado** (banco ativo/excluído ou repetido no arquivo) são erros de linha nomeados que bloqueiam o confirmar. **Sem ViaCEP** em nenhuma fase.
- Todo importado nasce **pendente de conferência** (alerta de incompletude por ser importado). Tela **Conferência de Importação**, acessível por botão com contagem no cabeçalho de Pessoas **só quando há pendentes**: triagem na lista (suspeito abre a ficha) + conferência em lote explícita e auditada; abrir-e-salvar ou marcar conferido quita o registro, com rastro.
- Duplicatas prováveis **sinalizadas, sem bloquear e sem fundir**: nome normalizado igual ou telefone/e-mail igual (CPF diferente), com o motivo do par — texto "possível cadastro duplicado pelos registros:". Só na importação/conferência (cadastro manual segue com a busca como proteção). **Fusão de pessoas fica para a onda 2.**
- Os 3 CSVs originais são **arquivados por operação** datada em `importacoes/<data-hora>/` ao lado do banco.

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

Layout de arquivos autorizado:

- A1: `package.json`, `tsconfig.json`, `tsconfig.client.json`, `tsconfig.server.json`, `vite.config.ts`, `index.html`, `server/**`, `.gitignore`
- A2: `client/src/lib/**`
- A3: `client/src/main.tsx`, `client/src/App.tsx`, `client/src/styles.css`
