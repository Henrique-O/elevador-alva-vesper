import { PAT, archPts, rng } from './builder.js';

/** Peças de arquitetura e paisagem usadas nas duas cidades. */
export const COR = {
  pedra: '#e6d7b8', reboco: '#f0e4cb', branco: '#f7efdf', base: '#c9b592', telha: '#b9583a', cobalto: '#1f4e8c', cobre: '#4f9484',
  ouro: '#dba847', latao: '#a98a52', ferro: '#1f3b40', casco: '#2b6068', madeira: '#7a4e31', folha: '#4d7a35', vidro: '#28465a',
  rosa: '#e59c8c', ocre: '#e7ab49', mar: '#58a9a4', ceu: '#7fb1cf', coral: '#d9694d', menta: '#a9cba2', lilas: '#b99ac0', manteiga: '#f1d58a',
  ipe: '#f4b91a', iperosa: '#d65f95', seda: '#f2e3c2',
};
const TAU = Math.PI * 2;

export function moldura(b, w, h, t, d, n = 7) {
  const o = archPts(w + t * 2, h + t, n), i = archPts(w, h, n).reverse();
  return b.extrude([...o, ...i], d);
}
export function janela(b, w, h, o = {}) {
  const { balcao = false, aro = COR.branco, vidro = COR.vidro, reta = false } = o;
  const inner = reta ? [[w / 2, 0], [w / 2, h], [-w / 2, h], [-w / 2, 0]] : archPts(w, h, 6);
  b.mt(vidro, 0.12, 0, 0, PAT.GLASS).extrude(inner, 0.05, { sides: false });
  b.mt(aro, 0.8);
  if (reta) { const W = w + 0.4, H = h + 0.2; b.extrude([[W / 2, 0], [W / 2, H], [-W / 2, H], [-W / 2, 0], [-w / 2, 0], [-w / 2, h], [w / 2, h], [w / 2, 0]], 0.28); }
  else moldura(b, w, h, 0.2, 0.28, 6);
  b.box(0.09, h - 0.1, 0.12, { bottom: false, top: false, seg: 99 });
  b.at(0, h * 0.42, 0, () => b.box(w, 0.09, 0.12, { seg: 99 }));
  if (balcao) {
    b.at(0, -0.12, 0.45, () => b.box(w + 1.1, 0.16, 0.95, { seg: 99 }));
    b.mt(COR.ferro, 0.5, 0.4);
    b.at(0, 1.0, 0.88, () => b.box(w + 1.05, 0.08, 0.08, { seg: 99 }));
    for (let i = 0; i < 8; i++) b.at(-(w + 1) / 2 + ((w + 1) * i) / 7, 0, 0.88, () => b.box(0.05, 1, 0.05, { bottom: false, top: false, seg: 99 }));
  } else b.at(0, -0.18, 0.14, () => b.box(w + 0.6, 0.18, 0.42, { seg: 99 }));
}

export function telhado(b, w, d, h) {
  const x = w / 2, z = d / 2, r = Math.max(0, Math.abs(w - d) / 2);
  const A = w >= d ? [-r, h, 0] : [0, h, -r], B = w >= d ? [r, h, 0] : [0, h, r];
  b.mt(COR.telha, 0.92, 0, 0, PAT.ROOF);
  if (w >= d) { b.patch([-x, 0, z], [x, 0, z], B, A); b.patch([x, 0, -z], [-x, 0, -z], A, B); b.patch([x, 0, z], [x, 0, -z], B, B); b.patch([-x, 0, -z], [-x, 0, z], A, A); }
  else { b.patch([-x, 0, z], [x, 0, z], B, B); b.patch([x, 0, -z], [-x, 0, -z], A, A); b.patch([x, 0, z], [x, 0, -z], A, B); b.patch([-x, 0, -z], [-x, 0, z], B, A); }
}

/** Sobrado: casa estreita de dois ou três andares, frente para +z. */
export function sobrado(b, w, d, n, cor, r) {
  const P = 4.3, A = 3.7, H = P + (n - 1) * A;
  b.mt(cor, 0.92).box(w, H, d, { bottom: false, top: false, seg: 4 });
  b.mt(COR.base, 0.95, 0, 0, PAT.ASHLAR).box(w + 0.25, 0.9, d + 0.25, { bottom: false, seg: 4 });
  b.mt(COR.branco, 0.85);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.at(sx * (w / 2 - 0.26), 0, sz * (d / 2 - 0.26), () => b.box(0.7, H, 0.7, { bottom: false, top: false }));
  for (let i = 1; i < n; i++) b.at(0, P + (i - 1) * A - 0.35, 0, () => b.box(w + 0.35, 0.24, d + 0.35));
  b.at(0, H, 0, () => { b.box(w + 0.6, 0.28, d + 0.6); b.at(0, 0.28, 0, () => b.box(w + 1.1, 0.26, d + 1.1)); });
  const nw = Math.max(2, Math.round(w / 3.1));
  const face = (dist, len, m, porta) => {
    for (let i = 0; i < m; i++) {
      const x = -len / 2 + (len * (i + 0.5)) / m;
      for (let k = 0; k < n; k++) {
        const y = k ? P + (k - 1) * A + 0.55 : 0.95, main = porta && k === 0;
        b.at(x, main ? 0.05 : y, dist, () => janela(b, main ? 1.5 : 1.25, main ? 3.2 : k ? 2.35 : 2.2, { balcao: k === 1 && porta && (i % 2 === 0 || nw < 3), vidro: main ? '#3b2a22' : COR.vidro }));
      }
    }
  };
  face(d / 2, w - 1, nw, true);
  b.push().ry(Math.PI); face(d / 2, w - 1, nw, false); b.pop();
  if (r() < 0.55) {
    b.at(0, H + 0.54, 0, () => telhado(b, w + 0.9, d + 0.9, 2.6));
  } else {
    // platibanda com frontão curvo
    b.mt(cor, 0.9).at(0, H + 0.54, 0, () => b.box(w, 1.2, d, { bottom: false }));
    b.mt(COR.branco, 0.85).at(0, H + 1.7, 0, () => b.box(w + 0.3, 0.2, d + 0.3));
    const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; pts.push([Math.cos(a) * w * 0.27, Math.sin(a) * 1.9]); }
    b.at(0, H + 1.8, d / 2 - 0.4, () => b.extrude(pts, 0.5, { back: true }));
    for (const s of [-1, 1]) b.at(s * (w / 2 - 0.25), H + 1.9, d / 2 - 0.25, () => b.lathe([[0.16, 0], [0.12, 0.3], [0.34, 0.7], [0.3, 1.0], [0.05, 1.3], [0, 1.5]], 7));
  }
}

export function coluna(b, h, r, seg = 12) {
  b.lathe([[r * 1.45, 0], [r * 1.45, 0.25], [r * 1.2, 0.35], [r * 1.25, 0.6], [r, 0.7], [r * 0.97, h * 0.4], [r * 0.84, h - 1.1], [r * 1.0, h - 1.0], [r * 0.9, h - 0.85], [r * 1.35, h - 0.25], [r * 1.5, h - 0.2], [r * 1.5, h]], seg);
}

export function palmeira(b, h, r) {
  const lean = r.range(-0.04, 0.04);
  b.push().rz(lean).ry(r() * TAU);
  b.mt('#cfc4ac', 0.95).lathe([[0.5, 0], [0.36, 0.7], [0.36, h * 0.45], [0.27, h]], 7);
  b.mt('#6f9a45', 0.7).lathe([[0.3, h], [0.36, h + 0.5], [0.2, h + 2.0]], 7);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399, e = 1.15 - (i / n) * 1.55, L = r.range(4.4, 5.6);
    b.mt(i % 3 ? COR.folha : '#6d9a3f', 0.6, 0, 0, PAT.LEAF);
    const dx = Math.cos(a), dz = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    const at = (t) => { const s = t * L; return [dx * ce * s, h + 1.7 + se * s - 0.115 * s * s, dz * ce * s]; };
    for (let k = 1; k <= 11; k++) {
      const t = k / 11, p = at(t), q = at(Math.max(0, t - 0.1)), w = 1.35 * Math.sin(Math.PI * Math.min(0.97, t * 0.86 + 0.1));
      for (const s of [-1, 1]) {
        const tip = [p[0] - dz * s * w + dx * 0.55 * w, p[1] - 0.42 * w, p[2] + dx * s * w + dz * 0.55 * w];
        const A = b.v(...q, -dz * s * 0.35, 1, dx * s * 0.35, k, t), B = b.v(...p, -dz * s * 0.35, 1, dx * s * 0.35, k, t), C = b.v(...tip, -dz * s * 0.6, 0.8, dx * s * 0.6, k + 0.5, t + 0.15);
        b.tri(A, B, C);
      }
    }
  }
  b.pop();
}

export function copa(b, r0, r, cores, n = 15, flat = 0.72) {
  const folhas = Math.round(34 + r0 * 9);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, rr = r0 * Math.sqrt((i + 0.4) / n) * 0.8, y = r.range(-0.25, 0.42) * r0 * flat, s = r0 * r.range(0.3, 0.44);
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    b.mt(cores[0], 0.9, 0, 0, PAT.LEAF);
    b.at(cx, y, cz, () => b.surf((u, v) => { const t = u * TAU, f = v * Math.PI, X = Math.sin(f) * Math.cos(t), Y = -Math.cos(f), Z = Math.sin(f) * Math.sin(t), k = s * 0.84; return [-X * k, Y * k * 0.85, Z * k, -X, Y, Z, u * 4, 0.3]; }, 6, 4));
    for (let j = 0; j < folhas; j++) {
      const Y = 1 - (2 * (j + 0.5)) / folhas, q = Math.sqrt(1 - Y * Y), t = j * 2.399 + i, X = Math.cos(t) * q, Z = Math.sin(t) * q;
      const px = cx + X * s, py = y + Y * s * 0.86, pz = cz + Z * s, k = r.range(0.22, 0.42) * (0.55 + r0 * 0.12), sp = r() * TAU;
      const ux = -Math.sin(t), uz = Math.cos(t), wx = -Y * Math.cos(t), wy = q, wz = -Y * Math.sin(t);
      const c = Math.cos(sp), d = Math.sin(sp), tl = r.range(-0.35, 0.35) * k;
      const A = [ux * c + wx * d, wy * d, uz * c + wz * d], B = [wx * c - ux * d, wy * c, wz * c - uz * d];
      b.mt(cores[j % cores.length], 0.85, 0, 0, PAT.LEAF);
      const vt = (p, o, l) => b.v(px + (A[0] * p + B[0] * o) * k + X * l, py + (A[1] * p + B[1] * o) * k + Y * l, pz + (A[2] * p + B[2] * o) * k + Z * l, X, Y + 0.12, Z, j, 0.45);
      const v0 = vt(-1.5, 0, 0), v1 = vt(0, -0.8, tl + 0.12), v2 = vt(1.5, 0, 0), v3 = vt(0, 0.8, tl + 0.12);
      b.tri(v0, v1, v2); b.tri(v0, v2, v3);
    }
  }
}
/** Trepadeiras caindo da borda do terraço. */
export function pendentes(b, rx, rz, r, n, max = 7) {
  for (let i = 0; i < n; i++) {
    const a0 = r() * TAU, larg = r.range(0.03, 0.08), flor = r() < 0.4 ? r.pick(['#d65f95', '#e06a4e', '#b86fc0']) : null;
    for (let k = 0; k < 11; k++) {
      const a = a0 + (k / 11 - 0.5) * larg * 2, L = max * r.range(0.25, 1) * (1 - Math.abs(k / 5.5 - 1) * 0.6), nx = Math.cos(a), nz = Math.sin(a);
      b.mt(r.pick(['#4f7c37', '#5d8b41', '#3f6a2f', '#74a04a']), 0.85, 0, 0, PAT.LEAF);
      for (let j = 0; j < 16; j++) {
        if (flor && j === 0) b.mt(flor, 0.85, 0, 0, PAT.LEAF); if (flor && j === 5) b.mt(r.pick(['#4f7c37', '#5d8b41']), 0.85, 0, 0, PAT.LEAF);
        const y = 0.3 - (L * j) / 16, w = r.range(0.22, 0.46) * (1 - j / 22), x = nx * (rx + 0.35 - j * 0.02 * max), z = nz * (rz + 0.35 - j * 0.02 * max), s = r.range(-0.4, 0.4);
        const A = b.v(x - nz * w + s * nz, y, z + nx * w - s * nx, nx, 0.25, nz, j, 0.1), B = b.v(x + nz * w, y - 0.1, z - nx * w, nx, 0.25, nz, j, 0.1), C = b.v(x + nx * 0.25, y - L / 11, z + nz * 0.25, nx, 0.1, nz, j, 0.3);
        b.tri(A, B, C);
      }
    }
  }
}
export function ipe(b, h, r, cor = 'amarelo') {
  b.mt('#5a4234', 0.95);
  b.tube([[0, 0, 0], [0.15, h * 0.3, 0], [-0.1, h * 0.55, 0.1]], (t) => 0.42 - 0.2 * t, 6);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(); b.tube([[0, h * 0.45, 0], [Math.cos(a) * h * 0.14, h * 0.62, Math.sin(a) * h * 0.14], [Math.cos(a) * h * 0.3, h * 0.78, Math.sin(a) * h * 0.3]], 0.16, 4); }
  b.at(0, h * 0.85, 0, () => copa(b, h * 0.5, r, cor === 'amarelo' ? ['#f6be1c', '#eeb015', '#f9cf45'] : cor === 'rosa' ? ['#d9689c', '#c9548b', '#e58ab2'] : ['#4f7c37', '#5d8b41', '#446d31'], 15));
}

export function poste(b, h = 5) {
  b.mt(COR.ferro, 0.5, 0.5).lathe([[0.28, 0], [0.16, 0.5], [0.09, 0.9], [0.07, h]], 6);
  b.at(0, h, 0, () => { b.mt('#ffdfa0', 0.4, 0, 1).lathe([[0.02, 0], [0.24, 0.12], [0.3, 0.36], [0.16, 0.62], [0, 0.68]], 7); });
}

export function gente(b, r) {
  const dama = r() < 0.5, c = r.pick(['#f4efe2', '#33475c', '#8c3b3b', '#d9b26a', '#5f7f86', '#e9c9c0']);
  b.mt(c, 0.9);
  if (dama) { b.lathe([[0.36, 0], [0.22, 0.8], [0.15, 1.0], [0.21, 1.35], [0.07, 1.45]], 7); } else b.lathe([[0.17, 0], [0.2, 0.9], [0.22, 1.35], [0.07, 1.48]], 6);
  b.mt('#a8764f', 0.8).at(0, 1.5, 0, () => b.lathe([[0.02, 0], [0.12, 0.1], [0.11, 0.24], [0, 0.32]], 6));
  if (dama && r() < 0.7) { b.mt(r.pick(['#ffffff', '#f2c6b8', '#ffe9b0', '#bcd9df']), 0.8).at(0.16, 1.95, 0, () => b.lathe([[0.78, 0], [0.5, 0.24], [0, 0.4]], 8)); }
  else b.mt('#2b2b30', 0.8).at(0, 1.72, 0, () => b.lathe([[0.22, 0], [0.12, 0.03], [0.11, 0.2], [0, 0.21]], 7));
}

/** Arcada: pilares descem até y=0 e o topo fica em y=H. */
export function arcada(b, n, vao, pilar, H, d, folga = 1.3) {
  const pts = [], L = n * vao + (n + 1) * pilar; let x = -L / 2;
  for (let i = 0; i < n; i++) {
    pts.push([x, 0], [x + pilar, 0]); x += pilar;
    const r = vao / 2, sy = H - folga - r;
    for (let k = 0; k <= 9; k++) { const a = Math.PI - (k / 9) * Math.PI; pts.push([x + r + Math.cos(a) * r, sy + Math.sin(a) * r]); }
    x += vao;
  }
  pts.push([x, 0], [x + pilar, 0], [L / 2, H], [-L / 2, H]);
  b.at(0, 0, -d / 2, () => b.extrude(pts, d, { back: true }));
  return L;
}

export function anel(b, rx, rz, t, y, h, n = 96, a0 = 0, a1 = TAU) {
  const P = (r, a) => [Math.cos(a) * (rx + r), Math.sin(a) * (rz + r)];
  const wall = (r, s) => b.surf((u, v) => { const a = a0 + (s > 0 ? 1 - u : u) * (a1 - a0), p = P(r, a); return [p[0], y + v * h, p[1], s * Math.cos(a), 0, s * Math.sin(a), a * rx, v * h]; }, n, 1);
  wall(t, 1); wall(0, -1);
  b.surf((u, v) => { const a = a0 + u * (a1 - a0), p = P(t * (1 - v), a); return [p[0], y + h, p[1], 0, 1, 0, a * rx, v * t]; }, n, 1);
  b.surf((u, v) => { const a = a0 + u * (a1 - a0), p = P(t * v, a); return [p[0], y, p[1], 0, -1, 0, a * rx, v * t]; }, n, 1);
}

export function balaustrada(b, rx, rz, y, passo = 0.95, skip = null) {
  const per = Math.PI * (3 * (rx + rz) - Math.sqrt((3 * rx + rz) * (rx + 3 * rz))), n = Math.floor(per / passo);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU; if (skip?.(a)) continue;
    b.at(Math.cos(a) * rx, y, Math.sin(a) * rz, () => (i % 9 === 0 ? b.box(0.62, 1.32, 0.62, { bottom: false }) : b.lathe([[0.13, 0], [0.07, 0.25], [0.19, 0.48], [0.07, 0.9], [0.13, 1.05]], 5)));
  }
  return n;
}

/** Envelope de dirigível ao longo de x, gomos de duas cores. */
export function envelope(b, L, R, c1, c2, gomos = 16) {
  const prof = []; const n = 22;
  for (let i = 0; i <= n; i++) { const t = i / n; prof.push([R * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.6) * (1 + 0.1 * Math.cos(Math.PI * t)), (t - 0.5) * L]); }
  b.push().rz(-Math.PI / 2);
  for (let g = 0; g < gomos; g++) { b.mt(g % 2 ? c1 : c2, 0.62); b.lathe(prof, 3, { a0: (g / gomos) * TAU, a1: ((g + 1) / gomos) * TAU }); }
  b.mt(COR.latao, 0.4, 0.8);
  for (const k of [4, 8, 11, 14, 18]) { const p = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; p.push([Math.cos(a) * (prof[k][0] + 0.03), prof[k][1], Math.sin(a) * (prof[k][0] + 0.03)]); } b.tube(p, 0.13, 4, true); }
  for (const s of [-1, 1]) b.at(0, (s * L) / 2, 0, () => b.lathe([[0, -1], [0.7, -0.3], [0.7, 0.3], [0, 1]], 8));
  b.pop();
}
/** Dirigível completo, com quilha de madeira, cesto e leme. */
export function dirigivel(b, L, R, c1, c2) {
  envelope(b, L, R, c1, c2);
  const y = -R * 1.36, k = L * 0.6;
  b.mt(COR.madeira, 0.8);
  const rails = [[0, 1.0], [-0.95, -0.6], [0.95, -0.6]];
  rails.forEach(([z, dy]) => b.tube([[-k / 2, y + dy * 0.2, z * 0.2], [-k / 4, y + dy, z], [k / 4, y + dy, z], [k / 2, y + dy * 0.2, z * 0.2]], 0.17, 4));
  for (let i = 0; i <= 12; i++) { const x = -k / 2.3 + (k / 1.15) * (i / 12); rails.forEach(([z, dy], q) => { const [z2, d2] = rails[(q + 1) % 3]; b.tube([[x, y + dy, z], [x + (i % 2 ? 1 : -1), y + d2, z2]], 0.09, 3); }); }
  b.mt('#cbb68c', 0.9).at(-k * 0.08, y - 1.5, 0, () => b.box(5.2, 1.7, 2.4)); // cesto de vime
  b.mt(COR.ferro, 0.4, 0.7).at(k * 0.14, y - 0.9, 0, () => b.box(2, 1.1, 1.0));
  b.mt(COR.ferro, 0.6, 0.3);
  for (let i = 0; i <= 8; i++) { const t = i / 8 - 0.5, x = t * k * 0.95; const er = R * Math.pow(Math.sin(Math.PI * (0.5 + t * 0.56)), 0.6); for (const s of [-1, 1]) b.tube([[x, y + 0.5, 0], [x * 1.04, -er * 0.55, s * er * 0.83]], 0.08, 3); }
  b.mt(c2, 0.7).at(-L * 0.47, y * 0.62, 0, () => b.extrude([[0, 0], [2.4, 1], [2.4, 6], [-2.6, 6.6], [-3.2, 1.5]], 0.12, { back: true }));
}
export function balaoRedondo(b, R, c1, c2) {
  const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = -Math.PI / 2 + 0.22 + t * (Math.PI - 0.22); prof.push([Math.cos(a) * R, Math.sin(a) * R * (a < 0 ? 1.16 : 1)]); }
  for (let g = 0; g < 12; g++) { b.mt(g % 2 ? c1 : c2, 0.65); b.lathe(prof, 2, { a0: (g / 12) * TAU, a1: ((g + 1) / 12) * TAU }); }
  b.mt(COR.madeira, 0.8);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.tube([[Math.cos(a) * R * 0.8, -R * 0.62, Math.sin(a) * R * 0.8], [Math.cos(a) * 0.6, -R * 1.85, Math.sin(a) * 0.6]], 0.05, 3); }
  b.at(0, -R * 1.85 - 1.2, 0, () => b.box(1.5, 1.2, 1.5));
}
