// Interface do Diagnóstico Financerize: rotas, perguntas, contato (CNPJ), análise, resultado.
(function () {
  "use strict";
  const E = window.FZ_ENGINE, CFG = window.FZ_CONFIG || {};
  const app = document.getElementById("app");
  const STORE = "fz_quiz_v2";
  const STEPS = E.STEPS;
  const NQ = STEPS.length - 1;

  // ───────── estado ─────────
  const uid = () => "fz_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const blank = () => ({ id: uid(), answers: {}, contato: {}, cnpjInfo: null, utm: {}, started: false, leadSent: false });
  const load = () => { try { return JSON.parse(sessionStorage.getItem(STORE)); } catch (e) { return null; } };
  let S = load() || blank();
  const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* sem storage */ } };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = id => document.getElementById(id);
  const reduce = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timer = null, lookupP = null;

  // ───────── UTM ─────────
  try {
    const p = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"].forEach(k => { if (p.get(k)) S.utm[k] = p.get(k); });
    S.utm.referrer = S.utm.referrer || document.referrer || "";
    save();
  } catch (e) { /* ok */ }

  // ───────── Pixel (só se configurado) ─────────
  if (CFG.metaPixelId) {
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    /* eslint-enable */
    window.fbq("init", CFG.metaPixelId); window.fbq("track", "PageView");
  }
  window.dataLayer = window.dataLayer || [];
  const PX_STEP = { quem: "Quiz_P1_Quem", frase: "Quiz_P2_Frase", situacoes: "Quiz_P3_Situacoes", faturamento: "Quiz_P4_Faturamento", passo: "Quiz_P5_Passo" };
  function pixel(event, p) {
    if (!window.fbq) return;
    const custom = n => window.fbq("trackCustom", n, {});
    if (event === "wizard_start") custom("Quiz_Inicio");
    else if (event === "step_completed" && PX_STEP[p.step]) custom(PX_STEP[p.step]);
    else if (event === "form_view") custom("Quiz_Contato");
    else if (event === "lead_submitted") {
      // Lead só para prestação de serviço confirmada; os demais viram evento próprio
      if (p.servico === true) window.fbq("track", "Lead", { content_name: "Quiz Diagnóstico" }, { eventID: S.id });
      else custom(p.servico === false ? "Quiz_Lead_NaoServico" : "Quiz_Lead_ServicoIndefinido");
    } else if (event === "cta_click") window.fbq("track", "Contact", { content_name: "Quiz WhatsApp" }, { eventID: S.id + "_wa" });
  }
  function track(event, props) {
    window.dataLayer.push(Object.assign({ event: "fz_" + event, quiz_id: S.id }, props || {}));
    try { pixel(event, props || {}); } catch (e) { /* ok */ }
  }

  // ───────── UI base ─────────
  const LOGO = `<img class="logo logo-d" src="assets/logo-financerize-branco.svg" alt="Financerize" width="165" height="22" /><img class="logo logo-l" src="assets/logo-financerize.svg" alt="Financerize" width="165" height="22" />`;
  // tema claro/escuro: escuro é o padrão; a escolha vale só para a visita atual
  const THEME_KEY = "fz_theme";
  try { localStorage.removeItem(THEME_KEY); } catch (e) { /* limpa escolha antiga salva no aparelho */ }
  const getTheme = () => { try { return sessionStorage.getItem(THEME_KEY) || "dark"; } catch (e) { return "dark"; } };
  const applyTheme = t => { document.documentElement.dataset.theme = t; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "light" ? "#F3F4FF" : "#070B33"; };
  applyTheme(getTheme());
  const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
  const MOON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>`;
  const themeBtn = () => { const light = getTheme() === "light"; return `<button class="theme-btn" id="themeBtn" type="button" aria-label="${light ? "Ativar modo escuro" : "Ativar modo claro"}" title="${light ? "Modo escuro" : "Modo claro"}">${light ? MOON : SUN}</button>`; };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("#themeBtn"); if (!b) return;
    const t = getTheme() === "light" ? "dark" : "light";
    try { sessionStorage.setItem(THEME_KEY, t); } catch (err) { /* ok */ }
    applyTheme(t);
    b.outerHTML = themeBtn();
    track("theme_toggle", { theme: t });
  });
  function shell(inner, opts) {
    opts = opts || {};
    const progress = opts.step ? `<div class="progress" aria-hidden="true">${STEPS.map((_, i) => `<i class="${i < opts.step ? "on" : ""}"></i>`).join("")}</div>` : "";
    app.innerHTML = `<div class="screen ${opts.sticky ? "has-sticky" : ""} ${opts.cls || ""}"><div class="wrap ${opts.wide ? "wide" : ""}">
      <header class="top">${themeBtn()}${LOGO}${progress}</header>${inner}</div></div>`;
    window.scrollTo(0, 0);
  }
  const go = h => { if (location.hash === h) route(); else location.hash = h; };
  const ICON = {
    wa: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.9 11.9 0 0 0 12 0 12 12 0 0 0 1.7 17.9L0 24l6.3-1.6A12 12 0 0 0 12 24a12 12 0 0 0 8.5-20.5zM12 22a10 10 0 0 1-5.1-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A10 10 0 1 1 12 22zm5.5-7.5c-.3-.2-1.8-.9-2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.2 8.2 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.1c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4A3.7 3.7 0 0 0 6 9.5a6.4 6.4 0 0 0 1.3 3.4 14.7 14.7 0 0 0 5.6 4.9c2 .8 2.4.7 2.9.6a2.5 2.5 0 0 0 1.7-1.2 2 2 0 0 0 .1-1.2c-.1-.1-.3-.2-.6-.4z"/></svg>`,
    play: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5a1.5 1.5 0 0 1 2.3-1.3l11 7.5a1.5 1.5 0 0 1 0 2.6l-11 7.5A1.5 1.5 0 0 1 7 19.5z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
    x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>`,
    level: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h4v-5h4v-5h4V5h6"/></svg>`,
    arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
    bulb: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>`,
    gift: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>`
  };

  // ───────── rotas ─────────
  const answered = q => { const v = S.answers[q]; if (v === "outro") return (S.answers[q + "_outro"] || "").trim().length >= 3; return q === "situacoes" ? Array.isArray(v) && v.length > 0 : !!v; };
  function firstMissing(upTo) { for (const q of STEPS) { if (q === upTo) return null; if (!answered(q)) return q; } return null; }
  function route() {
    clearTimeout(timer);
    const h = location.hash.replace(/^#\/?/, "");
    if (!h) return renderIntro();
    if (h.startsWith("p/")) {
      const q = h.slice(2);
      if (!STEPS.includes(q)) return go("#/");
      const miss = firstMissing(q);
      if (miss) return go("#/p/" + miss);
      return q === "contato" ? renderContato() : renderQuestion(q);
    }
    if (h === "analisando") return S.leadSent ? renderAnalisando() : go("#/p/contato");
    if (h === "resultado") return S.leadSent ? renderResultado() : go("#/p/contato");
    go("#/");
  }
  window.addEventListener("hashchange", route);

  // ───────── intro ─────────
  const ROT = ["Diagnóstico financeiro gratuito", "Leva menos de 2 minutos", "Resultado na hora", "Aula bônus no WhatsApp e no e-mail"];
  let rotTimer = null;
  function startRotator() {
    clearInterval(rotTimer);
    if (reduce()) return;
    let i = 0;
    rotTimer = setInterval(() => {
      const el = $("rot"); if (!el) return clearInterval(rotTimer);
      el.classList.add("out");
      setTimeout(() => { i = (i + 1) % ROT.length; el.textContent = ROT[i]; el.classList.remove("out"); }, 280);
    }, 3200);
  }
  function renderIntro() {
    track("page_view");
    const aula = CFG.aula || {};
    shell(`<main class="intro fade">
      <span class="eyebrow live"><i class="pulse"></i><span class="rot" id="rot">${ROT[0]}</span></span>
      <h1>Descubra em que nível está o <span class="hl">financeiro da sua empresa</span></h1>
      <p class="lead">Em 2 minutos, faça o diagnóstico gratuito e veja, ponto a ponto, o que você precisa ajustar no financeiro para ter mais controle e lucro.</p>
      <button class="btn cta" id="start" type="button">Começar meu diagnóstico ${ICON.arrow}</button>

      <section class="bonus" aria-label="Bônus">
        <span class="tag">${ICON.gift} Bônus ao concluir</span>
        <h2>Aula de gestão financeira com <span class="hl">Gabriel Tarhun</span></h2>
        <p>Enviamos a aula completa no seu WhatsApp e no seu e-mail.</p>
        <div class="bonus-video" aria-hidden="true">
          <img class="bv-mark" src="assets/logo-financerize-branco.svg" alt="" />
          <span class="bonus-play">${ICON.play}</span>
          <span class="bv-foot"><b>Gestão financeira</b><span>${esc(aula.duracao || "")}</span></span>
        </div>
      </section>
    </main>`, { cls: "is-intro" });
    startRotator();
    $("start").onclick = () => {
      if (!S.started) { S.started = true; save(); track("wizard_start"); }
      go("#/p/" + STEPS[0]);
    };
  }

  // ───────── perguntas ─────────
  function renderQuestion(qid) {
    const q = E.Q[qid], idx = STEPS.indexOf(qid) + 1, cur = S.answers[qid];
    const opts = q.options.map(o => {
      const sel = q.multi ? (cur || []).includes(o.id) : cur === o.id;
      return `<button type="button" class="opt ${q.multi ? "multi" : ""} ${sel ? "sel" : ""}" data-v="${o.id}" aria-pressed="${sel}"><span class="dot">${q.multi ? ICON.check : ""}</span><span>${esc(o.label)}</span></button>`;
    }).join("");
    shell(`<main class="q fade">
      <div class="step">Pergunta ${idx} de ${NQ}</div>
      <h2>${esc(q.title)}</h2>${q.helper ? `<p class="helper">${esc(q.helper)}</p>` : ""}
      <div class="opts">${opts}</div>
      ${q.options.some(o => o.outro) ? `<div class="outro-box" id="outroBox" ${cur === "outro" ? "" : "hidden"}><textarea class="input" id="outroTxt" rows="3" maxlength="200" placeholder="Conte em poucas palavras como é hoje">${esc(S.answers[qid + "_outro"] || "")}</textarea><span class="outro-count" id="outroCount">${(S.answers[qid + "_outro"] || "").length}/200</span></div>` : ""}
    </main>
    <div class="sticky"><div class="wrap"><div class="nav"><button class="btn ghost" id="back" type="button">Voltar</button><button class="btn" id="next" type="button" disabled>Continuar</button></div></div></div>`,
      { step: idx, sticky: true });

    const next = $("next");
    $("back").onclick = () => go(idx === 1 ? "#/" : "#/p/" + STEPS[idx - 2]);
    const refresh = () => { next.disabled = !answered(qid); };
    const advance = () => { clearTimeout(timer); track("step_completed", { step: qid }); go("#/p/" + STEPS[idx]); };
    refresh();
    const box = $("outroBox"), txt = $("outroTxt");
    if (txt) txt.oninput = () => { S.answers[qid + "_outro"] = txt.value; $("outroCount").textContent = txt.value.length + "/200"; save(); refresh(); };
    app.querySelectorAll(".opt").forEach(b => {
      b.onclick = () => {
        const v = b.dataset.v;
        if (q.multi) {
          let arr = (S.answers[qid] || []).slice();
          const ex = q.options.find(o => o.id === v).exclusive;
          if (ex) arr = arr.includes(v) ? [] : [v];
          else { arr = arr.filter(x => !q.options.find(o => o.id === x).exclusive); arr = arr.includes(v) ? arr.filter(x => x !== v) : arr.concat(v); }
          S.answers[qid] = arr;
          app.querySelectorAll(".opt").forEach(x => { const s = arr.includes(x.dataset.v); x.classList.toggle("sel", s); x.setAttribute("aria-pressed", s); });
          save(); refresh();
        } else {
          S.answers[qid] = v; save();
          app.querySelectorAll(".opt").forEach(x => { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", x === b); });
          refresh();
          if (box) box.hidden = v !== "outro";
          if (v === "outro") { clearTimeout(timer); txt.focus(); return; }
          clearTimeout(timer); timer = setTimeout(advance, 280); // escolha única avança sozinha
        }
      };
    });
    next.onclick = advance;
  }

  // ───────── contato ─────────
  function cnpjValido(c) {
    c = (c || "").replace(/\D/g, "");
    if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    const calc = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += +c[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return calc(12) === +c[12] && calc(13) === +c[13];
  }
  const maskCnpj = v => v.replace(/\D/g, "").slice(0, 14).replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
  const maskTel = v => { const d = v.replace(/\D/g, "").slice(0, 11); return d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; };
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  function titleCase(s) {
    const low = ["de", "da", "do", "das", "dos", "e"];
    return String(s || "").toLowerCase().replace(/\s+-\s+.*$/, "").replace(/\bs\.?\/?a\.?(?=\s|$)/g, "").replace(/\b(ltda|eireli|me|epp|mei)\b\.?/g, "").replace(/\s*\d{8,}$/, "").replace(/\s+/g, " ").trim()
      .split(" ").map((w, i) => (i > 0 && low.includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  }
  const empresaNome = () => { const i = S.cnpjInfo; return titleCase(i && (i.fantasia || i.razao)) || ""; };
  function normCnpj(j) {
    return { razao: j.razao_social || "", fantasia: j.nome_fantasia || "", uf: j.uf || "", cidade: j.municipio || "", cnae: j.cnae_fiscal, cnaeDesc: j.cnae_fiscal_descricao || "",
      porte: j.porte || j.descricao_porte || "", situacao: j.descricao_situacao_cadastral || "", abertura: j.data_inicio_atividade || "" };
  }
  function fetchProvider(url) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
    return fetch(url, { signal: ctl.signal }).then(r => (r.ok ? r.json() : Promise.reject({ status: r.status }))).then(normCnpj).finally(() => clearTimeout(t));
  }
  function lookupCnpj(d) {
    return fetchProvider("https://brasilapi.com.br/api/cnpj/v1/" + d).catch(e1 =>
      fetchProvider("https://minhareceita.org/" + d).catch(e2 => Promise.reject({ notFound: !!(e1 && e1.status === 404 && e2 && e2.status === 404) })));
  }

  function renderContato() {
    const c = S.contato;
    shell(`<main class="q fade">
      <div class="teaser">
        <div class="tz-row">
          <div class="tz-score" aria-hidden="true"><b class="blur" id="tzn">2</b></div>
          <div><span class="eyebrow live"><i class="pulse"></i>Diagnóstico pronto</span><h2>Seu nível já foi calculado</h2><p>Preencha para ver o resultado e receber a aula no WhatsApp e no e-mail.</p></div>
        </div>
      </div>
      <form id="f" novalidate>
        <div class="field"><label for="nome">Seu nome</label><input class="input" id="nome" autocomplete="name" placeholder="Nome e sobrenome" value="${esc(c.nome)}" /><span class="hint" id="h-nome"></span></div>
        <div class="field"><label for="cnpj">CNPJ da empresa</label><input class="input" id="cnpj" inputmode="numeric" autocomplete="off" placeholder="00.000.000/0000-00" value="${esc(c.cnpj)}" /><span class="hint" id="h-cnpj"></span></div>
        <div class="field"><label for="email">E-mail</label><input class="input" id="email" type="email" autocomplete="email" placeholder="voce@empresa.com.br" value="${esc(c.email)}" /><span class="hint" id="h-email"></span></div>
        <div class="field"><label for="whatsapp">WhatsApp</label><input class="input" id="whatsapp" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000" value="${esc(c.whatsapp)}" /><span class="hint" id="h-whatsapp"></span></div>
        <p class="consent">Ao continuar, você recebe a aula e o contato de um especialista pelo WhatsApp. <a href="${esc(CFG.privacyUrl || "#")}" target="_blank" rel="noopener">Política de privacidade</a></p>
      </form>
    </main>
    <div class="sticky"><div class="wrap"><div class="nav"><button class="btn ghost" id="back" type="button">Voltar</button><button class="btn cta" id="send" type="button">Ver meu diagnóstico</button></div></div></div>`,
      { step: STEPS.length, sticky: true });
    track("form_view");
    $("back").onclick = () => go("#/p/" + STEPS[STEPS.length - 2]);
    // resultado "censurado": troca nível e produto borrados o tempo todo (parado se o usuário prefere menos movimento)
    if (!reduce()) {
      clearInterval(rotTimer);
      rotTimer = setInterval(() => {
        const n = $("tzn"); if (!n) return clearInterval(rotTimer);
        const k = Math.floor(Math.random() * 4);
        n.textContent = k + 1;
      }, 160);
    }

    const hint = (id, msg, cls) => { const h = $("h-" + id); h.textContent = msg || ""; h.className = "hint" + (cls ? " " + cls : ""); };
    let lastCnpj = "", seq = 0;
    const digits = () => $("cnpj").value.replace(/\D/g, "");
    const infoOk = d => !!(S.cnpjInfo && S.cnpjInfo.cnpj === d && !S.cnpjInfo.falhaConsulta);
    const okCard = info => {
      const nome = titleCase(info.fantasia || info.razao) || "CNPJ encontrado";
      const razao = info.razao && titleCase(info.razao) !== nome ? info.razao : "";
      const local = [titleCase(info.cidade), info.uf].filter(Boolean).join("/");
      const sub = [razao, local].filter(Boolean).join(" · ");
      const h = $("h-cnpj");
      h.className = "hint ok cnpj-ok";
      h.innerHTML = `<span class="ck">${ICON.check}</span><span><b>${esc(nome)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>`;
    };
    const INCOMPLETO = "CNPJ incompleto. Informe os 14 números de um CNPJ válido.";
    const INVALIDO = "CNPJ inválido. Confira os números e informe um CNPJ válido.";
    const runLookup = (force, blur) => {
      const d = digits();
      if (!d.length) { lookupP = null; lastCnpj = ""; hint("cnpj", blur ? "Informe o CNPJ da empresa." : "", blur ? "bad" : ""); return; }
      if (d.length < 14) { lookupP = null; lastCnpj = ""; hint("cnpj", blur ? INCOMPLETO : "", blur ? "bad" : ""); if (blur) $("cnpj").classList.add("err"); return; }
      if (!cnpjValido(d)) { lookupP = null; lastCnpj = ""; hint("cnpj", INVALIDO, "bad"); $("cnpj").classList.add("err"); return; }
      if (d === lastCnpj && !force) return;
      if (infoOk(d) && !force) { lastCnpj = d; okCard(S.cnpjInfo); return; }
      lastCnpj = d; S.cnpjInfo = null; hint("cnpj", "Consultando CNPJ…");
      const my = ++seq;
      lookupP = lookupCnpj(d).then(info => {
        if (my !== seq) return null;
        info.cnpj = d; info.servico = E.prestaServico(info.cnae); S.cnpjInfo = info; save();
        okCard(info);
        return info;
      }).catch(err => {
        if (my !== seq) return null;
        if (err && err.notFound) { hint("cnpj", "CNPJ não encontrado na Receita. Confira os números e informe um CNPJ válido.", "bad"); $("cnpj").classList.add("err"); }
        else hint("cnpj", "Não conseguimos consultar o CNPJ agora, mas você pode continuar.");
        return null;
      });
    };
    $("cnpj").oninput = e => { e.target.value = maskCnpj(e.target.value); e.target.classList.remove("err"); runLookup(); };
    $("cnpj").onblur = () => runLookup(false, true);
    $("whatsapp").oninput = e => { e.target.value = maskTel(e.target.value); e.target.classList.remove("err"); };
    ["nome", "email"].forEach(id => { $(id).oninput = e => e.target.classList.remove("err"); });
    runLookup();

    $("send").onclick = async () => {
      const v = { nome: $("nome").value.trim(), cnpj: $("cnpj").value.trim(), email: $("email").value.trim(), whatsapp: $("whatsapp").value.trim() };
      const tel = v.whatsapp.replace(/\D/g, "");
      const errs = {
        nome: v.nome.replace(/\s/g, "").length < 3 ? "Informe seu nome" : "",
        cnpj: !v.cnpj ? "Informe o CNPJ da empresa." : v.cnpj.replace(/\D/g, "").length < 14 ? INCOMPLETO : !cnpjValido(v.cnpj) ? INVALIDO : "",
        email: !emailOk(v.email) ? "Informe um e-mail válido" : "",
        whatsapp: tel.length < 10 || (tel.length === 11 && tel[2] !== "9") ? "Informe um WhatsApp com DDD" : ""
      };
      Object.keys(errs).forEach(k => { if (k !== "cnpj" || errs[k]) hint(k, errs[k], errs[k] ? "bad" : ""); $(k).classList.toggle("err", !!errs[k]); });
      if (Object.values(errs).some(Boolean)) { $(Object.keys(errs).find(k => errs[k])).focus(); return; }
      if ($("h-cnpj").classList.contains("bad")) { $("cnpj").classList.add("err"); $("cnpj").focus(); return; } // CNPJ inexistente
      S.contato = v; save();
      const btn = $("send"); btn.disabled = true; btn.textContent = "Gerando diagnóstico…";
      const d = digits();
      if (!infoOk(d) && lookupP) await Promise.race([lookupP, new Promise(r => setTimeout(r, 8000))]).catch(() => null);
      // Consulta falhou: segue sem os dados do CNPJ (prestaServico = null; o n8n reconsulta)
      if (!infoOk(d)) S.cnpjInfo = { cnpj: d, servico: null, falhaConsulta: true };
      S.leadSent = true; save();
      sendLead();
      go("#/analisando");
    };
  }

  // ───────── lead ─────────
  const cookie = n => (document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")) || [])[1] || "";
  const servico = () => (S.cnpjInfo && S.cnpjInfo.servico !== undefined ? S.cnpjInfo.servico : null);
  function buildLead() {
    const a = S.answers, i = S.cnpjInfo || {}, d = E.diagnosticar(a, servico());
    return {
      schemaVersion: "2.0", lead_id: S.id, timestamp: new Date().toISOString(),
      contato: { nome: S.contato.nome, cnpj: S.contato.cnpj, email: S.contato.email, whatsapp: S.contato.whatsapp, whatsapp_corrigido: S.contato.whatsapp_corrigido || "" },
      empresa: { razao_social: i.razao || "", nome_fantasia: i.fantasia || "", uf: i.uf || "", cidade: i.cidade || "", cnae: i.cnae || "", cnae_descricao: i.cnaeDesc || "", porte: i.porte || "", situacao: i.situacao || "", abertura: i.abertura || "", prestaServico: servico(), consulta_ok: !i.falhaConsulta },
      respostas: { quem: a.quem, frase: a.frase, situacoes: a.situacoes, faturamento: a.faturamento, passo: a.passo },
      respostas_texto: { quem: E.optLabel("quem", a.quem), frase: a.frase === "outro" ? "Outro: " + (a.frase_outro || "") : E.optLabel("frase", a.frase), situacoes: (a.situacoes || []).map(k => E.optLabel("situacoes", k)), faturamento: E.optLabel("faturamento", a.faturamento), passo: E.optLabel("passo", a.passo) },
      diagnostico: { score: d.score, nivel: d.nivel, nivel_nome: d.nivelInfo.nome, produto: d.produto, produto_nome: d.produtoInfo.nome, desejo: d.desejo, ajuste: d.ajuste, pontos: d.pontos, motivos: d.motivos, classe_faturamento: d.classe, urgencia: d.urgencia },
      aula: { titulo: (CFG.aula || {}).titulo || "", url: (CFG.aula || {}).url || "" },
      utm: S.utm, meta: { fbp: cookie("_fbp"), fbc: cookie("_fbc") }, page_url: location.origin + location.pathname
    };
  }
  function sendCorrecao() {
    const ev = { schemaVersion: "2.0", evento: "whatsapp_corrigido", lead_id: S.id, timestamp: new Date().toISOString(), whatsapp_original: S.contato.whatsapp, whatsapp_corrigido: S.contato.whatsapp_corrigido };
    track("whatsapp_corrigido", {});
    if (!CFG.webhookUrl) { console.info("[Financerize quiz] webhook desligado. Correção que seria enviada:", ev); return; }
    try { fetch(CFG.webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev), keepalive: true }).catch(() => {}); } catch (e) { /* ok */ }
  }
  function sendLead() {
    const lead = buildLead();
    track("lead_submitted", { servico: lead.empresa.prestaServico, nivel: lead.diagnostico.nivel, produto: lead.diagnostico.produto });
    if (!CFG.webhookUrl) { console.info("[Financerize quiz] webhook desligado. Lead que seria enviado:", lead); return; }
    try { fetch(CFG.webhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lead), keepalive: true }).catch(() => {}); } catch (e) { /* ok */ }
  }

  // ───────── analisando ─────────
  function renderAnalisando() {
    const rows = ["Rotina financeira", "Situações do dia a dia", "Momento da empresa", "Próximo passo"];
    shell(`<main class="loading fade"><span class="eyebrow">Analisando</span><h2>Montando seu diagnóstico</h2>
      <div class="lbar"><i id="lfill"></i></div>
      <ul class="lsteps">${rows.map((r, i) => `<li id="ls${i}"><span class="ls-dot">${ICON.check}</span>${esc(r)}</li>`).join("")}</ul></main>`, { step: STEPS.length });
    let i = 0; const per = reduce() ? 150 : 550;
    const run = () => {
      const li = $("ls" + i); if (!li) return;
      li.classList.add("on");
      timer = setTimeout(() => {
        li.classList.remove("on"); li.classList.add("done");
        $("lfill").style.width = Math.round((i + 1) / rows.length * 100) + "%";
        i++;
        if (i < rows.length) run(); else timer = setTimeout(() => go("#/resultado"), 300);
      }, per);
    };
    timer = setTimeout(run, 120);
  }

  // ───────── resultado ─────────
  const waUrl = msg => "https://wa.me/" + (CFG.whatsapp || "") + "?text=" + encodeURIComponent(msg);
  const telMask = t => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.length === 11 ? "9" : ""}••••-${d.slice(-4)}` : ""; };

  function renderResultado() {
    const a = S.answers, d = E.diagnosticar(a, servico());
    track("result_view", { nivel: d.nivel, score: d.score });
    const empresa = empresaNome();
    const primeiro = titleCase((S.contato.nome || "").trim().split(/\s+/)[0] || "");
    const titulo = primeiro ? `<span class="who">${esc(primeiro)}</span>, sua empresa está no nível de` : "Sua empresa está no nível de";

    const trilha = E.NIVEIS.map(n => `<li class="${n.n === d.nivel ? "cur" : n.n < d.nivel ? "past" : ""}"><em>${n.n === d.nivel ? "Você está aqui" : ""}</em><i></i><small>Nível ${n.n}</small><span>${esc(n.curto)}</span></li>`).join("");
    const linhas = E.ajuda(a, d).map(r => `<div class="vs-row"><small>${esc(r.t)}</small><div class="vs-cells"><div class="c no"><span class="vs-ic">${ICON.x}</span><span>${esc(r.hoje)}</span></div><div class="c yes"><span class="vs-ic">${ICON.check}</span><span>${esc(r.com)}</span></div></div></div>`).join("");
    const dc = E.dica(d), aula = CFG.aula || {};
    const wa = waUrl(E.mensagemWhatsApp(a, empresa || "(não informado)", d));

    shell(`<main class="result">
      <section class="r-hero rv" style="--d:0s">
        <span class="eyebrow">Seu diagnóstico</span>
        <h1>${titulo} <span class="hl">${esc(d.nivelInfo.nome)}</span></h1>
        <p class="lead">${esc(E.descricao(a, d))}</p>
        ${E.pontos(a, d).length ? `<div class="pontos"><span class="k">Pontos de atenção</span><ul>${E.pontos(a, d).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
      </section>

      <section class="card score-card rv" style="--d:.12s">
        <div class="sc-top">
          <div>
            <span class="k">Score geral</span>
            <div class="sc-num"><b id="scn" data-count="${d.score}">0</b><small>/100</small></div>
          </div>
          <div class="sc-niv"><span class="k">Nível de maturidade</span><b>${esc(d.nivelInfo.nome)}</b></div>
        </div>
        <div class="sc-bar"><i id="scb" data-w="${d.score}"></i></div>
        <ol class="trilha">${trilha}</ol>
      </section>

      <section class="sec rv" style="--d:.26s">
        <h2>Como a Financerize pode ajudar</h2>
        <div class="vs">
          <div class="vs-head"><span class="chip no">Hoje</span><span class="chip yes">Com a Financerize</span></div>
          ${linhas}
        </div>
      </section>

      <section class="dica rv" style="--d:.38s">
        <span class="dica-ic">${ICON.bulb}</span>
        <div><span class="k">Dica extra</span><b>${esc(dc.t)}</b><p>${esc(dc.d)}</p></div>
      </section>

      <section class="aula rv" style="--d:.48s">
        <div class="aula-head"><span class="tag">${ICON.gift} Seu bônus está a caminho</span></div>
        <h2>Aula completa de gestão financeira com <span class="hl">Gabriel Tarhun</span></h2>
        <div class="aula-env">
          <span class="env"><span class="env-ic wa">${ICON.wa}</span>WhatsApp</span>
          <span class="env"><span class="env-ic mail">${ICON.mail}</span>E-mail</span>
        </div>
        <div class="tel-conf" id="telConf">
          <p class="tel-show">Enviamos para <b id="telAtual">${esc(S.contato.whatsapp_corrigido || S.contato.whatsapp || "")}</b> · <button type="button" class="tel-link" id="telEdit">Não é esse número? Corrigir</button></p>
          <div class="tel-form" id="telForm" hidden>
            <input class="input" id="telNovo" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 00000-0000" />
            <button type="button" class="btn" id="telSalvar">Salvar</button>
          </div>
          <span class="hint" id="telHint"></span>
        </div>
        <p class="aula-note">Fique de olho: a aula chega em instantes. Assista antes de falar com o especialista e aproveite ainda mais a conversa.</p>
      </section>

      <section class="cta-card rv" style="--d:.58s">
        <h2>Quer entender como aplicar isso na sua empresa?</h2>
        <a class="btn cta cta-live" href="${wa}" target="_blank" rel="noopener" data-cta="resultado">${ICON.wa} Fale com um especialista</a>
      </section>
    </main>`, { wide: true });
    app.querySelectorAll("[data-cta]").forEach(el => el.addEventListener("click", () => track("cta_click", { where: el.dataset.cta })));

    // confirmação do WhatsApp: o lead pode corrigir; guardamos o original e o corrigido
    const telForm = $("telForm"), telNovo = $("telNovo"), telHint = $("telHint");
    $("telEdit").onclick = () => { telForm.hidden = false; telNovo.value = $("telAtual").textContent; telNovo.focus(); telNovo.select(); };
    telNovo.oninput = () => { telNovo.value = maskTel(telNovo.value); telNovo.classList.remove("err"); telHint.textContent = ""; telHint.className = "hint"; };
    telNovo.onkeydown = e => { if (e.key === "Enter") $("telSalvar").click(); };
    $("telSalvar").onclick = () => {
      const t = telNovo.value.replace(/\D/g, "");
      if (t.length < 10 || (t.length === 11 && t[2] !== "9")) { telNovo.classList.add("err"); telHint.textContent = "Informe um WhatsApp com DDD."; telHint.className = "hint bad"; return; }
      const novo = maskTel(t);
      telForm.hidden = true;
      if (novo !== (S.contato.whatsapp_corrigido || S.contato.whatsapp)) {
        S.contato.whatsapp_corrigido = novo; save();
        $("telAtual").textContent = novo;
        sendCorrecao();
      }
      telHint.textContent = "Pronto! A aula vai para esse número."; telHint.className = "hint ok";
    };

    // contagem do score e barra
    const n = $("scn"), bar = $("scb"), alvo = d.score;
    if (reduce()) { n.textContent = alvo; bar.style.width = alvo + "%"; return; }
    setTimeout(() => {
      bar.style.width = alvo + "%";
      const t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 1100), e = 1 - Math.pow(1 - k, 3); n.textContent = Math.round(alvo * e); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, 350);
  }

  route();
})();
