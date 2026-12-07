// Motor do Diagnóstico Financerize: perguntas, nível, produto indicado, CNAE e textos do resultado.
// Tudo roda no navegador. Textos de produto são provisórios até chegar o material da Financerize.
(function () {
  "use strict";

  // ───────── perguntas ─────────
  const Q = {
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
        { id: "e", label: "Fecho o mês, acompanho margem e caixa projetado e decido com base neles" }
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
  const STEPS = ["quem", "frase", "situacoes", "faturamento", "passo", "contato"];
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
  const BASE = { a: 1, b: 2, c: 3, d: 3, e: 4 };

  // Situações que contradizem o nível declarado (derrubam um nível, só uma vez)
  const CONTRADIZ = { 4: ["mistura", "rentab", "previsao", "feeling"], 3: ["mistura"] };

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
    if (fat === "ate30") teto = Math.min(teto, 3); // até 30 mil nunca recebe CFO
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

    return { nivel, nivelInfo: NIVEIS[nivel - 1], produto, produtoInfo: PRODUTOS[produto], desejo, ajuste, pontos: p, motivos, classe, urgencia, situacoes: sit, servico };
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

  function mensagemWhatsApp(a, empresa, d) {
    const sit = d.situacoes.map(k => "- " + situacaoLabel(k, d.servico)).join("\n");
    return `Olá! Fiz o diagnóstico financeiro.\n\nEmpresa: ${empresa}\nNível: ${d.nivelInfo.nome}\nIndicado: ${d.produtoInfo.nome}` +
      (sit ? `\n\nSituações da rotina:\n${sit}` : "") + `\n\nQuero falar com um especialista.`;
  }

  window.FZ_ENGINE = { Q, STEPS, NIVEIS, PRODUTOS, optLabel, prestaServico, diagnosticar, comparativo, ajusteTexto, situacaoLabel, NIVEL_TXT, NIVEL_REBAIXADO, PROXIMO, mensagemWhatsApp };
})();
