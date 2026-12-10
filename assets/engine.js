// Motor do Diagnóstico Financerize: perguntas, nível, produto indicado, CNAE e textos do resultado.
// Tudo roda no navegador. Textos de produto são provisórios até chegar o material da Financerize.
(function () {
  "use strict";

  // ───────── perguntas ─────────
  const Q = {
    modelo: {
      title: "Qual dessas opções melhor descreve o seu negócio?",
      options: [
        { id: "servicos", label: "Prestação de serviços" },
        { id: "recorrentes", label: "Serviços recorrentes" },
        { id: "digital", label: "Negócio digital" },
        { id: "misto", label: "Serviços e produtos físicos (estoque)" },
        { id: "comercio", label: "Comércio local" },
        { id: "industria", label: "Indústria / Fábrica" },
        { id: "outro", label: "Outro", outro: true }
      ]
    },
    quem: {
      title: "Quem cuida do financeiro hoje?",
      options: [
        { id: "eu", label: "Eu mesmo, no meio de todas as outras tarefas" },
        { id: "socio", label: "Um sócio ou familiar, além das funções dele" },
        { id: "lancador", label: "Funcionário que só faz os lançamentos" },
        { id: "contador", label: "Contador ou escritório contábil" },
        { id: "bpo", label: "Empresa de BPO ou financeiro terceirizado" },
        { id: "interno", label: "Profissional ou time interno dedicado" }
      ]
    },
    frase: {
      title: "Qual frase descreve melhor o financeiro da sua empresa hoje?",
      options: [
        { id: "a", label: "Acompanho pelo saldo do banco, sem controle organizado" },
        { id: "b", label: "Registro entradas e saídas, mas fica atrasado ou não bate com o banco" },
        { id: "c", label: "Lançamentos em dia, mas não fecho o mês com o lucro real (DRE)" },
        { id: "d", label: "Fecho o mês com DRE, mas uso pouco os números para planejar" },
        { id: "e", label: "Fecho o mês, acompanho margem e caixa projetado e decido com base neles" },
        { id: "outro", label: "Outro", outro: true }
      ]
    },
    situacoes: {
      title: "Quais destas situações fazem parte da sua rotina?",
      helper: "Marque todas que se aplicam.",
      multi: true,
      options: [
        { id: "mistura", label: "Dinheiro da empresa misturado com o pessoal" },
        { id: "horas", label: "Mais de 5 horas por semana em tarefas financeiras manuais" },
        { id: "rentab", label: "Não sei quais clientes ou serviços dão mais lucro" },
        { id: "previsao", label: "Não consigo prever o caixa dos próximos 3 meses" },
        { id: "feeling", label: "Decido contratar ou investir no feeling" },
        { id: "retirada", label: "Retiro dinheiro da empresa sem um valor definido" },
        { id: "repasses", label: "Vendo no cartão ou em plataformas e não confiro os repasses" },
        { id: "nenhum", label: "Nenhum desses", exclusive: true }
      ]
    },
    faturamento: {
      title: "Qual o faturamento mensal da empresa?",
      options: [
        { id: "ate30", label: "Até R$30 mil" },
        { id: "30a60", label: "R$30 mil a R$60 mil" },
        { id: "60a100", label: "R$60 mil a R$100 mil" },
        { id: "100a200", label: "R$100 mil a R$200 mil" },
        { id: "200a500", label: "R$200 mil a R$500 mil" },
        { id: "500mais", label: "Acima de R$500 mil" }
      ]
    },
    passo: {
      title: "Qual seria o próximo passo ideal para o financeiro da sua empresa?",
      options: [
        { id: "sistema", label: "Ter um sistema para eu mesmo organizar o financeiro" },
        { id: "rotina", label: "Ter alguém cuidando da rotina financeira por mim" },
        { id: "numeros", label: "Ter fechamento mensal com lucro real e números confiáveis" },
        { id: "direcao", label: "Ter direção para crescer: planejamento, caixa e rentabilidade" },
        { id: "entender", label: "Por enquanto, só entender meu cenário" }
      ]
    }
  };
  const STEPS = ["modelo", "quem", "frase", "situacoes", "faturamento", "passo", "contato"];
  const optLabel = (q, id) => { const o = Q[q] && Q[q].options.find(x => x.id === id); return o ? o.label : ""; };

  // ───────── níveis e produtos ─────────
  const NIVEIS = [
    { n: 1, nome: "Gestão Financeira Inicial", curto: "Inicial" },
    { n: 2, nome: "Gestão em Desenvolvimento", curto: "Em desenvolvimento" },
    { n: 3, nome: "Gestão Estruturada", curto: "Estruturada" },
    { n: 4, nome: "Gestão Estratégica", curto: "Estratégica" }
  ];
  const PRODUTOS = {
    sistema: { i: 1, nome: "Sistema Financerize", desc: "Plataforma para você organizar contas a pagar e a receber, conciliar com o banco e acompanhar relatórios." },
    bpo: { i: 2, nome: "BPO Financeiro", desc: "O time da Financerize assume a rotina: lançamentos, contas, conciliação e relatórios do mês." },
    controller: { i: 3, nome: "Controller", desc: "Fechamento mensal com DRE, análise de margem e acompanhamento dos números da empresa." },
    cfo: { i: 4, nome: "CFO", desc: "Planejamento, projeção de caixa e direção para crescer com rentabilidade." }
  };
  const PROD_POR_I = ["", "sistema", "bpo", "controller", "cfo"];
  const PASSO_PROD = { sistema: "sistema", rotina: "bpo", numeros: "controller", direcao: "cfo" };
  const BASE = { a: 1, b: 2, c: 3, d: 3, e: 4, outro: 2 };

  // Situações que contradizem o nível declarado (derrubam um nível, só uma vez)
  const CONTRADIZ = { 4: ["mistura", "rentab", "previsao", "feeling", "retirada", "repasses"], 3: ["mistura"] };

  // ───────── modelo de negócio → presta serviço? (substitui o CNAE enquanto o CNPJ está fora do formulário)
  // true = serviço, false = vende produto, null = misto ou não dá para saber
  const MODELO_SERVICO = { servicos: true, recorrentes: true, digital: true, misto: null, comercio: false, industria: false, outro: null };
  const servicoDoModelo = m => (m in MODELO_SERVICO ? MODELO_SERVICO[m] : null);

  // ───────── CNAE: prestação de serviço ─────────
  // Por divisão (2 primeiros dígitos). true = serviço, false = não, null = ambíguo.
  function prestaServico(cnae) {
    const s = String(cnae == null ? "" : cnae).replace(/\D/g, "");
    if (s.length < 2) return null;
    const d = +s.slice(0, 2);
    if (d >= 1 && d <= 9) return false;   // agro e extração
    if (d >= 10 && d <= 33) return false; // indústria
    if (d >= 35 && d <= 39) return null;  // energia, água, resíduos
    if (d >= 41 && d <= 43) return null;  // construção
    if (d >= 45 && d <= 47) return false; // comércio
    if (d >= 49 && d <= 53) return true;  // transporte e correio
    if (d >= 55 && d <= 56) return false; // alojamento e alimentação
    if (d >= 58 && d <= 99) return true;  // serviços
    return null;
  }

  // ───────── diagnóstico ─────────
  function diagnosticar(a, servico) {
    const sit = (a.situacoes || []).filter(x => x !== "nenhum");
    const tem = k => sit.includes(k);
    const motivos = [];

    // 1) nível
    let nivel = BASE[a.frase] || 1;
    const contra = (CONTRADIZ[nivel] || []).filter(tem);
    if (contra.length) { nivel -= 1; motivos.push("nivel-1: situações incompatíveis (" + contra.join(", ") + ")"); }

    // 2) pontos por produto
    const p = { sistema: 0, bpo: 0, controller: 0, cfo: 0 };
    const add = (k, v, m) => { p[k] += v; motivos.push(k + (v > 0 ? "+" : "") + v + ": " + m); };
    add(PROD_POR_I[nivel], 3, "nível " + nivel);

    if (a.quem === "eu" || a.quem === "socio") { add("bpo", 1, "dono ou sócio executa"); if (tem("horas")) add("bpo", 1, "dono executa e gasta horas"); }
    if (a.quem === "contador" && (a.frase === "a" || a.frase === "b")) add("bpo", 2, "contador cuida do fiscal, ninguém do gerencial");
    if (a.quem === "lancador" && nivel >= 2) add("controller", 1, "alguém lança, ninguém analisa");
    if (a.quem === "bpo" && nivel >= 2) add("controller", 1, "já terceiriza, falta análise");
    if (a.quem === "interno") { add("controller", 1, "time interno"); add("cfo", 1, "time interno"); }

    if (tem("mistura")) add("bpo", 1, "mistura PF/PJ");
    if (tem("horas")) add("bpo", 2, "horas em tarefas manuais");
    if (tem("rentab")) add("controller", 1, "não sabe a rentabilidade");
    if (tem("previsao")) { add("controller", 1, "sem previsão de caixa"); add("cfo", 1, "sem previsão de caixa"); }
    if (tem("feeling")) add("cfo", 1, "decide no feeling");
    if (tem("retirada")) add("controller", 1, "retirada dos sócios sem valor definido");
    if (tem("repasses")) { add("bpo", 1, "repasses de cartão e plataformas sem conferência"); add("controller", 1, "repasses sem conferência"); }

    const fat = a.faturamento;
    if (fat === "ate30") add("sistema", 2, "faturamento até 30 mil");
    if (fat === "30a60") add("sistema", 1, "faturamento 30 a 60 mil");
    if (fat === "100a200") add("controller", 1, "faturamento 100 a 200 mil");
    if (fat === "200a500") { add("controller", 1, "faturamento 200 a 500 mil"); add("cfo", 1, "faturamento 200 a 500 mil"); }
    if (fat === "500mais") { add("controller", 1, "faturamento acima de 500 mil"); add("cfo", 2, "faturamento acima de 500 mil"); }
    if (nivel === 1 && fat === "60a100") add("bpo", 1, "porte já pede alguém na rotina");
    if (nivel === 1 && (fat === "100a200" || fat === "200a500" || fat === "500mais")) add("bpo", 3, "porte já pede alguém na rotina");

    const desejo = PASSO_PROD[a.passo] || null;
    if (desejo) add(desejo, 2, "próximo passo escolhido");

    // 3) escolha com limites
    let teto = Math.min(4, nivel + 1);
    if (fat !== "200a500" && fat !== "500mais") teto = Math.min(teto, 3); // CFO só a partir de R$200 mil/mês
    const piso = Math.max(1, nivel - 1);
    let produto = PROD_POR_I[nivel], best = -Infinity;
    ["sistema", "bpo", "controller", "cfo"].forEach(k => {
      const i = PRODUTOS[k].i;
      if (i < piso || i > teto) return;
      if (p[k] > best || (p[k] === best && k === PROD_POR_I[nivel])) { best = p[k]; produto = k; }
    });
    if (servico === false) { produto = "bpo"; motivos.push("produto=bpo: não é prestação de serviço"); }

    // 4) desejo x indicação
    let ajuste = null;
    if (desejo && desejo !== produto) ajuste = PRODUTOS[desejo].i > PRODUTOS[produto].i ? "antes" : "alem";

    // 5) classe por faturamento e urgência
    const classe = fat === "ate30" ? "fora_icp" : fat === "30a60" ? "baixa" : "icp";
    const urgencia = a.passo === "entender" ? "baixa" : sit.length >= 3 ? "alta" : "media";

    const rebaixado = (BASE[a.frase] || 1) > nivel;
    const score = calcScore(a, nivel, sit);
    return { score, rebaixado, nivel, nivelInfo: NIVEIS[nivel - 1], produto, produtoInfo: PRODUTOS[produto], desejo, ajuste, pontos: p, motivos, classe, urgencia, situacoes: sit, servico };
  }

  // ───────── textos do resultado ─────────
  const NIVEL_TXT = {
    a: "O financeiro ainda é acompanhado pelo saldo do banco, sem um registro organizado.",
    b: "Já existe registro, mas a rotina atrasa e os números ainda não batem com o banco.",
    c: "A rotina está em dia. Falta fechar o mês e enxergar o lucro real.",
    d: "O mês fecha com DRE. Falta usar os números para planejar.",
    e: "Os números já guiam as decisões. O foco agora é crescer com previsibilidade."
  };
  const NIVEL_REBAIXADO = "Você marcou situações do dia a dia que ainda seguram a empresa um degrau abaixo do que descreveu.";

  const PROXIMO = {
    1: "Com entradas e saídas registradas e conciliadas, a empresa chega à Gestão em Desenvolvimento.",
    2: "Com a rotina em dia e o mês fechado, a empresa chega à Gestão Estruturada.",
    3: "Usando os números para planejar caixa e margem, a empresa chega à Gestão Estratégica.",
    4: "Seu desafio agora é manter a disciplina e usar os números para escalar."
  };

  const QUEM_HOJE = {
    eu: "Você, entre todas as outras tarefas",
    socio: "Um sócio ou familiar, acumulando funções",
    lancador: "Alguém que lança, mas ninguém analisa",
    contador: "O contador cuida do fiscal; o gerencial fica sem dono",
    bpo: "Terceirizado, com pouca informação para decidir",
    interno: "Time interno dedicado"
  };
  const QUEM_COM = {
    sistema: "Você no controle, gastando menos tempo",
    bpo: "Time da Financerize na rotina; você só aprova",
    controller: "Controller fechando e analisando os números",
    cfo: "CFO ao lado da direção nas decisões"
  };
  const FRASE_HOJE = {
    a: "Acompanha pelo saldo do banco",
    b: "Registros atrasados ou que não batem com o banco",
    c: "Mês sem o lucro real apurado",
    d: "DRE pronta, mas pouco usada para planejar",
    e: "Números acompanhados, decisões baseadas neles"
  };
  const FRASE_COM = {
    sistema: "Entradas e saídas organizadas e conciliadas em um só lugar",
    bpo: "Lançamentos e conciliação em dia, feitos por especialistas",
    controller: "Mês fechado com DRE e lucro real todo mês",
    cfo: "Números transformados em plano de crescimento"
  };

  function comparativo(a, d) {
    const prod = d.produto, alvo = d.servico === false ? "produtos" : "clientes ou serviços";
    const rows = [
      { nome: "Quem cuida", hoje: QUEM_HOJE[a.quem] || "-", com: QUEM_COM[prod] },
      { nome: "Controle", hoje: FRASE_HOJE[a.frase] || "-", com: FRASE_COM[prod] }
    ];
    const SIT = {
      mistura: { nome: "Contas", hoje: "Empresa e pessoal misturados", com: "Contas separadas e retirada definida" },
      horas: { nome: "Tempo", hoje: "Mais de 5h por semana em tarefas manuais", com: prod === "sistema" ? "Rotina mais rápida, com menos trabalho manual" : "Essas horas voltam para o seu negócio" },
      rentab: { nome: "Rentabilidade", hoje: "Sem saber quais " + alvo + " dão mais lucro", com: "Margem por " + (d.servico === false ? "produto" : "cliente e serviço") + " à vista" },
      previsao: { nome: "Caixa", hoje: "Sem previsão para os próximos 3 meses", com: "Caixa projetado para os próximos meses" },
      feeling: { nome: "Decisões", hoje: "Contratar e investir no feeling", com: "Decisões com base nos números" }
    };
    d.situacoes.forEach(k => { if (SIT[k]) rows.push(SIT[k]); });
    return rows.slice(0, 5);
  }

  function ajusteTexto(d) {
    if (!d.ajuste) return "";
    const quer = PRODUTOS[d.desejo].nome, ind = d.produtoInfo.nome;
    return d.ajuste === "antes"
      ? `Você quer chegar a ${quer}. Antes, o ${ind} cria a base de números confiáveis para isso.`
      : `Você pensou em ${quer}. Pelas suas respostas, o ${ind} resolve mais do seu momento.`;
  }

  const situacaoLabel = (k, servico) => {
    const l = optLabel("situacoes", k);
    return servico === false ? l.replace("clientes ou serviços", "produtos") : l;
  };

  // ───────── score 0–100 (sempre dentro da faixa do nível) ─────────
  const FAIXA = { 1: [8, 34], 2: [35, 54], 3: [55, 74], 4: [75, 96] };
  function calcScore(a, nivel, sit) {
    const base = { a: 22, b: 42, c: 58, d: 68, e: 88, outro: 40 }[a.frase] || 20;
    const quem = { interno: 4, bpo: 2, lancador: 1, contador: 0, eu: -2, socio: -2 }[a.quem] || 0;
    const extra = (a.situacoes || []).includes("nenhum") ? 6 : -3 * sit.length;
    const [lo, hi] = FAIXA[nivel];
    return Math.max(lo, Math.min(hi, base + quem + extra));
  }

  // ───────── descrição personalizada ─────────
  const NIVEL_CURTO = {
    a: "O financeiro ainda roda pelo saldo do banco",
    b: "O financeiro tem registro, mas atrasa e não bate com o banco",
    c: "A rotina está em dia, mas o lucro real ainda não aparece",
    d: "O mês fecha com DRE, mas os números pouco guiam o planejamento",
    e: "Os números já guiam as decisões",
    outro: "O financeiro ainda não tem uma rotina clara de controle e fechamento"
  };
  const QUEM_CURTO = {
    eu: "com você acumulando a função",
    socio: "com um sócio ou familiar acumulando funções",
    lancador: "com alguém que lança, mas ninguém que analisa",
    contador: "com o contador cuidando só do fiscal",
    bpo: "com um terceirizado que pouco informa",
    interno: "com um time dedicado"
  };
  const SIT_CURTA = { mistura: "contas misturadas", horas: "horas em tarefas manuais", rentab: "lucro por " + "cliente sem clareza", previsao: "caixa sem previsão", feeling: "decisões no feeling", retirada: "retirada sem valor definido", repasses: "repasses sem conferência" };
  function descricao(a, d) {
    const base = d.rebaixado ? "Pela sua rotina, a empresa ainda está um degrau abaixo do que descreveu" : (NIVEL_CURTO[a.frase] || "");
    const quem = !d.rebaixado && QUEM_CURTO[a.quem] ? `, ${QUEM_CURTO[a.quem]}` : "";
    return `${base}${quem}.`;
  }

  function pontos(a, d) {
    return d.situacoes.map(k => k === "rentab" && d.servico === false ? "lucro por produto sem clareza" : SIT_CURTA[k]).filter(Boolean).map(t => t.charAt(0).toUpperCase() + t.slice(1));
  }

  // ───────── como a Financerize pode ajudar (sem indicar produto) ─────────
  const AJUDA = {
    controle: { t: "Controle", com: "Contas e bancos conciliados toda semana" },
    tempo: { t: "Tempo", com: "Rotina financeira com um time experiente" },
    fechamento: { t: "Fechamento", com: "DRE mensal e reunião de indicadores" },
    rentab: { t: "Rentabilidade", com: "Margem por cliente e serviço" },
    previsao: { t: "Caixa", com: "Fluxo de caixa e capital de giro projetados" },
    decisao: { t: "Decisões", com: "Ponto de equilíbrio e indicadores para decidir" },
    retirada: { t: "Retirada", com: "Pró-labore definido e regra para o lucro" },
    repasses: { t: "Recebimentos", com: "Cartões e plataformas conciliados com as vendas" }
  };
  function hojeDe(k, a, d) {
    const tem = x => d.situacoes.includes(x);
    switch (k) {
      case "controle": return tem("mistura") ? "Dinheiro da empresa misturado com o pessoal" : a.frase === "a" ? "Controle só pelo saldo do banco" : a.frase === "b" ? "Registros atrasados que não batem com o banco" : "Controle sem um processo definido";
      case "tempo": return tem("horas") ? "Mais de 5h por semana em tarefas manuais" : a.quem === "eu" ? "Você acumulando o financeiro com todo o resto" : "Sócio ou familiar acumulando funções";
      case "fechamento": return a.frase === "c" ? "Mês fechado sem o lucro real" : a.quem === "lancador" ? "Alguém lança, mas ninguém analisa" : a.quem === "contador" ? "Contador cuida só do fiscal" : a.quem === "bpo" ? "Terceirizado que pouco informa" : "Sem DRE todo mês";
      case "rentab": return d.servico === false ? "Sem saber quais produtos dão mais lucro" : "Sem saber quais clientes ou serviços dão mais lucro";
      case "previsao": return "Caixa sem previsão para os próximos meses";
      case "retirada": return "Retirada dos sócios sem valor definido";
      case "repasses": return "Repasses de cartão e plataformas sem conferência";
      case "decisao": return tem("feeling") ? "Contratações e investimentos no feeling" : a.frase === "d" ? "DRE pronta, mas pouco usada para planejar" : "Crescimento sem metas e projeções";
    }
    return "";
  }
  // Tabela "Hoje x Com a Financerize": até 4 linhas, escolhidas pelas respostas (sem indicar produto)
  function ajuda(a, d) {
    const p = { controle: 0, tempo: 0, fechamento: 0, rentab: 0, previsao: 0, decisao: 0, retirada: 0, repasses: 0 };
    const tem = k => d.situacoes.includes(k);
    if (a.frase === "a" || a.frase === "b") p.controle += 3;
    if (tem("mistura")) p.controle += 2;
    if (tem("horas")) p.tempo += 3;
    if (a.quem === "eu" || a.quem === "socio") p.tempo += 2;
    if (a.frase === "c") p.fechamento += 3;
    if (a.quem === "lancador" || a.quem === "contador" || a.quem === "bpo") p.fechamento += 2;
    if (tem("rentab")) p.rentab += 3;
    if (tem("previsao")) p.previsao += 3;
    if (tem("feeling")) p.decisao += 3;
    if (tem("retirada")) p.retirada += 3;
    if (tem("repasses")) p.repasses += 3;
    if (a.frase === "d" || a.frase === "e") { p.decisao += 2; p.previsao += 1; }
    const base = { 1: ["controle", "tempo", "fechamento", "previsao"], 2: ["controle", "fechamento", "tempo", "previsao"], 3: ["fechamento", "rentab", "decisao", "previsao"], 4: ["decisao", "previsao", "rentab", "fechamento"] }[d.nivel];
    base.forEach((k, i) => { p[k] += 0.5 - i * 0.1; });
    const out = Object.keys(p).sort((x, y) => p[y] - p[x]).slice(0, 4).map(k => ({ id: k, t: AJUDA[k].t, hoje: hojeDe(k, a, d), com: AJUDA[k].com }));
    if (d.servico === false) out.forEach(o => { if (o.id === "rentab") o.com = "Margem por produto"; });
    return out;
  }

  // Dica extra para chegar ao próximo nível
  const DICA = {
    1: { t: "Para chegar ao próximo nível", d: "Registre todas as entradas e saídas e concilie com o banco toda semana." },
    2: { t: "Para chegar ao próximo nível", d: "Feche o mês com DRE e defina um pró-labore fixo para os sócios." },
    3: { t: "Para chegar ao próximo nível", d: "Projete o caixa dos próximos meses e acompanhe seu ponto de equilíbrio." },
    4: { t: "Para se manter no topo", d: "Dê uma ordem ao lucro: reserva, capital de giro, investimentos e só então os sócios." }
  };
  const dica = d => DICA[d.nivel];

  function mensagemWhatsApp(a, empresa, d, nome) {
    const resp = q => a[q] === "outro" ? "Outro: " + (a[q + "_outro"] || "").trim() : optLabel(q, a[q]);
    const sit = d.situacoes.map(k => "- " + situacaoLabel(k, d.servico)).join("\n");
    const linhas = [
      nome && `Nome: ${nome}`,
      `Empresa: ${empresa}`,
      a.modelo && `Negócio: ${resp("modelo")}`,
      a.faturamento && `Faturamento mensal: ${resp("faturamento")}`,
      a.quem && `Quem cuida do financeiro: ${resp("quem")}`,
      a.frase && `Hoje: ${resp("frase")}`
    ].filter(Boolean).join("\n");
    return `Olá! Fiz o diagnóstico financeiro.\n\n${linhas}\n\nNível: ${d.nivelInfo.nome}\nScore: ${d.score}/100` +
      (sit ? `\n\nSituações da rotina:\n${sit}` : "") +
      (a.passo ? `\n\nO que busco: ${resp("passo")}` : "") + `\n\nQuero falar com um especialista.`;
  }

  window.FZ_ENGINE = { servicoDoModelo, descricao, pontos, ajuda, dica, Q, STEPS, NIVEIS, PRODUTOS, optLabel, prestaServico, diagnosticar, comparativo, ajusteTexto, situacaoLabel, NIVEL_TXT, NIVEL_REBAIXADO, PROXIMO, mensagemWhatsApp };
})();
