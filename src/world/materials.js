import * as THREE from 'three';
import { U, NOISE, MEDIUM } from './glsl.js';

const VERT = /* glsl */ `
attribute vec4 aColor; attribute vec4 aMat;
uniform sampler2D uBakeAO, uBakeL; uniform float uTime, uNoBake;
varying vec3 vN,vW,vC,vL; varying vec4 vM; varying vec2 vUv,vAO;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  if(aMat.w>8.5&&aMat.w<10.5){ float s=aMat.w>9.5?.35:.10; w.xz+=vec2(sin(uTime*1.3+w.x*.35+w.y*.22),cos(uTime*1.1+w.z*.31+w.y*.17))*s*uv.y; }
  vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=aColor.rgb*aColor.rgb; vM=aMat; vUv=uv;
  ivec2 q=ivec2(gl_VertexID&1023,gl_VertexID>>10);
  vAO=texelFetch(uBakeAO,q,0).rg; vL=texelFetch(uBakeL,q,0).rgb;
  if(uNoBake>.5){ vAO=vec2(.5+.5*normalize(vN).y,.5-.5*normalize(vN).y)*.9; vL=vec3(0); }
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const PATTERNS = /* glsl */ `
/* devolve: multiplicador de cor (x), relevo da normal (yz) e máscara extra (w) */
vec4 pattern(int id, vec2 uv, vec3 wp, float px){
  float fade=clamp(1.-px*1.6,0.,1.);
  if(id==1){ vec2 b=uv/vec2(1.9,.85); float r=floor(b.y); b.x+=mod(r,2.)*.5; vec2 f=fract(b); 
    float j=smoothstep(.0,.05,f.x)*smoothstep(.0,.10,f.y); float v=hash12(vec2(floor(b.x),r));
    return vec4(mix(1.,(.80+.20*j)*(.90+.18*v),fade),0.,0.,0.); }
  if(id==2){ vec2 b=uv/vec2(.80,.66); float r=floor(b.y); b.x+=mod(r,2.)*.5; vec2 f=fract(b)-vec2(.5,0.);
    float d=length(vec2(f.x*1.05,f.y-.95)); float e=smoothstep(.98,.70,d); float v=hash12(vec2(floor(b.x),r));
    vec2 m=abs(mod(vec2(floor(b.x),r),14.)-7.); float w=1.-smoothstep(.4,.6,abs(m.x-m.y)); w=max(w,step(length(m),1.1));
    return vec4(mix(1.,(.62+.45*e)*(.86+.28*v),fade),0.,0.,w); }
  if(id==3){ float f=fract(uv.x/.62); float r=fract(uv.y/.9); float c=sin(f*3.14159);
    return vec4(mix(.86,(.45+.62*c)*(.82+.18*smoothstep(0.,.18,r))*(.85+.3*hash12(floor(uv/vec2(.62,.9)))),fade),(f-.5)*1.5*fade,0.,0.); }
  if(id==4){ vec2 b=uv/vec2(3.4,2.2); b.x+=mod(floor(b.y),2.)*.5; vec2 f=fract(b); vec2 e=min(f,1.-f)*vec2(3.4,2.2);
    float seam=smoothstep(.0,.07,min(e.x,e.y)); vec2 rv=fract(uv/.42)-.5; float nr=step(min(e.x,e.y),.42);
    float ri=nr*smoothstep(.20,.12,length(rv)); return vec4(mix(1.,(.55+.45*seam)*(.92+.16*hash12(floor(b)))+ri*.28,clamp(1.-px*2.2,0.,1.)),0.,0.,0.); }
  if(id==6){ float f=fract(uv.x/.34); return vec4(mix(.92,(.72+.28*smoothstep(0.,.12,f))*(.80+.35*hash11(floor(uv.x/.34)*1.7)),fade),0.,0.,0.); }
  if(id==8){ float w=sin(uv.x*.62)*1.5; float s=smoothstep(-.12,.12,sin((uv.y+w)*1.35)+.10); return vec4(mix(.62,mix(.16,1.,s),clamp(1.-px*.7,0.,1.)),0.,0.,0.); }
  if(id==9){ return vec4(.80+.40*vnoise(uv*vec2(3.,9.)),0.,0.,0.); }
  if(id==11){ float n=fbm3(wp*.35); return vec4(.55+.9*n,0.,0.,0.); }
  return vec4(1.,0.,0.,0.);
}`;

/** Cidade de Alva: sol, céu, claridade que volta das nuvens, sombra e reflexo. */
export function skyArchMaterial(bake, shadow) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: VERT,
    fragmentShader: `precision highp float; varying vec3 vN,vW,vC,vL; varying vec4 vM; varying vec2 vUv,vAO;
    uniform highp sampler2D uShadow; uniform mat4 uShadowM; uniform float uShadowPx;
    ${NOISE} ${MEDIUM} ${PATTERNS}
    float sunVis(vec3 p,vec3 n){
      vec4 s=uShadowM*vec4(p+n*.30+uSunDir*.12,1.); vec3 u=s.xyz*.5+.5; if(any(lessThan(u,vec3(0.)))||any(greaterThan(u,vec3(1.)))) return 1.;
      float a=hash12(gl_FragCoord.xy)*6.283, v=0.; 
      for(int i=0;i<10;i++){ float r=sqrt((float(i)+.5)/10.)*2.1; float t=a+float(i)*2.4; v+=u.z-.00020<=texture(uShadow,u.xy+vec2(cos(t),sin(t))*r*uShadowPx).r?1.:0.; }
      return v/10.; }
    void main(){
      vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
      vec3 V=normalize(uCam-vW); float px=max(length(dFdx(vUv)),length(dFdy(vUv)));
      int id=int(vM.w+.5); vec4 pt=pattern(id,vUv,vW,px);
      vec3 alb=vC*pt.x; float rough=vM.x, metal=vM.y;
      if(id==2) { alb=mix(alb,vec3(.74,.78,.76),pt.w*.80*step(alb.g*1.6,alb.b)); }
      if(pt.y!=0.){ vec3 T=normalize(cross(vec3(0,1,0),N)+1e-4); N=normalize(N+T*pt.y*.8); }
      /* sujeira leve: escorridos e poeira */
      float dirt=vnoise3(vW*vec3(.45,.10,.45)); alb*=mix(vec3(1.),vec3(.80,.76,.70),smoothstep(.45,.95,dirt)*.5*(1.-metal));
      float vis=sunVis(vW,N); float nl=max(dot(N,uSunDir),0.)*vis;
      if(id==9){ float back=max(dot(-N,uSunDir),0.)*vis; nl+=back*.55; }
      if(id==10){ nl=mix(nl,.45*vis,.35); }
      vec3 sun=sunColor()*mix(3.1,1.5,uDusk);
      vec3 skyA=mix(vec3(.170,.310,.520),vec3(.110,.085,.205),uDusk), gnd=mix(vec3(.46,.36,.36),vec3(.36,.13,.12),uDusk);
      vec2 ao=vAO; float occ=clamp(ao.x+ao.y,0.,1.);
      vec3 amb=skyA*ao.x*1.25+gnd*ao.y*1.05;
      /* luz do sol que rebate nas paredes vizinhas */
      amb+=sun*vec3(.16,.11,.075)*occ*(.45+.55*vis);
      vec3 c=alb*(1.-metal)*(sun*nl+amb);
      vec3 R=reflect(-V,N); vec3 env=skyColor(R); env=mix(env,mix(vec3(.80,.62,.50),vec3(.45,.18,.16),uDusk),smoothstep(.02,-.12,R.y));
      env=mix(env,amb*1.4,rough*rough);
      float f0=metal>.5?1.:.04; float fr=f0+(1.-f0)*pow(1.-max(dot(N,V),0.),5.)*(1.-rough)*(1.-rough); if(id==9) fr=.012;
      vec3 F=mix(vec3(fr),alb*(.85+.15*fr),metal);
      vec3 Hh=normalize(V+uSunDir); float a2=max(rough*rough*rough*rough,.0009); float nh=max(dot(N,Hh),0.); float dg=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));
      c+=env*F*occ; c+=sun*nl*min(dg*.25,6.)*F;
      if(id==5){ float m=.16+.84*fr; c=mix(alb*(amb+sun*nl*.5),env,m*.75)*mix(.8,1.,occ); }
      /* lâmpadas e janelas acendem ao anoitecer */
      c+=vC*vM.z*mix(.55,3.2,uDusk);
      if(id==5) c+=vec3(1.,.55,.20)*step(.38,hash12(floor(vW.xz*.31)+floor(vW.y*.23)))*uDusk*.95;
      c+=vL*alb*uDusk*1.4;
      gl_FragColor=vec4(applyMedium(c,vW),1.);
    }`,
    uniforms: { ...U, uBakeAO: { value: bake?.ao ?? null }, uBakeL: { value: bake?.li ?? null }, uNoBake: { value: bake ? 0 : 1 }, uShadow: shadow.map, uShadowM: shadow.matrix, uShadowPx: { value: 1 / shadow.rt.width } },
  });
}
export { VERT as ARCH_VERT, PATTERNS };
