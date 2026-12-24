// Remove apenas registros iniciais conhecidos, sem apagar ordens criadas pelo cliente.
const ordensDemonstracao = [
  ["OS-0248", "FTR-4A21", "Revisão completa", 850],
  ["OS-0247", "GKU-8B17", "Troca de óleo", 420],
  ["OS-0246", "DPM-2C63", "Freios e pastilhas", 690],
  ["OS-0245", "RTA-7D08", "Diagnóstico do motor", 280]
];

const CHAVE_BANCO_LOCAL = "thomasturbano-banco-local-v1";
const CHAVE_PIN_LOCAL = "thomasturbano-pin-local-v1";
const produtosLojaPadrao = [
  { id: "loja-camiseta", nome: "Camiseta da oficina", detalhe: "Algodão · estampa exclusiva", imagem: "images/camiseta.svg", valor: 79.90 },
  { id: "loja-caneca", nome: "Caneca ThomasTurbano", detalhe: "Cerâmica · 325 ml", imagem: "images/caneca.svg", valor: 39.90 },
  { id: "loja-chaveiro", nome: "Chaveiro de oficina", detalhe: "Metal resistente · logo gravado", imagem: "images/chaveiro.svg", valor: 19.90 },
  { id: "loja-carteira", nome: "Carteira mecânica", detalhe: "Couro sintético · edição especial", imagem: "images/carteira.svg", valor: 59.90 },
  { id: "loja-bone", nome: "Boné ThomasTurbano", detalhe: "Ajustável · bordado frontal", imagem: "images/bone.svg", valor: 49.90 },
  { id: "loja-adesivos", nome: "Kit de adesivos", detalhe: "Kit com 4 adesivos da mecânica", imagem: "images/adesivos.svg", valor: 14.90 },
  { id: "loja-chaves", nome: "Jogo de chaves combinadas", detalhe: "8 peças · aço cromo-vanádio · para oficina", imagem: "images/chave-combinada.svg", valor: 129.90 },
  { id: "loja-soquetes", nome: "Jogo de soquetes", detalhe: "Estojo com soquetes e catraca 1/2 polegada", imagem: "images/jogo-soquetes.svg", valor: 189.90 },
  { id: "loja-catraca", nome: "Chave de catraca profissional", detalhe: "Encaixe 1/2 polegada · cabo ergonômico", imagem: "images/chave-catraca.svg", valor: 89.90 },
  { id: "loja-lanterna", nome: "Lanterna de inspeção LED", detalhe: "Luz articulada para inspeção automotiva", imagem: "images/lanterna-inspecao.svg", valor: 74.90 }
];

let produtosLoja = [];
let pedidosLoja = [];
let bancoLocal = null;

const nomesPaginas = {
  painel: { titulo: "Olá, Thomas", descricao: "Aqui está o resumo da sua oficina hoje.", migalha: "VISÃO GERAL" },
  ordens: { titulo: "Ordens de serviço", descricao: "Acompanhe e organize os serviços da oficina.", migalha: "ORDENS DE SERVIÇO" },
  finalizadas: { titulo: "Ordens finalizadas", descricao: "Histórico dos serviços concluídos com os dados de cada ordem.", migalha: "FINALIZADAS" },
  clientes: { titulo: "Seus clientes", descricao: "Clientes atendidos pelas ordens de serviço.", migalha: "CLIENTES" },
  estoque: { titulo: "Estoque de peças", descricao: "Cadastre produtos e atualize as quantidades disponíveis.", migalha: "ESTOQUE" },
  loja: { titulo: "Loja da mecânica", descricao: "Produtos exclusivos com a marca ThomasTurbano.", migalha: "LOJA" },
  contato: { titulo: "Fale com a oficina", descricao: "Entre em contato com a ThomasTurbano Mecânica.", migalha: "CONTATO" }
};

let paginaAtual = "loja";
let avisoTemporizador;
let produtosComanda = [];
let administradorAtual = null;
let paginaDepoisDoPin = "painel";
let ordemSelecionadaId = "";
let clientesAtuais = [];
let clienteRelatorioSelecionado = null;
let produtoDetalheId = "";

function novoIdentificadorLocal() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function bytesParaHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexParaBytes(hex) {
  return new Uint8Array(hex.match(/.{2}/g).map((parte) => Number.parseInt(parte, 16)));
}

async function derivarHashPin(pin, salt) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error("Este navegador não oferece suporte ao PIN local. Abra o arquivo no Edge ou Chrome atualizado.");
  }
  const chave = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await window.crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: hexParaBytes(salt),
    iterations: 120000,
    hash: "SHA-256"
  }, chave, 256);
  return bytesParaHex(new Uint8Array(bits));
}

async function salvarPinLocal(pin) {
  const sal = new Uint8Array(16);
  window.crypto.getRandomValues(sal);
  const salHex = bytesParaHex(sal);
  const hash = await derivarHashPin(pin, salHex);
  localStorage.setItem(CHAVE_PIN_LOCAL, JSON.stringify({ sal: salHex, hash }));
}

async function validarPinLocal(pin) {
  const salvo = localStorage.getItem(CHAVE_PIN_LOCAL);
  if (!salvo) return false;
  const credencial = JSON.parse(salvo);
  if (typeof credencial.sal !== "string" || typeof credencial.hash !== "string") {
    throw new Error("O PIN local está inválido. Use “Esqueci o PIN local” para configurá-lo novamente.");
  }
  return (await derivarHashPin(pin, credencial.sal)) === credencial.hash;
}

function abrirAcessoThomas(destino) {
  paginaDepoisDoPin = destino || "painel";
  const primeiroAcesso = !localStorage.getItem(CHAVE_PIN_LOCAL);
  const confirmar = document.querySelector("#campo-confirmar-pin");
  const campoConfirmacao = document.querySelector("#confirmar-pin-thomas");
  confirmar.classList.toggle("escondido", !primeiroAcesso);
  campoConfirmacao.required = primeiroAcesso;
  document.querySelector("#titulo-acesso-thomas").textContent = primeiroAcesso
    ? "Crie o PIN do Thomas"
    : "Entrar na oficina";
  document.querySelector("#descricao-acesso-thomas").textContent = primeiroAcesso
    ? "Defina um PIN de 4 a 8 números. Ele separa o painel do Thomas da área de cliente neste navegador."
    : "Digite o PIN local para abrir o painel da oficina.";
  document.querySelector("#botao-confirmar-acesso").innerHTML = primeiroAcesso
    ? "Criar PIN e entrar <span>→</span>"
    : "Entrar no painel <span>→</span>";
  document.querySelector("#redefinir-pin").classList.toggle("escondido", primeiroAcesso);
  document.querySelector("#erro-acesso-thomas").textContent = "";
  document.querySelector("#formulario-acesso-thomas").reset();
  const dialogo = document.querySelector("#modal-acesso-thomas");
  if (!dialogo.open) dialogo.showModal();
  document.querySelector("#pin-thomas").focus();
}

function entrarComoCliente() {
  administradorAtual = null;
  paginaAtual = "loja";
  document.querySelector("#modal-acesso-thomas").close();
  renderizarPagina();
}

function finalizarSessaoThomas() {
  administradorAtual = null;
  paginaAtual = "loja";
  carregarCatalogoLoja();
  renderizarPagina();
  mostrarAviso("Painel do Thomas bloqueado.");
}

function salvarBancoLocal(alteracoes) {
  const dados = Object.assign({
    ordens: bancoLocal ? bancoLocal.ordens : [],
    estoque: bancoLocal ? bancoLocal.estoque : [],
    produtosLoja: bancoLocal ? bancoLocal.produtosLoja : produtosLojaPadrao,
    pedidosLoja: bancoLocal ? bancoLocal.pedidosLoja : []
  }, alteracoes || {});

  try {
    localStorage.setItem(CHAVE_BANCO_LOCAL, JSON.stringify(dados));
  } catch (erro) {
    console.error("Não foi possível salvar os dados neste navegador.", erro);
    throw new Error("O navegador não conseguiu salvar os dados. Libere espaço e tente novamente.");
  }

  bancoLocal = dados;
  ordens = dados.ordens;
  estoque = dados.estoque;
  produtosLoja = dados.produtosLoja;
  pedidosLoja = dados.pedidosLoja;
}

function carregarProdutosLojaSalvos() {
  const salvos = localStorage.getItem("thomasturbano-produtos-loja");
  if (!salvos) return produtosLojaPadrao.map((produto) => ({ ...produto }));
  const dados = JSON.parse(salvos);
  const produtoValido = (produto) => produto && typeof produto.id === "string"
    && typeof produto.nome === "string" && typeof produto.detalhe === "string"
    && typeof produto.imagem === "string" && Number.isFinite(Number(produto.valor))
    && Number(produto.valor) > 0;
  if (!Array.isArray(dados) || !dados.every(produtoValido)) {
    throw new Error("O catálogo local está inválido; os dados não foram substituídos.");
  }
  return dados;
}

function iniciarBancoLocal() {
  const salvo = localStorage.getItem(CHAVE_BANCO_LOCAL);
  if (salvo) {
    const dados = JSON.parse(salvo);
    if (!dados || !Array.isArray(dados.ordens) || !Array.isArray(dados.estoque)
        || !Array.isArray(dados.produtosLoja) || !Array.isArray(dados.pedidosLoja)) {
      throw new Error("Os dados locais estão inválidos; não foram substituídos.");
    }
    salvarBancoLocal({
      ordens: dados.ordens.map(normalizarOrdem),
      estoque: dados.estoque,
      produtosLoja: dados.produtosLoja,
      pedidosLoja: dados.pedidosLoja
    });
    return;
  }

  salvarBancoLocal({
    ordens: lerOrdens().map(normalizarOrdem),
    estoque: lerEstoque(),
    produtosLoja: carregarProdutosLojaSalvos(),
    pedidosLoja: []
  });
}

function normalizarOrdem(ordem) {
  return {
    ...ordem,
    valor: Number(ordem.valor),
    produtos: (ordem.produtos || []).map((produto) => ({
      id: produto.produtoId || produto.id,
      nome: produto.nomeProduto || produto.nome,
      unidade: produto.unidade || "unidade",
      quantidade: Number(produto.quantidade),
      valorUnitario: Number(produto.valorUnitario)
    }))
  };
}

function carregarCatalogoLoja() {
  produtosLoja = bancoLocal.produtosLoja;
  const sacolaValida = sacolaLoja.filter((item) => produtosLoja.some((produto) => produto.id === item.id));
  if (sacolaValida.length !== sacolaLoja.length) {
    sacolaLoja = sacolaValida;
    salvarSacola();
  }
}

function carregarPedidosLoja() {
  pedidosLoja = bancoLocal.pedidosLoja;
}

function carregarDadosAdministrativos() {
  ordens = bancoLocal.ordens.map(normalizarOrdem);
  estoque = bancoLocal.estoque;
}

function proximoNumero(registros, prefixo) {
  const maiorNumero = registros.reduce((maior, registro) => {
    const correspondencia = String(registro.numero || "").match(new RegExp(`^${prefixo}-(\\d+)$`));
    return correspondencia ? Math.max(maior, Number(correspondencia[1])) : maior;
  }, 0);
  return `${prefixo}-${String(maiorNumero + 1).padStart(4, "0")}`;
}

function criarOrdemLocal(dadosOrdem) {
  const itens = dadosOrdem.produtos.map((item) => {
    const produto = estoque.find((registro) => registro.id === item.produtoId);
    if (!produto || item.quantidade > produto.quantidade) {
      throw new Error("O estoque mudou. Revise os produtos selecionados para a comanda.");
    }
    return {
      produtoId: produto.id,
      nomeProduto: produto.nome,
      unidade: produto.unidade,
      quantidade: item.quantidade,
      valorUnitario: Number(produto.valor)
    };
  });
  const novaOrdem = {
    ...dadosOrdem,
    id: novoIdentificadorLocal(),
    numero: proximoNumero(ordens, "OS"),
    status: "Em andamento",
    finalizadaEm: null,
    criadaEm: new Date().toISOString(),
    produtos: itens
  };
  const estoqueAtualizado = estoque.map((produto) => {
    const item = itens.find((registro) => registro.produtoId === produto.id);
    return item ? { ...produto, quantidade: produto.quantidade - item.quantidade } : produto;
  });
  salvarBancoLocal({ ordens: [novaOrdem, ...ordens], estoque: estoqueAtualizado });
  return novaOrdem;
}

function finalizarOrdemLocal(id) {
  const ordem = ordens.find((registro) => registro.id === id);
  if (!ordem || ordem.status === "Concluído") throw new Error("Esta ordem já foi finalizada ou não existe.");
  const finalizada = { ...ordem, status: "Concluído", finalizadaEm: new Date().toISOString().slice(0, 10) };
  salvarBancoLocal({ ordens: ordens.map((registro) => registro.id === id ? finalizada : registro) });
  return finalizada;
}

function salvarProdutoEstoqueLocal(id, dadosProduto) {
  const produto = { ...dadosProduto, id: id || novoIdentificadorLocal() };
  const produtos = id
    ? estoque.map((registro) => registro.id === id ? produto : registro)
    : [...estoque, produto];
  if (id && !estoque.some((registro) => registro.id === id)) throw new Error("O produto do estoque não foi encontrado.");
  salvarBancoLocal({ estoque: produtos });
  return produto;
}

function removerProdutoEstoqueLocal(id) {
  if (!estoque.some((produto) => produto.id === id)) throw new Error("O produto do estoque não foi encontrado.");
  salvarBancoLocal({ estoque: estoque.filter((produto) => produto.id !== id) });
}

function salvarProdutoLojaLocal(id, dadosProduto) {
  const produto = { ...dadosProduto, id: id || novoIdentificadorLocal() };
  const produtos = id
    ? produtosLoja.map((registro) => registro.id === id ? produto : registro)
    : [...produtosLoja, produto];
  if (id && !produtosLoja.some((registro) => registro.id === id)) throw new Error("O produto da loja não foi encontrado.");
  salvarBancoLocal({ produtosLoja: produtos });
  return produto;
}

function removerProdutoLojaLocal(id) {
  if (!produtosLoja.some((produto) => produto.id === id)) throw new Error("O produto da loja não foi encontrado.");
  salvarBancoLocal({ produtosLoja: produtosLoja.filter((produto) => produto.id !== id) });
}

function registrarPedidoLojaLocal(pedido) {
  const itens = pedido.produtos.map((item) => {
    const produto = produtosLoja.find((registro) => registro.id === item.produtoId);
    if (!produto || !Number.isInteger(item.quantidade) || item.quantidade < 1) {
      throw new Error("Um produto do pedido não está mais disponível.");
    }
    return {
      produtoId: produto.id,
      nomeProduto: produto.nome,
      quantidade: item.quantidade,
      valorUnitario: Number(produto.valor)
    };
  });
  const pedidoCriado = {
    id: novoIdentificadorLocal(),
    numero: proximoNumero(pedidosLoja, "PED"),
    cliente: pedido.cliente,
    whatsapp: pedido.whatsapp,
    criadoEm: new Date().toISOString().slice(0, 10),
    valor: itens.reduce((total, item) => total + item.quantidade * item.valorUnitario, 0),
    produtos: itens
  };
  salvarBancoLocal({ pedidosLoja: [pedidoCriado, ...pedidosLoja] });
  return pedidoCriado;
}

// Os registros iniciais antigos são removidos uma única vez; os cadastros do cliente permanecem.
function lerOrdens() {
  try {
    const registros = localStorage.getItem("thomasturbano-ordens");
    if (!registros) return [];
    const dados = JSON.parse(registros);
    const produtoValido = (produto) => produto && typeof produto.id === "string"
      && typeof produto.nome === "string" && Number.isInteger(produto.quantidade)
      && produto.quantidade > 0 && Number.isFinite(Number(produto.valorUnitario))
      && Number(produto.valorUnitario) >= 0;
    const ordemValida = (ordem) => ordem && typeof ordem === "object"
      && ["numero", "cliente", "veiculo", "placa", "servico", "status", "entrega"].every((campo) => typeof ordem[campo] === "string")
      && Number.isFinite(Number(ordem.valor)) && Number(ordem.valor) >= 0
      && (ordem.finalizadaEm === undefined || typeof ordem.finalizadaEm === "string")
      && (ordem.produtos === undefined || (Array.isArray(ordem.produtos) && ordem.produtos.every(produtoValido)));
    if (!Array.isArray(dados) || !dados.every(ordemValida)) throw new Error("Formato de ordens inválido.");
    const ordensDoCliente = dados.filter((ordem) => !ordensDemonstracao.some(([numero, placa, servico, valor]) =>
      ordem.numero === numero && ordem.placa === placa && ordem.servico === servico && Number(ordem.valor) === valor));
    if (ordensDoCliente.length !== dados.length) {
      try {
        localStorage.setItem("thomasturbano-ordens", JSON.stringify(ordensDoCliente));
      } catch (erro) {
        console.error("Não foi possível remover permanentemente as ordens demonstrativas.", erro);
        mostrarAviso("Os registros demonstrativos foram ocultados, mas não puderam ser removidos do navegador.");
      }
    }
    return ordensDoCliente;
  } catch (erro) {
    console.error("Não foi possível carregar as ordens salvas.", erro);
    mostrarAviso("Não foi possível carregar os dados salvos.");
    return [];
  }
}

let ordens = [];

function lerEstoque() {
  try {
    const registros = localStorage.getItem("thomasturbano-estoque");
    if (!registros) return [];
    const dados = JSON.parse(registros);
    const produtoValido = (produto) => produto && typeof produto.id === "string"
      && typeof produto.nome === "string" && typeof produto.categoria === "string"
      && typeof produto.unidade === "string" && Number.isInteger(produto.quantidade)
      && produto.quantidade >= 0 && Number.isFinite(Number(produto.valor))
      && Number(produto.valor) >= 0;
    if (!Array.isArray(dados) || !dados.every(produtoValido)) throw new Error("Formato do estoque inválido.");
    return dados;
  } catch (erro) {
    console.error("Não foi possível carregar o estoque salvo.", erro);
    mostrarAviso("Não foi possível carregar o estoque salvo.");
    return [];
  }
}

let estoque = [];

function lerSacola() {
  try {
    const registros = localStorage.getItem("thomasturbano-sacola");
    if (!registros) return [];
    const dados = JSON.parse(registros);
    if (!Array.isArray(dados) || !dados.every((item) => item && typeof item.id === "string"
      && Number.isInteger(item.quantidade) && item.quantidade > 0)) throw new Error("Formato da sacola inválido.");
    return dados;
  } catch (erro) {
    console.error("Não foi possível carregar a sacola.", erro);
    mostrarAviso("Não foi possível carregar a sacola da loja.");
    return [];
  }
}

let sacolaLoja = lerSacola();

// Escapa valores antes de inseri-los em templates HTML para evitar interpretar texto como marcação.
function escaparHtml(valor) {
  return String(valor).replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[caractere]);
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function valorTotalOrdem(ordem) {
  const valorProdutos = (ordem.produtos || []).reduce((total, produto) =>
    total + Number(produto.valorUnitario) * produto.quantidade, 0);
  return Number(ordem.valor || 0) + valorProdutos;
}

function formatarData(valor) {
  if (!valor) return "—";
  const [ano, mes, dia] = valor.split("-");
  return `${dia}/${mes}/${ano}`;
}

function iniciais(nome) {
  return nome.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join("").toUpperCase();
}

function classeStatus(status) {
  if (status === "Concluído") return "status-concluido";
  if (status === "Aguardando peças") return "status-aguardando";
  return "status-andamento";
}

function mostrarAviso(mensagem) {
  const aviso = document.querySelector("#aviso");
  aviso.textContent = mensagem;
  aviso.classList.add("visivel");
  window.clearTimeout(avisoTemporizador);
  avisoTemporizador = window.setTimeout(() => aviso.classList.remove("visivel"), 3000);
}

function salvarSacola() {
  try {
    localStorage.setItem("thomasturbano-sacola", JSON.stringify(sacolaLoja));
    return true;
  } catch (erro) {
    console.error("Não foi possível salvar a sacola.", erro);
    mostrarAviso("Falha ao salvar a sacola da loja.");
    return false;
  }
}

function renderizarProdutosComanda() {
  const lista = document.querySelector("#lista-produtos-comanda");
  if (!produtosComanda.length) {
    lista.innerHTML = '<p class="texto-sem-produtos">Nenhum produto adicionado à comanda.</p>';
    return;
  }
  lista.innerHTML = produtosComanda.map((item) => {
    const produto = estoque.find((registro) => registro.id === item.id);
    if (!produto) return "";
    return `<div class="item-comanda">
      <div class="item-comanda-dados"><strong>${escaparHtml(produto.nome)}</strong><small>${formatarMoeda(produto.valor)} cada · ${produto.quantidade} disponível</small></div>
      <div class="item-comanda-acoes">
        <button type="button" data-ajustar-comanda="${escaparHtml(item.id)}" data-variacao="-1" aria-label="Diminuir quantidade">−</button>
        <span>${item.quantidade}</span>
        <button type="button" data-ajustar-comanda="${escaparHtml(item.id)}" data-variacao="1" aria-label="Aumentar quantidade">＋</button>
        <button type="button" class="remover-item" data-remover-comanda="${escaparHtml(item.id)}" aria-label="Remover ${escaparHtml(produto.nome)} da comanda">×</button>
      </div>
      <strong class="item-comanda-subtotal">${formatarMoeda(produto.valor * item.quantidade)}</strong>
    </div>`;
  }).join("");
}

function atualizarOpcoesProdutos() {
  const seletor = document.querySelector("#produto-para-comanda");
  const disponiveis = estoque.filter((produto) => produto.quantidade > 0);
  seletor.innerHTML = disponiveis.length
    ? `<option value="">Selecione um produto do estoque</option>${disponiveis.map((produto) => `<option value="${escaparHtml(produto.id)}">${escaparHtml(produto.nome)} · ${produto.quantidade} disponível · ${formatarMoeda(produto.valor)}</option>`).join("")}`
    : '<option value="">Cadastre produtos com estoque disponível</option>';
}

function renderizarEstoque() {
  const conteudo = document.querySelector("#conteudo-pagina");
  conteudo.innerHTML = `<section class="cartao tela-lista">
    <div class="cabecalho-cartao"><div><h2>Produtos cadastrados</h2><p>${estoque.length} produto(s) no estoque. Selecione um item para ajustar quantidade ou removê-lo.</p></div><button class="botao-primario" type="button" id="botao-novo-produto"><span>＋</span> Novo produto</button></div>
    ${estoque.length ? `<div class="lista-estoque">${estoque.map((produto) => `<button class="cartao-peca botao-cartao-peca" type="button" data-abrir-produto="${escaparHtml(produto.id)}">
      <div><strong>${escaparHtml(produto.nome)}</strong><small>${escaparHtml(produto.categoria)} · ${formatarMoeda(produto.valor)} / ${escaparHtml(produto.unidade)}</small>
      <div class="estoque-contagem">Disponível: <b>${produto.quantidade} ${escaparHtml(produto.unidade)}</b></div></div>
      <span class="etiqueta-status ${produto.quantidade ? "status-concluido" : "status-aguardando"}">${produto.quantidade ? "Em estoque" : "Sem estoque"}</span>
      <span class="dica-edicao">Clique para ajustar quantidade</span>
    </button>`).join("")}</div>` : '<div class="vazio vazio-estoque">Seu estoque está vazio. Use <strong>Novo produto</strong> para cadastrar o primeiro item.</div>'}
  </section>`;
}

function renderizarLoja() {
  const conteudo = document.querySelector("#conteudo-pagina");
  const quantidadeSacola = sacolaLoja.reduce((total, item) => total + item.quantidade, 0);
  const valorSacola = sacolaLoja.reduce((total, item) => {
    const produto = produtosLoja.find((registro) => registro.id === item.id);
    return total + (produto ? produto.valor * item.quantidade : 0);
  }, 0);

  const apresentacaoPublica = administradorAtual ? "" : `
    <section class="hero-oficina" id="inicio">
      <img class="hero-oficina-imagem" src="images/oficina-hero.svg" alt="Ilustração de uma oficina automotiva iluminada">
      <div class="hero-oficina-conteudo" data-revelar>
        <span class="selo-publico">THOMASTURBANO · MECÂNICA AUTOMOTIVA</span>
        <h2>Cuidado de verdade para tudo que te move.</h2>
        <p>Manutenção, atenção aos detalhes e conversa transparente para você seguir tranquilo pela estrada.</p>
        <a class="botao-hero" href="#servicos">Conheça nosso trabalho <span>↓</span></a>
      </div>
      <div class="hero-legenda"><span>OFICINA · CUIDADO · CONFIANÇA</span><span>ROLE PARA CONHECER <b>↓</b></span></div>
    </section>
    <section class="historia-publica" id="nossa-historia">
      <div class="historia-imagem" data-revelar><img src="images/oficina-equipe.svg" alt="Ilustração da equipe trabalhando em um veículo"><span>PAIXÃO POR CUIDAR DE CADA DETALHE</span></div>
      <div class="historia-texto" data-revelar>
        <span class="selo-publico">NOSSA HISTÓRIA</span>
        <h2>Uma oficina feita de trabalho bem-feito e boas conversas.</h2>
        <p>A ThomasTurbano nasceu da vontade de cuidar dos carros com atenção e respeito por quem confia neles. Aqui, cada serviço começa ouvindo você e explicando com clareza o que seu veículo precisa.</p>
        <p>Acreditamos que manutenção de qualidade também é transparência: acompanhar o serviço, entender as etapas e saber o que vem depois.</p>
        <a class="link-publico" href="#contato">Vamos conversar <span>↗</span></a>
      </div>
    </section>
    <section class="servicos-publicos" id="servicos">
      <div class="titulo-secao-publica" data-revelar><span class="selo-publico">COMO PODEMOS AJUDAR</span><h2>Seu carro em boas mãos.</h2><p>Atendimento próximo para manter tudo funcionando como deve.</p></div>
      <div class="grade-servicos-publicos">
        <article class="cartao-servico-publico" data-revelar><span>01</span><div class="icone-servico-publico">◉</div><h3>Revisão e prevenção</h3><p>Cuidados periódicos para identificar desgastes e ajudar a evitar surpresas pelo caminho.</p></article>
        <article class="cartao-servico-publico" data-revelar><span>02</span><div class="icone-servico-publico">⌁</div><h3>Diagnóstico automotivo</h3><p>Avaliação do veículo com explicação das causas e das próximas etapas recomendadas.</p></article>
        <article class="cartao-servico-publico" data-revelar><span>03</span><div class="icone-servico-publico">⚙</div><h3>Freios e manutenção</h3><p>Serviços de manutenção para cuidar do desempenho e da segurança do seu veículo.</p></article>
      </div>
    </section>
    <section class="galeria-publica" id="oficina">
      <div class="titulo-secao-publica" data-revelar><span class="selo-publico">UM POUCO DO NOSSO DIA A DIA</span><h2>Nos conheça melhor.</h2><p>Ilustrações temporárias da oficina. Depois, você pode trocar por fotos reais da equipe e do espaço.</p></div>
      <div class="grade-galeria-publica">
        <figure data-revelar><img src="images/oficina-box.svg" alt="Ilustração de um box de manutenção automotiva"><figcaption>Um espaço preparado para cuidar do seu carro.</figcaption></figure>
        <figure data-revelar><img src="images/oficina-diagnostico.svg" alt="Ilustração de uma avaliação mecânica"><figcaption>Atenção aos detalhes em cada avaliação.</figcaption></figure>
        <figure data-revelar><img src="images/oficina-equipe.svg" alt="Ilustração de um mecânico trabalhando"><figcaption>Trabalho cuidadoso, do começo ao fim.</figcaption></figure>
      </div>
    </section>
    <section class="manifesto-publico" data-revelar><span>NA ESTRADA, VOCÊ NÃO ESTÁ SOZINHO.</span><p>Conte com a gente para entender o que seu veículo precisa.</p><a href="#contato">Fale com a oficina <b>↗</b></a></section>`;

  conteudo.innerHTML = `${apresentacaoPublica}<section class="vitrine" id="loja">
    <div class="faixa-loja"><div><span class="migalha">COLEÇÃO EXCLUSIVA</span><h2>Vista a paixão pela mecânica.</h2><p>Produtos ThomasTurbano para quem vive a estrada.</p></div><img src="logo.svg" alt="" width="68" height="68"></div>
    <div class="loja-layout"><div class="grade-loja">${produtosLoja.map((produto) => `<article class="produto-loja" data-revelar>
      <button class="imagem-produto botao-imagem-produto" type="button" data-abrir-detalhes-produto="${escaparHtml(produto.id)}" aria-label="Ver detalhes de ${escaparHtml(produto.nome)}"><img class="arte-produto" src="${escaparHtml(produto.imagem)}" alt="${escaparHtml(produto.nome)}"></button>
      <div class="produto-loja-info"><small>THOMASTURBANO · OFICIAL</small><h3><button class="titulo-clicavel-produto" type="button" data-abrir-detalhes-produto="${escaparHtml(produto.id)}">${escaparHtml(produto.nome)}</button></h3><p>${escaparHtml(produto.detalhe)}</p>
        <div class="produto-loja-rodape"><strong>${formatarMoeda(produto.valor)}</strong><button class="botao-primario" type="button" data-adicionar-loja="${escaparHtml(produto.id)}">＋ Comprar</button></div>
        ${administradorAtual ? `<button class="link-leve editar-produto-loja" type="button" data-editar-produto-loja="${escaparHtml(produto.id)}">Editar produto</button>` : ""}
      </div>
    </article>`).join("")}</div>
    <aside class="cartao sacola-loja"><div class="cabecalho-cartao"><div><h2>Sua sacola <span class="contador-sacola">${quantidadeSacola}</span></h2><p>Produtos selecionados</p></div><span class="metrica-icone">◇</span></div>
      <div class="itens-sacola">${sacolaLoja.length ? sacolaLoja.map((item) => { const produto = produtosLoja.find((registro) => registro.id === item.id); return produto ? `<div class="item-sacola"><div><strong>${escaparHtml(produto.nome)}</strong><small>${item.quantidade} × ${formatarMoeda(produto.valor)}</small></div><div class="acoes-sacola"><button type="button" data-diminuir-sacola="${produto.id}" aria-label="Diminuir ${escaparHtml(produto.nome)}">−</button><button type="button" data-remover-sacola="${produto.id}" aria-label="Remover ${escaparHtml(produto.nome)} da sacola">×</button></div></div>` : ""; }).join("") : '<p class="texto-sem-produtos sacola-vazia">Sua sacola está vazia.</p>'}</div>
      <div class="total-sacola"><span>Total</span><strong>${formatarMoeda(valorSacola)}</strong></div>
      <button class="botao-primario botao-finalizar-compra" type="button" id="botao-finalizar-compra" ${quantidadeSacola ? "" : "disabled"}>Finalizar pedido <span>→</span></button>
      <small class="nota-loja">Pedido demonstrativo. Pagamento e entrega são combinados diretamente com a oficina.</small>
    </aside></div>
    ${administradorAtual ? `<section class="cartao pedidos-loja">
      <div class="cabecalho-cartao"><div><h2>Pedidos recebidos</h2><p>${pedidosLoja.length} pedido(s) para atendimento</p></div></div>
      <div class="lista-pedidos-loja">${pedidosLoja.length ? pedidosLoja.map((pedido) => {
        const produtos = pedido.produtos.map((item) =>
          `${item.quantidade} × ${item.nomeProduto} (${formatarMoeda(item.valorUnitario)})`).join(", ");
        const telefone = pedido.whatsapp.replace(/\D/g, "");
        const whatsapp = telefone.startsWith("55") ? telefone : `55${telefone}`;
        const mensagem = encodeURIComponent(`Olá! Estou entrando em contato sobre o pedido ${pedido.numero} da ThomasTurbano.`);
        return `<article class="pedido-loja">
          <div><strong>${escaparHtml(pedido.numero)} · ${escaparHtml(pedido.cliente)}</strong>
            <small>${formatarData(pedido.criadoEm)} · ${escaparHtml(pedido.whatsapp)}</small>
            <p>${escaparHtml(produtos)}</p>
          </div>
          <div class="pedido-loja-acoes"><strong>${formatarMoeda(pedido.valor)}</strong>
            <a class="link-leve" href="https://wa.me/${encodeURIComponent(whatsapp)}?text=${mensagem}" target="_blank" rel="noopener noreferrer">Atender no WhatsApp →</a>
          </div>
        </article>`;
      }).join("") : '<p class="vazio">Os pedidos da loja aparecerão aqui.</p>'}</div>
    </section>` : ""}
  </section>
  ${administradorAtual ? "" : `<section class="contato-publico" id="contato">
    <div><span class="selo-publico">FALE COM A GENTE</span><h2>Seu próximo caminho começa com uma conversa.</h2><p>Quer tirar uma dúvida ou marcar uma avaliação? Estamos por aqui.</p></div>
    <div class="acoes-contato-publico"><a class="botao-hero" href="https://wa.me/5551933809175" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp <span>↗</span></a><a href="https://www.instagram.com/Bertolo7_tkd/" target="_blank" rel="noopener noreferrer">@Bertolo7_tkd <span>↗</span></a></div>
    <small>Os links externos precisam de internet. Seus dados locais não são enviados pelo sistema.</small>
  </section><footer class="rodape-publico"><span>THOMASTURBANO MECÂNICA</span><span>FEITO COM CUIDADO, PARA QUEM AMA A ESTRADA.</span></footer>`}`;
  if (!administradorAtual) prepararRevelacoes();
}

let observadorRevelacao = null;

function prepararRevelacoes() {
  if (observadorRevelacao) observadorRevelacao.disconnect();
  const elementos = document.querySelectorAll("[data-revelar]");
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  observadorRevelacao = new IntersectionObserver((entradas, observador) => {
    entradas.forEach((entrada) => {
      if (!entrada.isIntersecting) return;
      entrada.target.classList.add("revelacao-visivel");
      observador.unobserve(entrada.target);
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -24px 0px" });
  elementos.forEach((elemento) => {
    elemento.classList.add("revelacao-pendente");
    observadorRevelacao.observe(elemento);
  });
}

function renderizarContato() {
  document.querySelector("#conteudo-pagina").innerHTML = `<section class="cartao contato-pagina">
    <div class="contato-destaque">
      <div class="contato-destaque-texto"><span class="contato-selo">THOMASTURBANO · MECÂNICA</span><h2>Seu próximo caminho começa com uma boa conversa.</h2><p>Estamos prontos para ajudar com serviços, dúvidas e produtos da oficina.</p>
        <a class="botao-contato-principal" href="https://wa.me/5551933809175" target="_blank" rel="noopener noreferrer">Conversar pelo WhatsApp <span>↗</span></a>
      </div>
      <img src="logo.svg" alt="Logo da ThomasTurbano Mecânica" width="92" height="92">
    </div>
    <div class="contato-introducao"><span>FALE COM A GENTE</span><p>Escolha o canal que preferir. Respondemos assim que possível.</p></div>
    <div class="cartoes-contato">
      <a class="cartao-contato" href="https://wa.me/5551933809175" target="_blank" rel="noopener noreferrer">
        <span class="icone-contato icone-whatsapp">◉</span><span><small>ATENDIMENTO DIRETO</small><strong>+55 (51) 9338-09175</strong><em>Iniciar conversa no WhatsApp <b>↗</b></em></span>
      </a>
      <a class="cartao-contato" href="https://www.instagram.com/Bertolo7_tkd/" target="_blank" rel="noopener noreferrer">
        <span class="icone-contato icone-instagram">◎</span><span><small>ACOMPANHE A OFICINA</small><strong>@Bertolo7_tkd</strong><em>Novidades e produtos no Instagram <b>↗</b></em></span>
      </a>
    </div>
    <div class="contato-nota"><span>ℹ</span><p>Pedidos da loja são registrados para atendimento. Confirme disponibilidade, pagamento e entrega diretamente pelo WhatsApp.</p></div>
  </section>`;
}

function atualizarAcaoCabecalho() {
  const botao = document.querySelector("#botao-nova-ordem");
  if (!administradorAtual) {
    botao.classList.add("escondido");
    return;
  }
  botao.classList.remove("escondido");
  if (paginaAtual === "loja") {
    botao.innerHTML = '<span>＋</span> Adicionar Produto';
    botao.setAttribute("aria-label", "Adicionar produto à loja");
    return;
  }
  botao.innerHTML = '<span>＋</span> Nova ordem';
  botao.setAttribute("aria-label", "Criar nova ordem de serviço");
}

function renderizarLinhasOrdens(lista, finalizadas) {
  if (!lista.length) return '<tr><td class="status-vazio" colspan="7">Nenhuma ordem encontrada.</td></tr>';
  return lista.map((ordem) => {
    const resumoProdutos = (ordem.produtos || []).map((produto) => `${produto.quantidade} × ${produto.nome}`).join(", ");
    return `<tr>
      <td><span class="cliente-info"><button class="link-os" type="button" data-abrir-ordem="${escaparHtml(ordem.id)}" aria-label="Abrir detalhes da ordem ${escaparHtml(ordem.numero)}">${escaparHtml(ordem.numero)}</button><small>Entrega: ${formatarData(ordem.entrega)}</small></span></td>
      <td><div class="cliente-celula"><span class="avatar-cliente">${escaparHtml(iniciais(ordem.cliente || "?"))}</span><span class="cliente-info"><strong>${escaparHtml(ordem.cliente)}</strong><small>${escaparHtml(ordem.veiculo)} · ${escaparHtml(ordem.telefone || "Sem telefone")}</small></span></div></td>
      <td><span class="cliente-info"><strong>${escaparHtml(ordem.servico)}</strong>${resumoProdutos ? `<small>Peças: ${escaparHtml(resumoProdutos)}</small>` : ""}</span></td>
      <td>${escaparHtml(ordem.placa)}</td>
      <td><span class="etiqueta-status ${classeStatus(ordem.status)}">${escaparHtml(ordem.status)}</span></td>
      <td>${formatarMoeda(valorTotalOrdem(ordem))}</td>
      <td>${finalizadas ? `<span class="data-finalizacao">${formatarData(ordem.finalizadaEm)}</span>` : `<button class="botao-finalizar" type="button" data-finalizar-ordem="${escaparHtml(ordem.id)}" aria-label="Finalizar serviço ${escaparHtml(ordem.numero)}">✓ Finalizar</button>`}</td>
    </tr>`;
  }).join("");
}

function tabelaOrdens(lista, finalizadas) {
  return `<div class="tabela-envoltoria"><table class="tabela">
    <thead><tr><th>ORDEM / ENTREGA</th><th>CLIENTE / VEÍCULO</th><th>SERVIÇO</th><th>PLACA</th><th>STATUS</th><th>VALOR</th><th>${finalizadas ? "FINALIZADA EM" : "AÇÕES"}</th></tr></thead>
    <tbody>${renderizarLinhasOrdens(lista, finalizadas)}</tbody>
  </table></div>`;
}

const CHAVE_ROTINA_DIARIA = "thomasturbano-rotina-diaria";
const tarefasRotinaDiaria = [
  "Conferir ordens e prazos de entrega",
  "Verificar serviços aguardando peças",
  "Atualizar clientes sobre o andamento"
];

function dataLocalISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function carregarRotinaDiaria() {
  try {
    const rotina = JSON.parse(localStorage.getItem(CHAVE_ROTINA_DIARIA) || "{}");
    const hoje = dataLocalISO(new Date());
    if (rotina.data !== hoje || !Array.isArray(rotina.concluidas)) return [];
    return rotina.concluidas.slice(0, tarefasRotinaDiaria.length).map(Boolean);
  } catch (erro) {
    console.error("Não foi possível carregar a rotina diária.", erro);
    return [];
  }
}

function salvarTarefaRotina(indice, concluida) {
  const concluidas = carregarRotinaDiaria();
  concluidas[indice] = concluida;
  try {
    localStorage.setItem(CHAVE_ROTINA_DIARIA, JSON.stringify({
      data: dataLocalISO(new Date()),
      concluidas
    }));
    return true;
  } catch (erro) {
    console.error("Não foi possível salvar a rotina diária.", erro);
    mostrarAviso("Não foi possível salvar a tarefa neste navegador.");
    return false;
  }
}

function textoPrazoOrdem(ordem, hoje) {
  if (!ordem.entrega) return "Sem previsão de entrega";
  const dataEntrega = new Date(`${ordem.entrega}T00:00:00`);
  const diferenca = Math.round((dataEntrega - hoje) / 86400000);
  if (diferenca < 0) return `Atrasada há ${Math.abs(diferenca)} dia(s)`;
  if (diferenca === 0) return "Entrega hoje";
  if (diferenca === 1) return "Entrega amanhã";
  return `Entrega em ${diferenca} dias`;
}

function exportarDadosDaOficina() {
  const copia = {
    formato: "ThomasTurbano · cópia local",
    exportadoEm: new Date().toISOString(),
    ...bancoLocal,
    sacolaLoja,
    rotinaDiaria: carregarRotinaDiaria()
  };
  const arquivo = new Blob([JSON.stringify(copia, null, 2)], { type: "application/json" });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = endereco;
  link.download = `thomasturbano-copia-${dataLocalISO(new Date())}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(endereco), 1000);
  mostrarAviso("Cópia dos dados da oficina salva.");
}

function renderizarPainel() {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dataHoje = dataLocalISO(hoje);
  const abertas = ordens.filter((ordem) => ordem.status !== "Concluído");
  const aguardando = abertas.filter((ordem) => ordem.status === "Aguardando peças");
  const atrasadas = abertas.filter((ordem) => ordem.entrega && ordem.entrega < dataHoje);
  const ordensAtencao = new Set([...atrasadas, ...aguardando].map((ordem) => ordem.id)).size;
  const aguardandoSemAtraso = aguardando.filter((ordem) => !atrasadas.some((atrasada) => atrasada.id === ordem.id));
  const entregasHoje = abertas.filter((ordem) => ordem.entrega === dataHoje);
  const concluidasHoje = ordens.filter((ordem) => ordem.finalizadaEm === dataHoje).length;
  const clientesAtendidos = agruparClientes().length;
  const semEstoque = estoque.filter((produto) => Number(produto.quantidade) === 0);
  const estoqueBaixo = estoque.filter((produto) => Number(produto.quantidade) > 0 && Number(produto.quantidade) <= 2);
  const proxOrdens = [...abertas].filter((ordem) => ordem.entrega)
    .sort((a, b) => a.entrega.localeCompare(b.entrega)).slice(0, 4);
  const rotina = carregarRotinaDiaria();
  const concluidasRotina = rotina.filter(Boolean).length;
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  const inicioSemana = new Date(hoje);
  inicioSemana.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7));
  const diasSemana = Array.from({ length: 7 }, (_, indice) => {
    const data = new Date(inicioSemana);
    data.setDate(inicioSemana.getDate() + indice);
    const chave = dataLocalISO(data);
    const total = ordens.filter((ordem) => ordem.finalizadaEm === chave).length;
    return {
      nome: new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(data).replace(".", ""),
      dia: data.getDate(),
      total
    };
  });
  const maximoSemana = Math.max(1, ...diasSemana.map((dia) => dia.total));

  const avisos = [
    ...atrasadas.map((ordem) => ({
      tom: "urgente", icone: "!", titulo: `${ordem.numero} · ${ordem.cliente}`,
      texto: `${ordem.veiculo} · ${textoPrazoOrdem(ordem, hoje)}`, id: ordem.id
    })),
    ...aguardandoSemAtraso.map((ordem) => ({
      tom: "pecas", icone: "⚙", titulo: `${ordem.numero} · ${ordem.cliente}`,
      texto: `${ordem.veiculo} · aguardando peças`, id: ordem.id
    })),
    ...semEstoque.slice(0, 2).map((produto) => ({
      tom: "estoque", icone: "▦", titulo: `${produto.nome} sem estoque`,
      texto: "Reponha ou ajuste a quantidade disponível.", destino: "estoque"
    }))
  ].slice(0, 4);

  return `<section class="painel-boas-vindas">
    <div class="painel-boas-vindas-texto">
      <span class="painel-selo"><i></i> CENTRAL DA OFICINA</span>
      <h2>${saudacao}, ${escaparHtml(administradorAtual.nome.split(/\s+/)[0])}<span>.</span></h2>
      <p>Seu dia em movimento. Aqui está o que merece atenção na oficina.</p>
      <div class="painel-data"><span>▦</span>${new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</div>
    </div>
    <div class="painel-boas-vindas-acoes">
      <span class="status-oficina"><i></i> PAINEL LOCAL ATIVO</span>
      <button class="botao-primario" type="button" data-acao-painel="nova-ordem"><span>＋</span> Abrir ordem de serviço</button>
      <button class="atalho-exportar" type="button" data-acao-painel="backup">⇩ Salvar cópia dos dados</button>
    </div>
    <div class="grafismo-painel" aria-hidden="true"><span>TT</span><i></i></div>
  </section>

  <section class="metricas-painel">
    <article class="metrica-painel destaque"><div class="metrica-painel-topo"><span>Na oficina</span><i>◷</i></div><strong>${abertas.length}</strong><small>${abertas.length === 1 ? "veículo em atendimento" : "veículos em atendimento"}</small><div class="barra-metrica"><i style="width:${Math.min(100, abertas.length * 14)}%"></i></div></article>
    <article class="metrica-painel alerta"><div class="metrica-painel-topo"><span>Precisam de atenção</span><i>!</i></div><strong>${ordensAtencao}</strong><small>${atrasadas.length} atrasada(s) · ${aguardando.length} aguardando peça(s)</small><div class="barra-metrica"><i style="width:${Math.min(100, ordensAtencao * 20)}%"></i></div></article>
    <article class="metrica-painel"><div class="metrica-painel-topo"><span>Entregas de hoje</span><i>▦</i></div><strong>${entregasHoje.length}</strong><small>${concluidasHoje} concluída(s) hoje</small><div class="barra-metrica"><i style="width:${Math.min(100, entregasHoje.length * 25)}%"></i></div></article>
    <article class="metrica-painel"><div class="metrica-painel-topo"><span>Clientes cadastrados</span><i>♙</i></div><strong>${clientesAtendidos}</strong><small>${estoqueBaixo.length + semEstoque.length} item(ns) de estoque para revisar</small><div class="barra-metrica"><i style="width:${Math.min(100, clientesAtendidos * 8)}%"></i></div></article>
  </section>

  <section class="painel-grade-superior">
    <article class="cartao-painel">
      <div class="cabecalho-painel"><div><span class="rotulo-painel">PRIORIDADES</span><h3>Radar da oficina</h3><p>O que pode precisar da sua atenção agora.</p></div><span class="contador-radar ${avisos.length ? "tem-alerta" : ""}">${avisos.length}</span></div>
      <div class="lista-radar">${avisos.length ? avisos.map((aviso) => `<button class="item-radar radar-${aviso.tom}" type="button" ${aviso.id ? `data-abrir-ordem="${escaparHtml(aviso.id)}"` : `data-ir-para="${aviso.destino}"`}>
        <span class="icone-radar">${aviso.icone}</span><span class="texto-radar"><strong>${escaparHtml(aviso.titulo)}</strong><small>${escaparHtml(aviso.texto)}</small></span><span class="seta-radar">↗</span>
      </button>`).join("") : `<div class="radar-vazio"><span>✓</span><div><strong>Tudo em dia por aqui</strong><small>Sem atrasos ou ordens aguardando peças.</small></div></div>`}</div>
      <button class="link-painel" type="button" data-ir-para="ordens">Ver todas as ordens <span>→</span></button>
    </article>
    <article class="cartao-painel rotina-painel">
      <div class="cabecalho-painel"><div><span class="rotulo-painel">RITUAL DE HOJE</span><h3>Checklist da oficina</h3><p>Pequenos passos para um dia organizado.</p></div><span class="progresso-rotina">${concluidasRotina}/${tarefasRotinaDiaria.length}</span></div>
      <div class="barra-rotina"><i style="width:${Math.round(concluidasRotina / tarefasRotinaDiaria.length * 100)}%"></i></div>
      <div class="lista-rotina">${tarefasRotinaDiaria.map((tarefa, indice) => `<label class="item-rotina ${rotina[indice] ? "rotina-feita" : ""}">
        <input type="checkbox" data-tarefa-rotina="${indice}" ${rotina[indice] ? "checked" : ""}><span class="check-rotina"></span><span>${tarefa}</span>
      </label>`).join("")}</div>
      <small class="nota-rotina">Seu checklist é salvo neste navegador e reinicia a cada novo dia.</small>
    </article>
  </section>

  <section class="painel-grade-inferior">
    <article class="cartao-painel agenda-inteligente">
      <div class="cabecalho-painel"><div><span class="rotulo-painel">PRÓXIMOS PRAZOS</span><h3>Agenda de entregas</h3><p>Prioridade organizada pela data prevista.</p></div><button class="link-painel" type="button" data-ir-para="ordens">Abrir agenda →</button></div>
      ${proxOrdens.length ? `<div class="lista-agenda-inteligente">${proxOrdens.map((ordem) => {
        const atraso = ordem.entrega < dataHoje;
        return `<button class="item-agenda-inteligente ${atraso ? "prazo-atrasado" : ""}" type="button" data-abrir-ordem="${escaparHtml(ordem.id)}">
          <span class="data-agenda-inteligente"><b>${formatarData(ordem.entrega).slice(0, 2)}</b><small>${new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(`${ordem.entrega}T00:00:00`)).replace(".", "")}</small></span>
          <span class="dados-agenda-inteligente"><strong>${escaparHtml(ordem.veiculo)} · ${escaparHtml(ordem.cliente)}</strong><small>${escaparHtml(ordem.servico)} · ${escaparHtml(ordem.numero)}</small></span>
          <span class="prazo-agenda">${escaparHtml(textoPrazoOrdem(ordem, hoje))}</span>
        </button>`;
      }).join("")}</div>` : `<div class="agenda-vazia"><span>▦</span><strong>Nenhuma entrega programada</strong><small>As novas ordens aparecem aqui conforme você define os prazos.</small></div>`}
    </article>
    <article class="cartao-painel grafico-semana">
      <div class="cabecalho-painel"><div><span class="rotulo-painel">RITMO DA OFICINA</span><h3>Serviços concluídos</h3><p>Movimento desta semana</p></div><span class="grafico-icone">↗</span></div>
      <div class="grafico-barras" aria-label="Ordens concluídas em cada dia da semana">${diasSemana.map((dia) => `<div class="coluna-grafico" aria-label="${dia.nome} ${dia.total}">
        <div class="barra-grafico-fundo"><i style="height:${dia.total ? Math.max(8, Math.round(dia.total / maximoSemana * 100)) : 3}%"></i><b>${dia.total || ""}</b></div><small>${escaparHtml(dia.nome)}</small><span>${dia.dia}</span>
      </div>`).join("")}</div>
      <div class="resumo-grafico"><strong>${diasSemana.reduce((total, dia) => total + dia.total, 0)}</strong><span>ordens fechadas nesta semana</span></div>
    </article>
  </section>

  <section class="cartao-painel ordens-painel">
    <div class="cabecalho-painel"><div><span class="rotulo-painel">ACOMPANHAMENTO</span><h3>Serviços em andamento</h3><p>Abra uma ordem para registrar etapas, observações e relatório técnico.</p></div><button class="link-painel" type="button" data-ir-para="ordens">Ver todas as ordens →</button></div>
    ${tabelaOrdens(abertas.slice(0, 5))}
  </section>
  <div class="rodape-painel"><span><i></i> Dados armazenados somente neste navegador</span><span>ÚLTIMA VISUALIZAÇÃO · ${new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date())}</span></div>`;
}

function agruparClientes() {
  const grupos = new Map();
  ordens.forEach((ordem) => {
    const telefone = String(ordem.telefone || "").replace(/\D/g, "");
    const chave = telefone ? `tel:${telefone}` : `nome:${ordem.cliente.trim().toLocaleLowerCase("pt-BR")}`;
    if (!grupos.has(chave)) {
      grupos.set(chave, {
        chave,
        nome: ordem.cliente,
        telefone: ordem.telefone || "",
        ordens: []
      });
    }
    grupos.get(chave).ordens.push(ordem);
  });
  return Array.from(grupos.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

function renderizarRelatorioCliente(cliente) {
  const historico = [...cliente.ordens].sort((a, b) => String(b.criadaEm || "").localeCompare(String(a.criadaEm || "")));
  const veiculos = [...new Set(historico.map((ordem) => `${ordem.veiculo} · ${ordem.placa}`))];
  const totalConcluido = historico
    .filter((ordem) => ordem.status === "Concluído")
    .reduce((total, ordem) => total + valorTotalOrdem(ordem), 0);
  return `<section class="relatorio-cliente-resumo">
    <article><small>CONTATO</small><strong>${escaparHtml(cliente.telefone || "Não informado")}</strong></article>
    <article><small>ATENDIMENTOS</small><strong>${historico.length}</strong></article>
    <article><small>VALOR CONCLUÍDO</small><strong>${formatarMoeda(totalConcluido)}</strong></article>
  </section>
  <section class="cartao historico-cliente"><div class="cabecalho-cartao"><div><h3>Veículos do cliente</h3></div></div><p class="texto-relatorio">${veiculos.map(escaparHtml).join("<br>") || "Nenhum veículo registrado."}</p></section>
  <section class="cartao historico-cliente"><div class="cabecalho-cartao"><div><h3>Histórico e relatório dos serviços</h3></div></div>
    ${historico.length ? historico.map((ordem) => `<article class="registro-historico-cliente">
      <div class="registro-historico-cabecalho"><strong>${escaparHtml(ordem.numero)} · ${escaparHtml(ordem.servico)}</strong><span class="etiqueta-status ${classeStatus(ordem.status)}">${escaparHtml(ordem.status)}</span></div>
      <small>${escaparHtml(ordem.veiculo)} · ${escaparHtml(ordem.placa)} · Entrega ${formatarData(ordem.entrega)}</small>
      <p><b>Mecânico:</b> ${escaparHtml(ordem.mecanico || "Não informado")} · <b>Quilometragem:</b> ${ordem.quilometragem ? `${escaparHtml(ordem.quilometragem)} km` : "Não informada"}</p>
      <p><b>Diagnóstico:</b> ${escaparHtml(ordem.diagnostico || "Não registrado")}</p>
      <p><b>O que foi feito:</b> ${escaparHtml(ordem.feito || "Ainda não registrado")}</p>
      <p><b>O que falta:</b> ${escaparHtml(ordem.faltaFazer || "Nada informado")}</p>
      <p><b>Relatório:</b> ${escaparHtml(ordem.relatorio || "Relatório técnico ainda não preenchido.")}</p>
      <p><b>Observações:</b> ${escaparHtml(ordem.observacoes || "Nenhuma")}</p>
    </article>`).join("") : '<p class="vazio">Este cliente ainda não possui ordens.</p>'}
  </section>`;
}

function abrirRelatorioCliente(indice) {
  const cliente = clientesAtuais[indice];
  if (!cliente) return;
  clienteRelatorioSelecionado = cliente;
  document.querySelector("#titulo-relatorio-cliente").textContent = `Relatório · ${cliente.nome}`;
  document.querySelector("#conteudo-relatorio-cliente").innerHTML = renderizarRelatorioCliente(cliente);
  document.querySelector("#modal-relatorio-cliente").showModal();
}

function preencherDetalhesOrdem(ordem) {
  const formulario = document.querySelector("#formulario-detalhes-ordem");
  formulario.elements.ordemId.value = ordem.id;
  formulario.elements.mecanico.value = ordem.mecanico || "";
  formulario.elements.entrega.value = ordem.entrega || "";
  formulario.elements.telefone.value = ordem.telefone || "";
  formulario.elements.quilometragem.value = ordem.quilometragem || "";
  formulario.elements.diagnostico.value = ordem.diagnostico || "";
  formulario.elements.feito.value = ordem.feito || "";
  formulario.elements.faltaFazer.value = ordem.faltaFazer || "";
  formulario.elements.observacoes.value = ordem.observacoes || "";
  formulario.elements.relatorio.value = ordem.relatorio || "";
  document.querySelector("#titulo-detalhes-ordem").textContent = `${ordem.numero} · ${ordem.cliente}`;
  document.querySelector("#resumo-detalhes-ordem").innerHTML = `
    <span><b>Cliente</b>${escaparHtml(ordem.cliente)}</span>
    <span><b>Veículo</b>${escaparHtml(ordem.veiculo)} · ${escaparHtml(ordem.placa)}</span>
    <span><b>Serviço solicitado</b>${escaparHtml(ordem.servico)}</span>
    <span><b>Status</b>${escaparHtml(ordem.status)}</span>
    <span><b>Valor total</b>${formatarMoeda(valorTotalOrdem(ordem))}</span>
    <span><b>Recebido em</b>${formatarData(String(ordem.criadaEm || "").slice(0, 10))}</span>`;
}

function abrirDetalhesOrdem(id) {
  const ordem = ordens.find((registro) => registro.id === id);
  if (!ordem) return;
  ordemSelecionadaId = id;
  preencherDetalhesOrdem(ordem);
  document.querySelector("#modal-detalhes-ordem").showModal();
}

function salvarDetalhesOrdem() {
  const formulario = document.querySelector("#formulario-detalhes-ordem");
  const ordemId = formulario.elements.ordemId.value;
  const ordem = ordens.find((registro) => registro.id === ordemId);
  if (!ordem) throw new Error("A ordem não foi encontrada.");
  if (!formulario.reportValidity()) return null;
  const campos = new FormData(formulario);
  const atualizada = {
    ...ordem,
    mecanico: String(campos.get("mecanico")).trim(),
    entrega: String(campos.get("entrega")),
    telefone: String(campos.get("telefone")).trim(),
    quilometragem: String(campos.get("quilometragem")) ? Number(campos.get("quilometragem")) : null,
    diagnostico: String(campos.get("diagnostico")).trim(),
    feito: String(campos.get("feito")).trim(),
    faltaFazer: String(campos.get("faltaFazer")).trim(),
    observacoes: String(campos.get("observacoes")).trim(),
    relatorio: String(campos.get("relatorio")).trim()
  };
  salvarBancoLocal({ ordens: ordens.map((registro) => registro.id === ordemId ? atualizada : registro) });
  carregarDadosAdministrativos();
  return atualizada;
}

function imprimirRelatorio(titulo, conteudo) {
  const areaImpressao = document.querySelector("#conteudo-impressao");
  areaImpressao.innerHTML = `<h1>${escaparHtml(titulo)}</h1><p>ThomasTurbano Mecânica · ${formatarData(new Date().toISOString().slice(0, 10))}</p>${conteudo}`;
  areaImpressao.classList.remove("escondido");
  document.body.classList.add("imprimindo-relatorio");
  const limpar = () => {
    areaImpressao.classList.add("escondido");
    areaImpressao.replaceChildren();
    document.body.classList.remove("imprimindo-relatorio");
  };
  window.addEventListener("afterprint", limpar, { once: true });
  window.print();
  window.setTimeout(limpar, 1500);
}

function renderizarPagina() {
  const pagina = nomesPaginas[paginaAtual];
  document.body.classList.toggle("modo-publico", !administradorAtual);
  document.body.classList.toggle("painel-admin", Boolean(administradorAtual && paginaAtual === "painel"));
  document.querySelector("#menu-publico").classList.toggle("escondido", Boolean(administradorAtual));
  document.querySelector("#titulo-pagina").textContent = pagina.titulo;
  if (paginaAtual === "painel" && administradorAtual) {
    document.querySelector("#titulo-pagina").textContent = `Olá, ${administradorAtual.nome.split(/\s+/)[0]}`;
  }
  document.querySelector("#subtitulo-pagina").textContent = pagina.descricao;
  document.querySelector("#migalha-pagina").textContent = pagina.migalha;
  atualizarAcaoCabecalho();
  const modoLocal = Boolean(administradorAtual && administradorAtual.modoLocal);
  document.querySelector("#botao-acesso").textContent = administradorAtual ? "Bloquear painel" : "Entrar como Thomas";
  document.querySelector("#nome-perfil").textContent = administradorAtual ? administradorAtual.nome : "ThomasTurbano";
  document.querySelector("#funcao-perfil").textContent = modoLocal
    ? "Dados salvos neste navegador"
    : administradorAtual ? `Administrador · ${administradorAtual.usuario}` : "Acesso público";
  document.querySelector("#avatar-perfil").textContent = administradorAtual ? iniciais(administradorAtual.nome) : "TT";
  document.querySelectorAll(".item-menu").forEach((botao) => {
    const paginaPublica = ["loja", "contato"].includes(botao.dataset.pagina);
    botao.classList.toggle("escondido", !administradorAtual && !paginaPublica);
    const selecionado = botao.dataset.pagina === paginaAtual;
    botao.classList.toggle("ativo", selecionado);
    botao.setAttribute("aria-current", selecionado ? "page" : "false");
  });
  document.querySelector(".rotulo-menu").classList.toggle("escondido", !administradorAtual);
  document.querySelector(".cartao-oficina").classList.toggle("escondido", !administradorAtual);
  document.querySelector(".perfil").classList.toggle("escondido", !administradorAtual);

  const conteudo = document.querySelector("#conteudo-pagina");
  if (paginaAtual === "painel") {
    conteudo.innerHTML = renderizarPainel();
    return;
  }
  if (paginaAtual === "ordens") {
    const ordensAbertas = ordens.filter((ordem) => ordem.status !== "Concluído");
    conteudo.innerHTML = `<section class="cartao tela-lista"><div class="cabecalho-cartao"><div><h2>Ordens em aberto</h2><p>${ordensAbertas.length} serviço(s) em aberto</p></div><input class="busca-ordens" id="busca-ordens" type="search" placeholder="Buscar cliente, veículo ou placa" aria-label="Buscar ordens"></div><div id="tabela-ordens">${tabelaOrdens(ordensAbertas, false)}</div></section>`;
    document.querySelector("#busca-ordens").addEventListener("input", filtrarOrdens);
    return;
  }
  if (paginaAtual === "finalizadas") {
    const ordensFinalizadas = ordens.filter((ordem) => ordem.status === "Concluído");
    conteudo.innerHTML = `<section class="cartao tela-lista"><div class="cabecalho-cartao"><div><h2>Histórico de serviços</h2><p>${ordensFinalizadas.length} serviço(s) finalizado(s)</p></div></div>${tabelaOrdens(ordensFinalizadas, true)}</section>`;
    return;
  }
  if (paginaAtual === "clientes") {
    clientesAtuais = agruparClientes();
    conteudo.innerHTML = `<section class="cartao tela-lista"><div class="cabecalho-cartao"><div><h2>Histórico de clientes</h2><p>Contato, veículos, serviços e relatórios individuais.</p></div></div><div class="lista-clientes">${clientesAtuais.map((cliente, indice) => {
      const ultimaOrdem = cliente.ordens[cliente.ordens.length - 1];
      const veiculos = [...new Set(cliente.ordens.map((ordem) => `${ordem.veiculo} · ${ordem.placa}`))];
      return `<button class="cartao-cliente cartao-cliente-clicavel" type="button" data-abrir-relatorio-cliente="${indice}">
        <div class="cartao-cliente-topo"><span class="avatar-cliente">${escaparHtml(iniciais(cliente.nome))}</span><div><strong>${escaparHtml(cliente.nome)}</strong><br><small>${escaparHtml(cliente.telefone || "Telefone não informado")}</small></div></div>
        <p><b>Veículo(s):</b> ${veiculos.map(escaparHtml).join("<br>")}</p>
        <p><b>Último serviço:</b> ${escaparHtml(ultimaOrdem.servico)} · ${escaparHtml(ultimaOrdem.status)}</p>
        <span class="link-leve">Abrir relatório e histórico →</span>
      </button>`;
    }).join("") || '<p class="vazio">Os clientes aparecerão aqui após o cadastro de uma ordem.</p>'}</div></section>`;
    return;
  }
  if (paginaAtual === "estoque") {
    renderizarEstoque();
    return;
  }
  if (paginaAtual === "loja") {
    renderizarLoja();
    return;
  }
  if (paginaAtual === "contato") {
    renderizarContato();
  }
}

function filtrarOrdens(evento) {
  const busca = evento.target.value.trim().toLocaleLowerCase("pt-BR");
  const filtradas = ordens.filter((ordem) => ordem.status !== "Concluído" && [ordem.numero, ordem.cliente, ordem.veiculo, ordem.placa, ordem.servico, ordem.status].some((campo) => campo.toLocaleLowerCase("pt-BR").includes(busca)));
  document.querySelector("#tabela-ordens").innerHTML = tabelaOrdens(filtradas);
}

function abrirModalProduto(id) {
  const produto = estoque.find((registro) => registro.id === id);
  const formulario = document.querySelector("#formulario-produto");
  formulario.reset();
  formulario.elements.produtoId.value = produto ? produto.id : "";
  formulario.elements.nome.value = produto ? produto.nome : "";
  formulario.elements.categoria.value = produto ? produto.categoria : "";
  formulario.elements.unidade.value = produto ? produto.unidade : "unidade";
  formulario.elements.quantidade.value = produto ? produto.quantidade : 0;
  formulario.elements.valor.value = produto ? produto.valor : 0;
  document.querySelector("#titulo-modal-produto").textContent = produto ? "Editar produto" : "Novo produto";
  document.querySelector("#excluir-produto").classList.toggle("escondido", !produto);
  document.querySelector("#modal-produto").showModal();
}

function abrirModalProdutoLoja(id) {
  const produto = produtosLoja.find((registro) => registro.id === id);
  const formulario = document.querySelector("#formulario-produto-loja");
  formulario.reset();
  formulario.elements.produtoId.value = produto ? produto.id : "";
  formulario.elements.nome.value = produto ? produto.nome : "";
  formulario.elements.detalhe.value = produto ? produto.detalhe : "";
  formulario.elements.imagem.value = produto ? produto.imagem : "images/camiseta.svg";
  formulario.elements.valor.value = produto ? produto.valor : "";
  document.querySelector("#titulo-produto-loja").textContent = produto ? "Editar produto" : "Adicionar produto";
  document.querySelector("#excluir-produto-loja").classList.toggle("escondido", !produto);
  document.querySelector("#modal-produto-loja").showModal();
}

function registrarPedidoLoja(pedido) {
  return registrarPedidoLojaLocal({
    cliente: pedido.cliente,
    whatsapp: pedido.whatsapp,
    produtos: pedido.produtos.map((produto) => ({
      produtoId: produto.id,
      quantidade: produto.quantidade
    }))
  });
}

function abrirDetalhesProduto(id) {
  const produto = produtosLoja.find((registro) => registro.id === id);
  if (!produto) return;
  produtoDetalheId = id;
  document.querySelector("#titulo-detalhes-produto").textContent = produto.nome;
  document.querySelector("#descricao-detalhes-produto").textContent = produto.detalhe;
  document.querySelector("#preco-detalhes-produto").textContent = formatarMoeda(produto.valor);
  const fotoPrincipal = document.querySelector("#foto-principal-produto");
  fotoPrincipal.src = produto.imagem;
  fotoPrincipal.alt = `${produto.nome} · vista frontal ilustrativa`;
  fotoPrincipal.className = "vista-frente";
  document.querySelector("#galeria-miniaturas").innerHTML = [
    ["frente", "Frente"],
    ["lateral", "Lateral"],
    ["detalhe", "Detalhe"]
  ].map(([visao, legenda]) => `<button class="miniatura-produto ${visao === "frente" ? "selecionada" : ""}" type="button" data-visao-produto="${visao}" aria-label="Mostrar vista ${legenda.toLowerCase()}">
    <span><img class="vista-${visao}" src="${escaparHtml(produto.imagem)}" alt=""></span><small>${legenda}</small>
  </button>`).join("");
  document.querySelector("#modal-detalhes-produto").showModal();
}

function adicionarProdutoNaSacola(id) {
  const produto = produtosLoja.find((registro) => registro.id === id);
  if (!produto) return;
  const sacolaAnterior = sacolaLoja.map((item) => ({ ...item }));
  const itemExistente = sacolaLoja.find((item) => item.id === produto.id);
  if (itemExistente) itemExistente.quantidade += 1;
  else sacolaLoja.push({ id: produto.id, quantidade: 1 });
  if (!salvarSacola()) {
    sacolaLoja = sacolaAnterior;
    return;
  }
  renderizarLoja();
  mostrarAviso(`${produto.nome} adicionado à sacola.`);
}

function conteudoRelatorioOrdem(ordem) {
  const campo = (rotulo, valor) => `<p><b>${rotulo}:</b> ${escaparHtml(valor || "Não informado")}</p>`;
  return `<section class="relatorio-imprimivel">
    <h2>Ordem ${escaparHtml(ordem.numero)}</h2>
    ${campo("Cliente", ordem.cliente)}
    ${campo("Telefone", ordem.telefone)}
    ${campo("Veículo / placa", `${ordem.veiculo} · ${ordem.placa}`)}
    ${campo("Quilometragem", ordem.quilometragem ? `${ordem.quilometragem} km` : "")}
    ${campo("Serviço solicitado", ordem.servico)}
    ${campo("Mecânico responsável", ordem.mecanico)}
    ${campo("Status", ordem.status)}
    ${campo("Data de entrega", formatarData(ordem.entrega))}
    ${campo("Diagnóstico", ordem.diagnostico)}
    ${campo("O que foi feito", ordem.feito)}
    ${campo("O que falta fazer", ordem.faltaFazer)}
    ${campo("Observações do mecânico", ordem.observacoes)}
    ${campo("Relatório técnico", ordem.relatorio)}
    ${campo("Peças utilizadas", (ordem.produtos || []).map((produto) => `${produto.quantidade} × ${produto.nome}`).join(", "))}
    ${campo("Valor total", formatarMoeda(valorTotalOrdem(ordem)))}
  </section>`;
}

document.querySelector("#data-atual").textContent = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date());
document.querySelector("#ano-copyright").textContent = new Date().getFullYear();

document.querySelector("#menu-publico").addEventListener("click", (evento) => {
  if (evento.target.closest("[data-entrar-thomas]")) abrirAcessoThomas("painel");
});

document.querySelector("#botao-acesso").addEventListener("click", () => {
  if (administradorAtual) {
    finalizarSessaoThomas();
    return;
  }
  abrirAcessoThomas("painel");
});
document.querySelector("#continuar-como-cliente").addEventListener("click", entrarComoCliente);
document.querySelectorAll("[data-fechar-acesso]").forEach((botao) => botao.addEventListener("click", entrarComoCliente));
document.querySelector("#modal-acesso-thomas").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) entrarComoCliente();
});
document.querySelector("#redefinir-pin").addEventListener("click", () => {
  if (!window.confirm("Redefinir o PIN local? Os cadastros da oficina serão mantidos.")) return;
  localStorage.removeItem(CHAVE_PIN_LOCAL);
  abrirAcessoThomas(paginaDepoisDoPin);
});
document.querySelector("#formulario-acesso-thomas").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity()) return;
  const pin = document.querySelector("#pin-thomas").value;
  const primeiroAcesso = !localStorage.getItem(CHAVE_PIN_LOCAL);
  const erroAcesso = document.querySelector("#erro-acesso-thomas");

  try {
    if (primeiroAcesso) {
      if (pin !== document.querySelector("#confirmar-pin-thomas").value) {
        erroAcesso.textContent = "Os PINs não conferem.";
        return;
      }
      await salvarPinLocal(pin);
    } else if (!(await validarPinLocal(pin))) {
      erroAcesso.textContent = "PIN incorreto. Tente novamente.";
      formulario.elements.pin.value = "";
      formulario.elements.pin.focus();
      return;
    }

    administradorAtual = { nome: "Thomas", usuario: "oficina", modoLocal: true };
    paginaAtual = paginaDepoisDoPin;
    carregarDadosAdministrativos();
    carregarCatalogoLoja();
    carregarPedidosLoja();
    document.querySelector("#modal-acesso-thomas").close();
    renderizarPagina();
    mostrarAviso(primeiroAcesso ? "PIN criado. Bem-vindo, Thomas." : "Bem-vindo de volta, Thomas.");
  } catch (erro) {
    console.error("Não foi possível validar ou salvar o PIN local.", erro);
    erroAcesso.textContent = erro.message || "Não foi possível configurar o acesso local.";
  }
});

document.querySelectorAll("[data-fechar-detalhes-ordem]").forEach((botao) => botao.addEventListener("click", () => {
  document.querySelector("#modal-detalhes-ordem").close();
}));
document.querySelector("#modal-detalhes-ordem").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) evento.currentTarget.close();
  const botaoStatus = evento.target.closest("[data-status-os]");
  if (!botaoStatus) return;
  try {
    const atualizada = salvarDetalhesOrdem();
    if (!atualizada) return;
    const status = botaoStatus.dataset.statusOs;
    const ordemComStatus = {
      ...atualizada,
      status,
      finalizadaEm: status === "Concluído" ? new Date().toISOString().slice(0, 10) : null
    };
    salvarBancoLocal({ ordens: ordens.map((ordem) => ordem.id === ordemComStatus.id ? ordemComStatus : ordem) });
    carregarDadosAdministrativos();
    document.querySelector("#modal-detalhes-ordem").close();
    renderizarPagina();
    abrirDetalhesOrdem(ordemComStatus.id);
    mostrarAviso(`Status atualizado: ${status}.`);
  } catch (erro) {
    console.error("Não foi possível atualizar o status da ordem.", erro);
    mostrarAviso(erro.message || "Não foi possível atualizar o status.");
  }
});
document.querySelector("#formulario-detalhes-ordem").addEventListener("submit", (evento) => {
  evento.preventDefault();
  try {
    const ordem = salvarDetalhesOrdem();
    if (!ordem) return;
    document.querySelector("#modal-detalhes-ordem").close();
    renderizarPagina();
    mostrarAviso(`${ordem.numero} atualizado.`);
  } catch (erro) {
    console.error("Não foi possível salvar as alterações da ordem.", erro);
    mostrarAviso(erro.message || "Não foi possível salvar a ordem.");
  }
});
document.querySelector("#imprimir-relatorio-os").addEventListener("click", () => {
  try {
    const ordem = salvarDetalhesOrdem();
    if (!ordem) return;
    imprimirRelatorio(`Relatório técnico · ${ordem.numero}`, conteudoRelatorioOrdem(ordem));
  } catch (erro) {
    console.error("Não foi possível preparar o relatório da ordem.", erro);
    mostrarAviso(erro.message || "Não foi possível preparar o relatório.");
  }
});

document.querySelectorAll("[data-fechar-relatorio-cliente]").forEach((botao) => botao.addEventListener("click", () => {
  document.querySelector("#modal-relatorio-cliente").close();
}));
document.querySelector("#modal-relatorio-cliente").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) evento.currentTarget.close();
});
document.querySelector("#imprimir-relatorio-cliente").addEventListener("click", () => {
  if (!clienteRelatorioSelecionado) return;
  imprimirRelatorio(
    `Relatório do cliente · ${clienteRelatorioSelecionado.nome}`,
    renderizarRelatorioCliente(clienteRelatorioSelecionado)
  );
});

document.querySelectorAll("[data-fechar-detalhes-produto]").forEach((botao) => botao.addEventListener("click", () => {
  document.querySelector("#modal-detalhes-produto").close();
}));
document.querySelector("#modal-detalhes-produto").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) evento.currentTarget.close();
  const miniatura = evento.target.closest("[data-visao-produto]");
  if (!miniatura) return;
  const visao = miniatura.dataset.visaoProduto;
  const foto = document.querySelector("#foto-principal-produto");
  foto.className = `vista-${visao}`;
  document.querySelectorAll(".miniatura-produto").forEach((item) => item.classList.toggle("selecionada", item === miniatura));
});
document.querySelector("#comprar-detalhe-produto").addEventListener("click", () => {
  adicionarProdutoNaSacola(produtoDetalheId);
  document.querySelector("#modal-detalhes-produto").close();
});

document.querySelectorAll(".item-menu").forEach((botao) => botao.addEventListener("click", async () => {
  const destino = botao.dataset.pagina;
  if (!administradorAtual && !["loja", "contato"].includes(destino)) {
    abrirAcessoThomas(destino);
    return;
  }
  paginaAtual = destino;
  try {
    if (destino === "loja") await carregarCatalogoLoja();
    if (destino === "loja" && administradorAtual) await carregarPedidosLoja();
    if (administradorAtual && ["painel", "ordens", "finalizadas", "clientes", "estoque"].includes(destino)) {
      await carregarDadosAdministrativos();
    }
    renderizarPagina();
  } catch (erro) {
    console.error("Não foi possível carregar a página solicitada.", erro);
    mostrarAviso(erro.message || "Não foi possível carregar os dados.");
  }
}));

document.querySelector("#conteudo-pagina").addEventListener("click", async (evento) => {
  const acaoPainel = evento.target.closest("[data-acao-painel]");
  if (acaoPainel) {
    if (acaoPainel.dataset.acaoPainel === "nova-ordem") {
      document.querySelector("#botao-nova-ordem").click();
    } else if (acaoPainel.dataset.acaoPainel === "backup") {
      try {
        exportarDadosDaOficina();
      } catch (erro) {
        console.error("Não foi possível gerar uma cópia dos dados.", erro);
        mostrarAviso("Não foi possível salvar a cópia dos dados.");
      }
    }
    return;
  }

  const botaoAbrirOrdem = evento.target.closest("[data-abrir-ordem]");
  if (botaoAbrirOrdem) {
    abrirDetalhesOrdem(botaoAbrirOrdem.dataset.abrirOrdem);
    return;
  }

  const botaoRelatorioCliente = evento.target.closest("[data-abrir-relatorio-cliente]");
  if (botaoRelatorioCliente) {
    abrirRelatorioCliente(Number(botaoRelatorioCliente.dataset.abrirRelatorioCliente));
    return;
  }

  const botaoDetalhesProduto = evento.target.closest("[data-abrir-detalhes-produto]");
  if (botaoDetalhesProduto) {
    abrirDetalhesProduto(botaoDetalhesProduto.dataset.abrirDetalhesProduto);
    return;
  }

  const botaoIrPara = evento.target.closest("[data-ir-para]");
  if (botaoIrPara) {
    const destino = botaoIrPara.dataset.irPara;
    if (!administradorAtual) {
      abrirAcessoThomas(destino);
      return;
    }
    paginaAtual = destino;
    try {
      await carregarDadosAdministrativos();
      renderizarPagina();
    } catch (erro) {
      console.error("Não foi possível carregar os dados administrativos.", erro);
      mostrarAviso(erro.message || "Não foi possível carregar os dados.");
    }
    return;
  }

  const botaoAbrirProduto = evento.target.closest("[data-abrir-produto]");
  if (botaoAbrirProduto) {
    if (!administradorAtual) return;
    abrirModalProduto(botaoAbrirProduto.dataset.abrirProduto);
    return;
  }

  if (evento.target.closest("#botao-novo-produto")) {
    if (!administradorAtual) return;
    abrirModalProduto("");
    return;
  }

  const botaoEditarProdutoLoja = evento.target.closest("[data-editar-produto-loja]");
  if (botaoEditarProdutoLoja) {
    if (!administradorAtual) return;
    abrirModalProdutoLoja(botaoEditarProdutoLoja.dataset.editarProdutoLoja);
    return;
  }

  const botaoAdicionarLoja = evento.target.closest("[data-adicionar-loja]");
  if (botaoAdicionarLoja) {
    adicionarProdutoNaSacola(botaoAdicionarLoja.dataset.adicionarLoja);
    return;
  }

  const botaoDiminuirSacola = evento.target.closest("[data-diminuir-sacola]");
  if (botaoDiminuirSacola) {
    const sacolaAnterior = sacolaLoja.map((item) => ({ ...item }));
    const item = sacolaLoja.find((registro) => registro.id === botaoDiminuirSacola.dataset.diminuirSacola);
    if (!item) return;
    item.quantidade -= 1;
    sacolaLoja = sacolaLoja.filter((registro) => registro.quantidade > 0);
    if (!salvarSacola()) sacolaLoja = sacolaAnterior;
    renderizarLoja();
    return;
  }

  const botaoRemoverSacola = evento.target.closest("[data-remover-sacola]");
  if (botaoRemoverSacola) {
    const sacolaAnterior = sacolaLoja.map((item) => ({ ...item }));
    sacolaLoja = sacolaLoja.filter((item) => item.id !== botaoRemoverSacola.dataset.removerSacola);
    if (!salvarSacola()) sacolaLoja = sacolaAnterior;
    renderizarLoja();
    return;
  }

  if (evento.target.closest("#botao-finalizar-compra")) {
    if (!sacolaLoja.length) return;
    const resumo = document.querySelector("#resumo-compra");
    const total = sacolaLoja.reduce((soma, item) => {
      const produto = produtosLoja.find((registro) => registro.id === item.id);
      return soma + (produto ? produto.valor * item.quantidade : 0);
    }, 0);
    resumo.innerHTML = `${sacolaLoja.map((item) => {
      const produto = produtosLoja.find((registro) => registro.id === item.id);
      return produto ? `<div class="linha-resumo"><span>${escaparHtml(produto.nome)} × ${item.quantidade}</span><strong>${formatarMoeda(produto.valor * item.quantidade)}</strong></div>` : "";
    }).join("")}<div class="linha-resumo total-resumo"><span>Total demonstrativo</span><strong>${formatarMoeda(total)}</strong></div>`;
    document.querySelector("#formulario-compra").reset();
    document.querySelector("#modal-compra").showModal();
    return;
  }

  const botaoFinalizar = evento.target.closest("[data-finalizar-ordem]");
  if (!botaoFinalizar) return;
  if (!administradorAtual) return;
  try {
    const ordem = ordens.find((registro) => registro.id === botaoFinalizar.dataset.finalizarOrdem);
    if (!ordem || ordem.status === "Concluído") return;
    const buscaAtual = paginaAtual === "ordens" ? document.querySelector("#busca-ordens").value : "";
    const ordemFinalizada = finalizarOrdemLocal(ordem.id);
    const indice = ordens.findIndex((registro) => registro.id === ordem.id);
    ordens[indice] = normalizarOrdem(ordemFinalizada);
    carregarDadosAdministrativos();
    renderizarPagina();
    if (buscaAtual) {
      const campoBusca = document.querySelector("#busca-ordens");
      campoBusca.value = buscaAtual;
      filtrarOrdens({ target: campoBusca });
    }
    mostrarAviso(`${ordem.numero} finalizada com sucesso.`);
  } catch (erro) {
    console.error("Não foi possível finalizar a ordem.", erro);
    mostrarAviso(erro.message || "Não foi possível finalizar a ordem.");
  }
});

document.querySelector("#conteudo-pagina").addEventListener("change", (evento) => {
  const caixaTarefa = evento.target.closest("[data-tarefa-rotina]");
  if (!caixaTarefa) return;
  const indice = Number(caixaTarefa.dataset.tarefaRotina);
  if (!Number.isInteger(indice) || indice < 0 || indice >= tarefasRotinaDiaria.length) return;
  if (!salvarTarefaRotina(indice, caixaTarefa.checked)) {
    caixaTarefa.checked = !caixaTarefa.checked;
    return;
  }
  caixaTarefa.closest(".item-rotina").classList.toggle("rotina-feita", caixaTarefa.checked);
  const concluidas = [...document.querySelectorAll("[data-tarefa-rotina]")].filter((caixa) => caixa.checked).length;
  document.querySelector(".progresso-rotina").textContent = `${concluidas}/${tarefasRotinaDiaria.length}`;
  document.querySelector(".barra-rotina i").style.width = `${Math.round(concluidas / tarefasRotinaDiaria.length * 100)}%`;
});

const modal = document.querySelector("#modal-ordem");
document.querySelector("#botao-nova-ordem").addEventListener("click", () => {
  if (paginaAtual === "loja") {
    abrirModalProdutoLoja("");
    return;
  }
  produtosComanda = [];
  atualizarOpcoesProdutos();
  renderizarProdutosComanda();
  modal.showModal();
});
document.querySelector("#fechar-modal").addEventListener("click", () => modal.close());
document.querySelector("#cancelar-modal").addEventListener("click", () => modal.close());
modal.addEventListener("click", (evento) => {
  if (evento.target === modal) modal.close();
});
modal.addEventListener("click", (evento) => {
  const botaoAdicionar = evento.target.closest("#adicionar-produto-comanda");
  if (botaoAdicionar) {
    const produto = estoque.find((registro) => registro.id === document.querySelector("#produto-para-comanda").value);
    if (!produto) {
      mostrarAviso("Cadastre ou selecione um produto disponível.");
      return;
    }
    const item = produtosComanda.find((registro) => registro.id === produto.id);
    if (item && item.quantidade >= produto.quantidade) {
      mostrarAviso("A quantidade selecionada já corresponde ao estoque disponível.");
      return;
    }
    if (item) item.quantidade += 1;
    else produtosComanda.push({ id: produto.id, quantidade: 1 });
    renderizarProdutosComanda();
    return;
  }

  const botaoAjustar = evento.target.closest("[data-ajustar-comanda]");
  if (botaoAjustar) {
    const item = produtosComanda.find((registro) => registro.id === botaoAjustar.dataset.ajustarComanda);
    const produto = estoque.find((registro) => registro.id === botaoAjustar.dataset.ajustarComanda);
    if (!item || !produto) return;
    const quantidadeNova = item.quantidade + Number(botaoAjustar.dataset.variacao);
    if (quantidadeNova < 1 || quantidadeNova > produto.quantidade) return;
    item.quantidade = quantidadeNova;
    renderizarProdutosComanda();
    return;
  }

  const botaoRemover = evento.target.closest("[data-remover-comanda]");
  if (botaoRemover) {
    produtosComanda = produtosComanda.filter((item) => item.id !== botaoRemover.dataset.removerComanda);
    renderizarProdutosComanda();
  }
});

document.querySelector("#formulario-ordem").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity()) return;
  const campos = new FormData(formulario);
  const valor = Number(campos.get("valor"));
  if (!Number.isFinite(valor) || valor < 0) {
    mostrarAviso("Informe um valor válido para o serviço.");
    return;
  }
  const produtos = produtosComanda.map((item) => {
    const produto = estoque.find((registro) => registro.id === item.id);
    if (!produto || item.quantidade > produto.quantidade) return null;
    return {
      produtoId: produto.id,
      quantidade: item.quantidade,
    };
  });
  if (produtos.some((produto) => !produto)) {
    mostrarAviso("O estoque mudou. Revise os produtos selecionados para a comanda.");
    atualizarOpcoesProdutos();
    renderizarProdutosComanda();
    return;
  }
  const ordem = {
    cliente: String(campos.get("cliente")).trim(),
    telefone: String(campos.get("telefone")).trim(),
    veiculo: String(campos.get("veiculo")).trim(),
    placa: String(campos.get("placa")).trim().toUpperCase(),
    servico: String(campos.get("servico")).trim(),
    valor,
    entrega: String(campos.get("entrega")),
    mecanico: String(campos.get("mecanico")).trim(),
    quilometragem: String(campos.get("quilometragem")) ? Number(campos.get("quilometragem")) : null,
    diagnostico: String(campos.get("diagnostico")).trim(),
    feito: "",
    faltaFazer: "",
    observacoes: "",
    relatorio: "",
    produtos
  };
  let ordemCriada;
  try {
    ordemCriada = criarOrdemLocal(ordem);
  } catch (erro) {
    console.error("Não foi possível registrar a ordem.", erro);
    mostrarAviso(erro.message || "Não foi possível registrar a ordem.");
    return;
  }

  formulario.reset();
  produtosComanda = [];
  modal.close();
  paginaAtual = "ordens";
  carregarDadosAdministrativos();
  renderizarPagina();
  mostrarAviso(`${ordemCriada.numero} criada com sucesso.`);
});

const modalProduto = document.querySelector("#modal-produto");
document.querySelectorAll("[data-fechar-produto]").forEach((botao) => botao.addEventListener("click", () => modalProduto.close()));
modalProduto.addEventListener("click", (evento) => {
  if (evento.target === modalProduto) modalProduto.close();
});
document.querySelector("#formulario-produto").addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-ajustar-estoque]");
  if (!botao) return;
  const campoQuantidade = evento.currentTarget.elements.quantidade;
  campoQuantidade.value = Math.max(0, Number(campoQuantidade.value || 0) + Number(botao.dataset.ajustarEstoque));
});
document.querySelector("#formulario-produto").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity()) return;
  const campos = new FormData(formulario);
  const quantidade = Number(campos.get("quantidade"));
  const valor = Number(campos.get("valor"));
  if (!Number.isInteger(quantidade) || quantidade < 0 || !Number.isFinite(valor) || valor < 0) {
    mostrarAviso("Informe quantidade e preço válidos.");
    return;
  }

  const id = String(campos.get("produtoId") || "");
  const produto = {
    nome: String(campos.get("nome")).trim(),
    categoria: String(campos.get("categoria")).trim(),
    unidade: String(campos.get("unidade")).trim(),
    quantidade,
    valor
  };
  if (!produto.nome || !produto.categoria || !produto.unidade) {
    mostrarAviso("Preencha o nome, a categoria e a unidade do produto.");
    return;
  }

  let produtoSalvo;
  try {
    produtoSalvo = salvarProdutoEstoqueLocal(id, produto);
  } catch (erro) {
    console.error("Não foi possível salvar o produto do estoque.", erro);
    mostrarAviso(erro.message || "Não foi possível salvar o produto.");
    return;
  }
  const indice = estoque.findIndex((item) => item.id === produtoSalvo.id);
  if (indice < 0) estoque.push(produtoSalvo);
  else estoque[indice] = produtoSalvo;
  modalProduto.close();
  carregarDadosAdministrativos();
  renderizarPagina();
  mostrarAviso(id ? "Produto atualizado." : "Produto adicionado ao estoque.");
});
document.querySelector("#excluir-produto").addEventListener("click", async () => {
  const formulario = document.querySelector("#formulario-produto");
  const id = formulario.elements.produtoId.value;
  const produto = estoque.find((item) => item.id === id);
  if (!produto || !window.confirm(`Remover "${produto.nome}" do estoque?`)) return;
  try {
    removerProdutoEstoqueLocal(id);
  } catch (erro) {
    console.error("Não foi possível remover o produto do estoque.", erro);
    mostrarAviso(erro.message || "Não foi possível remover o produto.");
    return;
  }
  modalProduto.close();
  carregarDadosAdministrativos();
  renderizarPagina();
  mostrarAviso("Produto removido do estoque.");
});

document.querySelector("#formulario-compra").addEventListener("click", (evento) => {
  if (evento.target.closest("[data-fechar-compra]")) document.querySelector("#modal-compra").close();
});
document.querySelector("#modal-compra").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) evento.currentTarget.close();
});
document.querySelector("#formulario-compra").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity() || !sacolaLoja.length) return;
  const campos = new FormData(formulario);
  const produtos = sacolaLoja.map((item) => {
    const produto = produtosLoja.find((registro) => registro.id === item.id);
    return produto ? { id: produto.id, quantidade: item.quantidade } : null;
  });
  if (produtos.some((produto) => !produto)) {
    mostrarAviso("Um produto da sacola não está mais disponível. Atualize a loja e tente novamente.");
    await carregarCatalogoLoja();
    renderizarLoja();
    return;
  }
  const pedido = {
    cliente: String(campos.get("cliente")).trim(),
    whatsapp: String(campos.get("whatsapp")).trim(),
    produtos
  };
  let pedidoCriado;
  try {
    pedidoCriado = await registrarPedidoLoja(pedido);
  } catch (erro) {
    console.error("Não foi possível registrar o pedido da loja.", erro);
    mostrarAviso(erro.message || "Não foi possível registrar o pedido. A sacola foi mantida.");
    return;
  }
  sacolaLoja = [];
  salvarSacola();
  document.querySelector("#modal-compra").close();
  formulario.reset();
  try {
    await carregarCatalogoLoja();
    if (administradorAtual) await carregarPedidosLoja();
    renderizarLoja();
    mostrarAviso(`Pedido ${pedidoCriado.numero} registrado. Combine pagamento e entrega pelo WhatsApp.`);
  } catch (erro) {
    console.error("O pedido foi registrado, mas a loja não pôde atualizar a tela.", erro);
    renderizarLoja();
    mostrarAviso(`Pedido ${pedidoCriado.numero} registrado; atualize a página para recarregar a loja.`);
  }
});

document.querySelectorAll("[data-fechar-loja]").forEach((botao) => botao.addEventListener("click", () => {
  document.querySelector("#modal-produto-loja").close();
}));
document.querySelector("#modal-produto-loja").addEventListener("click", (evento) => {
  if (evento.target === evento.currentTarget) evento.currentTarget.close();
});
document.querySelector("#formulario-produto-loja").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  if (!formulario.reportValidity() || !administradorAtual) return;
  const campos = new FormData(formulario);
  const id = String(campos.get("produtoId") || "");
  const produto = {
    nome: String(campos.get("nome")).trim(),
    detalhe: String(campos.get("detalhe")).trim(),
    imagem: String(campos.get("imagem")),
    valor: Number(campos.get("valor"))
  };
  if (!produto.nome || !produto.detalhe || !Number.isFinite(produto.valor) || produto.valor <= 0) {
    mostrarAviso("Informe nome, descrição e preço válidos.");
    return;
  }
  let produtoSalvo;
  try {
    produtoSalvo = salvarProdutoLojaLocal(id, produto);
  } catch (erro) {
    console.error("Não foi possível salvar o produto da loja.", erro);
    mostrarAviso(erro.message || "Não foi possível salvar o produto da loja.");
    return;
  }
  const indice = produtosLoja.findIndex((registro) => registro.id === produtoSalvo.id);
  if (indice < 0) produtosLoja.push(produtoSalvo);
  else produtosLoja[indice] = produtoSalvo;
  document.querySelector("#modal-produto-loja").close();
  carregarCatalogoLoja();
  renderizarPagina();
  mostrarAviso(id ? "Produto da loja atualizado." : "Produto adicionado à loja.");
});
document.querySelector("#excluir-produto-loja").addEventListener("click", async () => {
  const id = document.querySelector("#formulario-produto-loja").elements.produtoId.value;
  const produto = produtosLoja.find((registro) => registro.id === id);
  if (!produto || !window.confirm(`Remover "${produto.nome}" da loja?`)) return;
  try {
    removerProdutoLojaLocal(id);
  } catch (erro) {
    console.error("Não foi possível remover o produto da loja.", erro);
    mostrarAviso(erro.message || "Não foi possível remover o produto da loja.");
    return;
  }
  sacolaLoja = sacolaLoja.filter((item) => item.id !== id);
  salvarSacola();
  document.querySelector("#modal-produto-loja").close();
  carregarCatalogoLoja();
  renderizarPagina();
  mostrarAviso("Produto removido da loja.");
});

function iniciarAplicacao() {
  try {
    iniciarBancoLocal();
    carregarDadosAdministrativos();
    carregarCatalogoLoja();
    carregarPedidosLoja();
  } catch (erro) {
    console.error("Não foi possível carregar os dados locais.", erro);
    paginaAtual = "contato";
    mostrarAviso(erro.message || "Não foi possível abrir os dados salvos neste navegador.");
  }
  renderizarPagina();
}

window.addEventListener("scroll", () => {
  const documento = document.documentElement;
  const areaRolagem = documento.scrollHeight - window.innerHeight;
  const progresso = areaRolagem > 0 ? window.scrollY / areaRolagem : 0;
  document.querySelector("#progresso-rolagem").style.transform = `scaleX(${progresso})`;
}, { passive: true });

iniciarAplicacao();
