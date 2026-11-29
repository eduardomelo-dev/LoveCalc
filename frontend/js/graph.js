// Plano cartesiano em canvas, sem bibliotecas. Desenha uma função e, por cima, as "zonas" que explicam
// o resultado: área com sinal, triângulo de inclinação, assíntotas, buracos, guias até os eixos e rótulos.
// Tudo o que o gráfico mostra fica parado na tela depois das animações (nada depende de "ver a cena").
import { formatNumber } from "./math.js";

/** Amostra f no intervalo; pontos não finitos viram null (quebra a linha). */
export function sample(f, xMin, xMax, steps = 240) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const x = xMin + ((xMax - xMin) * i) / steps;
    const y = f(x);
    return Number.isFinite(y) ? { x, y } : null;
  });
}

/** Intervalo de y que cabe a curva, com folga, e ignora valores absurdos. */
export function autoRange(f, xMin, xMax, extras = []) {
  // Picos no MEIO da janela (perto de uma assíntota, como 1/x² em x = 0) são deixados de fora da escala:
  // senão o resto da curva fica achatado no zero. A curva continua desenhada e sai pelo topo, como no livro.
  // Fora do padrão = além de 10 distâncias interquartis. As pontas da janela sempre contam (eˣ subindo
  // até a borda é a própria curva, não um pico), e os pontos marcados (extras) também.
  const amostra = sample(f, xMin, xMax, 160);
  const curva = amostra.filter(Boolean).map((p) => p.y);
  let ys = curva;
  if (curva.length >= 8) {
    const ord = [...curva].sort((p, q) => p - q), q = (t) => ord[Math.floor(t * (ord.length - 1))];
    const q1 = q(0.25), q3 = q(0.75), d = Math.max(q3 - q1, 1e-9 * Math.max(1, Math.abs(q3)));
    const ponta = (i) => i < 6 || i > amostra.length - 7;
    ys = amostra.flatMap((p, i) => (p && (ponta(i) || (p.y >= q1 - 10 * d && p.y <= q3 + 10 * d)) ? [p.y] : []));
  }
  ys = ys.concat(extras.filter(Number.isFinite));
  if (!ys.length) return { xMin, xMax, yMin: -10, yMax: 10 };
  let yMin = Math.min(...ys), yMax = Math.max(...ys);
  if (yMin === yMax) { yMin -= 5; yMax += 5; }
  const pad = (yMax - yMin) * 0.12;
  return { xMin, xMax, yMin: yMin - pad, yMax: yMax + pad };
}

/** Passo "bonito" (1, 2, 5 × 10ⁿ) para a grade. */
export function niceStep(span, alvo = 8) {
  const bruto = span / alvo, p = 10 ** Math.floor(Math.log10(bruto)), m = bruto / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/**
 * Parte positiva e parte negativa da área entre f e o eixo x, de a até b (regra do trapézio fina),
 * com o x médio de cada parte para posicionar o rótulo. Soma das duas = integral de a até b.
 */
export function areasComSinal(f, a, b, n = Math.min(200000, Math.max(600, Math.ceil(40 * Math.abs(b - a))))) {
  const lo = Math.min(a, b), hi = Math.max(a, b), dx = (hi - lo) / n, sinal = b < a ? -1 : 1;
  const parte = () => ({ valor: 0, momento: 0 });
  const pos = parte(), neg = parte();
  for (let i = 0; i < n; i += 1) {
    const x0 = lo + i * dx, x1 = x0 + dx, y0 = f(x0), y1 = f(x1);
    if (!Number.isFinite(y0) || !Number.isFinite(y1)) continue;
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, fatia = ym * dx;
    const alvo = ym >= 0 ? pos : neg;
    alvo.valor += fatia; alvo.momento += Math.abs(fatia) * xm;
  }
  const fechar = (p) => ({ valor: sinal * p.valor, x: p.valor ? p.momento / Math.abs(p.valor) : (lo + hi) / 2 });
  return { positiva: fechar(pos), negativa: fechar(neg) };
}

/**
 * Desenha o quadro do gráfico.
 * Básico:  f, range, cores, fonte, points, holes
 * Zonas:   area { a, b, rotulos }          área com sinal (cor para cima, outra para baixo) e valores
 *          inclinacao { x0, y0, m }        triângulo Δx = 1, Δy = m sobre a tangente
 *          tangent(x)                      reta tangente
 *          assintotasH [{ y, rotulo }]     linhas horizontais tracejadas
 *          assintotasV [{ x, rotulo }]     linhas verticais tracejadas (ex.: x = −2 no quociente)
 *          guias                           linhas do ponto até os eixos, com x e f(x) nos eixos
 *          marcas [{ x, y, rotulo }]       pontos notáveis (vértice)
 *          limite { a, L, esquerda, direita, existe, rotulo }  guias e valores laterais fixos
 * Animação (0..1): revelar, extras, ponto, pulso
 * Cenas:   secante, aproximar, riemann, mira, alcas
 */
export function drawGraph(canvas, opcoes) {
  const { f, range, tangent, area, points = [], holes = [], cores, fonte = "system-ui", revelar = 1, extras = 1, ponto = 1, pulso = 0,
    secante, aproximar, riemann, mira, alcas = false, inclinacao, assintotasH = [], assintotasV = [], guias = false, marcas = [], limite } = opcoes;
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const cw = Math.round(W * ratio), ch = Math.round(H * ratio);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const pad = { t: 16, r: 18, b: 38, l: 62 };
  const w = W - pad.l - pad.r, h = H - pad.t - pad.b;
  const { xMin, xMax, yMin, yMax } = range;
  const X = (x) => pad.l + ((x - xMin) / (xMax - xMin)) * w;
  const Y = (y) => pad.t + h - ((y - yMin) / (yMax - yMin)) * h;
  const dentroX = (x) => x >= xMin && x <= xMax, dentroY = (y) => y >= yMin && y <= yMax;
  const base = Y(Math.max(yMin, Math.min(0, yMax)));
  // o app usa este mapa para converter o mouse em x (arrastar e mira)
  canvas.__mapa = { xDe: (px) => xMin + ((px - pad.l) / w) * (xMax - xMin), X, Y, pad, w, h };
  ctx.clearRect(0, 0, W, H);
  const tracejar = (cor, largura, traco, desenho) => {
    ctx.strokeStyle = cor; ctx.lineWidth = largura; ctx.setLineDash(traco); ctx.beginPath(); desenho(); ctx.stroke(); ctx.setLineDash([]);
  };

  // grade e números dos eixos
  const sx = niceStep(xMax - xMin), sy = niceStep(yMax - yMin, 6);
  ctx.lineWidth = 1; ctx.strokeStyle = cores.grade;
  ctx.font = `600 14px ${fonte}`; ctx.fillStyle = cores.rotulo;
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (let x = Math.ceil(xMin / sx) * sx; x <= xMax + 1e-9; x += sx) {
    ctx.beginPath(); ctx.moveTo(X(x), pad.t); ctx.lineTo(X(x), pad.t + h); ctx.stroke();
    ctx.fillText(fmt(x), X(x), pad.t + h + 9);
  }
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (let y = Math.ceil(yMin / sy) * sy; y <= yMax + 1e-9; y += sy) {
    ctx.beginPath(); ctx.moveTo(pad.l, Y(y)); ctx.lineTo(pad.l + w, Y(y)); ctx.stroke();
    ctx.fillText(fmt(y), pad.l - 9, Y(y));
  }

  // eixos
  ctx.strokeStyle = cores.eixo; ctx.lineWidth = 1.8; ctx.beginPath();
  if (yMin <= 0 && yMax >= 0) { ctx.moveTo(pad.l, Y(0)); ctx.lineTo(pad.l + w, Y(0)); }
  if (xMin <= 0 && xMax >= 0) { ctx.moveTo(X(0), pad.t); ctx.lineTo(X(0), pad.t + h); }
  ctx.stroke();

  // tudo o que é "conteúdo" fica recortado na área do gráfico e na fração já revelada
  ctx.save(); ctx.beginPath(); ctx.rect(pad.l, pad.t - 4, w * revelar, h + 8); ctx.clip();

  // área com sinal: acima do eixo numa cor, abaixo em outra (a integral é a soma das duas)
  if (area && extras > 0) {
    const a = Math.max(Math.min(area.a, area.b), xMin), b = Math.min(Math.max(area.a, area.b), xMax);
    const pts = sample(f, a, b, 240).filter(Boolean);
    const regiao = () => { ctx.beginPath(); ctx.moveTo(X(a), base); pts.forEach((p) => ctx.lineTo(X(p.x), Y(p.y))); ctx.lineTo(X(b), base); ctx.closePath(); };
    ctx.globalAlpha = extras;
    for (const [cor, y0, y1] of [[cores.areaPos, pad.t - 4, base], [cores.areaNeg, base, pad.t + h + 4]]) {
      ctx.save(); ctx.beginPath(); ctx.rect(pad.l, y0, w, y1 - y0); ctx.clip();
      regiao(); ctx.fillStyle = cor; ctx.fill(); ctx.restore();
    }
    tracejar(cores.rotulo, 1.4, [4, 4], () => { for (const xb of [a, b]) { ctx.moveTo(X(xb), base); ctx.lineTo(X(xb), Y(f(xb))); } });
    ctx.globalAlpha = 1;
  }

  if (riemann && riemann.alfa > 0) {
    const { a, b, n } = riemann, dx = (b - a) / n;
    ctx.globalAlpha = riemann.alfa;
    for (let i = 0; i < n; i += 1) {
      const xm = a + (i + 0.5) * dx, y = f(xm);
      if (!Number.isFinite(y)) continue;
      const x1 = X(a + i * dx), x2 = X(a + (i + 1) * dx), yy = Y(y);
      ctx.fillStyle = y >= 0 ? cores.areaPosForte : cores.areaNegForte;
      ctx.fillRect(x1, Math.min(yy, base), x2 - x1, Math.abs(base - yy));
      if (n <= 32) { ctx.strokeStyle = cores.fundo; ctx.lineWidth = 1.5; ctx.strokeRect(x1, Math.min(yy, base), x2 - x1, Math.abs(base - yy)); }
    }
    ctx.globalAlpha = 1;
  }

  // assíntotas e guias de limite (atrás da curva)
  for (const as of assintotasH) if (dentroY(as.y)) tracejar(cores.tangente, 2, [9, 6], () => { ctx.moveTo(pad.l, Y(as.y)); ctx.lineTo(pad.l + w, Y(as.y)); });
  for (const as of assintotasV) if (dentroX(as.x)) tracejar(cores.tangente, 2, [9, 6], () => { ctx.moveTo(X(as.x), pad.t); ctx.lineTo(X(as.x), pad.t + h); });
  if (limite && extras > 0) {
    ctx.globalAlpha = extras;
    if (dentroX(limite.a)) tracejar(cores.rotulo, 1.4, [4, 5], () => { ctx.moveTo(X(limite.a), pad.t); ctx.lineTo(X(limite.a), pad.t + h); });
    if (limite.existe && dentroY(limite.L)) tracejar(cores.rotulo, 1.4, [4, 5], () => { ctx.moveTo(pad.l, Y(limite.L)); ctx.lineTo(X(limite.a), Y(limite.L)); });
    ctx.globalAlpha = 1;
  }

  // curva (quebra em pontos inválidos e em saltos verticais)
  const tracar = () => {
    ctx.beginPath(); let prev = null;
    for (const p of sample(f, xMin, xMax, 400)) {
      if (!p) { prev = null; continue; }
      const salto = prev && Math.abs(Y(p.y) - Y(prev.y)) > h * 0.8;
      if (!prev || salto) ctx.moveTo(X(p.x), Y(p.y)); else ctx.lineTo(X(p.x), Y(p.y));
      prev = p;
    }
  };
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.strokeStyle = cores.curva; ctx.lineWidth = 4; tracar(); ctx.stroke();

  if (tangent && extras > 0) {
    ctx.globalAlpha = extras;
    tracejar(cores.tangente, 2.6, [10, 6], () => { ctx.moveTo(X(xMin), Y(tangent(xMin))); ctx.lineTo(X(xMax), Y(tangent(xMax))); });
    ctx.globalAlpha = 1;
  }
  // triângulo de inclinação: anda 1 em x, sobe (ou desce) m em y
  if (inclinacao && extras > 0 && Number.isFinite(inclinacao.m)) {
    const { x0, y0, m } = inclinacao, x1 = x0 + 1, y1 = y0 + m;
    ctx.globalAlpha = extras;
    ctx.fillStyle = cores.triangulo; ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y0)); ctx.lineTo(X(x1), Y(y1)); ctx.closePath(); ctx.fill();
    tracejar(cores.tangente, 2, [], () => { ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y0)); ctx.lineTo(X(x1), Y(y1)); });
    ctx.globalAlpha = 1;
  }
  if (secante && secante.alfa > 0) {
    const { x0, x1 } = secante, y0 = f(x0), y1 = f(x1);
    if (Number.isFinite(y0) && Number.isFinite(y1) && x1 !== x0) {
      const m = (y1 - y0) / (x1 - x0), r = (x) => y0 + m * (x - x0);
      ctx.globalAlpha = secante.alfa;
      tracejar(cores.secante, 2.6, [], () => { ctx.moveTo(X(xMin), Y(r(xMin))); ctx.lineTo(X(xMax), Y(r(xMax))); });
      ctx.fillStyle = cores.secante;
      ctx.beginPath(); ctx.arc(X(x1), Y(y1), 6, 0, Math.PI * 2); ctx.fill();
      // "h" desenhado como uma cota entre x0 e x1
      const yb = Math.min(pad.t + h - 8, Math.max(Y(y0), Y(y1)) + 24);
      tracejar(cores.secante, 1.4, [], () => {
        ctx.moveTo(X(x0), yb - 6); ctx.lineTo(X(x0), yb + 6); ctx.moveTo(X(x1), yb - 6); ctx.lineTo(X(x1), yb + 6);
        ctx.moveTo(X(x0), yb); ctx.lineTo(X(x1), yb);
      });
      ctx.font = `italic 700 15px ${fonte}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.fillText(`h = ${fmt3(x1 - x0)}`, (X(x0) + X(x1)) / 2, yb + 7);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();

  // guias do ponto até os eixos, com os valores escritos nos eixos
  if (guias && ponto > 0) {
    for (const p of points) {
      if (!dentroX(p.x) || !dentroY(p.y)) continue;
      tracejar(cores.rotulo, 1.4, [4, 4], () => { ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(p.x), pad.t + h); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(pad.l, Y(p.y)); });
      etiqueta(ctx, fmt3(p.x), X(p.x), pad.t + h - 14, "center", cores.chip, cores.chipTexto, fonte);
      etiqueta(ctx, fmt3(p.y), pad.l + 4, Y(p.y) - 14, "left", cores.chip, cores.chipTexto, fonte);
    }
  }

  for (const p of points) {
    const px = X(p.x), py = Y(p.y);
    if (pulso > 0 && pulso < 1) {
      ctx.beginPath(); ctx.arc(px, py, 8 + pulso * 22, 0, Math.PI * 2);
      ctx.strokeStyle = cores.ponto; ctx.globalAlpha = (1 - pulso) * 0.6; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (ponto <= 0) continue;
    ctx.beginPath(); ctx.arc(px, py, 7.5 * ponto, 0, Math.PI * 2);
    ctx.fillStyle = cores.ponto; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = cores.fundo; ctx.stroke();
  }
  for (const m of marcas) {
    if (!dentroX(m.x) || !dentroY(m.y)) continue;
    ctx.beginPath(); ctx.arc(X(m.x), Y(m.y), 5.5, 0, Math.PI * 2); ctx.fillStyle = cores.curva; ctx.fill();
    etiqueta(ctx, m.rotulo, X(m.x), Y(m.y) - 20, "center", cores.chip, cores.chipTexto, fonte);
  }
  ctx.globalAlpha = extras;
  for (const p of holes) {
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 7.5, 0, Math.PI * 2);
    ctx.fillStyle = cores.fundo; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = cores.curva; ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // rótulos fixos das zonas (depois de tudo, para ficarem por cima)
  if (extras > 0.5) {
    for (const as of assintotasH) if (dentroY(as.y) && as.rotulo) etiqueta(ctx, as.rotulo, pad.l + w - 6, Y(as.y) - 16, "right", cores.tangente, cores.chipClaro, fonte);
    for (const as of assintotasV) if (dentroX(as.x) && as.rotulo) etiqueta(ctx, as.rotulo, X(as.x) + 8, pad.t + 16, "left", cores.tangente, cores.chipClaro, fonte);
    if (inclinacao && Number.isFinite(inclinacao.m)) {
      const { x0, y0, m } = inclinacao;
      etiqueta(ctx, "Δx = 1", X(x0 + 0.5), Y(y0) + (m >= 0 ? 16 : -16), "center", cores.chip, cores.chipTexto, fonte);
      etiqueta(ctx, `Δy = ${fmt3(m)}`, X(x0 + 1) + 8, Y(y0 + m / 2), "left", cores.tangente, cores.chipClaro, fonte);
    }
    if (area && area.rotulos) {
      const z = areasComSinal(f, area.a, area.b);
      for (const [parte, cor] of [[z.positiva, cores.areaPosTexto], [z.negativa, cores.areaNegTexto]]) {
        if (Math.abs(parte.valor) < 1e-9 || !dentroX(parte.x)) continue;
        const y = parte.valor >= 0 ? Y(Math.max(yMin, Math.min(yMax, f(parte.x) / 2))) : Y(Math.max(yMin, Math.min(yMax, f(parte.x) / 2)));
        etiqueta(ctx, `${parte.valor >= 0 ? "+" : "−"}${fmt3(Math.abs(parte.valor))}`, X(parte.x), y, "center", cor, cores.chipClaro, fonte);
      }
      for (const [xb, nome] of [[area.a, "a"], [area.b, "b"]]) if (dentroX(xb)) etiqueta(ctx, `${nome} = ${fmt3(xb)}`, X(xb), Math.min(pad.t + h - 14, base + 30), "center", cores.chip, cores.chipTexto, fonte);
    }
    if (limite) {
      const { a, existe, L, esquerda, direita } = limite, px = X(a), py = Y(existe ? L : 0);
      if (dentroX(a)) {
        etiqueta(ctx, `${fmt3(esquerda)} ←`, px - 14, Y(esquerda) + (existe ? 0 : 0), "right", cores.esquerda, cores.chipClaro, fonte);
        etiqueta(ctx, `→ ${fmt3(direita)}`, px + 14, Y(direita), "left", cores.direita, cores.chipClaro, fonte);
        // "L = …" acima do ponto; se não couber (limite no topo), vai para baixo, sem cobrir os valores laterais
        if (limite.rotulo) {
          const acima = (existe ? py : pad.t + 30) - (existe ? 34 : 0);
          etiqueta(ctx, limite.rotulo, px, acima >= pad.t + 14 ? acima : Math.min(pad.t + h - 14, py + 34), "center", cores.chip, cores.chipTexto, fonte);
        }
      }
    }
  }

  for (const a of aproximar ?? []) {
    if (!Number.isFinite(a.y) || a.x < xMin || a.x > xMax) continue;
    const px = X(a.x), py = Y(a.y), cor = a.lado === "esquerda" ? cores.esquerda : cores.direita;
    ctx.beginPath(); ctx.arc(px, py, 7.5, 0, Math.PI * 2); ctx.fillStyle = cor; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = cores.fundo; ctx.stroke();
    etiqueta(ctx, `${fmt3(a.y)}`, px + (a.lado === "esquerda" ? -14 : 14), py - 18, a.lado === "esquerda" ? "right" : "left", cor, cores.chipClaro, fonte);
  }

  if (alcas && area) {
    for (const xb of [area.a, area.b]) {
      if (xb < xMin || xb > xMax) continue;
      const px = X(xb), py = base;
      ctx.fillStyle = cores.fundo; ctx.strokeStyle = cores.curva; ctx.lineWidth = 2;
      redondo(ctx, px - 7, py - 13, 14, 26, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = cores.curva; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(px - 2, py - 5); ctx.lineTo(px - 2, py + 5); ctx.moveTo(px + 2, py - 5); ctx.lineTo(px + 2, py + 5); ctx.stroke();
    }
  }

  if (mira && mira.x >= xMin && mira.x <= xMax) {
    const y = f(mira.x);
    if (Number.isFinite(y)) {
      const px = X(mira.x), py = Y(y), direita = px > pad.l + w * 0.7;
      tracejar(cores.mira, 1, [3, 4], () => { ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t + h); });
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = cores.curva; ctx.fill();
      etiqueta(ctx, `(${fmt3(mira.x)}; ${fmt3(y)})`, px + (direita ? -12 : 12), py - 20, direita ? "right" : "left", cores.chip, cores.chipTexto, fonte);
    }
  }
}

function redondo(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** Plaquinha arredondada com texto. `alinhar`: "left", "right" ou "center" em relação a x. */
function etiqueta(ctx, texto, x, y, alinhar, fundo, cor, fonte) {
  ctx.font = `700 14px ${fonte}`;
  const tw = ctx.measureText(texto).width + 16, th = 24;
  const x0 = alinhar === "right" ? x - tw : alinhar === "center" ? x - tw / 2 : x;
  ctx.fillStyle = fundo; redondo(ctx, x0, y - th / 2, tw, th, 7); ctx.fill();
  ctx.fillStyle = cor; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(texto, x0 + 8, y + 0.5);
}

// mesma formatação do resto da tela (vírgula decimal, "−" tipográfico, notação científica para gigantes)
const fmt3 = (v) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, Math.abs(v) < 1 ? 3 : 2);
const fmt = (v) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, 2);
