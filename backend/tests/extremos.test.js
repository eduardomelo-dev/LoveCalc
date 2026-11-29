// Bateria de casos extremos: valores gigantes, minúsculos, zero, −0, perto da divisão por zero
// e intervalos invertidos. Confere, em cada rota, que a API responde, não devolve NaN e bate com math.js.
import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { usarServidor } from "./servidor.js";
import * as M from "../../frontend/js/math.js";

const api = usarServidor();
const VALORES = [
  -1000, -999.999, -500, -100, -50.5, -10, -2.0001, -2, -1.9999, -1, -0.5, -1e-3, -1e-9, -0, 0,
  1e-9, 1e-6, 0.001, 0.1, 0.5, 1, 2, Math.PI, 7, 10, 33.33, 50, 99.99, 100, 500, 999.999, 1000,
];
const INTERVALOS = [
  [0, 1], [-1, 1], [1, -1], [0, 0], [1e-9, 2e-9], [-1e-9, 1e-9], [0, 1000], [-1000, 0], [-1000, 1000],
  [1000, -1000], [999, 1000], [-50, 50], [3.3, 3.3000001], [-7, 7], [100, 10],
];

// mesma tolerância relativa que a API usa ao arredondar (10 casas)
function igual(api, local, onde) {
  if (local === null || Number.isNaN(local)) return assert.equal(api, null, onde);
  if (!Number.isFinite(local)) return assert.equal(api, null, onde);
  const tol = 1e-9 * Math.max(1, Math.abs(local));
  assert.ok(Math.abs(api - local) <= tol, `${onde}: api=${api} local=${local}`);
}
const semNaN = (obj, onde) => {
  const texto = JSON.stringify(obj);
  assert.ok(!/NaN|Infinity/.test(texto), `${onde}: resposta com NaN/Infinity`);
};

describe("extremos: funções (5 tipos × 32 valores)", () => {
  for (const tipo of Object.keys(M.FUNCOES)) {
    test(tipo, async () => {
      for (const x of VALORES) {
        const r = await api.post("/api/funcoes/calcular", { tipo, x });
        assert.equal(r.status, 200, `${tipo} x=${x}`);
        semNaN(r.corpo, `${tipo} x=${x}`);
        igual(r.corpo.y, M.calculateFunction(tipo, x), `${tipo} x=${x}`);
        assert.equal(r.corpo.tabela.length, 5);
      }
    });
  }
});

describe("extremos: limite removível (32 valores de a)", () => {
  test("valor = 2a e aproximações coerentes", async () => {
    for (const a of VALORES) {
      const r = await api.post("/api/limites/calcular", { caso: "removivel", a });
      assert.equal(r.status, 200, `a=${a}`);
      semNaN(r.corpo, `a=${a}`);
      igual(r.corpo.valor, 2 * a, `a=${a}`);
      // as aproximações chegam perto de 2a (erro de arredondamento cresce com |a|)
      const ultimo = r.corpo.esquerda.at(-1).y;
      assert.ok(Math.abs(ultimo - 2 * a) < 0.01, `a=${a}: esquerda termina em ${ultimo}`);
    }
  });
});

describe("extremos: derivadas (6 regras × 32 valores)", () => {
  for (const regra of Object.keys(M.DERIVADAS)) {
    test(regra, async () => {
      for (const x0 of VALORES) {
        const r = await api.post("/api/derivadas/calcular", { regra, x0 });
        const local = M.calcularDerivada(regra, x0);
        if (!local.ok) {
          assert.equal(r.status, 422, `${regra} x0=${x0} devia ser 422`);
          continue;
        }
        assert.equal(r.status, 200, `${regra} x0=${x0}`);
        semNaN(r.corpo, `${regra} x0=${x0}`);
        igual(r.corpo.inclinacao, local.inclinacao, `${regra} x0=${x0} inclinação`);
        igual(r.corpo.y0, local.y0, `${regra} x0=${x0} y0`);
      }
    });
  }
});

describe("extremos: integrais (6 tipos × 15 intervalos)", () => {
  for (const tipo of Object.keys(M.INTEGRAIS)) {
    test(tipo, async () => {
      for (const [a, b] of INTERVALOS) {
        const r = await api.post("/api/integrais/calcular", { tipo, a, b });
        assert.equal(r.status, 200, `${tipo} [${a}, ${b}]`);
        semNaN(r.corpo, `${tipo} [${a}, ${b}]`);
        igual(r.corpo.valor, M.calcularIntegral(tipo, a, b).valor, `${tipo} [${a}, ${b}]`);
        // inverter os limites troca o sinal
        const inv = await api.post("/api/integrais/calcular", { tipo, a: b, b: a });
        igual(inv.corpo.valor, -r.corpo.valor, `${tipo} invertido`);
      }
    });
  }
});

describe("extremos: a conferência numérica acompanha o valor exato", () => {
  const perto = (a, b, tol, onde) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${onde}: ${a} ≉ ${b}`);

  test("quociente colado em x = −2 (a diferença central não pula o polo)", async () => {
    for (const x0 of [-2.1, -2.0001, -2.00001, -1.99999, -1.9999, -1.9]) {
      const r = await api.post("/api/derivadas/calcular", { regra: "quociente", x0 });
      assert.equal(r.status, 200, `x0=${x0}`);
      perto(r.corpo.numerica, r.corpo.inclinacao, 1e-4, `x0=${x0}`);
    }
  });

  test("Simpson em intervalos longos (cos e exponencial até ±1000)", async () => {
    const casos = [["trigonometrica", 0, 1000], ["trigonometrica", -1000, 1000], ["trigonometrica", -50, 50], ["exponencial", -1000, 1000], ["definida", 0, 1000]];
    for (const [tipo, a, b] of casos) {
      const r = await api.post("/api/integrais/calcular", { tipo, a, b });
      perto(r.corpo.numerica, r.corpo.valor, 1e-6, `${tipo} [${a}, ${b}]`);
    }
  });

  test("limite removível com a negativo escreve o sinal certo", async () => {
    const r = await api.post("/api/limites/calcular", { caso: "removivel", a: -3 });
    assert.equal(r.corpo.formula, "lim x→−3 (x² − 9) / (x + 3)");
    assert.equal(r.corpo.passos[2], "Simplifique (x + 3) e substitua: −3 + (−3) = −6.");
  });
});
