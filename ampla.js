// Formulários da Ampla (fábrica de pré-moldados): produção do dia, saída de carga e contagem de estoque.
// Mesmo jeito dos formulários da Golden: funciona sem sinal, guarda no celular e sobe sozinho.
(function () {
  const $ = (id) => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const C = window.CONFIG;

  // ---------- dados que vêm no link ----------
  const tarefa = (P.get("tarefa") || "").trim();
  const forma = (P.get("f") || "").toLowerCase();                 // producao | expedicao | estoque | quebra
  const nomeTarefa = P.get("nome") || "";
  const dataTarefa = (P.get("data") || "").slice(0, 10);
  const nomeFunc = (function () {
    const bruto = (P.get("func") || "").replace(/\([^)]*\)/g, "").replace(/,.*$/, "").trim();
    if (!bruto) return "";
    const partes = bruto.split(/\s+/);
    return /^(seu|dona|sr\.?|sra\.?)$/i.test(partes[0]) && partes[1] ? partes[0] + " " + partes[1] : partes[0];
  })();
  const nomeCompleto = (P.get("func") || "").trim();
  const nomes = P.getAll("peca"), ids = P.getAll("peca_id"), uns = P.getAll("peca_un");
  const pecas = nomes.map((n, i) => ({ nome: n, id: ids[i] || "", un: uns[i] || "" })).filter((p) => p.nome);
  const demo = /^demo/i.test(tarefa);

  const FORMAS = {
    producao: { titulo: "Produção do dia", formulario: "Produção (Ampla)", foto: "Foto das peças produzidas hoje",
      fotoDica: "Tire a foto na hora, mostrando as peças boas produzidas hoje.",
      passos: ["<b>Turno:</b> confira a hora de início e de fim.",
        "<b>Peças boas:</b> quantas saíram perfeitas de cada tipo. Vão para o estoque.",
        "<b>Perdas na fabricação:</b> quantas saíram fora do padrão hoje (não entram no estoque). Peça pronta que quebrou depois vai no formulário de quebras.",
        "📷 <b>Foto:</b> tire na hora, mostrando as peças produzidas.",
        "Toque no botão verde <b>Enviar</b>. Sem sinal, a Nina guarda e envia sozinha depois."] },
    expedicao: { titulo: "Saída de carga", formulario: "Expedição (Ampla)", foto: "Foto da carga no caminhão",
      fotoDica: "Tire a foto da carga já arrumada, antes de sair.",
      passos: ["<b>Para onde vai:</b> obra do grupo ou venda a terceiros.",
        "<b>Peças:</b> quantas de cada tipo estão nesta carga.",
        "<b>Local de aplicação:</b> o empreendimento onde as peças vão ser usadas.",
        "<b>Veículo e motorista:</b> preencha o que tiver.",
        "📷 <b>Foto:</b> da carga no caminhão.",
        "Toque em <b>Enviar</b>. Para outra carga, use o <b>mesmo link</b> de novo."] },
    estoque: { titulo: "Contagem de estoque", formulario: "Estoque (Ampla)", foto: "Foto do pátio",
      fotoDica: "Tire a foto do pátio mostrando as peças contadas.",
      passos: ["<b>Conte</b> as peças de cada tipo no pátio, uma por uma.",
        "Informe a <b>quantidade contada</b>. Deixe em branco a peça que não contou.",
        "📷 <b>Foto:</b> do pátio com as peças.",
        "Toque em <b>Enviar</b>. O escritório compara com o estoque do sistema."] },
    quebra: { titulo: "Quebra de peças", formulario: "Quebra (Ampla)", foto: "Foto das peças quebradas",
      fotoDica: "Tire a foto na hora, mostrando as peças quebradas.",
      passos: ["Use para <b>peça pronta</b> que quebrou no pátio, na carga ou no estoque. Perda na fabricação vai no formulário de produção.",
        "<b>Onde quebrou:</b> escolha o lugar.",
        "<b>Peças:</b> quantas quebraram de cada tipo. Elas saem do estoque.",
        "📷 <b>Foto:</b> das peças quebradas.",
        "Toque em <b>Enviar</b>. O supervisor confere e dá o de acordo."] }
  };
  const F = FORMAS[forma];

  document.addEventListener("DOMContentLoaded", () => {
    $("marca").textContent = "Ampla";
    $("empresaRodape").innerHTML = "<b>Ampla – pré-moldados</b> · grupo Golden<br>Dúvidas: " +
      (C.CONTATO_NOME || "escritório") + (C.CONTATO_WHATS ? ' · <a href="https://wa.me/' + C.CONTATO_WHATS + '">' + C.CONTATO_FONE + "</a>" : "") +
      "<br><small>" + C.ASSISTENTE + " · operada por " + C.OPERADORA + "</small>";
  });
  if (!tarefa || !F || C.ERRO_EMPRESA) { $("semTarefa").classList.remove("oculto"); return; }

  // ---------- utilidades ----------
  const num = (el) => (el && el.value !== "" ? Number(String(el.value).replace(",", ".")) : null);
  const minutos = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const agoraHHMM = () => new Date().toTimeString().slice(0, 5);
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const dataBR = (iso) => (iso || "").split("-").reverse().join("/");
  function mostrarErro(msg) {
    $("erro").textContent = msg || "";
    $("erro").classList.toggle("oculto", !msg);
    if (msg) $("erro").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function guardarLocal(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lerLocal(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  async function sha256(buf) {
    if (!(window.crypto && crypto.subtle)) return "";
    const h = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function novoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  // ---------- cabeçalho ----------
  $("titulo").textContent = nomeTarefa || F.titulo;
  $("subtitulo").textContent = F.titulo + (dataTarefa ? " · " + dataBR(dataTarefa) : "");
  document.title = F.titulo + " – " + C.ASSISTENTE;
  const ola = "Olá" + (nomeFunc ? ", " + nomeFunc : "") + "!";
  $("ninaFala").textContent = ola + " Aqui é a " + C.ASSISTENTE + ". 🦺 Use capacete, botina, luvas e óculos de proteção: sua vida em primeiro lugar! " +
    (forma === "expedicao" ? "Registre cada carga que sair da fábrica." : forma === "estoque" ? "Conte com calma: o número certo vale mais que a pressa." : forma === "quebra" ? "Quebrou alguma peça pronta? Registre aqui, com foto, para o estoque ficar certo." : "No fim do turno, conte o que foi produzido e me envie.");
  $("passos").innerHTML = F.passos.map((p) => "<li>" + p + "</li>").join("");
  $("fotoTitulo").textContent = F.foto;
  $("fotoDica").textContent = F.fotoDica;
  $("pecasTitulo").textContent = forma === "producao" ? "Peças produzidas hoje" : forma === "expedicao" ? "Peças nesta carga" : forma === "quebra" ? "Peças quebradas" : "Peças contadas no pátio";
  if (forma === "quebra") $("blocoQuebra").classList.remove("oculto");

  // ---------- blocos conforme o formulário ----------
  if (forma === "producao") {
    $("blocoTurno").classList.remove("oculto");
    $("saida").value = agoraHHMM();
    $("saida").dataset.sugerida = $("saida").value;
  }
  if (forma === "expedicao") {
    $("blocoCarga").classList.remove("oculto");
    if (nomeCompleto) $("motorista").value = nomeCompleto;
    const aplicarTipo = () => {
      const grupo = $("saidaGrupo").checked, venda = $("saidaVenda").checked;
      $("campoDestino").classList.toggle("oculto", !grupo);
      $("campoCliente").classList.toggle("oculto", !venda);
    };
    ["saidaGrupo", "saidaVenda"].forEach((id) => $(id).addEventListener("change", aplicarTipo));
  }

  // ---------- campo suspenso com filtro (usado no tipo de peça e no local de aplicação) ----------
  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const abertos = new Set();
  document.addEventListener("click", (ev) => { abertos.forEach((s) => { if (!s.el.contains(ev.target)) s.fechar(); }); });
  function criarSuspenso(cfg) {
    // cfg: { vazio, opcoes: () => [{ valor, rotulo }], vazioLista, aoEscolher(op) }
    const el = document.createElement("div"); el.className = "suspenso";
    const botao = document.createElement("button"); botao.type = "button"; botao.className = "suspensoBotao";
    const painel = document.createElement("div"); painel.className = "suspensoPainel oculto";
    const busca = document.createElement("input"); busca.type = "search"; busca.className = "suspensoBusca";
    busca.placeholder = "Digite para filtrar"; busca.autocomplete = "off";
    const lista = document.createElement("div"); lista.className = "suspensoLista";
    painel.append(busca, lista); el.append(botao, painel);
    let atual = null;
    const s = { el,
      definir(op) { atual = op; botao.innerHTML = ""; const t = document.createElement("span"); t.textContent = op ? op.rotulo : cfg.vazio; t.className = op ? "" : "vazio"; botao.append(t, Object.assign(document.createElement("span"), { textContent: "▾", className: "seta" })); },
      valor() { return atual; },
      abrir() { abertos.forEach((o) => o !== s && o.fechar()); painel.classList.remove("oculto"); abertos.add(s); busca.value = ""; filtrar(); setTimeout(() => busca.focus(), 30); },
      fechar() { painel.classList.add("oculto"); abertos.delete(s); }
    };
    function filtrar() {
      const q = semAcento(busca.value).trim();
      const ops = cfg.opcoes().filter((o) => !q || semAcento(o.rotulo).includes(q));
      lista.innerHTML = "";
      if (!ops.length) { lista.innerHTML = '<p class="dica">' + (q ? "Nada encontrado com esse nome." : cfg.vazioLista()) + "</p>"; return; }
      ops.forEach((o) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "itemPeca"; b.textContent = o.rotulo;
        b.addEventListener("click", (ev) => { ev.stopPropagation(); s.definir(o); s.fechar(); cfg.aoEscolher(o); });
        lista.appendChild(b);
      });
    }
    busca.addEventListener("input", filtrar);
    botao.addEventListener("click", (ev) => { ev.stopPropagation(); painel.classList.contains("oculto") ? s.abrir() : s.fechar(); });
    s.definir(null);
    return s;
  }

  // ---------- peças: cada linha = tipo de peça (suspenso) + quantidade ----------
  const CHAVE_CAT = "ampla:catalogo";
  let catalogo = (lerLocal(CHAVE_CAT) || {}).lista || [];
  const chavePeca = (p) => (p.id || p.nome);
  function todasPecas() {
    const m = new Map();
    catalogo.forEach((c) => m.set(chavePeca(c), c));
    pecas.forEach((p) => { if (!m.has(chavePeca(p))) m.set(chavePeca(p), { nome: p.nome, id: p.id, un: p.un }); });
    return Array.from(m.values()).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  }
  const rotuloPeca = (p) => p.nome + (p.un ? " (" + p.un + ")" : "");
  const linhas = [];
  const ativas = () => linhas.filter((l) => !l.removida);
  function atualizarRemover() { const n = ativas().length; ativas().forEach((l) => l.tirar.classList.toggle("oculto", n < 2)); }
  function novaLinha(peca, q, pe) {
    const idx = linhas.length;
    const l = { idx, peca: peca || null, removida: false };
    const d = document.createElement("div"); d.className = "linhaPeca";
    const topo = document.createElement("div"); topo.className = "linhaTopo";
    const rot = document.createElement("label"); rot.textContent = "Tipo de peça";
    l.tirar = document.createElement("button"); l.tirar.type = "button"; l.tirar.className = "tirar"; l.tirar.textContent = "✕ tirar";
    l.tirar.addEventListener("click", () => { l.removida = true; d.remove(); atualizarRemover(); salvarRascunho(); });
    topo.append(rot, l.tirar);
    l.sus = criarSuspenso({
      vazio: "Escolha a peça",
      opcoes: () => { const usadas = new Set(ativas().filter((o) => o !== l && o.peca).map((o) => chavePeca(o.peca))); return todasPecas().filter((p) => !usadas.has(chavePeca(p))).map((p) => ({ valor: p, rotulo: rotuloPeca(p) })); },
      vazioLista: () => navigator.onLine ? "Nenhuma peça cadastrada ainda. Avise o escritório." : "Sem sinal: a lista aparece quando o celular tiver sinal uma vez.",
      aoEscolher: (o) => { l.peca = o.valor; salvarRascunho(); mostrarErro(""); const el = $("q" + idx); if (el) el.focus(); }
    });
    if (l.peca) l.sus.definir({ valor: l.peca, rotulo: rotuloPeca(l.peca) });
    const campo = (id, rotulo, valor) => {
      const c = document.createElement("div"); c.className = "campo";
      c.innerHTML = '<label></label><input type="number" inputmode="decimal" step="any" min="0" class="qtd">';
      c.querySelector("label").textContent = rotulo; c.querySelector("label").htmlFor = id;
      const i = c.querySelector("input"); i.id = id; if (valor != null && valor !== "") i.value = valor;
      return c;
    };
    const g = document.createElement("div"); g.className = forma === "producao" ? "duas" : "";
    if (forma === "producao") g.append(campo("q" + idx, "Peças boas", q), campo("p" + idx, "Perdas na fabricação", pe));
    else g.append(campo("q" + idx, forma === "expedicao" ? "Quantidade de peças" : forma === "quebra" ? "Quantidade quebrada" : "Quantidade contada", q));
    d.append(topo, l.sus.el, g);
    $("pecas").appendChild(d);
    linhas.push(l);
    atualizarRemover();
    return l;
  }
  $("maisPeca").addEventListener("click", (ev) => { ev.stopPropagation(); const l = novaLinha(null); salvarRascunho(); l.sus.abrir(); });
  async function carregarCatalogo() {
    if (!C.PECAS_URL || !navigator.onLine) return;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(C.PECAS_URL, { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = await r.json();
      if (Array.isArray(lista)) {
        catalogo = lista.filter((c) => c && c.nome);
        guardarLocal(CHAVE_CAT, { quando: new Date().toISOString(), lista: catalogo });
      }
    } catch (e) { /* sem resposta: fica com a lista guardada */ }
  }

  // ---------- local de aplicação (empreendimentos do grupo), também em suspenso ----------
  const CHAVE_LOC = "ampla:locais";
  const LOCAIS_PADRAO = ["Bosque dos Ipês I", "Bosque dos Ipês 2", "Bosque dos Ipês 3", "Novo Horizonte 6", "Novo Horizonte 7", "Vitória"];
  let locais = (lerLocal(CHAVE_LOC) || {}).lista || LOCAIS_PADRAO;
  const susLocal = criarSuspenso({
    vazio: "Escolha o empreendimento",
    opcoes: () => locais.map((n) => ({ valor: n, rotulo: n })),
    vazioLista: () => "Nenhum empreendimento na lista.",
    aoEscolher: (o) => { $("destino").value = o.valor; salvarRascunho(); mostrarErro(""); }
  });
  $("suspensoLocal").appendChild(susLocal.el);
  async function carregarLocais() {
    if (!C.PECAS_URL || !navigator.onLine) return;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=locais", { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = (await r.json()).map((x) => x && x.nome).filter(Boolean);
      if (lista.length) { locais = lista; guardarLocal(CHAVE_LOC, { quando: new Date().toISOString(), lista }); }
    } catch (e) { /* fica com a lista guardada */ }
  }

  // ---------- responsável pela expedição (equipe ativa da Ampla), em suspenso com filtro ----------
  const CHAVE_EQ = "ampla:equipe";
  const OUTRO = "__outro__";
  let equipe = (lerLocal(CHAVE_EQ) || {}).lista || [];
  const susResp = criarSuspenso({
    vazio: "Escolha quem liberou a carga",
    opcoes: () => equipe.map((p) => ({ valor: p.id, rotulo: p.nome })).concat([{ valor: OUTRO, rotulo: "Não está na lista (escrever o nome)" }]),
    vazioLista: () => "Lista ainda não carregada.",
    aoEscolher: (o) => {
      const outro = o.valor === OUTRO;
      $("respId").value = outro ? "" : o.valor;
      $("respNome").value = outro ? OUTRO : o.rotulo;
      $("respOutro").classList.toggle("oculto", !outro);
      if (outro) setTimeout(() => $("respOutro").focus(), 30);
      salvarRascunho(); mostrarErro("");
    }
  });
  $("suspensoResp").appendChild(susResp.el);
  async function carregarEquipe() {
    if (!C.PECAS_URL || !navigator.onLine || !tarefa || demo) return;
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 10000);
      const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=equipe&tarefa=" + encodeURIComponent(tarefa), { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = JSON.parse(await r.text());
      if (Array.isArray(lista)) {
        equipe = lista.filter((p) => p && p.id && p.nome && /^[0-9a-f]{32}$/i.test(p.id));
        guardarLocal(CHAVE_EQ, { quando: new Date().toISOString(), lista: equipe });
      }
    } catch (e) { /* sem resposta: fica com a lista guardada */ }
  }
  function responsavel() {
    const nome = $("respNome").value;
    if (nome === OUTRO) return { id: "", nome: $("respOutro").value.replace(/["\\]/g, "").trim() };
    return { id: $("respId").value, nome };
  }

  // ---------- rascunho no celular (não perde o que digitou se fechar) ----------
  const chaveRascunho = "ampla:" + forma + ":" + tarefa;
  const campos = () => Array.from(document.querySelectorAll("#form input:not([type=file]):not([type=radio]):not(.qtd):not(.suspensoBusca), #form textarea, #form select"));
  (function restaurar() {
    const r = lerLocal(chaveRascunho) || {};
    if (Array.isArray(r.__linhas) && r.__linhas.length) r.__linhas.forEach((x) => novaLinha(x.peca, x.q, x.p));
    else if (pecas.length) pecas.forEach((p) => novaLinha({ nome: p.nome, id: p.id, un: p.un }));
    else novaLinha(null);
    campos().forEach((el) => { if (r[el.id] != null && r[el.id] !== "") el.value = r[el.id]; });
    if ($("destino").value) susLocal.definir({ valor: $("destino").value, rotulo: $("destino").value });
    if ($("respNome").value === OUTRO) { susResp.definir({ valor: OUTRO, rotulo: "Não está na lista (escrever o nome)" }); $("respOutro").classList.remove("oculto"); }
    else if ($("respNome").value) susResp.definir({ valor: $("respId").value, rotulo: $("respNome").value });
    if (r.tipoSaida) { const el = document.querySelector('input[name=tipoSaida][value="' + r.tipoSaida + '"]'); if (el) { el.checked = true; el.dispatchEvent(new Event("change")); } }
  })();
  $("form").addEventListener("input", salvarRascunho);
  $("form").addEventListener("change", salvarRascunho);
  function salvarRascunho() {
    const r = {};
    campos().forEach((el) => (r[el.id] = el.value));
    const t = document.querySelector("input[name=tipoSaida]:checked");
    if (t) r.tipoSaida = t.value;
    r.__linhas = ativas().map((l) => ({ peca: l.peca, q: ($("q" + l.idx) || {}).value || "", p: ($("p" + l.idx) || {}).value || "" }));
    guardarLocal(chaveRascunho, r);
  }

  // ---------- foto ----------
  let foto = null;
  function carregarImagem(file) {
    return new Promise((ok, erro) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { ok(img); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      img.onerror = erro;
      img.src = url;
    });
  }
  async function reduzir(file) {
    const img = await carregarImagem(file);
    const escala = Math.min(1, C.FOTO_LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * escala), h = Math.round(img.naturalHeight * escala);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const carimbo = new Date().toLocaleString("pt-BR") + " · Ampla · " + F.titulo;
    const fs = Math.max(14, Math.round(w / 45));
    ctx.font = "bold " + fs + "px sans-serif";
    ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(0, h - fs * 1.8, ctx.measureText(carimbo).width + fs, fs * 1.8);
    ctx.fillStyle = "#fff";
    ctx.fillText(carimbo, fs / 2, h - fs * 0.6);
    return cv.toDataURL("image/jpeg", C.FOTO_QUALIDADE);
  }
  $("foto").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const recusa = window.fotoRecusada ? window.fotoRecusada(file) : "";
    if (recusa) { ev.target.value = ""; mostrarErro(recusa); return; }
    $("botaoFoto").textContent = "Preparando a foto…";
    try {
      const hash = await sha256(await file.arrayBuffer());
      const dataUrl = await reduzir(file);
      foto = { base64: dataUrl.split(",")[1], hash, tiradaEm: file.lastModified ? new Date(file.lastModified).toISOString() : "" };
      $("previa").src = dataUrl;
      $("previa").classList.remove("oculto");
      $("botaoFoto").textContent = "📷 Tirar outra foto";
      mostrarErro("");
    } catch (e) {
      foto = null;
      $("botaoFoto").textContent = "📷 Tirar foto";
      mostrarErro("Não consegui ler a foto. Tente tirar de novo.");
    }
  });

  // ---------- validação ----------
  function itens() {
    return ativas().filter((l) => l.peca).map((l) => ({
      peca: l.peca.nome, peca_id: l.peca.id || "", unidade: l.peca.un || "",
      quantidade: num($("q" + l.idx)),
      perdas: forma === "producao" ? num($("p" + l.idx)) : null
    }));
  }
  function conferirLinhas() {
    const at = ativas();
    for (let k = 0; k < at.length; k++) {
      const l = at[k];
      const temNumero = num($("q" + l.idx)) !== null || (forma === "producao" && num($("p" + l.idx)) !== null);
      if (!l.peca && temNumero) return "Escolha o tipo de peça na linha " + (k + 1) + ".";
    }
    if (!at.some((l) => l.peca)) return "Escolha o tipo de pelo menos uma peça.";
    return "";
  }
  function validar() {
    const lista = itens();
    const erroLinhas = conferirLinhas();
    if (forma === "producao") {
      const e = $("entrada").value, s = $("saida").value;
      if (!e) return "Preencha a hora de início do turno.";
      if (!s) return "Preencha a hora de fim do turno.";
      if (minutos(s) <= minutos(e)) return "O fim precisa ser depois do início (" + e + ").";
      if (minutos(s) > minutos(agoraHHMM()) + 2) return "O fim não pode ser depois de agora (" + agoraHHMM() + ").";
      if (erroLinhas) return erroLinhas;
      if (!lista.some((x) => (x.quantidade || 0) > 0 || (x.perdas || 0) > 0)) return "Informe a produção de pelo menos uma peça.";
    }
    if (forma === "expedicao") {
      const t = document.querySelector("input[name=tipoSaida]:checked");
      if (!t) return "Escolha para onde vai a carga: obra do grupo ou venda a terceiros.";
      if (t.value === "Obra do grupo" && !$("destino").value) return "Escolha o local de aplicação (empreendimento).";
      if (t.value === "Venda a terceiros" && !$("cliente").value.trim()) return "Escreva o nome do cliente.";
      if (!responsavel().nome) return "Escolha o responsável pela expedição.";
      if (erroLinhas) return erroLinhas;
      if (!lista.some((x) => (x.quantidade || 0) > 0)) return "Informe a quantidade de pelo menos uma peça.";
    }
    if (forma === "quebra") {
      if (!document.querySelector("input[name=ondeQuebrou]:checked")) return "Escolha onde as peças quebraram.";
      if (erroLinhas) return erroLinhas;
      if (!lista.some((x) => (x.quantidade || 0) > 0)) return "Informe quantas peças quebraram.";
    }
    if (forma === "estoque") {
      if (erroLinhas) return erroLinhas;
      if (!lista.some((x) => x.quantidade !== null)) return "Informe a contagem de pelo menos uma peça.";
    }
    if (lista.some((x) => (x.quantidade !== null && x.quantidade < 0) || (x.perdas !== null && x.perdas < 0))) return "As quantidades não podem ser negativas.";
    if (!foto) return "Tire a foto antes de enviar.";
    return "";
  }

  // ---------- fila / sinal ----------
  function atualizarSinal() {
    const on = navigator.onLine;
    $("sinal").textContent = on ? "Com sinal" : "Sem sinal";
    $("sinal").classList.toggle("off", !on);
    $("avisoOffline").classList.toggle("oculto", on);
  }
  window.addEventListener("online", atualizarSinal);
  window.addEventListener("offline", atualizarSinal);
  atualizarSinal();
  async function mostrarFila() {
    const n = await Fila.contar();
    $("filaTxt").textContent = n ? (n === 1 ? "1 envio guardado no celular, esperando sinal." : n + " envios guardados no celular, esperando sinal.") : "";
  }
  document.addEventListener("fila-mudou", mostrarFila);
  mostrarFila();
  if (navigator.onLine) Fila.sincronizar();

  // ---------- enviar ----------
  async function enviar() {
    const msg = validar();
    mostrarErro(msg);
    if (msg) return;
    $("principal").disabled = true;
    $("principal").textContent = "Guardando…";
    const agora = new Date();
    const t = document.querySelector("input[name=tipoSaida]:checked");
    const lista = itens().filter((x) => x.quantidade !== null || (x.perdas || 0) > 0);
    const envio = {
      id: novoId(),
      versao: 1,
      evento: "ampla",
      ampla_tipo: forma,
      formulario: F.formulario,
      emp: C.EMP, envio_url: C.AMPLA_URL || C.ENVIO_URL,
      criado_em: agora.toISOString(),
      tarefa, nome_tarefa: nomeTarefa, data_tarefa: dataTarefa,
      dia: hojeISO(),
      entrada: forma === "producao" ? $("entrada").value : "",
      saida: forma === "producao" ? $("saida").value : "",
      itens: lista,
      total_quantidade: lista.reduce((s, x) => s + (x.quantidade || 0), 0),
      total_perdas: lista.reduce((s, x) => s + (x.perdas || 0), 0),
      tipo_saida: t ? t.value : "",
      destino: forma === "expedicao" && t && t.value === "Obra do grupo" ? $("destino").value : "",
      cliente: forma === "expedicao" && t && t.value === "Venda a terceiros" ? $("cliente").value.trim() : "",
      nota_fiscal: "",
      veiculo_txt: forma === "expedicao" ? $("veiculo").value.trim() : "",
      motorista_txt: forma === "expedicao" ? $("motorista").value.trim() : "",
      responsavel_id: forma === "expedicao" ? responsavel().id : "",
      responsavel_nome: forma === "expedicao" ? responsavel().nome : "",
      onde_quebrou: forma === "quebra" ? ((document.querySelector("input[name=ondeQuebrou]:checked") || {}).value || "") : "",
      observacoes: $("obs").value.trim(),
      hora_celular: agora.toISOString(),
      foto_base64: foto.base64,
      foto_hash: foto.hash,
      foto_tirada_em: foto.tiradaEm,
      offline_no_envio: !navigator.onLine
    };
    // resumo em texto (vai para as observações do apontamento e para o supervisor)
    envio.resumo = lista.map((x) => x.peca + ": " + (x.quantidade ?? 0) + (forma === "producao" ? " boas / " + (x.perdas || 0) + " perdas" : "")).join("; ");
    if (demo) { telaPronta("Este é um modelo de demonstração: nada foi enviado."); return; }
    try {
      await Fila.guardar(envio);
    } catch (e) {
      $("principal").disabled = false;
      $("principal").textContent = "Enviar";
      mostrarErro("O celular está sem espaço para guardar o envio. Libere espaço e tente de novo.");
      return;
    }
    guardarLocal(chaveRascunho, null);
    document.dispatchEvent(new CustomEvent("fila-mudou"));
    const subiu = navigator.onLine ? await Fila.sincronizar() : 0;
    const restantes = await Fila.contar();
    telaPronta(subiu && !restantes
      ? "A " + C.ASSISTENTE + " já enviou."
      : "A " + C.ASSISTENTE + " guardou no celular. Sobe sozinho quando tiver sinal — se demorar, abra este link de novo com sinal.");
  }
  function telaPronta(msg) {
    $("tela").classList.add("oculto");
    $("rodape").classList.add("oculto");
    $("pronto").classList.remove("oculto");
    $("prontoTitulo").textContent = forma === "expedicao" ? "Carga registrada ✅" : forma === "estoque" ? "Contagem enviada ✅" : forma === "quebra" ? "Quebra registrada ✅" : "Produção enviada ✅";
    $("msgPronto").textContent = msg;
    $("prontoSub").textContent = forma === "expedicao"
      ? "Para registrar outra carga, toque em Registrar outra carga. O supervisor confere cada envio."
      : "O supervisor vai conferir e dar o \"de acordo\".";
    $("novo").textContent = forma === "expedicao" ? "Registrar outra carga" : "Voltar";
    window.scrollTo(0, 0);
  }

  $("principal").addEventListener("click", enviar);
  $("novo").addEventListener("click", () => location.reload());
  if (demo) {
    const av = document.createElement("div");
    av.className = "aviso atencao";
    av.textContent = "Modelo de demonstração: pode preencher à vontade, nada será enviado.";
    $("tela").insertBefore(av, $("tela").firstChild);
  }
  $("tela").classList.remove("oculto");
  $("rodape").classList.remove("oculto");
  if (!demo && window.ninaValidade) window.ninaValidade({ tarefa: tarefa, data: dataTarefa, func: P.get("func") || "" });
  carregarCatalogo();
  window.addEventListener("online", carregarCatalogo);
  if (forma === "expedicao") { carregarLocais(); carregarEquipe(); window.addEventListener("online", () => { carregarLocais(); carregarEquipe(); }); }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
