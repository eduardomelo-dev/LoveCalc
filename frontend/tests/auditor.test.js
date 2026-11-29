// Erros que o agente auditor-calculo encontrou em 2026-11-29: cada um vira um teste para não voltar.
import test from "node:test";
import assert from "node:assert/strict";

import { formatNumber, lerNumero, LIMITES, calcularDerivada } from "../js/math.js";
import { autoRange, areasComSinal } from "../js/graph.js";

test("limite removível escreve a e a² por inteiro (a conta mostrada é verdadeira)", () => {
  assert.equal(LIMITES.removivel.formula(1.25), "lim x→1,25 (x² − 1,5625) / (x − 1,25)");
  assert.equal(LIMITES.removivel.calcular(0.123).passos[2], "Simplifique (x − 0,123) e substitua: 0,123 + 0,123 = 0,246.");
  assert.equal(LIMITES.removivel.formula(49.999), "lim x→49,999 (x² − 2.499,900001) / (x − 49,999)");
});

test("formatNumber não mostra 0 para um número que não é 0", () => {
  assert.equal(formatNumber(3e-6, 4), "3 × 10⁻⁶");
  assert.equal(formatNumber(0.004, 2), "4 × 10⁻³");
  assert.equal(formatNumber(0.004, 4), "0,004");
  assert.equal(formatNumber(0, 4), "0");
  assert.equal(formatNumber(-0, 4), "0");
});

test("ponto de milhar é recusado com explicação; decimal com ponto ou vírgula continua valendo", () => {
  assert.match(lerNumero("1.000").erro, /Não use ponto de milhar: escreva 1000/);
  assert.match(lerNumero("−10.000").erro, /escreva -10000/);
  assert.equal(lerNumero("0,001").valor, 0.001);
  assert.equal(lerNumero("0.001").valor, 0.001);
  assert.equal(lerNumero("2.5").valor, 2.5);
  assert.match(lerNumero("2000").erro, /entre −1000 e 1000/);
});

test("derivada do quociente colada no polo não finge conferir", () => {
  assert.ok(Number.isNaN(calcularDerivada("quociente", -1.999999999999).numerica));
  const r = calcularDerivada("quociente", -1.9999);
  assert.ok(Math.abs(r.numerica - r.inclinacao) <= 1e-6 * Math.abs(r.inclinacao));
});

test("gráfico não fica em branco quando todos os valores são gigantes", () => {
  const r = autoRange((x) => x ** 3, 998, 1002, [1e9]);
  for (const v of [r.yMin, r.yMax]) assert.ok(Number.isFinite(v));
  assert.ok(r.yMin < 1e9 && r.yMax > 1e9);
  const vazio = autoRange(() => NaN, 0, 1);
  assert.deepEqual([vazio.yMin, vazio.yMax], [-10, 10]);
});

test("rótulos de área somam a integral também em intervalos longos", () => {
  const z = areasComSinal(Math.cos, -1000, 1000);
  assert.ok(Math.abs(z.positiva.valor + z.negativa.valor - 2 * Math.sin(1000)) < 1e-3);
});

test("escala do gráfico não é dominada por pico perto de assíntota (1/x² com x → 2)", () => {
  const r = autoRange((x) => 1 / x ** 2, -1, 5, [0.25]);
  assert.ok(r.yMax < 50, `yMax = ${r.yMax}`);
  assert.ok(r.yMin < 0.25 && r.yMax > 0.25);
  // crescimento até a borda é a própria curva: não pode ser cortado
  assert.ok(autoRange(Math.exp, 0, 10).yMax > Math.exp(10));
  // pico legítimo no meio (curva em sino) também não
  assert.ok(autoRange((x) => 100 * Math.exp(-x * x), -6, 6).yMax > 100);
});

test("Impeccable 2: multiplicação implícita, divisão por zero e log10 por extenso", async () => {
  const math = await import("mathjs");
  const { criarLivre } = await import("../js/livre.js");
  const L = criarLivre(math);
  for (const [t, x, y] of [["2x(x+1)", 2, 12], ["(x+1)(x−1)", 2, 3], ["3(x+2)", 2, 12], ["x(x−3)", 2, -2], ["2,5(x+1)", 2, 7.5], ["log10(x)", 100, 2], ["log(x)", 100, 2]]) {
    const a = L.analisar(t);
    assert.ok(a.ok, `${t}: ${a.erro}`);
    assert.ok(Math.abs(a.f(x) - y) < 1e-12, `${t} em ${x}`);
  }
  assert.match(L.analisar("x/0").erro, /Divisão por zero/);
  assert.match(L.analisar("(x+1)/(2−2)").erro, /Divisão por zero/);
  assert.equal(L.classificar(L.analisar("√(x − 1)")).nome, "Com raiz");
});
