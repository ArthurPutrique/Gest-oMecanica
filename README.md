# ThomasTurbano Mecânica

Sistema local de apresentação e gestão da ThomasTurbano Mecânica. A versão atual
abre diretamente no navegador e guarda os cadastros no próprio navegador, sem precisar
iniciar servidor ou instalar ferramentas ou banco de dados.

> **Importante:** esta é uma aplicação local para uso individual e demonstração. O PIN
> apenas separa visualmente a área do Thomas da página pública; ele não oferece
> autenticação ou proteção adequada para uso empresarial com dados sensíveis.

## Índice

- [Requisitos](#requisitos)
- [Como abrir no Windows](#como-abrir-no-windows)
- [Primeiro acesso à área do Thomas](#primeiro-acesso-à-área-do-thomas)
- [Página pública](#página-pública)
- [Painel da oficina](#painel-da-oficina)
- [Ordens de serviço](#ordens-de-serviço)
- [Estoque](#estoque)
- [Clientes e relatórios](#clientes-e-relatórios)
- [Loja e pedidos](#loja-e-pedidos)
- [Dados locais e cópia de segurança](#dados-locais-e-cópia-de-segurança)
- [Privacidade e limitações](#privacidade-e-limitações)
- [Arquivos do projeto](#arquivos-do-projeto)
- [Solução de problemas](#solução-de-problemas)

## Requisitos

- Windows e um navegador atualizado. Microsoft Edge ou Google Chrome são
  recomendados.
- A pasta do projeto completa, incluindo `index.html`, `style.css`, `script.js`,
  `logo.svg` e a pasta `images`.
- Internet somente para abrir os links externos de WhatsApp e Instagram.

Java, Maven, Docker, WSL e banco de dados **não são requisitos** para abrir a versão
atual no navegador.

## Como abrir no Windows

1. Abra a pasta `GestãoMecanina` no Explorador de Arquivos.
2. Dê dois cliques em `index.html`.
3. Se o Windows perguntar qual aplicativo usar, selecione Microsoft Edge ou Google
   Chrome.

Também é possível abrir pelo PowerShell:

```powershell
Set-Location -LiteralPath 'C:\Users\pe0b9\AppData\Roaming\Microsoft\Windows\Network Shortcuts\WorkShop\[ PROJETOS ]\[ EmAndamento ]\GestãoMecanina'
Start-Process .\index.html
```

A aplicação não precisa de servidor local. Mantenha os arquivos da pasta juntos: o
HTML carrega o CSS, o JavaScript, a logo e as imagens por caminhos relativos.

## Primeiro acesso à área do Thomas

1. Na página pública, clique em **Área do Thomas** no menu superior.
2. No primeiro acesso, crie um PIN de 4 a 8 números e confirme-o.
3. Nos próximos acessos, informe o PIN para abrir o painel.
4. Para retornar à área pública, use **Bloquear painel**.

Se esquecer o PIN, use **Esqueci o PIN local** na janela de acesso e confirme a
redefinição. Isso redefine o PIN neste navegador; não é uma recuperação de conta.
Os dados de OS, estoque e pedidos são mantidos quando o PIN é redefinido.

## Página pública

A página pública é uma apresentação contínua. Role para ver as seções ou use os links
do menu para ir diretamente a:

- Início e apresentação da oficina.
- Nossa história.
- Serviços.
- Galeria da oficina.
- Loja.
- Contato.

Há animações discretas de entrada e interação, além de uma indicação do progresso de
rolagem. As animações respeitam a preferência do sistema por movimento reduzido.

Os arquivos `images/oficina-*.svg` são **ilustrações temporárias**, não fotografias
reais da mecânica. Podem ser trocados por fotos próprias mantendo os nomes e os
caminhos usados no `script.js`. Antes de publicar ou compartilhar a pasta, confira se
as fotos não revelam dados pessoais, placas ou informações de clientes.

## Painel da oficina

O painel é a central de acompanhamento do Thomas e inclui:

- **Na oficina:** quantidade de ordens que ainda não foram concluídas.
- **Precisam de atenção:** ordens atrasadas e ordens aguardando peças, sem contar a
  mesma ordem duas vezes.
- **Entregas de hoje:** ordens abertas cuja data prevista é hoje.
- **Clientes cadastrados:** grupos de clientes derivados das ordens de serviço.
- **Radar da oficina:** atalhos para ordens atrasadas, ordens aguardando peças e
  produtos sem estoque.
- **Checklist diário:** conferência de prazos, peças pendentes e atualização dos
  clientes. O progresso fica salvo neste navegador e reinicia em um novo dia.
- **Agenda de entregas:** próximos prazos organizados pela data, com indicação de
  atraso. Clique em uma linha para abrir a ordem.
- **Serviços concluídos:** gráfico das ordens finalizadas em cada dia da semana atual.
- **Serviços em andamento:** lista resumida; clique no número da OS para abrir seus
  detalhes.
- **Abrir ordem de serviço:** atalho para cadastrar uma OS.
- **Salvar cópia dos dados:** baixa um arquivo JSON com os cadastros da oficina, a
  sacola e o checklist atual.

O resumo e o gráfico são calculados a partir dos cadastros locais. Com a base vazia,
as métricas aparecem como zero até novas ordens, clientes e produtos serem registrados.

## Ordens de serviço

### Criar uma ordem

1. Entre na área do Thomas.
2. Clique em **Nova ordem** ou **Abrir ordem de serviço**.
3. Informe cliente, telefone, veículo, placa, serviço, valor de mão de obra, previsão
   de entrega e mecânico responsável.
4. Se necessário, informe quilometragem e diagnóstico.
5. Selecione produtos do estoque para associá-los à ordem. A quantidade selecionada
   é descontada do estoque quando a OS é criada.
6. Clique em **Criar ordem**.

Os campos obrigatórios e os valores básicos são verificados pelo formulário do
navegador. O diagnóstico e a quilometragem são opcionais no cadastro inicial.

### Abrir e atualizar uma ordem

Na lista **Ordens de serviço**, clique no número da OS. A janela de detalhes reúne:

- Número e status da ordem.
- Nome, telefone e veículo do cliente, incluindo placa e quilometragem.
- Serviço solicitado e diagnóstico inicial.
- Mecânico responsável e data prevista de entrega.
- O que já foi feito e o que ainda falta fazer.
- Observações do mecânico e relatório técnico.
- Produtos associados e valor total da ordem.

Edite os campos e use **Salvar alterações**. A janela também oferece as ações:

- **Em andamento:** retorna a OS para a fila de trabalho.
- **Aguardando a chegada de peças:** sinaliza que o serviço depende de peças.
- **Finalizar serviço:** marca a OS como concluída e registra a data da conclusão.
- **Imprimir relatório:** prepara um relatório da ordem para impressão ou para salvar
  como PDF pelo diálogo de impressão do navegador.

As ordens concluídas aparecem na seção **Finalizadas**. O status também pode ser
conferido no painel e na lista de OS.

## Estoque

Na seção **Estoque**, use **Novo produto** para cadastrar um item com nome, categoria,
unidade, quantidade e preço unitário. Clique em um item existente para ajustar seus
dados ou removê-lo.

Ao associar produtos a uma nova ordem, o estoque é reduzido pela quantidade utilizada.
O sistema verifica se a quantidade ainda está disponível ao salvar a OS. Cadastros de
estoque e loja são independentes: adicionar um item ao catálogo da loja não cria um
produto no estoque.

## Clientes e relatórios

Os clientes são agrupados a partir das ordens de serviço. Quando há telefone, ele é
usado para reunir os atendimentos do mesmo contato; sem telefone, o agrupamento usa o
nome registrado.

Na seção **Clientes**, clique em um cadastro para abrir o relatório com:

- Telefone de contato.
- Quantidade de atendimentos e valor das ordens concluídas.
- Veículos e placas associados.
- Histórico de OS, status e prazo de entrega.
- Diagnóstico, serviços realizados, itens pendentes, observações e relatório técnico.

Use **Imprimir relatório** para imprimir ou salvar o documento como PDF pelo navegador.
Mantenha os telefones consistentes entre as ordens para facilitar o agrupamento.

## Loja e pedidos

Na loja pública:

- Clique na imagem ou no nome de um produto para ver os detalhes.
- A galeria mostra vistas ilustrativas de frente, lateral e detalhe. Essas vistas usam
  a arte disponível e efeitos visuais; não são fotos independentes do produto.
- Use **Comprar** ou **Adicionar à sacola** para montar um pedido demonstrativo.
- Conclua o formulário para registrar o pedido localmente.

O cadastro de pedido **não processa pagamento, não confirma estoque da loja, não
calcula frete e não envia o pedido a um servidor**. Pagamento e entrega devem ser
combinados diretamente com a oficina. Os pedidos recebidos aparecem na loja quando o
Thomas está no painel.

No modo administrativo, é possível adicionar, editar e remover itens do catálogo.
As imagens disponíveis são artes SVG locais; a interface atual não oferece envio de
fotos personalizadas.

## Dados locais e cópia de segurança

Ordens, estoque, catálogo, pedidos, sacola, PIN e checklist ficam no armazenamento do
navegador (`localStorage`). Na prática, isso significa:

- Os dados ficam no navegador e perfil do Windows em que foram cadastrados.
- Os dados não são enviados nem sincronizados com outros computadores.
- Limpar os dados do site/navegador, trocar de perfil ou usar outro navegador pode
  deixar os cadastros inacessíveis.
- Para continuar usando o mesmo armazenamento, abra a mesma pasta e o mesmo arquivo
  `index.html` no mesmo navegador.

### Baixar uma cópia

No painel, clique em **Salvar cópia dos dados**. O navegador baixa um arquivo JSON com
os dados atuais. Guarde-o em um local seguro e, se possível, mantenha uma segunda
cópia em outro dispositivo.

**Atenção:** a interface atual permite exportar a cópia, mas ainda não possui uma
função para importar/restaurar esse arquivo. O JSON não é criptografado; ele pode
conter nomes, telefones, veículos, placas e informações de serviço. Proteja o arquivo
como protegeria qualquer documento com dados de clientes.

## Privacidade e limitações

- O PIN local é uma barreira visual simples, não uma autenticação segura. Uma pessoa
  com acesso ao computador e ao navegador pode inspecionar, alterar ou apagar os dados.
- A aplicação não tem usuários individuais, permissões, servidor, banco remoto,
  sincronização, trilha de auditoria ou recuperação segura de conta.
- Não use este modo para guardar informações sensíveis que exijam proteção,
  disponibilidade garantida ou conformidade empresarial.
- Os relatórios impressos podem incluir dados pessoais; confira a impressora e o
  destino do PDF antes de confirmar.
- Os atalhos para WhatsApp e Instagram abrem serviços externos e precisam de internet.
- A loja registra pedidos para demonstração e atendimento local; não realiza comércio
  eletrônico completo.

## Arquivos do projeto

| Arquivo/pasta | Função |
| --- | --- |
| `index.html` | Estrutura da página pública, painel, formulários e janelas de diálogo. |
| `style.css` | Identidade visual, layout responsivo e animações. |
| `script.js` | Navegação, formulários, regras de OS/estoque, relatórios e armazenamento local. |
| `logo.svg` | Logo local da ThomasTurbano Mecânica. |
| `images/` | Artes dos produtos e ilustrações da oficina. |
| `README.md` | Este guia de abertura, uso e limitações da aplicação. |
| `.gitignore` | Regras para ignorar arquivos locais e de compilação no controle de versão. |

A aplicação no navegador utiliza os arquivos listados acima e seus recursos locais.
Os arquivos de backend Java, Docker e compilação de versões anteriores foram
removidos; não é necessário procurá-los ou executá-los.

## Solução de problemas

### A página abre sem estilo ou sem imagens

Confira se `style.css`, `script.js`, `logo.svg` e a pasta `images` permanecem no mesmo
diretório/estrutura do projeto. Evite copiar apenas o `index.html`.

### O painel não guarda os cadastros

Confirme que está usando o mesmo navegador, perfil do Windows e arquivo `index.html`.
Verifique também as configurações de privacidade/armazenamento do navegador. Não use
uma janela anônima para os cadastros que deseja manter.

### O navegador informa que não foi possível salvar

O armazenamento local pode estar cheio ou bloqueado. Exporte uma cópia se a função
estiver disponível, confira o espaço/configurações do navegador e evite limpar os
dados do site antes de preservar os registros.

### WhatsApp ou Instagram não abre

Esses links exigem internet e podem pedir que o navegador abra o aplicativo ou site
correspondente. O restante da aplicação continua local.

### O PIN foi esquecido

Na tela de acesso, use **Esqueci o PIN local** e confirme a redefinição neste navegador.
Os cadastros permanecem, mas o PIN anterior não pode ser recuperado.
