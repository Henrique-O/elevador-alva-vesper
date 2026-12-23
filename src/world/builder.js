import * as THREE from 'three';

/** Padrões que o shader desenha por cima da cor (aMat.w). */
export const PAT = { NONE: 0, ASHLAR: 1, SCALE: 2, ROOF: 3, PLATE: 4, GLASS: 5, WOOD: 6, WINDOWS: 7, MOSAIC: 8, LEAF: 9, CLOTH: 10, ROCK: 11 };

const srgb = new THREE.Color();
export const hex = (h) => { srgb.set(h); return [srgb.r, srgb.g, srgb.b]; };

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const f = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (a) => a[Math.floor(f() * a.length)];
  return f;
}

const V = new THREE.Vector3();
const TAU = Math.PI * 2;

/** Junta milhares de peças numa malha só, com cor e material por vértice. */
export class Builder {
  constructor() {
    this.pos = []; this.nrm = []; this.col = []; this.mat = []; this.uvs = []; this.idx = [];
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
    this.stack = [];
    this.c = [1, 1, 1];
    this.k = [0.8, 0, 0, 0];
    this.lights = [];
    this.flip = false;
  }

  // ---- transformações
  push() { this.stack.push(this.m.clone(), this.flip); return this; }
  pop() { this.flip = this.stack.pop(); this.m = this.stack.pop(); this.nm.getNormalMatrix(this.m); return this; }
  mul(m) { this.m.multiply(m); this.nm.getNormalMatrix(this.m); return this; }
  t(x, y, z) { return this.mul(new THREE.Matrix4().makeTranslation(x, y, z)); }
  rx(a) { return this.mul(new THREE.Matrix4().makeRotationX(a)); }
  ry(a) { return this.mul(new THREE.Matrix4().makeRotationY(a)); }
  rz(a) { return this.mul(new THREE.Matrix4().makeRotationZ(a)); }
  s(x, y = x, z = x) { if (x * y * z < 0) this.flip = !this.flip; return this.mul(new THREE.Matrix4().makeScale(x, y, z)); }
  at(x, y, z, fn, ry = 0) { this.push().t(x, y, z); if (ry) this.ry(ry); fn(this); return this.pop(); }

  // ---- material corrente: cor, rugosidade, metal, emissão, padrão
  mt(color, rough = 0.85, metal = 0, emis = 0, pat = 0) {
    this.c = Array.isArray(color) ? color : hex(color);
    this.k = [rough, metal, emis, pat];
    return this;
  }

  light(x, y, z, color, power) {
    V.set(x, y, z).applyMatrix4(this.m);
    this.lights.push({ p: [V.x, V.y, V.z], c: Array.isArray(color) ? color : hex(color), k: power });
    return this;
  }

  // ---- vértices
  v(x, y, z, nx, ny, nz, u = 0, v = 0) {
    V.set(x, y, z).applyMatrix4(this.m);
    this.pos.push(V.x, V.y, V.z);
    V.set(nx, ny, nz).applyMatrix3(this.nm).normalize();
    this.nrm.push(V.x, V.y, V.z);
    this.col.push(...this.c);
    this.mat.push(...this.k);
    this.uvs.push(u, v);
    return this.pos.length / 3 - 1;
  }
  tri(a, b, c) { this.flip ? this.idx.push(a, c, b) : this.idx.push(a, b, c); }

  /** Superfície paramétrica: fn(u,v) -> [x,y,z,nx,ny,nz,s,t] */
  surf(fn, nu, nv) {
    const base = this.pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(...fn(i / nu, j / nv));
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i;
      this.tri(a, a + 1, a + w + 1);
      this.tri(a, a + w + 1, a + w);
    }
    return this;
  }

  /** Retângulo: origem o, lados a e b (normal = a × b). */
  quad(o, a, b, seg = 7, uo = 0, vo = 0) {
    const la = Math.hypot(...a), lb = Math.hypot(...b);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    return this.surf((u, v) => [o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v, ...n, uo + la * u, vo + lb * v],
      Math.max(1, Math.ceil(la / seg)), Math.max(1, Math.ceil(lb / seg)));
  }

  /** Remendo bilinear entre quatro cantos (p00, p10, p11, p01). */
  patch(a, b, c, d, seg = 5) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const e3 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const g = Math.hypot(...e1) > 1e-3 ? e1 : [c[0] - d[0], c[1] - d[1], c[2] - d[2]], h = Math.hypot(...e2) > 1e-3 ? e2 : e3;
    const n = [g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]];
    const la = Math.max(Math.hypot(...e1), Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2])), lb = Math.max(Math.hypot(...e2), Math.hypot(...e3));
    const L = (u, v, k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v;
    return this.surf((u, v) => [L(u, v, 0), L(u, v, 1), L(u, v, 2), ...n, u * la, v * lb], Math.max(1, Math.ceil(la / seg)), Math.max(1, Math.ceil(lb / seg)));
  }

  /** Caixa apoiada em y=0, centrada em x/z. */
  box(w, h, d, { seg = 7, bottom = true, top = true, y = 0 } = {}) {
    const x = w / 2, z = d / 2;
    this.quad([-x, y, z], [w, 0, 0], [0, h, 0], seg);
    this.quad([x, y, -z], [-w, 0, 0], [0, h, 0], seg);
    this.quad([x, y, z], [0, 0, -d], [0, h, 0], seg);
    this.quad([-x, y, -z], [0, 0, d], [0, h, 0], seg);
    if (top) this.quad([-x, y + h, z], [w, 0, 0], [0, 0, -d], seg);
    if (bottom) this.quad([-x, y, -z], [w, 0, 0], [0, 0, d], seg);
    return this;
  }

  /** Sólido de revolução: perfil [[r,y],...] de baixo para cima. */
  lathe(prof, seg = 24, { a0 = 0, a1 = TAU, flute = 0, nf = 0, smooth = true } = {}) {
    const P = prof;
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const RM = Math.max(...P.map((p) => p[0]));
    const ring = (i, j, nr, ny) => {
      const a = a0 + ((a1 - a0) * i) / seg;
      const f = flute ? 1 + flute * Math.cos(a * nf) : 1;
      const r = P[j][0] * f;
      const c = Math.cos(a), s = Math.sin(a);
      let nx = nr * c, nz = nr * s;
      if (flute) { const df = (flute * nf * Math.sin(a * nf)) / f; nx += nr * -s * df; nz += nr * c * df; }
      return [r * c, P[j][1], r * s, nx, ny, nz, a * RM, L[j]];
    };
    for (let j = 0; j < P.length - 1; j++) {
      const nA = this.pnorm(P, j, smooth, 0), nB = this.pnorm(P, j, smooth, 1);
      const base = this.pos.length / 3;
      for (let i = 0; i <= seg; i++) { this.v(...ring(i, j, ...nA)); this.v(...ring(i, j + 1, ...nB)); }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; this.tri(a, a + 1, a + 3); this.tri(a, a + 3, a + 2); }
    }
    return this;
  }
  pnorm(P, j, smooth, end) {
    const n = (a, b) => { const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; };
    const me = n(P[j], P[j + 1]);
    if (!smooth) return me;
    const k = end ? j + 1 : j - 1;
    if (k < 0 || k >= P.length - 1) return me;
    const o = n(P[k], P[k + 1]);
    if (me[0] * o[0] + me[1] * o[1] < 0.72) return me; // quina viva
    return [(me[0] + o[0]) / 2, (me[1] + o[1]) / 2];
  }
  cyl(r0, r1, h, seg = 12, { cap = true, y = 0 } = {}) {
    this.lathe([[r0, y], [r1, y + h]], seg);
    if (cap) { if (r1 > 0.001) this.lathe([[r1, y + h], [0, y + h]], seg); if (r0 > 0.001) this.lathe([[0, y], [r0, y]], seg); }
    return this;
  }

  /** Tubo ao longo de pontos. */
  tube(pts, r, seg = 6, closed = false) {
    const curve = pts.map((p) => new THREE.Vector3(...p));
    const n = curve.length, rad = typeof r === 'function' ? r : () => r;
    const T = curve.map((_, i) => new THREE.Vector3().subVectors(curve[closed ? (i + 1) % n : Math.min(i + 1, n - 1)], curve[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)]).normalize());
    let N = new THREE.Vector3(0, 1, 0); if (Math.abs(T[0].y) > 0.9) N.set(1, 0, 0);
    N.crossVectors(T[0], N).cross(T[0]).normalize();
    const base = this.pos.length / 3, B = new THREE.Vector3();
    let len = 0;
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const k = i % n;
      N.addScaledVector(T[k], -N.dot(T[k])).normalize();
      B.crossVectors(T[k], N);
      if (i) len += curve[k].distanceTo(curve[(i - 1) % n]);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * TAU, c = Math.cos(a), s = Math.sin(a), R = rad(i / (n - 1));
        const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
        this.v(curve[k].x + nx * R, curve[k].y + ny * R, curve[k].z + nz * R, nx, ny, nz, a * R, len);
      }
    }
    const w = seg + 1, m = n + (closed ? 1 : 0);
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * w + j; this.tri(a, a + w + 1, a + 1); this.tri(a, a + w, a + w + 1); }
    return this;
  }
  /** Cabo com barriga entre dois pontos. */
  cable(a, b, sag, r = 0.12, n = 14) {
    const p = [];
    for (let i = 0; i <= n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    return this.tube(p, r, 4);
  }

  /** Contorno 2D (plano xy, anti-horário) extrudado de z=0 a z=d. */
  extrude(pts, d, { holes = [], front = true, back = false, sides = true } = {}) {
    const P = pts.map((p) => new THREE.Vector2(...p)), H = holes.map((h) => h.map((p) => new THREE.Vector2(...p)));
    const all = [...P, ...H.flat()];
    const tris = THREE.ShapeUtils.triangulateShape(P, H);
    const face = (z, nz) => {
      const base = this.pos.length / 3;
      all.forEach((p) => this.v(p.x, p.y, z, 0, 0, nz, p.x, p.y));
      tris.forEach(([a, b, c]) => (nz > 0 ? this.tri(base + a, base + b, base + c) : this.tri(base + a, base + c, base + b)));
    };
    if (front) face(d, 1);
    if (back) face(0, -1);
    if (sides) [P, ...H].forEach((loop) => {
      let acc = 0;
      loop.forEach((p, i) => {
        const q = loop[(i + 1) % loop.length], l = p.distanceTo(q); if (l < 1e-5) return;
        const nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l;
        const a = this.v(p.x, p.y, 0, nx, ny, 0, acc, 0), b = this.v(q.x, q.y, 0, nx, ny, 0, acc + l, 0);
        const c = this.v(q.x, q.y, d, nx, ny, 0, acc + l, d), e = this.v(p.x, p.y, d, nx, ny, 0, acc, d);
        this.tri(a, b, c); this.tri(a, c, e); acc += l;
      });
    });
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const n = this.pos.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uvs), 2));
    const c = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.min(255, Math.sqrt(Math.max(this.col[i * 3 + k], 0)) * 255);
    g.setAttribute('aColor', new THREE.BufferAttribute(c, 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(this.mat), 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Contorno de vão em arco pleno, base no y=0. */
export function archPts(w, h, n = 10) {
  const r = w / 2, p = [[r, 0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
  p.push([-r, 0]);
  return p;
}
