import * as THREE from 'three';
import { Builder, PAT, rng } from './builder.js';
import { bakeVertexLight } from './bake.js';
import { materialMar } from './mar.js';
import { U, NOISE, MEDIUM } from './glsl.js';
import * as P from './pecas.js';
import { criarAlgas, criarBolhas } from './bichos.js';

const { COR } = P;
const TAU = Math.PI * 2;

/** Alturas dos três subsolos no mundo (não no mostrador). */
export const PISOS = [
  { y: -56, x: 17, z: -41 },
  { y: -136, x: -15, z: -40 },
  { y: -222, x: 15, z: -40 },
];

/* ruído simples para deslocar pedra */
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const n3 = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), u), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w); };
const fbm = (x, y, z) => n3(x, y, z) * 0.53 + n3(x * 2.1, y * 2.1, z * 2.1) * 0.27 + n3(x * 4.3, y * 4.3, z * 4.3) * 0.14 + n3(x * 9, y * 9, z * 9) * 0.06;
const cristas = (x, y, z) => { let s = 0, a = 0.55, f = 1; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(2 * n3(x * f, y * f, z * f) - 1)); a *= 0.5; f *= 2.1; } return s; };

function normaisDe(b, base, nu, nv) {
  const w = nu + 1, p = b.pos, n = b.nrm, g = (i, j) => (base + Math.max(0, Math.min(nv, j)) * w + Math.max(0, Math.min(nu, i))) * 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = g(i - 1, j), c = g(i + 1, j), d = g(i, j - 1), e = g(i, j + 1), k = g(i, j);
    const ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], vx = p[e] - p[d], vy = p[e + 1] - p[d + 1], vz = p[e + 2] - p[d + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l;
  }
}

function paredao(b) {
  const nu = 170, nv = 230, base = b.pos.length / 3; b.mt('#5c6a63', 0.95, 0, 0, PAT.ROCK);
  b.surf((u, v) => {
    const x = (u - 0.5) * 330, y = -352 + v * 344, q = Math.abs(x) / 165;
    const k = cristas(x * 0.021, y * 0.012, 3.1), e = fbm(x * 0.05, y * 0.09, 1.7), estr = Math.sin(y * 0.55 + e * 9) * 1.5;
    const fim = Math.max(0, (-318 - y) / 34);
    const topo = Math.max(0, (y + 62) / 54), z = -112 + k * 40 + e * 15 + estr + q * q * 34 - fim * fim * 46 - topo * topo * 150;
    return [x, y, z, 0, 0, 1, x, y];
  }, nu, nv);
  normaisDe(b, base, nu, nv);
}

/** Prateleira de pedra: topo quase plano, barriga afunilada. */
function prateleira(b, rx, rz, h, sd) {
  const nu = 120, nv = 46, base = b.pos.length / 3; b.mt('#86a0ac', 0.95, 0, 0, PAT.ROCK);
  b.surf((u, v) => {
    const a = u * TAU, t = v; let q, y;
    if (t < 0.55) { q = t / 0.55; y = 0; } else { const s = (t - 0.55) / 0.45; q = 1 - Math.pow(s, 1.5) * 0.86; y = -s * h; }
    const c = Math.cos(a), s = Math.sin(a), r = 1 + (fbm(c * 1.7 + sd, s * 1.7, y * 0.06) - 0.5) * 0.5;
    const top = t < 0.55 ? (fbm(c * q * 4 + sd, s * q * 4, 5) - 0.5) * 2.2 * Math.min(1, q * 1.6) - Math.pow(q, 6) * 1.6 : -1.6;
    const cr = t > 0.5 ? (cristas(c * 3 + sd, y * 0.09, s * 3) - 0.5) * 5 : 0;
    return [c * (q * rx * r + cr * c * c), y + top, s * (q * rz * r) + cr * s, 0, 1, 0, c * q * rx, s * q * rz + y];
  }, nu, nv);
  normaisDe(b, base, nu, nv);
}

// ---------- corais
const PALETA = ['#ff5d7e', '#ff8a3d', '#e64fae', '#9d6be0', '#ffc04d', '#ff4f6b', '#f2793a', '#67d3bd'];
function ramo(b, p, d, len, rad, n, r) {
  const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], m = [p[0] + d[0] * len * 0.5 + r.range(-0.1, 0.1) * len, p[1] + d[1] * len * 0.5, p[2] + d[2] * len * 0.5 + r.range(-0.1, 0.1) * len];
  b.tube([p, m, q], (t) => rad * (1 - 0.35 * t), 5);
  if (n <= 0) { b.at(...q, () => b.lathe([[0, -rad * 0.6], [rad * 0.72, 0], [0, rad * 0.8]], 5)); return; }
  const k = r() < 0.6 ? 2 : 3;
  for (let i = 0; i < k; i++) { const a = r() * TAU, s = 0.62; let e = [d[0] + Math.cos(a) * s, d[1] * 0.9 + 0.28, d[2] + Math.sin(a) * s]; const l = Math.hypot(...e); e = e.map((x) => x / l); ramo(b, q, e, len * r.range(0.62, 0.86), rad * 0.68, n - 1, r); }
}
const CORAIS = {
  chifre(b, s, r, c) { b.mt(c, 0.8); for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), t = 0.5; ramo(b, [0, 0, 0], [Math.cos(a) * t, 0.85, Math.sin(a) * t], s * 0.42, s * 0.075, 2, r); } },
  leque(b, s, r, c) {
    b.mt(c, 0.85); b.push().ry(r() * 0.9 - 0.45);
    const f = (x, y, a, len, w, n) => { const X = x + Math.sin(a) * len, Y = y + Math.cos(a) * len; b.tube([[x, y, 0], [X, Y, 0]], (t) => w * (1 - 0.3 * t), 4); if (n > 0) for (const k of n > 3 ? [-0.62, -0.2, 0.22, 0.6] : [-0.38, 0.05, 0.4]) if (r() < 0.93) f(X, Y, a + k + r.range(-0.1, 0.1), len * r.range(0.6, 0.8), w * 0.68, n - 1); };
    f(0, 0, 0, s * 0.42, s * 0.05, 4); b.pop();
  },
  cerebro(b, s, r, c) { b.mt(c, 0.9); const o = r() * 9; b.surf((u, v) => { const a = -u * TAU, e = v * 1.62, X = Math.sin(e) * Math.cos(a), Y = Math.cos(e), Z = Math.sin(e) * Math.sin(a), k = s * 0.62 * (1 + 0.075 * Math.sin((n3(X * 3 + o, Y * 3, Z * 3) * 6 + X * 3) * 3.6) + 0.1 * n3(X * 2, Y * 2 + o, Z * 2)); return [X * k, Y * k * 0.78, Z * k, X, Y, Z, u, v]; }, 26, 11); },
  esponja(b, s, r, c) { b.mt(c, 0.85); for (let i = 0; i < 8; i++) { const a = i * 2.4, q = s * 0.16 * Math.sqrt(i), h = s * r.range(0.35, 0.95), w = s * r.range(0.07, 0.11); b.push().t(Math.cos(a) * q, 0, Math.sin(a) * q).rz(r.range(-0.2, 0.2)).rx(r.range(-0.2, 0.2)); b.lathe([[w * 0.7, 0], [w, h * 0.4], [w * 0.86, h * 0.8], [w * 1.2, h], [w * 0.85, h * 0.99], [w * 0.7, h * 0.7]], 9); b.pop(); } },
  mesa(b, s, r, c) { b.mt(c, 0.9); let y = 0; for (let k = 0; k < 3; k++) { const q = s * (0.62 - k * 0.15), o = r() * 9; b.push().t(r.range(-0.2, 0.2) * s, y, r.range(-0.2, 0.2) * s).rz(r.range(-0.12, 0.12)); b.lathe([[q * 0.2, 0], [q * 0.14, s * 0.12], [q * 0.4, s * 0.2]], 9); b.surf((u, v) => { const a = -u * TAU, R = q * (0.16 + 0.84 * v) * (1 + 0.13 * Math.sin(a * 5 + o) + 0.07 * Math.sin(a * 11 + o)); return [Math.cos(a) * R, s * (0.2 + 0.1 * v * v + 0.02 * Math.sin(a * 9 + o) * v), Math.sin(a) * R, 0, 1, 0, u, v]; }, 30, 3); b.pop(); y += s * 0.24; } },
  anemona(b, s, r, c) { b.mt(c, 0.7, 0, 0.02, PAT.LEAF); for (let i = 0; i < 26; i++) { const a = i * 2.4, e = Math.sqrt(i / 26) * 1.15, h = s * r.range(0.55, 0.8), d = [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)], w = s * 0.045, o = b.pos.length / 3; for (let k = 0; k <= 3; k++) { const t = k / 3, x = d[0] * h * t * (1 + 0.35 * t), y = d[1] * h * t, z = d[2] * h * t * (1 + 0.35 * t), W = w * (1 - 0.6 * t); b.v(x - d[2] * W - W * 0.4, y, z + d[0] * W, d[0], 0.6, d[2] + 0.5, 0, t * 3.2); b.v(x + d[2] * W + W * 0.4, y, z - d[0] * W, d[0], 0.6, d[2] + 0.5, 1, t * 3.2); } for (let k = 0; k < 3; k++) { const q = o + k * 2; b.tri(q, q + 1, q + 3); b.tri(q, q + 3, q + 2); } } },
};
function jardim(b, rx, rz, n, r, vivos, evita = () => false) {
  const tipos = Object.keys(CORAIS);
  for (let i = 0; i < n; i++) {
    const borda = r() < 0.62, a = r() * TAU, q = borda ? r.range(0.82, 1.0) : Math.sqrt(r()) * 0.85, x = Math.cos(a) * rx * q, z = Math.sin(a) * rz * q; if (z < -rz * 0.55 || evita(x, z)) continue;
    const s = r.range(0.9, 2.7) * (borda ? 1.25 : 0.7) * (r() < 0.12 ? 1.7 : 1), t = r.pick(tipos);
    let c = r.pick(PALETA); if (r() > vivos) c = r.pick(['#8c8f86', '#a79c86', '#737c78']);
    b.at(x, -0.7 - Math.pow(q, 6) * 1.3, z, () => CORAIS[t](b, s, r, c), r() * TAU);
  }
  for (let i = 0; i < n * 0.42; i++) { // encosta
    const a = r.range(0.05, 3.09), h = Math.pow(r(), 1.4) * 15 + 1.5, q = 1 - Math.pow(h / 38, 1.5) * 0.86, s = r.range(0.9, 2.4), t = r.pick(['leque', 'esponja', 'anemona', 'mesa', 'chifre']); let c = r.pick(PALETA); if (r() > vivos) c = '#7d857c';
    b.push().t(Math.cos(a) * rx * 1.05 * q, -h, Math.sin(a) * rz * 1.10 * q).ry(Math.PI / 2 - a).rx(0.95); CORAIS[t](b, s, r, c); b.pop();
  }
}

// ---------- o que Alva jogou fora
function piano(b, r) {
  const W = 3.0, L = 4.6, cont = []; const k = [[1.5, 0], [1.5, 2.1], [1.42, 2.8], [1.05, 3.3], [0.6, 3.6], [0.2, 4.1], [-0.3, 4.55], [-0.9, 4.7], [-1.35, 4.5], [-1.5, 4.0], [-1.5, 0]];
  k.forEach((p) => cont.push([p[0], p[1]]));
  b.push().s(1.35); b.mt('#1a1112', 0.18, 0.05).push().t(0, 1.55, 0).rx(-Math.PI / 2).extrude(cont, 0.75, { back: true }).pop();
  b.mt(COR.latao, 0.35, 0.9).push().t(0, 2.18, 0).rx(-Math.PI / 2).s(0.93, 0.95, 1).t(0, 0.12, 0).extrude(cont, 0.06).pop();
  for (let i = 0; i < 20; i++) b.tube([[-1.2 + i * 0.125, 2.3, -0.7], [-1.25 + i * 0.075, 2.3, -4.1 + i * 0.09]], 0.012, 3);
  b.mt('#1a1112', 0.16, 0.05).push().t(-1.5, 2.32, 0).rz(0.98).t(1.5, 0, 0).rx(-Math.PI / 2).extrude(cont, 0.09, { back: true }).pop(); // tampa aberta
  b.tube([[1.3, 2.3, -1.8], [0.0, 4.2, -1.8]], 0.05, 5);
  b.at(0, 1.62, 0.36, () => { b.box(3.0, 0.28, 0.85); b.mt('#efe6cf', 0.4); for (let i = 0; i < 26; i++) b.at(-1.32 + i * 0.1056, 0.28, 0.1, () => b.box(0.095, 0.07 - (r() < 0.1 ? 0.05 : 0), 0.62)); b.mt('#101010', 0.4); for (let i = 0; i < 25; i++) if (![2, 6].includes(i % 7)) b.at(-1.27 + i * 0.1056, 0.33, -0.04, () => b.box(0.05, 0.09, 0.36)); });
  b.mt('#1a1112', 0.2); for (const [x, z] of [[-1.25, 0.3], [1.25, 0.3], [-0.9, -3.9]]) b.at(x, 0, z, () => b.lathe([[0.1, 0], [0.16, 0.2], [0.11, 0.5], [0.2, 1.2], [0.24, 1.6]], 9));
  b.pop();
}
function gaiola(b, s, r) {
  b.push().s(s); b.mt(COR.latao, 0.35, 0.95); b.lathe([[0.7, 0], [0.74, 0.05], [0.74, 0.14], [0.68, 0.18], [0, 0.18]], 20);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, p = [[Math.cos(a) * 0.68, 0.15, Math.sin(a) * 0.68], [Math.cos(a) * 0.68, 1.25, Math.sin(a) * 0.68]]; for (let k = 1; k <= 5; k++) { const e = (k / 5) * 1.5; p.push([Math.cos(a) * 0.68 * Math.cos(e), 1.25 + Math.sin(e) * 0.72, Math.sin(a) * 0.68 * Math.cos(e)]); } b.tube(p, 0.018, 4); }
  for (const y of [0.55, 1.25]) { const p = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; p.push([Math.cos(a) * 0.68, y, Math.sin(a) * 0.68]); } b.tube(p, 0.024, 4, true); }
  b.tube([[-0.3, 0.75, 0], [0.3, 0.75, 0]], 0.02, 4); { const p = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; p.push([Math.cos(a) * 0.13, 2.13 + Math.sin(a) * 0.13, 0]); } b.tube(p, 0.025, 4, true); } b.pop();
}
function lustre(b, s) {
  b.push().s(s); b.mt(COR.latao, 0.3, 0.95); b.lathe([[0, -1.1], [0.12, -1.0], [0.05, -0.8], [0.3, -0.55], [0.34, -0.3], [0.14, -0.05], [0.1, 0.5], [0.24, 0.75], [0.1, 1.0], [0.05, 1.8], [0, 1.9]], 14);
  for (const [n, R, y] of [[10, 1.45, 0.05], [6, 0.8, 0.75]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), q = Math.sin(a); b.mt(COR.latao, 0.3, 0.95).tube([[c * 0.15, y - 0.25, q * 0.15], [c * R * 0.45, y - 0.55, q * R * 0.45], [c * R * 0.85, y - 0.4, q * R * 0.85], [c * R, y, q * R]], 0.035, 5); b.at(c * R, y, q * R, () => { b.lathe([[0.03, 0], [0.13, 0.05], [0.15, 0.1], [0, 0.1]], 8); b.mt('#f4ecd8', 0.6).cyl(0.045, 0.045, 0.34, 6, { y: 0.1 }); b.mt('#ffc87c', 0.4, 0, 2.2).at(0, 0.44, 0, () => b.lathe([[0, 0], [0.05, 0.06], [0, 0.22]], 6)); }); b.mt('#cfe9ea', 0.08, 0, 0.05); for (let k = 0; k < 3; k++) b.at(c * R * (0.5 + k * 0.22), y - 0.72 + k * 0.1, q * R * (0.5 + k * 0.22), () => b.lathe([[0, -0.12], [0.045, 0], [0, 0.07]], 5)); }
  b.pop(); b.light(0, 0.4 * s, 0, '#ffb765', 34 * s);
}
function gramofone(b) {
  b.mt('#5b321f', 0.4).box(1.5, 0.62, 1.5); b.mt('#17120f', 0.3).at(0, 0.62, 0, () => b.cyl(0.62, 0.62, 0.06, 24)); b.mt(COR.latao, 0.28, 0.95);
  b.tube([[0.5, 0.7, -0.6], [0.7, 1.25, -0.8], [0.5, 1.7, -0.7], [0.2, 1.9, -0.4]], 0.07, 6);
  b.push().t(0.2, 1.9, -0.4).rx(0.9).lathe([[0.08, 0], [0.12, 0.4], [0.22, 0.8], [0.45, 1.2], [0.9, 1.55], [1.25, 1.68], [1.2, 1.62], [0.4, 1.12], [0.1, 0.4]], 22, { flute: 0.05, nf: 9 }).pop();
}
function livros(b, r, n, alt) { const c = ['#7a2f2a', '#2c4a5e', '#b98d4c', '#3f5b3f', '#5a3a5e', '#d8c7a0', '#1f2c33', '#a4543a']; for (let i = 0; i < n; i++) { let y = 0; const x = r.range(-1, 1) * 4.4, z = r.range(-1, 1) * 2.7, k = Math.max(1, Math.round((1 - Math.hypot(x / 4.6, z / 3)) * alt * r.range(0.6, 1.1))); for (let j = 0; j < k; j++) { const h = r.range(0.14, 0.3); b.push().t(x + r.range(-0.12, 0.12), y, z + r.range(-0.12, 0.12)).ry(r() * 3); b.mt(r.pick(c), 0.8).box(1.05, h, 0.78); b.mt('#e8dcc0', 0.9).at(0.03, h * 0.14, 0.02, () => b.box(1.06, h * 0.7, 0.78)); b.pop(); y += h; } } }
function relogio(b, R) { b.push().rx(-0.32).ry(0); b.mt(COR.latao, 0.32, 0.95).push().rx(Math.PI / 2).lathe([[R * 1.12, 0], [R * 1.14, 0.5], [R, 0.62], [R, 0.4]], 44).pop(); b.mt('#f1e4c4', 0.6, 0, 0.10).push().rx(Math.PI / 2).lathe([[R, 0.4], [0, 0.4]], 44).pop(); b.mt('#1d1a18', 0.6); for (let i = 0; i < 12; i++) b.push().rz((i / 12) * TAU).t(0, R * 0.74, 0.42).box(i % 3 ? 0.12 : 0.26, R * 0.17, 0.06).pop(); b.push().rz(0.95).t(0, -0.4, 0.5).box(0.26, R * 0.62, 0.07).pop(); b.push().rz(-1.7).t(0, -0.4, 0.55).box(0.17, R * 0.86, 0.07).pop(); b.pop(); }
function maquina(b) { b.mt('#20262a', 0.35, 0.4).box(1.7, 0.4, 1.5); b.at(0, 0.4, -0.3, () => b.box(1.6, 0.42, 0.8)); b.at(0, 0.9, -0.42, () => { b.push().rz(Math.PI / 2).t(0, -1.05, 0).cyl(0.16, 0.16, 2.1, 12).pop(); }); b.mt('#f3ead2', 0.8).at(0, 0.9, -0.5, () => b.box(1.2, 1.0, 0.03)); b.mt('#e8dcc0', 0.5); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) b.at(-0.68 + i * 0.17 + j * 0.03, 0.42 + (3 - j) * 0.06, 0.18 + j * 0.15, () => b.cyl(0.055, 0.055, 0.05, 6)); }
function cama(b, r) {
  const w = 2.0, l = 4.0; b.mt('#d9ddd6', 0.4, 0.3);
  for (const [z, h] of [[-l / 2, 2.5], [l / 2, 1.7]]) { const p = [[-w / 2, 0, z], [-w / 2, h * 0.75, z]]; for (let k = 1; k < 8; k++) { const a = Math.PI - (k / 8) * Math.PI; p.push([(Math.cos(a) * w) / 2, h * 0.75 + Math.sin(a) * h * 0.25, z]); } p.push([w / 2, h * 0.75, z], [w / 2, 0, z]); b.tube(p, 0.06, 6); for (let i = 1; i < 6; i++) b.tube([[-w / 2 + (w * i) / 6, 0.7, z], [-w / 2 + (w * i) / 6, h * 0.78 + 0.2 * Math.sin((i / 6) * Math.PI), z]], 0.032, 4); b.tube([[-w / 2, 0.7, z], [w / 2, 0.7, z]], 0.045, 5); }
  b.mt('#e9e6da', 0.95).at(0, 0.72, 0, () => b.box(w - 0.1, 0.42, l - 0.12, { seg: 0.6 }));
  // lençol amarrotado e travesseiro
  b.mt('#f1efe6', 0.95); const o = r() * 20; const base = b.pos.length / 3; b.surf((u, v) => { const x = (u - 0.5) * (w + 0.5), z = -l / 2 + 1.1 + v * (l - 1.1), e = Math.max(0, Math.abs(x) - w / 2 + 0.05); const corpo = 0.42 * Math.exp(-(x * x) / 0.22) * Math.min(1, v * 4) * (0.7 + 0.3 * Math.sin(v * 7)); return [Math.sign(x) * Math.min(Math.abs(x), w / 2 + 0.05), 1.17 + corpo + 0.1 * n3(x * 3 + o, z * 2, 1) - e * 2.6, z, 0, 1, 0, u, v]; }, 18, 22); for (let i = base; i < b.pos.length / 3; i++) { b.nrm[i * 3 + 1] = 1; }
  b.at(0, 1.12, -l / 2 + 0.6, () => b.surf((u, v) => { const a = u * TAU, e = (v - 0.5) * Math.PI, c = Math.cos(e); return [-Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.6) * c * 0.78, Math.sin(e) * 0.24 + 0.2, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.6) * c * 0.42, -Math.cos(a) * c, Math.sin(e), Math.sin(a) * c, u, v]; }, 16, 8));
}
function banheira(b) { b.push().s(1, 1, 0.52); const e = [[0, 0.45], [1.2, 0.5], [1.75, 0.9], [2.0, 1.7], [2.2, 1.82], [2.18, 1.92], [1.95, 1.84], [1.6, 1.0], [0.9, 0.68], [0, 0.66]]; b.mt('#ece8dc', 0.25).lathe(e, 34); b.pop(); b.mt(COR.latao, 0.35, 0.95); for (const x of [-1.15, 1.15]) for (const z of [-0.6, 0.6]) b.at(x, 0, z, () => b.lathe([[0.16, 0], [0.2, 0.12], [0.08, 0.32], [0.18, 0.6]], 7)); b.tube([[2.1, 0, 0], [2.1, 2.6, 0], [1.9, 2.9, 0], [1.6, 2.7, 0]], 0.06, 6); }
function mesaPosta(b, r) { b.mt('#efeadb', 0.9); const o = 3; b.surf((u, v) => { const a = -u * TAU, t = v, q = t < 0.6 ? (t / 0.6) * 1.9 : 1.9 + Math.sin(a * 9 + o) * 0.14 * ((t - 0.6) / 0.4) + ((t - 0.6) / 0.4) * 0.15, y = t < 0.6 ? 2.1 : 2.1 - ((t - 0.6) / 0.4) * 1.5; return [Math.cos(a) * q, y, Math.sin(a) * q, Math.cos(a) * (t < 0.6 ? 0 : 1), t < 0.6 ? 1 : 0.1, Math.sin(a) * (t < 0.6 ? 0 : 1), u, v]; }, 54, 10); b.mt('#e8e4d6', 0.3); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.at(Math.cos(a) * 1.3, 2.12, Math.sin(a) * 1.3, () => b.lathe([[0.2, 0], [0.4, 0.06], [0.36, 0.05], [0, 0.03]], 16)); } b.mt(COR.latao, 0.3, 0.95).at(0, 2.1, 0, () => { b.lathe([[0.3, 0], [0.08, 0.1], [0.06, 0.8], [0.14, 0.9], [0, 0.9]], 10); b.mt('#efe7d2', 0.7).cyl(0.06, 0.05, 0.5, 6, { y: 0.9 }); }); for (const s of [-1, 1]) { b.push().t(s * 2.9, 0, 0.3).ry(s * -1.57 + 0.2); b.mt('#4d2f20', 0.6); b.at(0, 1.15, 0, () => b.box(1.05, 0.1, 1.05)); for (const x of [-0.45, 0.45]) { b.at(x, 0, 0.45, () => b.box(0.09, 1.15, 0.09)); b.at(x, 0, -0.45, () => b.box(0.09, 2.7, 0.09)); } for (const y of [1.7, 2.1, 2.5]) b.at(0, y, -0.45, () => b.box(0.9, 0.1, 0.06)); b.pop(); } }

/** Placa do andar: número recortado numa chapa de ferro com lâmpadas. */
function portico(b, n) {
  b.mt('#28413f', 0.5, 0.5); for (const s of [-1, 1]) { b.tube([[s * 5.2, -1.4, 0], [s * 5.2, 9.2, 0]], 0.2, 7); b.at(s * 5.2, 9.2, 0, () => b.lathe([[0.2, 0], [0.42, 0.3], [0.1, 0.9], [0, 1.4]], 8)); }
  const arco = []; for (let i = 0; i <= 22; i++) { const a = Math.PI - (i / 22) * Math.PI; arco.push([Math.cos(a) * 5.2, 8.4 + Math.sin(a) * 2.6, 0]); } b.tube(arco, 0.17, 6); b.tube(arco.map(([x, y]) => [x * 0.86, y - 0.5, 0]), 0.09, 5); b.tube([[-5.2, 8.4, 0], [5.2, 8.4, 0]], 0.13, 6);
  for (let i = 1; i < 11; i++) { const a = (i / 11) * Math.PI; b.tube([[Math.cos(a) * 5.2 * 0.86, 7.9 + Math.sin(a) * 2.6, 0], [Math.cos(a) * 5.2, 8.4 + Math.sin(a) * 2.6, 0]], 0.05, 4); }
  b.push().t(0, 9.75, 0.1); b.mt(COR.latao, 0.35, 0.9).push().rx(Math.PI / 2).lathe([[1.5, 0], [1.5, 0.3], [1.28, 0.36], [1.28, 0.22]], 32).pop(); b.mt('#f0e6cc', 0.6, 0, 0.35).push().rx(Math.PI / 2).lathe([[1.28, 0.22], [0, 0.22]], 32).pop();
  b.mt('#8e2a22', 0.6); const N = { 1: [[-0.3, 0.42], [0.08, 0.82], [0.26, 0.82], [0.26, -0.62], [0.52, -0.62], [0.52, -0.82], [-0.34, -0.82], [-0.34, -0.62], [-0.06, -0.62], [-0.06, 0.42], [-0.3, 0.22]], 2: [[-0.5, 0.3], [-0.46, 0.62], [-0.16, 0.84], [0.22, 0.82], [0.5, 0.56], [0.5, 0.2], [0.26, -0.16], [-0.14, -0.56], [0.52, -0.56], [0.52, -0.82], [-0.52, -0.82], [-0.52, -0.6], [0.06, 0.02], [0.2, 0.28], [0.16, 0.5], [0, 0.6], [-0.18, 0.52], [-0.22, 0.3]], 3: [[-0.48, 0.82], [0.48, 0.82], [0.48, 0.6], [0.12, 0.2], [0.42, 0.04], [0.54, -0.3], [0.36, -0.68], [-0.04, -0.84], [-0.4, -0.72], [-0.54, -0.42], [-0.28, -0.36], [-0.16, -0.56], [0.06, -0.6], [0.24, -0.42], [0.2, -0.16], [-0.02, -0.04], [-0.24, -0.04], [-0.24, 0.12], [0.14, 0.58], [-0.48, 0.58]] }[n];
  b.at(0, 0, 0.24, () => b.extrude([...N].reverse(), 0.06)); b.light(0, 0, 1.6, '#ffd9a0', 24); b.pop();
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; b.mt('#ffcf8a', 0.4, 0, 1.5).at(Math.cos(a) * 5.2, 8.4 + Math.sin(a) * 2.6, 0.26, () => b.lathe([[0, -0.16], [0.15, 0], [0, 0.16]], 7)); if (i % 3 === 0) b.light(Math.cos(a) * 5.2, 8.2 + Math.sin(a) * 2.6, 1.0, '#ffb560', 14); }
}

export function criarRecife(renderer, scene, caustic, lampPos) {
  const r = rng(1913), group = new THREE.Group(), luzes = []; let tris = 0;
  const fecha = (b, o) => { luzes.push(...b.lights); const g = b.geometry(); tris += g.index.count / 3; const m = new THREE.Mesh(g, materialMar(bakeVertexLight(renderer, g, { lights: b.lights, ...o }), caustic, { lampPos })); m.frustumCulled = false; group.add(m); return m; };
  const w = new Builder(); paredao(w); fecha(w, { dirs: 40, size: 1024, bias: 1.2 });

  const pisos = PISOS.map(({ x, y, z }, k) => {
    const b = new Builder(), s = Math.sign(x); b.push().t(x, y, z);
    prateleira(b, 24, 17, k === 2 ? 30 : 38, k * 3.7 + 1);
    b.at(-s * 1, -0.6, -5.5, () => portico(b, k + 1), -s * 0.2);
    if (k === 0) {
      b.at(-4, -0.2, 6.2, () => piano(b, r), 0.55); b.at(6.5, -0.2, 1, () => piano(b, r), -0.8);
      b.at(-10.5, -0.5, 6.5, () => gaiola(b, 1.7, r)); b.at(-12.6, -0.4, 4.0, () => gaiola(b, 1.25, r)); b.at(1.8, -0.2, 9.6, () => gaiola(b, 1.2, r), 0.4); b.push().t(3.6, 0.35, 9.0).rz(1.35); gaiola(b, 1.0, r); b.pop();
      b.at(-8.8, 0, 2.2, () => gramofone(b), 0.5); b.at(-1, 6.6, -5.0, () => lustre(b, 1.15));
      b.mt('#28413f', 0.5, 0.5).tube([[10, -1, -1], [10, 7.5, -1], [8.4, 9, 0], [6.6, 8.6, 1]], 0.16, 6); b.at(6.6, 6.0, 1, () => lustre(b, 1.3));
      b.push().t(12.5, 1.2, 6).rz(0.7).rx(0.3); lustre(b, 1.1); b.pop();
      jardim(b, 23, 15.8, 380, r, 1, (X, Z) => Math.hypot(X + 4, (Z - 3.4) * 1.1) < 4.4 || Math.hypot(X - 6.5, Z + 1) < 4.2);
    } else if (k === 1) {
      b.at(3, -0.4, 5.5, () => livros(b, r, 95, 13)); b.at(-7, 3.2, -0.5, () => relogio(b, 4.4), 0.32); b.at(10.5, -0.2, 6.5, () => maquina(b), -0.4); b.at(8.2, -0.2, 9.4, () => maquina(b), 0.5); b.push().t(-9.5, 0.6, 8).rx(-1.2).rz(0.3); relogio(b, 1.8); b.pop(); b.at(12.5, 1.6, 2, () => relogio(b, 2.2), -0.5);
      b.at(-13, -0.4, 5, () => livros(b, r, 24, 7));
      jardim(b, 23, 15.8, 190, r, 0.55, (X, Z) => Math.hypot(X - 3, Z - 5.5) < 5.2 || Math.hypot(X + 7, Z - 1) < 4.6);
    } else {
      for (let i = 0; i < 4; i++) b.at(-10.5 + i * 4.1, 0, 5.8 - Math.abs(i - 1.5) * 0.5, () => cama(b, r), 0.08 * (i - 1.5)); for (let i = 0; i < 3; i++) b.at(-7.5 + i * 4.6, 0, -0.4, () => cama(b, r), 0.1);
      b.at(8.2, 0, 7.4, () => banheira(b), 0.5); b.at(10.8, 0, 1.6, () => mesaPosta(b, r));
      jardim(b, 23, 15.8, 70, r, 0.12, (X, Z) => Z < 10 && X > -14 && X < 14);
    }
    b.pop(); return fecha(b, { dirs: 64, size: 2048, bias: 0.12 });
  });
  const alg = []; const ra = rng(8);
  PISOS.forEach(({ x, y, z }, k) => { if (k === 2) return; for (let i = 0; i < (k ? 26 : 64); i++) { const a = ra.range(-0.35, 3.5), q = ra.range(0.98, 1.22), frente = Math.sin(a) > 0.45; alg.push([x + Math.cos(a) * 23 * q, y - (frente ? ra.range(9, 17) : ra.range(2, 8)), z + Math.sin(a) * 16 * q, frente ? ra.range(6, 12.5) : ra.range(12, 27)]); } });
  for (let i = 0; i < 46; i++) alg.push([ra.range(-75, 75), -92 + ra() * 18, ra.range(-88, -70), ra.range(20, 46)]);
  group.add(criarAlgas(alg), criarBolhas([[9, -54, -36, 34], [-20, -84, -52, 60], [30, -80, -58, 58], [-22, -132, -44, 36], [24, -218, -46, 30]], 46));
  scene.add(group);
  return { group, pisos, tris, luzes };
}
