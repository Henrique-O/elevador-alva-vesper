/**
 * A jornada: cada quadro-chave prende a câmera a um ponto de uma seção do HTML.
 * As posições são medidas no layout real, então funcionam em qualquer tela.
 */
export const CHAVES = [
  // seção, ponto (0 = topo, 1 = base), altura, x, giro (dx), inclinação (dy), recuo (z)
  ['alva', 0.0, 432, 0, 0, 0.075],
  ['alva', 0.62, 429, 0, 0, 0.068],
  ['porao', 0.2, 392, 2, 0.04, 0.055],
  ['porao', 0.62, 371, 4, 0.05, 0.105],
  ['nuvens', 0.06, 346, 3, 0.02, 0.07],
  ['nuvens', 0.18, 335, 1, 0, 0.02],
  ['nuvens', 0.80, 320, 0, 0, 0.0],
  ['nuvens', 0.96, 299, 0, 0, -0.03],
  ['contrapeso', 0.06, 236, 0, 0, -0.05],
  ['contrapeso', 0.26, 103, 0, 0, -0.03],
  ['contrapeso', 0.74, 79, 0, 0, -0.035],
  ['terreo', 0.36, 11.5, 0, 0, 0.055],
  ['terreo', 0.66, 7.5, 0, 0, 0.045],
  ['travessia', 0.28, 0.62, 0, 0, 0.01],
  ['travessia', 0.66, -0.55, 0, 0, 0.012],
  ['travessia', 1.0, -11, 0, 0, 0.09],
  ['s1', 0.36, -46.5, 0, 0, -0.115],
  ['s1', 0.66, -49, 0, 0.02, -0.12],
  ['s2', 0.36, -126, 0.5, 0.0, -0.105],
  ['s2', 0.66, -128.5, 0.5, -0.02, -0.11],
  ['s3', 0.36, -212, 0, 0, -0.115],
  ['s3', 0.66, -214.5, 0, 0.02, -0.12],
  ['s4', 0.3, -292, 0, 0, -0.02],
  ['s4', 0.75, -352, 0, 0, -0.2],
  ['vesper', 0.2, -418, 0, 0, -0.24, 0],
  ['vesper', 0.42, -474, 0, 0, -0.04, 0],
  ['vesper', 0.66, -482, 0, 0, -0.02, 0],
  ['baixa', 0.32, -540, 6, -0.29, 0.045, 60],
  ['baixa', 0.7, -552, 6, -0.29, 0.066, 66],
  ['fim', 0.5, -562, 6, -0.29, 0.088, 70],
  ['fim', 1.0, -564, 6, -0.29, 0.090, 70],
];

/** Altura no mundo → metros no mostrador. A cabine cruza o contrapeso em +200 m: exatamente a metade do cabo. */
const METROS = [[432, 4200], [333, 2600], [262, 1700], [91, 200], [11.5, 0], [-0.6, 0], [-46.5, -40], [-126, -200], [-212, -1000], [-292, -2500], [-352, -3000], [-482, -3600], [-552, -3800], [-600, -3800]];
export function metros(y) {
  if (y >= METROS[0][0]) return 4200;
  for (let i = 1; i < METROS.length; i++) { const [y0, m0] = METROS[i - 1], [y1, m1] = METROS[i]; if (y >= y1) return m0 + ((m1 - m0) * (y0 - y)) / (y0 - y1); }
  return -3800;
}
export const CRUZAMENTO = 91;

/** Interpolação cúbica monótona: passa por todos os pontos sem ultrapassar nenhum. */
class Curva {
  constructor(xs, ys) {
    const n = xs.length, d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
    m[0] = 0; m[n - 1] = 0;
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]), w2 = xs[i + 1] - xs[i] + 2 * (xs[i] - xs[i - 1]); m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
    Object.assign(this, { xs, ys, m });
  }
  em(x) {
    const { xs, ys, m } = this, n = xs.length;
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + ys[i + 1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2);
  }
}

export class Jornada {
  medir() {
    const vh = innerHeight, max = document.documentElement.scrollHeight - vh, xs = [];
    this.max = max;
    const topo = (el) => el.getBoundingClientRect().top + scrollY;
    CHAVES.forEach(([id, f]) => { const el = document.getElementById(id); let x = topo(el) + el.offsetHeight * f - vh / 2; x = Math.min(max, Math.max(0, x)); if (xs.length && x <= xs[xs.length - 1]) x = xs[xs.length - 1] + 1; xs.push(x); });
    this.y = new Curva(xs, CHAVES.map((k) => k[2])); this.x = new Curva(xs, CHAVES.map((k) => k[3])); this.dx = new Curva(xs, CHAVES.map((k) => k[4])); this.dy = new Curva(xs, CHAVES.map((k) => k[5])); this.z = new Curva(xs, CHAVES.map((k) => k[6] ?? 0));
    this.paradas = [...document.querySelectorAll('[data-parada]')].map((el) => { const f = parseFloat(el.dataset.foco ?? 0.5); return { id: el.id, el, s: Math.min(max, Math.max(0, topo(el) + el.offsetHeight * f - vh / 2)) }; });
  }
  em(s) { return { y: this.y.em(s), x: this.x.em(s), dx: this.dx.em(s), dy: this.dy.em(s), z: this.z.em(s) }; }
  /** posição contínua entre as paradas: 0 = Alva, n-1 = Vésper */
  andar(s) { const p = this.paradas; if (s <= p[0].s) return 0; for (let i = 1; i < p.length; i++) if (s < p[i].s) return i - 1 + (s - p[i - 1].s) / Math.max(1, p[i].s - p[i - 1].s); return p.length - 1; }
}
