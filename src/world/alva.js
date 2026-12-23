import * as THREE from 'three';
import { Builder, PAT, rng } from './builder.js';
import { bakeVertexLight, SunShadow } from './bake.js';
import { skyArchMaterial } from './materials.js';
import { U } from './glsl.js';
import { LETRAS, ALVA, ALVA_W } from './letras.js';
import * as P from './pecas.js';
import { NOISE, MEDIUM } from './glsl.js';

const { COR } = P;
const TAU = Math.PI * 2;

/* ângulo de frente para fora numa elipse */
const fora = (a, rx, rz) => Math.atan2(Math.cos(a) / rx, Math.sin(a) / rz);

/* casco em gomos, como um lustre: cinta de janelas, bojo, garganta e lanterna */
function casco(b, rx, rz, h, { nervuras = 30, cor = COR.casco, r = null } = {}) {
  const k = rx / 62, e = rz / rx, m = Math.max(k, 0.6);
  const prof = [[0, -58], [3.2, -57.4], [5.0, -54], [5.2, -50], [8, -47.5], [13, -45.4], [17, -41.5], [18, -37.5], [17.4, -35.2], [20, -34.2], [30, -31.6], [41, -26.6], [49, -20], [53.4, -13.6], [54.6, -10.4], [57.2, -9.8], [57.6, -3.4], [60.6, -2.8], [63.6, -1.4], [64.4, -0.9], [64.4, 0]].map(([q, y]) => [q * k, y * h]);
  b.push().s(1, 1, e);
  b.mt(cor, 0.5, 0.3, 0, PAT.PLATE).lathe(prof.slice(0, 15), 96);
  b.mt(COR.branco, 0.8).lathe(prof.slice(14), 96);
  const aro = (j, q, dr = 0.2) => { const p = []; for (let i = 0; i < 84; i++) { const a = (i / 84) * TAU; p.push([Math.cos(a) * (prof[j][0] + dr), prof[j][1], Math.sin(a) * (prof[j][0] + dr)]); } b.tube(p, q * m, 5, true); };
  b.mt(COR.latao, 0.36, 0.95);
  for (let i = 0; i < nervuras; i++) {
    const a = (i / nervuras) * TAU, c = Math.cos(a), s = Math.sin(a), fio = (x, y, q) => b.tube(prof.slice(x, y).map(([w, v]) => [c * (w + 0.18 * k), v, s * (w + 0.18 * k)]), q * m, 4);
    fio(9, 15, 0.26); if (i % 2 === 0) fio(3, 9, 0.24);
    b.push().ry(-a).t(prof[15][0] + 0.1, prof[16][1] - 0.4, 0); // mãos-francesas
    b.extrude([[0, 0], [0, -5 * h], [1.1 * k, -4.2 * h], [1.6 * k, -2 * h], [3.8 * k, 0.6 * h], [3.8 * k, 1.2 * h], [0, 1.2 * h]], 0.5 * m, { back: true }); b.pop();
  }
  for (const [j, q] of [[14, 0.42], [11, 0.24], [8, 0.42], [5, 0.3]]) aro(j, q);
  // cinta de janelas acesas e vigias do bojo
  const nj = nervuras * 2;
  for (let i = 0; i < nj; i++) {
    const a = ((i + 0.5) / nj) * TAU; b.push().ry(-a).t(prof[15][0] + 0.25, prof[15][1] + 0.9 * h, 0).ry(Math.PI / 2).rz(0);
    const w = ((TAU * prof[15][0]) / nj) * 0.44; b.mt('#ffd796', 0.3, 0, 0.7).extrude(P_arch(w, 4.4 * h), 0.45, { sides: false }); b.mt('#e9ddc4', 0.8); P.moldura(b, w, 4.4 * h, 0.3, 0.85, 6); b.mt(COR.latao, 0.36, 0.95); b.pop();
  }
  for (let i = 0; i < nervuras; i++) {
    const a = ((i + 0.5) / nervuras) * TAU, q = prof[12], u = prof[13], d = Math.atan2(u[0] - q[0], u[1] - q[1]);
    b.push().ry(-a).t((q[0] + u[0]) / 2 + 0.1, (q[1] + u[1]) / 2, 0).rz(-Math.PI / 2 - d);
    b.mt(COR.latao, 0.32, 0.95).lathe([[1.25 * m, 0], [1.25 * m, 0.4], [0.9 * m, 0.46]], 12); b.mt('#ffd79a', 0.3, 0, 1.0).lathe([[0.9 * m, 0.3], [0, 0.34]], 12); b.pop();
  }
  if (r) P.pendentes(b, 64.6 * k, 64.6 * k, r, Math.round(16 + rx * 0.5), 9 * h);
  b.pop();
  // garganta: lanterna, esfera e ponteira
  b.at(0, -58 * h, 0, () => {
    b.mt(COR.latao, 0.32, 0.95).lathe([[0, -19], [0.35, -18.4], [0.3, -13], [1.1, -12], [2.4, -10.2], [2.8, -8.2], [2.4, -6.2], [1.0, -4.6], [0.8, -3], [1.9, -2], [3.2, 0.6]].map(([q, y]) => [q * m, y * h]), 20);
    b.mt('#ffe2ad', 0.4, 0, 1.5).at(0, -8.2 * h, 0, () => b.lathe([[2.5 * m, -1.4 * h], [2.92 * m, 0], [2.5 * m, 1.4 * h]], 20));
  });
}

function terraco(b, rx, rz, y, pat, cor) {
  b.mt(cor, 0.9, 0, 0, pat);
  b.surf((u, v) => { const a = -u * TAU, r = v, x = Math.cos(a) * rx * r, z = Math.sin(a) * rz * r; return [x, y, z, 0, 1, 0, x, z]; }, 72, 12);
}

function teatro(b, r) {
  b.mt(COR.pedra, 0.9, 0, 0, PAT.ASHLAR).box(54, 3, 34);
  for (let i = 0; i < 6; i++) b.at(0, 0, 17 + 3 - i * 0.55, () => b.box(26, 0.5 * (i + 1), 0.6, { bottom: false }));
  b.push().t(0, 3, 0);
  // corpo rosa-chá em dois andares, com pilastras
  b.mt('#eab7a0', 0.92).box(48, 17, 27, { bottom: false, seg: 4 });
  b.mt(COR.branco, 0.85);
  for (const y of [8.4, 16.4]) b.at(0, y, 0, () => { b.box(48.7, 0.5, 27.7); b.at(0, 0.5, 0, () => b.box(49.6, 0.35, 28.6)); });
  const lado = (len, dist, n, pula) => {
    for (let i = 0; i <= n; i++) b.at(-len / 2 + (len * i) / n, 0, dist, () => { b.mt(COR.branco, 0.85); b.box(0.95, 8.4, 0.7, { bottom: false, top: false }); b.at(0, 8.9, 0, () => b.box(0.8, 7.5, 0.55, { bottom: false, top: false })); });
    for (let i = 0; i < n; i++) { const x = -len / 2 + (len * (i + 0.5)) / n; if (pula?.(x)) continue; b.at(x, 1.1, dist, () => P.janela(b, 2.1, 5.8)); b.at(x, 10, dist, () => P.janela(b, 1.9, 5.0, { balcao: true })); }
  };
  lado(47, 13.5, 12, (x) => Math.abs(x) < 10);
  for (const s of [-1, 1]) { b.push().ry((s * Math.PI) / 2); lado(26, 24, 7); b.pop(); }
  b.push().ry(Math.PI); lado(47, 13.5, 12); b.pop();
  // pórtico
  b.mt('#eab7a0', 0.92).at(0, 0, 14.5, () => b.box(21, 17, 5, { bottom: false }));
  for (let i = 0; i < 5; i++) b.at(-7.6 + i * 3.8, 0, 17, () => { P.janela(b, 2.4, 6.6, { vidro: '#32231d' }); b.at(0, 9.4, 0, () => P.janela(b, 2.2, 5.8)); });
  b.mt(COR.branco, 0.8);
  for (let i = 0; i < 6; i++) b.at(-9.5 + i * 3.8, 0, 19.4, () => P.coluna(b, 8.3, 0.62));
  for (let i = 0; i < 6; i++) b.at(-9.5 + i * 3.8, 8.9, 19.4, () => P.coluna(b, 7.4, 0.5));
  for (const y of [8.3, 16.3]) b.at(0, y, 17.6, () => b.box(21.6, 0.7, 5));
  b.at(0, 17.0, 14.8, () => b.extrude([[11.4, 0], [0, 4.6], [-11.4, 0]], 5.6, { back: true }));
  b.mt(COR.ouro, 0.28, 1).at(0, 18.2, 20.2, () => { const p = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; p.push([Math.cos(a) * 1.5, Math.sin(a) * 1.5]); } b.extrude(p, 0.5); for (let i = 1; i < 10; i++) { const a = (i / 10) * Math.PI; b.push().rz(a - Math.PI / 2).t(0, 1.8, 0).box(0.16, 1.1 + (i % 2) * 0.7, 0.3).pop(); } });
  // platibanda e vasos
  b.mt(COR.reboco, 0.9).at(0, 17.2, 0, () => b.box(47, 1.5, 26, { bottom: false }));
  b.mt(COR.branco, 0.8);
  for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) b.at(-23 + 4.6 * i, 18.7, s * 12.8, () => b.lathe([[0.3, 0], [0.2, 0.4], [0.62, 1.1], [0.55, 1.6], [0.1, 2.0], [0, 2.4]], 8));
  // tambor e cúpula de azulejo
  b.push().t(0, 18.6, -1);
  b.mt(COR.reboco, 0.9).cyl(13.2, 13.2, 1.2, 40);
  b.at(0, 1.2, 0, () => { b.mt('#eab7a0', 0.9).cyl(11.6, 11.6, 6.6, 40, { cap: false }); });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.push().ry(a).t(0, 1.2, 12.0); b.mt(COR.branco, 0.8); P.coluna(b, 6.4, 0.42, 8); b.pop(); b.push().ry(a + TAU / 32).t(0, 2.0, 11.62); P.janela(b, 1.7, 4.4); b.pop(); }
  b.mt(COR.branco, 0.8).at(0, 7.8, 0, () => b.lathe([[11.6, 0], [13.0, 0.2], [13.2, 0.9], [12.6, 1.2]], 48));
  const dom = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * 1.5; dom.push([12.2 * Math.cos(a), 9 + 14.8 * Math.sin(a)]); }
  b.mt(COR.cobalto, 0.22, 0.05, 0, PAT.SCALE).lathe(dom, 64);
  b.mt(COR.ouro, 0.26, 1);
  for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU; b.tube(dom.map(([r, y]) => [Math.cos(a) * (r + 0.05), y, Math.sin(a) * (r + 0.05)]), 0.27, 5); }
  b.at(0, 23.4, 0, () => {
    b.mt(COR.branco, 0.8).cyl(2.6, 2.6, 0.6, 16);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.at(Math.cos(a) * 1.9, 0.6, Math.sin(a) * 1.9, () => P.coluna(b, 3.6, 0.2, 6)); }
    b.mt('#ffe0a6', 0.4, 0, 0.9).at(0, 0.6, 0, () => b.cyl(0.8, 0.8, 3.4, 8));
    b.mt(COR.ouro, 0.24, 1).at(0, 4.2, 0, () => b.lathe([[2.5, 0], [2.5, 0.35], [2.1, 1.2], [1.0, 2.3], [0.35, 2.9], [0.6, 3.4], [0.35, 3.9], [0.12, 4.4], [0.05, 8.2], [0, 8.4]], 18));
  });
  b.pop();
  // torreões nos cantos
  for (const sx of [-1, 1]) b.at(sx * 21.4, 17.2, 10.6, () => {
    b.mt('#eab7a0', 0.9).box(5.4, 4.6, 5.4, { bottom: false }); b.mt(COR.branco, 0.8).at(0, 4.6, 0, () => b.box(6.1, 0.5, 6.1));
    for (const a of [0, 1, 2, 3]) { b.push().ry((a * Math.PI) / 2).t(0, 0.8, 2.72); P.janela(b, 1.9, 3.2); b.pop(); }
    b.mt(COR.cobalto, 0.24, 0.05, 0, PAT.SCALE).at(0, 5.1, 0, () => b.lathe([[2.75, 0], [2.6, 1.2], [1.9, 2.7], [0.8, 3.7], [0.2, 4.1]], 24));
    b.mt(COR.ouro, 0.26, 1).at(0, 9.1, 0, () => b.lathe([[0.4, 0], [0.55, 0.4], [0.1, 0.9], [0.04, 2.6], [0, 2.7]], 8));
  });
  b.pop();
}

function torreRelogio(b) {
  b.mt(COR.pedra, 0.9, 0, 0, PAT.ASHLAR).box(12.4, 4, 12.4);
  b.mt('#f0d9ad', 0.9).at(0, 4, 0, () => b.box(9.4, 34, 9.4, { bottom: false, seg: 4 }));
  b.mt(COR.branco, 0.82);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * 4.4, 4, z * 4.4, () => b.box(1.3, 34, 1.3, { bottom: false, top: false }));
  for (const y of [13, 24, 37]) b.at(0, y, 0, () => b.box(10.8, 0.7, 10.8));
  for (let f = 0; f < 4; f++) {
    b.push().ry((f * Math.PI) / 2).t(0, 0, 4.7);
    for (const y of [5.4, 14.6]) b.at(0, y, 0, () => P.janela(b, 2.4, 6.6, { balcao: y > 10 }));
    b.at(0, 30.6, 0.05, () => {
      b.push().rx(Math.PI / 2); b.mt(COR.ouro, 0.28, 1).lathe([[3.6, 0], [3.6, 0.5], [3.1, 0.62]], 32); b.mt('#fff3d6', 0.5, 0, 0.42).lathe([[3.1, 0.35], [0, 0.35]], 32); b.pop();
      b.mt('#20262c', 0.6); for (let i = 0; i < 12; i++) { b.push().rz((i / 12) * TAU).t(0, 2.3, 0.36).box(i % 3 ? 0.14 : 0.3, 0.56, 0.08).pop(); }
      b.push().rz(-0.86).t(0, -0.3, 0.42).box(0.3, 1.9, 0.08).pop(); b.push().rz(1.9).t(0, -0.3, 0.46).box(0.2, 2.7, 0.08).pop();
    });
    b.pop();
  }
  b.at(0, 37.7, 0, () => {
    b.mt('#f0d9ad', 0.9); for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * 3.7, 0, z * 3.7, () => b.box(1.9, 8, 1.9));
    for (let f = 0; f < 4; f++) { b.push().ry((f * Math.PI) / 2).t(0, 0, 4.0); b.mt(COR.branco, 0.82); P.moldura(b, 4.6, 7.2, 0.7, 0.6); b.pop(); }
    b.mt(COR.ouro, 0.3, 1).at(0, 3.2, 0, () => b.lathe([[1.7, 0], [1.25, 0.6], [1.0, 1.8], [0.5, 2.5], [0, 2.6]], 16)); // sino
    b.mt(COR.branco, 0.82).at(0, 8, 0, () => b.box(10.6, 0.8, 10.6));
    b.mt(COR.cobre, 0.4, 0.3, 0, PAT.SCALE).at(0, 8.8, 0, () => { b.push().ry(Math.PI / 8); b.lathe([[5.4, 0], [5.1, 1.0], [3.7, 3.2], [2.6, 5.2], [1.5, 9.5], [0.4, 16]], 8, { smooth: false }); b.pop(); });
    b.mt(COR.ouro, 0.26, 1).at(0, 24.6, 0, () => b.lathe([[0.3, 0], [0.7, 0.6], [0.3, 1.2], [0.06, 1.8], [0.03, 5], [0, 5.1]], 8));
  });
}

function estufa(b, r) {
  const vid = '#bfe0dd';
  b.mt(COR.pedra, 0.9, 0, 0, PAT.ASHLAR); b.box(46, 1.4, 13); b.cyl(12.4, 12.4, 1.4, 36);
  for (const s of [-1, 1]) {
    b.push().t(s * 16, 1.4, 0);
    b.mt(vid, 0.08, 0, 0, PAT.GLASS).surf((u, v) => { const a = u * Math.PI, c = Math.cos(a), q = Math.sin(a); return [(v - 0.5) * 13, 2 + q * 5.6, c * 5.8, 0, q, c, u * 18, v * 13]; }, 14, 8);
    for (const z of [-1, 1]) b.at(0, 0, z * 5.8, () => b.box(13, 2, 0.12, { seg: 3 }));
    b.mt('#f6f3ea', 0.5, 0.1);
    for (let i = 0; i <= 7; i++) { const x = -6.5 + (13 * i) / 7, p = [[x, 0, 5.86]]; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI; p.push([x, 2 + Math.sin(a) * 5.68, Math.cos(a) * 5.88]); } p.push([x, 0, -5.86]); b.tube(p, 0.15, 4); }
    for (const k of [0, 2, 4, 6, 8, 10, 12]) { const a = (k / 12) * Math.PI; b.tube([[-6.6, 2 + Math.sin(a) * 5.68, Math.cos(a) * 5.88], [6.6, 2 + Math.sin(a) * 5.68, Math.cos(a) * 5.88]], 0.1, 4); }
    b.pop();
  }
  const prof = [[10.6, 1.4], [10.6, 7]]; for (let i = 1; i <= 12; i++) { const a = (i / 12) * 1.42; prof.push([10.6 * Math.cos(a), 7 + 11.5 * Math.sin(a)]); }
  b.mt(vid, 0.08, 0, 0, PAT.GLASS).lathe(prof, 40);
  b.mt('#f6f3ea', 0.5, 0.1);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.tube(prof.map(([q, y]) => [Math.cos(a) * (q + 0.05), y, Math.sin(a) * (q + 0.05)]), 0.17, 4); }
  for (const [q, y] of [prof[1], prof[4], prof[7], prof[10]]) { const p = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; p.push([Math.cos(a) * (q + 0.06), y, Math.sin(a) * (q + 0.06)]); } b.tube(p, 0.2, 4, true); }
  b.mt(COR.ouro, 0.28, 1).at(0, 18.2, 0, () => b.lathe([[1.8, 0], [1.6, 0.8], [0.6, 1.4], [0.9, 2.2], [0.3, 3], [0.05, 3.6], [0.03, 6], [0, 6.1]], 14));
}

function coreto(b) {
  b.mt(COR.pedra, 0.9, 0, 0, PAT.ASHLAR).push().ry(Math.PI / 8).cyl(4.6, 4.6, 1.2, 8).pop();
  b.mt(COR.branco, 0.7); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; b.at(Math.cos(a) * 3.9, 1.2, Math.sin(a) * 3.9, () => P.coluna(b, 4.2, 0.15, 6)); }
  b.mt(COR.mar, 0.4, 0.2, 0, PAT.SCALE).push().ry(Math.PI / 8).t(0, 5.4, 0).lathe([[4.9, 0], [4.7, 0.3], [3.4, 1.0], [2.0, 2.2], [1.2, 3.4], [0.3, 4.0]], 8, { smooth: false }).pop();
  b.mt(COR.ouro, 0.28, 1).at(0, 9.3, 0, () => b.lathe([[0.3, 0], [0.5, 0.4], [0.1, 0.9], [0, 2]], 8));
}

function bonde(b) {
  b.mt('#e8b53a', 0.6).at(0, 0.9, 0, () => b.box(8.4, 1.1, 2.4)); b.mt('#f4ead0', 0.6).at(0, 3.3, 0, () => b.box(9.2, 0.35, 2.8));
  for (let i = 0; i <= 6; i++) for (const z of [-1, 1]) b.at(-3.9 + 1.3 * i, 2, z * 1.1, () => b.box(0.14, 1.3, 0.14));
  b.mt('#7b2f26', 0.7).at(0, 0.45, 0, () => b.box(7.6, 0.5, 2.0));
  b.mt(COR.ferro, 0.5, 0.6); for (const x of [-2.4, 2.4]) b.push().t(x, 0.45, 1.1).rx(Math.PI / 2).cyl(0.45, 0.45, 0.12, 10).pop();
  b.tube([[1, 3.6, 0], [-1.6, 5.6, 0]], 0.06, 4);
}

function lateralFlores(b, rx, rz, y, r, n) {
  for (let i = 0; i < n; i++) { const a = r() * TAU; b.at(Math.cos(a) * rx, y, Math.sin(a) * rz, () => P.copa(b, r.range(0.8, 1.5), r, r.pick([['#d9553f', '#e8715a'], ['#5d8b41', '#6fa04c'], ['#d65f95', '#eaa0c2'], ['#5d8b41', '#4d7a35']]), 5, 0.5)); }
}

/** Ilha principal */
function ilhaCentral(b, r) {
  const rx = 80, rz = 58;
  casco(b, rx, rz, 1.0, { r });
  terraco(b, rx, rz, 0, PAT.MOSAIC, '#efe6d2');
  b.mt(COR.branco, 0.85); P.anel(b, rx - 1.0, rz - 1.0, 1.0, 0, 0.35); P.balaustrada(b, rx - 0.6, rz - 0.6, 0.35); P.anel(b, rx - 1.0, rz - 1.0, 0.8, 1.4, 0.26);
  // segundo terraço com arrimo em arcos cegos e escadaria
  const sx = 52, sz = 36, H = 9.5;
  b.push().s(1, 1, sz / sx); b.mt(COR.pedra, 0.92, 0, 0, PAT.ASHLAR).lathe([[sx, 0], [sx, H]], 96); b.pop();
  terraco(b, sx, sz, H, PAT.NONE, '#e4d6b8');
  b.mt(COR.branco, 0.85); P.anel(b, sx - 0.6, sz - 0.6, 1.1, H - 0.4, 0.7); P.balaustrada(b, sx - 0.2, sz - 0.2, H + 0.3, 0.95, (a) => Math.abs(a - Math.PI / 2) < 0.2); P.anel(b, sx - 0.6, sz - 0.6, 0.8, H + 1.35, 0.24);
  for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; if (Math.abs(a - Math.PI / 2) < 0.24) continue; b.push().t(Math.cos(a) * sx, 0.3, Math.sin(a) * sz).ry(fora(a, sx, sz)); b.mt('#a8916c', 0.95).extrude(P_arch(3.6, 6.8), 0.12, { sides: false }); b.mt(COR.branco, 0.85); P.moldura(b, 3.6, 6.8, 0.45, 0.4); b.pop(); }
  for (let i = 0; i < 19; i++) b.mt(COR.branco, 0.9).at(0, 0, sz - 1.5 + (19 - i) * 0.62, () => b.box(19, 0.5 * (i + 1), 0.64, { bottom: false }));
  for (const s of [-1, 1]) b.mt(COR.pedra, 0.9).at(s * 10.3, 0, sz + 4.6, () => { b.box(1.6, 5.4, 13); b.mt(COR.branco, 0.8).at(0, 5.4, 5.4, () => b.lathe([[0.6, 0], [0.4, 0.8], [1.3, 2], [1.15, 2.8], [0.2, 3.4], [0, 3.6]], 12)); });
  b.at(0, H, -7, () => teatro(b, r));
  b.at(39.5, H - 1, 5, () => torreRelogio(b));
  // sobrados em arco, de frente para fora
  const cores = [COR.rosa, COR.ocre, COR.mar, COR.manteiga, COR.coral, COR.ceu, COR.menta, COR.lilas];
  let c = 0;
  const fileira = (a0, a1, ex, ez) => {
    let a = a0; while (a < a1) {
      const w = r.range(7.2, 10.2), step = w / Math.hypot(Math.sin(a) * ex, Math.cos(a) * ez), m = a + step / 2;
      b.push().t(Math.cos(m) * ex, 0, Math.sin(m) * ez).ry(fora(m, ex, ez));
      P.sobrado(b, w - 0.15, 9.5, r() < 0.42 ? 3 : 2, cores[c++ % cores.length], r); b.pop(); a += step;
    }
  };
  fileira(1.98, 3.75, 66, 45.5); fileira(-0.66, 1.16, 66, 45.5); fileira(4.1, 5.35, 66, 45.5);
  b.at(-17, 0, 49, () => coreto(b)); 
  // palmeiras em alameda, ipês, postes, gente
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.at(s * (13.5 + i * 0.9), 0, sz + 3 + i * 4.6, () => P.palmeira(b, r.range(15, 19), r));
  for (let i = 0; i < 26; i++) { const a = 0.32 + (i / 25) * (Math.PI - 0.64); if (Math.abs(a - Math.PI / 2) < 0.3) continue; b.at(Math.cos(a) * (sx - 3), H, Math.sin(a) * (sz - 3), () => P.palmeira(b, r.range(12, 17), r)); }
  for (const [x, z, h, t] of [[-34, 14, 11, 'amarelo'], [-41, 2, 9, 'rosa'], [-27, 22, 8.5, 'amarelo'], [27, 20, 8.5, 'rosa'], [31, 11, 7.5, 'amarelo'], [-44, -9, 9, 'verde']]) b.at(x, H, z, () => P.ipe(b, h, r, t));
  for (const [x, z, h, t] of [[-29, 47, 8, 'rosa'], [25, 49, 8.5, 'amarelo'], [34, 45.5, 7, 'verde'], [-37, 44, 7, 'amarelo']]) b.at(x, 0, z, () => P.ipe(b, h, r, t));
  for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.at(Math.cos(a) * (rx - 3), 0.05, Math.sin(a) * (rz - 3), () => { P.poste(b); }); if (i % 3 === 0) b.light(Math.cos(a) * (rx - 3), 5.4, Math.sin(a) * (rz - 3), '#ffc074', 26); }
  for (let i = 0; i < 70; i++) { const a = r.range(0.7, 2.5), q = r.range(0.86, 0.96); b.at(Math.cos(a) * rx * q, 0.05, Math.sin(a) * rz * q, () => P.gente(b, r)); }
  for (let i = 0; i < 26; i++) b.at(r.range(-24, 24), H, r.range(17, 32), () => P.gente(b, r));
  lateralFlores(b, rx - 2.2, rz - 2.2, 0.3, r, 60); lateralFlores(b, sx - 1.8, sz - 1.8, H + 0.2, r, 34);
  // bandeirinhas
  const cb = ['#d9553f', '#f4b91a', '#2f7f86', '#f7efdf', '#d65f95'];
  for (const [p, q] of [[[-12, 7, 52], [12, 7, 52]], [[-14, 9, 44], [14, 9, 44]], [[12, 7, 52], [34, 9, 46]], [[-12, 7, 52], [-34, 9, 46]]]) {
    b.mt(COR.ferro, 0.7).cable(p, q, 1.6, 0.05, 12);
    for (let i = 1; i < 26; i++) { const t = i / 26, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t - 6.4 * t * (1 - t), z = p[2] + (q[2] - p[2]) * t; b.mt(cb[i % 5], 0.8, 0, 0, PAT.CLOTH); const A = b.v(x - 0.36, y, z, 0, 0, 1, 0, 0), B = b.v(x + 0.36, y, z, 0, 0, 1, 1, 0), C = b.v(x, y - 0.95, z, 0, 0, 1, 0.5, 0.6); b.tri(A, C, B); }
  }
  // luz do teatro e da torre à noite
  for (const x of [-18, -9, 0, 9, 18]) b.light(x, H + 5, 16, '#ffb765', 60);
  b.light(39.5, H + 30, 12, '#ffd08a', 80); b.light(0, H + 24, 14, '#ffc27a', 120);
}
const P_arch = (w, h) => { const r = w / 2, p = [[r, 0]]; for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); } p.push([-r, 0]); return p; };

function ilhaEstufa(b, r) {
  casco(b, 36, 29, 0.72, { nervuras: 22, cor: '#8a4f3a', r });
  terraco(b, 36, 29, 0, PAT.NONE, '#8fae62');
  b.mt(COR.branco, 0.85); P.anel(b, 35, 28, 1, 0, 0.35); P.balaustrada(b, 35.4, 28.4, 0.35); P.anel(b, 35, 28, 0.8, 1.4, 0.26);
  b.at(0, 0, -2, () => estufa(b, r));
  for (let i = 0; i < 18; i++) { const a = r.range(0.2, 2.95) + (i % 4 === 0 ? 3 : 0); b.at(Math.cos(a) * 30, 0, Math.sin(a) * 23, () => (i % 3 === 0 ? P.ipe(b, r.range(6, 9), r, r.pick(['amarelo', 'rosa', 'verde'])) : P.palmeira(b, r.range(9, 14), r))); }
  for (let i = 0; i < 18; i++) b.at(Math.cos(i) * 32, 0, Math.sin(i) * 25, () => P.gente(b, r));
  lateralFlores(b, 33.5, 26.5, 0.2, r, 34);
}

function ilhaCasario(b, r, n = 1) {
  casco(b, 30, 26, 0.66, { nervuras: 20, r });
  terraco(b, 30, 26, 0, PAT.NONE, '#e4d6b8');
  b.mt(COR.branco, 0.85); P.anel(b, 29, 25, 1, 0, 0.35); P.balaustrada(b, 29.4, 25.4, 0.35); P.anel(b, 29, 25, 0.8, 1.4, 0.26);
  const cores = [COR.ceu, COR.manteiga, COR.rosa, COR.menta, COR.coral, COR.ocre, COR.mar, COR.lilas]; let k = n;
  for (const [y, q, m] of [[0, 21, 9], [6, 9.5, 5]]) {
    if (y) { b.mt(COR.pedra, 0.9, 0, 0, PAT.ASHLAR).cyl(14.5, 14.5, y, 36); }
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU + 0.3; b.push().t(Math.cos(a) * q, y, Math.sin(a) * q * 0.86).ry(Math.PI / 2 - a); P.sobrado(b, 8.6, 8, y ? 3 : 2, cores[k++ % 8], r); b.pop(); }
  }
  b.at(0, 6, 0, () => { b.mt('#f3e2bd', 0.9).cyl(4.2, 4.2, 20, 20); b.mt(COR.branco, 0.8).at(0, 20, 0, () => b.lathe([[4.3, 0], [5.4, 0.4], [5.4, 1]], 24)); b.mt(COR.cobre, 0.35, 0.35, 0, PAT.SCALE).at(0, 21, 0, () => b.lathe([[4.7, 0], [4.6, 1.4], [3.8, 3.6], [2.1, 5.2], [0, 5.8]], 28)); b.mt(COR.ouro, 0.3, 1).at(0, 26.4, 0, () => b.lathe([[0.4, 0], [0.1, 0.8], [0, 4]], 7)); for (let i = 0; i < 8; i++) { b.push().ry((i / 8) * TAU).t(0, 12.4, 4.12); P.janela(b, 1.4, 4.4); b.pop(); } });
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.25; b.at(Math.cos(a) * 26.5, 0, Math.sin(a) * 22.6, () => P.palmeira(b, r.range(9, 13), r)); }
}

/* ilhotas do horizonte: menos peças, mesma silhueta */
function ilhota(b, r, s) {
  casco(b, 30, 26, 0.62, { nervuras: 12 });
  terraco(b, 30, 26, 0, PAT.NONE, '#d9ccb0');
  const cores = [COR.rosa, COR.manteiga, COR.ceu, COR.ocre];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, q = 19; b.push().t(Math.cos(a) * q, 0, Math.sin(a) * q * 0.86).ry(Math.PI / 2 - a); b.mt(cores[i % 4], 0.9).box(9, r.range(8, 15), 8); b.pop(); }
  b.mt('#ecd9b2', 0.9).box(11, 30, 11); b.mt(s % 2 ? COR.cobre : COR.cobalto, 0.3, 0.2, 0, PAT.SCALE).at(0, 30, 0, () => b.lathe([[6.2, 0], [6, 2.2], [4.4, 5.4], [1.4, 8.2], [0.2, 12], [0, 17]], 20));
}

export function criarAlva(renderer, scene) {
  const r = rng(1911), b = new Builder();
  const central = [38, 402, -262], oeste = [-158, 424, -470], leste = [172, 418, -372];
  b.at(...central, () => ilhaCentral(b, r));
  b.at(...oeste, () => ilhaEstufa(b, r), 0.12);
  b.at(...leste, () => ilhaCasario(b, r), -0.3);

  // arcos ligando as ilhas, com o bonde em cima
  b.push().t(-71.6, 388.5, -378.5).ry(-0.816).rz(-0.117);
  b.mt(COR.branco, 0.92); const V = P.arcada(b, 19, 7.6, 2.2, 14, 5); b.at(0, 14, 0, () => { b.box(V, 0.7, 5.8); P.arcada(b, 19, 7.6, 2.2, 9.6, 4.4, 1); });
  b.at(0, 23.6, 0, () => { b.box(V, 0.6, 5.4); for (const z of [-1, 1]) b.at(0, 0.6, z * 2.5, () => b.box(V, 0.8, 0.25)); b.at(14, 0.6, 0, () => bonde(b)); b.at(-22, 0.6, 0, () => bonde(b)); });
  b.pop();

  // ilhotas ao longe
  for (const [x, y, z, s, a] of [[-330, 428, -720, 1.3, 0], [300, 452, -860, 1.5, 1], [-90, 470, -1050, 1.35, 2], [560, 420, -1150, 1.8, 3], [-560, 470, -1300, 1.9, 4]]) { b.push().t(x, y, z).s(s); ilhota(b, r, a); b.pop(); }

  // dirigíveis e balões que sustentam a cidade
  b.push().t(104, 494, -300).ry(-0.32); P.dirigivel(b, 86, 11, '#d9694d', COR.seda); b.pop();
  b.push().t(-172, 502, -490).ry(0.2); P.dirigivel(b, 74, 9.5, '#3f8f95', COR.seda); b.pop();
  b.push().t(-318, 556, -700).ry(-0.3); P.dirigivel(b, 90, 12, '#e7ab49', COR.seda); b.pop();
  b.mt(COR.ferro, 0.6, 0.3);
  for (const [p, q] of [[[84, 488, -298], [64, 414, -250]], [[128, 488, -306], [104, 404, -262]], [[104, 484, -300], [92, 404, -285]], [[-190, 494, -490], [-184, 426, -472]], [[-152, 494, -494], [-134, 426, -478]]]) b.tube([p, q], 0.16, 4);
  const bl = [[-46, 474, -330, 7, '#e7ab49'], [-22, 492, -380, 5.5, '#d65f95'], [176, 466, -372, 8, '#58a9a4'], [196, 480, -400, 6, '#d9694d'], [150, 458, -396, 5, '#f1d58a'], [-196, 452, -420, 7, '#b99ac0'], [250, 500, -560, 9, '#d9694d'], [-250, 486, -520, 8, '#7fb1cf'], [10, 520, -620, 9, '#e7ab49']];
  bl.forEach(([x, y, z, R, c]) => b.at(x, y, z, () => P.balaoRedondo(b, R, c, COR.seda)));

  // cabos do bondinho
  b.mt('#2a3236', 0.6, 0.5);
  const cabos = [[[80, 446, -262], [160, 440, -366], 5], [[-176, 446, -470], [-330, 470, -280], 10]];
  cabos.forEach(([p, q, s]) => { b.cable(p, q, s, 0.13, 26); b.cable([p[0], p[1] - 0.8, p[2] + 1.4], [q[0], q[1] - 0.8, q[2] + 1.4], s, 0.13, 26); });

  const geo = b.geometry();
  const bake = bakeVertexLight(renderer, geo, { dirs: 80, size: 2048, lights: b.lights, bias: 0.7 });
  const shadow = new SunShadow(4096);
  const mat = skyArchMaterial(bake, shadow);
  const group = new THREE.Group();
  const cidade = new THREE.Mesh(geo, mat); cidade.frustumCulled = false; group.add(cidade);

  // letreiro ALVA atrás da cidade
  const lb = new Builder(), HL = 140;
  lb.push().t((-ALVA_W * HL) / 2 + 2, 450, -580).s(HL, HL, 1);
  for (const [l, x] of ALVA) {
    const L = LETRAS[l];
    lb.at(x, 0, 0, () => {
      lb.mt('#fff4dc', 0.6); L.partes.forEach(({ p, furos }) => lb.extrude(p, 11, { holes: furos }));
      if (L.sol) lb.mt('#ffc257', 0.5, 0, 0.5).extrude(L.sol, 6);
    });
  }
  lb.pop();
  const lgeo = lb.geometry();
  const letreiro = new THREE.Mesh(lgeo, skyArchMaterial(bakeVertexLight(renderer, lgeo, { dirs: 32, size: 512 }), shadow));
  letreiro.frustumCulled = false; group.add(letreiro);

  // ---- o que se mexe: bondinhos, hélices, dirigível de passeio, garças
  const matSolto = skyArchMaterial(null, shadow);
  const solta = (f) => { const q = new Builder(); f(q); const m = new THREE.Mesh(q.geometry(), matSolto); group.add(m); return m; };
  const bondinho = (cor) => (q) => { q.mt(cor, 0.5).at(0, -5.4, 0, () => q.box(5.2, 1.3, 2.6)); q.mt('#f7efdf', 0.6).at(0, -2.9, 0, () => { q.box(5.6, 0.3, 3); q.at(0, 0.3, 0, () => q.box(4.4, 0.2, 2.2)); }); q.mt('#2a4454', 0.15, 0, 0, PAT.GLASS).at(0, -4.1, 0, () => q.box(5.0, 1.2, 2.4)); q.mt(cor, 0.5); for (let i = 0; i <= 4; i++) for (const z of [-1, 1]) q.at(-2.5 + i * 1.25, -4.1, z * 1.24, () => q.box(0.16, 1.2, 0.12)); q.mt(COR.ferro, 0.5, 0.6).tube([[0, -2.6, 0], [0.3, -1.2, 0.3], [0, 0, 0]], 0.13, 5).box(1.6, 0.3, 0.5, { y: -0.1 }); };
  const carros = [solta(bondinho('#d9553f')), solta(bondinho('#e8b53a'))];
  const helices = []; for (const g of [0.28, 0.98, 2.16, 2.86, 4.2, 5.2]) {
    const cg = Math.cos(g), sg = Math.sin(g), px = central[0] + cg * 73, pz = central[2] + sg * 52, py = central[1] - 27;
    const m = solta((q) => { for (let i = 0; i < 5; i++) { q.push().ry((i * TAU) / 5); q.mt('#8a5a38', 0.45); q.surf((u, v) => { const x = 0.6 + u * 6.6, w = (0.9 + 1.1 * Math.sin(Math.min(1, u * 1.1) * Math.PI)) * (v - 0.5), tw = 0.6 - u * 0.35; return [x, -Math.sin(tw) * w, Math.cos(tw) * w, 0, 1, 0, x, w]; }, 8, 2); q.pop(); } });
    m.position.set(px, py, pz); helices.push(m);
    solta((q) => {
      const aro = (R, y) => { const p = []; for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; p.push([px + Math.cos(a) * R, py + y, pz + Math.sin(a) * R]); } return p; };
      q.mt('#f7efdf', 0.6).push().t(px, py, pz).lathe([[7.7, -1.1], [8.1, -1.1], [8.4, 0], [8.1, 1.1], [7.7, 1.1], [7.7, -1.1]], 44, { smooth: false }).pop();
      q.mt(COR.latao, 0.34, 0.95); q.tube(aro(8.15, 1.2), 0.24, 5, true); q.tube(aro(8.15, -1.2), 0.24, 5, true);
      q.push().t(px, py, pz).lathe([[0, -2.0], [0.8, -1.6], [1.1, 0], [0.9, 1.0], [0.35, 1.8], [0, 2.0]], 14).pop();
      for (let i = 0; i < 4; i++) { const a = g + 0.4 + (i * TAU) / 4; q.tube([[px, py + 1.2, pz], [px + Math.cos(a) * 7.8, py + 0.9, pz + Math.sin(a) * 7.8]], 0.16, 4); }
      q.tube([[px - cg * 7.9, py + 0.4, pz - sg * 7.9], [px - cg * 12, py + 1.6, pz - sg * 12], [px - cg * 15, py + 6, pz - sg * 14], [px - cg * 15.4, py + 13, pz - sg * 14.4]], (t) => 0.62 + 0.4 * t, 8);
    });
  }
  const passeio = solta((q) => P.dirigivel(q, 98, 13, '#c9566f', '#f7efdf'));
  const gp = new THREE.InstancedBufferGeometry();
  gp.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.02, 2.0, 0.17, 0.1, 0.6, -0.17, 0.1, 0.6, 0, 0.05, -1.5, 0, -0.16, 0.3, ...[1, -1].flatMap((e) => [e * 0.1, 0.08, 0.62, e * 0.1, 0.08, -0.34, e * 1.1, 0.08, 0.86, e * 1.1, 0.08, 0.06, e * 1.9, 0.08, 0.6, e * 1.9, 0.08, 0.12, e * 2.75, 0.08, -0.2])], 3));
  gp.setIndex([0, 1, 2, 1, 3, 2, 0, 4, 1, 0, 2, 4, 4, 3, 1, 4, 2, 3, ...[5, 12].flatMap((o) => [o, o + 2, o + 3, o, o + 3, o + 1, o + 2, o + 4, o + 5, o + 2, o + 5, o + 3, o + 4, o + 6, o + 5])]);
  const sg = []; for (let i = 0; i < 46; i++) sg.push(r(), r(), r(), r()); gp.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(sg), 4)); gp.instanceCount = 46;
  const garcas = new THREE.Mesh(gp, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `attribute vec4 aS; varying vec3 vW; varying float vA; ${MEDIUM} vec3 cam(float a){ return vec3(-20.+cos(a)*150.,462.+sin(a*2.)*22.,-300.+sin(a)*110.); } void main(){ float a=uTime*.045-aS.x*.42+step(.55,aS.w)*3.; vec3 o=(aS.yzw-.5)*vec3(46.,16.,30.); vec3 p=cam(a)+o, f=normalize(cam(a+.02)-cam(a)); vec3 rr=normalize(cross(vec3(0,1,0),f)), u=cross(f,rr); vec3 l=position; float fq=uTime*(4.2+aS.z*1.6)+aS.x*40., pl=smoothstep(-.5,.5,sin(uTime*.5+aS.y*20.)), ax=abs(l.x), b=sin(fq)*pl, b2=sin(fq-1.)*pl; l.y+=min(ax,1.1)*(.22+b*.55)+max(ax-1.1,0.)*(-.20+b2*.75); l*=.62+.34*aS.y; vA=b*.5+smoothstep(1.6,2.7,ax)*-1.4; vec4 w=vec4(p+rr*l.x+u*l.y+f*l.z,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 vW; varying float vA; ${NOISE} ${MEDIUM} void main(){ vec3 c=mix(vec3(.80,.78,.76),vec3(.10,.07,.12),uDusk)*(.92+.30*vA); gl_FragColor=vec4(applyMedium(c,vW),1.); }` })); garcas.frustumCulled = false; group.add(garcas);
  const nocabo = ([p, q, s], t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - s * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
  const anima = (t) => {
    carros.forEach((m, i) => { const k = 0.5 + 0.44 * Math.sin(t * 0.035 + i * 2.1), c = cabos[i], [x, y, z] = nocabo(c, k); m.position.set(x, y, z); m.rotation.y = Math.atan2(-(c[1][2] - c[0][2]), c[1][0] - c[0][0]); m.rotation.z = Math.sin(t * 0.8 + i) * 0.03; });
    helices.forEach((m, i) => { m.rotation.y = t * (i % 2 ? 2.4 : -2.4) + i; });
    const a = t * 0.016 + 3.75; passeio.position.set(-20 + Math.cos(a) * 330, 536 + Math.sin(t * 0.13) * 4, -860 + Math.sin(a) * 150); passeio.rotation.set(0, Math.atan2(-Math.cos(a) * 150, -Math.sin(a) * 330), Math.sin(t * 0.13) * 0.03);
  };
  anima(10);

  scene.add(group);
  const sombra = () => shadow.render(renderer, [cidade], U.uSunDir.value, new THREE.Vector3(30, 430, -310), 260);
  sombra();
  return { group, cidade, letreiro, sombra, anima, tris: geo.index.count / 3 };
}
