import * as THREE from 'three';

/** Uniforms globais: todo material recebe estes mesmos objetos por referência. */
export const U = {
  uTime: { value: 0 },
  uCam: { value: new THREE.Vector3(0, 432, 0) },
  uFwd: { value: new THREE.Vector3(0, 0, -1) },
  uSunDir: { value: new THREE.Vector3(0.84, 0.4, 0.2).normalize() },
  uDusk: { value: 0 }, // 0 = amanhecer (Alva) · 1 = anoitecer (depois da escolha)
  uUnder: { value: 0 }, // 0 = acima das nuvens · 1 = embaixo delas
  uAir: { value: 0.00026 }, // densidade da névoa no ar
  uLamp: { value: 0 }, // intensidade da lanterna da cabine
  uCity: { value: 0 }, // brilho de Vésper na água
  uLife: { value: 0 }, // final "Ficar": a cidade inteira acende
};

export const NOISE = /* glsl */ `
float hash11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+11.7; a*=.5; } return s; }
`;

/** Céu, mar e névoa. Tudo o que é desenhado passa por applyMedium(). */
export const MEDIUM = /* glsl */ `
uniform float uTime; uniform vec3 uCam, uFwd; uniform vec3 uSunDir;
uniform float uDusk, uUnder, uAir, uLamp, uCity, uLife;

const vec3 SLIT=vec3(.2873,.0,-.9578);
vec3 sunColor(){ return mix(vec3(1.,.70,.40), vec3(1.,.40,.20), uDusk); }

vec3 skyDawn(vec3 rd){
  float h=rd.y, mu=max(dot(rd,uSunDir),0.);
  vec3 c=mix(vec3(.050,.215,.430), vec3(.010,.060,.200), smoothstep(.22,.70,h));
  c=mix(vec3(.300,.540,.600), c, smoothstep(.05,.34,h));
  c=mix(vec3(.90,.660,.430), c, smoothstep(-.05,.17,h));
  c=mix(c, vec3(.155,.330,.420), smoothstep(-.015,-.20,h));
  c=mix(c, vec3(1.10,.60,.270), .55*pow(mu,3.5)*(1.-smoothstep(.0,.55,abs(h))));
  c+=vec3(1.,.60,.30)*(.40*pow(mu,24.)+1.2*pow(mu,240.));
  return c;
}
vec3 skyDusk(vec3 rd){
  float h=rd.y, mu=max(dot(rd,uSunDir),0.);
  vec3 c=mix(vec3(.150,.110,.270), vec3(.012,.020,.075), smoothstep(.08,.70,h));
  c=mix(vec3(.92,.32,.17), c, smoothstep(-.04,.30,h));
  c=mix(c, vec3(1.25,.40,.14), .6*pow(mu,4.)*(1.-smoothstep(.0,.45,h)));
  c+=vec3(1.,.42,.16)*(.5*pow(mu,20.)+1.*pow(mu,180.));
  return c;
}
/* debaixo das nuvens: teto cinza-petróleo e uma fresta de sol no horizonte */
vec3 skyBelow(vec3 rd){
  float h=max(rd.y,.012+.30*max(-rd.y,0.));
  float az=max(dot(normalize(rd.xz+1e-5),SLIT.xz),0.);
  vec3 ceilc=mix(vec3(.060,.112,.140),vec3(.050,.045,.090),uDusk);
  vec3 slit=mix(vec3(.088,.122,.136),vec3(.085,.058,.105),uDusk)+mix(vec3(.50,.42,.29),vec3(.60,.22,.13),uDusk)*(2.1*pow(az,14.)+.55*pow(az,3.4));
  vec3 c=mix(slit,ceilc,smoothstep(.0,.13,h));
  return c;
}
vec3 skyColor(vec3 rd){
  vec3 up=uDusk<.001?skyDawn(rd):(uDusk>.999?skyDusk(rd):mix(skyDawn(rd),skyDusk(rd),uDusk));
  return uUnder<.001?up:mix(up,skyBelow(rd),uUnder);
}

/* ondas compartilhadas entre malha, fundo e lente */
float waveH(vec2 p){
  float t=uTime;
  float h=.42*sin(dot(p,vec2(.115,.070))+t*.95);
  h+=.26*sin(dot(p,vec2(-.090,.205))+t*1.25+1.3);
  h+=.13*sin(dot(p,vec2(.370,-.240))+t*1.90+.4);
  h+=.07*sin(dot(p,vec2(.520,.610))+t*2.60+2.1);
  /* perto da lente o mar fica manso, para a travessia ser lenta */
  return h*mix(.075,1.,smoothstep(2.,34.,length(p-uCam.xz)));
}
/* ponto do olhar no plano da lente */
vec3 lens(vec3 rd){ return uCam+rd*(.9/max(dot(rd,uFwd),.2)); }

/* cor própria da água numa profundidade (y em metros do mundo) */
vec3 waterAmbient(float y){
  float d=max(-y,0.);
  vec3 c=vec3(.017,.165,.160)*exp(-d/40.);
  c+=vec3(.0055,.070,.098)*exp(-d/104.);
  c+=vec3(.0009,.0058,.0105);
  c*=mix(vec3(1.),vec3(.55,.45,.75),uDusk);
  /* clarão de Vésper subindo do fundo */
  float g=smoothstep(-300.,-590.,y);
  c+=uCity*g*g*mix(vec3(.0070,.0600,.0680),vec3(.0320,.0700,.0650),uLife);
  return c;
}
/* no abismo a água é mais limpa: dá para ver a cidade inteira */
float clar(){ return mix(1.,.36,smoothstep(-285.,-400.,uCam.y)); }
vec3 waterFog(vec3 rd,float d,float y0){
  float reach=min(d,52./clar());
  vec3 amb=waterAmbient(y0+rd.y*reach);
  float up=max(rd.y,0.);
  amb*=1.+(3.4*up+2.*up*up)*exp(y0/70.);
  return amb;
}
const vec3 WATER_EXT=vec3(.0210,.0118,.0108);

/* mistura a cor de um ponto com o que existe entre ele e a câmera */
vec3 applyMedium(vec3 col, vec3 wp){
  vec3 v=wp-uCam; float dist=length(v); vec3 rd=v/max(dist,1e-4);
  vec3 lp0=lens(rd); bool camUnder = uCam.y < 1.6 && lp0.y < waveH(lp0.xz);
  if(camUnder){
    float dw=dist; 
    if(wp.y>0. && rd.y>1e-3) dw=min(dist,-uCam.y/rd.y);
    vec3 tr=exp(-WATER_EXT*dw*clar());
    return col*tr + waterFog(rd,dw,uCam.y)*(1.-tr);
  }
  float f=1.-exp(-uAir*dist);
  vec3 hz=skyColor(normalize(vec3(rd.x,mix(abs(rd.y)*.35+.015,rd.y,uUnder),rd.z)));
  return mix(col,hz,f);
}
/* luz própria atravessa a água perdendo menos vermelho, para as lâmpadas seguirem quentes */
vec3 glowThrough(vec3 em, vec3 wp){
  float dist=length(wp-uCam); if(uCam.y>1.6) return em*exp(-uAir*dist*.6);
  return em*exp(-vec3(.0062,.0074,.0085)*dist*mix(clar(),1.,.12));
}
`;

export const VERT_FS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
