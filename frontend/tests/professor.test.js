// "Como a professora testaria": a lista clássica de Cálculo I, digitada do jeito da lousa
// (sen, tg, ln, x², vírgula decimal), com a resposta do gabarito de cada exercício.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import * as math from "mathjs";

import { criarLivre } from "../js/livre.js";

const L = criarLivre(math);
const ler = (t) => { const a = L.analisar(t); assert.ok(a.ok, `não leu "${t}": ${a.erro}`); return a; };
const igual = (obtido, gabarito, onde, tol = 1e-6) => assert.ok(Math.abs(obtido - gabarito) <= tol * Math.max(1, Math.abs(gabarito)), `${onde}: obtido ${obtido}, gabarito ${gabarito}`);
const E = Math.E, PI = Math.PI;

describe("lista de limites", () => {
  const exercicios = [
    ["(x² − 4)/(x − 2)", 2, 4], ["(x³ − 1)/(x − 1)", 1, 3], ["sen(3x)/x", 0, 3], ["sen(5x)/sen(2x)", 0, 2.5], ["(e^x − 1)/x", 0, 1],
    ["(1 − cos x)/x²", 0, 0.5], ["tg x / x", 0, 1], ["(√(1 + x) − 1)/x", 0, 0.5], ["(√x − 2)/(x − 4)", 4, 0.25], ["ln(1 + x)/x", 0, 1],
    ["(2^x − 1)/x", 0, Math.LN2], ["(x² − 5x + 6)/(x − 3)", 3, 1], ["(x² + 3x + 2)/(x + 1)", -1, 1], ["x·ln|x|", 0, 0], ["(1 + x)^(1/x)", 0, E],
    ["x·sen(1/x)", 0, 0], ["2x + 1", 5, 11], ["x³ − 2x", -2, -4], ["(x⁴ − 16)/(x − 2)", 2, 32], ["sen(x)/(x·cos x)", 0, 1],
  ];
  for (const [t, a, gabarito] of exercicios) {
    test(`lim x→${a} ${t} = ${gabarito}`, () => {
      const r = L.limite(ler(t), a);
      assert.equal(r.existe, true, `${t}: deu "${r.caso}"`);
      igual(r.valor, gabarito, t, 1e-5);
    });
  }
  test("lim x→0 |x|/x não existe (−1 pela esquerda, 1 pela direita)", () => {
    const r = L.limite(ler("|x|/x"), 0);
    assert.equal(r.existe, false); assert.equal(r.L1, -1); assert.equal(r.L2, 1);
  });
  test("lim x→2 1/(x − 2)² = +∞", () => assert.equal(L.limite(ler("1/(x − 2)²"), 2).infinito, 1));
  test("lim x→0 −3/x² = −∞", () => assert.equal(L.limite(ler("−3/x²"), 0).infinito, -1));
  test("lim x→0 1/x não existe (−∞ e +∞)", () => assert.equal(L.limite(ler("1/x"), 0).existe, false));
  test("lim x→0 sen(1/x) não existe (oscila)", () => assert.equal(L.limite(ler("sen(1/x)"), 0).existe, false));
  test("classifica o caso", () => {
    assert.equal(L.limite(ler("(x² − 4)/(x − 2)"), 2).caso, "Removível");
    assert.equal(L.limite(ler("2x + 1"), 5).caso, "Contínua");
  });
});

describe("lista de derivadas", () => {
  const exercicios = [
    // [f, x₀, f′(x₀) do gabarito, regra principal]
    ["3x² − 5x + 2", 2, 7, "Soma"], ["x⁵", 1, 5, "Potência"], ["√x", 4, 0.25, "Raiz"], ["1/x", 2, -0.25, "Quociente"],
    ["sen(x)·cos(x)", 0, 1, "Produto"], ["x²·e^x", 1, 3 * E, "Produto"], ["ln(x² + 1)", 1, 1, "Cadeia"], ["e^(3x)", 0, 3, "Cadeia"],
    ["sen(2x)", PI / 4, 0, "Cadeia"], ["(x + 1)/(x − 1)", 2, -2, "Quociente"], ["tg x", 0, 1, "Trigonométrica"], ["x^x", 1, 1, "Derivação logarítmica"],
    ["cos(x²)", 1, -2 * Math.sin(1), "Cadeia"], ["ln(x)/x", E, 0, "Quociente"], ["(2x + 1)³", 0, 6, "Cadeia"], ["atan(x)", 1, 0.5, "Cadeia"],
    ["5", 3, 0, "Constante"], ["−4x", 7, -4, "Constante vezes função"], ["e^x", 0, 1, "Exponencial"], ["ln x", 2, 0.5, "Logaritmo"],
    ["x³ − 3x", 1, 0, "Diferença"], ["2^x", 0, Math.LN2, "Exponencial"], ["√(x² + 9)", 4, 0.8, "Cadeia"], ["x·sen x", PI, -PI, "Produto"],
  ];
  for (const [t, x0, gabarito, regra] of exercicios) {
    test(`f(x) = ${t}: f′(${Number(x0.toFixed(4))}) = ${Number(gabarito.toFixed(6))} (${regra})`, () => {
      const r = L.derivar(ler(t), x0);
      assert.ok(r.ok, r.erro);
      igual(r.inclinacao, gabarito, `${t} f′`, 1e-9);
      assert.equal(r.regra.nome, regra);
      igual(r.numerica, gabarito, `${t} conferência`, 1e-6);
    });
  }
  test("derivadas escritas como na lousa", () => {
    assert.equal(L.derivar(ler("3x² − 5x + 2"), 0).derivadaTexto, "6x − 5");
    assert.equal(L.derivar(ler("x⁵"), 0).derivadaTexto, "5x⁴");
    assert.equal(L.derivar(ler("x³ − 3x"), 0).derivadaTexto, "3x² − 3");
    assert.equal(L.derivar(ler("sen x"), 0).derivadaTexto, "cos(x)");
  });
  test("pontos onde a derivada não existe", () => {
    assert.match(L.derivar(ler("|x|"), 0).erro, /não é derivável/);
    assert.match(L.derivar(ler("ln x"), 0).erro, /não existe/);
    assert.match(L.derivar(ler("1/(x − 3)"), 3).erro, /não existe/);
  });
});

describe("lista de integrais definidas", () => {
  const exercicios = [
    // [f, a, b, gabarito, primitiva esperada (ou null quando não há regra simples)]
    ["x²", 0, 2, 8 / 3, "x³/3 + C"], ["2x + 1", 1, 3, 10, "x² + x + C"], ["sen x", 0, PI, 2, "−cos(x) + C"], ["cos x", 0, PI / 2, 1, "sen(x) + C"],
    ["1/x", 1, E, 1, null], ["e^x", 0, 1, E - 1, "e^x + C"], ["x·e^x", 0, 1, 1, null], ["3x² + 2x", 0, 1, 2, "x³ + x² + C"], ["x³", -1, 1, 0, "x⁴/4 + C"],
    ["√x", 0, 4, 16 / 3, null], ["1/(1 + x²)", 0, 1, PI / 4, null], ["ln x", 1, 2, 2 * Math.LN2 - 1, null], ["|x − 1|", 0, 2, 1, null],
    ["e^(−x²)", -2, 2, 1.764162781524843, null], ["4", 2, 5, 12, "4x + C"], ["x² − 4x + 3", 0, 3, 0, "x³/3 − 2x² + 3x + C"], ["sen(2x)", 0, PI / 2, 1, null],
    ["x²", 2, 0, -8 / 3, "x³/3 + C"],
  ];
  for (const [t, a, b, gabarito, prim] of exercicios) {
    test(`∫ de ${Number(a.toFixed(3))} a ${Number(b.toFixed(3))} de ${t} dx = ${Number(gabarito.toFixed(6))}`, () => {
      const r = L.integrar(ler(t), a, b);
      assert.ok(r.ok, r.erro);
      igual(r.valor, gabarito, `${t} valor`, 1e-8);
      igual(r.numerica, gabarito, `${t} conferência`, 1e-7);
      if (prim) assert.equal(r.primitiva?.texto, prim);
      if (r.primitiva) assert.match(r.primitiva.texto, / \+ C$/);
    });
  }
  test("integral imprópria não é calculada como se fosse comum", () => {
    assert.equal(L.integrar(ler("1/x²"), -1, 1).ok, false);
    assert.equal(L.integrar(ler("1/(x − 2)"), 0, 3).ok, false);
  });
});

describe("tipos de função que a professora pode pedir", () => {
  const exercicios = [
    ["2x + 3", "afim", 1, 5], ["x² − 5x + 6", "quadratica", 2, 0], ["3", "constante", 9, 3], ["2^x", "exponencial", 10, 1024], ["log(x)", "logaritmica", 100, 2],
    ["sen x", "trigonometrica", PI / 2, 1], ["|x|", "modular", -7, 7], ["1/x", "racional", 4, 0.25], ["√(x − 1)", "irracional", 10, 3], ["x³ − x", "polinomial", 2, 6],
  ];
  for (const [t, tipo, x, y] of exercicios) {
    test(`${t}: ${tipo}, f(${Number(x.toFixed(4))}) = ${y}`, () => {
      const a = ler(t);
      assert.equal(L.classificar(a).tipo, tipo);
      igual(a.f(x), y, t, 1e-12);
    });
  }
  test("funções grandes e em outras formas são reconhecidas pelo tipo", () => {
    const casos = [
      ["40 + 3x", "afim"], ["−0,04(x − 50)² + 100", "quadratica"], ["3(x − 2)² + 5", "quadratica"], ["(2x + 1)(x − 3)", "quadratica"],
      ["100 − 2|x − 50|", "modular"], ["2|x − 3| + 1", "modular"], ["|x² − 4|", "modular"], ["100(1 − e^(−0,12x))", "exponencial"],
      ["5·2^(x − 1) + 3", "exponencial"], ["0,5^x", "exponencial"], ["x^5 − 3x^4 + 2x^2 − 7", "polinomial"], ["7", "constante"],
    ];
    for (const [t, tipo] of casos) assert.deepEqual(L.classificar(ler(t)).tipos, [tipo], t);
    assert.deepEqual(L.classificar(ler("e^x·sen(x)")).tipos, ["exponencial", "trigonometrica"]);
  });
  test("modular 2|x − 3| − 4 resolvida à mão: bico, imagem, raízes, derivada, limite e integral", () => {
    const a = ler("2|x − 3| − 4"), c = L.classificar(a);
    assert.equal(c.tipo, "modular");
    assert.deepEqual(c.marcas.map((m) => [m.x, m.y]), [[3, -4]]);
    assert.match(c.explicacao, /Bico em \(3; −4\).*Abre para cima: mínimo −4, imagem \[−4, \+∞\)/);
    for (const [x, y] of [[0, 2], [5, 0], [1, 0], [-2, 6], [3, -4]]) assert.equal(a.f(x), y);
    assert.equal(L.derivar(a, 5).inclinacao, 2);
    assert.equal(L.derivar(a, 1).inclinacao, -2);
    assert.equal(L.derivar(a, 5).porPartes, "−2 se x < 3; 2 se x > 3; não existe em x = 3");
    assert.equal(L.derivar(a, 3).ok, false);
    const lim = L.limite(a, 3); assert.equal(lim.caso, "Contínua"); assert.equal(lim.valor, -4);
    igual(L.integrar(a, 0, 6).valor, -6, "∫₀⁶", 1e-9);
  });
  test("outras modulares", () => {
    assert.match(L.classificar(ler("−|x + 1| + 5")).explicacao, /Bico em \(−1; 5\).*Abre para baixo: máximo 5, imagem \(−∞, 5\]/);
    assert.match(L.classificar(ler("100 − 2|x − 50|")).explicacao, /Bico em \(50; 100\)/);
    assert.match(L.classificar(ler("|x − 1| + |x + 1|")).explicacao, /Bicos em x = −1 e x = 1/);
    assert.equal(L.derivar(ler("|x − 1| + |x + 1|"), 0).porPartes, "−2 se x < −1; 0 se −1 < x < 1; 2 se x > 1; não existe em x = −1 e x = 1");
    assert.equal(L.derivar(ler("|x² − 4|"), 3).porPartes, null);
  });
  test("vértice da parábola x² − 5x + 6", () => {
    const c = L.classificar(ler("x² − 5x + 6"));
    igual(c.marcas[0].x, 2.5, "xv"); igual(c.marcas[0].y, -0.25, "yv");
  });
  test("fora do domínio: ln x em x = 0 e √(x − 1) em x = 0 não existem", () => {
    assert.ok(Number.isNaN(ler("ln x").f(0)) || !Number.isFinite(ler("ln x").f(0)));
    assert.ok(Number.isNaN(ler("√(x − 1)").f(0)));
  });
});
