// Abastecimento de frota (diesel): veículo (KM) ou máquina (horímetro), litros, responsável e foto da bomba.
// Funciona sem sinal: guarda no celular e sobe sozinho. Link: abastecimento.html?k=CHAVE
(function () {
  const $ = (id) => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const C = window.CONFIG;
  const chave = (P.get("k") || "").trim();
  const demo = chave === "demo";

  document.addEventListener("DOMContentLoaded", () => { $("empresa").textContent = "Abastecimento de frota"; });
  if (!chave || C.ERRO_EMPRESA) { $("semChave").classList.remove("oculto"); return; }

  // ---------- utilidades ----------
  const num = (el) => (el && el.value !== "" ? Number(String(el.value).replace(",", ".")) : null);
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function mostrarErro(msg) { $("erro").textContent = msg || ""; $("erro").classList.toggle("oculto", !msg); if (msg) $("erro").scrollIntoView({ behavior: "smooth", block: "center" }); }
  function guardarLocal(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lerLocal(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  async function sha256(buf) { if (!(window.crypto && crypto.subtle)) return ""; const h = await crypto.subtle.digest("SHA-256", buf); return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
  const novoId = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));

  $("subtitulo").textContent = new Date().toLocaleDateString("pt-BR");
  document.title = "Abastecimento – " + C.ASSISTENTE;
  $("ninaFala").textContent = "Olá! Aqui é a " + C.ASSISTENTE + ". ⛽ Motor desligado, sem celular perto da bomba na hora de abastecer e sem fumar. Registre cada abastecimento com a foto da bomba.";

  // ---------- suspenso com filtro ----------
  const abertos = new Set();
  document.addEventListener("click", (ev) => { abertos.forEach((s) => { if (!s.el.contains(ev.target)) s.fechar(); }); });
  function criarSuspenso(cfg) {
    const el = document.createElement("div"); el.className = "suspenso";
    const botao = document.createElement("button"); botao.type = "button"; botao.className = "suspensoBotao";
    const painel = document.createElement("div"); painel.className = "suspensoPainel oculto";
    const busca = document.createElement("input"); busca.type = "search"; busca.className = "suspensoBusca"; busca.placeholder = "Digite para filtrar"; busca.autocomplete = "off";
    const lista = document.createElement("div"); lista.className = "suspensoLista";
    if (cfg.semBusca) busca.classList.add("oculto");
    painel.append(busca, lista); el.append(botao, painel);
    const s = { el,
      definir(op) { botao.innerHTML = ""; const t = document.createElement("span"); t.textContent = op ? op.rotulo : cfg.vazio; t.className = op ? "" : "vazio"; botao.append(t, Object.assign(document.createElement("span"), { textContent: "▾", className: "seta" })); },
      abrir() { abertos.forEach((o) => o !== s && o.fechar()); painel.classList.remove("oculto"); abertos.add(s); busca.value = ""; filtrar(); if (!cfg.semBusca) setTimeout(() => busca.focus(), 30); },
      fechar() { painel.classList.add("oculto"); abertos.delete(s); }
    };
    function filtrar() {
      const q = semAcento(busca.value).trim();
      const ops = cfg.opcoes().filter((o) => o.fixo || !q || semAcento(o.rotulo).includes(q));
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

  // ---------- frota cadastrada (veículos e máquinas), guardada no celular ----------
  const CHAVE_FROTA = "abast:frota";
  let frota = (lerLocal(CHAVE_FROTA) || {}).lista || [];
  const ehVeiculo = (f) => f.med === "Odômetro (KM)" || (f.cat === "Veículo" && f.med !== "Horímetro");
  const ehMaquina = (f) => f.med === "Horímetro" || (f.cat === "Máquina pesada" && f.med !== "Odômetro (KM)");
  async function carregarFrota() {
    if (!C.PECAS_URL || !navigator.onLine) return;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=frota", { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = await r.json();
      if (Array.isArray(lista)) { frota = lista.filter((f) => f && f.nome); guardarLocal(CHAVE_FROTA, { quando: new Date().toISOString(), lista: frota }); }
    } catch (e) { /* fica com a lista guardada */ }
  }
  const OUTRO = { id: "", nome: "", outro: true };

  const tipo = () => { const t = document.querySelector("input[name=tipo]:checked"); return t ? t.value : ""; };
  const susItem = criarSuspenso({
    vazio: "Escolha na lista",
    opcoes: () => {
      const v = tipo() === "Veículo";
      const ops = frota.filter((f) => (v ? ehVeiculo(f) : ehMaquina(f))).map((f) => ({ valor: f, rotulo: f.nome }));
      ops.push({ valor: OUTRO, rotulo: "Outro (não cadastrado / terceiros)", fixo: true });
      return ops;
    },
    vazioLista: () => "Nenhum cadastrado.",
    aoEscolher: (o) => escolherItem(o.valor, true)
  });
  $("suspensoItem").appendChild(susItem.el);
  const FROTAS = [{ valor: "Própria", rotulo: "Própria" }, { valor: "Terceiros", rotulo: "Terceiros" }];
  const susFrota = criarSuspenso({ vazio: "Escolha", semBusca: true, opcoes: () => FROTAS, vazioLista: () => "", aoEscolher: (o) => { $("frota").value = o.valor; salvarRascunho(); } });
  $("suspensoFrota").appendChild(susFrota.el);

  function escolherItem(f, sugerir) {
    $("itemId").value = f.outro ? "" : (f.id || "");
    $("itemNome").value = f.outro ? "" : f.nome;
    $("campoOutro").classList.toggle("oculto", !f.outro);
    if (sugerir && !f.outro) {
      // sugere a frota e a medição inicial a partir do cadastro
      const fr = f.prop === "Própria" ? "Própria" : f.prop === "Alugada" ? "Terceiros" : "";
      if (fr) { $("frota").value = fr; susFrota.definir({ valor: fr, rotulo: fr }); }
      const ult = tipo() === "Veículo" ? f.km : f.hor;
      if (ult != null && ult !== "" && $("ini").value === "") $("ini").value = ult;
      $("dicaMedida").textContent = ult != null && ult !== "" ? "Último registrado no sistema: " + ult + (tipo() === "Veículo" ? " km" : " h") + "." : "";
    }
    if (sugerir && f.outro) { $("frota").value = "Terceiros"; susFrota.definir({ valor: "Terceiros", rotulo: "Terceiros" }); $("outroNome").focus(); }
    salvarRascunho(); mostrarErro("");
  }
  function aplicarTipo(limpar) {
    const t = tipo();
    $("blocoItem").classList.toggle("oculto", !t);
    if (!t) return;
    const v = t === "Veículo";
    $("itemTitulo").textContent = v ? "Veículo" : "Máquina";
    $("itemRotulo").textContent = v ? "Qual veículo" : "Qual máquina";
    $("iniRotulo").textContent = v ? "KM inicial" : "Horímetro inicial";
    $("fimRotulo").textContent = v ? "KM final" : "Horímetro final";
    if (limpar) { $("itemId").value = ""; $("itemNome").value = ""; $("outroNome").value = ""; $("ini").value = ""; $("fim").value = ""; $("dicaMedida").textContent = ""; $("campoOutro").classList.add("oculto"); susItem.definir(null); }
  }
  ["tipoVeiculo", "tipoMaquina"].forEach((id) => $(id).addEventListener("change", () => { aplicarTipo(true); salvarRascunho(); }));

  // ---------- rascunho ----------
  const CHAVE_RASC = "abast:rascunho";
  const campos = () => Array.from(document.querySelectorAll("#form input:not([type=file]):not([type=radio]):not(.suspensoBusca), #form textarea"));
  function salvarRascunho() {
    const r = {}; campos().forEach((el) => (r[el.id] = el.value));
    r.tipo = tipo(); r.outro = !$("campoOutro").classList.contains("oculto");
    guardarLocal(CHAVE_RASC, r);
  }
  (function restaurar() {
    const r = lerLocal(CHAVE_RASC) || {};
    if (r.tipo) { const el = document.querySelector('input[name=tipo][value="' + r.tipo + '"]'); if (el) el.checked = true; aplicarTipo(false); }
    campos().forEach((el) => { if (r[el.id] != null && r[el.id] !== "") el.value = r[el.id]; });
    if (r.outro) { $("campoOutro").classList.remove("oculto"); susItem.definir({ rotulo: "Outro (não cadastrado / terceiros)" }); }
    else if ($("itemNome").value) susItem.definir({ rotulo: $("itemNome").value });
    if ($("frota").value) susFrota.definir({ rotulo: $("frota").value });
    if (!$("responsavel").value) $("responsavel").value = (lerLocal("abast:responsavel") || P.get("resp") || "");
  })();
  $("form").addEventListener("input", salvarRascunho);
  $("form").addEventListener("change", salvarRascunho);

  // ---------- foto ----------
  let foto = null;
  function carregarImagem(file) { return new Promise((ok, erro) => { const url = URL.createObjectURL(file); const img = new Image(); img.onload = () => { ok(img); setTimeout(() => URL.revokeObjectURL(url), 1000); }; img.onerror = erro; img.src = url; }); }
  async function reduzir(file) {
    const img = await carregarImagem(file);
    const escala = Math.min(1, C.FOTO_LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * escala), h = Math.round(img.naturalHeight * escala);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0, w, h);
    const carimbo = new Date().toLocaleString("pt-BR") + " · Abastecimento";
    const fs = Math.max(14, Math.round(w / 45));
    ctx.font = "bold " + fs + "px sans-serif"; ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(0, h - fs * 1.8, ctx.measureText(carimbo).width + fs, fs * 1.8);
    ctx.fillStyle = "#fff"; ctx.fillText(carimbo, fs / 2, h - fs * 0.6);
    return cv.toDataURL("image/jpeg", C.FOTO_QUALIDADE);
  }
  $("foto").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0]; if (!file) return;
    $("botaoFoto").textContent = "Preparando a foto…";
    try {
      const hash = await sha256(await file.arrayBuffer());
      const dataUrl = await reduzir(file);
      foto = { base64: dataUrl.split(",")[1], hash };
      $("previa").src = dataUrl; $("previa").classList.remove("oculto");
      $("botaoFoto").textContent = "📷 Tirar outra foto"; mostrarErro("");
    } catch (e) { foto = null; $("botaoFoto").textContent = "📷 Tirar foto"; mostrarErro("Não consegui ler a foto. Tente tirar de novo."); }
  });

  // ---------- validação ----------
  function validar() {
    const t = tipo();
    if (!t) return "Escolha se foi abastecido um veículo ou uma máquina.";
    const outro = !$("campoOutro").classList.contains("oculto");
    if (!$("itemId").value && !outro) return t === "Veículo" ? "Escolha o veículo na lista." : "Escolha a máquina na lista.";
    if (outro && !$("outroNome").value.trim()) return "Escreva a identificação (placa, modelo ou dono).";
    if (!$("frota").value) return "Escolha se a frota é própria ou de terceiros.";
    const ini = num($("ini")), fim = num($("fim"));
    const nome = t === "Veículo" ? "KM" : "horímetro";
    if (ini === null) return "Preencha o " + nome + " inicial.";
    if (fim === null) return "Preencha o " + nome + " final.";
    if (fim < ini) return "O " + nome + " final não pode ser menor que o inicial.";
    const l = num($("litros"));
    if (l === null || l <= 0) return "Informe quantos litros foram abastecidos.";
    if (l > 2000) return "Confira os litros: " + l + " parece alto demais.";
    if (!$("responsavel").value.trim()) return "Escreva o nome do responsável pelo abastecimento.";
    if (!foto) return "Tire a foto da bomba antes de enviar.";
    return "";
  }

  // ---------- sinal e fila ----------
  function atualizarSinal() { const on = navigator.onLine; $("sinal").textContent = on ? "Com sinal" : "Sem sinal"; $("sinal").classList.toggle("off", !on); $("avisoOffline").classList.toggle("oculto", on); }
  window.addEventListener("online", atualizarSinal); window.addEventListener("offline", atualizarSinal); atualizarSinal();
  async function mostrarFila() { const n = await Fila.contar(); $("filaTxt").textContent = n ? (n === 1 ? "1 envio guardado no celular, esperando sinal." : n + " envios guardados no celular, esperando sinal.") : ""; }
  document.addEventListener("fila-mudou", mostrarFila); mostrarFila();
  if (navigator.onLine) Fila.sincronizar();

  // ---------- enviar ----------
  async function enviar() {
    const msg = validar(); mostrarErro(msg); if (msg) return;
    $("principal").disabled = true; $("principal").textContent = "Guardando…";
    const agora = new Date(); const t = tipo(); const v = t === "Veículo";
    const outro = !$("campoOutro").classList.contains("oculto");
    const envio = {
      id: novoId(), versao: 1, evento: "abastecimento", chave, emp: C.EMP, envio_url: C.ABAST_URL,
      criado_em: agora.toISOString(), dia: hojeISO(),
      tipo: t, item_id: outro ? "" : $("itemId").value, item_nome: outro ? $("outroNome").value.trim() : $("itemNome").value,
      frota: $("frota").value,
      km_ini: v ? num($("ini")) : null, km_fim: v ? num($("fim")) : null,
      hor_ini: v ? null : num($("ini")), hor_fim: v ? null : num($("fim")),
      litros: num($("litros")), responsavel: $("responsavel").value.trim(),
      observacoes: $("obs").value.trim(), hora_celular: agora.toISOString(),
      foto_base64: foto.base64, foto_hash: foto.hash, offline_no_envio: !navigator.onLine
    };
    guardarLocal("abast:responsavel", envio.responsavel);
    if (demo) { pronto("Este é um modelo de demonstração: nada foi enviado."); return; }
    try { await Fila.guardar(envio); }
    catch (e) { $("principal").disabled = false; $("principal").textContent = "Enviar"; mostrarErro("O celular está sem espaço para guardar o envio. Libere espaço e tente de novo."); return; }
    guardarLocal(CHAVE_RASC, null);
    document.dispatchEvent(new CustomEvent("fila-mudou"));
    const subiu = navigator.onLine ? await Fila.sincronizar() : 0;
    const restantes = await Fila.contar();
    pronto(subiu && !restantes ? "A " + C.ASSISTENTE + " já enviou." : "A " + C.ASSISTENTE + " guardou no celular. Sobe sozinho quando tiver sinal — se demorar, abra este link de novo com sinal.");
  }
  function pronto(msg) { $("tela").classList.add("oculto"); $("rodape").classList.add("oculto"); $("pronto").classList.remove("oculto"); $("msgPronto").textContent = msg; window.scrollTo(0, 0); }
  $("principal").addEventListener("click", enviar);
  $("novo").addEventListener("click", () => { guardarLocal(CHAVE_RASC, null); location.reload(); });

  if (demo) { const av = document.createElement("div"); av.className = "aviso atencao"; av.textContent = "Modelo de demonstração: pode preencher à vontade, nada será enviado."; $("tela").insertBefore(av, $("tela").firstChild); }
  $("tela").classList.remove("oculto"); $("rodape").classList.remove("oculto");
  carregarFrota(); window.addEventListener("online", carregarFrota);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
