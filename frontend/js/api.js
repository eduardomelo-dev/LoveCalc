// Chamadas ao back-end (backend/README.md). Se a API não responder, o app volta para as contas de math.js.

export const API = globalThis.LOVECALC_API ?? "http://localhost:3000/api";
const ESPERA_MS = 2000;

async function pedir(caminho, corpo) {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), ESPERA_MS);
  try {
    const r = await fetch(`${API}${caminho}`, {
      method: corpo ? "POST" : "GET",
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: controle.signal,
    });
    const dados = await r.json();
    return { status: r.status, dados };
  } finally {
    clearTimeout(relogio);
  }
}

/** true se GET /api/saude responder { ok: true }. */
export async function apiNoAr() {
  try {
    const r = await pedir("/saude");
    return r.status === 200 && r.dados?.ok === true;
  } catch {
    return false;
  }
}

// O back manda infinito como null; o front trabalha com números.
const num = (v) => (v === null ? NaN : v);
const pontos = (lista) => lista.map((p) => ({ x: p.x, y: num(p.y) }));

/** Erro de conta (422) vira { ok: false, erro }; outros erros sobem e o app usa o math.js. */
function conferir(r) {
  if (r.status === 422) return { ok: false, erro: r.dados.erro };
  if (r.status !== 200) throw new Error(r.dados?.erro ?? `HTTP ${r.status}`);
  return null;
}

/** Mesmo formato das contas locais de cada aba (ver CONTAS_LOCAIS em app.js). */
export const CONTAS_API = {
  async funcoes(tipo, { x }) {
    const r = await pedir("/funcoes/calcular", { tipo, x });
    const erro = conferir(r); if (erro) return erro;
    return { ok: true, y: num(r.dados.y), tabela: pontos(r.dados.tabela) };
  },
  async limites(caso, { a }) {
    const r = await pedir("/limites/calcular", caso === "removivel" ? { caso, a } : { caso });
    const erro = conferir(r); if (erro) return erro;
    const d = r.dados;
    return { ok: true, existe: d.existe, valor: d.valor, esquerda: pontos(d.esquerda), direita: pontos(d.direita), passos: d.passos };
  },
  async derivadas(regra, { x }) {
    const r = await pedir("/derivadas/calcular", { regra, x0: x });
    const erro = conferir(r); if (erro) return erro;
    const { y0, inclinacao, numerica, tangente } = r.dados;
    return { ok: true, y0, inclinacao, numerica, tangente: (t) => tangente.m * t + tangente.b };
  },
  async integrais(tipo, { a, b }) {
    const r = await pedir("/integrais/calcular", { tipo, a, b });
    const erro = conferir(r); if (erro) return erro;
    return { ok: true, valor: r.dados.valor, numerica: r.dados.numerica };
  },
};
