// Formulários da Ampla (fábrica de pré-moldados): produção do dia, saída de carga e contagem de estoque.
// Mesmo jeito dos formulários da Golden: funciona sem sinal, guarda no celular e sobe sozinho.
(function () {
  const $ = (id) => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const C = window.CONFIG;

  // ---------- dados que vêm no link ----------
  const tarefa = (P.get("tarefa") || "").trim();
  const forma = (P.get("f") || "").toLowerCase();                 // producao | expedicao | estoque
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
        "<b>Perdas:</b> quantas quebraram ou saíram fora do padrão.",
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
        "Toque em <b>Enviar</b>. O escritório compara com o estoque do sistema."] }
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
    (forma === "expedicao" ? "Registre cada carga que sair da fábrica." : forma === "estoque" ? "Conte com calma: o número certo vale mais que a pressa." : "No fim do turno, conte o que foi produzido e me envie.");
  $("passos").innerHTML = F.passos.map((p) => "<li>" + p + "</li>").join("");
  $("fotoTitulo").textContent = F.foto;
  $("fotoDica").textContent = F.fotoDica;
  $("pecasTitulo").textContent = forma === "producao" ? "Peças produzidas hoje" : forma === "expedicao" ? "Peças nesta carga" : "Peças contadas no pátio";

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

  // peças: as do link + as escolhidas na busca do catálogo
  function desenharPeca(p, i, removivel) {
    const d = document.createElement("div");
    d.className = "peca";
    d.id = "peca" + i;
    const h = document.createElement("h3");
    h.textContent = p.nome + (p.un ? " (" + p.un + ")" : "");
    if (removivel) {
      const x = document.createElement("button");
      x.type = "button"; x.className = "tirar"; x.textContent = "✕ tirar";
      x.addEventListener("click", () => { p.removido = true; d.remove(); salvarRascunho(); atualizarSemPecas(); filtrarCatalogo(); });
      h.appendChild(x);
    }
    d.appendChild(h);
    const campo = (id, rot) => {
      const c = document.createElement("div");
      c.className = "campo";
      c.innerHTML = '<label></label><input type="number" inputmode="decimal" step="any" min="0">';
      c.querySelector("label").textContent = rot;
      c.querySelector("label").htmlFor = id;
      c.querySelector("input").id = id;
      return c;
    };
    if (forma === "producao") {
      const g = document.createElement("div"); g.className = "duas";
      g.append(campo("q" + i, "Peças boas"), campo("p" + i, "Perdas"));
      d.appendChild(g);
    } else {
      d.appendChild(campo("q" + i, forma === "expedicao" ? "Quantidade na carga" : "Quantidade contada"));
    }
    $("pecas").appendChild(d);
    return d;
  }
  const ativas = () => pecas.filter((p) => !p.removido);
  function atualizarSemPecas() { $("semPecas").classList.toggle("oculto", ativas().length > 0); }
  pecas.forEach((p, i) => desenharPeca(p, i, false));
  atualizarSemPecas();

  // catálogo de peças cadastradas (busca com filtro). Guarda no celular para funcionar sem sinal.
  const CHAVE_CAT = "ampla:catalogo";
  let catalogo = (lerLocal(CHAVE_CAT) || {}).lista || [];
  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function adicionarDoCatalogo(item, focar) {
    const ja = pecas.find((p) => !p.removido && (p.id ? p.id === item.id : p.nome === item.nome));
    if (ja) { const el = $("q" + pecas.indexOf(ja)); if (el && focar) el.focus(); return; }
    const p = { nome: item.nome, id: item.id || "", un: item.un || "", extra: true };
    pecas.push(p);
    desenharPeca(p, pecas.length - 1, true);
    atualizarSemPecas();
    salvarRascunho();
    if (focar) { const el = $("q" + (pecas.length - 1)); if (el) el.focus(); }
  }
  function filtrarCatalogo() {
    const q = semAcento($("buscaPeca").value).trim();
    const usadas = new Set(ativas().map((p) => p.id || p.nome));
    const lista = catalogo.filter((c) => !usadas.has(c.id || c.nome) && (!q || semAcento(c.nome).includes(q)));
    const box = $("resultadosPeca");
    box.innerHTML = "";
    if (!catalogo.length) {
      box.innerHTML = '<p class="dica">' + (navigator.onLine ? "Carregando a lista de peças…" : "Sem sinal: a lista de peças aparece quando o celular tiver sinal uma vez.") + "</p>";
      return;
    }
    if (!lista.length) { box.innerHTML = '<p class="dica">Nenhuma peça encontrada com esse nome.</p>'; return; }
    lista.slice(0, 30).forEach((c) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "itemPeca";
      b.textContent = "+ " + c.nome + (c.un ? " (" + c.un + ")" : "");
      b.addEventListener("click", () => { adicionarDoCatalogo(c, true); $("buscaPeca").value = ""; filtrarCatalogo(); });
      box.appendChild(b);
    });
    if (lista.length > 30) box.insertAdjacentHTML("beforeend", '<p class="dica">Mais ' + (lista.length - 30) + ' peças: digite parte do nome para filtrar.</p>');
  }
  async function carregarCatalogo() {
    if (!C.PECAS_URL || !navigator.onLine) { filtrarCatalogo(); return; }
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
    filtrarCatalogo();
  }
  $("buscaPeca").addEventListener("input", filtrarCatalogo);

  // local de aplicação (empreendimentos do grupo), em forma de busca. Também guarda no celular.
  const CHAVE_LOC = "ampla:locais";
  const LOCAIS_PADRAO = ["Bosque dos Ipês I", "Bosque dos Ipês 2", "Bosque dos Ipês 3", "Corporativo", "Novo Horizonte 6", "Novo Horizonte 7", "Vitória"];
  let locais = (lerLocal(CHAVE_LOC) || {}).lista || LOCAIS_PADRAO;
  function mostrarLocal() {
    const v = $("destino").value;
    $("localNome").textContent = v ? "📍 " + v : "";
    $("localEscolhido").classList.toggle("oculto", !v);
    $("caixaLocal").classList.toggle("oculto", !!v);
    if (!v) filtrarLocais();
  }
  function filtrarLocais() {
    const q = semAcento($("buscaLocal").value).trim();
    const lista = locais.filter((n) => !q || semAcento(n).includes(q));
    const box = $("resultadosLocal");
    box.innerHTML = "";
    if (!lista.length) { box.innerHTML = '<p class="dica">Nenhum empreendimento com esse nome.</p>'; return; }
    lista.forEach((n) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "itemPeca"; b.textContent = n;
      b.addEventListener("click", () => { $("destino").value = n; $("buscaLocal").value = ""; mostrarLocal(); salvarRascunho(); mostrarErro(""); });
      box.appendChild(b);
    });
  }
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
    if (!$("destino").value) filtrarLocais();
  }
  $("buscaLocal").addEventListener("input", filtrarLocais);
  $("trocarLocal").addEventListener("click", () => { $("destino").value = ""; mostrarLocal(); salvarRascunho(); $("buscaLocal").focus(); });

  // rascunho no celular (não perde o que digitou se fechar)
  const chaveRascunho = "ampla:" + forma + ":" + tarefa;
  const campos = () => Array.from(document.querySelectorAll("#form input:not([type=file]):not([type=radio]):not(#buscaPeca):not(#buscaLocal), #form textarea, #form select"));
  (function restaurar() {
    const r = lerLocal(chaveRascunho) || {};
    (r.__extras || []).forEach((x) => adicionarDoCatalogo(x, false));
    campos().forEach((el) => { if (r[el.id] != null && r[el.id] !== "") el.value = r[el.id]; });
    if (r.tipoSaida) { const el = document.querySelector('input[name=tipoSaida][value="' + r.tipoSaida + '"]'); if (el) { el.checked = true; el.dispatchEvent(new Event("change")); } }
  })();
  $("form").addEventListener("input", salvarRascunho);
  $("form").addEventListener("change", salvarRascunho);
  function salvarRascunho() {
    const r = {};
    campos().forEach((el) => (r[el.id] = el.value));
    const t = document.querySelector("input[name=tipoSaida]:checked");
    if (t) r.tipoSaida = t.value;
    r.__extras = pecas.filter((p) => p.extra && !p.removido).map((p) => ({ nome: p.nome, id: p.id, un: p.un }));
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
    return pecas.map((p, i) => p.removido ? null : ({
      peca: p.nome, peca_id: p.id, unidade: p.un,
      quantidade: num($("q" + i)),
      perdas: forma === "producao" ? num($("p" + i)) : null
    })).filter(Boolean);
  }
  function validar() {
    const lista = itens();
    if (forma === "producao") {
      const e = $("entrada").value, s = $("saida").value;
      if (!e) return "Preencha a hora de início do turno.";
      if (!s) return "Preencha a hora de fim do turno.";
      if (minutos(s) <= minutos(e)) return "O fim precisa ser depois do início (" + e + ").";
      if (minutos(s) > minutos(agoraHHMM()) + 2) return "O fim não pode ser depois de agora (" + agoraHHMM() + ").";
      if (!lista.length) return "Escolha pelo menos uma peça na lista.";
      if (!lista.some((x) => (x.quantidade || 0) > 0 || (x.perdas || 0) > 0)) return "Informe a produção de pelo menos uma peça.";
    }
    if (forma === "expedicao") {
      const t = document.querySelector("input[name=tipoSaida]:checked");
      if (!t) return "Escolha para onde vai a carga: obra do grupo ou venda a terceiros.";
      if (t.value === "Obra do grupo" && !$("destino").value) return "Escolha o local de aplicação (empreendimento).";
      if (t.value === "Venda a terceiros" && !$("cliente").value.trim()) return "Escreva o nome do cliente.";
      if (!lista.length) return "Escolha pelo menos uma peça na lista.";
      if (!lista.some((x) => (x.quantidade || 0) > 0)) return "Informe a quantidade de pelo menos uma peça.";
    }
    if (forma === "estoque") {
      if (!lista.length) return "Escolha pelo menos uma peça na lista.";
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
    $("prontoTitulo").textContent = forma === "expedicao" ? "Carga registrada ✅" : forma === "estoque" ? "Contagem enviada ✅" : "Produção enviada ✅";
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
  carregarCatalogo();
  window.addEventListener("online", carregarCatalogo);
  if (forma === "expedicao") { mostrarLocal(); carregarLocais(); window.addEventListener("online", carregarLocais); }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
