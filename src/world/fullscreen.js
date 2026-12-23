import * as THREE from 'three';

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new THREE.Camera();
const scene = new THREE.Scene();
const mesh = new THREE.Mesh(geo, null);
mesh.frustumCulled = false;
scene.add(mesh);

export const fsGeometry = geo;

/** Desenha um shader em tela cheia num alvo (ou direto na tela com null). */
export function drawFS(renderer, material, target = null, layer = 0) {
  mesh.material = material;
  renderer.setRenderTarget(target, layer);
  renderer.render(scene, cam);
}

export function fsMaterial(fragmentShader, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
}
