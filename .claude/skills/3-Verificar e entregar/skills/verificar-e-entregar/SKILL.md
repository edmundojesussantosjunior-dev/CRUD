---
name: "verificar-e-entregar"
description: "Verifica o trabalho e monta a resposta final. Use antes de dar uma tarefa por concluída ou de entregar código, análise, documento ou resposta com fatos e números."
---

# /verificar-e-entregar — Checar antes de entregar

Confere o trabalho e monta a resposta final. Nada é entregue sem checagem: quem produziu tende a confiar no que fez, e a verificação existe para achar o erro antes do usuário. Ela reduz erros, mas não os elimina; por isso o que não foi verificado precisa ser dito.

## Quando usar

- Antes de dizer que uma tarefa está concluída
- Antes de entregar código, análise, documento, planilha ou página
- Antes de responder com fatos, números ou contas que o usuário vai usar

**Não usar quando:**
- O trabalho ainda está em andamento → use `/executar-tarefa`
- Falta entender o pedido ou planejar → use `/planejar-tarefa`

## Passo 1 — Verificar conforme o tipo de resultado

| Tipo de resultado | Como verificar |
| --- | --- |
| Fatos e números citados | Confira contra a fonte consultada |
| Contas | Rode o cálculo de novo, em código |
| Código | Rode os testes; para um bug, primeiro o teste que o reproduz |
| Documento ou planilha | Abra o arquivo final e leia como o usuário leria |
| Página ou visual | Olhe o resultado renderizado |
| Tela de sistema (trilha F) | Abra a tela renderizada (navegador ou screenshot) e compare com o `DESIGN.md`: só cores e tamanhos dos tokens, componentes do catálogo, alvos de 44 px, foco visível e estados de carregando, vazio e erro |

## Passo 2 — Conferir critérios e pedido

Volte aos critérios de sucesso do plano e confira um por um. Releia também o pedido original: a resposta atende ao que foi pedido, no formato pedido?

Se uma checagem falhar, volte à execução, corrija e verifique de novo. Não marque como concluído o que está parcial ou com teste falhando.

Em trabalho de alto risco, passe a revisão para um agente separado, que não viu a produção, quando o ambiente permitir. Assim o trabalho não avalia a si mesmo.

O que a revisão deve cobrir, segundo o que a prática mostrou:

- **Teste prático, não só leitura.** Mande o revisor exercitar o caminho real (um servidor no sandbox, requisições de verdade) e também o caminho de erro forçado, como falha de escrita, cliente que desiste no meio ou requisições simultâneas.
- **Entrega parcial.** Se o executor parou no timebox com o código pronto mas sem testar, passe a verificação que faltou para o prompt do revisor, em vez de dividir a tarefa.
- **Rápido e lento.** Em código que espera uma resposta, teste com ela imediata e com ela atrasada. Um teste só com atraso esconde o defeito do uso local, e um só imediato esconde a corrida.
- **Dados de teste que não se repetem.** Gerador de identificador único (CPF, e-mail, nome) precisa aguentar a suíte inteira, não só um teste isolado. Falha que só aparece na suíte completa costuma ser dado repetido ou estado herdado: ache a causa antes de culpar o sistema.
- **Versão certa no ar.** Antes de olhar a tela, confirme que o servidor de teste usa o build atual. Não recompile nem edite testes enquanto a suíte roda.
- **"Pronto" é o que o teste mostra.** O relatório de quem fez (gente, subagente ou você mesmo) é uma alegação. Confira com um teste escrito a partir do pedido, de preferência antes e sem mostrar a quem executa.
- **Antes de culpar, olhe a evidência.** Quando um teste falha, abra o print, o log ou o diff e decida se o erro é da entrega, do teste ou da integração. Teste que conta elementos escondidos, procura texto parecido em outro lugar ou depende de dados de outros testes acusa a entrega errada.
- **Suíte completa no fim da onda.** Em cada item, rode os testes dele e os vizinhos; a suíte completa roda uma vez, com tudo integrado.
- **Teste que oscila.** Repita o teste isolado algumas vezes antes de concluir que algo regrediu. Se passar nas repetições, registre a oscilação em vez de esconder.
- **Peças certas, junção errada.** Partes que passam sozinhas falham juntas: um formulário embutido dentro de outro formulário envia o de fora, um botão do contrato fica sem ninguém que o ligue, um tipo muda de forma entre duas entregas. Depois de integrar, teste o fluxo inteiro na tela e olhe a tela a olho nas larguras de uso; teste que só procura texto não vê estilo faltando.
- **Olhe a versão certa, na tela certa.** Servidor de teste costuma servir uma cópia do build: depois de compilar, atualize a cópia antes de olhar. Ferramenta que varre uma página só vê o que está aberto; abra a tela nova antes de varrer e diga o que ficou de fora.
- **Teste oculto aceita o que o contrato permite.** Se o contrato diz "título com a contagem ao lado", o teste não pode exigir o título exato. Quando o teste falha numa entrega que cumpre o contrato, o erro é do teste.
- **Teste o teste antes de mandar.** Rode o teste oculto contra o estado sem a mudança: ele deve falhar, e pelo motivo certo. Dados de teste não podem colidir com outras regras (um nome com dígitos casa com a busca por CPF; um rótulo genérico pega o campo de outra tela). Nos registros do projeto de origem, os testes da coordenadora erraram mais vezes que as entregas. Na contraprova (desfazer a mudança, recompilar e rodar), confira que o build rodou de verdade: um script que não existe, com a saída descartada, deixa a versão velha no ar, e a contraprova passa por engano. Contraprova que passa é sinal de que o teste não testa; nunca descarte a saída do build.
- **Achado de revisor é hipótese.** Uma revisão adversária (outro modelo, só leitura) acha bem, mas também lista o que o código já trata ou o que não acontece no uso real. Abra cada trecho citado e confirme antes de mandar corrigir; escreva o teste que reproduz o defeito e veja-o falhar. Numa rodada, 3 de 7 achados caíram assim.
- **Código da coordenadora também passa por revisor.** O que você escreveu na integração (rotas, junções, desfazer) não tem revisor por padrão, e é onde aparecem os erros que ninguém procura: um desfazer que apagava filhos que não eram da operação só apareceu numa revisão curta e dirigida ("revise só estas mudanças").
- **Tela se confere olhando.** Teste automatizado não vê botão marcado igual ao desmarcado, cor que escapou do tema nem impressão com controles. Depois de integrar mudança visual, abra no navegador automatizado e tire prints nos tamanhos de entrega (desktop e 375 px), nos temas que existirem e, se houver, na impressão; olhe cada print antes de declarar pronto. Espere o conteúdo carregar e as transições terminarem antes do print: print em branco ou com cor no meio da transição é erro do print, não da entrega. Depois de recompilar, recrie a cópia de teste antes do print, para não fotografar a versão velha.
- **Suíte longa em partes paralelas.** Se a suíte inteira passa de alguns minutos, divida-a em partes independentes, cada uma com sua cópia de teste, porta e pasta temporária, rode-as juntas e some os resultados. Rode **todas** as partes sempre: paralelizar é para ir mais rápido, não para pular teste.
- **Achado de testador exploratório se reproduz antes de corrigir.** Quem testa "como usuário curioso" acerta muito e também conclui errado (olhou a tela cedo demais, o localizador pegou o elemento errado). Reproduza cada achado com um script seu; o que não reproduz vai ao relatório como não confirmado, não vira correção.
- **Medida de tela com folga.** Tamanho renderizado sai fracionado (43,99 px para 44 px): um teste que falha por arredondamento é erro do teste, não da entrega. Confira o valor e dê folga de meio pixel, sem afrouxar o requisito.
- **Todos os arquivos pedidos mudaram?** Antes de rodar testes, confira no `git status` da cópia que cada arquivo do pedido foi tocado. Pedido com dois arquivos (componente e CSS) volta às vezes com um só, e o teste falha por um motivo que parece outro. Do lado do teste: um seletor por rótulo pode casar com outro elemento de mesmo nome (um grupo de botões com `aria-label` igual ao `<label>` da lista); prefira o papel (`getByRole('combobox', …)`). Se o mesmo executor repete o esquecimento, mande um arquivo por pedido: com essa regra, quatro pedidos seguidos saíram certos de primeira.
- **Revisão visual por subagente.** Mande salvar os screenshots dentro do projeto, numa pasta ignorada pelo git (ex.: `.revisao/`), porque o harness pode bloquear leitura fora das pastas da sessão. E não proíba no prompt o próprio ambiente de teste (sandbox, banco descartável) de que o revisor precisa para ver a tela.
- **Conselheiro na revisão final.** Um segundo modelo opinando sobre a onda inteira acha riscos que as revisões item a item não veem, como concorrência entre requisições.

Se a raiz do projeto tiver `PLAN.md` e `STATE.md`, registre o resultado antes de responder:

- em `PLAN.md`, marque cada critério como `ATENDIDO` ou `FALHOU`, com a evidência (comando e saída, ou o que foi aberto e conferido), e as etapas verificadas como `VERIFICADA`;
- acrescente uma entrada ao Diário de `PLAN.md`: o que foi feito, verificado e decidido, e o que ficou para a próxima;
- reescreva `STATE.md` com o estado (`CONCLUÍDO`, ou a próxima ação se algo falhou) e o que não foi verificado.

Se você é um subagente em um protocolo multiagente, não edite esses arquivos: devolva o resultado no relatório.

## Passo 3 — Entregar

A entrega começa pelo resultado, não pelo relato do esforço. Monte a resposta final nesta ordem:

1. **O resultado**: o arquivo ou a resposta, com uma linha de contexto.
2. **As suposições** feitas e o que ficou de fora.
3. **O que não foi verificado**, se houver.
4. **Um próximo passo**, só quando existe um de verdade.
5. **As fontes**, quando o trabalho se apoiou em algo que dá para consultar.

Não recapitule o passo a passo: o progresso já foi mostrado durante o trabalho. Resposta de trabalho é curta; quando fica longa, é por conteúdo útil, não por ressalvas.

## Exemplo

Tarefa: "analise este CSV de vendas e diga quais produtos estão caindo".

- **Verificar**: refaça a soma total e confira dois produtos à mão contra as linhas do CSV.
- **Entregar**: a tabela dos produtos em queda, as suposições sobre "caindo" e período, e a oferta de refazer por volume.