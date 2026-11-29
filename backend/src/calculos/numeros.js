// Ajudas para números: arredondar a saída e escrever no padrão brasileiro nos textos.

/** Arredonda em 12 algarismos significativos (evita 9.899999999 sem zerar números minúsculos); infinito ou NaN vira null. */
export function arredondar(valor) {
  if (!Number.isFinite(valor)) return null;
  const r = Number(valor.toPrecision(12));
  return r === 0 ? 0 : r; // evita -0
}

/** Igual ao formatNumber do front-end (frontend/js/math.js), para os textos saírem idênticos. */
export function formatNumber(value, casas = 2) {
  if (value === Infinity) return "+∞";
  if (value === -Infinity) return "−∞";
  // números gigantes ou minúsculos em notação científica, como numa calculadora: −1,241 × 10⁵⁴
  const abs = Math.abs(value);
  if (Number.isFinite(value) && (abs >= 1e9 || (abs > 0 && (abs < 1e-6 || abs < 0.5 * 10 ** -casas)))) {
    let exp = Math.floor(Math.log10(abs)), mant = value / 10 ** exp;
    if (Math.abs(Number(mant.toFixed(3))) >= 10) { mant /= 10; exp += 1; }
    const sobrescrito = String(exp).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
    return `${formatNumber(mant, 3)} × 10${sobrescrito}`;
  }
  const texto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: casas }).format(value).replace("-", "−");
  return texto === "−0" ? "0" : texto; // −0,0000001 arredondado não vira "−0"
}
