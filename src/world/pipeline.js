import * as THREE from 'three';
import { U, MEDIUM, NOISE } from './glsl.js';
import { drawFS, fsMaterial, fsGeometry } from './fullscreen.js';
import { CLOUD_MARCH } from './clouds.js';

const half = (w, h, o = {}) =>
  new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

/** cena HDR → volume (nuvens / raios) → bloom → lente e filme */
export class Pipeline {
  constructor(canvas, clouds, quality) {
    this.canvas = canvas;
    this.q = quality;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.9, 9000);
    this.clouds = clouds;
    this.invVP = new THREE.Matrix4();
    this.size = new THREE.Vector2(1, 1);

    const inv = { value: this.invVP };
    // céu ou mar aberto, atrás de tudo
    this.bg = new THREE.Mesh(
      fsGeometry,
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
        fragmentShader: `varying vec2 vP; uniform mat4 uInvVP; ${NOISE} ${MEDIUM}
        void main(){
          vec4 w=uInvVP*vec4(vP,1.,1.); vec3 rd=normalize(w.xyz/w.w-uCam);
          vec3 s=lens(rd); bool under=uCam.y<1.6 && s.y<waveH(s.xz);
          vec3 c;
          if(under) c=waterFog(rd,1e4,uCam.y);
          else {
            c=skyColor(rd);
            /* véu alto de cirros */
            if(uUnder<.99&&rd.y>.02){ vec2 p=rd.xz/(rd.y+.22); float f=fbm(p*vec2(1.1,3.2)+vec2(uTime*.004,2.)); float g=fbm(p*vec2(3.,9.)+f*2.);
              float ci=smoothstep(.50,.86,f*.72+g*.34)*smoothstep(.02,.22,rd.y);
              c=mix(c,mix(vec3(.95,.74,.58),vec3(.85,.36,.30),uDusk)*.85,ci*.38*(1.-uUnder)); }
            /* primeira estrela */
            if(uDusk>.01){ vec3 v=normalize(vec3(-.215,.300,-1.)); float a=max(dot(rd,v),0.);
              c+=uDusk*(1.-uUnder)*vec3(1.,.93,.82)*(6.*pow(a,2.6e6)+.9*pow(a,2.2e5)+.10*pow(a,9000.)); }
          }
          gl_FragColor=vec4(c,1.);
        }`,
        uniforms: { ...U, uInvVP: inv },
      }),
    );
    this.bg.frustumCulled = false;
    this.bg.renderOrder = -1000;
    this.scene.add(this.bg);

    this.volMat = fsMaterial(
      `varying vec2 vUv; uniform mat4 uInvVP; uniform sampler2D uDepth; uniform sampler2D uCaustic; uniform vec2 uRes; uniform int uMode;
      ${NOISE} ${MEDIUM} ${CLOUD_MARCH}
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){
        float z=texture(uDepth,vUv).r;
        vec4 w=uInvVP*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 wp=w.xyz/w.w; vec3 rd=wp-uCam; float dist=length(rd); rd/=dist;
        if(z>=1.) dist=1e5;
        float j=ign(gl_FragCoord.xy);
        vec4 o=vec4(0,0,0,1);
        if(uMode==1){ o=marchClouds(uCam,rd,dist,j); }
        else if(uMode==2){
          vec3 s0=lens(rd); if(s0.y>=waveH(s0.xz)){ gl_FragColor=marchClouds(uCam,rd,dist,j); return; }
          /* raios de sol dentro da água: soma do desenho das cáusticas ao longo do olhar */
          vec3 s=lens(rd);
          if(s.y<waveH(s.xz)){
            vec3 L=normalize(vec3(uSunDir.x*.42,1.,uSunDir.z*.42));
            float tmax=min(dist,120.); if(rd.y>1e-3) tmax=min(tmax,-uCam.y/rd.y);
            float dt=tmax/22., acc=0.;
            for(int i=0;i<22;i++){
              float t=(float(i)+j)*dt; vec3 p=uCam+rd*t;
              vec2 h=p.xz-L.xz*(p.y/L.y);
              float a=texture(uCaustic,h*.0105+vec2(uTime*.0042,uTime*.0020)).r;
              float b=texture(uCaustic,h*.0067-vec2(uTime*.0030,-uTime*.0034)).r;
              float c=smoothstep(.12,.55,min(a,b)*1.7);
              acc+=c*exp(p.y/46.)*exp(-t*.021)*dt;
            }
            float mu=max(dot(rd,L),0.);
            vec3 col=mix(vec3(.30,.95,.90),vec3(.55,.40,.80),uDusk);
            o=vec4(col*acc*.0185*(.35+1.9*mu*mu),1.);
          }
        }
        gl_FragColor=o;
      }`,
      { ...U, ...clouds.uniforms(), uInvVP: inv, uDepth: { value: null }, uCaustic: { value: null }, uRes: { value: new THREE.Vector2() }, uSteps: { value: 96 }, uPasso: { value: 0.021 }, uFino: { value: 170 }, uMin: { value: 4.6 }, uMode: { value: 1 } },
    );

    this.compMat = fsMaterial(
      `varying vec2 vUv; uniform sampler2D uMain,uVol,uDepth; uniform vec2 uVolRes; uniform int uMode;
      float lin(float z){ return 1.8*9000./(9000.9-(z*2.-1.)*8999.1); }
      void main(){
        vec3 c=texture(uMain,vUv).rgb;
        if(uMode>0){
          /* reamostragem que respeita as bordas dos objetos */
          vec2 e=1./uVolRes, q=floor(vUv*uVolRes-.5); vec2 b=(q+.5)*e; float z0=lin(texture(uDepth,vUv).r);
          vec4 v=vec4(0); float w=0.;
          for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 u=b+vec2(x,y)*e; vec2 d=(u-vUv)*uVolRes; float z=lin(texture(uDepth,u).r);
            float k=exp(-dot(d,d)*.55)*(1e-4+exp(-abs(z-z0)/(z0*.045+.4))); v+=texture(uVol,u)*k; w+=k; }
          v/=w; c=c*v.a+v.rgb; }
        gl_FragColor=vec4(min(c,vec3(40.)),1.);
      }`,
      { uMain: { value: null }, uVol: { value: null }, uDepth: { value: null }, uVolRes: { value: new THREE.Vector2() }, uMode: { value: 1 } },
    );
    this.downMat = fsMaterial(
      `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uThr;
      void main(){ vec3 s=vec3(0);
        s+=texture(uT,vUv).rgb*.125;
        s+=(texture(uT,vUv+uPx*vec2(-1,-1)).rgb+texture(uT,vUv+uPx*vec2(1,-1)).rgb+texture(uT,vUv+uPx*vec2(-1,1)).rgb+texture(uT,vUv+uPx*vec2(1,1)).rgb)*.125;
        s+=(texture(uT,vUv+uPx*vec2(-2,0)).rgb+texture(uT,vUv+uPx*vec2(2,0)).rgb+texture(uT,vUv+uPx*vec2(0,-2)).rgb+texture(uT,vUv+uPx*vec2(0,2)).rgb)*.0625;
        s+=(texture(uT,vUv+uPx*vec2(-2,-2)).rgb+texture(uT,vUv+uPx*vec2(2,-2)).rgb+texture(uT,vUv+uPx*vec2(-2,2)).rgb+texture(uT,vUv+uPx*vec2(2,2)).rgb)*.03125;
        if(uThr>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(uThr,uThr*2.4,l); s=min(s,vec3(14.)); }
        gl_FragColor=vec4(s,1.); }`,
      { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uThr: { value: 0 } },
    );
    this.upMat = fsMaterial(
      `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 s=texture(uT,vUv).rgb*4.;
        s+=(texture(uT,vUv+uPx*vec2(-1,0)).rgb+texture(uT,vUv+uPx*vec2(1,0)).rgb+texture(uT,vUv+uPx*vec2(0,-1)).rgb+texture(uT,vUv+uPx*vec2(0,1)).rgb)*2.;
        s+=texture(uT,vUv+uPx*vec2(-1,-1)).rgb+texture(uT,vUv+uPx*vec2(1,-1)).rgb+texture(uT,vUv+uPx*vec2(-1,1)).rgb+texture(uT,vUv+uPx*vec2(1,1)).rgb;
        gl_FragColor=vec4(s/16.*uK,1.); }`,
      { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } },
      { blending: THREE.AdditiveBlending, transparent: true },
    );

    this.finalMat = fsMaterial(
      `varying vec2 vUv; uniform sampler2D uT,uB; uniform mat4 uInvVP; uniform vec2 uRes; uniform float uExp,uBloom,uDeep,uFade,uWhite;
      ${NOISE} ${MEDIUM}
      /* por dentro da nuvem: três camadas de bruma que sobem quando a cabine desce */
      vec4 bruma(vec2 q){
        float y=uCam.y, t=uTime;
        float a=fbm(q*1.15+vec2(t*.016,y*.045));
        float b=fbm(q*1.9+vec2(-t*.022+4.,y*.095)+a*1.1);
        float c=fbm(q*vec2(.8,1.15)+vec2(9.+t*.035,y*.19)+b*.8);
        float s=smoothstep(.30,.74,a*.42+b*.30+c*.40+q.y*.20);
        vec3 lo=mix(vec3(.40,.55,.76),vec3(.46,.20,.40),uDusk), hi=mix(vec3(2.1,1.95,1.72),vec3(2.2,1.12,.74),uDusk);
        return vec4(mix(lo,hi,s),s);
      }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 uv=vUv; vec2 cc=uv-.5; float r2=dot(cc,cc);
        /* linha d'água na lente */
        float men=0.;
        if(abs(uCam.y)<2.6){
          vec4 w=uInvVP*vec4(uv*2.-1.,1.,1.); vec3 rd=normalize(w.xyz/w.w-uCam); vec3 s=lens(rd);
          float d=s.y-waveH(s.xz); men=exp(-abs(d-.006)*95.);
          uv.y+=men*.030*sign(-d); 
          uv+=(vec2(vnoise(vUv*9.+uTime*.7),vnoise(vUv*9.-uTime*.6+5.))-.5)*.010*smoothstep(0.,-.03,d)*smoothstep(-.9,-.03,d);
        }
        float ca=(.0007+.0006*uDeep)*r2*4.;
        vec3 c=vec3(texture(uT,uv+cc*ca).r,texture(uT,uv).g,texture(uT,uv-cc*ca).b);
        c+=texture(uB,uv).rgb*uBloom;
        if(uWhite>.001){ vec4 b=bruma(cc*vec2(uRes.x/uRes.y,1.)*2.); c=mix(c,b.rgb,smoothstep(0.,1.,uWhite*1.8-(1.-b.a)*.8)); }
        c+=men*vec3(.10,.22,.23);
        c*=uExp;
        c*=mix(1.,1.-.95*uDeep*.6,smoothstep(.12,.62,r2))*(1.-.35*smoothstep(.2,.7,r2));
        c=aces(c);
        c=pow(c,vec3(1./2.2));
        /* grão de filme e anti-banding */
        float g=hash13(vec3(gl_FragCoord.xy,fract(uTime)*61.))-.5; 
        c+=g*mix(.020,.034,uDeep)*(1.-.5*dot(c,vec3(.333)));
        c=mix(c,vec3(0.),uFade);
        gl_FragColor=vec4(c,1.);
      }`,
      { ...U, uT: { value: null }, uB: { value: null }, uInvVP: inv, uRes: { value: new THREE.Vector2() }, uExp: { value: 1 }, uBloom: { value: 0.05 }, uDeep: { value: 0 }, uFade: { value: 0 }, uWhite: { value: 0 } },
    );
  }

  setSize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    if (W === this.size.x && H === this.size.y) return;
    this.size.set(W, H);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    [this.rtMain, this.rtVol, this.rtComp, ...(this.mips ?? [])].forEach((r) => r?.dispose());
    this.rtMain = half(W, H, { depthBuffer: true, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    const k = Math.min(this.q.vol, this.q.volMax / Math.max(W * 0.62, H)), vw = Math.ceil(W * k), vh = Math.ceil(H * k);
    this.rtVol = half(vw, vh);
    this.rtComp = half(W, H);
    this.mips = [];
    let mw = W, mh = H;
    for (let i = 0; i < 6; i++) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); this.mips.push(half(mw, mh)); }
    this.compMat.uniforms.uVolRes.value.set(vw, vh);
    this.finalMat.uniforms.uRes.value.set(W, H);
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
  }

  render() {
    const { renderer: r, camera: cam } = this;
    cam.updateMatrixWorld();
    this.invVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert();
    U.uCam.value.copy(cam.position);
    cam.getWorldDirection(U.uFwd.value);

    // dentro da nuvem fechada só a bruma da lente aparece: não há o que desenhar
    const cega = this.finalMat.uniforms.uWhite.value > 0.999;
    r.setRenderTarget(this.rtMain);
    r.clear();
    if (!cega) r.render(this.scene, cam);

    const mode = cega ? 0 : cam.position.y > 1.7 ? 1 : cam.position.y > -190 ? 2 : 0;
    this.compMat.uniforms.uMode.value = mode;
    if (mode) {
      this.volMat.uniforms.uMode.value = mode;
      // com a lente já embaçada, o detalhe da nuvem não aparece: passos maiores
      const b = this.finalMat.uniforms.uWhite.value;
      this.volMat.uniforms.uPasso.value = 0.021 * (1 + b);
      const rente = this.rente ?? 0; // 1 = a cabine já roça o topo do convés, o trecho mais caro
      this.volMat.uniforms.uMin.value = 4.6 + 0.6 * rente;
      this.volMat.uniforms.uFino.value = 170 * (1 - rente) * Math.max(0, 1 - b * 1.6) + 1;
      this.volMat.uniforms.uDepth.value = this.rtMain.depthTexture;
      drawFS(r, this.volMat, this.rtVol);
    }
    this.compMat.uniforms.uDepth.value = this.rtMain.depthTexture;
    this.compMat.uniforms.uMain.value = this.rtMain.texture;
    this.compMat.uniforms.uVol.value = this.rtVol.texture;
    drawFS(r, this.compMat, this.rtComp);

    let src = this.rtComp;
    this.mips.forEach((m, i) => {
      this.downMat.uniforms.uT.value = src.texture;
      this.downMat.uniforms.uPx.value.set(1 / src.width, 1 / src.height);
      this.downMat.uniforms.uThr.value = i === 0 ? this.bloomThr ?? 0.9 : 0;
      drawFS(r, this.downMat, m);
      src = m;
    });
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) {
      const s = this.mips[i];
      this.upMat.uniforms.uT.value = s.texture;
      this.upMat.uniforms.uPx.value.set(1 / s.width, 1 / s.height);
      this.upMat.uniforms.uK.value = 1;
      drawFS(r, this.upMat, this.mips[i - 1]);
    }
    this.finalMat.uniforms.uT.value = this.rtComp.texture;
    this.finalMat.uniforms.uB.value = this.mips[0].texture;
    drawFS(r, this.finalMat, null);
    r.autoClear = true;
  }
}
