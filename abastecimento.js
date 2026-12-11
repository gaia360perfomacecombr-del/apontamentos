// Abastecimento de frota (diesel): veículo (KM) ou máquina (horímetro), litros, responsável e foto da bomba.
// Funciona sem sinal: guarda no celular e sobe sozinho. Link: abastecimento.html?k=CHAVE
(function () {
  const $ = (id) => document.getElementById(id);
  const P = new URLSearchParams(location.search);
  const C = window.CONFIG;
  const chave = (P.get("k") || "").trim();
  const respLinkFixo = () => String(P.get("resp") || "").replace(/[<>"\\]/g, "").trim().slice(0, 60);
  const demo = chave === "demo";

  document.addEventListener("DOMContentLoaded", () => { $("empresa").textContent = "Controle de diesel"; });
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
  document.title = "Controle de diesel – " + C.ASSISTENTE;
  $("ninaFala").textContent = "Olá! Aqui é a " + C.ASSISTENTE + ". ⛽ Motor desligado, sem celular perto da bomba na hora de abastecer e sem fumar. Registre cada saída (abastecimento) e cada entrada (diesel recebido), sempre com foto.";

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
    if (cfg.multi) { const ok = document.createElement("button"); ok.type = "button"; ok.className = "suspensoPronto"; ok.textContent = "Pronto"; ok.addEventListener("click", (ev) => { ev.stopPropagation(); s.fechar(); }); painel.appendChild(ok); }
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
        const b = document.createElement("button"); b.type = "button"; b.className = "itemPeca";
        const marcado = cfg.multi && cfg.marcado(o);
        b.textContent = cfg.multi ? (marcado ? "☑ " : "☐ ") + o.rotulo : o.rotulo;
        if (marcado) b.classList.add("marcado");
        b.addEventListener("click", (ev) => { ev.stopPropagation(); if (cfg.multi) { cfg.aoEscolher(o); filtrar(); return; } s.definir(o); s.fechar(); cfg.aoEscolher(o); });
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
      const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=frota&k=" + encodeURIComponent(chave), { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = await r.json();
      if (Array.isArray(lista)) { frota = lista.filter((f) => f && f.nome); guardarLocal(CHAVE_FROTA, { quando: new Date().toISOString(), lista: frota }); }
    } catch (e) { /* fica com a lista guardada */ }
  }
  const OUTRO = { id: "", nome: "", outro: true };

  const mov = () => { const t = document.querySelector("input[name=mov]:checked"); return t ? t.value : ""; };
  const motivo = () => { const t = document.querySelector("input[name=motivo]:checked"); return t ? t.value : ""; };
  const isoDia = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const LIMITE_DIAS = 60;
  $("data").max = hojeISO();
  $("data").min = isoDia(new Date(Date.now() - LIMITE_DIAS * 864e5));
  function aplicarMov() {
    const m = mov(), ent = m === "Entrada", med = m === "Medição", per = m === "Perda";
    $("blocoPerda").classList.toggle("oculto", !per);
    $("obsDica").textContent = per ? "(obrigatório: explique o que aconteceu)" : "(opcional)";
    ["campoData", "blocoComum", "blocoFoto", "blocoObs"].forEach((id) => $(id).classList.toggle("oculto", !m));
    $("blocoEntrada").classList.toggle("oculto", !ent);
    $("blocoSaida").classList.toggle("oculto", m !== "Saída");
    if (!m) return;
    if (!$("data").value) $("data").value = hojeISO();
    $("dataRotulo").textContent = per ? "Data da perda" : med ? "Data da medição" : ent ? "Data do recebimento" : "Data do abastecimento";
    $("qtdTitulo").textContent = per ? "Perda de diesel" : med ? "Medição do tanque" : ent ? "Quantidade recebida" : "Abastecimento";
    $("litrosRotulo").innerHTML = per ? 'Litros perdidos <span class="dica">(estimativa)</span>' : med ? 'Litros no tanque agora <span class="dica">(pela régua ou pelo marcador)</span>' : ent ? 'Litros recebidos <span class="dica">(conforme a nota)</span>' : 'Quantidade abastecida <span class="dica">(litros de diesel)</span>';
    $("respRotulo").textContent = per ? "Quem está registrando" : med ? "Responsável pela medição" : ent ? "Responsável pelo recebimento" : "Responsável pelo abastecimento";
    $("fotoTitulo").textContent = per ? "Foto do local" : med ? "Foto da régua ou do marcador" : ent ? "Foto da nota fiscal ou do ticket" : "Foto da bomba";
    $("fotoDica").textContent = per ? "Tire a foto na hora, mostrando o local do vazamento, do derramamento ou do tanque." : med ? "Tire a foto na hora, mostrando a medida do tanque legível." : ent ? "Fotografe a nota ou o ticket de entrega com os litros legíveis." : "Tire a foto na hora, mostrando o visor da bomba com os litros.";
  }
  ["motVazamento", "motFurto", "motDerramamento", "motOutro"].forEach((id) => $(id).addEventListener("change", () => { salvarRascunho(); mostrarErro(""); }));
  ["movSaida", "movEntrada", "movMedicao", "movPerda"].forEach((id) => $(id).addEventListener("change", () => { aplicarMov(); salvarRascunho(); mostrarErro(""); }));

  const tipo = () => { const t = document.querySelector("input[name=tipo]:checked"); return t ? t.value : ""; };
  const susItem = criarSuspenso({
    vazio: "Escolha na lista",
    opcoes: () => {
      const v = tipo() === "Veículo";
      const ops = frota.filter((f) => (v ? ehVeiculo(f) : ehMaquina(f))).map((f) => ({ valor: f, rotulo: f.nome + (v && f.placa ? " – " + String(f.placa).toUpperCase() : "") }));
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

  // ---------- área(s) de trabalho (empreendimentos), várias por envio ----------
  const CHAVE_LOC = "abast:locais";
  const LOCAIS_PADRAO = ["Bosque dos Ipês I", "Bosque dos Ipês 2", "Bosque dos Ipês 3", "Novo Horizonte 6", "Novo Horizonte 7", "Vitória"];
  const FORA = "Fora dos empreendimentos";
  let locais = (lerLocal(CHAVE_LOC) || {}).lista || LOCAIS_PADRAO;
  const limparArea = (t) => String(t || "").replace(/[|,"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
  const areasSel = () => ($("areas").value ? $("areas").value.split("|") : []);
  function mostrarAreas() {
    const sel = areasSel();
    susAreas.definir(sel.length ? { rotulo: sel.length <= 2 ? sel.join(" e ") : sel.slice(0, 2).join(", ") + " +" + (sel.length - 2) } : null);
  }
  const susAreas = criarSuspenso({
    vazio: "Escolha a(s) área(s)", multi: true,
    marcado: (o) => areasSel().includes(o.valor),
    opcoes: () => locais.map((n) => ({ valor: limparArea(n), rotulo: n })).concat([{ valor: FORA, rotulo: FORA + " (estrada, pátio, outra obra)", fixo: true }]),
    vazioLista: () => "Nenhuma área cadastrada.",
    aoEscolher: (o) => { const sel = areasSel(); const i = sel.indexOf(o.valor); i >= 0 ? sel.splice(i, 1) : sel.push(o.valor); $("areas").value = sel.join("|"); mostrarAreas(); salvarRascunho(); mostrarErro(""); }
  });
  $("suspensoAreas").appendChild(susAreas.el);
  async function carregarLocais() {
    if (!C.PECAS_URL || !navigator.onLine) return;
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=locais", { signal: ctl.signal, cache: "no-store" });
      clearTimeout(t);
      const lista = (await r.json()).map((x) => x && x.nome).filter(Boolean);
      if (lista.length) { locais = lista; guardarLocal(CHAVE_LOC, { quando: new Date().toISOString(), lista }); }
    } catch (e) { /* fica com a lista guardada */ }
  }

  const normPlaca = (t) => String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
  const placaOk = (p) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p);
  $("placa").addEventListener("input", () => { const p = normPlaca($("placa").value); if ($("placa").value !== p) $("placa").value = p; });
  function escolherItem(f, sugerir) {
    $("itemId").value = f.outro ? "" : (f.id || "");
    $("itemNome").value = f.outro ? "" : f.nome;
    $("campoOutro").classList.toggle("oculto", !f.outro);
    if (sugerir) $("placa").value = f.outro ? "" : normPlaca(f.placa);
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
    $("campoPlaca").classList.toggle("oculto", !v);
    $("iniRotulo").textContent = v ? "KM inicial" : "Horímetro inicial";
    $("fimRotulo").textContent = v ? "KM final" : "Horímetro final";
    if (limpar) { $("itemId").value = ""; $("itemNome").value = ""; $("outroNome").value = ""; $("ini").value = ""; $("fim").value = ""; $("placa").value = ""; $("dicaMedida").textContent = ""; $("campoOutro").classList.add("oculto"); susItem.definir(null); }
  }
  ["tipoVeiculo", "tipoMaquina"].forEach((id) => $(id).addEventListener("change", () => { aplicarTipo(true); salvarRascunho(); }));

  // ---------- rascunho ----------
  const CHAVE_RASC = "abast:rascunho";
  const campos = () => Array.from(document.querySelectorAll("#form input:not([type=file]):not([type=radio]):not(.suspensoBusca), #form textarea"));
  function salvarRascunho() {
    const r = {}; campos().forEach((el) => (r[el.id] = el.value));
    r.mov = mov(); r.tipo = tipo(); r.motivo = motivo(); r.outro = !$("campoOutro").classList.contains("oculto");
    guardarLocal(CHAVE_RASC, r);
  }
  (function restaurar() {
    const r = lerLocal(CHAVE_RASC) || {};
    if (r.mov) { const m = document.querySelector('input[name=mov][value="' + r.mov + '"]'); if (m) m.checked = true; }
    if (r.motivo) { const mo = document.querySelector('input[name=motivo][value="' + r.motivo + '"]'); if (mo) mo.checked = true; }
    if (r.tipo) { const el = document.querySelector('input[name=tipo][value="' + r.tipo + '"]'); if (el) el.checked = true; aplicarTipo(false); }
    campos().forEach((el) => { if (r[el.id] != null && r[el.id] !== "") el.value = r[el.id]; });
    if (r.outro) { $("campoOutro").classList.remove("oculto"); susItem.definir({ rotulo: "Outro (não cadastrado / terceiros)" }); }
    else if ($("itemNome").value) susItem.definir({ rotulo: $("itemNome").value });
    if ($("frota").value) susFrota.definir({ rotulo: $("frota").value });
    mostrarAreas(); aplicarMov();
    // Link por pessoa: com &resp= o responsável vem fixo do link e não pode ser trocado no celular
    const respLink = String(P.get("resp") || "").replace(/[<>"\\]/g, "").trim().slice(0, 60);
    if (respLink) {
      $("responsavel").value = respLink;
      $("responsavel").readOnly = true;
      $("responsavel").title = "Este link é pessoal: o responsável é " + respLink + ".";
      const dica = document.createElement("small"); dica.className = "dica";
      dica.textContent = "Link pessoal de " + respLink + ". Se não for você, peça o seu link ao escritório.";
      $("responsavel").insertAdjacentElement("afterend", dica);
    } else if (!$("responsavel").value) $("responsavel").value = (lerLocal("abast:responsavel") || "");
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
    const carimbo = new Date().toLocaleString("pt-BR") + (mov() === "Perda" ? " · Perda de diesel" : mov() === "Medição" ? " · Medição do tanque" : mov() === "Entrada" ? " · Recebimento de diesel" : " · Abastecimento");
    const fs = Math.max(14, Math.round(w / 45));
    ctx.font = "bold " + fs + "px sans-serif"; ctx.fillStyle = "rgba(0,0,0,.55)";
    ctx.fillRect(0, h - fs * 1.8, ctx.measureText(carimbo).width + fs, fs * 1.8);
    ctx.fillStyle = "#fff"; ctx.fillText(carimbo, fs / 2, h - fs * 0.6);
    return cv.toDataURL("image/jpeg", C.FOTO_QUALIDADE);
  }
  $("foto").addEventListener("change", async (ev) => {
    const file = ev.target.files && ev.target.files[0]; if (!file) return;
    const recusa = window.fotoRecusada ? window.fotoRecusada(file) : "";
    if (recusa) { ev.target.value = ""; mostrarErro(recusa); return; }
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
    const m = mov();
    if (!m) return "Escolha se é uma saída (abastecimento), uma entrada (recebimento), uma medição ou uma perda.";
    const d = $("data").value;
    if (!d) return "Informe a data.";
    if (d > hojeISO()) return "A data não pode ser no futuro.";
    if (d < $("data").min) return "A data está muito antiga (mais de " + LIMITE_DIAS + " dias). Fale com o escritório.";
    if (m === "Perda") {
      const lp = num($("litros"));
      if (lp === null || lp <= 0) return "Informe quantos litros foram perdidos (pode ser uma estimativa).";
      if (lp > 60000) return "Confira os litros: " + lp + " parece alto demais.";
      if (!motivo()) return "Escolha o que aconteceu: vazamento, furto, derramamento ou outro.";
      if ($("obs").value.trim().length < 10) return "Explique nas observações o que aconteceu (pelo menos uma frase).";
      if (!$("responsavel").value.trim()) return "Escreva o nome de quem está registrando.";
      if (!foto) return "Tire a foto do local antes de enviar.";
      return "";
    }
    if (m === "Medição") {
      const lm = num($("litros"));
      if (lm === null || lm <= 0) return "Informe quantos litros a régua ou o marcador mostram.";
      if (lm > 60000) return "Confira os litros: " + lm + " parece alto demais.";
      if (!$("responsavel").value.trim()) return "Escreva o nome do responsável pela medição.";
      if (!foto) return "Tire a foto da régua ou do marcador antes de enviar.";
      return "";
    }
    if (m === "Entrada") {
      if (!$("fornecedor").value.trim()) return "Escreva o fornecedor do diesel.";
      const lr = num($("litros"));
      if (lr === null || lr <= 0) return "Informe quantos litros foram recebidos.";
      if (lr > 60000) return "Confira os litros: " + lr + " parece alto demais.";
      const vl = num($("valor"));
      if (vl !== null && vl < 0) return "O valor não pode ser negativo.";
      if (!$("responsavel").value.trim()) return "Escreva o nome do responsável pelo recebimento.";
      if (!foto) return "Tire a foto da nota fiscal ou do ticket antes de enviar.";
      return "";
    }
    const t = tipo();
    if (!t) return "Escolha se foi abastecido um veículo ou uma máquina.";
    const outro = !$("campoOutro").classList.contains("oculto");
    if (!$("itemId").value && !outro) return t === "Veículo" ? "Escolha o veículo na lista." : "Escolha a máquina na lista.";
    if (outro && !$("outroNome").value.trim()) return "Escreva a identificação (placa, modelo ou dono).";
    if (t === "Veículo") {
      const p = normPlaca($("placa").value);
      if (!p) return "Informe a placa do veículo.";
      if (!placaOk(p)) return "Confira a placa: use o formato ABC1D23 ou ABC1234.";
    }
    if (!$("frota").value) return "Escolha se a frota é própria ou de terceiros.";
    if (!areasSel().length) return "Marque em qual(is) área(s) vai trabalhar.";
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
    const agora = new Date(); const per = mov() === "Perda"; const med = mov() === "Medição" || per; const ent = mov() === "Entrada" || med;
    const t = ent ? "" : tipo(); const v = t === "Veículo";
    const outro = !ent && !$("campoOutro").classList.contains("oculto");
    const limpo = (x) => String(x || "").replace(/["\\]/g, "").trim().slice(0, 200);
    const envio = {
      movimento: per ? "Perda" : med ? "Medição" : ent ? "Entrada" : "Saída", motivo_perda: per ? motivo() : "",
      fornecedor: ent && !med ? limpo($("fornecedor").value) : "", nota_fiscal: ent && !med ? limpo($("nf").value) : "",
      valor: ent && !med ? num($("valor")) : null,
      id: novoId(), versao: 1, evento: "abastecimento", chave, emp: C.EMP, envio_url: C.ABAST_URL,
      criado_em: agora.toISOString(), dia: $("data").value || hojeISO(),
      tipo: t, item_id: ent || outro ? "" : $("itemId").value,
      item_nome: med ? "Tanque principal" : ent ? limpo($("fornecedor").value) : outro ? $("outroNome").value.trim() : $("itemNome").value,
      frota: ent ? "" : $("frota").value, placa: v ? normPlaca($("placa").value) : "", areas: ent ? "" : areasSel().join("|"),
      km_ini: v ? num($("ini")) : null, km_fim: v ? num($("fim")) : null,
      hor_ini: !ent && !v ? num($("ini")) : null, hor_fim: !ent && !v ? num($("fim")) : null,
      litros: num($("litros")), responsavel: respLinkFixo() || $("responsavel").value.trim(), link_pessoal: respLinkFixo() ? 1 : 0,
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
  function pronto(msg) {
    $("prontoTitulo").textContent = mov() === "Perda" ? "Perda registrada ✅" : mov() === "Medição" ? "Medição registrada ✅" : mov() === "Entrada" ? "Recebimento registrado ✅" : "Abastecimento registrado ✅"; $("tela").classList.add("oculto"); $("rodape").classList.add("oculto"); $("pronto").classList.remove("oculto"); $("msgPronto").textContent = msg; window.scrollTo(0, 0); }
  $("principal").addEventListener("click", enviar);
  $("novo").addEventListener("click", () => { guardarLocal(CHAVE_RASC, null); location.reload(); });

  if (demo) { const av = document.createElement("div"); av.className = "aviso atencao"; av.textContent = "Modelo de demonstração: pode preencher à vontade, nada será enviado."; $("tela").insertBefore(av, $("tela").firstChild); }
  $("tela").classList.remove("oculto"); $("rodape").classList.remove("oculto");
  carregarFrota(); carregarLocais(); window.addEventListener("online", () => { carregarFrota(); carregarLocais(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
