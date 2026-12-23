import * as THREE from 'three';
import { U, MEDIUM, NOISE } from './glsl.js';
import { drawFS, fsMaterial } from './fullscreen.js';

/** Caixa do volume: repete em x/z a cada L metros, vai de Y0 a Y0+H. */
export const CLOUD = { L: 1800, Y0: 286, H: 384, R: 48, deckTop: 352, deckBot: 312 };

const TILE_NOISE = /* glsl */ `
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h33(ivec3 p, ivec3 per){ p=((p%per)+per)%per; return vec3(pcg3(uvec3(p)+uvec3(7,113,59)))/4294967295.; }
float worley(vec3 p, ivec3 per){
  ivec3 i=ivec3(floor(p)); vec3 f=fract(p); float d=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(x,y,z); vec3 r=g+h33(i+ivec3(x,y,z),per)-f; d=min(d,dot(r,r)); }
  return 1.-clamp(sqrt(d),0.,1.);
}
float gnoise(vec3 p, ivec3 per){
  ivec3 i=ivec3(floor(p)); vec3 f=fract(p); vec3 u=f*f*f*(f*(f*6.-15.)+10.); float s[8]; int k=0;
  for(int z=0;z<2;z++)for(int y=0;y<2;y++)for(int x=0;x<2;x++){
    vec3 g=normalize(h33(i+ivec3(x,y,z),per)*2.-1.); s[k++]=dot(g,f-vec3(x,y,z)); }
  return mix(mix(mix(s[0],s[1],u.x),mix(s[2],s[3],u.x),u.y),mix(mix(s[4],s[5],u.x),mix(s[6],s[7],u.x),u.y),u.z);
}`;

function target3D(w, h, d, wrapT) {
  const rt = new THREE.WebGL3DRenderTarget(w, h, d, { depthBuffer: false, type: THREE.UnsignedByteType });
  const t = rt.texture;
  t.format = THREE.RGBAFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapR = THREE.RepeatWrapping;
  t.wrapT = wrapT;
  t.generateMipmaps = false;
  return rt;
}

/* torres de cúmulo: pilhas de esferas, posicionadas à mão em volta da cidade */
function buildPuffs() {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const puffs = [];
  const tower = (x, z, r, h, n) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const spread = r * (1.05 - 0.75 * t) * Math.sqrt(rnd());
      const a = rnd() * Math.PI * 2;
      const pr = r * (0.3 + 0.36 * rnd()) * (1 - 0.35 * t);
      puffs.push([x + Math.cos(a) * spread, 350 + h * Math.pow(t, 0.85), z + Math.sin(a) * spread * 0.8, pr]);
    }
  };
  tower(-560, -880, 210, 235, 26); // grande, esquerda
  tower(-300, -1240, 190, 150, 18);
  tower(470, -820, 170, 165, 22); // direita, na luz
  tower(760, -1150, 230, 250, 24);
  tower(80, -1500, 260, 130, 18); // fundo
  tower(-820, -420, 150, 130, 14);
  tower(620, -330, 95, 70, 10);
  tower(-235, -470, 74, 34, 9); // perto da ilha oeste
  tower(210, -480, 66, 30, 8);
  // nuvem que engole a cabine
  [[0, 316, -14, 40], [42, 314, -52, 38], [-44, 316, -62, 40], [4, 312, -104, 42], [72, 316, -122, 40], [-86, 314, -130, 42], [0, 316, 48, 40]].forEach((p) => puffs.push(p));
  return puffs;
}

export class Clouds {
  constructor(renderer) {
    this.renderer = renderer;
    this.noise = target3D(64, 64, 64, THREE.RepeatWrapping);
    this.shape = target3D(256, 72, 256, THREE.ClampToEdgeWrapping);
    this.light = target3D(128, 36, 128, THREE.ClampToEdgeWrapping);
    const puffs = buildPuffs();
    const data = new Float32Array(puffs.length * 4);
    puffs.forEach((p, i) => data.set(p, i * 4));
    this.puffTex = new THREE.DataTexture(data, puffs.length, 1, THREE.RGBAFormat, THREE.FloatType);
    this.puffTex.needsUpdate = true;
    this.puffN = puffs.length;
    this.bakeNoise();
    this.bakeShape();
    this.bakeLight();
  }

  slices(rt, mat, d) {
    for (let k = 0; k < d; k++) {
      mat.uniforms.uZ.value = (k + 0.5) / d;
      drawFS(this.renderer, mat, rt, k);
    }
    this.renderer.setRenderTarget(null);
  }

  bakeNoise() {
    const m = fsMaterial(
      `varying vec2 vUv; uniform float uZ; ${TILE_NOISE}
      void main(){ vec3 p=vec3(vUv,uZ);
        float g=0.,a=.5; ivec3 f=ivec3(4); for(int i=0;i<4;i++){ g+=a*gnoise(p*vec3(f),f); a*=.5; f*=2; }
        float w1=worley(p*5.,ivec3(5)), w2=worley(p*10.,ivec3(10)), w3=worley(p*20.,ivec3(20));
        float wf=w1*.625+w2*.25+w3*.125;
        float wh=w2*.625+w3*.375;
        gl_FragColor=vec4(clamp(g*1.1+.5,0.,1.), wf, wh, w3); }`,
      { uZ: { value: 0 } },
    );
    this.slices(this.noise, m, 64);
    m.dispose();
  }

  bakeShape() {
    const m = fsMaterial(
      `varying vec2 vUv; uniform float uZ; uniform sampler2D uPuffs; uniform int uN;
      ${TILE_NOISE}
      const float L=${CLOUD.L}.,Y0=${CLOUD.Y0}.,H=${CLOUD.H}.,R=${CLOUD.R}.;
      float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
      void main(){
        vec3 q=vec3(vUv.x,vUv.y,uZ); vec3 p=vec3(q.x*L,Y0+q.y*H,q.z*L);
        /* convés: um mar de nuvens com morros e alguns buracos */
        float n1=gnoise(vec3(q.x*5.,1.5,q.z*5.),ivec3(5)), n2=gnoise(vec3(q.x*13.,4.5,q.z*13.),ivec3(13));
        float hole=gnoise(vec3(q.x*7.,9.5,q.z*7.),ivec3(7));
        float top=${CLOUD.deckTop}.+44.*n1+24.*n2-58.*smoothstep(.20,.46,hole);
        float bot=${CLOUD.deckBot}.+10.*n2+8.*n1;
        float sd=max((p.y-top)*.8,(bot-p.y)*.8);
        for(int i=0;i<uN;i++){
          vec4 s=texelFetch(uPuffs,ivec2(i,0),0); vec3 d=p-s.xyz; d.xz-=L*floor(d.xz/L+.5);
          d.y*=d.y<0.?.75:1.08;
          sd=smin(sd,length(d)-s.w,14.);
        }
        /* couve-flor */
        ivec3 pe=ivec3(26,6,26); vec3 w=vec3(q.x*26.,p.y/L*26.,q.z*26.);
        float c=worley(w,ivec3(26,64,26))*.62+worley(w*2.,ivec3(52,128,52))*.38;
        sd+=(.52-c)*40.;
        sd=max(sd,(${CLOUD.deckBot - 12}.-p.y)*.8);
        gl_FragColor=vec4(clamp(.5+sd/(2.*R),0.,1.),clamp((sd-24.)/420.,0.,1.),0.,1.);
      }`,
      { uZ: { value: 0 }, uPuffs: { value: this.puffTex }, uN: { value: this.puffN } },
    );
    this.slices(this.shape, m, 256);
    m.dispose();
  }

  /** Sombra do sol (r) e abertura para o céu (g). Refeito quando o sol muda. */
  bakeLight() {
    this.lightMat ??= fsMaterial(
      `varying vec2 vUv; uniform float uZ; uniform sampler3D uShape; uniform vec3 uSunDir;
      const float L=${CLOUD.L}.,Y0=${CLOUD.Y0}.,H=${CLOUD.H}.,R=${CLOUD.R}.;
      float dens(vec3 p){ if(p.y>Y0+H) return 0.; float sd=(texture(uShape,vec3(p.x/L,(p.y-Y0)/H,p.z/L)).r-.5)*2.*R; return clamp(-sd/14.,0.,1.); }
      float march(vec3 p,vec3 d,float len,int n){ float s=0.,dt=len/float(n); for(int i=0;i<n;i++) s+=dens(p+d*(float(i)+.6)*dt)*dt; return s; }
      void main(){
        vec3 p=vec3(vUv.x*L,Y0+vUv.y*H,uZ*L);
        float s=march(p,uSunDir,70.,8)+march(p+uSunDir*70.,uSunDir,520.,18);
        float a=march(p,vec3(0,1,0),150.,8)+march(p,normalize(vec3(1,.7,.3)),120.,6)+march(p,normalize(vec3(-.8,.7,.6)),120.,6)+march(p,normalize(vec3(-.1,.7,-1)),120.,6);
        gl_FragColor=vec4(exp(-s*.030),exp(-a*.0075),0.,1.);
      }`,
      { uZ: { value: 0 }, uShape: { value: this.shape.texture }, uSunDir: U.uSunDir },
    );
    this.slices(this.light, this.lightMat, 128);
  }

  uniforms() {
    return {
      uShape: { value: this.shape.texture },
      uLight: { value: this.light.texture },
      uNoise3: { value: this.noise.texture },
    };
  }
}

/** Marcha das nuvens: devolve luz acumulada (rgb) e transmitância (a). */
export const CLOUD_MARCH = /* glsl */ `
uniform highp sampler3D uShape; uniform highp sampler3D uLight; uniform highp sampler3D uNoise3;
uniform int uSteps; uniform float uPasso,uFino,uMin;
const float CL=${CLOUD.L}.,CY=${CLOUD.Y0}.,CH=${CLOUD.H}.,CR=${CLOUD.R}.;
vec3 cuv(vec3 p){ return vec3(p.x/CL,(p.y-CY)/CH,p.z/CL); }

vec4 marchClouds(vec3 ro, vec3 rd, float tmax, float jit){
  float a=(CY-ro.y)/rd.y, b=(CY+CH-ro.y)/rd.y;
  float t0=max(min(a,b),0.), t1=min(max(a,b),tmax);
  if(abs(rd.y)<1e-4){ t0=(ro.y>CY&&ro.y<CY+CH)?0.:1e9; t1=tmax; }
  t1=min(t1,6500.);
  if(t0>=t1) return vec4(0,0,0,1);
  float mu=dot(rd,uSunDir);
  float phase=.55+.55*pow(.5+.5*mu,3.)+1.5*pow(max(mu,0.),14.);
  float dim=mix(1.,.30,uUnder);
  vec3 sunC=sunColor()*mix(1.95,1.75,uDusk)*mix(vec3(1.),vec3(.55,.62,.62),uUnder);
  vec3 skyC=mix(vec3(.105,.215,.420),vec3(.075,.060,.160),uDusk)*dim;
  vec3 gndC=mix(vec3(.200,.175,.250),vec3(.20,.075,.080),uDusk)*dim;
  float T=1., tw=0., ww=0.; vec3 L=vec3(0);
  float t=t0+jit*clamp(t0*.012,2.,18.);
  float drift=uTime*.12; bool entra=true;
  for(int i=0;i<uSteps;i++){
    if(t>t1||T<.04) break;
    vec3 p=ro+rd*t; vec3 q=p; q.x+=drift;
    vec2 sh=texture(uShape,cuv(q)).rg; float sd=(sh.r-.5)*2.*CR;
    float dt=clamp(t*uPasso,uMin,74.);
    /* fora da nuvem: salta a distância livre */
    if(sd>13.){ t+=max(max((sd-9.)*.85,sh.g*336.),dt*(.7+.6*jit)); entra=true; continue; }
    /* o primeiro passo é sorteado (tira as faixas); os outros crescem conforme o raio fecha */
    dt*=entra?.25+.75*jit:1.+3.*(1.-T); entra=false;
    float lod=smoothstep(2200.,500.,t), er=0., d=1.; bool denso=sd<-34.;
    if(!denso){
      vec4 n=texture(uNoise3,q/118.+vec3(uTime*.0016,-uTime*.0010,0));
      er=(.60-n.g)*26.; d=(-sd-er)/9.;
      if(d<-.8){ t+=max(dt,(-d-.6)*5.); continue; }
      /* o detalhe só é lido onde ele muda a borda */
      if(lod>0.&&d<1.9){ vec4 m=texture(uNoise3,q/31.+n.rgb*.12); float e2=(.55-m.b)*13.*lod;
        if(t<uFino&&d<1.5) e2+=(.55-texture(uNoise3,q/9.+m.rgb*.1).g)*5.*smoothstep(uFino,uFino*.4,t);
        er+=e2; d-=e2/9.; }
      d=clamp(d,0.,1.);
    }
    if(d>0.){
      vec2 lt=texture(uLight,cuv(q)).rg;
      /* relevo fino: compara densidade um pouco adiante na direção do sol */
      float rel=.5; if(!denso&&T>.12){ float sdl=(texture(uShape,cuv(q+uSunDir*16.)).r-.5)*2.*CR;
      float nl=texture(uNoise3,(q+uSunDir*13.)/118.).g;
      rel=clamp(.5+((sdl+(.60-nl)*26.)-(sd+er))/34.,0.,1.); }
      float sun=lt.r*mix(.32,1.25,rel);
      float ms=pow(lt.r,.35)*.20;
      float hy=clamp((p.y-300.)/160.,0.,1.);
      vec3 amb=mix(gndC*.75,skyC,.25+.75*lt.g)*(.42+.78*lt.g);
      vec3 c=sunC*(sun*phase+ms)+amb;
      float tr=exp(-d*.052*dt);
      float w=T*(1.-tr);
      L+=c*w; T*=tr; tw+=t*w; ww+=w;
    }
    t+=dt;
  }
  T=max(T-.04,0.)/.96;
  if(ww>0.){
    float td=tw/ww;
    float f=1.-exp(-td*(.00017+.00022*uUnder));
    vec3 hz=skyColor(normalize(vec3(rd.x,max(rd.y,0.)*mix(.6,1.,uUnder)+.03*(1.-uUnder),rd.z)));
    L=mix(L,hz*(1.-T),f);
  }
  return vec4(L,T);
}
`;
