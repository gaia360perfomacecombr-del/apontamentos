// Panorama do supervisor: tarefas, equipe e diesel numa página só (somente leitura).
// Dados: cenário Q do Make, com a chave pessoal do supervisor (&k=). O de acordo continua no aprovar.html.
(function () {
  const $ = (id) => document.getElementById(id);
  const C = window.CONFIG;
  const chave = (new URLSearchParams(location.search).get("k") || "").replace(/[^A-Za-z0-9]/g, "");
  const CACHE = "panorama:" + chave.slice(0, 6);
  $("marca").textContent = C.EMPRESA;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function aviso(msg, tipo) { $("aviso").textContent = msg || ""; $("aviso").className = "aviso " + (tipo || "atencao") + (msg ? "" : " oculto"); }
  function sinal() { $("sinal").textContent = navigator.onLine ? "Com sinal" : "Sem sinal"; $("sinal").classList.toggle("off", !navigator.onLine); }
  window.addEventListener("online", () => { sinal(); carregar(); });
  window.addEventListener("offline", sinal);
  sinal();

  // ---------- leitura das propriedades do Notion ----------
  const P = (pg, n) => (pg && pg.properties && pg.properties[n]) || null;
  function txt(pg, n) {
    const p = P(pg, n); if (!p) return "";
    const arr = p.title || p.rich_text;
    if (arr) return arr.map((x) => x.plain_text || "").join("");
    if (p.type === "rollup" && p.rollup && p.rollup.array) return p.rollup.array.map((x) => (x.title || x.rich_text || []).map((y) => y.plain_text || "").join("")).filter(Boolean).join(", ");
    if (p.type === "formula" && p.formula) return p.formula.string || "";
    return "";
  }
  const sel = (pg, n) => { const p = P(pg, n); return (p && p.select && p.select.name) || ""; };
  const multi = (pg, n) => { const p = P(pg, n); return (p && p.multi_select ? p.multi_select.map((x) => x.name) : []); };
  function num(pg, n) {
    const p = P(pg, n); if (!p) return null;
    if (typeof p.number === "number") return p.number;
    if (p.formula && typeof p.formula.number === "number") return p.formula.number;
    if (p.rollup && typeof p.rollup.number === "number") return p.rollup.number;
    return null;
  }
  function data(pg, n, fim) {
    const p = P(pg, n); if (!p) return "";
    const d = p.date || (p.formula && p.formula.date) || (p.rollup && p.rollup.date) || null;
    return d ? (fim ? d.end || d.start || "" : d.start || "") : "";
  }
  const rel = (pg, n) => { const p = P(pg, n); return (p && p.relation ? p.relation.map((x) => x.id) : []); };
  const dia = (iso) => (iso || "").slice(0, 10);
  const br = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "");
  const hora = (iso) => {
    if (!iso || iso.length < 16) return "";
    try { return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Cuiaba", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)); } catch (e) { return iso.slice(11, 16); }
  };
  const diaCuiaba = (iso) => {
    if (!iso) return "";
    if (iso.length <= 10) return iso;
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cuiaba" }).format(new Date(iso)); } catch (e) { return iso.slice(0, 10); }
  };
  const fmtH = (h) => { const m = Math.round((h || 0) * 60); return Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : ""); };
  const fmtN = (n) => (n == null ? "–" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

  // ---------- estado ----------
  let D = null, area = "", filtro = "todas", busca = "", aberto = "";
  const STATUS_CLS = { "Concluída": "ok", "Em andamento": "at", "Enviada": "", "A enviar": "", "Aguardando de acordo": "az", "Revisar horário": "er", "Revisar foto": "er", "Recusada pelo supervisor": "er" };

  function preparar(j) {
    const hoje = j.hoje;
    const funcs = (j.funcionarios || []).filter((f) => f.sup !== "true" && f.sup !== true);
    const fNome = {}; (j.funcionarios || []).forEach((f) => (fNome[f.id] = f.nome));
    const aps = (j.apontamentos || []).map((a) => ({
      id: a.id, raw: a,
      tarefa: rel(a, "Tarefa")[0] || "", funcs: rel(a, "Funcionário"),
      nome: txt(a, "Registro"), form: sel(a, "Formulário"), tipo: sel(a, "Tipo de envio"),
      ent: data(a, "Entrada"), sai: data(a, "Saída"), env: data(a, "Enviado em"),
      horas: num(a, "Horas"), qtd: num(a, "Quantidade realizada"), un: txt(a, "Unidade"),
      aprov: sel(a, "Aprovação"), vh: sel(a, "Verificação de horário"), vf: sel(a, "Verificação da foto"), link: sel(a, "Situação do link"),
      ia: txt(a, "Análise da foto (IA)"), obs: txt(a, "Observações"), origem: sel(a, "Origem") || "Nina",
      foto: (() => { const p = P(a, "Foto"); const f = p && p.files && p.files[0]; return (f && ((f.file && f.file.url) || (f.external && f.external.url))) || ((P(a, "Link da foto") || {}).url || ""); })()
    }));
    aps.forEach((a) => (a.dia = diaCuiaba(a.env || a.sai || a.ent)));
    const tars = (j.tarefas || []).map((t) => {
      const ini = data(t, "Data"), fim = data(t, "Data", true) || ini;
      return {
        id: t.id, nome: txt(t, "Tarefa"), status: sel(t, "Status") || "A enviar", emp: sel(t, "Empreendimento") || "Sem área",
        func: txt(t, "Nome do funcionário"), funcs: rel(t, "Funcionário"), local: txt(t, "Local"),
        ini: dia(ini), fim: dia(fim), iniciada: data(t, "Iniciada em"), validade: dia(data(t, "Validade do link")),
        prev: num(t, "Quantidade prevista"), feita: num(t, "Quantidade feita"), un: sel(t, "Unidade de medida"),
        avanco: num(t, "Avanço (%)"), ampla: sel(t, "Formulário Ampla"),
        hoje: dia(ini) <= hoje && dia(fim) >= hoje,
        aps: aps.filter((a) => a.tarefa === t.id)
      };
    });
    const die = (j.diesel || []).map((d) => ({
      mov: sel(d, "Movimento"), litros: num(d, "Litros") || 0, dia: dia(data(d, "Data")), hora: hora(data(d, "Hora no celular")),
      item: [txt(d, "Identificação") || txt(d, "Registro"), txt(d, "Placa")].filter(Boolean).join(" · "),
      resp: txt(d, "Responsável"), motivo: sel(d, "Motivo da perda"), obs: txt(d, "Observações"), areas: multi(d, "Área(s) de trabalho").join(", "), vf: sel(d, "Verificação da foto")
    }));
    const conts = (j.contagens || []).map((c) => ({ peca: rel(c, "Peça")[0] || "", dia: dia(data(c, "Data")), cont: num(c, "Quantidade contada"), sis: num(c, "Estoque no sistema"), dif: num(c, "Diferença"), aprov: txt(c, "Aprovação") }));
    const pecas = (j.pecas || []).map((p) => {
      const ult = conts.filter((c) => c.peca === p.id).sort((a, b) => (a.dia < b.dia ? 1 : -1))[0] || null;
      return { id: p.id, nome: txt(p, "Peça"), un: sel(p, "Unidade") || "un.", atual: num(p, "Estoque atual"), min: num(p, "Estoque mínimo"), ini: num(p, "Estoque inicial"),
        prod: num(p, "Produzido"), exp: num(p, "Expedido"), queb: num(p, "Quebrado"), ajus: num(p, "Ajustes de contagem"), repor: txt(p, "Repor"), ult };
    });
    const meds = (j.medicoes || []).map((d) => ({ dia: dia(data(d, "Data")), litros: num(d, "Litros"), sis: num(d, "Saldo no sistema"), dif: num(d, "Diferença da medição"), resp: txt(d, "Responsável") }));
    const fechs = (j.fechamentos || []).map((f) => ({ item: sel(f, "Item"), peca: rel(f, "Peça")[0] || "", mes: dia(data(f, "Mês")), fin: num(f, "Estoque final"),
      ae: num(f, "Acum. entradas") || 0, as: num(f, "Acum. saídas") || 0, aq: num(f, "Acum. quebras") || 0, aa: num(f, "Acum. acerto") || 0 })).sort((a, b) => (a.mes < b.mes ? 1 : -1));
    const tP = j.tanque ? { properties: j.tanque } : null;
    const tq = j.tanque ? { rec: num(tP, "Recebido (L)"), aba: num(tP, "Abastecido (L)"), per: num(tP, "Perdido (L)"), ace: num(tP, "Acerto de inventário (L)"), saldo: num({ properties: j.tanque }, "Saldo (L)"), cap: num({ properties: j.tanque }, "Capacidade (L)"), min: num({ properties: j.tanque }, "Estoque mínimo (L)"), situ: txt({ properties: j.tanque }, "Situação") } : null;
    return { hoje, gerado: j.gerado, sup: j.supervisor || "", funcs, fNome, aps, tars, die, tq, pecas, meds, fechs };
  }

  // ---------- desenho ----------
  const naArea = (t) => !area || t.emp === area;
  function areas() {
    const lista = Array.from(new Set(D.tars.map((t) => t.emp))).sort();
    $("areas").innerHTML = ['<button class="chip' + (area ? "" : " on") + '" data-a="">Todas as áreas</button>']
      .concat(lista.map((a) => '<button class="chip' + (a === area ? " on" : "") + '" data-a="' + esc(a) + '">' + esc(a) + "</button>")).join("");
  }
  function resumo() {
    const T = D.tars.filter(naArea), hojeT = T.filter((t) => t.hoje);
    const apsA = D.aps.filter((a) => { const t = D.tars.find((x) => x.id === a.tarefa); return !area || (t && t.emp === area); });
    const apsHoje = apsA.filter((a) => a.dia === D.hoje && a.aprov !== "Recusado");
    const prod = apsHoje.filter((a) => a.form === "Produção (Ampla)").reduce((s, a) => s + (a.qtd || 0), 0);
    const cargas = apsHoje.filter((a) => a.form === "Expedição (Ampla)").length;
    const emCampo = equipeLinhas().filter((e) => e.estado === "Em campo").length;
    const comTarefa = equipeLinhas().filter((e) => e.estado !== "Livre").length;
    const k = [
      [hojeT.length, "Tarefas de hoje"], [hojeT.filter((t) => t.status === "Concluída").length, "Concluídas"],
      [emCampo + "/" + comTarefa, "Em campo / com tarefa"], [D.tq && D.tq.saldo != null ? fmtN(D.tq.saldo) + " L" : "–", "Saldo do tanque"]
    ];
    if (!area || area === "Ampla") k.push([fmtN(prod), "Peças produzidas hoje (Ampla)"], [cargas, "Cargas saíram hoje (Ampla)"]);
    $("kpis").innerHTML = k.map((x) => "<div class=\"kpi\"><b>" + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div>").join("");

    const agora = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Cuiaba", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    const deAcordo = apsA.filter((a) => a.aprov === "Aguardando de acordo").length;
    const revisar = T.filter((t) => /^Revisar/.test(t.status)).length;
    const semInicio = agora >= "09:30" ? hojeT.filter((t) => !t.iniciada && (t.status === "Enviada" || t.status === "A enviar")).length : 0;
    const lim = new Date(Date.parse(D.hoje + "T12:00:00Z") + 2 * 864e5).toISOString().slice(0, 10);
    const vencendo = T.filter((t) => t.status !== "Concluída" && t.validade && t.validade <= lim).length;
    const baixo = D.tq && D.tq.min != null && D.tq.saldo != null && D.tq.saldo <= D.tq.min;
    const al = [];
    if (deAcordo) al.push(["", deAcordo + (deAcordo === 1 ? " envio aguardando" : " envios aguardando") + " de acordo", "aprovar"]);
    if (revisar) al.push(["", revisar + " para revisar horário ou foto", "f:revisar"]);
    if (semInicio) al.push(["", semInicio + " sem início até 9h30", "f:sem"]);
    if (vencendo) al.push(["", vencendo + (vencendo === 1 ? " link vence" : " links vencem") + " em até 2 dias", "f:vencendo"]);
    const perdas = D.die.filter((d) => d.mov === "Perda");
    if (perdas.length) al.push(["r", "Perda de diesel nos últimos 7 dias: " + fmtN(perdas.reduce((x, d) => x + d.litros, 0)) + " L (" + perdas.length + (perdas.length === 1 ? " registro)" : " registros)"), "v:diesel"]);
    if (baixo) al.push(["r", "Tanque no estoque mínimo ou abaixo: " + fmtN(D.tq.saldo) + " L", "v:diesel"]);
    const repor = D.pecas.filter((p) => p.min != null && p.atual != null && p.atual < p.min).length;
    if (repor && (!area || area === "Ampla")) al.push(["", repor + (repor === 1 ? " peça da Ampla abaixo" : " peças da Ampla abaixo") + " do estoque mínimo", "v:diesel"]);
    const ultMed = D.meds[0] ? D.meds[0].dia : "";
    if (Number(D.hoje.slice(8, 10)) >= 25 && (!ultMed || ultMed.slice(0, 7) !== D.hoje.slice(0, 7))) al.push(["", "Falta a medição física do tanque deste mês", "v:diesel"]);
    $("alertas").innerHTML = al.length
      ? al.map((a) => '<button class="alerta ' + a[0] + '" data-ir="' + a[2] + '"><span>' + esc(a[1]) + "</span><span>›</span></button>").join("")
      : '<div class="alerta ok">Tudo em dia por aqui. 👍</div>';
  }
  function filtrarTarefas() {
    const q = busca.trim().toLowerCase();
    const lim = new Date(Date.parse(D.hoje + "T12:00:00Z") + 2 * 864e5).toISOString().slice(0, 10);
    const agora = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Cuiaba", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
    return D.tars.filter(naArea).filter((t) => {
      if (filtro === "andamento" && t.status !== "Em andamento") return false;
      if (filtro === "deacordo" && t.status !== "Aguardando de acordo") return false;
      if (filtro === "revisar" && !/^Revisar/.test(t.status)) return false;
      if (filtro === "concluidas" && t.status !== "Concluída") return false;
      if (filtro === "sem" && !(t.hoje && !t.iniciada && agora >= "09:30" && (t.status === "Enviada" || t.status === "A enviar"))) return false;
      if (filtro === "vencendo" && !(t.status !== "Concluída" && t.validade && t.validade <= lim)) return false;
      if (q && (t.nome + " " + t.func + " " + t.local + " " + t.emp).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function tarefas() {
    const T = D.tars.filter(naArea);
    const n = (f) => T.filter(f).length;
    const fs = [["todas", "Todas", T.length], ["andamento", "Em andamento", n((t) => t.status === "Em andamento")], ["deacordo", "De acordo", n((t) => t.status === "Aguardando de acordo")],
      ["revisar", "Revisar", n((t) => /^Revisar/.test(t.status))], ["concluidas", "Concluídas", n((t) => t.status === "Concluída")]];
    if (filtro === "sem") fs.push(["sem", "Sem início", 0]); if (filtro === "vencendo") fs.push(["vencendo", "Link vencendo", 0]);
    $("filtros").innerHTML = fs.map((f) => '<button class="chip' + (f[0] === filtro ? " on" : "") + '" data-f="' + f[0] + '">' + esc(f[1]) + (f[2] ? " " + f[2] : "") + "</button>").join("");
    const L = filtrarTarefas();
    $("tarefas").innerHTML = L.length ? L.map(linhaTarefa).join("") : '<p class="vazio">Nenhuma tarefa com esse filtro.</p>';
  }
  function linhaTarefa(t) {
    const pct = t.avanco != null ? Math.max(0, Math.min(100, Math.round(t.avanco <= 1 ? t.avanco * 100 : t.avanco))) : (t.status === "Concluída" ? 100 : 0);
    const per = t.ini ? br(t.ini) + (t.fim && t.fim !== t.ini ? " a " + br(t.fim) : "") : "";
    const sub = [t.func || "Sem funcionário", t.emp, per].filter(Boolean).join(" · ");
    let h = '<div class="lin" data-t="' + esc(t.id) + '"><div class="t"><div><b>' + esc(t.nome || "Tarefa sem nome") + "</b><small>" + esc(sub) + "</small></div>" +
      '<span class="pl ' + (STATUS_CLS[t.status] || "") + '">' + esc(t.status) + "</span></div>" +
      '<div class="barra"><i style="width:' + pct + '%"></i></div>';
    if (aberto === t.id) h += detalhe(t);
    return h + "</div>";
  }
  function detalhe(t) {
    let h = '<div class="det">';
    if (t.local) h += "📍 " + esc(t.local) + "<br>";
    if (t.prev != null) h += "Feito: " + fmtN(t.feita || 0) + " de " + fmtN(t.prev) + (t.un ? " " + esc(t.un) : "") + "<br>";
    if (t.iniciada) h += "Início em campo: " + esc(br(diaCuiaba(t.iniciada))) + " às " + esc(hora(t.iniciada)) + "<br>";
    if (t.validade) h += "Link vale até: " + esc(br(t.validade)) + "<br>";
    if (!t.aps.length) h += '<p class="vazio">Nenhum envio nos últimos 7 dias.</p>';
    t.aps.forEach((a) => {
      const flags = [a.vh && a.vh !== "OK" ? a.vh : "", a.vf && a.vf !== "OK" ? a.vf : "", a.link && a.link !== "Na validade" ? "Link: " + a.link : "", a.origem !== "Nina" ? a.origem : ""].filter(Boolean);
      h += '<div class="env"><b>' + esc(br(a.dia)) + "</b> · " + esc(a.tipo || a.form || "Envio") +
        (a.ent || a.sai ? " · " + esc(hora(a.ent)) + "–" + esc(hora(a.sai)) : "") + (a.horas != null ? " (" + fmtH(a.horas) + ")" : "") +
        (a.qtd != null ? " · " + fmtN(a.qtd) + " " + esc(a.un || "") : "") +
        ' <span class="pl ' + (a.aprov === "De acordo" ? "ok" : a.aprov === "Recusado" ? "er" : "az") + '">' + esc(a.aprov || "Sem análise") + "</span>" +
        (flags.length ? '<br><span style="color:var(--vermelho)">⚠ ' + esc(flags.join(" · ")) + "</span>" : "") +
        (a.obs ? "<br><i>" + esc(a.obs) + "</i>" : "") +
        (/^https:\/\//.test(a.foto) ? '<img loading="lazy" alt="Foto do envio" src="' + esc(a.foto) + '">' : "") + "</div>";
    });
    if (t.aps.some((a) => a.aprov === "Aguardando de acordo")) h += '<a class="botao" style="margin-top:8px" href="aprovar.html?k=' + encodeURIComponent(chave) + (C.EMP ? "&emp=" + encodeURIComponent(C.EMP) : "") + '">Dar de acordo</a>';
    return h + "</div>";
  }
  function equipeLinhas() {
    const seg = (() => { const d = new Date(Date.parse(D.hoje + "T12:00:00Z")); const w = (d.getUTCDay() + 6) % 7; return new Date(d - w * 864e5).toISOString().slice(0, 10); })();
    return D.funcs.map((f) => {
      const tHoje = D.tars.filter((t) => t.hoje && t.funcs.indexOf(f.id) >= 0 && naArea(t));
      const aps = D.aps.filter((a) => a.funcs.indexOf(f.id) >= 0 && a.aprov !== "Recusado");
      const hHoje = aps.filter((a) => a.dia === D.hoje).reduce((s, a) => s + (a.horas || 0), 0);
      const hSem = aps.filter((a) => a.dia >= seg).reduce((s, a) => s + (a.horas || 0), 0);
      const ents = aps.filter((a) => a.dia === D.hoje && a.ent).map((a) => a.ent).sort();
      const inic = tHoje.map((t) => t.iniciada).filter((x) => x && diaCuiaba(x) === D.hoje).sort();
      let estado = "Livre";
      if (tHoje.length) estado = tHoje.every((t) => t.status === "Concluída") ? "Concluiu" : (inic.length || ents.length || tHoje.some((t) => t.status === "Em andamento")) ? "Em campo" : "Sem início";
      return { f, tHoje, hHoje, hSem, entrada: ents[0] || inic[0] || "", estado };
    }).filter((e) => !area || e.tHoje.length || (area === "Ampla" ? e.f.empresa === "Ampla" : false));
  }
  function equipe() {
    const L = equipeLinhas();
    const ordem = { "Sem início": 0, "Em campo": 1, "Concluiu": 2, "Livre": 3 };
    L.sort((a, b) => ordem[a.estado] - ordem[b.estado] || a.f.nome.localeCompare(b.f.nome));
    const cls = { "Em campo": "ok", "Concluiu": "az", "Sem início": "er", "Livre": "" };
    $("equipe").innerHTML = L.length ? L.map((e) => {
      const sub = [e.tHoje.length ? e.tHoje.length + (e.tHoje.length === 1 ? " tarefa" : " tarefas") : "Sem tarefa hoje",
        e.entrada ? "entrada " + hora(e.entrada) : "", e.hHoje ? fmtH(e.hHoje) + " hoje" : "", fmtH(e.hSem) + " na semana"].filter(Boolean).join(" · ");
      return '<div class="lin"><div class="t"><div><b>' + esc(e.f.nome) + "</b><small>" + esc((e.f.funcao ? e.f.funcao + " · " : "") + sub) + "</small>" +
        (e.tHoje.length ? "<small>" + esc(e.tHoje.map((t) => t.nome).join(" · ")) + "</small>" : "") + '</div><span class="pl ' + cls[e.estado] + '">' + esc(e.estado) + "</span></div></div>";
    }).join("") : '<p class="vazio">Nenhum funcionário nesta área hoje.</p>';
  }
  // Estoque do mês: inicial (final do último fechamento) + entradas − saídas − quebras ± acerto = final
  const MES_NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function mesDoEstoque(f, iniPadrao, cE, cS, cQ, cA, un, rotQ) {
    const ini = f ? (f.fin || 0) : (iniPadrao || 0);
    const e = (cE || 0) - (f ? f.ae : 0), s = (cS || 0) - (f ? f.as : 0), q = (cQ || 0) - (f ? f.aq : 0), a = (cA || 0) - (f ? f.aa : 0);
    const fim = ini + e - s - q + a, u = " " + un;
    const mes = MES_NOME[Number(D.hoje.slice(5, 7)) - 1];
    return { fim, html: '<div class="formula"><small><b>Mês de ' + mes + "</b>" + (f ? " · inicial = final de " + MES_NOME[Number(f.mes.slice(5, 7)) - 1] : " · sem fechamento anterior, inicial = cadastro") + "</small>" +
      "<small>Inicial " + fmtN(ini) + " + entradas " + fmtN(e) + " − saídas " + fmtN(s) + " − " + (rotQ || "quebras") + " " + fmtN(q) + " " + (a < 0 ? "− " : "+ ") + "acerto " + fmtN(Math.abs(a)) + " = <b>" + fmtN(fim) + u + "</b></small></div>" };
  }
  function diesel() {
    let h = '<h3 style="font-size:16px;margin:4px 0 8px">⛽ Diesel</h3>';
    const tq = D.tq, med = D.meds[0];
    if (tq) {
      const pct = tq.cap ? Math.max(0, Math.min(100, Math.round((tq.saldo || 0) / tq.cap * 100))) : 0;
      const cor = tq.min != null && tq.saldo <= tq.min ? "var(--vermelho)" : (tq.min != null && tq.saldo <= tq.min * 1.25 ? "var(--laranja)" : "var(--verde)");
      const fT = D.fechs.find((f) => f.item === "Diesel") || null;
      const mT = mesDoEstoque(fT, 0, tq.rec, tq.aba, tq.per, tq.ace, "L", "perdas");
      h += '<div class="lin"><b>Tanque principal · estoque final no sistema: ' + fmtN(tq.saldo) + ' L</b>' + mT.html + '<small>' + (tq.cap ? "Capacidade " + fmtN(tq.cap) + " L" : "Capacidade não informada") + (tq.min != null ? " · mínimo " + fmtN(tq.min) + " L" : "") + "</small>" +
        (tq.cap ? '<div class="tanque"><i style="width:' + pct + "%;background:" + cor + '"></i></div>' : "") +
        (med ? "<small>Última medição física: " + br(med.dia) + " · " + fmtN(med.litros) + " L medidos" + (med.dif != null ? ' · diferença <b style="color:' + (med.dif < 0 ? "var(--vermelho)" : "var(--verde)") + '">' + (med.dif > 0 ? "+" : "") + fmtN(med.dif) + " L</b>" : "") + (med.resp ? " · " + esc(med.resp) : "") + "</small>"
             : '<small style="color:var(--laranja)">Ainda sem medição física do tanque. Faça pelo formulário do diesel, opção Medição.</small>') + "</div>";
    }
    const hoje = D.die.filter((d) => d.dia === D.hoje);
    const s = hoje.filter((d) => d.mov === "Saída").reduce((a, d) => a + d.litros, 0), e = hoje.filter((d) => d.mov === "Entrada").reduce((a, d) => a + d.litros, 0);
    h += '<div class="kpis"><div class="kpi"><b>' + fmtN(s) + ' L</b><span>Saídas hoje</span></div><div class="kpi"><b>' + fmtN(e) + " L</b><span>Entradas hoje</span></div></div>";
    h += D.die.length ? D.die.slice(0, 30).map((d) => {
      const m = d.mov === "Medição", pe = d.mov === "Perda";
      if (pe) return '<div class="lin"><div class="t"><div><b>⚠️ Perda de diesel' + (d.motivo ? " · " + esc(d.motivo) : "") + "</b><small>" +
        esc([br(d.dia) + (d.hora ? " " + d.hora : ""), d.resp].filter(Boolean).join(" · ")) + "</small>" + (d.obs ? "<small>" + esc(d.obs) + "</small>" : "") +
        '</div><span class="pl er">−' + fmtN(d.litros) + " L</span></div></div>";
      return '<div class="lin"><div class="t"><div><b>' + esc(m ? "Medição do tanque" : d.item || (d.mov === "Entrada" ? "Recebimento no tanque" : "Abastecimento")) + "</b><small>" +
        esc([br(d.dia) + (d.hora ? " " + d.hora : ""), d.resp, d.areas].filter(Boolean).join(" · ")) + "</small>" + (d.vf && d.vf !== "OK" && d.vf !== "Foto não verificada" ? '<small style="color:var(--vermelho)">⚠ ' + esc(d.vf) + "</small>" : "") +
        '</div><span class="pl ' + (m ? "az" : d.mov === "Entrada" ? "ok" : "at") + '">' + (m ? "📏 " : d.mov === "Entrada" ? "+" : "−") + fmtN(d.litros) + " L</span></div></div>";
    }).join("") : '<p class="vazio">Nenhum lançamento de diesel nos últimos 7 dias.</p>';

    h += '<h3 style="font-size:16px;margin:18px 0 8px">🧱 Peças da Ampla</h3>';
    h += D.pecas.length ? D.pecas.map((p) => {
      const baixo = p.min != null && p.atual != null && p.atual < p.min;
      const u = p.ult;
      return '<div class="lin"><div class="t"><div><b>' + esc(p.nome) + "</b><small>Estoque final no sistema: <b>" + fmtN(p.atual) + " " + esc(p.un) + "</b>" + (p.min != null ? " · mínimo " + fmtN(p.min) : "") + "</small>" +
        mesDoEstoque(D.fechs.find((f) => f.peca === p.id) || null, p.ini, p.prod, p.exp, p.queb, p.ajus, p.un).html +
        (u ? "<small>Última contagem física: " + br(u.dia) + " · " + fmtN(u.cont) + " contadas" + (u.dif != null ? ' · diferença <b style="color:' + (u.dif < 0 ? "var(--vermelho)" : "var(--verde)") + '">' + (u.dif > 0 ? "+" : "") + fmtN(u.dif) + "</b>" : "") + (u.aprov && u.aprov !== "De acordo" ? " · " + esc(u.aprov) : "") + "</small>"
           : '<small style="color:var(--laranja)">Sem contagem física nos últimos 45 dias.</small>') +
        '</div><span class="pl ' + (baixo ? "er" : "ok") + '">' + (baixo ? "Repor" : "OK") + "</span></div></div>";
    }).join("") : '<p class="vazio">Nenhuma peça cadastrada.</p>';
    $("diesel").innerHTML = h;
  }
  function tudo() {
    if (!D) return;
    const hr = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Cuiaba", hour: "2-digit", hour12: false }).format(new Date())) % 24;
    $("ola").textContent = (hr < 12 ? "Bom dia" : hr < 18 ? "Boa tarde" : "Boa noite") + (D.sup ? ", " + D.sup.split(" ")[0] : "");
    $("quando").textContent = "Panorama da Nina · " + br(D.hoje) + " · atualizado às " + (D.gerado || "--:--");
    areas(); resumo(); tarefas(); equipe(); diesel();
  }

  // ---------- navegação ----------
  function ver(v) {
    ["resumo", "tarefas", "equipe", "diesel", "ajuda"].forEach((x) => $("v-" + x).classList.toggle("oculto", x !== v));
    document.querySelectorAll("#abas button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
    $("areas").classList.toggle("oculto", v === "ajuda" || v === "diesel");
    window.scrollTo(0, 0);
  }
  $("abas").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ver(b.dataset.v); });
  $("areas").addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) { area = b.dataset.a; tudo(); } });
  $("filtros").addEventListener("click", (e) => { const b = e.target.closest("[data-f]"); if (b) { filtro = b.dataset.f; tarefas(); } });
  $("busca").addEventListener("input", (e) => { busca = e.target.value; tarefas(); });
  $("tarefas").addEventListener("click", (e) => { if (e.target.closest("a")) return; const l = e.target.closest("[data-t]"); if (l) { aberto = aberto === l.dataset.t ? "" : l.dataset.t; tarefas(); } });
  $("alertas").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ir]"); if (!b) return;
    const ir = b.dataset.ir;
    if (ir === "aprovar") { location.href = "aprovar.html?k=" + encodeURIComponent(chave) + (C.EMP ? "&emp=" + encodeURIComponent(C.EMP) : ""); return; }
    if (ir.indexOf("v:") === 0) { ver(ir.slice(2)); return; }
    filtro = ir.slice(2); busca = ""; $("busca").value = ""; tarefas(); ver("tarefas");
  });
  $("atualizar").addEventListener("click", () => carregar());

  // ---------- dados ----------
  async function carregar() {
    if (!C.PANORAMA_URL) { aviso("Painel ainda não configurado para esta empresa.", "erro"); return; }
    if (!navigator.onLine) { aviso(D ? "Sem sinal: mostrando o último panorama guardado." : "Sem sinal. Abra de novo quando tiver internet.", "atencao"); return; }
    $("atualizar").disabled = true; $("atualizar").textContent = "Atualizando…";
    try {
      const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 40000);
      const r = await fetch(C.PANORAMA_URL + (C.PANORAMA_URL.includes("?") ? "&" : "?") + "k=" + encodeURIComponent(chave), { signal: ctl.signal, cache: "no-store" });
      clearTimeout(tm);
      const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) {}
      if (!j || !j.ok) { aviso((j && j.erro) || "Não consegui carregar o panorama. Tente de novo em instantes.", r.status === 403 ? "erro" : "atencao"); if (r.status === 403) { try { localStorage.removeItem(CACHE); } catch (e) {} } return; }
      D = preparar(j); aviso("");
      try { localStorage.setItem(CACHE, JSON.stringify(j)); } catch (e) {}
      tudo();
    } catch (e) {
      aviso(D ? "Não consegui atualizar agora. Mostrando o último panorama guardado." : "Não consegui carregar o panorama. Confira o sinal e tente de novo.", "atencao");
    } finally { $("atualizar").disabled = false; $("atualizar").textContent = "↻ Atualizar agora"; }
  }

  if (C.ERRO_EMPRESA) { aviso("Link com empresa desconhecida. Peça um link novo ao escritório.", "erro"); return; }
  if (!chave) { $("quando").textContent = ""; aviso("Link sem a chave do supervisor. Peça o link correto ao escritório.", "erro"); return; }
  try { const c = JSON.parse(localStorage.getItem(CACHE) || "null"); if (c && c.ok) { D = preparar(c); tudo(); } } catch (e) {}
  carregar();
  setInterval(() => { if (document.visibilityState === "visible") carregar(); }, 10 * 60 * 1000);
})();
