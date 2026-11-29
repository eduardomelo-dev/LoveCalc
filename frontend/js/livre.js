// Função livre: a pessoa digita f(x) e a calculadora lê, identifica o tipo, escolhe a regra de derivação
// ou de integração e faz as contas. Usa o math.js (vendor/mathjs) para ler a expressão e derivar.
// Nada aqui mexe na tela: recebe o math.js por parâmetro para poder ser testado no Node.

const SOBRESCRITOS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const FUNCOES_OK = new Set(["sin", "cos", "tan", "sec", "csc", "cot", "asin", "acos", "atan", "sinh", "cosh", "tanh", "exp", "log", "log10", "log2", "sqrt", "cbrt", "abs"]);
const TRIG = new Set(["sin", "cos", "tan", "sec", "csc", "cot"]);
const NOME_PT = { sin: "sen", tan: "tg", log: "ln", log10: "log", asin: "arcsen", acos: "arccos", atan: "arctg", sinh: "senh", tanh: "tgh" };

/** Troca a escrita de sala de aula pela que o math.js entende: sen → sin, ln → log, 2,5 → 2.5, x² → x^2, |x| → abs(x). */
export function normalizar(texto) {
  let s = String(texto ?? "").trim();
  s = s.replace(/^\s*(f\s*\(\s*x\s*\)|y)\s*=\s*/i, "");
  s = s.replace(/[−–]/g, "-").replace(/[·×]/g, "*").replace(/÷/g, "/").replace(/π/g, "pi").replace(/√/g, "sqrt");
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `^${[...m].map((c) => SOBRESCRITOS.indexOf(c)).join("")}`);
  s = s.replace(/(\d),(\d)/g, "$1.$2");
  // multiplicação implícita com parênteses: 2x(x+1), (x+1)(x−1), 3(x+2) (no math.js "x(" seria chamar uma função x)
  s = s.replace(/(?<![a-z])x\s*\(/gi, "x*(").replace(/\)\s*\(/g, ")*(").replace(/(?<![a-z\d.])(\d+(?:\.\d+)?)\s*\(/gi, "$1*(");
  s = trocarModulos(s);
  // "senx" e "sen x" viram sen(x). Sem \b no começo: em "2sen(x)" o número fica colado no nome.
  // (?![a-z\d]): "log10(x)" digitado por extenso não vira "log1010"
  const nome = (n) => new RegExp(`(?<![a-z])${n}(?![a-z\\d])`, "gi");
  s = s.replace(/(?<![a-z])(sen|sin|cos|tg|tan|ln|log|sqrt|exp)\s*x(?![a-z(])/gi, "$1(x)");
  s = s.replace(nome("sen"), "sin").replace(nome("tg"), "tan").replace(nome("ln"), "LN__").replace(nome("log"), "log10").replace(/LN__/g, "log");
  return s;
}

/**
 * |…| vira abs(…), inclusive um dentro do outro (||x| − 2|). Uma barra abre quando vem no começo ou
 * depois de operador, "(" ou outra barra que abriu; nos outros casos ela fecha a última aberta.
 */
function trocarModulos(s) {
  // pilha com o que fecha cada barra aberta: ")" normal, ou "))" quando veio colada num nome (ln|x| → ln(abs(x)))
  let saida = "";
  const fechar = [];
  for (const c of s) {
    if (c !== "|") { saida += c; continue; }
    const antes = saida.trimEnd().at(-1);
    const nome = saida.match(/([a-z]+)\s*$/i)?.[1];
    const colado = nome && !["x", "e", "pi"].includes(nome.toLowerCase());
    const abre = fechar.length === 0 || antes === undefined || colado || "+-*/^(,".includes(antes);
    if (abre) { saida += colado ? "(abs(" : "abs("; fechar.push(colado ? "))" : ")"); } else saida += fechar.pop();
  }
  return saida + fechar.reverse().join("");
}

export function criarLivre(math) {
  const variaveis = (node) => node.filter((n, caminho, pai) => n.isSymbolNode && !(pai && pai.isFunctionNode && caminho === "fn"));
  const temX = (node) => variaveis(node).some((n) => n.name === "x");
  const pequeno = (node, max) => node.filter(() => true).length <= max;
  /**
   * math.simplify com proteção: ele trava em potências com x na base e no expoente, como
   * ((x·x)/(x + x))^((x + x)·x), e fica lento em expressões grandes. Nesses casos devolve o nó como veio.
   */
  function simplificar(node, max) {
    if (!pequeno(node, max)) return node;
    if (node.filter((n) => n.isOperatorNode && n.op === "^" && temX(n.args[1])).length) return node;
    try { return math.simplify(node); } catch { return node; }
  }
  const tirarParenteses = (node) => (node.isParenthesisNode ? tirarParenteses(node.content) : node);
  const P = (texto) => math.parse(texto);

  /** Avalia com x; resultado complexo (raiz de negativo, ln de negativo) vira NaN. */
  function compilar(node) {
    const c = node.compile();
    return (x) => {
      try {
        const v = c.evaluate({ x });
        if (typeof v === "number") return v;
        if (v && typeof v.re === "number") return Math.abs(v.im) < 1e-12 ? v.re : NaN;
        return NaN;
      } catch { return NaN; }
    };
  }

  /** Texto para mostrar: x², 3x, sen, ln, π, vírgula decimal e "−" tipográfico. */
  function bonito(node) {
    // |u| e √u na notação de sala de aula (o handler vale para os nós de dentro também)
    const handler = (n, opcoes) => {
      if (!n.isFunctionNode) return undefined;
      const [arg] = n.args, dentro = arg ? arg.toString(opcoes) : "";
      if (n.fn.name === "abs") return `|${dentro}|`;
      if (n.fn.name === "sqrt") return arg.isSymbolNode || arg.isConstantNode ? `√${dentro}` : `√(${dentro})`;
      return undefined;
    };
    let s = node.toString({ implicit: "hide", parenthesis: "auto", handler });
    s = s.replace(/\blog10\(/g, "LOG(").replace(/\blog\(/g, "ln(").replace(/LOG\(/g, "log(");
    for (const [en, pt] of Object.entries(NOME_PT)) if (en !== "log" && en !== "log10") s = s.replace(new RegExp(`\\b${en}\\(`, "g"), `${pt}(`);
    s = s.replace(/\bpi\b/g, "π").replace(/ \^ /g, "^").replace(/\^(\d+)(?![.\d])/g, (_, d) => [...d].map((c) => SOBRESCRITOS[c]).join(""));
    s = s.replace(/(\d) ([a-zπ(√|])/g, "$1$2").replace(/ \* /g, "·").replace(/(\d)·([a-zπ(√|])/g, "$1$2").replace(/(\d)\.(\d)/g, "$1,$2").replace(/-/g, "−");
    // constante na frente: "cos(3x)·−2" → "−2cos(3x)", "x²·3" → "3x²"; "1 / 2 / √x" → "1 / (2√x)"; 0,434… = 1/ln 10
    s = s.replace(/((?:[a-zπ]+\([^()]*\))|(?:x\^\([^()]*\))|(?:x[⁰¹²³⁴⁵⁶⁷⁸⁹]*))·(−?\d[\d,]*)/g, "$2$1");
    s = s.replace(/1 \/ (\d[\d,]*) \/ (\S+)/g, "1 / ($1$2)").replace(/0,434294481903\d*/g, "(1/ln 10)");
    return s;
  }

  /** Lê o texto. Devolve { ok, node, f, texto } ou { ok: false, erro }. */
  function analisar(texto) {
    const expr = normalizar(texto);
    if (!expr) return { ok: false, erro: "Digite uma função de x, como x^2 − 3x + 2." };
    if (expr.length > 200) return { ok: false, erro: "Função longa demais: use até 200 caracteres." };
    let node;
    try { node = P(expr); } catch { return { ok: false, erro: "Não entendi a função: confira os parênteses e os operadores (ex.: 2*x^3 − sen(x))." }; }
    const estranhas = variaveis(node).map((n) => n.name).filter((n) => !["x", "e", "pi"].includes(n));
    if (estranhas.length) return { ok: false, erro: `Use só a variável x (encontrei "${estranhas[0]}").` };
    const porZero = node.filter((n) => n.isOperatorNode && n.op === "/" && !temX(n.args[1])).some((n) => { try { return n.args[1].evaluate() === 0; } catch { return false; } });
    if (porZero) return { ok: false, erro: "Divisão por zero: o denominador não pode ser 0." };
    const funcoes = node.filter((n) => n.isFunctionNode).map((n) => n.fn.name).filter((n) => !FUNCOES_OK.has(n));
    if (funcoes.length) return { ok: false, erro: `Não conheço a função "${funcoes[0]}". Use sen, cos, tg, ln, log, √, exp ou |x|.` };
    if (node.filter((n) => n.isAssignmentNode || n.isFunctionAssignmentNode).length) return { ok: false, erro: "Digite só a expressão, como x^2 + 1." };
    return { ok: true, node, f: compilar(node), texto: bonito(node), expr };
  }

  // ───────── tipo da função
  function grauPolinomio(node) {
    const n = tirarParenteses(node);
    if (!temX(n)) return 0;
    if (n.isSymbolNode) return n.name === "x" ? 1 : null;
    if (n.isOperatorNode) {
      const [a, b] = n.args;
      if (n.fn === "unaryMinus" || n.fn === "unaryPlus") return grauPolinomio(a);
      if (n.op === "+" || n.op === "-") { const ga = grauPolinomio(a), gb = grauPolinomio(b); return ga === null || gb === null ? null : Math.max(ga, gb); }
      if (n.op === "*") { const ga = grauPolinomio(a), gb = grauPolinomio(b); return ga === null || gb === null ? null : ga + gb; }
      if (n.op === "/") return temX(b) ? null : grauPolinomio(a);
      if (n.op === "^") {
        if (temX(b)) return null;
        const k = b.evaluate(), g = grauPolinomio(a);
        return Number.isInteger(k) && k >= 0 && g !== null ? g * k : null;
      }
    }
    return null;
  }

  /** Coeficientes c₀..c_g de um polinômio (derivadas em 0 divididas por k!). */
  function coeficientes(node, grau) {
    const cs = []; let d = node, fat = 1;
    for (let k = 0; k <= grau; k += 1) {
      if (k > 0) { d = math.derivative(d, "x"); fat *= k; }
      cs.push(compilar(d)(0) / fat);
    }
    return cs;
  }
  /** Fração curta (até /12) quando o número é racional simples: 0,333… → 1/3. */
  function fracao(v) {
    for (let d = 1; d <= 12; d += 1) { const n = Math.round(v * d); if (Math.abs(v * d - n) < 1e-9) return [n, d]; }
    return null;
  }
  /** Escreve Σ cₖ·xᵏ do maior para o menor grau: "x³/3 − 2x² + 3x". */
  function textoPolinomio(cs) {
    const termos = [];
    for (let k = cs.length - 1; k >= 0; k -= 1) {
      const c = cs[k];
      if (Math.abs(c) < 1e-12) continue;
      const pot = k === 0 ? "" : k === 1 ? "x" : `x${[...String(k)].map((d) => SOBRESCRITOS[d]).join("")}`;
      const fr = fracao(Math.abs(c));
      let corpo;
      if (fr && fr[1] > 1) corpo = `${fr[0] === 1 && pot ? "" : fr[0]}${pot}/${fr[1]}`;
      else { const v = fr ? fr[0] : Math.abs(c); corpo = v === 1 && pot ? pot : `${fmt(v)}${pot}`; }
      termos.push([c < 0 ? "−" : "+", corpo]);
    }
    if (!termos.length) return "0";
    return termos.map(([sinal, t], i) => (i === 0 ? (sinal === "−" ? `−${t}` : t) : ` ${sinal} ${t}`)).join("");
  }

  const NOMES_GRAU = { 1: "Afim (1º grau)", 2: "Quadrática (2º grau)", 3: "Cúbica (3º grau)" };

  /** Tipo identificado, com uma explicação curta e marcas para o gráfico (vértice). */
  function classificar(analise) {
    const { node, f } = analise;
    if (!temX(node)) return { tipo: "constante", nome: "Constante", explicacao: `A saída é sempre ${fmt(f(0))}, seja qual for o x.` };
    const grau = grauPolinomio(node);
    if (grau !== null) {
      if (grau === 1) {
        const a = f(1) - f(0), b = f(0);
        return { tipo: "afim", nome: NOMES_GRAU[1], explicacao: `Reta: inclinação a = ${fmt(a)} e corta o eixo y em b = ${fmt(b)}.`, inclinacao: a };
      }
      if (grau === 2) {
        const c = f(0), a = (f(1) + f(-1) - 2 * c) / 2, b = (f(1) - f(-1)) / 2, xv = -b / (2 * a), yv = f(xv);
        return {
          tipo: "quadratica", nome: NOMES_GRAU[2],
          explicacao: `Parábola com concavidade para ${a > 0 ? "cima" : "baixo"}: ${a > 0 ? "mínimo" : "máximo"} ${fmt(yv)} no vértice x = ${fmt(xv)}.`,
          marcas: [{ x: xv, y: yv, rotulo: `vértice (${fmt(xv)}; ${fmt(yv)})` }],
        };
      }
      return { tipo: "polinomial", nome: NOMES_GRAU[grau] ?? `Polinomial de grau ${grau}`, explicacao: `Polinômio de grau ${grau}: existe para todo x real e pode ter até ${grau} raízes.` };
    }
    const funcs = new Set(node.filter((n) => n.isFunctionNode).map((n) => n.fn.name));
    const ops = node.filter((n) => n.isOperatorNode);
    const tipos = [];
    if (funcs.has("abs")) tipos.push(["modular", "Modular", "tem um bico onde o que está dentro de | | vale zero"]);
    if (funcs.has("exp") || ops.some((n) => n.op === "^" && temX(n.args[1]))) tipos.push(["exponencial", "Exponencial", "cresce ou decai cada vez mais rápido"]);
    if (funcs.has("log") || funcs.has("log10") || funcs.has("log2")) tipos.push(["logaritmica", "Logarítmica", "só existe onde o argumento do logaritmo é positivo"]);
    if ([...funcs].some((n) => TRIG.has(n))) tipos.push(["trigonometrica", "Trigonométrica", "é periódica: o desenho se repete"]);
    if ([...funcs].some((n) => ["asin", "acos", "atan"].includes(n))) tipos.push(["trig-inversa", "Trigonométrica inversa", "devolve um ângulo"]);
    if (ops.some((n) => (n.op === "/" && temX(n.args[1])) || (n.op === "^" && !temX(n.args[1]) && temX(n.args[0]) && n.args[1].evaluate() < 0)))
      tipos.push(["racional", "Racional", "não existe onde o denominador zera (assíntota vertical)"]);
    if (funcs.has("sqrt") || funcs.has("cbrt") || ops.some((n) => n.op === "^" && !temX(n.args[1]) && !Number.isInteger(n.args[1].evaluate())))
      tipos.push(["irracional", "Com raiz", "a raiz quadrada só existe para valores ≥ 0"]);
    if (!tipos.length) return { tipo: "outra", nome: "Outra", explicacao: "Função lida e calculada ponto a ponto." };
    if (tipos.length === 1 && tipos[0][0] === "modular") return { tipo: "modular", nome: "Modular", ...modular(analise) };
    if (tipos.length === 1) return { tipo: tipos[0][0], nome: tipos[0][1], explicacao: `Função ${tipos[0][1].toLowerCase()}: ${tipos[0][2]}.` };
    return { tipo: "composta", tipos: tipos.map((t) => t[0]), nome: `Composta (${tipos.map((t) => t[1].toLowerCase()).join(" + ")})`, explicacao: `Mistura ${tipos.map((t) => t[1].toLowerCase()).join(" e ")}: ${tipos[0][2]}.` };
  }

  // ───────── derivada: regra principal e regras usadas
  const REGRA = {
    constante: ["Constante", "d/dx (c) = 0"],
    identidade: ["Identidade", "d/dx (x) = 1"],
    soma: ["Soma", "(f + g)′ = f′ + g′"],
    diferenca: ["Diferença", "(f − g)′ = f′ − g′"],
    multiplo: ["Constante vezes função", "(c·f)′ = c·f′"],
    produto: ["Produto", "(f·g)′ = f′g + fg′"],
    quociente: ["Quociente", "(f/g)′ = (f′g − fg′) / g²"],
    potencia: ["Potência", "d/dx (xⁿ) = n·xⁿ⁻¹"],
    exponencial: ["Exponencial", "(eˣ)′ = eˣ  e  (aˣ)′ = aˣ·ln a"],
    logaritmo: ["Logaritmo", "(ln x)′ = 1/x"],
    trig: ["Trigonométrica", "(sen x)′ = cos x,  (cos x)′ = −sen x,  (tg x)′ = sec² x"],
    raiz: ["Raiz", "(√x)′ = 1 / (2√x)"],
    modulo: ["Módulo", "(|x|)′ = x / |x|  (não existe em x = 0)"],
    cadeia: ["Cadeia", "(f(g(x)))′ = f′(g(x))·g′(x)"],
    logaritmica: ["Derivação logarítmica", "(u^v)′ = u^v·(v′·ln u + v·u′/u)"],
  };
  const ELEMENTAR = { sin: "trig", cos: "trig", tan: "trig", sec: "trig", csc: "trig", cot: "trig", exp: "exponencial", log: "logaritmo", log10: "logaritmo", log2: "logaritmo", sqrt: "raiz", cbrt: "raiz", abs: "modulo" };

  /** Regra que se aplica no "topo" da expressão (a última operação feita). */
  function regraDoNo(node) {
    const n = tirarParenteses(node);
    if (!temX(n)) return "constante";
    if (n.isSymbolNode) return "identidade";
    if (n.isFunctionNode) return tirarParenteses(n.args[0]).isSymbolNode ? ELEMENTAR[n.fn.name] ?? "cadeia" : "cadeia";
    if (n.isOperatorNode) {
      const [a, b] = n.args;
      if (n.fn === "unaryMinus" || n.fn === "unaryPlus") return "multiplo";
      if (n.op === "+") return "soma";
      if (n.op === "-") return "diferenca";
      if (n.op === "*") return temX(a) && temX(b) ? "produto" : "multiplo";
      if (n.op === "/") return temX(b) ? "quociente" : "multiplo";
      if (n.op === "^") {
        if (temX(a) && temX(b)) return "logaritmica";
        if (temX(b)) return tirarParenteses(b).isSymbolNode ? "exponencial" : "cadeia";
        return tirarParenteses(a).isSymbolNode ? "potencia" : "cadeia";
      }
    }
    return "cadeia";
  }

  /** f′ simbólica, regra principal e todas as regras que aparecem, na ordem em que aparecem. */
  function derivar(analise, x0) {
    const { node, f } = analise;
    const principal = regraDoNo(node);
    const usadas = [];
    node.traverse((n) => {
      if (n.isParenthesisNode || n.isConstantNode || !temX(n)) return;
      if (n.isSymbolNode && n.name === "x") return;
      const r = regraDoNo(n);
      if (!usadas.includes(r)) usadas.push(r);
      if (r === "cadeia" && n.isFunctionNode && ELEMENTAR[n.fn.name] && !usadas.includes(ELEMENTAR[n.fn.name])) usadas.push(ELEMENTAR[n.fn.name]);
    });
    let dnode;
    try {
      // log(u) (base 10) = ln(u)/ln(10): assim a derivada sai como 1/(x·ln 10) e não 0,434…/x
      const semLog10 = node.transform((n) => (n.isFunctionNode && n.fn.name === "log10" ? P(`log(${n.args[0].toString()}) / log(10)`) : n));
      // derivada sem simplificar e só simplifica se for pequena (o simplify do math.js pode travar em expressões grandes)
      dnode = math.derivative(semLog10, "x", { simplify: false });
      dnode = simplificar(dnode, 45);
    } catch { return { ok: false, erro: "Não consegui derivar esta expressão." }; }
    const grau = grauPolinomio(node);
    const df = compilar(dnode), y0 = f(x0), m = df(x0);
    if (!Number.isFinite(y0)) return { ok: false, erro: `f(${fmt(x0)}) não existe: o ponto está fora do domínio.` };
    if (!Number.isFinite(m)) return { ok: false, erro: `f′(${fmt(x0)}) não existe: a função não é derivável aí (bico, tangente vertical ou fora do domínio).` };
    const h = 1e-5 * Math.max(1, Math.abs(x0)), numerica = (f(x0 + h) - f(x0 - h)) / (2 * h);
    return {
      ok: true, y0, inclinacao: m, numerica, tangente: (x) => y0 + m * (x - x0),
      porPartes: derivadaPorPartes(analise, df),
      derivadaTexto: grau !== null && grau > 0 ? textoPolinomio(coeficientes(node, grau).slice(1).map((c, k) => c * (k + 1))) : bonito(dnode), df,
      regra: { nome: REGRA[principal][0], formula: REGRA[principal][1] },
      regras: usadas.map((r) => REGRA[r][0]),
    };
  }

  // ───────── integral: primitiva por regras simples, sempre conferida derivando de volta
  /** f′ por partes quando a função é modular e reta entre os bicos: "−2 se x < 3; 2 se x > 3". */
  function derivadaPorPartes(analise, df) {
    const bs = bicos(analise.node);
    if (!bs.length) return null;
    const pontos = [bs[0] - 1, ...bs.slice(1).map((b, i) => (bs[i] + b) / 2), bs.at(-1) + 1];
    const partes = [];
    for (const [i, x] of pontos.entries()) {
      const d1 = df(x), d2 = df(x + (i === pontos.length - 1 ? 0.5 : -0.25));
      if (!Number.isFinite(d1) || Math.abs(d1 - d2) > 1e-9) return null; // não é reta nesse pedaço
      const faixa = i === 0 ? `x < ${fmt(bs[0])}` : i === pontos.length - 1 ? `x > ${fmt(bs.at(-1))}` : `${fmt(bs[i - 1])} < x < ${fmt(bs[i])}`;
      partes.push(`${fmt(Math.abs(d1) < 1e-12 ? 0 : d1)} se ${faixa}`);
    }
    return `${partes.join("; ")}; não existe em x = ${bs.map(fmt).join(" e x = ")}`;
  }

  /**
   * Bicos da função modular: os x onde o que está dentro de cada |u| (u linear) vale zero.
   * Com um bico só e a função reta dos dois lados, diz para onde abre e qual é a imagem.
   */
  function bicos(node) {
    const xs = [];
    for (const n of node.filter((k) => k.isFunctionNode && k.fn.name === "abs")) {
      const u = n.args[0], a = coefLinear(u);
      if (a === null) continue;
      const x = -compilar(u)(0) / a;
      if (Number.isFinite(x) && !xs.some((v) => Math.abs(v - x) < 1e-9)) xs.push(Math.abs(x) < 1e-12 ? 0 : x);
    }
    return xs.sort((p, q) => p - q);
  }
  function modular(analise) {
    const { f, node } = analise, bs = bicos(node);
    if (!bs.length) return { explicacao: "Função modular: tem um bico onde o que está dentro de | | vale zero." };
    const marcas = bs.map((x) => ({ x, y: f(x), rotulo: `bico (${fmt(x)}; ${fmt(f(x))})` }));
    if (bs.length === 1) {
      const b = bs[0], y = f(b), inc = (x0, x1) => (f(x1) - f(x0)) / (x1 - x0);
      const esq = inc(b - 2, b - 1), dir = inc(b + 1, b + 2);
      const reta = Math.abs(inc(b - 3, b - 2) - esq) < 1e-9 && Math.abs(inc(b + 2, b + 3) - dir) < 1e-9;
      if (reta && esq < 0 && dir > 0) return { marcas, bicos: bs, explicacao: `Bico em (${fmt(b)}; ${fmt(y)}), onde o de dentro do | | zera. Abre para cima: mínimo ${fmt(y)}, imagem [${fmt(y)}, +∞).` };
      if (reta && esq > 0 && dir < 0) return { marcas, bicos: bs, explicacao: `Bico em (${fmt(b)}; ${fmt(y)}), onde o de dentro do | | zera. Abre para baixo: máximo ${fmt(y)}, imagem (−∞, ${fmt(y)}].` };
    }
    return { marcas, bicos: bs, explicacao: `Bico${bs.length > 1 ? "s" : ""} em x = ${bs.map(fmt).join(" e x = ")}, onde o de dentro do | | zera.` };
  }

  function coefLinear(u) {
    // u = a·x + b → devolve a (ou null se u não é linear em x)
    try {
      const d = math.derivative(u, "x");
      if (temX(d)) return null;
      const a = d.evaluate();
      return typeof a === "number" && a !== 0 ? a : null;
    } catch { return null; }
  }

  /** "texto / a", sem o "/ 1" quando a = 1. */
  const dividir = (texto, c) => (c === 1 ? texto : c === -1 ? `-(${texto})` : `(${texto}) / ${c}`);

  function primitivaDe(node, regras) {
    const n = tirarParenteses(node);
    const s = (x) => `(${x.toString()})`;
    if (!temX(n)) { regras.add("Constante: ∫c dx = c·x"); return P(`${s(n)} * x`); }
    if (n.isSymbolNode) { regras.add("Potência: ∫xⁿ dx = xⁿ⁺¹/(n+1)"); return P("x^2 / 2"); }
    if (n.isOperatorNode) {
      const [a, b] = n.args;
      if (n.fn === "unaryMinus") { const F = primitivaDe(a, regras); return F && P(`-${s(F)}`); }
      if (n.fn === "unaryPlus") return primitivaDe(a, regras);
      if (n.op === "+" || n.op === "-") {
        regras.add("Soma: integre termo a termo");
        const Fa = primitivaDe(a, regras), Fb = primitivaDe(b, regras);
        return Fa && Fb && P(`${s(Fa)} ${n.op} ${s(Fb)}`);
      }
      if (n.op === "*") {
        if (!temX(a)) { const F = primitivaDe(b, regras); return F && P(`${s(a)} * ${s(F)}`); }
        if (!temX(b)) { const F = primitivaDe(a, regras); return F && P(`${s(b)} * ${s(F)}`); }
        return null;
      }
      if (n.op === "/") {
        if (!temX(b)) { const F = primitivaDe(a, regras); return F && P(`${s(F)} / ${s(b)}`); }
        const ka = !temX(a), k = coefLinear(b);
        if (ka && k !== null) { regras.add("1/x: ∫1/(ax+b) dx = ln|ax+b|/a"); return P(`${s(a)} * log(abs(${s(b)})) / (${k})`); }
        return null;
      }
      if (n.op === "^") {
        const base = tirarParenteses(a);
        if (temX(a) && !temX(b)) {
          const k = b.evaluate(), c = coefLinear(a);
          if (c === null || typeof k !== "number") return null;
          if (k === -1) { regras.add("1/x: ∫1/(ax+b) dx = ln|ax+b|/a"); return P(`log(abs(${s(a)})) / (${c})`); }
          regras.add(base.isSymbolNode ? "Potência: ∫xⁿ dx = xⁿ⁺¹/(n+1)" : "Substituição u = ax + b");
          return P(`${s(a)}^(${k + 1}) / (${(k + 1) * c})`);
        }
        if (!temX(a) && temX(b)) {
          const c = coefLinear(b), base0 = a.evaluate();
          if (c === null || !(base0 > 0) || base0 === 1) return null;
          regras.add("Exponencial: ∫e^(ax) dx = e^(ax)/a");
          // base e: e^u/a (e^x + C, e não e^x/(1·ln e)); outra base k: k^u/(a·ln k)
          const ehE = tirarParenteses(a).isSymbolNode && tirarParenteses(a).name === "e";
          if (ehE) return P(dividir(`e^${s(b)}`, c));
          return P(dividir(`${s(a)}^${s(b)} / log(${s(a)})`, c));
        }
        return null;
      }
    }
    if (n.isFunctionNode) {
      const u = n.args[0], c = coefLinear(u);
      if (c === null) return null;
      if (!tirarParenteses(u).isSymbolNode) regras.add("Substituição u = ax + b");
      const nome = n.fn.name;
      if (nome === "sin") { regras.add("Trigonométrica: ∫sen x dx = −cos x"); return P(dividir(`-cos(${u})`, c)); }
      if (nome === "cos") { regras.add("Trigonométrica: ∫cos x dx = sen x"); return P(dividir(`sin(${u})`, c)); }
      if (nome === "exp") { regras.add("Exponencial: ∫e^(ax) dx = e^(ax)/a"); return P(dividir(`exp(${u})`, c)); }
      if (nome === "log") { regras.add("Por partes: ∫ln x dx = x·ln x − x"); return P(dividir(`(${u}) * log(${u}) - (${u})`, c)); }
      if (nome === "tan") { regras.add("Trigonométrica: ∫tg x dx = −ln|cos x|"); return P(dividir(`-log(abs(cos(${u})))`, c)); }
      if (nome === "sqrt") { regras.add("Potência: ∫xⁿ dx = xⁿ⁺¹/(n+1)"); return P(`(${u})^(3/2) / (${1.5 * c})`); }
    }
    return null;
  }

  /** Confere F′ = f em vários pontos (só aceita a primitiva se bater). */
  function confere(F, f) {
    let ok = 0;
    const dF = compilar(math.derivative(F, "x"));
    for (const x of [-2.3, -0.7, 0.4, 1.3, 2.9, 5.1, 7.7]) {
      const a = dF(x), b = f(x);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      if (Math.abs(a - b) > 1e-7 * Math.max(1, Math.abs(b))) return false;
      ok += 1;
    }
    return ok >= 3;
  }

  function primitiva(analise) {
    const grau = grauPolinomio(analise.node);
    if (grau !== null) {
      const cs = coeficientes(analise.node, grau), Fc = [0, ...cs.map((c, k) => c / (k + 1))];
      const F = (x) => Fc.reduce((s, c, k) => s + c * x ** k, 0);
      const regras = grau === 0 ? ["Constante: ∫c dx = c·x"] : ["Soma: integre termo a termo", "Potência: ∫xⁿ dx = xⁿ⁺¹/(n+1)"];
      return { F, texto: `${textoPolinomio(Fc)} + C`, regras };
    }
    const candidatos = [analise.node];
    // simplificar ajuda em casos como 2·sen(x)·3, mas trava em expressões grandes: só nas pequenas
    const simples = simplificar(analise.node, 20);
    if (simples !== analise.node) candidatos.push(simples);
    for (const c of candidatos) {
      const regras = new Set();
      try {
        const F = primitivaDe(c, regras);
        if (F && confere(F, analise.f)) {
          let Fs = F;
          Fs = simplificar(F, 30); if (Fs !== F && !confere(Fs, analise.f)) Fs = F;
          return { node: Fs, F: compilar(Fs), texto: `${bonito(Fs)} + C`, regras: [...regras] };
        }
      } catch { /* tenta o próximo */ }
    }
    return null;
  }

  /**
   * Simpson adaptativo: divide mais onde a curva muda mais (funções que oscilam, como sen(x²),
   * ou que têm derivada infinita na borda, como √x em 0). Começa com fatias de no máximo 0,5.
   */
  function simpson(f, a, b) {
    // teto de avaliações: sem ele, um ponto sem valor (NaN) ou um salto faria a divisão não parar nunca
    let orcamento = 200000;
    const s3 = (x0, x2, f0, f1, f2) => ((x2 - x0) / 6) * (f0 + 4 * f1 + f2);
    const passo = (x0, x2, f0, f1, f2, todo, tol, prof) => {
      const x1 = (x0 + x2) / 2, xl = (x0 + x1) / 2, xr = (x1 + x2) / 2, fl = f(xl), fr = f(xr);
      orcamento -= 2;
      const esq = s3(x0, x1, f0, fl, f1), dir = s3(x1, x2, f1, fr, f2), dif = esq + dir - todo;
      if (!Number.isFinite(dif)) return esq + dir;
      if (prof <= 0 || orcamento <= 0 || Math.abs(dif) <= 15 * tol) return esq + dir + dif / 15;
      return passo(x0, x1, f0, fl, f1, esq, tol / 2, prof - 1) + passo(x1, x2, f1, fr, f2, dir, tol / 2, prof - 1);
    };
    const partes = Math.max(4, Math.ceil(Math.abs(b - a) / 0.5)), h = (b - a) / partes;
    let soma = 0;
    for (let i = 0; i < partes; i += 1) {
      const x0 = a + i * h, x2 = x0 + h, f0 = f(x0), f1 = f((x0 + x2) / 2), f2 = f(x2);
      soma += passo(x0, x2, f0, f1, f2, s3(x0, x2, f0, f1, f2), 1e-11 / partes, 22);
    }
    return soma;
  }

  /** Integral de a até b: exata pela primitiva (se houver) e conferida por Simpson. */
  function integrar(analise, a, b) {
    const { f } = analise, P0 = primitiva(analise);
    if (a === b) return { ok: true, valor: 0, numerica: 0, primitiva: P0 };
    // a função precisa existir em todo o intervalo (senão é uma integral imprópria)
    const lo = Math.min(a, b), hi = Math.max(a, b);
    for (let i = 0; i <= 2000; i += 1) {
      const x = lo + ((hi - lo) * i) / 2000;
      if (!Number.isFinite(f(x))) return { ok: false, erro: `f(${fmt(x)}) não existe: a função não é contínua em [${fmt(lo)}; ${fmt(hi)}] e a integral é imprópria.`, primitiva: P0 };
    }
    const numerica = simpson(f, a, b);
    const valor = P0 ? P0.F(b) - P0.F(a) : numerica;
    if (P0 && Math.abs(valor - numerica) > 1e-4 * Math.max(1, Math.abs(valor))) {
      return { ok: false, erro: "A conta exata e a numérica não batem: deve haver uma descontinuidade no intervalo.", primitiva: P0 };
    }
    return { ok: true, valor, numerica, primitiva: P0 };
  }

  // ───────── limite em x → a, estimado pelos dois lados
  const HS = [0.1, 0.01, 0.001, 1e-4, 1e-5, 1e-6, 1e-7];
  /**
   * Aproxima a pelo lado `sinal`. Muito perto de a, contas como (1 − cos x)/x² perdem precisão
   * (cancelamento), então o valor escolhido é o do par de distâncias seguidas que mais concordam.
   */
  function lado(f, a, sinal) {
    const pts = HS.map((h) => ({ x: a + sinal * h, y: f(a + sinal * h) }));
    const ys = pts.map((p) => p.y);
    if (ys.slice(2).some((y) => !Number.isFinite(y))) return { pts, tipo: "indefinido" };
    const yPerto = ys[5], yLonge = ys[2];
    if (Math.abs(yPerto) > 1e5 && Math.abs(yPerto) > 5 * Math.abs(yLonge)) return { pts, tipo: "infinito", sinal: Math.sign(yPerto) };
    let melhor = null;
    for (let k = 2; k < ys.length - 1; k += 1) {
      const dif = Math.abs(ys[k] - ys[k + 1]);
      if (!melhor || dif < melhor.dif) melhor = { dif, y: ys[k + 1] };
    }
    if (melhor.dif <= 1e-5 * Math.max(1, Math.abs(melhor.y))) return { pts, tipo: "valor", valor: arredondar(melhor.y) };
    // convergência lenta (ex.: x·ln|x| → 0): as diferenças caem pela metade ou mais a cada passo;
    // estima o limite com a aceleração de Aitken nos três valores mais próximos
    const d = [2, 3, 4, 5].map((k) => Math.abs(ys[k] - ys[k + 1]));
    if (d[1] < 0.5 * d[0] && d[2] < 0.5 * d[1] && d[3] < 0.5 * d[2]) {
      const [y0, y1, y2] = ys.slice(4), den = y2 - 2 * y1 + y0;
      const Lim = den === 0 ? y2 : y2 - (y2 - y1) ** 2 / den;
      if (Number.isFinite(Lim)) return { pts, tipo: "valor", valor: arredondar(Lim) };
    }
    return { pts, tipo: "oscila" };
  }
  const arredondar = (v) => { const r = Number(v.toPrecision(7)); return Math.abs(r) < 1e-7 ? 0 : r; };

  function limite(analise, a) {
    const { f } = analise, fa = f(a), esq = lado(f, a, -1), dir = lado(f, a, 1);
    const pts = (l) => l.pts.slice(0, 3);
    const base = { esquerda: pts(esq), direita: pts(dir), fa };
    const txtA = fmt(a);
    if (esq.tipo === "valor" && dir.tipo === "valor") {
      if (Math.abs(esq.valor - dir.valor) <= 1e-4 * Math.max(1, Math.abs(esq.valor))) {
        const L = arredondar((esq.valor + dir.valor) / 2);
        if (Number.isFinite(fa) && Math.abs(fa - L) <= 1e-4 * Math.max(1, Math.abs(L))) {
          return { ...base, ok: true, existe: true, valor: L, caso: "Contínua", passos: [`Pela esquerda e pela direita, f(x) se aproxima de ${fmt(L)}.`, `f(${txtA}) = ${fmt(fa)}: a função é contínua em x = ${txtA}.`, `Então lim x→${txtA} f(x) = f(${txtA}) = ${fmt(L)}.`] };
        }
        return { ...base, ok: true, existe: true, valor: L, caso: Number.isFinite(fa) ? "Salto removível" : "Removível", passos: [
          Number.isFinite(fa) ? `f(${txtA}) = ${fmt(fa)}, mas os valores em volta não vão para lá.` : `Em x = ${txtA} a conta não existe (por exemplo, 0/0): f(${txtA}) não está definida.`,
          `Pela esquerda f(x) → ${fmt(esq.valor)}; pela direita f(x) → ${fmt(dir.valor)}.`,
          `Os dois lados concordam: o limite existe e vale ${fmt(L)}.`] };
      }
      return { ...base, ok: true, existe: false, valor: null, caso: "Não existe (saltos diferentes)", L1: esq.valor, L2: dir.valor, passos: [
        `Pela esquerda f(x) → ${fmt(esq.valor)}.`, `Pela direita f(x) → ${fmt(dir.valor)}.`, `${fmt(esq.valor)} ≠ ${fmt(dir.valor)}: os limites laterais são diferentes, então o limite não existe.`] };
    }
    if (esq.tipo === "infinito" && dir.tipo === "infinito" && esq.sinal === dir.sinal) {
      const s = esq.sinal > 0 ? "+∞" : "−∞";
      return { ...base, ok: true, existe: false, valor: null, infinito: esq.sinal, caso: `Infinito (${s})`, passos: [`Perto de x = ${txtA} os valores crescem sem parar em módulo.`, `Pelos dois lados f(x) → ${s}: há uma assíntota vertical em x = ${txtA}.`, `O limite não é um número real (escreve-se lim = ${s}).`] };
    }
    const desc = (l) => (l.tipo === "valor" ? fmt(l.valor) : l.tipo === "infinito" ? (l.sinal > 0 ? "+∞" : "−∞") : l.tipo === "oscila" ? "oscila" : "não existe");
    return { ...base, ok: true, existe: false, valor: null, caso: "Não existe", L1: esq.tipo === "valor" ? esq.valor : null, L2: dir.tipo === "valor" ? dir.valor : null, passos: [`Pela esquerda: ${desc(esq)}.`, `Pela direita: ${desc(dir)}.`, "Os lados não chegam ao mesmo número real: o limite não existe."] };
  }

  /** Tipo + lista `tipos` (uma ou mais categorias; a composta traz as partes, ex.: ["exponencial", "trigonometrica"]). */
  const classificarComTipos = (analise) => { const c = classificar(analise); return { ...c, tipos: c.tipos ?? [c.tipo] }; };

  return { analisar, classificar: classificarComTipos, derivar, primitiva, integrar, limite, bonito, normalizar };
}

function fmt(v) {
  if (!Number.isFinite(v)) return v > 0 ? "+∞" : v < 0 ? "−∞" : "não existe";
  const abs = Math.abs(v);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) {
    let e = Math.floor(Math.log10(abs)), m = v / 10 ** e;
    if (Math.abs(Number(m.toFixed(3))) >= 10) { m /= 10; e += 1; }
    return `${fmt(Number(m.toFixed(3)))} × 10${String(e).replace("-", "⁻").replace(/\d/g, (d) => SOBRESCRITOS[d])}`;
  }
  const t = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 }).format(v).replace("-", "−");
  return t === "−0" ? "0" : t;
}
