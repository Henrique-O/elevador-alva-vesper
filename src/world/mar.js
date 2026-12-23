import * as THREE from 'three';
import { U, NOISE, MEDIUM } from './glsl.js';
import { Builder, PAT, rng } from './builder.js';
import { bakeVertexLight } from './bake.js';
import { ARCH_VERT, PATTERNS } from './materials.js';
import { drawFS, fsMaterial } from './fullscreen.js';
import * as P from './pecas.js';

const TAU = Math.PI * 2;

/** Textura de cáusticas que se repete; o mar, os raios e o recife leem dela. */
export function criarCausticas(renderer) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const m = fsMaterial(`varying vec2 vUv; ${NOISE}
    vec2 g(ivec2 c,int n){ c=((c%n)+n)%n; return hash22(vec2(c)+.5); }
    float vor(vec2 p,int n){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.;
      for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 r=vec2(x,y)+g(i+ivec2(x,y),n)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d; }
      return sqrt(b)-sqrt(a); }
    void main(){ vec2 w=vec2(sin(vUv.y*6.2832*2.)+sin(vUv.x*6.2832*3.+1.),cos(vUv.x*6.2832*2.)+sin(vUv.y*6.2832*3.+2.))*.012;
      float a=vor((vUv+w)*7.,7), b=vor((vUv-w)*13.+.5,13);
      float c=pow(1.-smoothstep(0.,.34,a),2.2)*.85+pow(1.-smoothstep(0.,.30,b),2.)*.35; gl_FragColor=vec4(vec3(c),1.); }`);
  drawFS(renderer, m, rt);
  renderer.setRenderTarget(null);
  m.dispose();
  return rt.texture;
}

/** Superfície do mar: um disco só, visto por cima, por baixo e atravessado pela lente. */
export function criarMar() {
  const aneis = 260, seg = 220, pos = [], idx = [];
  for (let j = 0; j <= aneis; j++) { const r = 0.02 + 0.16 * (Math.pow(1.0435, j) - 1) * 3.2; for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU + (j % 2) * (Math.PI / seg); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let j = 0; j < aneis; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U },
    vertexShader: `${MEDIUM} varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); float r=length(w.xz-uCam.xz); w.y+=waveH(w.xz)*smoothstep(700.,60.,r); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; ${NOISE} ${MEDIUM}
    float det(vec2 p){ float t=uTime; return vnoise(p*.55+vec2(t*.55,t*.2))*.55+vnoise(p*1.35-vec2(t*.4,-t*.75))*.28+vnoise(p*3.1+vec2(t*1.1,t*.6))*.12; }
    void main(){
      vec3 v=vW-uCam; float dist=length(v); vec3 rd=v/dist;
      vec2 p=vW.xz; float e=.35; float h0=waveH(p); vec2 gr=vec2(waveH(p+vec2(e,0.))-h0,waveH(p+vec2(0.,e))-h0)/e;
      float k=smoothstep(520.,8.,dist); float e2=.12+dist*.0016; float d0=det(p); vec2 g2=vec2(det(p+vec2(e2,0.))-d0,det(p+vec2(0.,e2))-d0)/e2;
      vec2 g3=vec2(vnoise(p*.045+uTime*.10)-.5,vnoise(p*.045+31.-uTime*.08)-.5)*.16;
      vec3 N=normalize(vec3(-gr.x-g2.x*.42*(.25+.75*k)-g3.x,1.,-gr.y-g2.y*.42*(.25+.75*k)-g3.y));
      vec3 lq=lens(rd); bool under=uCam.y<1.6 && lq.y<waveH(lq.xz);
      vec3 c;
      if(!under){
        vec3 R=reflect(rd,N); R.y=abs(R.y); float f=.02+.98*pow(1.-max(dot(-rd,N),0.),5.); f*=.86;
        vec3 body=mix(vec3(.004,.036,.044),vec3(.012,.016,.040),uDusk)+mix(vec3(.010,.105,.100),vec3(.06,.03,.05),uDusk)*smoothstep(.1,1.1,h0+.3)*.6;
        c=mix(body,skyColor(R),f);
        float gl=max(dot(R,normalize(vec3(SLIT.x,.045,SLIT.z))),0.);
        c+=mix(vec3(1.,.80,.50),vec3(1.,.36,.18),uDusk)*(pow(gl,900.)*5.+pow(gl,90.)*.20)*uUnder;
        float fo=smoothstep(.62,.95,h0*.75+d0*.75)*smoothstep(.42,.75,vnoise(p*2.2+uTime*.3))*smoothstep(260.,20.,dist); c=mix(c,vec3(.55,.62,.62)*mix(1.,.5,uDusk),fo*.55);
      } else {
        /* janela de Snell: o céu inteiro espremido num círculo de luz */
        vec3 M=-N; vec3 T=refract(rd,M,1.333); 
        vec3 deep=waterAmbient(-6.)*.9;
        if(dot(T,T)<.01) c=deep*(.75+.8*d0);
        else { float cs=max(dot(rd,N),0.); float fr=.02+.98*pow(1.-max(dot(T,N),0.),5.);
          vec3 s=mix(vec3(.55,.80,.80),vec3(.55,.35,.55),uDusk)*(.8+1.6*smoothstep(.65,1.,cs)); s+=vec3(1.,.95,.8)*pow(max(dot(normalize(T),normalize(vec3(uSunDir.x*.55,1.,uSunDir.z*.55))),0.),36.)*3.2;
          c=mix(s,deep,clamp(fr,0.,1.)); }
      }
      gl_FragColor=vec4(applyMedium(c,vW),1.);
    }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

/** Material das peças de mar: luz difusa, cáusticas embaixo d'água, craca na linha d'água. */
export function materialMar(bake, caustic, extra = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: ARCH_VERT,
    fragmentShader: `varying vec3 vN,vW,vC,vL; varying vec4 vM; varying vec2 vUv,vAO; uniform sampler2D uCaustic; uniform vec3 uLampPos; uniform float uCraca;
    ${NOISE} ${MEDIUM} ${PATTERNS}
    float rk(vec3 p){ return vnoise3(p)*.58+vnoise3(p*2.3+4.)*.28+vnoise3(p*5.3+9.)*.14; }
    void main(){
      vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); float nv=dot(N,V); if(nv<-.25) N=-N; else if(nv<0.) N=normalize(N-V*nv*1.02);
      float px=max(length(dFdx(vUv)),length(dFdy(vUv))); int id=int(vM.w+.5); vec4 pt=pattern(id,vUv,vW,px); vec3 alb=vC*pt.x; float rough=vM.x,metal=vM.y;
      if(id==11){
        if(vW.y<-286.){ float k=smoothstep(-346.,-290.,vW.y); if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>k) discard; }
        /* pedra com relevo e crosta de algas calcárias, esponjas e coral */
        float per=smoothstep(170.,40.,distance(vW,uCam)), vivo=mix(1.,.10,smoothstep(-74.,-215.,vW.y));
        vec3 q=vW*.62; float e=.17, n0=rk(q); vec3 g=vec3(rk(q+vec3(e,0.,0.)),rk(q+vec3(0.,e,0.)),rk(q+vec3(0.,0.,e)))-n0; N=normalize(N-g/e*.62*per);
        float m1=vnoise3(vW*.21+3.), m2=vnoise3(vW*.29+17.), m3=rk(vW*1.25+30.);
        vec3 cr=mix(vec3(.40,.075,.16),vec3(.50,.23,.045),smoothstep(.40,.60,m1)); cr=mix(cr,vec3(.04,.30,.25),smoothstep(.55,.70,m2)); cr=mix(cr,vec3(.33,.13,.42),smoothstep(.30,.18,m2)*.8);
        alb*=.45+1.15*n0; alb=mix(alb,cr*(.35+1.35*m3),smoothstep(.45,.60,m3)*.88*vivo*per);
      }
      float wet=smoothstep(1.6,.1,vW.y); float nz=fbm3(vW*1.7);
      vec3 craca=mix(vec3(.050,.085,.050),vec3(.20,.18,.14),smoothstep(.45,.62,nz)); alb=mix(alb,craca,smoothstep(.9,-1.4,vW.y+nz*2.4-1.2)*.88*(1.-vM.z)*uCraca); alb*=1.-.35*wet;
      vec3 c; float occ=clamp(vAO.x+vAO.y,0.,1.);
      if(vW.y>0.){
        vec3 amb=mix(vec3(.170,.250,.290),vec3(.120,.080,.150),uDusk)*vAO.x*1.35+vec3(.05,.09,.09)*vAO.y;
        float s=max(dot(N,normalize(vec3(SLIT.x,.18,SLIT.z))),0.); vec3 slit=mix(vec3(.95,.74,.46),vec3(1.,.35,.18),uDusk);
        c=alb*(amb+slit*s*.75*occ); vec3 R=reflect(-V,N); float fr=.04+.96*pow(1.-max(dot(N,V),0.),5.); c+=skyColor(vec3(R.x,abs(R.y),R.z))*mix(vec3(fr*(1.-rough)),alb,metal)*occ*mix(1.,.9,metal);
      } else {
        float d=-vW.y; vec3 L=normalize(vec3(uSunDir.x*.42,1.,uSunDir.z*.42)); vec2 h=vW.xz-L.xz*(vW.y/L.y);
        float ca=min(texture(uCaustic,h*.085+uTime*.021).r,texture(uCaustic,h*.062-uTime*.017).r);
        vec3 sun=mix(vec3(.75,1.10,.95),vec3(.6,.4,.8),uDusk)*exp(-d*vec3(.0185,.0142,.0128))*2.0; 
        c=alb*(sun*(max(dot(N,L),0.)*(.40+ca*3.4)*occ)+waterAmbient(vW.y)*(vAO.x*2.6+vAO.y*1.0));
      }
      vec3 lp=uLampPos-vW; float r2=dot(lp,lp); c+=alb*vec3(1.,.72,.42)*uLamp*max(dot(N,normalize(lp))*.75+.25,0.)*occ*640./(r2+290.);
      c+=vL*alb*1.5;
      gl_FragColor=vec4(applyMedium(c,vW)+glowThrough(vC*vM.z*2.4,vW),1.);
    }`,
    uniforms: { ...U, uBakeAO: { value: bake?.ao ?? null }, uBakeL: { value: bake?.li ?? null }, uNoBake: { value: bake ? 0 : 1 }, uCaustic: { value: caustic }, uCraca: { value: extra.craca ?? 0 }, uLampPos: extra.lampPos ?? { value: new THREE.Vector3(0, -9999, 0) } },
  });
}

/** Estação "Térreo": um coreto de ferro fincado no meio do mar. */
export function criarEstacao(renderer, caustic, lampPos) {
  const { COR } = P, b = new Builder(), r = rng(7);
  b.push().t(17, 0, -50);
  b.mt('#2f5b5c', 0.5, 0.35, 0, PAT.PLATE).lathe([[0, -15.5], [0.8, -15.2], [1.1, -13.8], [2.6, -13.0], [4.8, -11.0], [6.4, -7.8], [7.2, -4], [7.4, 1.6], [8.6, 2.4], [8.8, 3.0]], 48);
  b.mt(COR.latao, 0.36, 0.95); for (const [q, y] of [[7.7, -5], [7.7, 0.4], [9, 3]]) { const p = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; p.push([Math.cos(a) * q, y, Math.sin(a) * q]); } b.tube(p, 0.22, 5, true); }
  b.mt(COR.pedra, 0.85, 0, 0, PAT.MOSAIC).lathe([[8.8, 3], [0, 3.02]], 48);
  b.mt(COR.branco, 0.8); P.balaustrada(b, 8.5, 8.5, 3, 0.8, (a) => Math.abs(a - Math.PI / 2) < 0.24); P.anel(b, 8.2, 8.2, 0.6, 4.05, 0.2, 60, Math.PI / 2 + 0.24, Math.PI / 2 - 0.24 + TAU);
  // pavilhão octogonal
  b.push().ry(Math.PI / 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.mt('#e8dcc2', 0.75).at(Math.cos(a) * 5.4, 3, Math.sin(a) * 5.4, () => P.coluna(b, 6.6, 0.34, 10)); }
  b.pop();
  for (let i = 0; i < 8; i++) { b.push().ry((i / 8) * TAU).t(0, 3, 5.0); b.mt('#e8dcc2', 0.75); P.moldura(b, 3.1, 6.1, 0.46, 0.4, 9); b.mt(COR.ferro, 0.5, 0.5); if (i !== 0) { b.at(0, 1.0, 0.1, () => b.box(3.1, 0.1, 0.1)); for (let k = 0; k < 7; k++) b.at(-1.4 + k * 0.47, 0, 0.1, () => b.box(0.05, 1, 0.05)); } b.pop(); }
  b.mt('#e8dcc2', 0.75).at(0, 9.6, 0, () => { b.push().ry(Math.PI / 8).lathe([[5.7, 0], [6.6, 0.3], [6.6, 0.9], [6.0, 1.1]], 8, { smooth: false }).pop(); });
  b.mt(COR.cobre, 0.42, 0.35, 0, PAT.SCALE).at(0, 10.7, 0, () => { b.push().ry(Math.PI / 8).lathe([[6.2, 0], [5.7, 0.6], [4.2, 1.7], [2.7, 3.4], [1.9, 4.4]], 8, { smooth: false }).pop(); });
  b.at(0, 15.1, 0, () => { b.mt(COR.latao, 0.35, 0.95).cyl(1.9, 1.9, 0.35, 16); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.at(Math.cos(a) * 1.5, 0.35, Math.sin(a) * 1.5, () => b.box(0.14, 2.1, 0.14)); } b.mt('#ffcf8a', 0.4, 0, 1.6).at(0, 0.4, 0, () => b.cyl(1.05, 1.05, 2.0, 16)); b.mt(COR.latao, 0.35, 0.95).at(0, 2.45, 0, () => b.lathe([[1.95, 0], [1.9, 0.3], [1.2, 1.1], [0.3, 1.6], [0.45, 2.0], [0.08, 2.5], [0.03, 5.2], [0, 5.3]], 16)); });
  b.light(0, 16.5, 0, '#ffbf73', 70); b.mt('#ffcf8a', 0.4, 0, 1.4).at(0, 8.0, 0, () => b.lathe([[0, -0.6], [0.5, -0.35], [0.62, 0], [0.4, 0.4], [0, 0.55]], 12)); b.light(0, 7.8, 0, '#ffbf73', 60);
  // ferragens e correntes de amarração
  b.mt(COR.latao, 0.4, 0.9); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.tube([[7.5, 1.4], [7.3, -4], [6.5, -7.8], [4.9, -11], [2.7, -13]].map(([q, y]) => [Math.cos(a) * q, y, Math.sin(a) * q]), 0.14, 4); }
  b.mt('#4a5450', 0.7, 0.4); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5; const p = []; for (let k = 0; k <= 120; k++) { const t = k / 120, q = 5 + 26 * t * t + 8 * t; p.push([Math.cos(a) * q, -10.5 - t * 70, Math.sin(a) * q]); } b.tube(p, (t) => 0.13 + 0.17 * Math.abs(Math.sin(t * 190)), 5); }
  for (let i = 0; i < 7; i++) { const a = r.range(0.2, 2.9), q = r.range(6.6, 7.8); b.at(Math.cos(a) * q, 3.02, Math.sin(a) * q, () => P.gente(b, r)); }
  b.pop();
  const g = b.geometry();
  const m = new THREE.Mesh(g, materialMar(bakeVertexLight(renderer, g, { dirs: 64, size: 1024, lights: b.lights, bias: 0.4 }), caustic, { lampPos, craca: 1 })); m.frustumCulled = false;
  return m;
}

/** Cabine-lanterna: latão, vidro e alguém de pé lá dentro. */
export function criarCabine(renderer, caustic, lampPos) {
  const { COR } = P, b = new Builder(), N = 8;
  const oct = (f) => { b.push().ry(Math.PI / N); f(); b.pop(); };
  b.mt(COR.latao, 0.3, 0.95);
  oct(() => b.lathe([[0, -1.7], [0.1, -1.6], [0.08, -1.2], [0.34, -1.0], [0.42, -0.78], [0.3, -0.55], [0.9, -0.3], [1.5, 0], [1.62, 0.06], [1.62, 0.24], [1.5, 0.3]], N, { smooth: false }));
  b.mt('#6b3a26', 0.45); oct(() => b.lathe([[1.42, 0.3], [1.42, 1.12]], N, { smooth: false }));
  b.mt(COR.latao, 0.3, 0.95); oct(() => { b.lathe([[1.5, 1.1], [1.54, 1.16], [1.54, 1.24], [1.46, 1.28]], N, { smooth: false }); b.lathe([[1.46, 3.3], [1.62, 3.4], [1.66, 3.62], [1.4, 3.7]], N, { smooth: false }); });
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU + Math.PI / N; b.tube([[Math.cos(a) * 1.5, 0.25, Math.sin(a) * 1.5], [Math.cos(a) * 1.5, 3.4, Math.sin(a) * 1.5]], 0.07, 6);
    b.push().ry((i / N) * TAU).t(0, 0, 1.36); for (const x of [-0.2, 0.2]) b.at(x, 1.26, 0, () => b.box(0.03, 1.4, 0.03)); b.at(0, 2.62, 0, () => b.box(1.05, 0.04, 0.04)); b.at(0, 0.45, 0.0, () => { b.extrude([[0.34, 0], [0.34, 0.5], [-0.34, 0.5], [-0.34, 0], [-0.28, 0], [-0.28, 0.44], [0.28, 0.44], [0.28, 0]], 0.05); }); b.pop(); }
  b.mt(COR.cobre, 0.38, 0.5); oct(() => b.lathe([[1.5, 3.7], [1.42, 4.05], [1.1, 4.5], [0.62, 4.85], [0.3, 5.0]], N * 2, {}));
  b.mt(COR.latao, 0.3, 0.95).lathe([[0.32, 5.0], [0.36, 5.1], [0.2, 5.25], [0.2, 5.7], [0.32, 5.8], [0.1, 6.0], [0, 6.05]], 14);
  // roldanas que mordem o cabo
  for (const y of [5.5, 6.3]) for (const s of [-1, 1]) { b.push().t(s * 0.33, y, -0.2).rx(Math.PI / 2); b.lathe([[0.3, -0.08], [0.24, 0], [0.3, 0.08], [0, 0.09]], 18); b.lathe([[0, -0.09], [0.3, -0.08]], 18); b.pop(); }
  // luz de dentro e passageiro em silhueta
  b.mt('#ffb45e', 0.5, 0, 0.62).at(0, 0, 0, () => oct(() => b.lathe([[1.18, 1.2], [1.18, 3.3]], N, { smooth: false })));
  b.mt('#ffe3b0', 0.5, 0, 2.6).at(0, 3.0, 1.0, () => b.lathe([[0, -0.2], [0.16, -0.1], [0.18, 0.02], [0.08, 0.18], [0, 0.2]], 10));
  b.mt('#0d0a09', 1).at(0.14, 0.95, 1.22, () => { const s = [[0.27, 0], [0.29, 0.55], [0.25, 0.78], [0.1, 0.86], [0.1, 0.93], [0.15, 1.02], [0.14, 1.17], [0.2, 1.19], [0.2, 1.22], [0.12, 1.24], [0.11, 1.36], [-0.11, 1.36], [-0.12, 1.24], [-0.2, 1.22], [-0.2, 1.19], [-0.14, 1.17], [-0.15, 1.02], [-0.1, 0.93], [-0.1, 0.86], [-0.25, 0.78], [-0.29, 0.55], [-0.27, 0]]; b.extrude(s, 0.05); });
  const g = b.geometry();
  const m = new THREE.Mesh(g, materialMar(bakeVertexLight(renderer, g, { dirs: 48, size: 512, bias: 0.04 }), caustic, { lampPos })); m.frustumCulled = false;
  return m;
}

export function criarCabo() {
  const g = new THREE.CylinderGeometry(1, 1, 1100, 8, 220); g.translate(0, -80, 0);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: `uniform vec3 uCam; varying vec3 vW,vN; varying vec2 vUv; void main(){ vec3 p=position; vec4 c=modelMatrix*vec4(0.,p.y,0.,1.); float d=distance(c.xyz,uCam); p.xz*=.052+d*.00012; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normal; vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW,vN; varying vec2 vUv; ${NOISE} ${MEDIUM} void main(){ vec3 N=normalize(vN); float tw=.55+.45*sin(vUv.x*37.7+vW.y*16.); vec3 a=vec3(.20,.17,.14)*tw; vec3 amb=vW.y>0.?mix(vec3(.5,.55,.6),vec3(.16,.22,.25),uUnder):waterAmbient(vW.y)*2.4; vec3 c=a*(amb+vW.y*0.+max(N.x,0.)*.6*step(0.,vW.y)); gl_FragColor=vec4(applyMedium(c,vW),1.); }` });
  const k = new THREE.Mesh(g, m); k.frustumCulled = false; return k;
}
