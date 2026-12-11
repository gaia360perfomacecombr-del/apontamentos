// Configuração da Nina (multiempresas).
// Cada empresa cliente tem um código (ex.: "golden") e seus próprios endereços do Make.
// O link do funcionário e o do supervisor levam &emp=CODIGO. Sem &emp, vale a EMPRESA_PADRAO
// (assim os links antigos da Golden continuam funcionando).
// Os endereços do Make não são senhas: só recebem dados.
(function () {
  const COMUM = {
    SISTEMA: "Tarefas com a Nina",   // nome que o funcionário vê (Supervisor 2.0 fica só no material de venda)
    ASSISTENTE: "Nina",
    OPERADORA: "Gaia",               // quem opera a Nina para as empresas clientes
    NINA_FONE: "(65) 99997-5132",    // WhatsApp oficial da Nina (envia os links). Não mostrar nos formulários.
    NINA_WHATS: "5565999975132",
    FOTO_LADO_MAX: 1280,     // px do maior lado da foto depois de reduzida
    FOTO_QUALIDADE: 0.72,    // 0 a 1
    FOTO_IDADE_MAX_MIN: 30,  // foto tirada há mais tempo que isso é sinalizada
    VIDEO_MAX_SEG: 20,       // duração máxima do vídeo gravado no formulário
    VIDEO_MAX_MB: 4,         // tamanho máximo do vídeo (o Make recebe até ~5 MB por envio)
    VIDEO_BITS: 700000,      // qualidade do vídeo gravado (bits por segundo)
    HORARIO_INICIO: 7,       // horário de trabalho (Cuiabá): fora dele o formulário avisa que não é preciso preencher
    HORARIO_FIM: 17,
    DIAS_TRABALHO: [1, 2, 3, 4, 5, 6]   // 0 = domingo
  };

  // ---- Cadastro de empresas: para um cliente novo, copie um bloco e troque os dados ----
  const EMPRESAS = {
    golden: {
      EMPRESA: "Incorporadora Golden Ltda",
      CNPJ: "43.672.676/0001-34",
      ENDERECO: "Av. Antônio Euclides Chaves, nº 22, Parque Santa Cruz II, Pontes e Lacerda - MT",
      CONTATO_NOME: "Igor",
      CONTATO_FONE: "(65) 99903-0020",
      CONTATO_WHATS: "5565999030020",
      ENVIO_URL: "https://hook.us2.make.com/fk53zwgf8dkgxmljc50chkp1w7k386zc",   // cenário C da empresa
      PAINEL_URL: "https://hook.us2.make.com/sxzzgfk1tepi45bc5s8wa2g9sxx3ga8n",  // cenário D da empresa
      AMPLA_URL: "https://hook.us2.make.com/umel30sgqx706kcb30droxs73ne5lv8h",   // cenário J (Ampla: produção, expedição, contagem)
      PECAS_URL: "https://hook.us2.make.com/m6u2puqeol911n6jsfc35xooixa7q84q",   // cenário L (catálogo: peças da Ampla, locais e frota)
      ABAST_URL: "https://hook.us2.make.com/9pxmb799owe141o9rf30iwkesxyhqf9a",   // cenário M (abastecimento de frota)
      PANORAMA_URL: "https://hook.us2.make.com/dud6r479o0ktspvhjl25poaufh79k8m4"  // cenário Q (panorama do supervisor)
    }
    // ,
    // novaempresa: {
    //   EMPRESA: "Nome da Empresa Ltda", CNPJ: "00.000.000/0000-00", ENDERECO: "Rua, nº, bairro, cidade - UF",
    //   CONTATO_NOME: "Fulano", CONTATO_FONE: "(00) 00000-0000", CONTATO_WHATS: "5500000000000",
    //   ENVIO_URL: "https://hook.us2.make.com/...", PAINEL_URL: "https://hook.us2.make.com/..."
    // }
  };
  const EMPRESA_PADRAO = "golden";

  const pedido = (new URLSearchParams(location.search).get("emp") || "").trim().toLowerCase();
  const codigo = pedido || EMPRESA_PADRAO;
  const dados = EMPRESAS[codigo];

  window.EMPRESAS = EMPRESAS;
  window.CONFIG = Object.assign({}, COMUM, dados || EMPRESAS[EMPRESA_PADRAO], {
    EMP: dados ? codigo : "",
    ERRO_EMPRESA: !dados   // link com código de empresa desconhecido: não envia nada
  });

  // Preenche o nome da empresa e o rodapé (nome, CNPJ, endereço, contato) da empresa do link
  function preencher() {
    const C = window.CONFIG;
    const marca = document.getElementById("marca");
    if (marca) marca.textContent = C.EMPRESA;
    const rod = document.getElementById("empresaRodape");
    if (rod) {
      const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
      rod.innerHTML = C.ERRO_EMPRESA
        ? "<b>Link com empresa desconhecida.</b><br>Peça um link novo ao escritório."
        : "<b>" + esc(C.EMPRESA) + "</b> · CNPJ " + esc(C.CNPJ) + "<br>" +
          esc(C.ENDERECO) + "<br>" +
          "Dúvidas: " + esc(C.CONTATO_NOME) + " · <a href=\"https://wa.me/" + esc(C.CONTATO_WHATS) + "\">" + esc(C.CONTATO_FONE) + "</a>" +
          "<br><small>" + esc(C.ASSISTENTE) + " · operada por " + esc(C.OPERADORA) + "</small>";
    }
  }
  // Aviso de fora do horário: o funcionário não deve trabalhar nem preencher formulário no descanso.
  // Não bloqueia: envios guardados por falta de sinal continuam subindo sozinhos.
  function foraDoHorario() {
    const C = window.CONFIG;
    try {
      const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Cuiaba", hour: "numeric", hour12: false, weekday: "short" }).formatToParts(new Date());
      const h = Number((p.find((x) => x.type === "hour") || {}).value) % 24;
      const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf((p.find((x) => x.type === "weekday") || {}).value);
      return C.DIAS_TRABALHO.indexOf(dia) < 0 || h < C.HORARIO_INICIO || h >= C.HORARIO_FIM;
    } catch (e) { return false; }
  }
  window.foraDoHorario = foraDoHorario;
  function avisoHorario() {
    if (document.body && document.body.dataset.semAvisoHorario !== undefined) return;
    if (!foraDoHorario() || document.getElementById("avisoHorario")) return;
    const C = window.CONFIG;
    const main = document.querySelector("main"); if (!main) return;
    const d = document.createElement("div");
    d.id = "avisoHorario"; d.className = "aviso atencao";
    d.innerHTML = "<b>⏰ Agora é fora do horário de trabalho</b> (segunda a sábado, das " + C.HORARIO_INICIO + "h às " + C.HORARIO_FIM + "h).<br>Não é preciso preencher nada agora: descanse e registre no próximo expediente. O que já ficou guardado no celular sobe sozinho.";
    const topo = main.querySelector("header");
    topo && topo.nextSibling ? main.insertBefore(d, topo.nextSibling) : main.insertBefore(d, main.firstChild);
  }
  // ---- Validade do link: aviso no celular e botão "Pedir renovação" ----
  // O link vale até "Link válido até" (ou Data + 7 dias) e tem 3 dias de carência.
  // Pergunta ao servidor (cenário L); sem sinal, usa a última resposta guardada ou Data + 7.
  const CARENCIA = 3;
  function hojeCuiaba() {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cuiaba" }).format(new Date()); }
    catch (e) { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  }
  const diaNum = (iso) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5);
  const somaDias = (iso, n) => new Date((diaNum(iso) + n) * 864e5).toISOString().slice(0, 10);
  const br = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function ninaValidade(o) {
    const C = window.CONFIG;
    if (!o || !o.tarefa || /^demo/i.test(o.tarefa) || C.ERRO_EMPRESA) return;
    const chave = "validade:" + o.tarefa;
    function desenhar(info) {
      const velho = document.getElementById("avisoValidade"); if (velho) velho.remove();
      if (!info || info.concluida) return;
      const base = ISO.test(info.ate || "") ? info.ate : (ISO.test(info.data || "") ? somaDias(info.data, 7) : "");
      if (!base) return;
      const hoje = hojeCuiaba(), falta = diaNum(base) - diaNum(hoje), fimCar = somaDias(base, CARENCIA);
      let cls, txt;
      if (falta > 2) return;
      if (falta >= 0) { cls = "atencao"; txt = "<b>🔗 Este link vale até " + br(base) + ".</b> Se o serviço vai continuar depois disso, peça a renovação. O link continua o mesmo."; }
      else if (diaNum(hoje) <= diaNum(fimCar)) { cls = "atencao"; txt = "<b>🔗 O link venceu em " + br(base) + ".</b> Seus envios ainda entram até " + br(fimCar) + ", mas vão para conferência. Peça a renovação."; }
      else { cls = "erro"; txt = "<b>🔗 Este link está vencido desde " + br(base) + ".</b> O que você enviar vai para revisão. Peça a renovação ou fale com o escritório."; }
      const main = document.querySelector("main"); if (!main) return;
      const d = document.createElement("div");
      d.id = "avisoValidade"; d.className = "aviso " + cls;
      d.innerHTML = txt + '<br><button type="button" class="botao sec" id="pedirRenovacao" style="margin-top:10px;font-size:16px;padding:12px">Pedir renovação</button><span id="renovacaoMsg" style="display:block;margin-top:6px"></span>';
      const topo = main.querySelector("header");
      topo && topo.nextSibling ? main.insertBefore(d, topo.nextSibling) : main.insertBefore(d, main.firstChild);
      const bt = d.querySelector("#pedirRenovacao"), msg = d.querySelector("#renovacaoMsg");
      const jaPediu = "renovacao:" + o.tarefa + ":" + hoje;
      if (ler(jaPediu)) { bt.disabled = true; msg.textContent = "Pedido enviado hoje. O escritório vai renovar e o mesmo link volta a valer."; }
      bt.addEventListener("click", async () => {
        if (window.foraDoHorario && window.foraDoHorario()) { msg.textContent = "Pedidos só de segunda a sábado, das " + C.HORARIO_INICIO + "h às " + C.HORARIO_FIM + "h. Peça no próximo expediente."; return; }
        if (!navigator.onLine) { msg.textContent = "Sem sinal agora. Tente de novo quando tiver internet."; return; }
        bt.disabled = true; msg.textContent = "Enviando o pedido…";
        try {
          const r = await fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=renovar&tarefa=" + encodeURIComponent(o.tarefa) + "&func=" + encodeURIComponent((o.func || "").slice(0, 60)), { cache: "no-store" });
          const t = await r.text();
          if (!r.ok || t.indexOf('"ok"') < 0) throw new Error(t);
          gravar(jaPediu, 1);
          msg.textContent = "Pedido enviado! O escritório vai renovar e o mesmo link volta a valer.";
        } catch (e) { bt.disabled = false; msg.textContent = "Não consegui enviar o pedido. Tente de novo ou avise o encarregado."; }
      });
    }
    const guardado = ler(chave);
    desenhar(guardado || { ate: "", data: o.data || "" });
    if (!C.PECAS_URL || !navigator.onLine) return;
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 10000);
    fetch(C.PECAS_URL + (C.PECAS_URL.includes("?") ? "&" : "?") + "tipo=validade&tarefa=" + encodeURIComponent(o.tarefa), { signal: ctl.signal, cache: "no-store" })
      .then((r) => r.text())
      .then((t) => {
        let j; try { j = JSON.parse(t); } catch (e) { return; }
        if (!j || typeof j !== "object") return;
        const info = { ate: ISO.test(j.ate || "") ? j.ate : "", data: ISO.test(j.data || "") ? j.data : (o.data || ""), concluida: j.concluida === true };
        gravar(chave, info); desenhar(info);
      })
      .catch(() => {});
  }
  window.ninaValidade = ninaValidade;

  // ---- Foto só na hora: recusa foto da galeria ou tirada há mais de FOTO_IDADE_MAX_MIN minutos ----
  // Devolve a mensagem de erro, ou "" se a foto pode ser usada.
  window.fotoRecusada = function (file) {
    const C = window.CONFIG;
    if (!file || !file.lastModified) return "";
    const min = (Date.now() - file.lastModified) / 60000;
    if (min <= C.FOTO_IDADE_MAX_MIN) return "";
    const quando = min < 120 ? Math.round(min) + " minutos" : (min < 2880 ? Math.round(min / 60) + " horas" : Math.round(min / 1440) + " dias");
    return "Essa foto foi tirada há " + quando + ". Use a foto feita agora, pela câmera, no local do serviço.";
  };

  function iniciar() { preencher(); avisoHorario(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
