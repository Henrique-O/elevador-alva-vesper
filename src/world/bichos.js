import * as THREE from 'three';
import { U, NOISE, MEDIUM } from './glsl.js';
import { rng } from './builder.js';

const TAU = Math.PI * 2;
export const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** Halo de cada lâmpada na água turva. */
export function criarHalos(luzes, { raio = 1, forca = 1, pisca = 0 } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const p = [], c = []; luzes.forEach((l) => { p.push(...l.p, Math.sqrt(l.k) * raio); c.push(...l.c); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(p), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = luzes.length;
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { ...U, uK: { value: forca } },
    vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec2 vQ; varying vec3 vC; ${MEDIUM} void main(){ vQ=position.xy; vec4 v=viewMatrix*vec4(aP.xyz,1.); v.xyz+=normalize(-v.xyz)*1.2; v.xy+=position.xy*aP.w; float f=${pisca ? '.86+.14*sin(uTime*7.+aP.x*3.)*sin(uTime*3.1+aP.y)' : '1.'}; vC=glowThrough(aC,aP.xyz)*f; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; uniform float uK; void main(){ float r=length(vQ); if(r>1.) discard; float g=pow(max(1.-r,0.),3.2)*.5+exp(-r*r*40.)*.6; gl_FragColor=vec4(vC*g*uK,0.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; return o;
}

/** Neve marinha e bolhas: uma caixa de partículas que acompanha a câmera. */
export function criarNeve(n = 1500) {
  const r = rng(3), p = [], s = []; for (let i = 0; i < n; i++) { p.push(r(), r(), r()); s.push(r(), r(), r(), r()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({ ...add, uniforms: { ...U, uPx: { value: 900 } },
    vertexShader: `attribute vec4 aS; uniform float uPx; varying float vA; varying vec3 vC; ${MEDIUM}
      void main(){ vec3 B=vec3(64.,44.,64.); vec3 q=position*B; float bol=step(.94,aS.x);
        q.y+=mix(-uTime*(.18+.35*aS.y),uTime*(2.2+1.8*aS.y),bol); q.x+=sin(uTime*.35+aS.z*20.)*.7; q.z+=cos(uTime*.28+aS.w*20.)*.7;
        vec3 c0=uCam+uFwd*30.; vec3 w=c0+mod(q-c0+B*.5,B)-B*.5; float su=smoothstep(-1.,-9.,w.y);
        vec4 v=viewMatrix*vec4(w,1.); float d=-v.z; gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.018+.045*aS.w*aS.w+bol*.05)/max(d,1.),1.,9.);
        float near=smoothstep(2.,7.,d)*smoothstep(33.,18.,d); vC=waterAmbient(w.y)*5.+vec3(.010,.017,.020)+vec3(1.,.74,.45)*uLamp*.05*smoothstep(30.,6.,d)+uCity*vec3(.05,.10,.10)*smoothstep(-380.,-520.,w.y); vA=near*su*(.35+.65*aS.y); if(uCam.y>1.) vA=0.; }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 q=gl_PointCoord-.5; float a=smoothstep(.5,.05,length(q)); gl_FragColor=vec4(vC*a*vA,0.); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 22; return o;
}

/** Cardume: cada peixe segue o mesmo caminho com o seu atraso e o seu desvio. */
export function criarCardume({ n = 240, centro, raio, vel = 0.16, cor = '#cfe3e0', cor2 = '#f0b24c', tam = 0.7, espalha = 5, sd = 1 }) {
  const B = new THREE.BufferGeometry(); const V = [], N = [], I = [];
  const sec = [[0.5, 0, 0], [0.32, 0.12, 0.05], [0.08, 0.19, 0.08], [-0.2, 0.11, 0.045], [-0.4, 0.035, 0.015]];
  sec.forEach(([z, h, w]) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; V.push(Math.cos(a) * w, Math.sin(a) * h, z); N.push(Math.cos(a), Math.sin(a) * 0.5, 0); } });
  for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) { const a = j * 6 + k, b = j * 6 + ((k + 1) % 6); I.push(a, b, b + 6, a, b + 6, a + 6); }
  const t = V.length / 3; V.push(0, 0, -0.38, 0, 0.19, -0.68, 0, -0.19, -0.68, 0, 0, -0.55, 0, 0.18, 0.15, 0, 0.31, -0.08, 0, 0.12, -0.2); for (let i = 0; i < 7; i++) N.push(1, 0, 0); I.push(t, t + 1, t + 3, t, t + 3, t + 2, t + 4, t + 5, t + 6);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
  const r = rng(sd * 77), s = []; for (let i = 0; i < n; i++) s.push(r(), r(), r(), r()); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(s), 4)); g.instanceCount = n;
  const c = (h) => ({ value: new THREE.Color(h) });
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uC: { value: new THREE.Vector3(...centro) }, uR: { value: new THREE.Vector3(...raio) }, uV: { value: vel }, uA: c(cor), uB: c(cor2), uT: { value: tam }, uE: { value: espalha }, uCaustic: { value: null } },
    vertexShader: `attribute vec4 aS; uniform vec3 uC,uR; uniform float uV,uT,uE; varying vec3 vW,vN,vO; varying float vS; ${MEDIUM}
      vec3 cam(float a){ return uC+vec3(cos(a)*uR.x,sin(a*2.+.7)*uR.y,sin(a)*uR.z)+vec3(sin(a*3.1)*.12*uR.x,0.,cos(a*2.3)*.14*uR.z); }
      vec3 pos(float t){ float a=t*uV-aS.x*.75; vec3 o=(aS.yzw-.5)*2.; o=o*(1.-.35*dot(o,o)*.33); return cam(a)+o*uE*vec3(1.,.62,1.)*(1.+.25*sin(t*.7+aS.x*9.)); }
      void main(){ vec3 p=pos(uTime), q=pos(uTime+.12); vec3 f=normalize(q-p); vec3 r=normalize(cross(vec3(0,1,0),f)); vec3 u=cross(f,r); mat3 M=mat3(r,u,f);
        vec3 l=position; float w=sin(uTime*11.+aS.y*30.+l.z*5.)*(.5-l.z); l.x+=w*.085; l*=uT*(.7+.6*aS.w); vec4 W=vec4(p+M*l,1.); vW=W.xyz; vN=M*normal; vO=position; vS=aS.z; gl_Position=projectionMatrix*viewMatrix*W; }`,
    fragmentShader: `varying vec3 vW,vN,vO; varying float vS; uniform vec3 uA,uB; ${NOISE} ${MEDIUM} void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 a=mix(uA,uB,step(.62,vS)); a=mix(a*.35,a,smoothstep(.12,-.05,vO.y)); vec3 V=normalize(uCam-vW); float up=N.y*.5+.5;
      vec3 c=a*(waterAmbient(vW.y)*(1.2+2.4*up)+vec3(.9,1.05,.95)*exp(vW.y/58.)*up*.55); c+=a*pow(max(dot(reflect(-V,N),normalize(vec3(uSunDir.x*.42,1.,uSunDir.z*.42))),0.),12.)*exp(vW.y/60.)*1.6; c+=a*vec3(1.,.75,.45)*uLamp*.16*exp(-distance(vW,uCam)*.05); gl_FragColor=vec4(applyMedium(c,vW),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

/** Águas-vivas: sino que pulsa, franja e tentáculos, tudo translúcido. */
export function criarAguasVivas(lista) {
  const V = [], K = [], I = []; const nu = 28, nv = 14;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu) * TAU, e = (j / nv) * 1.75; const q = Math.sin(Math.min(e, 1.57)) * (e > 1.57 ? 1 - (e - 1.57) * 0.55 : 1), y = Math.cos(e) * 0.72; V.push(Math.cos(a) * q, y, Math.sin(a) * q); K.push(0, j / nv, i / nu); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
  const fita = (a, q, L, w, tipo) => { const n = 18, o = V.length / 3, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k <= n; k++) { const t = k / n; for (const e of [-1, 1]) { V.push(c * q - s * w * e * (1 - t * 0.75), -0.05 - t * L, s * q + c * w * e * (1 - t * 0.75)); K.push(tipo, t, a / TAU); } } for (let k = 0; k < n; k++) { const x = o + k * 2; I.push(x, x + 1, x + 3, x, x + 3, x + 2); } };
  for (let i = 0; i < 18; i++) fita((i / 18) * TAU, 0.93, 3.4 + (i % 3) * 0.9, 0.02, 1); for (let i = 0; i < 5; i++) fita((i / 5) * TAU + 0.3, 0.22, 2.5, 0.17, 2);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I);
  const p = [], c = []; const col = new THREE.Color(); lista.forEach((l) => { p.push(...l.p, l.s); col.set(l.c); c.push(col.r, col.g, col.b); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(p), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = lista.length;
  const m = new THREE.ShaderMaterial({ ...add, side: THREE.DoubleSide, uniforms: { ...U },
    vertexShader: `attribute vec3 aK; attribute vec4 aP; attribute vec3 aC; varying vec3 vN,vV,vK,vC; varying float vD; ${MEDIUM}
      void main(){ float ph=aP.x*1.7+aP.y; float t=uTime*1.15+ph; float b=sin(t); vec3 l=position; float pul=1.+.13*b;
        if(aK.x<.5){ l.xz*=mix(1.,pul,smoothstep(.2,1.,aK.y)); l.y*=1.-.10*b; vN=normalize(vec3(position.x,position.y*1.4,position.z)); }
        else { l.xz*=mix(pul,1.,.4); float k=aK.y; l.x+=sin(t*.9-k*5.+aK.z*6.)*.26*k*(aK.x>1.5?1.5:1.); l.z+=cos(t*.8-k*4.4+aK.z*9.)*.26*k; vN=vec3(0.,0.,1.); }
        l*=aP.w; vec3 w=aP.xyz+l; w.y+=sin(uTime*.22+ph)*3.+b*.12*aP.w; w.x+=sin(uTime*.13+ph*2.)*2.2; vK=aK; vC=aC; vV=normalize(uCam-w); vD=distance(uCam,w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); vC=glowThrough(aC,w); }`,
    fragmentShader: `varying vec3 vN,vV,vK,vC; varying float vD; uniform float uTime; void main(){ vec3 c; if(vK.x<.5){ float f=pow(1.-abs(dot(normalize(vN),vV)),2.); float ra=.5+.5*cos(vK.z*6.2832*16.); c=vC*(.05+f*.62+ra*smoothstep(.3,.95,vK.y)*.16+smoothstep(.90,1.,vK.y)*.35); c+=vC*exp(-vK.y*7.)*.35; } else if(vK.x<1.5) c=vC*.30*(1.-vK.y); else c=vC*.22*(1.-vK.y)*(.6+.4*sin(vK.y*40.)); gl_FragColor=vec4(c*smoothstep(2.,8.,vD),0.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 21; return o;
}

/** Baleia-jubarte: corpo por seções, nadadeiras longas e cauda, nadando no shader. */
export function criarBaleia(L = 34) {
  const V = [], N = [], I = [], Q = [], nz = 54, na = 26;
  const R = (t) => 0.128 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85) * (t > 0.62 ? 1 - 0.55 * ((t - 0.62) / 0.38) ** 1.2 : 1) + 0.006;
  for (let j = 0; j <= nz; j++) { const t = j / nz, r = R(t); for (let i = 0; i <= na; i++) { const a = (i / na) * TAU, c = Math.cos(a), s = Math.sin(a); const boca = t < 0.36 && s < 0 ? 1 + 0.32 * Math.sin((t / 0.36) * Math.PI) * -s : 1; V.push(c * r * 1.02, s * r * boca * (t > 0.7 ? 1.15 : 1) + (t < 0.2 ? -(0.2 - t) * 0.12 : 0), 0.5 - t); N.push(c, s, 0); Q.push(t, a); } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
  const asa = (pts, th, tq) => { const o = V.length / 3; pts.forEach(([a, b]) => { for (const e of [-1, 1]) for (const [p, k] of [[a, 1], [b, 0]]) { V.push(p[0], p[1] + e * th * k, p[2]); N.push(0, e, 0); Q.push(tq, 9); } }); for (let k = 0; k < pts.length - 1; k++) { const x = o + k * 4, y = x + 4; I.push(x, x + 1, y + 1, x, y + 1, y, x + 2, y + 2, y + 3, x + 2, y + 3, x + 3); } };
  for (const s of [-1, 1]) {
    asa([0, 0.25, 0.5, 0.75, 1].map((t) => { const x = s * (0.10 + t * 0.27), y = -0.045 - t * 0.10, z = 0.20 - t * 0.15, w = 0.062 * (1 - t * 0.72); return [[x, y, z + w * 0.4], [x, y, z - w]]; }), 0.010, 0.3);
    asa([0, 0.3, 0.6, 0.85, 1].map((t) => { const x = s * t * 0.185, z = -0.475 - t * 0.052 + 0.03 * Math.sin(t * 3.1), w = 0.074 * (1 - t * 0.86); return [[x, 0.0, z + w * 0.5], [x, 0.0, z - w * (0.55 + 0.35 * t)]]; }), 0.007, 1);
  }
  asa([[[0, 0.108, -0.10], [0, 0.10, -0.2]], [[0, 0.135, -0.165], [0, 0.128, -0.2]]], 0.004, 0.68);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V.map((x) => x * L), 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uL: { value: L } },
    vertexShader: `attribute vec2 aQ; varying vec3 vW,vN; varying vec2 vQ; uniform float uTime,uL; void main(){ vec3 p=position; float t=aQ.x; float b=sin(uTime*.75-t*2.6)*pow(t,2.)*.085*uL; p.y+=b; if(aQ.y>8.&&t<.5) p.y+=sin(uTime*.55)*abs(p.x)*.16; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vQ=aQ; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW,vN; varying vec2 vQ; uniform float uL; ${NOISE} ${MEDIUM} void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float v=smoothstep(-.1,-.6,sin(vQ.y))*step(vQ.y,8.); vec3 a=mix(vec3(.055,.070,.080),vec3(.42,.45,.44),v*smoothstep(.62,.35,vQ.x)); a*=.75+.5*fbm(vec2(vQ.x*22.,vQ.y*4.)); a*=1.-.5*v*smoothstep(.45,.30,vQ.x)*step(.5,fract(vQ.y*8.)); vec3 c=a*(waterAmbient(vW.y)*(1.6+2.6*max(N.y*.5+.5,0.))+vec3(.5,.9,.9)*exp(vW.y/70.)*max(N.y,0.)*.4); c+=a*vec3(1.,.74,.45)*uLamp*.10*exp(-distance(vW,uCam)*.03); c+=a*uCity*vec3(.22,.34,.30)*max(-N.y*.6+.4,0.)*smoothstep(-300.,-480.,vW.y);
      float ab=smoothstep(-190.,-300.,vW.y); vec3 VV=normalize(uCam-vW); float fr=pow(1.-abs(dot(N,VV)),2.6); c+=ab*(fr*mix(vec3(.050,.130,.145),vec3(.16,.115,.05),smoothstep(.1,-.8,N.y))+a*vec3(.05,.15,.16)*max(N.y*.6+.4,0.)+a*vec3(.62,.44,.20)*max(-N.y,0.)*.55);
      vec2 oe=vec2((vQ.x-.232)*uL,(vQ.y-6.02)*uL*.115); float ol=length(oe*vec2(.8,1.))*step(vQ.y,8.)+step(8.,vQ.y)*9.; c=mix(c,vec3(.16,.15,.13)*(.4+ab),smoothstep(.95,.80,ol)*.7); c=mix(c,vec3(.002),smoothstep(.62,.50,ol)); c+=vec3(1.1,.82,.46)*smoothstep(.17,.07,length(oe-vec2(-.14,.18)))*(.25+ab);
      gl_FragColor=vec4(applyMedium(c,vW),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

/** Algas gigantes: fitas com folhas que ondulam do pé à ponta. */
export function criarAlgas(lista) {
  const V = [], K = [], I = [], n = 30; const r = rng(21);
  for (let k = 0; k <= n; k++) for (const e of [-1, 1]) { V.push(e * 0.05, k / n, 0); K.push(k / n, 0); }
  for (let k = 0; k < n; k++) { const x = k * 2; I.push(x, x + 1, x + 3, x, x + 3, x + 2); }
  for (let k = 1; k < 46; k++) { const y = k / 46, a = k * 2.4, o = V.length / 3, L = 1.0 + r() * 1.1, w = 0.15 + r() * 0.1, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= 4; j++) { const t = j / 4, q = w * Math.sin(Math.PI * Math.min(0.96, t * 0.9 + 0.08)); for (const e of [-1, 1]) { V.push(c * L * t - s * q * e, y + (t * 0.55 - t * t * 0.75) * 0.045, s * L * t + c * q * e); K.push(y, t); } } for (let j = 0; j < 4; j++) { const x = o + j * 2; I.push(x, x + 1, x + 3, x, x + 3, x + 2); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(lista.flat()), 4)); g.instanceCount = lista.length;
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `attribute vec2 aK; attribute vec4 aP; varying vec3 vW,vN; varying vec2 vK; ${MEDIUM} void main(){ float H=aP.w, k=aK.x; vec3 p=position; p.y*=H; float ph=aP.x*.9+aP.z*.5; float c=cos(ph*7.),s=sin(ph*7.); p.xz=mat2(c,-s,s,c)*p.xz; float am=k*k*H*.10+k*.5; p.x+=sin(uTime*.55+ph-k*3.2)*am+k*k*H*.06; p.z+=cos(uTime*.43+ph*1.3-k*2.6)*am*.7; p.y+=sin(uTime*1.1+ph+aK.y*2.)*aK.y*.12; vec4 w=vec4(aP.xyz+p,1.); vW=w.xyz; vK=aK; vN=normalize(vec3(c*.4,1.,s*.4)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW,vN; varying vec2 vK; ${NOISE} ${MEDIUM} void main(){ vec3 a=mix(vec3(.120,.170,.045),vec3(.330,.300,.075),smoothstep(.0,1.,vK.y*.7+vK.x*.3)); vec3 V=normalize(vW-uCam); float bk=pow(max(dot(V,normalize(vec3(uSunDir.x*.42,1.,uSunDir.z*.42))),0.),2.); vec3 c=a*(waterAmbient(vW.y)*4.2+vec3(.9,1.1,.8)*exp(vW.y/52.)*(.35+1.4*bk)); c+=a*vec3(1.,.74,.45)*uLamp*.35*exp(-distance(vW,uCam)*.045); gl_FragColor=vec4(applyMedium(c,vW),1.); }` })); o.frustumCulled = false; return o;
}

/** Colunas de bolhas saindo de respiros. */
export function criarBolhas(fontes, porFonte = 70) {
  const p = [], s = [], r = rng(5); fontes.forEach((f) => { for (let i = 0; i < porFonte; i++) { p.push(f[0], f[1], f[2]); s.push(r(), r(), r(), f[3]); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { ...U, uPx: { value: 900 } }, vertexShader: `attribute vec4 aS; uniform float uPx; varying vec3 vC; ${MEDIUM} void main(){ float k=fract(aS.x+uTime*(.05+.05*aS.y)); vec3 w=position; w.y+=k*aS.w; float e=(.4+k*3.4); w.x+=(sin(uTime*1.7+aS.z*40.+k*14.)*.5+(aS.y-.5)*2.)*e; w.z+=(cos(uTime*1.5+aS.y*40.+k*12.)*.5+(aS.z-.5)*2.)*e; vec4 v=viewMatrix*vec4(w,1.); float d=max(-v.z,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.25+.65*aS.z*aS.z)*(.6+k)/d,1.2,16.); vC=(waterAmbient(w.y)*2.6+uCity*vec3(.10,.17,.16))*exp(-WATER_EXT*d*clar())*smoothstep(0.,.06,k)*smoothstep(1.,.75,k); }`, fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q); if(d>.5) discard; float a=smoothstep(.5,.42,d)*(.25+.75*smoothstep(.22,.46,d))+smoothstep(.13,.02,length(q-vec2(-.16,-.16)))*1.6; gl_FragColor=vec4(vC*a,0.); }` })); o.frustumCulled = false; o.renderOrder = 23; return o;
}
