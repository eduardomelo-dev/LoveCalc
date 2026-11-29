// Tela da calculadora (o único arquivo que mexe no DOM).
// Fluxo: o usuário digita a f(x) e os valores → calcular() valida os campos → fazerConta() faz a conta
// (livre.js para a função digitada; API ou math.js para as funções prontas de reserva) → o módulo da aba
// (MODULOS / TELAS_LIVRES) transforma o resultado no que aparece na tela: visor, passos, dados, tabela,
// gráfico e legenda → animarGrafico() desenha com graph.js. Mapa completo em docs/ARQUITETURA.md.
import {
  FUNCOES, calculateFunction, tabelaFuncao, LIMITES, DERIVADAS, calcularDerivada, INTEGRAIS, calcularIntegral, lerNumero, formatNumber,
} from "./math.js";
import { drawGraph, autoRange } from "./graph.js";
import { CursorOrchestra, animacoesLigadas, definirAnimacoes } from "./cursor-orchestra.js";
import { DICAS } from "./dicas.js";
import { apiNoAr, CONTAS_API } from "./api.js";
import { criarLivre } from "./livre.js";

const $ = (s) => document.querySelector(s);
const fmt = formatNumber;

// ───────── zonas que cada função mostra no gráfico (além da curva, do ponto e das guias até os eixos)
/** Zonas extras do gráfico de cada função pronta (vértice, assíntota, triângulo da inclinação). */
const ZONAS_FUNCAO = {
  linear: (x, y) => ({ inclinacao: { x0: x, y0: y, m: 3 } }),
  quadratic: () => ({ marcas: [{ x: 50, y: 100, rotulo: "vértice (50; 100)" }] }),
  absolute: () => ({ marcas: [{ x: 50, y: 100, rotulo: "bico (50; 100)" }] }),
  exponential: () => ({ assintotasH: [{ y: 100, rotulo: "y = 100 (nunca chega)" }] }),
};
/** Itens extras da legenda das funções prontas. */
const LEGENDA_FUNCAO = {
  linear: [["tangente", "anda 1, sobe 3"]],
  exponential: [["tangente", "assíntota y = 100"]],
};

// legenda das áreas; com a > b a integral troca de sinal (∫ de a a b = −∫ de b a a)
const LEGENDA_AREA = (a, b) => (b < a
  ? [["area", "acima do eixo"], ["areaNeg", "abaixo do eixo (a > b: os sinais se invertem)"]]
  : [["area", "área acima do eixo (+)"], ["areaNeg", "área abaixo do eixo (−)"]]);

// ───────── cada aba: opções, campos e a conta (tudo o que aparece na tela sai daqui)
/**
 * Uma entrada por aba. Cada módulo tem título, descrição, opções, `campos(opcao)` (o que pedir ao usuário)
 * e `calcular(opcao, valores, conta)`, que devolve o objeto que a tela mostra (ver docs/ARQUITETURA.md).
 * Com o math.js carregado, as opções viram só "Função livre" (veja o laço no fim de TELAS_LIVRES).
 */
const MODULOS = {
  funcoes: {
    titulo: "Funções", descricao: "Escolha o tipo, informe x e veja a saída, a tabela e o gráfico.", legenda: "Tipo de função",
    opcoes: Object.entries(FUNCOES).map(([id, f]) => ({ id, nome: f.nome, sub: f.formula })),
    campos: () => [{ id: "x", rotulo: "Valor de x", nome: "o valor de x", padrao: "10", min: -1000, max: 1000 }],
    calcular(id, v, conta) {
      const F = FUNCOES[id], x = v.x, y = conta.y;
      const r = F.intervalo, range = { ...r, xMin: Math.min(r.xMin, x - 2), xMax: Math.max(r.xMax, x + 2) };
      // y gigante (ex.: exponencial em x = −1000): janela em volta do ponto, senão ele fica fora do gráfico
      Object.assign(range, Math.abs(y) < 1e6 ? autoRange(F.f, range.xMin, range.xMax, [y, r.yMin, r.yMax]) : autoRange(F.f, x - 2, x + 2, [y]));
      return {
        expressao: `${F.letra}(${fmt(x)})`, valor: fmt(y, 4), numero: y, nota: F.explica(x),
        passos: [`Fórmula: ${F.formula}.`, `Substitua x por ${fmt(x)}.`, `Resultado: ${F.letra}(${fmt(x)}) = ${fmt(y, 4)}.`],
        dados: [["Domínio", F.dominio, true], ["Imagem", F.imagem, true]],
        tabela: { titulo: "Entradas e saídas", cols: ["x", `${F.letra}(x)`], linhas: conta.tabela.map((p) => [fmt(p.x), fmt(p.y, 2)]), atual: 2 },
        grafico: { f: F.f, range, points: [{ x, y }], guias: true, ...ZONAS_FUNCAO[id]?.(x, y) }, arrastar: { campos: ["x"], alvo: "ponto" },
        legenda: [["curva", F.formula], ["ponto", `(${fmt(x)}; ${fmt(y, 2)})`], ...(LEGENDA_FUNCAO[id] ?? [])],
      };
    },
  },
  limites: {
    titulo: "Limites", descricao: "Veja para onde a função vai quando x se aproxima de um valor.", legenda: "Caso",
    opcoes: Object.entries(LIMITES).map(([id, l]) => ({ id, nome: l.nome, sub: l.formula(5) })),
    campos: (id) => (LIMITES[id].pedeA ? [{ id: "a", rotulo: "x tende a (a)", nome: "o valor de a", padrao: "5", min: -1000, max: 1000 }] : []),
    calcular(id, v, r) {
      const L = LIMITES[id], a = v.a ?? 5;
      const lado = (pts, nome) => pts.map((p) => [fmt(p.x, 4), fmt(p.y, 4), nome]);
      const linhas = [...lado(r.esquerda, id === "infinito" ? "x → ∞" : "esquerda"), ...lado(r.direita, "direita")];
      let grafico, legenda;
      if (id === "removivel") {
        const f = (x) => (x * x - a * a) / (x - a);
        grafico = { f, range: autoRange((x) => x + a, a - 6, a + 6), holes: [{ x: a, y: 2 * a }],
          limite: { a, existe: true, L: 2 * a, esquerda: r.esquerda.at(-1).y, direita: r.direita.at(-1).y, rotulo: `L = ${fmt(2 * a)}` } };
        legenda = [["curva", "f(x)"], ["buraco", `buraco: f(${fmt(a)}) não existe`], ["esquerda", "pela esquerda"], ["direita", "pela direita"]];
      } else if (id === "lateral") {
        grafico = { f: (x) => Math.abs(x) / x, range: { xMin: -4, xMax: 4, yMin: -2, yMax: 2 }, holes: [{ x: 0, y: -1 }, { x: 0, y: 1 }],
          limite: { a: 0, existe: false, esquerda: -1, direita: 1, rotulo: "−1 ≠ 1: o limite não existe" } };
        legenda = [["curva", "|x| / x"], ["esquerda", "pela esquerda: −1"], ["direita", "pela direita: 1"]];
      } else {
        const f = (x) => (3 * x * x + 1) / (x * x + 2);
        grafico = { f, range: { xMin: 0, xMax: 20, yMin: 0, yMax: 3.6 }, assintotasH: [{ y: 3, rotulo: "y = 3 quando x → ∞" }] };
        legenda = [["curva", "f(x)"], ["tangente", "assíntota y = 3"]];
      }
      return {
        expressao: L.formula(a), valor: r.existe ? fmt(r.valor, 4) : "não existe", numero: r.existe ? r.valor : null, texto: !r.existe,
        nota: r.existe ? "O limite existe: os valores da tabela se aproximam dele." : "Pela esquerda e pela direita a função vai para valores diferentes.",
        passos: r.passos,
        dados: id === "infinito" ? [["Comportamento", "f(x) → 3 quando x → ∞"]] : [["Limites laterais", r.existe ? `${fmt(r.valor, 4)} e ${fmt(r.valor, 4)}` : "−1 e 1"], [`f(${fmt(r.esquerda.at(-1).x, 4)})`, fmt(r.esquerda.at(-1).y, 4)], [`f(${fmt(r.direita.at(-1).x, 4)})`, fmt(r.direita.at(-1).y, 4)]],
        tabela: { titulo: "Aproximação numérica", cols: ["x", "f(x)", "lado"], linhas },
        grafico, legenda,
        cena: id === "infinito" ? { tipo: "infinito", f: grafico.f, de: 0.5, ate: 19.5 } : { tipo: "aproximar", f: grafico.f, alvo: id === "removivel" ? a : 0, de: id === "removivel" ? 4.5 : 3.6 },
        arrastar: id === "removivel" ? { campos: ["a"], alvo: "buraco" } : null,
      };
    },
  },
  derivadas: {
    titulo: "Derivadas", descricao: "Escolha a regra e um ponto: a derivada é a inclinação da reta tangente.", legenda: "Regra de derivação",
    opcoes: Object.entries(DERIVADAS).map(([id, d]) => ({ id, nome: d.nome, sub: d.fTexto })),
    campos: () => [{ id: "x", rotulo: "Ponto x₀", nome: "o ponto x₀", padrao: "1", min: -1000, max: 1000 }],
    calcular(id, v, r) {
      const D = DERIVADAS[id], x0 = v.x;
      if (!r.ok) return { erro: r.erro, expressao: `f′(${fmt(x0)})`, grafico: { f: D.f, range: { xMin: x0 - 6, xMax: x0 + 6, yMin: -30, yMax: 30 }, assintotasV: [{ x: D.polo, rotulo: `x = ${fmt(D.polo)}: não existe` }] }, legenda: [["curva", D.fTexto], ["tangente", `assíntota x = ${fmt(D.polo)}`]] };
      return {
        expressao: `f′(${fmt(x0)})`, valor: fmt(r.inclinacao, 4), numero: r.inclinacao, nota: `Regra: ${D.regra}`,
        passos: [`${D.fTexto}.`, `Aplique a regra: ${D.regra}.`, `${D.dfTexto}.`, `Em x₀ = ${fmt(x0)}: f′ = ${fmt(r.inclinacao, 4)}.`],
        dados: [["f(x₀)", fmt(r.y0, 4)], ["f′(x₀)", fmt(r.inclinacao, 4)], ["Conferência numérica", Number.isFinite(r.numerica) ? fmt(r.numerica, 4) : "sem precisão colada no polo"], ["Reta tangente", `y = ${fmt(r.y0, 4)} ${r.inclinacao < 0 ? "−" : "+"} ${fmt(Math.abs(r.inclinacao), 4)}(x ${x0 < 0 ? "+" : "−"} ${fmt(Math.abs(x0), 4)})`, true]],
        // janela local (x₀ ± 2) para a inclinação aparecer como é; o triângulo mostra Δx = 1 e Δy = f′(x₀)
        grafico: { f: D.f, range: autoRange(D.f, x0 - 2, x0 + 2, [r.y0, r.y0 + r.inclinacao]), tangent: r.tangente, points: [{ x: x0, y: r.y0 }],
          inclinacao: { x0, y0: r.y0, m: r.inclinacao }, assintotasV: D.polo === undefined ? [] : [{ x: D.polo, rotulo: `x = ${fmt(D.polo)}` }] },
        cena: { tipo: "secante", f: D.f, x0, inclinacao: r.inclinacao }, arrastar: { campos: ["x"], alvo: "ponto" },
        legenda: [["curva", D.fTexto], ["tangente", `reta tangente (inclinação ${fmt(r.inclinacao, 2)})`], ["ponto", `x₀ = ${fmt(x0)}`]],
      };
    },
  },
  integrais: {
    titulo: "Integrais", descricao: "Escolha a regra e os limites a e b: a integral é a área acumulada.", legenda: "Regra de integração",
    opcoes: Object.entries(INTEGRAIS).map(([id, i]) => ({ id, nome: i.nome, sub: i.integral })),
    campos: (id) => [
      { id: "a", rotulo: "De a", nome: "o início a", padrao: String(INTEGRAIS[id].a).replace(".", ","), min: -1000, max: 1000 },
      { id: "b", rotulo: "Até b", nome: "o fim b", padrao: String(INTEGRAIS[id].b).replace(".", ","), min: -1000, max: 1000 },
    ],
    calcular(id, v, r) {
      const I = INTEGRAIS[id], { a, b } = v;
      const lo = Math.min(a, b), hi = Math.max(a, b), m = Math.max(1, (hi - lo) * 0.2);
      const definida = id === "definida", avaliada = I.integral.replace("∫ ", `∫ de ${fmt(a)} a ${fmt(b)} de `);
      // indefinida: a resposta é a primitiva; o valor de a até b fica como exemplo numérico
      const topo = definida
        ? { expressao: avaliada, valor: fmt(r.valor, 4), numero: r.valor, nota: `Primitiva: F(x) = ${I.primitiva}` }
        : { expressao: I.integral, valor: I.primitiva, numero: null, texto: true, nota: `De ${fmt(a)} até ${fmt(b)}: ${avaliada} = ${fmt(r.valor, 4)}` };
      return {
        ...topo,
        passos: [`Primitiva: F(x) = ${I.primitiva}.`, I.regra, `F(${fmt(b)}) − F(${fmt(a)}) = ${fmt(I.F(b), 4)} − ${I.F(a) < 0 ? `(${fmt(I.F(a), 4)})` : fmt(I.F(a), 4)} = ${fmt(r.valor, 4)}.`],
        dados: [["F(b)", fmt(I.F(b), 4)], ["F(a)", fmt(I.F(a), 4)], ...(definida ? [] : [[`Valor de ${fmt(a)} a ${fmt(b)}`, fmt(r.valor, 4)]]), ["Conferência (Simpson)", fmt(r.numerica, 4)]],
        grafico: { f: I.f, range: autoRange(I.f, lo - m, hi + m, [0]), area: { a, b, rotulos: true } },
        cena: { tipo: "riemann", f: I.f, a: lo, b: hi, exato: b < a ? -r.valor : r.valor }, arrastar: { campos: ["a", "b"], alvo: "bordas" },
        legenda: [["curva", I.integral.replace("∫ ", "").replace(" dx", "")], ...LEGENDA_AREA(a, b)],
      };
    },
  },
};

// ───────── função livre: a pessoa digita f(x); o livre.js identifica o tipo e a regra (conta sempre no navegador)
/** Leitor da função digitada (livre.js), ou null se o math.js não carregou (aí ficam as funções prontas). */
const LIVRE = globalThis.math ? criarLivre(globalThis.math) : null;
const AJUDA_LIVRE = "Como na lousa: 2x(x + 1), sen(2x), |x − 1|";
// botões que inserem o símbolo onde está o cursor (² e √ são difíceis de digitar no notebook)
const SIMBOLOS = [["x²", "x²"], ["xⁿ", "^"], ["√", "√("], ["| |", "|"], ["sen", "sen("], ["ln", "ln("], ["eˣ", "e^("]];
/** Campo de texto da função f(x), com o exemplo que aparece ao abrir a aba. */
const campoFx = (padrao) => ({ id: "fx", tipo: "texto", rotulo: "f(x) =", nome: "a função", padrao });
/** Campos de cada aba no modo função livre: a f(x) e os números (x, a, x₀ ou a e b). */
const CAMPOS_LIVRES = {
  funcoes: [campoFx("x^2 − 4x + 3"), { id: "x", rotulo: "Valor de x", nome: "o valor de x", padrao: "1", min: -1000, max: 1000 }],
  limites: [campoFx("sen(x)/x"), { id: "a", rotulo: "x tende a (a)", nome: "o valor de a", padrao: "0", min: -1000, max: 1000 }],
  derivadas: [campoFx("x²·sen(x)"), { id: "x", rotulo: "Ponto x₀", nome: "o ponto x₀", padrao: "1", min: -1000, max: 1000 }],
  integrais: [campoFx("3x² − 2x + 1"), { id: "a", rotulo: "De a", nome: "o início a", padrao: "0", min: -1000, max: 1000 }, { id: "b", rotulo: "Até b", nome: "o fim b", padrao: "2", min: -1000, max: 1000 }],
};
/** Contas da função livre por aba (sempre no navegador). */
const CONTAS_LIVRES = {
  funcoes: (v) => ({ ok: true, y: v.fx.f(v.x), tabela: [-2, -1, 0, 1, 2].map((k) => ({ x: v.x + k, y: v.fx.f(v.x + k) })), tipo: LIVRE.classificar(v.fx) }),
  limites: (v) => LIVRE.limite(v.fx, v.a),
  derivadas: (v) => LIVRE.derivar(v.fx, v.x),
  integrais: (v) => LIVRE.integrar(v.fx, v.a, v.b),
};
/** Número formatado, ou "não existe" quando a conta não dá um número real. */
const valorOu = (y, casas = 4) => (Number.isFinite(y) ? fmt(y, casas) : "não existe");
/** Para cada aba, transforma a conta da função livre no que a tela mostra (mesmo formato de MODULOS.calcular). */
const TELAS_LIVRES = {
  funcoes(v, c) {
    const A = v.fx, x = v.x, y = c.y, t = c.tipo;
    // janela em volta do ponto que também mostra o vértice ou o bico (se houver)
    const xs = [x, ...(t.marcas ?? []).map((m) => m.x)].filter(Number.isFinite), lo = Math.min(...xs), hi = Math.max(...xs);
    const range = autoRange(A.f, lo - 3, hi + 3, [...(Number.isFinite(y) ? [y] : []), ...(t.marcas ?? []).map((m) => m.y)]);
    const base = {
      passos: [`f(x) = ${A.texto}.`, `Tipo identificado: ${t.nome}.`, `Substitua x por ${fmt(x)}: f(${fmt(x)}) = ${valorOu(y)}.`],
      dados: [["Tipo identificado", t.nome], ["Expressão lida", A.texto, true]],
      tabela: { titulo: "Entradas e saídas", cols: ["x", "f(x)"], linhas: c.tabela.map((p) => [fmt(p.x), valorOu(p.y, 2)]), atual: 2 },
      legenda: [["curva", `f(x) = ${A.texto}`]],
    };
    if (!Number.isFinite(y)) return { ...base, erro: `f(${fmt(x)}) não existe: x = ${fmt(x)} está fora do domínio desta função.`, expressao: `f(${fmt(x)})`, grafico: { f: A.f, range, marcas: t.marcas ?? [] } };
    return {
      ...base, expressao: `f(${fmt(x)})`, valor: fmt(y, 4), numero: y, nota: t.explicacao,
      grafico: { f: A.f, range, points: [{ x, y }], guias: true, marcas: t.marcas ?? [] }, arrastar: { campos: ["x"], alvo: "ponto" },
      legenda: [...base.legenda, ["ponto", `(${fmt(x)}; ${fmt(y, 2)})`]],
    };
  },
  limites(v, r) {
    const A = v.fx, a = v.a, infinito = r.infinito ? (r.infinito > 0 ? "+∞" : "−∞") : null;
    const buraco = r.existe && !Number.isFinite(r.fa);
    const limite = r.existe
      ? { a, existe: true, L: r.valor, esquerda: r.esquerda[2].y, direita: r.direita[2].y, rotulo: `L = ${fmt(r.valor)}` }
      : r.L1 != null && r.L2 != null ? { a, existe: false, esquerda: r.L1, direita: r.L2, rotulo: `${fmt(r.L1)} ≠ ${fmt(r.L2)}: não existe` } : null;
    return {
      expressao: `lim x→${fmt(a)} ${A.texto}`, valor: r.existe ? fmt(r.valor, 4) : infinito ?? "não existe", numero: r.existe ? r.valor : null, texto: !r.existe,
      nota: `Caso identificado: ${r.caso}.`, passos: r.passos,
      dados: [["Caso", r.caso], [`f(${fmt(a)})`, valorOu(r.fa)]],
      tabela: { titulo: "Aproximação pelos dois lados", cols: ["h", "f(a − h)", "f(a + h)"], linhas: r.esquerda.map((p, i) => [fmt(Math.abs(p.x - a), 4), valorOu(p.y), valorOu(r.direita[i].y)]), atual: 2 },
      grafico: { f: A.f, range: autoRange(A.f, a - 3, a + 3, r.existe ? [r.valor] : []), holes: buraco ? [{ x: a, y: r.valor }] : [], limite,
        assintotasV: infinito || (r.L1 == null && !r.existe) ? [{ x: a, rotulo: `x = ${fmt(a)}` }] : [] },
      cena: { tipo: "aproximar", f: A.f, alvo: a, de: 2.5 }, arrastar: buraco ? { campos: ["a"], alvo: "buraco" } : null,
      legenda: [["curva", `f(x) = ${A.texto}`], ["esquerda", "pela esquerda"], ["direita", "pela direita"], ...(buraco ? [["buraco", `f(${fmt(a)}) não existe`]] : [])],
    };
  },
  derivadas(v, r) {
    const A = v.fx, x0 = v.x;
    const marcasDer = LIVRE.classificar(A).tipo === "modular" ? LIVRE.classificar(A).marcas ?? [] : [];
    if (!r.ok) return { erro: r.erro, expressao: `f′(${fmt(x0)})`, passos: [`f(x) = ${A.texto}.`, r.erro], grafico: { f: A.f, range: autoRange(A.f, x0 - 3, x0 + 3), marcas: marcasDer }, legenda: [["curva", `f(x) = ${A.texto}`]] };
    return {
      expressao: `f′(${fmt(x0)})`, valor: fmt(r.inclinacao, 4), numero: r.inclinacao, nota: `Regra principal: ${r.regra.nome} · ${r.regra.formula}`,
      passos: [`f(x) = ${A.texto}.`, `A última operação da expressão pede a regra ${r.regra.nome.toLowerCase()}: ${r.regra.formula}.`,
        ...(r.regras.length > 1 ? [`Regras usadas no caminho: ${r.regras.join(", ")}.`] : []), `f′(x) = ${r.derivadaTexto}.`,
        ...(r.porPartes ? [`Por partes, como na lousa: f′(x) = ${r.porPartes}.`] : []), `Em x₀ = ${fmt(x0)}: f′(${fmt(x0)}) = ${fmt(r.inclinacao, 4)}.`],
      dados: [["Regra principal", r.regra.nome], ...(r.porPartes ? [["f′ por partes", r.porPartes, true]] : []), ["f(x₀)", fmt(r.y0, 4)], ["f′(x₀)", fmt(r.inclinacao, 4)], ["Conferência numérica", fmt(r.numerica, 4)]],
      grafico: { f: A.f, range: autoRange(A.f, x0 - 2, x0 + 2, [r.y0, r.y0 + r.inclinacao]), tangent: r.tangente, points: [{ x: x0, y: r.y0 }], inclinacao: { x0, y0: r.y0, m: r.inclinacao }, marcas: marcasDer },
      cena: { tipo: "secante", f: A.f, x0, inclinacao: r.inclinacao }, arrastar: { campos: ["x"], alvo: "ponto" },
      legenda: [["curva", `f(x) = ${A.texto}`], ["secante", "secante (na animação)"], ["tangente", `reta tangente (inclinação ${fmt(r.inclinacao, 2)})`], ["ponto", `x₀ = ${fmt(x0)}`]],
    };
  },
  integrais(v, r) {
    const A = v.fx, { a, b } = v, P = r.primitiva, lo = Math.min(a, b), hi = Math.max(a, b), m = Math.max(1, (hi - lo) * 0.2);
    const expressao = `∫ de ${fmt(a)} a ${fmt(b)} de ${A.texto} dx`;
    const grafico = { f: A.f, range: autoRange(A.f, lo - m, hi + m, [0]), area: r.ok ? { a, b, rotulos: true } : undefined };
    if (!r.ok) return { erro: r.erro, expressao, passos: [`f(x) = ${A.texto}.`, r.erro], grafico, legenda: [["curva", `f(x) = ${A.texto}`]] };
    return {
      expressao, valor: fmt(r.valor, 4), numero: r.valor,
      nota: P ? `Primitiva: F(x) = ${P.texto}` : "Sem primitiva por regra simples: o valor vem da regra de Simpson.",
      passos: [`f(x) = ${A.texto}.`,
        P ? `Regras: ${P.regras.join("; ")}.` : "Nenhuma regra simples dá a primitiva desta função (ex.: e^(−x²)); calculamos a área numericamente.",
        ...(P ? [`F(x) = ${P.texto} (conferida: derivando F volta f).`, `F(${fmt(b)}) − F(${fmt(a)}) = ${fmt(P.F(b), 4)} − ${P.F(a) < 0 ? `(${fmt(P.F(a), 4)})` : fmt(P.F(a), 4)} = ${fmt(r.valor, 4)}.`] : [`Simpson: ${fmt(r.numerica, 4)}.`])],
      dados: [["Primitiva", P ? P.texto : "sem regra simples", true], ["Conferência (Simpson)", fmt(r.numerica, 4)]],
      grafico, cena: { tipo: "riemann", f: A.f, a: lo, b: hi, exato: b < a ? -r.valor : r.valor }, arrastar: { campos: ["a", "b"], alvo: "bordas" },
      legenda: [["curva", `f(x) = ${A.texto}`], ...LEGENDA_AREA(a, b)],
    };
  },
};
// cada aba ganha a opção "Função livre" no fim da lista
// o que cada aba faz com a função digitada
const DESCRICOES_LIVRES = {
  funcoes: "Digite uma função de x e um valor: a calculadora diz o tipo da função e calcula f(x).",
  limites: "Digite uma função e o valor de a: a calculadora diz o tipo, o caso e o limite.",
  derivadas: "Digite uma função e o ponto x₀: a calculadora diz o tipo, a regra e a derivada.",
  integrais: "Digite uma função e os limites a e b: a calculadora diz o tipo, a regra e a integral.",
};
// exemplos clássicos de cada assunto (um clique enche o campo f(x)); o texto diz o que o exemplo mostra
const EXEMPLOS = {
  limites: [["sen(x)/x", "removível, a = 0"], ["(x² − 9)/(x − 3)", "fatorar, a = 3"], ["|x|/x", "laterais diferentes"], ["1/x²", "vai a +∞"], ["(1 − cos(x))/x²", "limite notável"], ["(e^x − 1)/x", "limite notável"]],
  derivadas: [["3x² − 5x + 2", "potência e soma"], ["x²·sen(x)", "regra do produto"], ["sen(x)/x", "regra do quociente"], ["e^(3x)", "regra da cadeia"], ["ln(x² + 1)", "cadeia com ln"], ["2|x − 3| − 4", "bico: sem derivada em 3"]],
  integrais: [["3x² − 2x + 1", "potência"], ["sen(x)", "trigonométrica"], ["e^(2x)", "exponencial"], ["1/x", "dá ln|x|"], ["e^(−x²)", "sem primitiva simples"], ["2|x − 3| − 4", "área com sinal"]],
};
// os tipos que a calculadora reconhece; o identificado acende e um clique preenche um exemplo do tipo
const TIPOS = [
  ["constante", "Constante", "f(x) = c", "7"],
  ["afim", "Afim", "ax + b", "40 + 3x"],
  ["quadratica", "Quadrática", "ax² + bx + c", "−0,04(x − 50)² + 100"],
  ["modular", "Modular", "|…|", "100 − 2|x − 50|"],
  ["exponencial", "Exponencial", "a·bˣ, eˣ", "100(1 − e^(−0,12x))"],
  ["polinomial", "Polinomial", "grau ≥ 3", "x³ − 3x"],
  ["racional", "Racional", "p(x)/q(x)", "(x² − 9)/(x − 3)"],
  ["logaritmica", "Logarítmica", "ln x, log x", "ln(x)"],
  ["trigonometrica", "Trigonométrica", "sen, cos, tg", "sen(x)/x"],
  ["irracional", "Com raiz", "√…", "√(x − 1)"],
];
/** Linha de destaque do visor: o tipo identificado, mais a regra (derivada, integral) ou o caso (limite). */
function linhaTipo(aba, v, conta) {
  const c = LIVRE.classificar(v.fx);
  const pares = [["Tipo", c.tipo === "composta" ? "Composta" : c.nome.replace(/ \(\d+º grau\)/, "")]];
  if (aba === "derivadas" && conta.ok) pares.push(["Regra", conta.regra.nome]);
  if (aba === "integrais") {
    // a regra mais específica (ex.: Potência) em vez de "Soma", que só diz para integrar termo a termo
    const regras = conta.primitiva?.regras ?? [], regra = (regras.find((r) => !r.startsWith("Soma")) ?? regras[0])?.split(":")[0];
    pares.push(["Regra", regra ?? "sem primitiva simples"]);
  }
  if (aba === "limites" && conta.caso) pares.push(["Caso", conta.caso]);
  return pares;
}
// com o math.js carregado, cada aba vira só "digite a função": as funções prontas ficam de reserva
if (LIVRE) for (const [aba, M] of Object.entries(MODULOS)) {
  M.opcoes = [{ id: "livre", nome: "Função livre", sub: "digite a sua f(x)" }];
  M.descricao = DESCRICOES_LIVRES[aba];
  M.campos = () => CAMPOS_LIVRES[aba];
  M.calcular = (id, v, conta) => ({ ...TELAS_LIVRES[aba](v, conta), tipo: linhaTipo(aba, v, conta), tipos: LIVRE.classificar(v.fx).tipos });
}

// ───────── contas: no servidor (api.js) quando ele está no ar; senão aqui mesmo, com math.js
/** Contas das funções prontas feitas no navegador (math.js), usadas quando a API não está no ar. */
const CONTAS_LOCAIS = {
  funcoes: (id, v) => ({ ok: true, y: calculateFunction(id, v.x), tabela: tabelaFuncao(id, v.x) }),
  limites: (id, v) => LIMITES[id].calcular(v.a ?? 5),
  derivadas: (id, v) => calcularDerivada(id, v.x),
  integrais: (id, v) => calcularIntegral(id, v.a, v.b),
};
let servidor = false;
/**
 * Faz a conta da aba: função livre no navegador; funções prontas na API (se estiver no ar e não estiver
 * arrastando) ou no math.js. Se a API falhar no meio, passa a usar o math.js e avisa na tela.
 */
async function fazerConta(aba, id, v, arrastando) {
  if (id === "livre") return CONTAS_LIVRES[aba](v);
  // arrastando, a conta fica no navegador para o ponto acompanhar o mouse sem atraso
  if (servidor && !arrastando) {
    try { return await CONTAS_API[aba](id, v); } catch { servidor = false; mostrarFonte(); }
  }
  return CONTAS_LOCAIS[aba](id, v);
}
/** Escreve de onde veio a conta (função livre, servidor ou navegador) no rodapé de "Como foi calculado". */
function mostrarFonte(livre = opcaoAtual?.() === "livre") {
  const el = $("#fonte-contas");
  if (el) el.textContent = livre ? "Função livre: lida e calculada no navegador (math.js)" : servidor ? "Contas feitas no servidor (API)" : "Contas feitas no navegador";
}

// ───────── estado e tela
// abre cada aba na opção que melhor mostra a ideia (a constante deixa a secante e os retângulos planos)
// a função livre vem primeiro e já escolhida; sem o math.js, cada aba abre na opção que melhor mostra a ideia
const estado = { aba: "funcoes", opcao: LIVRE ? { funcoes: "livre", limites: "livre", derivadas: "livre", integrais: "livre" } : { funcoes: "quadratic", derivadas: "potencia", integrais: "definida" }, valores: {} };
const orquestra = new CursorOrchestra();
const pecas = [...document.querySelectorAll(".peca")];
let ultimo = null, ultimaAba = null;

// ───────── dica do assunto no canto do visor (uma por vez; avança ao trocar de aba ou no botão)
const dicaIdx = {};
/** Mostra a próxima dica do assunto da aba (rodízio). */
function mostrarDica() {
  const lista = DICAS[estado.aba];
  if (!lista?.length) return;
  const i = dicaIdx[estado.aba] ?? 0;
  dicaIdx[estado.aba] = (i + 1) % lista.length;
  trocarTexto($("#dica-texto"), lista[i]);
}
$("#dica-proxima").addEventListener("click", mostrarDica);

/** Cores do gráfico lidas das variáveis CSS (uma por papel: curva, reta, área +, área −, lados…). */
function cores() {
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
  // uma cor por papel, com luminâncias diferentes (lê no projetor e para daltônicos)
  return {
    grade: v("--grade"), rotulo: v("--tinta-2"), eixo: v("--tinta-2"), fundo: v("--superficie"),
    curva: v("--g-curva"), tangente: v("--g-reta"), secante: v("--g-secante"), ponto: v("--tinta"),
    areaPos: v("--g-area-pos"), areaNeg: v("--g-area-neg"), areaPosForte: v("--g-area-pos-forte"), areaNegForte: v("--g-area-neg-forte"),
    areaPosTexto: v("--g-reta"), areaNegTexto: v("--g-direita"), triangulo: v("--g-triangulo"),
    esquerda: v("--g-esquerda"), direita: v("--g-direita"), mira: v("--tinta-3"),
    chip: v("--tinta"), chipTexto: v("--superficie"), chipClaro: "#ffffff",
  };
}
/** Cor do tracinho de cada item da legenda do gráfico. */
const COR_LEGENDA = { secante: "var(--g-secante)", curva: "var(--g-curva)", tangente: "var(--g-reta)", ponto: "var(--tinta)", area: "var(--g-area-pos-forte)", areaNeg: "var(--g-area-neg-forte)", buraco: "var(--g-curva)", esquerda: "var(--g-esquerda)", direita: "var(--g-direita)" };

/** Opção escolhida na aba atual (na função livre, sempre "livre"). */
function opcaoAtual() {
  const M = MODULOS[estado.aba];
  return estado.opcao[estado.aba] ?? M.opcoes[0].id;
}
/** Valores digitados de uma aba/opção, guardados para voltar a eles ao trocar de aba. */
function valoresDe(chave, campos) {
  estado.valores[chave] ??= Object.fromEntries(campos.map((c) => [c.id, c.padrao]));
  return estado.valores[chave];
}

/** Monta a coluna da esquerda da aba: título, descrição, tipos (Funções) ou exemplos (outras abas) e campos. */
function montarAba() {
  const M = MODULOS[estado.aba], op = opcaoAtual();
  $("#titulo-modulo").textContent = M.titulo;
  $("#descricao-modulo").textContent = M.descricao;
  $("#legenda-opcoes").textContent = M.legenda;
  mostrarDica();
  const lista = $("#lista-opcoes");
  if (LIVRE) {
    lista.setAttribute("role", "group");
    // classificar o tipo é conteúdo de Funções; nas outras abas o que importa é a regra ou o caso (no visor),
    // então o espaço vira um roteiro de exemplos clássicos de um clique
    if (estado.aba === "funcoes") {
      $("#legenda-opcoes").textContent = "Tipos de função (o da sua f(x) acende)";
      lista.innerHTML = TIPOS.map(([id, nome, forma, ex]) => `<button type="button" class="tipo" data-tipo="${id}" data-exemplo="${ex}" title="Exemplo: ${ex}">${nome}<small class="mat">${forma}</small></button>`).join("");
    } else {
      $("#legenda-opcoes").textContent = "Exemplos para testar";
      lista.innerHTML = EXEMPLOS[estado.aba].map(([t, sobre]) => `<button type="button" class="exemplo" data-exemplo="${t}"><span class="mat">${t}</span><small>${sobre}</small></button>`).join("");
    }
    montarCampos();
    return;
  }
  lista.setAttribute("role", "radiogroup");
  lista.innerHTML = M.opcoes.map((o) => `<button type="button" class="opcao" role="radio" aria-checked="${o.id === op}" tabindex="${o.id === op ? 0 : -1}" data-opcao="${o.id}">${o.nome}<small>${o.sub}</small></button>`).join("");
  montarCampos();
}

/** Desenha os campos da opção atual (f(x) com botões de símbolo, e os números) e calcula. */
function montarCampos() {
  const M = MODULOS[estado.aba], op = opcaoAtual(), campos = M.campos(op), chave = `${estado.aba}:${op}`, vals = valoresDe(chave, campos);
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  // na função livre o campo f(x) é o principal: sobe para logo abaixo do título
  $(".controles").classList.toggle("com-livre", op === "livre");
  $("#campos").innerHTML = campos.map((c) => {
    const texto = c.tipo === "texto";
    return `<div class="campo${texto ? " texto" : ""}"><label for="campo-${c.id}">${c.rotulo}</label>
    <input id="campo-${c.id}" name="${c.id}" inputmode="${texto ? "text" : "decimal"}" autocomplete="off" spellcheck="false" autocapitalize="off" value="${esc(vals[c.id])}" aria-describedby="erro-${c.id}${texto ? ` ajuda-${c.id}` : ""}" />
    ${texto ? `<div class="simbolos" role="group" aria-label="Inserir símbolo">${SIMBOLOS.map(([r, t]) => `<button type="button" class="simbolo" data-inserir="${t}">${r}</button>`).join("")}</div><p class="ajuda" id="ajuda-${c.id}">${AJUDA_LIVRE}</p>` : ""}<p class="erro" id="erro-${c.id}" role="alert"></p></div>`;
  }).join("");
  calcular();
}

let pedido = 0, esperaErro = 0;
/**
 * Lê e valida os campos, faz a conta e atualiza toda a tela.
 * `piscar`: veio do botão Calcular (repete a cena do gráfico); `arrastando`: veio do arrasto no gráfico.
 * Respostas atrasadas são descartadas (contador `pedido`); erro de digitação espera 350 ms para não piscar.
 */
async function calcular({ piscar = false, arrastando = false } = {}) {
  const meu = ++pedido;
  const M = MODULOS[estado.aba], op = opcaoAtual(), campos = M.campos(op), chave = `${estado.aba}:${op}`, vals = valoresDe(chave, campos);
  const numeros = {}; let valido = true;
  for (const c of campos) {
    const input = $(`#campo-${c.id}`), bruto = input ? input.value : vals[c.id];
    const r = c.tipo === "texto" ? LIVRE.analisar(bruto) : lerNumero(bruto, { min: c.min, max: c.max, nome: c.nome });
    if (input) { input.setAttribute("aria-invalid", String(!r.ok)); $(`#erro-${c.id}`).textContent = r.ok ? "" : r.erro; }
    if (r.ok) { numeros[c.id] = c.tipo === "texto" ? r : r.valor; vals[c.id] = bruto; } else valido = false;
  }
  const visor = $(".visor");
  $("#painel").classList.toggle("invalido", !valido);
  if (!valido) {
    // no meio da digitação (ex.: "x^2 +") o erro espera um pouco e o último resultado fica esmaecido, sem piscar
    $("#painel").classList.remove("invalido");
    clearTimeout(esperaErro);
    esperaErro = setTimeout(() => {
      if (meu !== pedido) return;
      $("#painel").classList.add("invalido");
      visor.classList.add("com-erro", "parado");
      $("#visor-nota").textContent = "Corrija o campo destacado para calcular (o resultado acima é o anterior).";
    }, piscar ? 0 : 350);
    return;
  }
  clearTimeout(esperaErro);
  visor.classList.remove("parado");
  const conta = await fazerConta(estado.aba, op, numeros, arrastando);
  if (meu !== pedido) return; // chegou uma digitação mais nova enquanto esperava
  mostrarFonte(op === "livre");
  const R = M.calcular(op, numeros, conta);
  const anterior = ultimo, mesmaAba = ultimaAba === estado.aba;
  // arrastando, a escala fica parada (senão a janela segue o ponto e ele foge do mouse)
  if (arrastando && anterior?.grafico && R.grafico) R.grafico = { ...R.grafico, range: anterior.grafico.range };
  ultimo = R; ultimaAba = estado.aba;
  visor.classList.toggle("com-erro", Boolean(R.erro));
  const tipoHtml = (R.tipo ?? []).map(([rotulo, valor]) => `<span class="chip-visor"><small>${rotulo}</small> ${valor}</span>`).join("");
  if ($("#visor-tipo").innerHTML !== tipoHtml) $("#visor-tipo").innerHTML = tipoHtml;
  document.querySelectorAll("#lista-opcoes .tipo").forEach((b) => b.classList.toggle("ativo", (R.tipos ?? []).includes(b.dataset.tipo)));
  trocarTexto($("#visor-expressao"), R.expressao);
  mostrarValor(R, anterior, arrastando);
  trocarTexto($("#visor-nota"), R.erro ?? R.nota);
  // passos e tabela entram em cascata quando o assunto muda (aba, opção ou "Calcular")
  const novoAssunto = !arrastando && (!mesmaAba || anterior?.nota !== R.nota || piscar);
  $("#passos").innerHTML = (R.passos ?? [R.erro]).map((p, i) => `<li style="--i:${i}">${p}</li>`).join("");
  $("#dados").innerHTML = (R.dados ?? []).map(([k, val, mat], i) => `<dt style="--i:${i}">${k}</dt><dd style="--i:${i}" class="${mat ? "mat" : ""}">${val}</dd>`).join("");
  $("#tabela").innerHTML = R.tabela ? `<table><caption>${R.tabela.titulo}</caption><thead><tr>${R.tabela.cols.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead>
    <tbody>${R.tabela.linhas.map((l, i) => `<tr style="--i:${i}" class="${i === R.tabela.atual ? "atual" : ""}">${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : "";
  const det = $(".detalhes");
  det.classList.remove("entrando");
  if (novoAssunto && animacoesLigadas()) { void det.offsetWidth; det.classList.add("entrando"); }
  $("#legenda-grafico").classList.toggle("arrastavel", Boolean(R.arrastar) && !R.erro);
  $("#legenda-grafico").dataset.arrastar = { ponto: "Arraste o ponto no gráfico", buraco: "Arraste o buraco (a) no gráfico", bordas: "Arraste as bordas a e b no gráfico" }[R.arrastar?.alvo] ?? "";
  $("#grafico").setAttribute("aria-label", `Gráfico: ${R.expressao} = ${R.erro ? "indefinido" : R.valor}. ${(R.legenda ?? []).map((l) => l[1]).join("; ")}.`);
  $("#legenda-grafico").innerHTML = (R.legenda ?? []).map(([k, t]) => `<span><i style="background:${COR_LEGENDA[k]}"></i>${t}</span>`).join("");
  animarGrafico(anterior, !mesmaAba ? "revelar" : piscar ? "cena" : arrastando ? "arrastar" : "transformar");
  if (piscar && animacoesLigadas()) {
    visor.animate([{ boxShadow: "0 0 0 0 rgba(255,143,182,.6)" }, { boxShadow: "0 0 0 16px rgba(255,143,182,0)" }], { duration: 700, easing: "cubic-bezier(.16,1,.3,1)" });
  }
}

// ───────── visor: o número "roda" até o novo resultado (como um marcador)
let contagem = 0;
/** Interrompe a contagem animada do número do visor. */
function pararContagem() { cancelAnimationFrame(contagem); }
/** Mostra o resultado no visor; com animações ligadas, o número "roda" até o valor novo. */
function mostrarValor(R, anterior, arrastando = false) {
  const out = $("#visor-valor");
  pararContagem();
  out.classList.toggle("texto", Boolean(R.erro || R.texto));
  const final = R.erro ? "indefinido" : R.valor;
  const de = anterior && Number.isFinite(anterior.numero) ? anterior.numero : 0;
  if (arrastando || document.hidden || !animacoesLigadas() || !Number.isFinite(R.numero) || R.erro || de === R.numero) {
    if (Number.isFinite(R.numero) && !R.erro) out.textContent = final; else trocarTexto(out, final);
    return;
  }
  const casas = Math.abs(R.numero) < 10 ? 4 : 2, t0 = performance.now(), dur = 600;
  const passo = (agora) => {
    const k = Math.min(1, (agora - t0) / dur), e = 1 - (1 - k) ** 3;
    out.textContent = k < 1 ? fmt(de + (R.numero - de) * e, casas) : final;
    if (k < 1) contagem = requestAnimationFrame(passo);
  };
  contagem = requestAnimationFrame(passo);
}
/** Troca um texto com um deslize curto (entra de baixo e ganha opacidade). */
function trocarTexto(el, texto) {
  if (el.textContent === texto) return;
  el.textContent = texto;
  if (animacoesLigadas() && !document.hidden) el.animate([{ opacity: 0.2, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.16,1,.3,1)" });
}

// ───────── gráfico animado
// "revelar":    a curva se escreve, depois vem a cena didática do módulo e o ponto pulsa.
// "transformar": a curva antiga escorrega até a nova e a escala dos eixos acompanha.
// "arrastar":   igual a transformar, mas curtinho (segue o mouse).
// "cena":       só repete a cena didática (botão Calcular).
// Cenas: limites → pontos correm até o buraco; derivadas → secante vira tangente (h → 0);
//        integrais → retângulos de Riemann (2 → 64) viram a área exata.
let quadroGrafico = 0, graficoAtual = null, mira = null;
const lerp = (a, b, k) => a + (b - a) * k;
const misturarRange = (a, b, k) => ({ xMin: lerp(a.xMin, b.xMin, k), xMax: lerp(a.xMax, b.xMax, k), yMin: lerp(a.yMin, b.yMin, k), yMax: lerp(a.yMax, b.yMax, k) });
const backOut = (x) => { const c = 1.7, t = Math.min(1, x) - 1; return 1 + (c + 1) * t ** 3 + c * t ** 2; };
const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const CENA = 3400;

/** Parâmetros de desenho e texto do visor para a cena no progresso c (0..1). */
function quadroCena(cena, c) {
  if (!cena) return { g: {} };
  if (cena.tipo === "aproximar") {
    const e = 1 - (1 - suave(c)) ** 2, d = cena.de * (1 - e) + 0.004;
    const xl = cena.alvo - d, xr = cena.alvo + d;
    return { g: { aproximar: [{ x: xl, y: cena.f(xl), lado: "esquerda" }, { x: xr, y: cena.f(xr), lado: "direita" }] }, nota: `x → ${fmt(cena.alvo)}: pela esquerda ${fmt(cena.f(xl), 3)}, pela direita ${fmt(cena.f(xr), 3)}` };
  }
  if (cena.tipo === "infinito") {
    const x = lerp(cena.de, cena.ate, suave(c));
    return { g: { aproximar: [{ x, y: cena.f(x), lado: "direita" }] }, nota: `x = ${fmt(x, 1)}: f(x) = ${fmt(cena.f(x), 3)} → 3` };
  }
  if (cena.tipo === "secante") {
    const e = suave(c / 0.85), h = 2.6 * (1 - e) ** 1.6 + 0.002, fim = Math.max(0, (c - 0.85) / 0.15);
    const m = (cena.f(cena.x0 + h) - cena.f(cena.x0)) / h;
    return { g: { secante: { x0: cena.x0, x1: cena.x0 + h, alfa: 1 - fim }, extras: fim }, nota: `inclinação da secante (h = ${fmt(h, 3)}) = ${fmt(m, 4)} → f′(x₀) = ${fmt(cena.inclinacao, 4)}` };
  }
  if (cena.tipo === "riemann") {
    const NS = [2, 4, 8, 16, 32, 64], k = Math.min(NS.length - 1, Math.floor((c / 0.86) * NS.length)), n = NS[k];
    const dx = (cena.b - cena.a) / n; let soma = 0;
    for (let i = 0; i < n; i += 1) { const y = cena.f(cena.a + (i + 0.5) * dx); if (Number.isFinite(y)) soma += y * dx; }
    const fim = Math.max(0, (c - 0.86) / 0.14);
    return { g: { riemann: { a: cena.a, b: cena.b, n, alfa: 1 - fim }, extras: fim }, nota: `Soma com ${n} retângulos ≈ ${fmt(soma, 4)} (exato: ${fmt(cena.exato, 4)})` };
  }
  return { g: {} };
}

/**
 * Anima o gráfico. Modos: "revelar" (a curva se escreve e vem a cena), "transformar" (a curva antiga
 * escorrega até a nova), "arrastar" (curto, segue o mouse) e "cena" (só repete a cena didática).
 */
function animarGrafico(anterior, modo) {
  cancelAnimationFrame(quadroGrafico);
  const R = ultimo, novo = R?.grafico, nota = $("#visor-cena");
  const velho = modo === "transformar" || modo === "arrastar" || modo === "cena" ? (graficoAtual ?? anterior?.grafico) : null;
  if (!novo) { graficoAtual = null; const c = $("#grafico"); c.getContext("2d").clearRect(0, 0, c.width, c.height); return; }
  if (!animacoesLigadas()) { graficoAtual = novo; desenhar(); return; }
  const comCena = (modo === "revelar" || modo === "cena") && R.cena;
  const durBase = modo === "revelar" ? 1500 : modo === "arrastar" ? 130 : 900;
  const durCena = comCena ? CENA : 0, total = durBase + durCena + 750;
  const t0 = performance.now();
  const quadro = (agora) => {
    const t = agora - t0, k = durBase ? Math.min(1, t / durBase) : 1, e = 1 - (1 - k) ** 3;
    let g;
    if (velho) {
      const fa = velho.f, fb = novo.f;
      g = {
        ...novo,
        range: misturarRange(velho.range, novo.range, e),
        f: (x) => { const a = fa(x), b = fb(x); return Number.isFinite(a) && Number.isFinite(b) ? lerp(a, b, e) : (e < 0.5 ? a : b); },
        tangent: novo.tangent && velho.tangent ? (x) => lerp(velho.tangent(x), novo.tangent(x), e) : novo.tangent,
        area: novo.area && velho.area ? { a: lerp(velho.area.a, novo.area.a, e), b: lerp(velho.area.b, novo.area.b, e) } : novo.area,
        points: (novo.points ?? []).map((p, i) => { const q = velho.points?.[i]; return q ? { x: lerp(q.x, p.x, e), y: lerp(q.y, p.y, e) } : p; }),
        holes: (novo.holes ?? []).map((p, i) => { const q = velho.holes?.[i]; return q ? { x: lerp(q.x, p.x, e), y: lerp(q.y, p.y, e) } : p; }),
        extras: (novo.tangent && !velho.tangent) || (novo.area && !velho.area) ? e : 1,
      };
    } else if (modo === "revelar") {
      g = { ...novo, revelar: e, extras: comCena ? 0 : Math.max(0, (k - 0.35) / 0.65), ponto: k < 0.62 ? 0 : backOut((k - 0.62) / 0.38) };
    } else g = { ...novo };
    // cena didática depois que a curva já está desenhada
    // a cena só vale enquanto roda: no fim os pontos saem e o buraco volta a ficar vazio
    if (comCena && t >= durBase && t < durBase + durCena) {
      const q = quadroCena(R.cena, (t - durBase) / durCena);
      Object.assign(g, q.g);
      if (q.nota && R === ultimo) nota.textContent = q.nota;
    } else if (comCena && t >= durBase + durCena && R === ultimo) nota.textContent = "";
    if (t > durBase + durCena) g.pulso = Math.min(1, (t - durBase - durCena) / 750);
    graficoAtual = { ...novo };
    desenharQuadro(g);
    if (t < total) quadroGrafico = requestAnimationFrame(quadro);
    else { quadroGrafico = 0; if (R === ultimo) nota.textContent = ""; desenhar(); }
  };
  graficoAtual = null;
  quadroGrafico = requestAnimationFrame(quadro);
}

/** Desenha um quadro do gráfico com as cores e a fonte da página. */
function desenharQuadro(g) {
  drawGraph($("#grafico"), { ...g, mira, alcas: Boolean(ultimo?.arrastar), cores: cores(), fonte: getComputedStyle(document.body).fontFamily });
}
/** Desenha o gráfico parado no estado final (sem animação). */
function desenhar() {
  const canvas = $("#grafico");
  if (!ultimo?.grafico) { canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height); return; }
  desenharQuadro({ ...ultimo.grafico });
}

// ───────── abas: a pílula escura desliza até a aba escolhida
/** Leva a pílula escura das abas até a aba escolhida. */
function moverIndicador(instantaneo = false) {
  const nav = $(".abas"), ind = $(".abas-indicador"), sel = nav.querySelector('[aria-selected="true"]');
  if (!ind || !sel) return;
  if (instantaneo) ind.style.transition = "none";
  ind.style.width = `${sel.offsetWidth}px`;
  ind.style.height = `${sel.offsetHeight}px`;
  ind.style.transform = `translate(${sel.offsetLeft}px, ${sel.offsetTop}px)`;
  if (instantaneo) { void ind.offsetWidth; ind.style.transition = ""; }
}

/** Troca de aba (clique, teclas 1-4, setas ou #aba no endereço) e atualiza o endereço. */
function trocarAba(aba, { foco = false } = {}) {
  if (aba === estado.aba && !foco) return;
  estado.aba = aba;
  // o endereço acompanha a aba (#derivadas): recarregar ou mandar o link abre no mesmo lugar
  if (location.hash.slice(1) !== aba) history.replaceState(null, "", `#${aba}`);
  document.querySelectorAll("[role=tab]").forEach((t) => {
    const sel = t.dataset.aba === aba;
    t.setAttribute("aria-selected", String(sel)); t.tabIndex = sel ? 0 : -1;
    if (sel && foco) t.focus();
  });
  moverIndicador();
  $("#painel").setAttribute("aria-labelledby", `aba-${aba}`);
  montarAba(); // os cursores 3D montam a tela só na abertura; trocar de aba não esconde nada
}

// ───────── eventos
document.querySelectorAll("[role=tab]").forEach((t) => t.addEventListener("click", () => trocarAba(t.dataset.aba)));
$(".abas").addEventListener("keydown", (e) => {
  const abas = [...document.querySelectorAll("[role=tab]")], i = abas.findIndex((t) => t.dataset.aba === estado.aba);
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { e.preventDefault(); trocarAba(abas[(i + d + abas.length) % abas.length].dataset.aba, { foco: true }); }
});
// ───────── no app desktop (Tauri), o botão do GitHub abre o navegador padrão em vez de uma janela dentro do app
const tauri = globalThis.__TAURI__;
if (tauri?.core) {
  $(".botao-github")?.addEventListener("click", (e) => {
    e.preventDefault();
    tauri.core.invoke("plugin:opener|open_url", { url: e.currentTarget.href }).catch(() => { location.href = e.currentTarget.href; });
  });
}

// ───────── modo telão: só a função, o resultado e o gráfico, grandes (tecla F liga e desliga; Esc sai)
const botaoTelao = $("#botao-telao");
/** Liga ou desliga o modo telão (tecla F): só a função, o visor e o gráfico, grandes. */
function aplicarTelao(ligado) {
  document.documentElement.dataset.telao = ligado ? "on" : "off";
  botaoTelao.setAttribute("aria-pressed", String(ligado));
  try { localStorage.setItem("lovecalc-telao", ligado ? "on" : "off"); } catch { /* sem armazenamento: só não lembra */ }
  // o layout muda de tamanho: redesenha o gráfico e reposiciona a pílula das abas
  requestAnimationFrame(() => { moverIndicador(true); desenhar(); });
}
botaoTelao.addEventListener("click", () => aplicarTelao(document.documentElement.dataset.telao !== "on"));
// abre no telão se a pessoa deixou ligado da última vez, ou com ?telao no endereço (bom para favorito)
try { if (localStorage.getItem("lovecalc-telao") === "on" || new URLSearchParams(location.search).has("telao")) aplicarTelao(true); } catch { /* segue desligado */ }

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.documentElement.dataset.telao === "on") { aplicarTelao(false); return; }
  if (e.target.closest("input") || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "f" || e.key === "F") { e.preventDefault(); aplicarTelao(document.documentElement.dataset.telao !== "on"); return; }
  const n = ["1", "2", "3", "4"].indexOf(e.key);
  if (n >= 0) trocarAba(Object.keys(MODULOS)[n], { foco: true });
});
$("#lista-opcoes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-opcao]"); if (!b) return;
  estado.opcao[estado.aba] = b.dataset.opcao; montarAba();
  // escolheu "Função livre": o cursor já vai para o campo f(x)
  if (b.dataset.opcao === "livre") $("#campo-fx")?.select(); else $(`[data-opcao="${b.dataset.opcao}"]`).focus();
});
$("#lista-opcoes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-exemplo]"); if (!b) return;
  const campo = $("#campo-fx");
  campo.focus(); campo.select();
  // insertText mantém o histórico do campo: Ctrl+Z volta para a função que estava digitada
  if (!document.execCommand("insertText", false, b.dataset.exemplo)) campo.value = b.dataset.exemplo;
  calcular({ piscar: true });
});
$("#campos").addEventListener("click", (e) => {
  const b = e.target.closest("[data-inserir]"); if (!b) return;
  const campo = $("#campo-fx"); campo.focus();
  if (!document.execCommand("insertText", false, b.dataset.inserir)) campo.setRangeText(b.dataset.inserir, campo.selectionStart, campo.selectionEnd, "end");
  calcular();
});
$("#lista-opcoes").addEventListener("keydown", (e) => {
  if (LIVRE) return; // exemplos são botões comuns: Tab e Enter bastam
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault();
  const ops = MODULOS[estado.aba].opcoes, i = ops.findIndex((o) => o.id === opcaoAtual()), nova = ops[(i + d + ops.length) % ops.length].id;
  estado.opcao[estado.aba] = nova; montarAba(); $(`[data-opcao="${nova}"]`).focus();
});
$("#form-valores").addEventListener("submit", (e) => { e.preventDefault(); calcular({ piscar: true }); });
$("#campos").addEventListener("input", () => calcular());
let pendente = 0;
addEventListener("resize", () => { cancelAnimationFrame(pendente); pendente = requestAnimationFrame(desenhar); });

// ───────── gráfico interativo: mira com (x; f(x)) sob o mouse e arrastar o ponto, o buraco ou as bordas a e b
const tela = $("#grafico");
let arrasto = null;
/** Converte a posição do mouse no x do gráfico. */
const xDoMouse = (e) => { const m = tela.__mapa, r = tela.getBoundingClientRect(); return m ? m.xDe(e.clientX - r.left) : null; };
/** Converte um x do gráfico em pixels na tela. */
const pxDe = (x) => tela.__mapa?.X(x);
/** Qual alça do gráfico está perto do mouse (o ponto, o buraco ou uma das bordas a e b) e a que distância. */
function alvoPerto(e) {
  const A = ultimo?.arrastar, G = ultimo?.grafico;
  if (!A || !G || !tela.__mapa) return null;
  const r = tela.getBoundingClientRect(), mx = e.clientX - r.left;
  if (A.alvo === "bordas") {
    const da = Math.abs(pxDe(G.area.a) - mx), db = Math.abs(pxDe(G.area.b) - mx);
    const campo = da <= db ? "a" : "b";
    // a ordem dos campos pode estar invertida (a > b): arrasta o campo cujo valor está nessa borda
    const valA = Number($("#campo-a")?.value.replace(",", ".")), borda = campo === "a" ? G.area.a : G.area.b;
    return { campo: Math.abs(valA - borda) < 1e-9 ? "a" : "b", dist: Math.min(da, db) };
  }
  const xAlvo = A.alvo === "buraco" ? G.holes[0].x : G.points[0].x;
  return { campo: A.campos[0], dist: Math.abs(pxDe(xAlvo) - mx) };
}
/** Arrastando: transforma a posição do mouse no novo valor do campo e recalcula. */
function aplicarArrasto(e) {
  const x = xDoMouse(e); if (x == null) return;
  const M = MODULOS[estado.aba], campo = M.campos(opcaoAtual()).find((c) => c.id === arrasto.campo);
  const G = ultimo.grafico, passo = (G.range.xMax - G.range.xMin) > 30 ? 0.5 : 0.05;
  const xr = Math.max(G.range.xMin, Math.min(G.range.xMax, x));
  const v = Math.max(campo.min, Math.min(campo.max, Math.round(xr / passo) * passo));
  const input = $(`#campo-${campo.id}`);
  const texto = fmt(v, 2).replace("−", "-").replace(/\./g, "");
  if (input.value === texto) return;
  input.value = texto;
  calcular({ arrastando: true });
}
tela.addEventListener("pointerdown", (e) => {
  const alvo = alvoPerto(e);
  if (!alvo || alvo.dist > 36) return;
  arrasto = alvo; tela.setPointerCapture(e.pointerId); tela.classList.add("arrastando");
  aplicarArrasto(e);
});
tela.addEventListener("pointermove", (e) => {
  if (arrasto) { aplicarArrasto(e); return; }
  const alvo = alvoPerto(e);
  tela.style.cursor = alvo && alvo.dist <= 36 ? "grab" : "crosshair";
  mira = { x: xDoMouse(e) };
  if (!quadroGrafico) desenhar();
});
/** Ao soltar o arrasto: recalcula (agora na API, se estiver no ar) e repete a cascata dos detalhes. */
const soltar = () => {
  if (!arrasto) return;
  arrasto = null; tela.classList.remove("arrastando");
  // ao soltar, os passos e a tabela entram de novo em cascata e o ponto pulsa
  ultimaAba = estado.aba; calcular({ piscar: true });
};
tela.addEventListener("pointerup", soltar);
tela.addEventListener("pointercancel", soltar);
tela.addEventListener("pointerleave", () => { if (arrasto) return; mira = null; if (!quadroGrafico) desenhar(); });

const botaoAnim = $("#botao-animacoes");
/** Liga ou desliga todas as animações (cursores, gráfico, visor) pelo botão Animações. */
function aplicarAnimacoes(ligadas) {
  document.documentElement.dataset.animacoes = ligadas ? "on" : "off";
  botaoAnim.setAttribute("aria-pressed", String(ligadas));
}
aplicarAnimacoes(animacoesLigadas());
botaoAnim.addEventListener("click", () => {
  const ligar = botaoAnim.getAttribute("aria-pressed") !== "true";
  definirAnimacoes(ligar); aplicarAnimacoes(ligar);
  if (ligar) { ultimaAba = null; calcular(); requestAnimationFrame(() => orquestra.play(pecas)); } else orquestra.terminar();
});

// endereço com #aba/opção abre direto nela (ex.: index.html#integrais/livre): bom para deixar favoritos prontos
const [abaInicial, opcaoInicial] = decodeURIComponent(location.hash.slice(1)).split("/");
if (MODULOS[abaInicial]) {
  if (MODULOS[abaInicial].opcoes.some((o) => o.id === opcaoInicial)) estado.opcao[abaInicial] = opcaoInicial;
  if (abaInicial !== estado.aba) trocarAba(abaInicial); else montarAba();
} else montarAba();
mostrarFonte();
apiNoAr().then((ok) => { servidor = ok; mostrarFonte(); if (ok) calcular(); });
requestAnimationFrame(() => { moverIndicador(true); orquestra.play(pecas); });
addEventListener("resize", () => moverIndicador(true));
addEventListener("hashchange", () => { const aba = location.hash.slice(1); if (MODULOS[aba]) trocarAba(aba); });
