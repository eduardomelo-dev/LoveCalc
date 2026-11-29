// Função livre: leitura, tipo, regra, derivada, primitiva, integral e limite.
// As conferências usam contas independentes do math.js: derivada numérica de Richardson e
// integral de Gauss-Legendre. Uma rodada de expressões aleatórias garante que nada quebra.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import * as math from "mathjs";

import { criarLivre, normalizar } from "../js/livre.js";

const L = criarLivre(math);
const ler = (t) => { const a = L.analisar(t); assert.ok(a.ok, `não leu "${t}": ${a.erro}`); return a; };
const perto = (a, b, tol, onde) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${onde}: ${a} ≉ ${b}`);

/** Derivada numérica de Richardson (independente do math.js). */
function derivadaRef(f, x) {
  const D = (h) => (f(x + h) - f(x - h)) / (2 * h);
  const h = 1e-4 * Math.max(1, Math.abs(x));
  return (4 * D(h / 2) - D(h)) / 3;
}
/** Gauss-Legendre de 5 pontos composta (independente do Simpson do projeto). */
function integralRef(f, a, b, n = 400) {
  const xs = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664];
  const ws = [0.5688888888888889, 0.4786286704993665, 0.4786286704993665, 0.2369268850561891, 0.2369268850561891];
  const h = (b - a) / n; let s = 0;
  for (let i = 0; i < n; i += 1) { const m = a + (i + 0.5) * h; for (let k = 0; k < 5; k += 1) s += ws[k] * f(m + (xs[k] * h) / 2); }
  return (s * h) / 2;
}
/** Ponto "liso": f existe e não explode em volta (longe de polos, bicos e bordas do domínio). */
function liso(f, x) {
  const ys = [-2e-3, -1e-3, 0, 1e-3, 2e-3].map((d) => f(x + d));
  return ys.every((y) => Number.isFinite(y) && Math.abs(y) < 1e7);
}

describe("livre: leitura em português", () => {
  const casos = [
    ["2sen(x) + x", "2sin(x) + x"], ["3senx", "3sin(x)"], ["sen x", "sin(x)"], ["tg(x)", "tan(x)"], ["2ln x", "2log(x)"],
    ["log(x)", "log10(x)"], ["x²", "x^2"], ["x³ − 2x", "x^3 - 2x"], ["2,5x", "2.5x"], ["|x − 1|", "abs(x - 1)"],
    ["√x", "sqrt(x)"], ["2|x|", "2abs(x)"], ["|x|·|x − 1|", "abs(x)*abs(x - 1)"], ["f(x) = x^2", "x^2"], ["y = 3x", "3x"], ["π·x", "pi*x"], ["||x| − 2|", "abs(abs(x) - 2)"], ["x·sen x", "x*sin(x)"],
  ];
  for (const [texto, esperado] of casos) test(`"${texto}"`, () => assert.equal(normalizar(texto), esperado));

  test("√x e √(x+1) são lidos como raiz", () => {
    perto(ler("√x").f(9), 3, 1e-12, "√9");
    perto(ler("√(x+7)").f(9), 4, 1e-12, "√16");
  });

  test("recusa o que não é função de x, com mensagem clara", () => {
    for (const [t, trecho] of [["", "Digite"], ["abc", "variável x"], ["x^2 +", "Não entendi"], ["foo(x)", "Não conheço"], ["2y + 1", "variável x"], ["(x+1", "Não entendi"], ["a = 2", "variável x"]]) {
      const r = L.analisar(t);
      assert.equal(r.ok, false, `"${t}" devia ser recusado`);
      assert.ok(r.erro.includes(trecho), `"${t}": ${r.erro}`);
    }
  });
});

describe("livre: tipo identificado", () => {
  const casos = [
    ["7", "constante"], ["2x + 1", "afim"], ["x", "afim"], ["x^2 − 4x + 3", "quadratica"], ["(x − 1)(x + 2)", "quadratica"], ["x³ − x", "polinomial"],
    ["x^4 + 1", "polinomial"], ["x/2 + 3", "afim"], ["|x − 2|", "modular"], ["e^x", "exponencial"], ["2^x", "exponencial"], ["exp(−x)", "exponencial"],
    ["ln(x)", "logaritmica"], ["log(x + 1)", "logaritmica"], ["sen(x)", "trigonometrica"], ["cos(3x) + 1", "trigonometrica"], ["tg(x)", "trigonometrica"],
    ["1/x", "racional"], ["(x² + 1)/(x − 3)", "racional"], ["x^(−2)", "racional"], ["√x", "irracional"], ["x^(1/3)", "irracional"],
    ["e^x·sen(x)", "composta"], ["ln(x)/x", "composta"], ["atan(x)", "trig-inversa"],
  ];
  for (const [t, tipo] of casos) test(`${t} → ${tipo}`, () => assert.equal(L.classificar(ler(t)).tipo, tipo));

  test("vértice da parábola", () => {
    const c = L.classificar(ler("x^2 − 4x + 3"));
    assert.equal(c.marcas[0].x, 2); assert.equal(c.marcas[0].y, -1);
    assert.match(c.explicacao, /concavidade para cima/);
    assert.match(L.classificar(ler("−2x² + 8x")).explicacao, /concavidade para baixo: máximo 8 no vértice x = 2/);
  });
});

describe("livre: regra de derivação principal", () => {
  const casos = [
    ["5", "Constante"], ["x", "Identidade"], ["x^7", "Potência"], ["x² + sen(x)", "Soma"], ["x³ − x", "Diferença"], ["4x²", "Constante vezes função"],
    ["x²·sen(x)", "Produto"], ["e^x·ln(x)", "Produto"], ["sen(x)/x", "Quociente"], ["(x² + 1)/(x + 2)", "Quociente"], ["sen(x²)", "Cadeia"],
    ["(3x + 1)^5", "Cadeia"], ["e^(2x)", "Cadeia"], ["e^x", "Exponencial"], ["ln(x)", "Logaritmo"], ["cos(x)", "Trigonométrica"], ["√x", "Raiz"],
    ["x^x", "Derivação logarítmica"], ["|x|", "Módulo"], ["ln(x² + 1)", "Cadeia"], ["−x³", "Constante vezes função"],
  ];
  for (const [t, regra] of casos) test(`${t} → ${regra}`, () => assert.equal(L.derivar(ler(t), 1.3).regra.nome, regra));

  test("lista as regras usadas no caminho", () => {
    const r = L.derivar(ler("x²·sen(3x)"), 1);
    for (const nome of ["Produto", "Potência", "Cadeia", "Trigonométrica"]) assert.ok(r.regras.includes(nome), `${nome} em ${r.regras}`);
  });
});

// funções variadas para conferir derivada e integral contra contas independentes
const FUNCOES = [
  "x^2 − 4x + 3", "3x^5 − 2x^3 + x − 7", "(x − 1)(x + 2)(x − 3)", "x/7 + 2", "−x^4 + x", "0,5x^2 + 1,25", "sen(x)", "cos(2x) + 1", "tg(x/3)", "2sen(3x) − cos(x)",
  "e^x", "e^(−0,5x)", "2^x", "3e^(2x − 1)", "exp(x/4)", "ln(x)", "ln(2x + 5)", "log(x)", "1/x", "1/(x − 4)", "3/(2x + 1)", "x^(−2)", "√x", "√(x + 9)", "x^(1/3)",
  "x²·sen(x)", "e^x·cos(x)", "x·ln(x)", "sen(x)/x", "(x² + 1)/(x + 2)", "ln(x² + 1)", "sen(x²)", "(3x + 1)^5", "e^(sen(x))", "atan(x)", "x^x", "|x − 2|", "|x|·x",
  "1/(1 + x²)", "√(1 − x²/100)", "sen(x)^2 + cos(x)^2", "(x^3 − 8)/(x − 2)", "e^(−x^2)", "x·e^(−x)", "cos(x)/(2 + sen(x))",
];
const PONTOS = [-9.7, -6.2, -3.1, -1.4, -0.6, 0.35, 1.1, 2.7, 4.4, 7.9];

describe("livre: derivada simbólica bate com a derivada numérica independente", () => {
  for (const t of FUNCOES) {
    test(t, () => {
      const a = ler(t); let conferidos = 0;
      for (const x of PONTOS) {
        if (!liso(a.f, x)) continue;
        const r = L.derivar(a, x);
        assert.ok(r.ok, `${t} em ${x}: ${r.erro}`);
        perto(r.inclinacao, derivadaRef(a.f, x), 1e-6, `${t} f′(${x})`);
        perto(r.tangente(x + 0.5), a.f(x) + 0.5 * r.inclinacao, 1e-9, `${t} tangente`);
        conferidos += 1;
      }
      assert.ok(conferidos >= 2, `${t}: poucos pontos lisos (${conferidos})`);
    });
  }

  test("aponta onde a derivada não existe", () => {
    assert.equal(L.derivar(ler("|x|"), 0).ok, false);
    assert.equal(L.derivar(ler("ln(x)"), -1).ok, false);
    assert.equal(L.derivar(ler("1/x"), 0).ok, false);
    assert.equal(L.derivar(ler("√x"), 0).ok, false);
  });
});

describe("livre: primitiva (quando existe) deriva de volta em f", () => {
  const comPrimitiva = ["x^2 − 4x + 3", "3x^5 − 2x^3 + x − 7", "x/7 + 2", "sen(x)", "cos(2x) + 1", "tg(x/3)", "2sen(3x) − cos(x)", "e^x", "e^(−0,5x)", "2^x",
    "3e^(2x − 1)", "exp(x/4)", "ln(x)", "ln(2x + 5)", "1/x", "1/(x − 4)", "3/(2x + 1)", "x^(−2)", "√x", "√(x + 9)", "x^(1/3)", "(3x + 1)^5", "(x − 1)(x + 2)(x − 3)", "7"];
  for (const t of comPrimitiva) {
    test(t, () => {
      const a = ler(t), P = L.primitiva(a);
      assert.ok(P, `${t}: devia achar a primitiva`);
      assert.match(P.texto, /\+ C$/);
      let conferidos = 0;
      for (const x of PONTOS) {
        if (!liso(a.f, x) || !liso(P.F, x)) continue;
        perto(derivadaRef(P.F, x), a.f(x), 1e-6, `${t}: F′(${x})`);
        conferidos += 1;
      }
      assert.ok(conferidos >= 2, `${t}: poucos pontos`);
    });
  }

  test("polinômios saem escritos como na lousa", () => {
    assert.equal(L.primitiva(ler("3x² − 2x + 1")).texto, "x³ − x² + x + C");
    assert.equal(L.primitiva(ler("x^2 − 4x + 3")).texto, "x³/3 − 2x² + 3x + C");
    assert.equal(L.primitiva(ler("3x + 2")).texto, "3x²/2 + 2x + C");
    assert.equal(L.primitiva(ler("7")).texto, "7x + C");
  });

  test("sem primitiva elementar: avisa e não inventa", () => {
    for (const t of ["e^(−x^2)", "sen(x)/x", "x^x", "sen(x²)"]) assert.equal(L.primitiva(ler(t)), null, t);
  });
});

describe("livre: integral definida bate com Gauss-Legendre", () => {
  const conhecidas = [
    ["sen(x)", 0, Math.PI, 2], ["1/x", 1, Math.E, 1], ["x^2", 0, 3, 9], ["√x", 0, 4, 16 / 3], ["ln(x)", 1, 2, 2 * Math.LN2 - 1],
    ["tg(x)", 0, Math.PI / 4, Math.log(Math.SQRT2)], ["e^(−x^2)", -2, 2, 1.764162781524843], ["1/(1 + x²)", 0, 1, Math.PI / 4], ["x·e^(−x)", 0, 1, 1 - 2 / Math.E],
    ["3x² − 2x + 1", 2, 0, -6], ["cos(x)", 0, 1000, Math.sin(1000)], ["5", 3, 3, 0],
  ];
  for (const [t, a, b, esperado] of conhecidas) {
    test(`∫ ${t} de ${a} a ${b}`, () => {
      const r = L.integrar(ler(t), a, b);
      assert.ok(r.ok, r.erro);
      perto(r.valor, esperado, 1e-6, `${t} valor`);
      perto(r.numerica, esperado, 1e-5, `${t} Simpson`);
    });
  }
  test("todas as funções em vários intervalos", () => {
    let conferidos = 0;
    for (const t of FUNCOES) {
      const a = ler(t);
      for (const [x0, x1] of [[0.5, 2], [1, 3.5], [-0.8, 0.9], [2, 7]]) {
        const r = L.integrar(a, x0, x1);
        if (!r.ok) continue; // descontínua no intervalo: conferido no teste seguinte
        perto(r.valor, integralRef(a.f, x0, x1), 1e-6, `∫ ${t} de ${x0} a ${x1}`);
        conferidos += 1;
      }
    }
    assert.ok(conferidos > 120, `conferidos: ${conferidos}`);
  });
  test("integral imprópria é recusada com explicação", () => {
    for (const [t, a, b] of [["1/x", -1, 1], ["ln(x)", -1, 2], ["1/(x − 4)", 3, 5], ["tg(x)", 0, 2]]) {
      const r = L.integrar(ler(t), a, b);
      assert.equal(r.ok, false, `${t} [${a}, ${b}]`);
      assert.ok(r.erro.length > 10);
    }
  });
});

describe("livre: limites", () => {
  const casos = [
    ["sen(x)/x", 0, "Removível", 1], ["(1 − cos(x))/x^2", 0, "Removível", 0.5], ["(e^x − 1)/x", 0, "Removível", 1], ["(x^2 − 9)/(x − 3)", 3, "Removível", 6],
    ["(x^3 − 8)/(x − 2)", 2, "Removível", 12], ["x^2", 2, "Contínua", 4], ["sen(x)", 0, "Contínua", 0], ["ln(x)", 1, "Contínua", 0], ["(√(x + 4) − 2)/x", 0, "Removível", 0.25],
    ["x·sen(1/x)", 0, "Removível", 0], ["tg(x)/x", 0, "Removível", 1],
  ];
  for (const [t, a, caso, L0] of casos) {
    test(`lim ${t} x→${a} = ${L0} (${caso})`, () => {
      const r = L.limite(ler(t), a);
      assert.equal(r.existe, true, `${t}: ${r.caso}`);
      assert.equal(r.caso, caso);
      perto(r.valor, L0, 1e-6, t);
    });
  }
  test("limites que não existem", () => {
    const a = L.limite(ler("|x|/x"), 0);
    assert.equal(a.existe, false); assert.equal(a.L1, -1); assert.equal(a.L2, 1);
    assert.equal(L.limite(ler("1/x"), 0).existe, false);
    assert.equal(L.limite(ler("sen(1/x)"), 0).existe, false);
    assert.equal(L.limite(ler("1/(x − 3)"), 3).existe, false);
  });
  test("limites infinitos", () => {
    assert.equal(L.limite(ler("1/x^2"), 0).infinito, 1);
    assert.equal(L.limite(ler("−1/x^2"), 0).infinito, -1);
    assert.equal(L.limite(ler("1/(x − 1)^2"), 1).infinito, 1);
  });
});

describe("livre: expressões aleatórias não quebram nada", () => {
  // gera 400 expressões combinando átomos e operações; nenhuma função pode lançar exceção,
  // e onde der para conferir, derivada e primitiva precisam estar certas
  const ATOMOS = ["x", "2", "3,5", "x^2", "x^3", "sen(x)", "cos(x)", "e^x", "ln(x)", "√x", "|x|", "1/x", "(x + 1)", "tg(x)", "e^(−x)", "π"];
  const OPS = [" + ", " − ", "·", "/", "^"];
  let semente = 12345;
  const sorteio = (n) => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente % n; };
  const expr = (prof) => (prof === 0 || sorteio(3) === 0 ? ATOMOS[sorteio(ATOMOS.length)] : `(${expr(prof - 1)}${OPS[sorteio(OPS.length)]}${expr(prof - 1)})`);

  test("400 expressões", () => {
    let derivadas = 0, primitivas = 0;
    for (let i = 0; i < 400; i += 1) {
      const t = expr(3), a = L.analisar(t);
      assert.ok(a.ok, `"${t}": ${a.erro}`);
      assert.doesNotThrow(() => { L.classificar(a); L.limite(a, 1); L.limite(a, 0); L.integrar(a, 0.5, 2); }, t);
      for (const x of [0.7, 1.9]) {
        if (!liso(a.f, x)) continue;
        const r = L.derivar(a, x);
        if (!r.ok || Math.abs(r.inclinacao) > 1e6) continue;
        perto(r.inclinacao, derivadaRef(a.f, x), 1e-5, `f′ de ${t} em ${x}`);
        derivadas += 1;
      }
      const P = L.primitiva(a);
      if (P) {
        for (const x of [0.7, 1.9]) if (liso(a.f, x) && liso(P.F, x)) { perto(derivadaRef(P.F, x), a.f(x), 1e-5, `F′ de ${t}`); primitivas += 1; }
      }
    }
    assert.ok(derivadas > 300, `derivadas conferidas: ${derivadas}`);
    assert.ok(primitivas > 20, `primitivas conferidas: ${primitivas}`);
  });
});
