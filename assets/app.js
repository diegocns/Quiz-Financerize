/*
 * Diagnóstico Financeiro Financerize — reconstrução em JS puro do app Lovable
 * (diagnostico.financerize.com.br). Mesmo fluxo, textos, classes Tailwind,
 * payload do webhook, eventos de Pixel e tratamento de status HTTP.
 */
(function () {
  "use strict";

  // ---------- Configuração ----------
  // Webhook desligado por enquanto. Para religar:
  // "https://nutri-n8n-blueocean.hrkyv4.easypanel.host/webhook/financerize-quiz-diagnostico-v1"
  var API_URL = "";
  var REQUEST_TIMEOUT_MS = 65000;
  var PROCESSING_RETRY_DELAY_MS = 4000;
  var PROCESSING_MAX_RETRIES = 3;
  var SESSION_KEY = "financerize.diagnosis.session";
  var WHATSAPP_NUMBER = "556184062589";
  var CTA_LABEL = "Quero falar com um especialista financeiro";
  var CTA_DEFAULT_TITLE = "Quer ajuda para melhorar esses números?";
  var LOGO_URL = "assets/financerize-logo.png";
  var LEAD_BUSINESS_MODELS = ["services", "recurring_services"];

  var PILLAR_LABELS = {
    financialClarity: "Clareza financeira",
    processControl: "Controle de processos",
    profitability: "Lucratividade",
    strategicIndicators: "Indicadores estratégicos",
    predictability: "Previsibilidade",
  };
  var PILLAR_ORDER = ["financialClarity", "processControl", "profitability", "strategicIndicators", "predictability"];

  var QUESTIONS = [
    { id: "q1", field: "businessModel", eyebrow: "Modelo de negócio", title: "Qual dessas opções melhor descreve o seu negócio?", options: [
      ["services", "Prestação de serviços"], ["recurring_services", "Serviços recorrentes"], ["digital_business", "Negócio digital"],
      ["services_and_products", "Serviços e produtos"], ["commerce", "Comércio"], ["industry", "Indústria"], ["other", "Outro"] ] },
    { id: "q2", field: "businessSegment", eyebrow: "Segmento", title: "Em qual segmento sua empresa atua?", options: [
      ["marketing_agency", "Agência de marketing"], ["consulting", "Consultoria"], ["technology_saas", "Tecnologia / SaaS"],
      ["education", "Educação"], ["health", "Saúde"], ["accounting", "Contabilidade"], ["legal", "Jurídico"],
      ["architecture_engineering", "Arquitetura / Engenharia"], ["professional_services", "Serviços profissionais"],
      ["other_services", "Outros serviços"], ["other", "Outro"] ] },
    { id: "q3", field: "financialControl", eyebrow: "Controle financeiro", title: "Como você controla o financeiro da sua empresa hoje?", options: [
      ["unstructured", "Sem estrutura definida"], ["manual", "Controle manual"], ["spreadsheets", "Planilhas"],
      ["system_plus_spreadsheets", "Sistema + planilhas"], ["financial_system", "Sistema financeiro"] ] },
    { id: "q3b", field: "parallelProcessDependency", eyebrow: "Processos paralelos", title: "Mesmo usando um sistema, você ainda precisa recorrer a planilhas ou cálculos manuais para chegar aos indicadores que precisa?", options: [
      ["frequently", "Com frequência"], ["sometimes", "Às vezes"], ["rarely", "Raramente"], ["never", "Nunca"] ] },
    { id: "q4", field: "profitClarity", eyebrow: "Clareza do lucro", title: "Se eu te perguntasse agora quanto sua empresa realmente lucrou no último mês, você saberia?", options: [
      ["precisely", "Sim, com precisão"], ["good_estimate", "Tenho uma boa estimativa"], ["need_to_calculate", "Precisaria calcular"], ["dont_know", "Não saberia dizer"] ] },
    { id: "q5", field: "profitabilityVisibility", eyebrow: "Lucratividade", title: "Você consegue identificar quais clientes, projetos ou serviços realmente dão mais lucro para sua empresa?", options: [
      ["easy", "Sim, com facilidade"], ["requires_analysis", "Sim, mas exige análise"], ["perception_only", "Só por percepção"], ["cannot_identify", "Não consigo identificar"] ] },
    { id: "q6", field: "trackedIndicators", eyebrow: "Indicadores", title: "Quais destes números você consegue acompanhar hoje com segurança?", helper: "Pode marcar mais de uma opção.", multiple: true, exclusiveValue: "none", options: [
      ["operating_margin", "Margem operacional"], ["profitability_by_project", "Lucratividade por projeto"], ["cac", "CAC"], ["ltv", "LTV"], ["roi", "ROI"],
      ["break_even", "Ponto de equilíbrio"], ["projected_cash_flow", "Fluxo de caixa projetado"], ["working_capital", "Capital de giro"], ["none", "Nenhum deles com segurança"] ] },
    { id: "q7", field: "monthlyRevenue", eyebrow: "Faturamento", title: "Qual é o faturamento médio mensal da sua empresa?", options: [
      ["under_15k", "Até R$15 mil"], ["15k_30k", "R$15 mil a R$30 mil"], ["30k_50k", "R$30 mil a R$50 mil"],
      ["50k_100k", "R$50 mil a R$100 mil"], ["100k_300k", "R$100 mil a R$300 mil"], ["over_300k", "Acima de R$300 mil"] ] },
    { id: "q8", field: "purchaseIntent", eyebrow: "Momento", title: "Hoje, qual dessas frases melhor representa o momento da sua empresa?", options: [
      ["need_now", "Preciso resolver isso agora"], ["looking_for_tool", "Estou procurando uma ferramenta"], ["next_months", "Pretendo resolver nos próximos meses"],
      ["researching", "Estou apenas pesquisando"], ["current_management_is_enough", "Minha gestão atual já é suficiente"] ] },
  ];
  var SYSTEM_CONTROLS = ["system_plus_spreadsheets", "financial_system"];

  var EMPTY_ANSWERS = {
    businessModel: "", businessSegment: "", financialControl: "", parallelProcessDependency: null,
    profitClarity: "", profitabilityVisibility: "", trackedIndicators: [], monthlyRevenue: "", purchaseIntent: "",
  };
  var EMPTY_LEAD = { name: "", email: "", phone: "", company: "" };
  var EMPTY_ATTRIBUTION = { utmSource: "", utmMedium: "", utmCampaign: "", utmContent: "", utmTerm: "", fbclid: "", gclid: "", fbp: "", fbc: "" };

  var LOADING_STEPS = [
    "Analisando suas respostas...",
    "Identificando seus principais gaps financeiros...",
    "Comparando seu nível de gestão...",
    "Preparando seu diagnóstico personalizado...",
  ];

  var STATUS_COPY = {
    processing_pending: { eyebrow: "Quase pronto", title: "Seu diagnóstico ainda está sendo processado.", message: "Aguarde alguns instantes e tente novamente — suas respostas continuam salvas.", retry: true },
    conflict: { eyebrow: "Envio já registrado", title: "Já recebemos esse envio.", message: "Detectamos um conflito ao registrar o diagnóstico. Nossa equipe consegue recuperar seus dados — tente novamente em alguns instantes.", retry: true },
    invalid: { eyebrow: "Não foi possível concluir", title: "Precisamos revisar algumas respostas.", message: "Não conseguimos concluir seu diagnóstico com as informações enviadas. Revise suas respostas e envie novamente.", retry: false },
    unavailable: { eyebrow: "Serviço indisponível", title: "Não conseguimos concluir seu diagnóstico agora.", message: "Tente novamente em alguns instantes. Suas respostas foram preservadas.", retry: true },
    server_error: { eyebrow: "Algo deu errado", title: "Não foi possível concluir o diagnóstico. Tente novamente.", message: "Suas respostas continuam salvas — basta tentar novamente.", retry: true },
    error: { eyebrow: "Algo deu errado", title: "Seus dados continuam seguros aqui.", message: "Tivemos um problema de conexão ao enviar seu diagnóstico. Tente novamente sem refazer o quiz.", retry: true },
  };

  // ---------- Ícones (lucide) ----------
  var ICONS = {
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    lock: '<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
    sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  };
  function icon(name, cls, strokeWidth) {
    var span = document.createElement("span");
    span.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
      (strokeWidth || 2) + '" stroke-linecap="round" stroke-linejoin="round" class="lucide ' + (cls || "") + '" aria-hidden="true">' + ICONS[name] + "</svg>";
    return span.firstChild;
  }

  // ---------- DOM helper ----------
  function h(tag, props) {
    var el = document.createElement(tag);
    var children = Array.prototype.slice.call(arguments, 2);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v === undefined || v === null || v === false) return;
        if (k === "class") el.className = v;
        else if (k === "style") Object.assign(el.style, v);
        else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k in el && k !== "list" && k !== "type") el[k] = v;
        else el.setAttribute(k, v === true ? "" : v);
      });
    }
    (function append(list) {
      list.forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        if (Array.isArray(c)) append(c);
        else el.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
      });
    })(children);
    return el;
  }
  function scoreValue(v) {
    return [String(v), h("span", { class: "text-[0.6em] font-bold opacity-60" }, "/100")];
  }

  // ---------- Tracking ----------
  function track(event, props) {
    props = props || {};
    try {
      if (window.posthog && window.posthog.capture) window.posthog.capture(event, props);
      if (window.dataLayer) window.dataLayer.push(Object.assign({ event: event }, props));
    } catch (e) {}
  }
  function fbTrack(event, params, options) {
    try {
      if (!window.fbq) return;
      if (options) window.fbq("track", event, params || {}, options);
      else window.fbq("track", event, params || {});
    } catch (e) {}
  }
  function fbLead(submissionId, businessModel) {
    if (!submissionId || LEAD_BUSINESS_MODELS.indexOf(businessModel || "") === -1) return;
    var key = "fb_lead_" + submissionId;
    try { if (localStorage.getItem(key)) return; } catch (e) {}
    fbTrack("Lead", {}, { eventID: submissionId });
    try { localStorage.setItem(key, "1"); } catch (e) {}
  }
  function fbContact(submissionId) {
    var key = "fb_contact_" + submissionId;
    try { if (submissionId && localStorage.getItem(key)) return; } catch (e) {}
    fbTrack("Contact");
    try { if (submissionId) localStorage.setItem(key, "1"); } catch (e) {}
  }
  function fbStep(submissionId, stepId, stepNumber, totalSteps) {
    if (!submissionId) return;
    var key = "fb_steps_" + submissionId;
    var seen = [];
    try { seen = JSON.parse(sessionStorage.getItem(key) || "[]"); if (!Array.isArray(seen)) seen = []; } catch (e) { seen = []; }
    if (seen.indexOf(stepId) !== -1) return;
    try { if (window.fbq) window.fbq("trackCustom", "Quiz_" + stepId, { step_id: stepId, step_number: stepNumber, total_steps: totalSteps }); } catch (e) {}
    try { sessionStorage.setItem(key, JSON.stringify(seen.concat([stepId]))); } catch (e) {}
  }

  // ---------- Sessão e atribuição ----------
  function uuid() {
    return window.crypto && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "sub-" + Date.now() + "-" + Math.random().toString(16).slice(2, 10);
  }
  function readSession() {
    try { var raw = sessionStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeSession(s) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {} }
  function clearSession() { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} }
  function readAttribution() {
    var p = new URLSearchParams(location.search);
    var g = function (k) { return p.get(k) || ""; };
    var a = { utmSource: g("utm_source"), utmMedium: g("utm_medium"), utmCampaign: g("utm_campaign"), utmContent: g("utm_content"),
      utmTerm: g("utm_term"), fbclid: g("fbclid"), gclid: g("gclid"), fbp: "", fbc: "" };
    var hasAny = Object.keys(a).some(function (k) { return a[k].length > 0; });
    if (hasAny) return a;
    var s = readSession();
    return (s && s.attribution) || Object.assign({}, EMPTY_ATTRIBUTION);
  }
  function readFbCookies() {
    var get = function (name) {
      var c = document.cookie.split(";").map(function (x) { return x.trim(); }).find(function (x) { return x.indexOf(name + "=") === 0; });
      return c ? decodeURIComponent(c.slice(name.length + 1)) : "";
    };
    try { return { fbp: get("_fbp"), fbc: get("_fbc") }; } catch (e) { return { fbp: "", fbc: "" }; }
  }
  function initSession() {
    var s = readSession();
    if (s && s.submissionId) {
      return Object.assign({}, s, {
        submittedAt: s.submittedAt || new Date().toISOString(),
        attribution: Object.assign({}, EMPTY_ATTRIBUTION, s.attribution || readAttribution()),
      });
    }
    return { submissionId: uuid(), submittedAt: new Date().toISOString(), attribution: readAttribution() };
  }

  // ---------- API ----------
  function buildPayload() {
    var a = state.answers, l = state.lead;
    return {
      schemaVersion: "1.0",
      submissionId: state.submissionId,
      submittedAt: state.submittedAt,
      lead: { name: l.name.trim(), email: l.email.trim(), phone: l.phone.trim(), company: l.company.trim() },
      answers: {
        businessModel: a.businessModel, businessSegment: a.businessSegment, financialControl: a.financialControl,
        parallelProcessDependency: a.parallelProcessDependency, profitClarity: a.profitClarity,
        profitabilityVisibility: a.profitabilityVisibility, trackedIndicators: a.trackedIndicators,
        monthlyRevenue: a.monthlyRevenue, purchaseIntent: a.purchaseIntent,
      },
      attribution: state.attribution,
    };
  }
  async function postOnce(payload) {
    if (!API_URL.trim()) return { kind: "error", detail: "MISSING_API_URL" };
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, REQUEST_TIMEOUT_MS);
    try {
      var res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: ctrl.signal });
      if (res.status === 200) return { kind: "success", data: await res.json() };
      if (res.status === 202) return { kind: "processing" };
      if (res.status === 409) { console.error("IDEMPOTENCY_CONFLICT", { submissionId: payload.submissionId }); return { kind: "conflict" }; }
      if (res.status === 403 || res.status === 415) return { kind: "error", detail: "HTTP_" + res.status };
      if (res.status === 422) return { kind: "invalid" };
      if (res.status === 500) return { kind: "server_error" };
      if (res.status === 503) return { kind: "unavailable" };
      return { kind: "error", detail: "HTTP_" + res.status };
    } catch (e) {
      return { kind: "error", detail: e && e.name === "AbortError" ? "TIMEOUT" : "NETWORK_ERROR" };
    } finally {
      clearTimeout(timer);
    }
  }
  async function submitDiagnosis(payload) {
    var r = await postOnce(payload);
    for (var i = 0; i < PROCESSING_MAX_RETRIES && r.kind === "processing"; i++) {
      await new Promise(function (ok) { setTimeout(ok, PROCESSING_RETRY_DELAY_MS); });
      r = await postOnce(payload);
    }
    return r;
  }

  // ---------- Validação e máscara ----------
  function maskPhone(v) {
    var d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.length ? "(" + d : "";
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 3) + " " + d.slice(3, 7) + "-" + d.slice(7);
  }
  function leadErrors(l) {
    var n = l.name.trim().length, c = l.company.trim().length;
    return {
      name: n >= 2 && n <= 80 ? "" : "Informe seu nome completo.",
      company: c >= 2 && c <= 100 ? "" : "Informe o nome da empresa.",
      phone: l.phone.replace(/\D/g, "").length >= 10 ? "" : "Informe um WhatsApp válido com DDD.",
      email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(l.email.trim()) ? "" : "Informe um e-mail válido.",
    };
  }

  // ---------- Estado ----------
  var state = {
    view: { kind: "question", index: 0 },
    answers: Object.assign({}, EMPTY_ANSWERS, { trackedIndicators: [] }),
    lead: Object.assign({}, EMPTY_LEAD),
    sending: false,
    submissionId: "",
    submittedAt: "",
    attribution: null,
    fbCaptured: false,
    leadTouched: false,
  };
  var inFlight = false;
  var lastStepTracked = "";
  var leadViewed = false;
  var lastScreenKey = "";
  var loadingTimer = null;

  function persist() {
    if (!state.submissionId || !state.attribution) return;
    writeSession({ submissionId: state.submissionId, submittedAt: state.submittedAt, attribution: state.attribution,
      fbCaptured: state.fbCaptured, answers: state.answers, lead: state.lead });
  }
  function visibleQuestions() {
    return QUESTIONS.filter(function (q) { return q.id !== "q3b" || SYSTEM_CONTROLS.indexOf(state.answers.financialControl) !== -1; });
  }
  function isAnswered(q) {
    if (q.multiple) return state.answers.trackedIndicators.length > 0;
    var v = state.answers[q.field];
    return typeof v === "string" && v.length > 0;
  }
  function setView(v) { state.view = v; render(); }

  function selectOption(q, value) {
    state.answers[q.field] = value;
    if (q.id === "q3" && SYSTEM_CONTROLS.indexOf(value) === -1) state.answers.parallelProcessDependency = null;
    persist(); render();
  }
  function toggleIndicator(value) {
    var cur = state.answers.trackedIndicators;
    if (value === "none") state.answers.trackedIndicators = cur.indexOf("none") !== -1 ? [] : ["none"];
    else {
      var rest = cur.filter(function (x) { return x !== "none"; });
      state.answers.trackedIndicators = rest.indexOf(value) !== -1 ? rest.filter(function (x) { return x !== value; }) : rest.concat([value]);
    }
    persist(); render();
  }
  function next() {
    var qs = visibleQuestions(), v = state.view;
    if (v.kind !== "question" || !qs[v.index]) return;
    track("quiz_step_completed", { question_id: qs[v.index].id, step: v.index + 1, total_steps: qs.length + 1 });
    setView(v.index >= qs.length - 1 ? { kind: "lead" } : { kind: "question", index: v.index + 1 });
  }
  function back() {
    var v = state.view;
    if (v.kind === "question" && v.index > 0) return setView({ kind: "question", index: v.index - 1 });
    if (v.kind === "lead") return setView({ kind: "question", index: visibleQuestions().length - 1 });
    if (v.kind === "status") setView({ kind: "lead" });
  }

  async function submit(isRetry) {
    if (!state.submissionId || !state.attribution || inFlight) return;
    inFlight = true;
    state.sending = true;
    setView({ kind: "processing" });
    if (!isRetry) track("lead_submitted");
    track("diagnosis_requested", { submission_id: state.submissionId, retry: !!isRetry });
    if (!state.fbCaptured) {
      var fb = readFbCookies();
      state.attribution = Object.assign({}, state.attribution, { fbp: fb.fbp, fbc: fb.fbc });
      state.fbCaptured = true;
      persist();
    }
    var r = await submitDiagnosis(buildPayload());
    inFlight = false;
    state.sending = false;
    if (r.kind === "success") {
      track("diagnosis_success", { submission_id: state.submissionId });
      fbLead(state.submissionId, state.answers.businessModel);
      clearSession();
      setView({ kind: "result", data: r.data || {} });
      return;
    }
    var map = { processing: "processing_pending", conflict: "conflict", invalid: "invalid", unavailable: "unavailable", server_error: "server_error", error: "error" };
    var detail = r.kind === "conflict" ? "IDEMPOTENCY_CONFLICT" : r.kind === "error" ? r.detail : undefined;
    track("diagnosis_error", { submission_id: state.submissionId, outcome: r.kind, detail: detail });
    setView({ kind: "status", status: map[r.kind], detail: detail });
  }

  // ---------- Telas ----------
  function QuestionScreen(q, stepNumber, totalSteps, isFirst) {
    var answered = isAnswered(q);
    var single = q.multiple ? null : state.answers[q.field];
    return h("main", { class: "step-in flex h-[calc(100%-1.75rem)] min-h-0 flex-col pt-1 sm:pt-2" },
      isFirst && h("section", { class: "mb-2 border-b border-border pb-2 sm:mb-3 sm:pb-3" },
        h("div", { class: "inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[9px] font-extrabold uppercase text-primary max-[380px]:hidden [@media(max-height:700px)]:hidden" },
          h("span", { class: "size-1.5 animate-pulse rounded-full bg-accent" }), " Diagnóstico interativo"),
        h("h1", { class: "mt-2 max-w-2xl font-display text-xl font-extrabold leading-tight sm:text-2xl [@media(max-height:700px)]:text-lg" },
          "Descubra onde sua empresa está ", h("span", { class: "text-primary" }, "perdendo lucro")),
        h("p", { class: "mt-1 max-w-xl text-[11px] leading-snug text-muted-foreground sm:text-xs [@media(max-height:700px)]:hidden" },
          "Em poucos minutos, você recebe um diagnóstico financeiro com os seus principais pontos de atenção.")),
      h("section", { class: "flex min-h-0 flex-1 flex-col" },
        h("p", { class: "text-[9px] font-extrabold uppercase text-accent sm:text-[10px]" }, q.eyebrow),
        h("h2", { class: "mt-1 max-w-2xl font-display text-lg font-extrabold leading-tight sm:text-xl [@media(max-height:700px)]:text-base" }, q.title),
        q.helper && h("p", { class: "mt-1 max-w-xl text-[10px] leading-snug text-muted-foreground sm:text-xs" }, q.helper),
        h("div", { class: "mt-2 grid min-h-0 grid-cols-2 gap-1.5 sm:mt-3 sm:gap-2" },
          q.options.map(function (o) {
            var value = o[0], label = o[1];
            var selected = q.multiple ? state.answers.trackedIndicators.indexOf(value) !== -1 : single === value;
            return h("button", {
              type: "button",
              "aria-pressed": String(selected),
              onClick: function () { q.multiple ? toggleIndicator(value) : selectOption(q, value); },
              class: selected
                ? "glow-ring group flex min-h-10 w-full items-center gap-2 rounded-xl border border-primary bg-primary/10 px-2 py-1.5 text-left transition sm:min-h-12 sm:gap-3 sm:px-3 sm:py-2"
                : "group flex min-h-10 w-full items-center gap-2 rounded-xl border border-border bg-card px-2 py-1.5 text-left transition hover:border-primary/60 hover:bg-primary/5 sm:min-h-12 sm:gap-3 sm:px-3 sm:py-2",
            },
              h("span", { class: selected
                ? "grid size-5 shrink-0 place-items-center rounded-full border border-primary bg-primary text-primary-foreground sm:size-6"
                : "grid size-5 shrink-0 place-items-center rounded-full border border-muted-foreground/40 transition group-hover:border-primary sm:size-6" },
                selected && icon("check", "size-3 sm:size-3.5", 3)),
              h("span", { class: "text-[11px] font-semibold leading-tight sm:text-[13px]" }, label));
          })),
        h("div", { class: "mt-auto flex shrink-0 items-center justify-between border-t border-border pt-2 sm:pt-3" },
          h("span", { class: "text-[11px] font-semibold text-muted-foreground sm:text-xs" }, "Etapa " + stepNumber + " de " + totalSteps),
          h("button", { type: "button", onClick: next, disabled: !answered,
            class: "inline-flex min-h-9 items-center gap-2 rounded-full bg-accent px-4 text-xs font-extrabold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none sm:min-h-10 sm:px-5 sm:text-sm" },
            "Avançar ", icon("arrowRight", "size-4")))));
  }

  function LeadScreen() {
    var errorEls = {};
    function refreshErrors() {
      var errs = leadErrors(state.lead);
      Object.keys(errorEls).forEach(function (k) {
        var msg = state.leadTouched ? errs[k] : "";
        errorEls[k].span.textContent = msg;
        errorEls[k].span.style.display = msg ? "" : "none";
        errorEls[k].input.setAttribute("aria-invalid", String(!!msg));
      });
      return errs;
    }
    function field(name, label, placeholder, type) {
      var input = h("input", {
        type: type || "text",
        value: state.lead[name],
        maxLength: name === "email" ? 120 : name === "company" ? 100 : 80,
        inputMode: name === "phone" ? "numeric" : undefined,
        placeholder: placeholder,
        autocomplete: { name: "name", company: "organization", phone: "tel", email: "email" }[name],
        class: "h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/10 sm:h-11 sm:px-4 sm:text-sm",
        onInput: function (e) {
          var v = name === "phone" ? maskPhone(e.target.value) : e.target.value;
          if (name === "phone") e.target.value = v;
          state.lead[name] = v;
          persist();
          refreshErrors();
        },
      });
      var span = h("span", { class: "mt-0.5 block text-[9px] font-semibold leading-tight text-destructive sm:text-[10px]" });
      errorEls[name] = { input: input, span: span };
      return h("label", { class: "block" },
        h("span", { class: "mb-0.5 block text-[10px] font-bold text-foreground sm:mb-1 sm:text-xs" }, label), input, span);
    }
    var btn = h("button", { type: "submit", disabled: state.sending,
      class: "inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-xs font-extrabold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 sm:min-h-11 sm:w-auto sm:text-sm" },
      state.sending ? "Enviando..." : "Ver meu diagnóstico", " ", !state.sending && icon("arrowRight", "size-4"));
    var form = h("form", { class: "mt-3 grid gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-4", noValidate: true,
      onSubmit: function (e) {
        e.preventDefault();
        state.leadTouched = true;
        var errs = refreshErrors();
        var ok = Object.keys(errs).every(function (k) { return !errs[k]; });
        if (ok && !state.sending) submit(false);
      } },
      field("name", "Nome completo", "Seu nome completo"),
      field("company", "Nome da empresa", "Nome da sua empresa"),
      field("phone", "WhatsApp", "(11) 9 9999-9999", "tel"),
      field("email", "E-mail", "voce@empresa.com.br", "email"),
      h("div", { class: "flex flex-col items-center gap-1.5 sm:items-end" }, btn,
        h("p", { class: "text-center text-[9px] leading-tight text-muted-foreground sm:text-[10px]" },
          "Ao enviar, você concorda com nossa ",
          h("a", { href: "https://financerize.com.br/politica-de-privacidade/", target: "_blank", rel: "noopener noreferrer",
            class: "underline underline-offset-2 transition hover:text-foreground" }, "Política de Privacidade"), ".")));
    refreshErrors();
    return h("main", { class: "step-in flex h-[calc(100%-1.75rem)] min-h-0 items-start sm:items-center" },
      h("div", { class: "w-full rounded-2xl border border-border bg-card p-3 shadow-2xl shadow-primary/10 sm:p-6" },
        h("p", { class: "text-[10px] font-extrabold uppercase text-accent" }, "Seus dados"),
        h("h1", { class: "mt-1 font-display text-xl font-extrabold sm:mt-1.5 sm:text-3xl" }, "Quase lá"),
        h("p", { class: "mt-1 max-w-lg text-[11px] leading-snug text-muted-foreground sm:mt-1.5 sm:text-sm" },
          "Preencha seus dados para receber o resultado completo do diagnóstico."),
        form));
  }

  function ProcessingScreen() {
    var active = 0;
    var list = h("div", { class: "mt-4 w-full max-w-md space-y-1.5 text-left sm:mt-5" });
    function paint() {
      list.innerHTML = "";
      LOADING_STEPS.forEach(function (text, i) {
        list.appendChild(h("div", { class: i === active
            ? "scan flex min-h-10 items-center gap-2.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2"
            : "flex min-h-10 items-center gap-2.5 rounded-xl border border-border px-3 py-2 text-muted-foreground" },
          h("span", { class: i < active ? "grid size-5 place-items-center rounded-full bg-primary text-primary-foreground"
            : i === active ? "size-5 animate-pulse rounded-full border-2 border-primary" : "size-5 rounded-full border border-border" },
            i < active && icon("check", "size-3")),
          h("span", { class: "text-xs font-semibold sm:text-sm" }, text)));
      });
    }
    paint();
    clearInterval(loadingTimer);
    loadingTimer = setInterval(function () { active = Math.min(active + 1, LOADING_STEPS.length - 1); paint(); }, 1600);
    return h("main", { class: "step-in flex h-[calc(100%-1.75rem)] min-h-0 flex-col items-center justify-center text-center" },
      h("div", { class: "relative grid size-20 place-items-center sm:size-24", "aria-hidden": "true" },
        h("span", { class: "absolute inset-0 animate-ping rounded-full border border-primary/25" }),
        h("span", { class: "absolute inset-5 animate-pulse rounded-full border-2 border-primary/50" }),
        h("span", { class: "grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl shadow-primary/30 sm:size-12" },
          h("span", { class: "size-2.5 rounded-full bg-accent" }))),
      h("p", { class: "mt-4 text-[10px] font-extrabold uppercase text-accent sm:mt-5" }, "Analisando"),
      h("h1", { class: "mt-1.5 font-display text-2xl font-extrabold sm:text-3xl" }, "Construindo seu diagnóstico"),
      list);
  }

  function StatusScreen(kind, detail) {
    var c = STATUS_COPY[kind] || STATUS_COPY.error;
    return h("main", { class: "step-in flex h-[calc(100%-1.75rem)] min-h-0 flex-col items-center justify-center py-4 text-center" },
      h("p", { class: "text-[11px] font-extrabold uppercase text-destructive" }, c.eyebrow),
      h("h1", { class: "mt-2 font-display text-2xl font-extrabold sm:text-3xl" }, c.title),
      h("p", { class: "mx-auto mt-3 max-w-lg text-xs leading-relaxed text-muted-foreground sm:text-sm" }, c.message),
      detail && h("p", { class: "mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70" }, detail),
      h("div", { class: "mt-5 flex flex-wrap justify-center gap-2 sm:mt-6 sm:gap-3" },
        h("button", { onClick: function () { setView({ kind: "question", index: 0 }); },
          class: "rounded-full border border-border px-4 py-2.5 text-xs font-bold sm:px-5 sm:text-sm" }, "Revisar respostas"),
        c.retry && h("button", { onClick: function () { submit(true); },
          class: "inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-extrabold text-accent-foreground sm:px-6 sm:text-sm" },
          "Tentar novamente ", icon("arrowRight", "size-4"))));
  }

  function ResultScreen(data) {
    var d = data.diagnosis || {};
    var pillars = d.pillars || {};
    var gaps = (d.topGaps || []).slice(0, 3);
    var indicators = (d.priorityMissingIndicators || []).slice(0, 3);
    var solutions = gaps.map(function (g) { return { title: g.title || "", solution: g.financerizeSolution || "" }; })
      .filter(function (s) { return s.solution.length > 0; });
    var cta = data.cta || {};
    var ctaTitle = cta.title && cta.title.trim() ? cta.title : CTA_DEFAULT_TITLE;
    var hasScore = d.overallScore !== undefined && d.overallScore !== null;
    var pct = hasScore ? Math.max(0, Math.min(100, Number(d.overallScore))) : undefined;
    var waText = "Olá! Fiz o diagnóstico financeiro da Financerize (score " + (hasScore ? d.overallScore : "-") + "/100) e quero falar com um especialista.";
    var waHref = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(waText);
    var eyebrow = function (t, extra) { return h("p", { class: "text-xs font-extrabold uppercase sm:text-sm text-accent" + (extra || "") }, t); };
    var levelLabel = d.level && d.level.label;
    var hasPillars = PILLAR_ORDER.some(function (k) { return pillars[k] !== undefined; });

    return h("main", { class: "step-in py-6 sm:py-10" },
      h("section", null,
        h("div", { class: "inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-[10px] font-extrabold uppercase text-primary" },
          icon("check", "size-3"), " Seu diagnóstico"),
        h("h1", { class: "mt-5 max-w-2xl font-display text-3xl font-extrabold leading-[1.1] sm:text-4xl" },
          "Seu ", h("span", { class: "text-primary" }, "Diagnóstico Financeiro"), " está pronto"),
        (hasScore || levelLabel) && h("div", { class: "mt-6 flex flex-wrap items-end gap-6 rounded-2xl border border-border bg-card p-5 sm:p-7" },
          hasScore && h("div", null,
            eyebrow("Score geral"),
            h("p", { class: "mt-1 font-display text-4xl font-extrabold sm:text-5xl" }, scoreValue(d.overallScore)),
            h("div", { class: "mt-2 h-2 w-48 max-w-full overflow-hidden rounded-full bg-muted" },
              h("div", { class: "h-full rounded-full bg-primary transition-[width] duration-700", style: { width: pct + "%" } })),
            pct < 100 && h("p", { class: "mt-2 text-sm font-semibold text-foreground/80" }, "Faltam " + Math.round(100 - pct) + " pontos para chegar a 100")),
          levelLabel && h("div", null,
            eyebrow("Nível de maturidade"),
            h("p", { class: "mt-1 font-display text-xl font-extrabold sm:text-2xl" }, levelLabel)))),
      hasPillars && h("section", { class: "mt-10" },
        eyebrow("Visão geral dos pilares"),
        h("div", { class: "mt-4 space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-7" },
          PILLAR_ORDER.filter(function (k) { return pillars[k] !== undefined; }).map(function (k) {
            var w = Math.max(0, Math.min(100, Number(pillars[k])));
            return h("div", null,
              h("div", { class: "flex items-center justify-between text-sm font-bold" },
                h("span", null, PILLAR_LABELS[k]), h("span", { class: "text-primary" }, scoreValue(pillars[k]))),
              h("div", { class: "mt-1.5 h-2 overflow-hidden rounded-full bg-muted" },
                h("div", { class: "h-full rounded-full bg-primary transition-[width] duration-700", style: { width: w + "%" } })));
          }))),
      gaps.length > 0 && h("section", { class: "mt-10" },
        eyebrow("Principais pontos de atenção"),
        h("div", { class: "mt-4 space-y-4" }, gaps.map(function (g) {
          return h("article", { class: "rounded-2xl border border-border bg-card p-5 sm:p-7" },
            h("div", { class: "flex flex-wrap items-center justify-between gap-3" },
              h("h2", { class: "font-display text-xl font-extrabold sm:text-xl" }, g.title || PILLAR_LABELS[g.key || ""] || "Ponto de atenção"),
              g.score !== undefined && g.score !== null && h("span", { class: "rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary" }, scoreValue(g.score))),
            g.headline && h("p", { class: "mt-3 text-base font-semibold leading-relaxed" }, g.headline),
            g.diagnosis && h("p", { class: "mt-3 text-base leading-relaxed text-foreground/80 sm:text-sm" }, g.diagnosis),
            g.recommendation && h("p", { class: "mt-4 border-l-2 border-accent pl-4 text-base leading-relaxed sm:text-sm" }, g.recommendation));
        }))),
      indicators.length > 0 && h("section", { class: "mt-10" },
        eyebrow("Indicadores que merecem atenção"),
        h("div", { class: "mt-4 grid gap-3 md:grid-cols-3" }, indicators.map(function (ind, i) {
          return h("article", { class: "rounded-2xl border border-border bg-card p-5" },
            h("span", { class: "font-display text-3xl font-extrabold text-primary/35" }, String(i + 1).padStart(2, "0")),
            h("h3", { class: "mt-4 text-lg font-extrabold leading-snug sm:text-base" }, ind.title),
            h("p", { class: "mt-2 text-base leading-relaxed text-foreground/80 sm:text-sm" }, ind.description));
        }))),
      solutions.length > 0 && h("section", { class: "mt-10 rounded-2xl border border-primary/25 bg-primary p-6 text-primary-foreground sm:p-8" },
        h("p", { class: "text-xs font-extrabold uppercase sm:text-sm text-primary-foreground" }, "Como a Financerize pode ajudar"),
        h("div", { class: "mt-5 space-y-4" }, solutions.map(function (s) {
          return h("div", { class: "border-l-2 border-accent pl-4" },
            s.title && h("p", { class: "text-base font-extrabold sm:text-sm" }, s.title),
            h("p", { class: "mt-1 text-base leading-relaxed text-primary-foreground sm:text-sm" }, s.solution));
        }))),
      h("section", { class: "mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8" },
        h("p", { class: "inline-flex items-center gap-2 text-xs font-extrabold uppercase sm:text-sm text-accent" }, icon("sparkles", "size-3.5"), " Finara"),
        h("h2", { class: "mt-3 font-display text-xl font-extrabold sm:text-2xl" }, "E você não precisa analisar tudo sozinho."),
        h("p", { class: "mt-3 max-w-2xl text-base leading-relaxed text-foreground/80 sm:text-sm" },
          "A Finara é a inteligência artificial da Financerize, treinada nos princípios do Método do Lucro. Ela utiliza os dados financeiros da plataforma para apoiar suas análises e apontar oportunidades de melhoria.")),
      h("section", { class: "mt-6 rounded-2xl border border-border bg-card p-6 sm:p-8" },
        eyebrow("Implementação"),
        h("h2", { class: "mt-3 font-display text-xl font-extrabold sm:text-2xl" }, "E você não precisa organizar tudo sozinho para começar."),
        h("p", { class: "mt-3 max-w-2xl text-base leading-relaxed text-foreground/80 sm:text-sm" },
          "No plano anual, a implementação é acompanhada por um especialista, incluindo a organização e importação das movimentações do mês anterior e do mês atual. Se preferir, você também pode seguir o processo de implementação pelo checklist da própria plataforma.")),
      h("section", { class: "mt-8 rounded-2xl border border-border bg-card p-6 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8" },
        h("div", null,
          h("p", { class: "text-xs font-extrabold uppercase text-accent sm:text-sm" }, "Próximo passo"),
          h("h2", { class: "mt-3 font-display text-xl font-extrabold sm:text-2xl" }, ctaTitle),
          cta.subtext && h("p", { class: "mt-3 max-w-md text-base leading-relaxed text-foreground/80 sm:text-sm" }, cta.subtext)),
        h("a", { href: waHref, target: "_blank", rel: "noopener noreferrer",
          onClick: function () { track("diagnosis_cta_clicked", { submission_id: state.submissionId, variant: cta.variant }); fbContact(state.submissionId); },
          class: "mt-6 inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-accent px-6 text-sm font-extrabold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 sm:mt-0" },
          CTA_LABEL, " ", icon("arrowRight", "size-4"))));
  }

  // ---------- Render ----------
  var root = document.getElementById("app");

  function render() {
    var v = state.view;
    var qs = visibleQuestions();
    var total = qs.length + 1;
    var q = v.kind === "question" ? qs[v.index] : undefined;
    var step = v.kind === "question" ? v.index + 1 : total;
    var progress = v.kind === "result" ? 100 : Math.round((step / total) * 100);
    var canGoBack = (v.kind === "question" && v.index > 0) || v.kind === "lead" || v.kind === "status";
    var headerLabel = v.kind === "question"
      ? "Pergunta · " + String(v.index + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0")
      : v.kind === "lead" ? "Seus dados" : v.kind === "processing" ? "Analisando" : v.kind === "result" ? "Diagnóstico concluído" : "Envio interrompido";

    if (v.kind !== "processing") { clearInterval(loadingTimer); loadingTimer = null; }

    // eventos de visualização
    if (v.kind === "lead" && !leadViewed) { leadViewed = true; track("lead_form_viewed"); }
    if (state.submissionId) {
      if (q && lastStepTracked !== q.id) { lastStepTracked = q.id; fbStep(state.submissionId, q.id, v.index + 1, total); }
      else if (v.kind === "lead" && lastStepTracked !== "lead_form") { lastStepTracked = "lead_form"; fbStep(state.submissionId, "lead_form", total, total); }
    }

    var screenKey = v.kind + (v.kind === "question" && q ? ":" + q.id : "") + (v.kind === "status" ? ":" + v.status : "");
    var screen = null;
    if (v.kind === "question" && q) screen = QuestionScreen(q, v.index + 1, total, v.index === 0);
    else if (v.kind === "lead") screen = LeadScreen();
    else if (v.kind === "processing") screen = ProcessingScreen();
    else if (v.kind === "status") screen = StatusScreen(v.status, v.detail);
    else if (v.kind === "result") screen = ResultScreen(v.data);
    // anima só quando a tela muda (igual ao React com key)
    if (screen && screenKey === lastScreenKey) screen.classList.remove("step-in");
    var prevScroll = screenKey === lastScreenKey && root.querySelector("[data-scroll]") ? root.querySelector("[data-scroll]").scrollTop : 0;
    lastScreenKey = screenKey;

    var app = h("div", { class: "h-dvh overflow-hidden bg-background font-body text-foreground selection:bg-primary/30" },
      h("header", { class: "sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-xl" },
        h("div", { class: "mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:h-[60px] sm:px-8" },
          h("img", { src: LOGO_URL, alt: "Financerize", class: "h-5 w-auto sm:h-6" }),
          h("span", { class: "hidden text-xs font-bold uppercase text-muted-foreground sm:block" }, headerLabel)),
        h("div", { class: "h-[3px] bg-muted" },
          h("div", { class: "h-full bg-accent transition-[width] duration-500 ease-out", style: { width: progress + "%" } }))),
      h("div", { "data-scroll": "", class: "mx-auto h-[calc(100dvh-105px)] max-w-3xl px-4 pb-2 pt-2 sm:h-[calc(100dvh-109px)] sm:px-8 sm:pb-3 sm:pt-3 " + (v.kind === "result" ? "overflow-y-auto" : "overflow-hidden") },
        h("div", { class: "h-7" }, canGoBack && h("button", { onClick: back,
          class: "inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-foreground" },
          icon("arrowLeft", "size-4"), " Voltar")),
        screen),
      h("footer", { class: "fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/90 backdrop-blur-xl" },
        h("div", { class: "mx-auto flex h-11 max-w-5xl items-center justify-between px-4 text-[10px] text-muted-foreground sm:px-8" },
          h("span", null, "© 2026 Financerize"),
          h("span", { class: "flex items-center gap-2 font-bold uppercase tracking-[0.24em]" }, icon("lock", "size-3"), " Confidencial"))));

    // a barra de progresso anima a largura: reaproveita o valor anterior antes de trocar
    var oldBar = root.querySelector(".h-\\[3px\\] > div");
    var newBar = app.querySelector(".h-\\[3px\\] > div");
    if (oldBar) { newBar.style.width = oldBar.style.width; requestAnimationFrame(function () { newBar.style.width = progress + "%"; }); }

    root.replaceChildren(app);
    if (prevScroll) app.querySelector("[data-scroll]").scrollTop = prevScroll;
  }

  // ---------- Boot ----------
  var s = initSession();
  state.submissionId = s.submissionId;
  state.submittedAt = s.submittedAt;
  state.attribution = s.attribution;
  state.fbCaptured = !!s.fbCaptured;
  if (s.answers) state.answers = Object.assign({}, EMPTY_ANSWERS, s.answers);
  if (s.lead) state.lead = Object.assign({}, EMPTY_LEAD, s.lead);
  persist();
  track("quiz_started");
  render();
})();
