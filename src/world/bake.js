import * as THREE from 'three';
import { drawFS, fsMaterial } from './fullscreen.js';

const W = 1024;

/**
 * Assa iluminação por vértice na GPU.
 * Renderiza a profundidade da peça a partir de várias direções e, para cada vértice,
 * soma quanto dela o vértice enxerga. rt0: (céu, chão) · rt1: luz colorida das lâmpadas.
 */
export function bakeVertexLight(renderer, geometry, { dirs = 72, size = 1024, lights = [], bias = 0.5 } = {}) {
  const pos = geometry.attributes.position, nrm = geometry.attributes.normal;
  const n = pos.count, H = Math.ceil(n / W);
  const pack = (attr) => {
    const d = new Float32Array(W * H * 4);
    for (let i = 0; i < n; i++) { d[i * 4] = attr.array[i * 3]; d[i * 4 + 1] = attr.array[i * 3 + 1]; d[i * 4 + 2] = attr.array[i * 3 + 2]; }
    const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType);
    t.needsUpdate = true;
    return t;
  };
  const tP = pack(pos), tN = pack(nrm);
  const out = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const rtA = out(), rtL = out();
  const rtD = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const { center, radius } = geometry.boundingSphere;
  const cam = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0, radius * 2.02);
  const acc = fsMaterial(
    `uniform sampler2D uP,uN,uD; uniform mat4 uVP; uniform vec3 uDir; uniform float uBias,uW;
    void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 p=texelFetch(uP,q,0).xyz, n=texelFetch(uN,q,0).xyz;
      float c=dot(n,uDir); if(c<=0.){ gl_FragColor=vec4(0); return; }
      vec4 s=uVP*vec4(p+n*uBias*.55+uDir*uBias*.45,1.); vec3 u=s.xyz*.5+.5;
      float v=u.z<=texture(uD,u.xy).r+.00035?1.:0.;
      float up=smoothstep(-.25,.25,uDir.y);
      gl_FragColor=vec4(v*c*up,v*c*(1.-up),0.,0.)*uW; }`,
    { uP: { value: tP }, uN: { value: tN }, uD: { value: rtD.depthTexture }, uVP: { value: new THREE.Matrix4() }, uDir: { value: new THREE.Vector3() }, uBias: { value: bias }, uW: { value: 4 / dirs } },
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true },
  );
  const old = new THREE.Color(); renderer.getClearColor(old); const oa = renderer.getClearAlpha();
  renderer.setClearColor(0, 0);
  for (const rt of [rtA, rtL]) { renderer.setRenderTarget(rt); renderer.clear(); }
  const auto = renderer.autoClear;
  for (let i = 0; i < dirs; i++) {
    const y = 1 - (2 * (i + 0.5)) / dirs, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    const d = acc.uniforms.uDir.value.set(Math.cos(a) * r, y, Math.sin(a) * r);
    cam.position.copy(center).addScaledVector(d, radius * 1.01);
    cam.up.set(Math.abs(y) > 0.95 ? 1 : 0, Math.abs(y) > 0.95 ? 0 : 1, 0);
    cam.lookAt(center);
    cam.updateMatrixWorld();
    acc.uniforms.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    renderer.autoClear = true;
    renderer.setRenderTarget(rtD);
    renderer.render(scene, cam);
    renderer.autoClear = false;
    drawFS(renderer, acc, rtA);
  }
  if (lights.length) {
    const N = 32;
    const lm = fsMaterial(
      `uniform sampler2D uP,uN; uniform vec4 uLp[${N}]; uniform vec3 uLc[${N}]; uniform int uC;
      void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec3 p=texelFetch(uP,q,0).xyz, n=texelFetch(uN,q,0).xyz; vec3 s=vec3(0);
        for(int i=0;i<uC;i++){ vec3 d=uLp[i].xyz-p; float r2=dot(d,d); float r=sqrt(r2);
          float nl=clamp(dot(n,d)/max(r,.01)*.8+.2,0.,1.); s+=uLc[i]*uLp[i].w*nl/(r2+6.)*exp(-r*.012); }
        gl_FragColor=vec4(s,0.); }`,
      { uP: { value: tP }, uN: { value: tN }, uLp: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uLc: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, uC: { value: 0 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
    );
    for (let i = 0; i < lights.length; i += N) {
      const part = lights.slice(i, i + N);
      part.forEach((l, k) => { lm.uniforms.uLp.value[k].set(...l.p, l.k); lm.uniforms.uLc.value[k].set(...l.c); });
      lm.uniforms.uC.value = part.length;
      lm.uniformsNeedUpdate = true;
      drawFS(renderer, lm, rtL);
    }
    lm.dispose();
  }
  renderer.autoClear = auto;
  renderer.setClearColor(old, oa);
  renderer.setRenderTarget(null);
  [tP, tN].forEach((t) => t.dispose());
  rtD.depthTexture.dispose(); rtD.dispose(); acc.dispose(); mesh.material.dispose();
  return { ao: rtA.texture, li: rtL.texture };
}

/** Mapa de sombra do sol (a cidade é estática: basta uma vez por posição do sol). */
export class SunShadow {
  constructor(size = 4096) {
    this.rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.matrix = { value: new THREE.Matrix4() };
    this.map = { value: this.rt.depthTexture };
    this.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  }
  render(renderer, meshes, dir, center, radius) {
    const c = this.cam;
    Object.assign(c, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0, far: radius * 2 });
    c.updateProjectionMatrix();
    c.position.copy(center).addScaledVector(dir, radius);
    c.up.set(0, 1, 0); c.lookAt(center); c.updateMatrixWorld();
    this.matrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    const s = new THREE.Scene(); s.overrideMaterial = this.mat; s.matrixWorldAutoUpdate = false;
    const parents = meshes.map((m) => m.parent);
    meshes.forEach((m) => { m.updateWorldMatrix(true, false); s.children.push(m); });
    const cull = meshes.map((m) => m.frustumCulled); meshes.forEach((m) => (m.frustumCulled = false));
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(s, c); renderer.setRenderTarget(null);
    meshes.forEach((m, i) => { m.frustumCulled = cull[i]; m.parent = parents[i]; });
    s.children.length = 0;
  }
}
