import * as THREE from 'three';
import { Builder, PAT, rng, hex } from './builder.js';
import { bakeVertexLight } from './bake.js';
import { U, NOISE, MEDIUM } from './glsl.js';
import { ARCH_VERT, PATTERNS } from './materials.js';
import { criarHalos, criarCardume, criarBaleia, criarBolhas, criarAlgas, add } from './bichos.js';
import { estrela } from './letras.js';
import * as P from './pecas.js';

const { COR } = P;
const TAU = Math.PI * 2;
export const CHAO = -606;
const Z0 = -262; // centro da cidade

const NEON = { rosa: '#ff3d77', ambar: '#ffab45', ciano: '#3fe6ff', verde: '#5dffb0', rubi: '#ff4a3a', lilas: '#b07bff', branco: '#ffe9c8' };

/** Pedra e bronze no fundo do mar: só existe a luz que a cidade faz. */
function materialFundo(bake) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexShader: ARCH_VERT,
    uniforms: { ...U, uBakeAO: { value: bake?.ao ?? null }, uBakeL: { value: bake?.li ?? null }, uNoBake: { value: bake ? 0 : 1 } },
    fragmentShader: `varying vec3 vN,vW,vC,vL; varying vec4 vM; varying vec2 vUv,vAO; ${NOISE} ${MEDIUM} ${PATTERNS}
    void main(){
      vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(uCam-vW);
      float px=max(length(dFdx(vUv)),length(dFdy(vUv))); int id=int(vM.w+.5); vec3 alb=vC, em=vC*vM.z*2.6; float rough=vM.x, metal=id==7?0.:vM.y;
      if(id==7){
        vec2 i=floor(vUv), f=fract(vUv); float s=hash12(i*1.37+vM.y*91.), s2=hash12(i.yx*2.11+vM.y*37.), an=hash12(vec2(i.y,vM.y*53.));
        float on=step(1.-mix(.20+.26*step(.70,an),.88,uLife),s);
        float e=max(px,.02); vec2 b=smoothstep(vec2(.17,.14)-e,vec2(.17,.14)+e,f)*(1.-smoothstep(vec2(.83,.80)-e,vec2(.83,.80)+e,f)); float w=b.x*b.y;
        float cx=1.-.75*smoothstep(e,0.,abs(f.x-.5)-.012)*step(px,.25);
        vec3 c=s2<.62?vec3(1.,.60,.24):(s2<.84?vec3(1.,.80,.52):(s2<.94?vec3(.42,.92,.90):vec3(1.,.32,.34)));
        float cort=step(.62,hash12(i+7.3)); float dentro=mix(1.,.35+.65*smoothstep(.45,.55,f.y),cort)*(.55+.65*(1.-f.y));
        em=c*w*on*cx*dentro*(.55+1.5*s2*s2)*mix(1.55,2.1,uLife);
        alb=mix(alb,vec3(.012,.020,.024),w); if(px>.45) em=c*on*.30*mix(1.55,2.1,uLife);
      } else { vec4 pt=pattern(id,vUv,vW,px); alb*=pt.x; }
      float lodo=fbm3(vW*.22); alb=mix(alb,alb*vec3(.50,.66,.58),smoothstep(.38,.62,lodo)*.75); alb=mix(alb,vec3(.10,.13,.10),smoothstep(.2,.9,N.y)*smoothstep(.42,.6,lodo)*.55);
      float occ=clamp(vAO.x+vAO.y,0.,1.);
      vec3 amb=uCity*mix(vec3(.016,.064,.072),vec3(.070,.080,.066),uLife)*(vAO.y*1.35+vAO.x*.55+.10*occ)*(1.-.35*smoothstep(-560.,-440.,vW.y))+vec3(.004,.010,.014)*occ;
      vec3 li=vL*(1.+.55*uLife)*uCity;
      vec3 c=alb*(1.-metal*.6)*(amb+li*1.35);
      vec3 R=reflect(-V,N); float fr=.04+.96*pow(1.-max(dot(N,V),0.),5.);
      c+=(waterFog(R,60.,vW.y)*1.4+li*.5)*mix(vec3(fr*(1.-rough)),alb,metal)*occ;
      gl_FragColor=vec4(applyMedium(c,vW)+glowThrough(em*uCity,vW),1.);
    }`,
  });
}

// ---------- torres
function fachada(b, w, h, sd, nw, nh) {
  const o = Math.floor(sd * 97);
  b.surf((u, v) => [(u - 0.5) * w, v * h, 0, 0, 0, 1, o + u * nw, v * nh], Math.max(1, Math.ceil(w / 7)), Math.max(1, Math.ceil(h / 7)));
}
function bloco(b, W, H, D, cor, sd, { pil = true, coroa = 1.4 } = {}) {
  const nh = Math.max(1, Math.round(H / 3.7));
  for (let f = 0; f < 4; f++) {
    const w = f % 2 ? D : W, d = f % 2 ? W : D, nw = Math.max(2, Math.round(w / 3.1));
    b.push().ry((f * Math.PI) / 2).t(0, 0, d / 2); b.mt(cor, 0.8, sd, 0, PAT.WINDOWS); fachada(b, w, H, sd + f * 0.13, nw, nh);
    if (pil) { b.mt(cor, 0.75); const passo = nw > 9 ? 3 : 2; for (let i = 0; i <= nw; i += passo) { const x = -w / 2 + (w * i) / nw; b.at(x, 0, 0.25, () => { b.box(0.62, H + coroa, 0.9, { bottom: false, seg: 12 }); b.at(0, H + coroa, 0, () => b.box(0.34, 0.9, 0.5, { bottom: false })); }); } }
    b.pop();
  }
  b.mt(cor, 0.8); b.at(0, H, 0, () => { b.box(W + 0.7, 0.55, D + 0.7); b.at(0, 0.55, 0, () => b.box(W - 0.3, 0.8, D - 0.3, { bottom: false })); });
}
function torre(b, r, { w, d, h, tipo, cor, pil = true }) {
  const sd = r(), luz = r.pick([NEON.ambar, NEON.ciano, NEON.rosa, NEON.ambar, NEON.branco]);
  if (tipo === 1) { // cilindro aerodinâmico, faixas horizontais
    const R = w / 2, nh = Math.round((h * 0.86) / 3.9), nw = Math.round((TAU * R) / 3.1), o = Math.floor(sd * 97);
    b.mt(cor, 0.8, sd, 0, PAT.WINDOWS).surf((u, v) => { const a = -u * TAU; return [Math.cos(a) * R, v * h * 0.86, Math.sin(a) * R, Math.cos(a), 0, Math.sin(a), o + u * nw, v * nh]; }, 36, Math.ceil(h / 8));
    b.mt(cor, 0.7); for (let i = 0; i <= nh; i += 2) b.at(0, (h * 0.86 * i) / nh, 0, () => b.lathe([[R, -0.3], [R + 0.75, -0.2], [R + 0.75, 0.2], [R, 0.3]], 36));
    b.at(0, h * 0.86, 0, () => { b.lathe([[R + 0.8, 0], [R + 0.8, 1], [R * 0.8, 1], [R * 0.8, h * 0.06], [R * 0.56, h * 0.065], [R * 0.56, h * 0.11], [R * 0.2, h * 0.12], [0.4, h * 0.2], [0.1, h * 0.3], [0, h * 0.3]], 30, { smooth: false }); b.mt(luz, 0.4, 0, 0.9).lathe([[R * 0.8 + 0.12, 1.4], [R * 0.8 + 0.12, 2.0]], 30); b.lathe([[R * 0.56 + 0.12, h * 0.07], [R * 0.56 + 0.12, h * 0.07 + 0.6]], 30); });
    b.light(0, h * 0.95, R + 3, luz, 60); return;
  }
  const niv = tipo === 2 ? [0.62, 0.38] : tipo === 3 ? [0.4, 0.24, 0.18, 0.18] : [0.5, 0.27, 0.23]; let y = 0, W = w, D = d;
  niv.forEach((q) => { const H = h * q * 0.86; b.at(0, y, 0, () => bloco(b, W, H, D, cor, sd, { pil })); y += H; W *= tipo === 2 ? 0.82 : 0.72; D *= tipo === 2 ? 0.82 : 0.72; });
  b.push().t(0, y, 0); W /= 0.86; D /= 0.86;
  if (tipo === 2) { for (let i = 0; i < 5; i++) b.mt(cor, 0.7).at(0, 0, 0, () => { const k = 1 - i * 0.17; b.at(0, i * h * 0.028, 0, () => b.box(W * k, h * 0.03, D * k)); }); b.mt(COR.latao, 0.35, 0.9).at(0, h * 0.14, 0, () => b.lathe([[1.1, 0], [0.7, h * 0.05], [0.16, h * 0.08], [0.05, h * 0.2], [0, h * 0.2]], 8)); b.mt(luz, 0.4, 0, 1.4).at(0, h * 0.142, 0, () => b.lathe([[1.4, 0], [1.4, 0.8]], 10)); }
  else if (tipo === 3) { for (let f = 0; f < 4; f++) { b.push().ry((f * Math.PI) / 2); for (let i = -2; i <= 2; i++) b.mt(cor, 0.7).at(i * W * 0.17, 0, D * 0.36, () => b.box(W * 0.07, h * (0.13 - Math.abs(i) * 0.032), D * 0.16)); b.pop(); } b.mt(luz, 0.4, 0, 1.1).cyl(W * 0.24, W * 0.18, h * 0.10, 10); b.mt(COR.latao, 0.35, 0.9).at(0, h * 0.10, 0, () => b.lathe([[W * 0.22, 0], [W * 0.1, h * 0.03], [0.12, h * 0.05], [0.04, h * 0.17], [0, h * 0.17]], 10)); }
  else { b.mt(COR.cobre, 0.45, 0.4).lathe([[W * 0.5, 0], [W * 0.48, h * 0.02], [W * 0.36, h * 0.06], [W * 0.16, h * 0.085], [0.3, h * 0.11], [0.06, h * 0.19], [0, h * 0.19]], 24, { flute: 0.05, nf: 12 }); b.mt(luz, 0.4, 0, 0.8).lathe([[W * 0.52, 0.2], [W * 0.52, 0.9]], 24); }
  b.pop(); b.light(0, h * 0.96, D * 0.7, luz, 70);
}

/** Carregadora: a cidade de cima inteira apoiada na cabeça, sobre a rodilha. */
function carregadora(b, lado) {
  b.mt('#8fa79a', 0.55, 0.25);
  b.push().s(1.08, 1, 0.74);
  b.lathe([[9.6, 0], [9.2, 2], [8.0, 9], [6.6, 18], [5.2, 26], [4.3, 31], [4.2, 32]], 88, { flute: 0.055, nf: 22 });
  b.lathe([[4.5, 31.6], [4.7, 32.4], [4.4, 33.2]], 40); // cinto
  b.lathe([[4.2, 33], [4.6, 35.5], [5.6, 39.5], [5.7, 41], [5.0, 43.2], [3.2, 45.0], [1.75, 45.9], [1.55, 48.5]], 44);
  b.pop();
  for (const s of [-1, 1]) { // seios e ombros, em volumes simples de escultura déco
    b.at(s * 2.35, 39.4, 2.6, () => b.lathe([[0, -1.7], [1.35, -1.0], [1.75, 0], [1.35, 1.1], [0, 1.8]], 16));
    b.tube([[s * 5.0, 42.4, 0], [s * 8.4, 45.0, 0.8], [s * 9.4, 49.2, 1.0], [s * 7.8, 54.6, 0.7], [s * 5.4, 58.6, 0.3]], (t) => 1.75 - 0.75 * t, 12);
    b.push().t(s * 4.6, 59.6, 0.6).rz(s * 0.5); for (let i = 0; i < 4; i++) b.at((i - 1.5) * 0.62, 0, 0, () => b.box(0.5, 2.6, 0.8)); b.pop();
    b.mt(COR.latao, 0.35, 0.95).tube([[s * 9.55, 48.2, 1], [s * 9.5, 49.4, 1]], 1.65, 14); b.mt('#8fa79a', 0.55, 0.25);
  }
  b.at(0, 51.8, 0.2, () => { // cabeça erguida, rosto liso e cabelo em ondas
    b.push().s(0.86, 1.16, 1); b.surf((u, v) => { const a = -u * TAU, e = (v - 0.5) * Math.PI, c = Math.cos(e), k = 3.0; const X = Math.cos(a) * c, Y = Math.sin(e), Z = Math.sin(a) * c; const nar = Z > 0.7 ? 0.32 * Math.exp(-(X * X) / 0.012) * Math.exp(-((Y + 0.05) ** 2) / 0.05) : 0, q = Y < -0.3 ? 1 + (Y + 0.3) * 0.32 : 1; return [X * k * q, Y * k, Z * k * (1 + nar), X, Y, Z, u, v]; }, 40, 26); b.pop();
    b.mt('#6f877c', 0.5, 0.35); b.push().t(0, 0.7, -0.5).s(0.98, 1.05, 1.02); for (let i = 0; i < 6; i++) { const y = 2.2 - i * 0.95, q = Math.sqrt(Math.max(0.1, 10.4 - y * y)); b.lathe([[q, y - 0.52], [q + 0.35, y], [q, y + 0.52]], 26, { a0: Math.PI * 0.86, a1: Math.PI * 2.14 }); } b.pop();
    b.at(0, -1.0, -3.4, () => b.lathe([[0, -1.5], [1.5, -0.8], [1.7, 0], [1.3, 1], [0, 1.5]], 14));
  });
  b.mt(COR.latao, 0.35, 0.95); for (const y of [46.6, 47.3, 48.0]) { const p = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; p.push([Math.cos(a) * 1.85, y, Math.sin(a) * 1.45]); } b.tube(p, 0.26, 6, true); }
  b.mt('#d8c39a', 0.8); { const p = []; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; p.push([Math.cos(a) * 2.5, 56.2, Math.sin(a) * 2.5]); } b.tube(p, 1.0, 9, true); } // rodilha
  b.mt('#7d9488', 0.6, 0.2).at(0, 57.0, 0, () => { b.lathe([[3.6, 0], [4.4, 1.4], [6.2, 2.4], [6.2, 3.4], [8.2, 4.2], [8.2, 6.2]], 8, { smooth: false }); });
  b.mt('#54655f', 0.8).at(0, -7, 0, () => { b.box(26, 4, 20); b.at(0, 4, 0, () => b.box(22, 3, 17)); });
  b.light(lado * 3, 4, 18, NEON.ambar, 330); b.light(-lado * 12, 24, 14, NEON.ciano, 190); b.light(lado * 5, 46, 18, '#ffd9a0', 170);
}

function roda(b, R) {
  const T = 2.4; b.mt('#8a9a90', 0.5, 0.45);
  b.push().rx(Math.PI / 2);
  b.lathe([[R - 2.6, -T], [R, -T], [R - 0.7, -T * 0.35], [R - 0.7, T * 0.35], [R, T], [R - 2.6, T], [R - 2.6, -T]], 72, { smooth: false });
  b.lathe([[R * 0.30, -T * 0.8], [R * 0.34, -T * 0.8], [R * 0.34, T * 0.8], [R * 0.30, T * 0.8]], 40, { smooth: false }); b.lathe([[0, -T * 1.5], [3.2, -T * 1.5], [3.2, T * 1.5], [0, T * 1.5]], 32, { smooth: false }); b.pop();
  for (let i = 0; i < 16; i++) { b.push().rz((i / 16) * TAU); b.mt(COR.latao, 0.36, 0.9).extrude([[-0.45, 3], [0.45, 3], [0.85, R - 2.4], [-0.85, R - 2.4]], 1.3, { back: true }); b.mt('#8a9a90', 0.5, 0.45).at(0, R * 0.62, 0.65, () => b.push().rx(Math.PI / 2).lathe([[1.5, -0.9], [1.7, 0], [1.5, 0.9]], 16).pop()); b.pop(); }
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; b.mt(NEON.ambar, 0.4, 0, 1.1).at(Math.cos(a) * (R - 1.3), Math.sin(a) * (R - 1.3), T + 0.15, () => b.box(0.55, 0.55, 0.3)); }
}

function tunel(b, p, q, R, r) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), n = Math.round(L / 5.5);
  b.push().t(...p).ry(Math.atan2(d[0], d[2])).rx(-Math.asin(d[1] / L));
  b.mt('#4d5f59', 0.6, 0.4).at(0, -R * 0.62, L / 2, () => b.box(R * 1.6, 0.6, L)); b.mt(NEON.ambar, 0.5, 0, 0.42).at(0, -R * 0.62 + 0.62, L / 2, () => b.box(R * 1.1, 0.08, L));
  b.mt(COR.latao, 0.38, 0.9); for (let i = 0; i <= n; i++) { const pts = []; for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; pts.push([Math.cos(a) * R, Math.sin(a) * R, (L * i) / n]); } b.tube(pts, 0.26, 5, true); }
  for (const a of [0.35, 0.95, 1.57, 2.19, 2.79]) b.tube([[Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(a) * R, Math.sin(a) * R, L]], 0.13, 4);
  for (let i = 0; i < n * 1.4; i++) b.at(r.range(-1, 1) * R * 0.5, -R * 0.62 + 0.6, r() * L, () => P.gente(b, r));
  for (let i = 1; i < n; i += 2) b.light(0, R * 0.2, (L * i) / n, NEON.ambar, 34);
  b.pop();
}

function luminaria(b, h = 8) { b.mt('#33443f', 0.5, 0.5).lathe([[0.6, 0], [0.4, 0.8], [0.2, 1.4], [0.15, h]], 8); b.mt(COR.latao, 0.35, 0.9).at(0, h, 0, () => b.lathe([[0.2, 0], [0.9, 0.3], [0.95, 0.5]], 12)); b.mt('#ffd08a', 0.4, 0, 1.6).at(0, h + 0.5, 0, () => b.lathe([[0.85, 0], [1.0, 0.7], [0.6, 1.5], [0, 1.8]], 12)); b.light(0, h + 1.4, 0, '#ffb45c', 85); }

/** Estação terminal entre as carregadoras. */
function estacao(b, r) {
  const c = '#8d9c90';
  b.mt('#5c6b64', 0.85, 0, 0, PAT.ASHLAR).box(116, 6, 60); for (let i = 0; i < 12; i++) b.mt('#6b7a72', 0.8).at(0, 0, 30 + (12 - i) * 0.9, () => b.box(50, 0.5 * (i + 1), 0.95, { bottom: false }));
  b.push().t(0, 6, -8); b.mt(c, 0.8).box(50, 30, 34, { bottom: false });
  for (let i = 0; i < 5; i++) b.push().t(-18 + i * 9, 0, 17), b.mt('#ffb75e', 0.5, 0, 0.55).extrude(arco(6.4, 20), 0.12, { sides: false }), b.mt('#a7b3a4', 0.7), P.moldura(b, 6.4, 20, 0.7, 1.2, 10), b.mt('#1b2624', 0.7), [-1.6, 0, 1.6].forEach((x) => b.at(x, 0, 0.1, () => b.box(0.24, 18, 0.24))), [6, 12].forEach((y) => b.at(0, y, 0.1, () => b.box(6.4, 0.24, 0.24))), b.light(0, 8, 7, NEON.ambar, 82), b.pop();
  for (let i = 0; i <= 5; i++) b.mt(c, 0.75).at(-22.5 + i * 9, 0, 17.6, () => { b.box(1.8, 32 + (2.5 - Math.abs(i - 2.5)) * 2.6, 2, { bottom: false }); });
  for (let k = 0; k < 4; k++) b.mt(c, 0.8).at(0, 30 + k * 2.6, 0, () => b.box(50 - k * 9, 2.6, 34 - k * 4));
  b.pop();
}
const arco = (w, h) => { const q = w / 2, p = [[q, 0]]; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; p.push([Math.cos(a) * q, h - q + Math.sin(a) * q]); } p.push([-q, 0]); return p; };

// ---------- letreiro VÉSPER em tubo de neon
function curva(cx, cy, rx, ry, a0, a1, n = 14) { return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; }); }
const { PI } = Math;
const TRACOS = {
  V: { w: 0.84, t: [[[0, 1], [0.42, 0.02], [0.84, 1]]] },
  E: { w: 0.5, t: [[[0.5, 1], [0, 1], [0, 0], [0.5, 0]], [[0, 0.6], [0.4, 0.6]]] },
  S: { w: 0.58, t: [[...curva(0.29, 0.74, 0.27, 0.26, 0.25, PI * 1.5, 16), ...curva(0.29, 0.24, 0.29, 0.24, PI / 2, -PI * 0.86, 18)]] },
  P: { w: 0.56, t: [[[0, 0], [0, 1], [0.27, 1], ...curva(0.27, 0.7, 0.29, 0.3, PI / 2, -PI / 2, 14), [0, 0.4]]] },
  R: { w: 0.6, t: [[[0, 0], [0, 1], [0.27, 1], ...curva(0.27, 0.72, 0.28, 0.28, PI / 2, -PI / 2, 14), [0, 0.44]], [[0.26, 0.44], [0.6, 0]]] },
};
function desloca(p0, d) { const p = p0.filter((q, i) => !i || Math.hypot(q[0] - p0[i - 1][0], q[1] - p0[i - 1][1]) > 1e-3); return p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; let n1 = null, n2 = null; const nn = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; }; if (i > 0) n1 = nn(a, q); if (i < p.length - 1) n2 = nn(q, b); n1 ??= n2; n2 ??= n1; const m = [n1[0] + n2[0], n1[1] + n2[1]], l2 = Math.max(0.35, (m[0] * m[0] + m[1] * m[1]) / 2); return [q[0] + (m[0] / l2) * d, q[1] + (m[1] / l2) * d]; }); }

function letreiro() {
  const H = 25, gap = 0.2, word = 'VESPER'; const total = [...word].reduce((s, c) => s + TRACOS[c].w + gap, -gap);
  const b = new Builder(), e = new Builder(), luz = []; let x = (-total * H) / 2; const letra = [];
  [...word].forEach((c, k) => {
    const L = TRACOS[c], ini = e.pos.length / 3, cor = NEON.ambar;
    L.t.forEach((t) => {
      const P3 = (p, z) => p.map(([u, v]) => [x + u * H, v * H, z]);
      b.mt('#2a3835', 0.6, 0.5).tube(P3(t, -0.9), 1.15, 6);
      e.mt(cor, 0.4, 0, 1).tube(P3(t, 0.7), 0.34, 7); e.mt(NEON.rosa, 0.4, 0, 1); for (const d of [-0.042, 0.042]) e.tube(P3(desloca(t, d), 0.35), 0.17, 6);
    });
    if (k === 1) { b.mt('#2a3835', 0.6, 0.5); e.mt(NEON.branco, 0.4, 0, 1.4).push().t(x + L.w * H * 0.55, H * 1.24, 0.2).s(H * 1.15).extrude(estrela(0, 0, 0.17, 0.034), 0.02).pop(); luz.push({ p: [x + L.w * H * 0.55, H * 1.24, 3], c: hex(NEON.branco), k: 900, l: 1 }); }
    for (let i = ini; i < e.pos.length / 3; i++) letra.push(k);
    luz.push({ p: [x + (L.w * H) / 2, H * 0.5, 4], c: hex(cor), k: 1500, l: k });
    x += (L.w + gap) * H;
  });
  // treliça que segura as letras
  const W = total * H; b.mt('#2c3b38', 0.6, 0.5);
  for (const y of [-1.8, -5.2]) for (const z of [-1.5, -5]) b.tube([[-W / 2 - 4, y, z], [W / 2 + 4, y, z]], 0.3, 5);
  for (let i = 0; i <= 26; i++) { const X = -W / 2 - 4 + ((W + 8) * i) / 26; for (const z of [-1.5, -5]) b.tube([[X, -5.2, z], [X + (W + 8) / 26 / 2, -1.8, z]], 0.16, 4); b.tube([[X, -1.8, -1.5], [X, -1.8, -5]], 0.14, 4); if (i % 2) b.tube([[X, -1.8, -5], [X, H * 0.9, -2.5]], 0.15, 4); }
  for (const y of [H * 0.32, H * 0.72]) b.tube([[-W / 2, y, -2.2], [W / 2, y, -2.2]], 0.16, 4);
  return { b, e, luz, letra, W, H };
}

function neonMat() {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uAceso: { value: 0 } },
    vertexShader: `attribute vec4 aColor; attribute vec4 aMat; attribute float aLetra; varying vec3 vC,vN,vW; varying float vL; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vC=aColor.rgb*aColor.rgb*aMat.z; vL=aLetra; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vC,vN,vW; varying float vL; uniform float uAceso; ${NOISE} ${MEDIUM} void main(){ float k=clamp(uAceso*7.5-vL,0.,1.); float fl=k>=1.?1.:step(.45,hash11(floor(uTime*17.)+vL*7.))*k; fl*=.94+.06*sin(uTime*31.+vL*9.); float def=vL==4.?mix(.45,1.,step(.10,hash11(floor(uTime*5.)))):1.; vec3 V=normalize(uCam-vW); float f=max(dot(normalize(vN),V),0.); vec3 c=vC*(3.4+5.*f*f)*fl*mix(def,1.,uLife); c+=vec3(1.)*pow(f,3.)*1.4*fl; vec3 off=vC*.035+vec3(.01,.015,.017); gl_FragColor=vec4(applyMedium(off,vW)+glowThrough(c,vW),1.); }` });
}

// ---------- letreiros pequenos: texto desenhado em canvas
function placaNeon(texto, cor, { vertical = false, fonte = "500 104px 'Science Gothic', sans-serif" } = {}) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); const n = texto.length;
  if (vertical) { cv.width = 176; cv.height = 40 + n * 118; } else { c.font = fonte; cv.width = Math.min(1024, Math.ceil(c.measureText(texto).width + 90)); cv.height = 190; }
  c.font = fonte; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const desenha = (f) => { if (vertical) [...texto].forEach((l, i) => f(l, cv.width / 2, 78 + i * 118)); else f(texto, cv.width / 2, cv.height / 2 + 6); };
  // caixa de luz: vidro colorido aceso por dentro, mais claro no meio; a branca fica apagada para a letra aparecer
  const m = 12, W = cv.width, H = cv.height, g = vertical ? c.createLinearGradient(0, 0, W, 0) : c.createLinearGradient(0, 0, 0, H), claro = cor === NEON.branco ? 0.34 : 0.74;
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); [[0, 0.7], [0.5, 1], [1, 0.7]].forEach(([k, l]) => g.addColorStop(k, '#' + new THREE.Color(cor).multiplyScalar(l * l).getHexString())); c.globalAlpha = claro; c.fillStyle = g; c.fillRect(m, m, W - m * 2, H - m * 2); c.globalAlpha = 1;
  c.shadowColor = cor; c.strokeStyle = cor; c.globalAlpha = 0.5; c.shadowBlur = 26; c.lineWidth = 7; desenha((t, x, y) => c.strokeText(t, x, y)); c.globalAlpha = 1; c.shadowBlur = 8; c.fillStyle = cor; desenha((t, x, y) => c.fillText(t, x, y));
  c.shadowBlur = 0; c.fillStyle = '#fff8ee'; c.globalAlpha = 0.9; desenha((t, x, y) => c.fillText(t, x, y)); c.globalAlpha = 1;
  c.strokeStyle = cor; c.shadowBlur = 10; c.lineWidth = 4; c.strokeRect(m, m, W - m * 2, H - m * 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { ...U, uT: { value: t }, uS: { value: Math.random() * 100 } }, vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform sampler2D uT; uniform float uS; ${NOISE} ${MEDIUM} void main(){ vec3 c=texture(uT,vUv).rgb; c*=c; float f=mix(step(.05,hash11(floor(uTime*9.)+uS)),1.,.55)*(.93+.07*sin(uTime*40.+uS)); gl_FragColor=vec4(glowThrough(c*3.2*f*uCity,vW),0.); }` });
  return { mat, k: cv.width / cv.height };
}

export function criarVesper(renderer, scene) {
  const r = rng(1931), b = new Builder(), grupo = new THREE.Group(); b.push().t(0, CHAO, 0);
  // leito do mar
  const alt = (x, z) => { const d = Math.max(0, Math.abs(x) - 130) * 0.05 + Math.max(0, -z - 430) * 0.05; return Math.sin(x * 0.043) * Math.cos(z * 0.037) * 2.2 * Math.min(1, Math.max(0, Math.abs(x) - 26) / 40) + Math.sin(x * 0.11 + z * 0.07) * 0.6 + d * 0.8; };
  b.mt('#56645c', 0.95, 0, 0, PAT.ROCK).surf((u, v) => { const x = (u - 0.5) * 620, z = 140 - v * 810; return [x, alt(x, z), z, 0, 1, 0, x, z]; }, 124, 140);
  b.mt('#6d7a70', 0.6, 0, 0, PAT.MOSAIC).surf((u, v) => { const x = (u - 0.5) * 46, z = -20 - v * 200; return [x, 1.1, z, 0, 1, 0, x, z]; }, 12, 50); for (const s of [-1, 1]) b.mt('#7d8a80', 0.7).at(s * 23.4, 0, -120, () => b.box(1.2, 1.9, 200));

  // coração: estação, carregadoras, roda
  b.at(0, 0, Z0 + 18, () => estacao(b, r));
  for (const s of [-1, 1]) b.at(s * 43, 13, Z0 + 32, () => carregadora(b, s), -s * 0.10);
  const eixoY = 13 + 66, RW = 25;
  b.mt(COR.latao, 0.35, 0.95).push().t(0, eixoY, Z0 + 32).rz(Math.PI / 2).cyl(1.5, 1.5, 0.1, 6).lathe([[1.7, -46], [1.7, 46]], 18).pop();
  for (const s of [-1, 1]) b.mt('#7d9488', 0.6, 0.3).at(s * 43, eixoY - 3, Z0 + 32, () => { b.box(9, 5.6, 9); b.at(0, 5.6, 0, () => b.box(6, 1.6, 6)); });
  // torre-mãe atrás da roda
  b.at(0, 0, Z0 - 38, () => { torre(b, r, { w: 58, d: 46, h: 176, tipo: 3, cor: '#7c8d82' }); });

  // bairro: fileiras de torres, das mais próximas às silhuetas
  const cores = ['#6f8177', '#7f8d7f', '#5f726e', '#8a8f7c', '#6a7a80', '#7a7468'];
  const T = [[-58, -96, 26, 24, 74, 0], [60, -88, 26, 26, 66, 1], [-92, -132, 32, 28, 118, 2], [90, -138, 30, 30, 108, 3], [-66, -168, 24, 24, 62, 1], [68, -176, 28, 24, 84, 0], [-104, -196, 34, 30, 92, 3], [112, -208, 34, 32, 138, 2], [-86, -250, 30, 30, 134, 3], [88, -262, 30, 28, 96, 1], [-128, -276, 36, 32, 112, 0], [134, -300, 38, 34, 104, 3], [-58, -330, 32, 30, 128, 1], [60, -338, 34, 30, 150, 2], [-100, -350, 36, 32, 158, 2], [104, -372, 34, 30, 122, 0], [-150, -180, 36, 34, 78, 1], [156, -160, 34, 34, 88, 0]];
  T.forEach(([x, z, w, d, h, tipo], i) => b.at(x, alt(x, z) - 1, z, () => torre(b, r, { w, d, h, tipo, cor: cores[i % 6] }), r.range(-0.06, 0.06)));
  for (let i = 0; i < 46; i++) { const a = r.range(-1, 1), z = -400 - r() * 230, x = a * (120 + -z * 0.42), w = r.range(26, 44); b.at(x, 0, z, () => torre(b, r, { w, d: w * 0.9, h: r.range(60, 176) * (1 - Math.abs(a) * 0.35), tipo: r.pick([0, 1, 2, 3]), cor: cores[i % 6], pil: false })); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -120 - i * 44; b.at(s * (185 + r() * 60), 0, z, () => torre(b, r, { w: 34, d: 34, h: r.range(50, 110), tipo: r.pick([0, 2, 3]), cor: cores[i], pil: false })); }

  // túneis de vidro
  const TU = [[[-78, 17, -150], [-46, 17, -222], 4.0], [[82, 20, -148], [46, 20, -222], 4.0], [[-58, 52, -330], [-100, 52, -262], 3.6], [[78, 44, -190], [98, 44, -258], 3.6], [[-60, 12, -106], [-96, 14, -184], 3.8], [[58, 10, -100], [78, 12, -168], 3.8], [[-94, 66, -196], [-88, 66, -240], 3.2]];
  TU.forEach(([p, q, R]) => tunel(b, p, q, R, r));
  // avenida: luminárias, gente, jardins
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.at(s * 20.5, 1.1, -34 - i * 22, () => luminaria(b, 8.5));
  for (let i = 0; i < 90; i++) b.at(r.range(-18, 18), 1.1, r.range(-215, -60), () => P.gente(b, r));
  for (let i = 0; i < 120; i++) { const s = r() < 0.5 ? -1 : 1, x = s * r.range(27, 120), z = r.range(-230, -24); b.mt(r.pick(['#e0567e', '#e88a4a', '#8f6bc4', '#5fb7a5', '#d9b45a']), 0.85); b.at(x, alt(x, z), z, () => { const k = r.range(0.8, 2.6); for (let j = 0; j < 5; j++) { const a = j * 1.9 + r(); b.tube([[0, 0, 0], [Math.cos(a) * k * 0.4, k * 0.7, Math.sin(a) * k * 0.4], [Math.cos(a) * k * 0.75, k * 1.5, Math.sin(a) * k * 0.75]], (t) => k * 0.12 * (1.2 - 0.7 * t), 5); } }); }

  // letreiros: cada um nasceu de algo que Alva jogou fora
  const placas = [
    ['PIANO BAR', NEON.rosa, [-38.5, 40, -83.5], 21, 0], ['LIVRARIA', NEON.ciano, [44.5, 34, -74.5], 19, 0], ['O DIÁRIO', NEON.branco, [58, 95, -322.4], 26, 0], ['HOTEL', NEON.rubi, [73, 58, -120], 0, 1, 9.5], ['CINEMA', NEON.ambar, [-41, 24, -119], 0, 1, 7], ['RELOJOARIA', NEON.verde, [73, 34, -122.4], 25, 0], ['OFICINA', NEON.ambar, [-52, 40, -155.4], 20, 0], ['BAILE', NEON.lilas, [53, 56, -163.4], 18, 0], ['MATERNIDADE', NEON.ciano, [-86, 112, -234.4], 28, 0], ['RÁDIO VÉSPER', NEON.rosa, [96, 92, -191.4], 30, 0], ['CAFÉ', NEON.rubi, [46.5, 16, -70], 0, 1, 5.2], ['ESCOLA', NEON.verde, [-70, 48, -234.4], 19, 0],
  ];
  const luzPlaca = [];
  placas.forEach(([t, c, p, w, v, wv]) => { const P2 = [p[0], CHAO + p[1], p[2]]; const { mat, k } = placaNeon(t, c, { vertical: !!v }); const W = v ? wv : w, H = v ? wv / k : w / k; const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat); m.position.set(P2[0], P2[1], P2[2] + 1.2); m.renderOrder = 12; if (v) m.rotation.y = p[0] < 0 ? 0.5 : -0.5; grupo.add(m); b.mt('#0a100f', 0.8, 0.2).at(p[0], p[1] - H / 2 - 0.5, p[2] + 0.3, () => b.box(W + 1, H + 1, 0.7), v ? (p[0] < 0 ? 0.5 : -0.5) : 0); b.light(p[0], p[1] - H * 0.5, p[2] + 12, c, 400); luzPlaca.push({ p: [P2[0], P2[1], P2[2] + 3], c: hex(c), k: 760 }); });
  b.pop();

  // letreiro principal
  const L = letreiro(), base = new THREE.Vector3(0, CHAO + 112, Z0 + 34);
  L.luz.forEach((l) => b.lights.push({ p: [l.p[0] + base.x, l.p[1] + base.y, l.p[2] + base.z], c: l.c, k: l.k }));
  b.push().t(base.x, base.y, base.z); for (const x of [-52, -30, 30, 52]) { b.mt('#2c3b38', 0.6, 0.5); b.tube([[x, -5, -3], [x * 0.86, -30, -3]], 0.5, 6); b.tube([[x, -5, -5], [x * 0.7, -30, -9]], 0.35, 5); } b.pop();

  const g = b.geometry(), bake = bakeVertexLight(renderer, g, { dirs: 72, size: 2048, lights: b.lights, bias: 0.9 });
  const cidade = new THREE.Mesh(g, materialFundo(bake)); cidade.frustumCulled = false; grupo.add(cidade);
  const eg = L.b.geometry(), estrutura = new THREE.Mesh(eg, materialFundo(null)); estrutura.position.copy(base); estrutura.frustumCulled = false; grupo.add(estrutura);
  const ng = L.e.geometry(); ng.setAttribute('aLetra', new THREE.Float32BufferAttribute(L.letra, 1));
  const neon = new THREE.Mesh(ng, neonMat()); neon.position.copy(base); neon.frustumCulled = false; grupo.add(neon);

  const rb = new Builder(); roda(rb, RW); const wheel = new THREE.Mesh(rb.geometry(), materialFundo(null)); wheel.position.set(0, CHAO + eixoY, Z0 + 32); wheel.frustumCulled = false; grupo.add(wheel);
  // cabos que sobem da roda até Alva
  const cb = new Builder(); cb.mt('#3b4a46', 0.6, 0.4); for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) cb.tube([[s * (RW - 1), CHAO + eixoY, Z0 + 32 + z], [s * (RW - 1), CHAO + eixoY + 330, Z0 + 32 + z]], 0.42, 5); const cabos = new THREE.Mesh(cb.geometry(), materialFundo(null)); cabos.frustumCulled = false; grupo.add(cabos);

  // vidro dos túneis
  const vb = new Builder(); TU.forEach(([p, q, R]) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d); vb.push().t(p[0], p[1] + CHAO, p[2]).ry(Math.atan2(d[0], d[2])).rx(-Math.asin(d[1] / l) + Math.PI / 2).lathe([[R * 0.98, 0], [R * 0.98, l]], 28).pop(); });
  const vidro = new THREE.Mesh(vb.geometry(), new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'varying vec3 vN,vW; void main(){ vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vN,vW; ${MEDIUM} void main(){ vec3 V=normalize(uCam-vW); float f=pow(1.-abs(dot(normalize(vN),V)),2.4); gl_FragColor=vec4(glowThrough((vec3(1.,.62,.30)*.055+mix(vec3(.10,.42,.44),vec3(.5,.45,.35),uLife)*f*.55)*uCity,vW),0.); }` })); vidro.frustumCulled = false; vidro.renderOrder = 11; grupo.add(vidro);

  // holofotes
  const cg = new THREE.CylinderGeometry(1, 0.06, 1, 28, 1, true); cg.translate(0, 0.5, 0);
  const holo = [[-92, 118, -132, 0.35, 0.5], [90, 108, -138, -0.4, 1.9], [-100, 158, -350, 0.18, 3.1], [60, 150, -338, -0.2, 4.2], [0, 205, Z0 - 38, 0.05, 5.5], [134, 104, -300, -0.5, 0.9]].map(([x, y, z, inc, f]) => { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: 'varying vec3 vN,vW; varying float vT; void main(){ vT=position.y; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z)); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vN,vW; varying float vT; ${NOISE} ${MEDIUM} void main(){ vec3 V=normalize(uCam-vW); float e=pow(abs(dot(normalize(vN),V)),2.2); float n=.7+.5*vnoise3(vW*.05+vec3(0.,-uTime*.3,0.)); float a=e*pow(clamp(1.-vT,0.,1.),1.7)*n; gl_FragColor=vec4(glowThrough(mix(vec3(.30,.75,.72),vec3(1.,.82,.55),uLife)*a*.17*uCity,vW),0.); }` })); m.position.set(x, CHAO + y, z); m.scale.set(20, 210, 20); m.userData = { inc, f }; m.frustumCulled = false; m.renderOrder = 13; grupo.add(m); return m; });

  const halosNeon = criarHalos(L.luz.map((l) => ({ ...l, p: [l.p[0] + base.x, l.p[1] + base.y, l.p[2] + base.z] })), { raio: 1.15, forca: 0 });
  const halos = criarHalos([...b.lights.filter((l) => l.k < 100 && l.p[2] > -390), ...luzPlaca], { raio: 1.05, forca: 0.3, pisca: 0 }); grupo.add(halos, halosNeon);
  const cardumes = [criarCardume({ centro: [-20, CHAO + 62, -150], raio: [44, 9, 26], n: 260, espalha: 9, tam: 1.7, vel: 0.10, cor: '#9fb9b8', cor2: '#d9a75c', sd: 9 }), criarCardume({ centro: [52, CHAO + 104, -210], raio: [50, 10, 30], n: 200, espalha: 10, tam: 1.8, vel: -0.08, cor: '#8fb0b4', cor2: '#c4d2c9', sd: 10 })]; grupo.add(...cardumes);
  const baleia = criarBaleia(58); grupo.add(baleia);
  grupo.add(criarBolhas([[-34, CHAO, -118, 120], [36, CHAO, -96, 110], [-27, CHAO, -58, 90], [70, CHAO, -210, 130], [-78, CHAO, -224, 130], [22, CHAO, -200, 90]], 64));
  const al = []; for (let i = 0; i < 90; i++) { const s = r() < 0.5 ? -1 : 1; al.push([s * r.range(27, 90), CHAO, r.range(-210, 10), r.range(7, 22)]); } grupo.add(criarAlgas(al));
  scene.add(grupo);
  return { grupo, neon, wheel, holo, halosNeon, halos, baleia, base, tris: g.index.count / 3,
    anima(t, aceso, giro) {
      wheel.rotation.z = giro; neon.material.uniforms.uAceso.value = aceso; halosNeon.material.uniforms.uK.value = 0.34 * aceso;
      holo.forEach((m) => { const { inc, f } = m.userData; m.rotation.set(Math.sin(t * 0.11 + f) * 0.35 - 0.1, 0, inc + Math.sin(t * 0.17 + f * 2) * 0.3); });
      const a = t * 0.028 + 2.2; baleia.position.set(Math.cos(a) * 128, CHAO + 172 + Math.sin(t * 0.09) * 8, -215 + Math.sin(a) * 62); baleia.rotation.set(0.04, -a + Math.PI, 0.10, 'YXZ'); } };
}
