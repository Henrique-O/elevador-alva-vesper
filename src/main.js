import * as THREE from 'three';
import './estilo.css';
import { U } from './world/glsl.js';
import { Clouds } from './world/clouds.js';
import { Pipeline } from './world/pipeline.js';
import { criarAlva } from './world/alva.js';
import { criarCausticas, criarMar, criarEstacao, criarCabine, criarCabo } from './world/mar.js';
import { criarRecife } from './world/recife.js';
import * as B from './world/bichos.js';
import { criarVesper } from './world/vesper.js';
import { Jornada, metros, CRUZAMENTO } from './jornada.js';
import { Porta } from './ui/porta.js';
import { Mostrador } from './ui/mostrador.js';
import { Som } from './ui/som.js';

const $ = (s) => document.querySelector(s);
const corpo = document.body;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const celular = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const passo = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mistura = (a, b, t) => a + (b - a) * t;
const respira = () => new Promise((ok) => { const f = () => setTimeout(ok, 0); document.hidden ? f() : requestAnimationFrame(f); });

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);

const jornada = new Jornada(), som = new Som(), porta = new Porta($('#porta'));
const mostrador = new Mostrador((id) => ir(id));
let mundo = null, atual = 0, vida = 0, vidaAlvo = 0, viagem = null, retrato = 0;
const rato = { x: 0, y: 0, sx: 0, sy: 0 };

// ---------- construção do mundo, um pedaço por quadro
async function construir() {
  const canvas = $('#mundo');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  const lampPos = { value: new THREE.Vector3() }, w = { renderer, lampPos };
  const etapas = [
    () => { w.nuvens = new Clouds(renderer); w.pipe = Object.assign(new Pipeline(canvas, w.nuvens, { msaa: 4, vol: 0.5, volMax: celular ? 420 : 540 }), { renderer }); w.caustic = criarCausticas(renderer); w.pipe.volMat.uniforms.uCaustic.value = w.caustic; if (celular) w.pipe.volMat.uniforms.uSteps.value = 64; },
    () => { w.vesper = criarVesper(renderer, w.pipe.scene); },
    () => { const r = (w.recife = criarRecife(renderer, w.pipe.scene, w.caustic, lampPos)); r.group.add(B.criarHalos(r.luzes, { raio: 0.55, forca: 0.34 })); },
    () => {
      const g = w.recife.group;
      [{ centro: [-10, -40, -46], raio: [26, 5, 14], n: 300, espalha: 6, tam: 0.95, cor: '#dfeee9', cor2: '#ffc24d', sd: 1 }, { centro: [10, -26, -58], raio: [38, 4, 16], n: 260, espalha: 7, tam: 1, vel: -0.11, cor: '#9fd6dd', cor2: '#7fb6cf', sd: 2 }, { centro: [14, -51, -34], raio: [13, 2.4, 8], n: 90, espalha: 3.2, tam: 0.6, vel: 0.2, cor: '#ff9a4d', cor2: '#ff6f91', sd: 3 }, { centro: [6, -122, -52], raio: [34, 6, 14], n: 220, espalha: 7, tam: 1.1, vel: 0.1, cor: '#a8c4cc', cor2: '#cfd8d2', sd: 4 }].forEach((o) => g.add(B.criarCardume(o)));
      g.add(B.criarAguasVivas([[-13, -182, -34, 2.6, '#ff6fb1'], [-22, -196, -48, 3.4, '#6fe3ff'], [-6, -200, -58, 2.2, '#c08bff'], [-28, -174, -60, 4, '#ff8f6b'], [12, -186, -66, 3, '#6fe3ff'], [-16, -214, -44, 1.8, '#ff6fb1'], [2, -170, -50, 1.9, '#ffb0d0'], [-34, -206, -70, 4.4, '#8f9bff'], [22, -172, -54, 2.4, '#ff6fb1'], [-9, -226, -40, 1.5, '#6fe3ff'], [-20, -160, -46, 1.6, '#ffd18a'], [-19, -268, -50, 2.2, '#6fe3ff'], [17, -284, -44, 1.7, '#c08bff'], [24, -304, -60, 3, '#ff6fb1'], [-26, -312, -56, 2.6, '#ffb0d0']].map(([x, y, z, s, c]) => ({ p: [x, y, z], s, c }))));
      w.baleia = B.criarBaleia(62); w.neve = B.criarNeve(celular ? 800 : 1500); w.pipe.scene.add(w.baleia, w.neve);
    },
    () => { w.mar = criarMar(); w.estacao = criarEstacao(renderer, w.caustic, lampPos); w.cabine = criarCabine(renderer, w.caustic, lampPos); w.cabo = criarCabo(); w.pipe.scene.add(w.mar, w.estacao, w.cabine, w.cabo); },
    () => { w.alva = criarAlva(renderer, w.pipe.scene); },
  ];
  for (let i = 0; i < etapas.length; i++) { await respira(); etapas[i](); retrato = 7 - ((i + 1) / etapas.length) * 5; }
  mundo = w; ajustar();
  // passa uma vez por cada ambiente para a placa de vídeo já conhecer tudo
  for (const y of [-572, -478, -330, -212, -126, -46, -0.3, 11, 91, 306, 372, 432]) { await respira(); cena(y, 0, 0, 0, 0, 0); mundo.pipe.render(); retrato = Math.max(0, retrato - 0.17); }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mundo = null; corpo.classList.add('sem-webgl'); });
}

let dpr = Math.min(devicePixelRatio || 1, celular ? 1.25 : 1.5), retratoFov = 38, meia = 12, em_pe = false;
function ajustar() {
  jornada.medir(); teto = $('.marca').getBoundingClientRect().bottom; if (!mundo) return;
  const cv = $('#mundo'), W = cv.clientWidth || innerWidth, H = cv.clientHeight || innerHeight, asp = W / H;
  em_pe = asp < 0.8; retratoFov = asp >= 1.45 ? 38 : Math.min(62, (2 * Math.atan(Math.tan(0.4625) / asp) * 180) / Math.PI);
  mundo.pipe.camera.fov = retratoFov; mundo.pipe.setSize(W, H, dpr); mundo.pipe.camera.aspect = asp; mundo.pipe.camera.updateProjectionMatrix();
  mundo.neve.material.uniforms.uPx.value = H * dpr;
  const t = Math.tan((retratoFov * Math.PI) / 360); meia = 22 * t * asp; const cx = em_pe ? meia * 0.52 : Math.min(meia * 0.69, 12.5);
  mundo.cabo.position.set(cx, 0, -22); mundo.cabine.position.x = cx; mundo.cabine.position.z = -21.8;
  const L = mundo.alva.letreiro, e = Math.min(1, (580 * t * asp * 2 * 0.9) / 421); L.scale.setScalar(e); L.position.set((em_pe ? 30 : 0) + 2 * (1 - e), 450 * (1 - e) + (em_pe ? mistura(62, 16, passo(0.5, 0.68, asp)) : 0), -580 * (1 - e));
}

/** deslocamento lateral extra em tela de celular, para o assunto caber no quadro */
const LADO = [[432, 30], [371, 30], [333, 0], [91, 0], [30, 12], [-11, 12], [-46, 12], [-90, 0], [-126, -17], [-170, 0], [-212, 12], [-292, 0], [-600, 0]];

/** em pé, a câmera olha mais para baixo: o assunto sobe e o texto fica livre embaixo dele */
const INCL = [[432, -0.15], [392, -0.09], [371, -0.045], [346, -0.12], [-352, -0.12], [-478, -0.05], [-600, -0.05]];
const tabela = (T, y) => { for (let i = 1; i < T.length; i++) if (y >= T[i][0]) return mistura(T[i][1], T[i - 1][1], passo(T[i][0], T[i - 1][0], y)); return T[T.length - 1][1]; };

const olhar = new THREE.Vector3();
function cena(y, x, dx, dy, z, t) {
  const w = mundo, cam = w.pipe.camera, k = calmo ? 0 : 1;
  const sx = rato.sx * k, sy = rato.sy * k, perto = passo(3, 26, Math.abs(y));
  if (em_pe && y < -480) dx *= 0.1;
  cam.position.set(x + (em_pe ? tabela(LADO, y) : 0) + sx * 1.6 + Math.sin(t * 0.31) * 0.22 * k, y + Math.sin(t * 0.43) * 0.16 * k * perto, z);
  olhar.set(cam.position.x + dx + sx * 0.03, cam.position.y + dy + (em_pe ? tabela(INCL, y) : 0) - sy * 0.016 * perto, z - 1); cam.lookAt(olhar); cam.rotation.z += Math.sin(t * 0.37) * 0.0022 * k;

  const baixo = 1 - passo(300, 324, y), fundo = passo(-90, -330, y);
  U.uTime.value = t; U.uUnder.value = baixo; U.uAir.value = mistura(0.00026, 0.0011, baixo);
  U.uLamp.value = 0.2 * passo(-20, -46, y) + 0.8 * passo(-70, -126, y) - 0.12 * passo(-150, -212, y) - 0.5 * passo(-240, -300, y) - 0.33 * passo(-330, -420, y);
  U.uCity.value = passo(-262, -420, y); U.uLife.value = vida; w.lampPos.value.set(cam.position.x + 3, y + 5, -15);
  const f = w.pipe.finalMat.uniforms; f.uDeep.value = fundo; f.uExp.value = 1 + 0.10 * passo(-60, -200, y) + 0.10 * passo(-400, -480, y); f.uBloom.value = mistura(0.05, 0.062, fundo); f.uWhite.value = passo(355, 339, y) * (1 - passo(317, 299, y)); w.pipe.bloomThr = mistura(0.95, 0.7, fundo); w.pipe.rente = passo(374, 354, y);

  w.alva.group.visible = y > 262; w.mar.visible = y < 330 && y > -170; w.estacao.visible = y < 290 && y > -110; w.recife.group.visible = y < 6 && y > -430; w.vesper.grupo.visible = y < -236; w.neve.visible = y < 1; w.cabo.visible = y > -470;
  // o contrapeso anda no mesmo cabo, em sentido contrário
  const cy = CRUZAMENTO + (CRUZAMENTO - y) * 0.62 - 2.2; w.cabine.position.y = cy; w.cabine.visible = Math.abs(cy - y) < 90; w.cabine.rotation.y = -0.25 + Math.sin(t * 0.5) * 0.05 * k;
  const vb = y < -262 && y > -404; if (vb && !w.baleia.visible) w.desde = t; w.baleia.visible = vb; const nado = calmo ? 34 : 50 - (((t - (w.desde ?? t)) * 3.4) % 150); w.baleia.position.set(nado, mistura(-352, y - 21, 0.8) + Math.sin(t * 0.21) * 1.6, -86); w.baleia.rotation.set(0.05, -1.34, -0.05, 'YXZ');
  if (w.alva.group.visible) w.alva.anima(t);
  if (w.vesper.grupo.visible) w.vesper.anima(t, passo(-392, -452, y), t * 0.05 + y * 0.03);
}

// ---------- o tipo entra largo e leve e é prensado pela pressão do andar
let largo = innerWidth >= 900 && !calmo, teto = 62;
function aperta(el) {
  const r = el.getBoundingClientRect(), vh = innerHeight; if (r.bottom < -200 || r.top > vh + 200) return;
  const t = el.titulos.find((h) => h.offsetParent); if (!t) return;
  // a barra do navegador some e a janela cresce: a conta usa a altura do bloco
  const op = passo(0.70, 0.95, r.bottom / Math.min(vh, r.height)).toFixed(3); if (op !== el.op) el.style.opacity = el.op = op;
  const ap = (largo ? Math.min(1, Math.max(0, r.top / (vh * 0.5))) ** 1.4 : 0).toFixed(3); if (ap !== el.ap) el.style.setProperty('--ap', (el.ap = ap));
  // bloco mais alto que a janela: cada linha some antes de encostar no cabeçalho
  if (r.top < 0 || el.sob) { el.sob = r.top < 0; for (const c of el.linhas) { const k = el.sob && c.offsetParent ? passo(teto - 8, teto + 30, c.getBoundingClientRect().top) : 1, o = k > 0.995 ? '' : k.toFixed(2); if (o !== c.op) c.style.opacity = c.op = o; } }
}

// ---------- laço principal
let ultimo = 0, medias = [], textos = [], batidas = 0, relogio = 10;
function quadro(agora) {
  requestAnimationFrame(quadro); const dt = Math.min(0.1, (agora - ultimo) / 1000 || 0.016), bruto = agora - ultimo; ultimo = agora; relogio += calmo ? 0 : dt;
  if (!mundo) { mostrador.tique(retrato, corpo.classList.contains('sem-webgl') ? metros(jornada.em(scrollY).y) : -3800 + (7 - retrato) / 7 * 8000, dt); if (corpo.classList.contains('sem-webgl')) { retrato = jornada.andar(scrollY); textos.forEach(aperta); } return; }
  if (viagem) viagem(agora);
  if (!viagem) { const alvo = scrollY; atual += (alvo - atual) * (calmo ? 1 : 1 - Math.exp(-dt * 6.5)); if (Math.abs(alvo - atual) < 0.05) atual = alvo; }
  rato.sx += (rato.x - rato.sx) * Math.min(1, dt * 2.6); rato.sy += (rato.y - rato.sy) * Math.min(1, dt * 2.6); vida += (vidaAlvo - vida) * Math.min(1, dt * 0.9);
  const k = jornada.em(atual), m = metros(k.y);
  cena(k.y, k.x, k.dx, k.dy, k.z, relogio); mundo.pipe.render();
  if (mostrador.tique(jornada.andar(atual), m, dt) && corpo.classList.contains('aberta') && !viagem) som.sino();
  som.atualiza(m, vida);
  const zona = k.y > 356 ? 'ceu' : k.y > 268 ? 'nuvem' : 'mar'; if (corpo.dataset.zona !== zona) corpo.dataset.zona = zona;
  textos.forEach(aperta);
  if (k.y < -270 && k.y > -330 && agora > batidas) { som.batidas(); batidas = agora + 6500; }
  // máquina lenta: baixa a resolução até ficar fluido
  if (bruto < 200 && corpo.classList.contains('aberta')) { medias.push(bruto); if (medias.length === 70) { medias.sort((a, b) => a - b); const med = medias[35]; medias = []; if (med > 25 && dpr > 0.72) { dpr = Math.max(0.72, dpr * 0.84); ajustar(); } } }
}

// ---------- navegação
function ir(id) { const p = jornada.paradas.find((q) => q.id === id), s = p ? p.s : document.getElementById(id).getBoundingClientRect().top + scrollY; scrollTo({ top: s, behavior: calmo ? 'auto' : 'smooth' }); }
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a || a.closest('#andares')) return; e.preventDefault(); const el = $(a.getAttribute('href')); if (a.classList.contains('descer')) scrollTo({ top: el.offsetTop + el.offsetHeight * 0.62 - innerHeight / 2, behavior: calmo ? 'auto' : 'smooth' }); else ir(el.id); });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { rato.x = (e.clientX / innerWidth) * 2 - 1; rato.y = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
let larguraAntes = innerWidth; addEventListener('resize', () => { if (celular && innerWidth === larguraAntes) return; larguraAntes = innerWidth; largo = innerWidth >= 900 && !calmo; ajustar(); });

const btSom = $('#som');
async function ligarSom(on) { try { await som.alternar(on); } catch { on = false; } btSom.setAttribute('aria-pressed', String(on)); btSom.querySelector('span').textContent = on ? 'Desligar som' : 'Ligar som'; }
btSom.addEventListener('click', () => ligarSom(!som.ligado));
document.addEventListener('visibilitychange', () => som.oculto(document.hidden));

async function entrar(comSom) { if (corpo.classList.contains('aberta')) return; if (comSom) await ligarSom(true); corpo.classList.add('aberta'); trancado.forEach((el) => { el.inert = false; }); $('main').focus({ preventScroll: true }); som.porta(true); await porta.mover(1); corpo.classList.remove('esperando'); jornada.medir(); }
$('#entrar').addEventListener('click', () => entrar(true)); $('#mudo').addEventListener('click', () => entrar(false));

function anoitecer(on) {
  U.uDusk.value = on ? 1 : 0; U.uSunDir.value.set(...(on ? [0.46, 0.1, -0.88] : [0.84, 0.4, 0.2])).normalize(); mundo?.nuvens.bakeLight(); mundo?.alva.sombra(); corpo.classList.toggle('anoitecer', on);
  $('#alva .ida').hidden = on; $('#alva .volta').hidden = !on;
}
/** fecha a porta, percorre o poço inteiro e abre no outro extremo. Só a câmera anda; a página pula no fim. */
async function percorrer(destino, ms, noMeio, foco) {
  corpo.classList.add('viajando'); trancado.forEach((el) => { el.inert = true; }); som.porta(false); await porta.mover(0, 1300);
  if (calmo || !mundo) noMeio?.();
  else await new Promise((ok) => {
    const de = atual, t0 = performance.now(); let trocou = false;
    viagem = (agora) => {
      const k = Math.min(1, Math.max(0, (agora - t0) / ms)), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      if (!trocou && k > 0.12) { trocou = true; noMeio?.(); }
      atual = de + (destino - de) * e; if (k >= 1) { viagem = null; ok(); }
    };
  });
  scrollTo(0, destino); atual = destino; corpo.classList.remove('viajando'); trancado.forEach((el) => { el.inert = false; });
  som.sino(); som.porta(true); $(foco)?.focus({ preventScroll: true }); await porta.mover(1, 1700);
}
$('#subir').addEventListener('click', () => percorrer(0, 13000, () => anoitecer(true), '#alva .volta'));
$('#ficar').addEventListener('click', () => { vidaAlvo = 1; $('#fim').classList.add('ficando'); $('.escolha').hidden = true; const f = $('.ficou'); f.hidden = false; f.focus({ preventScroll: true }); if (som.ligado) som.sino(); });
document.querySelectorAll('[data-refazer]').forEach((b) => b.addEventListener('click', async () => { const embaixo = scrollY > innerHeight * 4; const zera = () => { vidaAlvo = 0; vida = 0; anoitecer(false); $('#fim').classList.remove('ficando'); $('.escolha').hidden = false; $('.ficou').hidden = true; }; if (embaixo) await percorrer(0, 9000, zera, '#alva .ida .descer'); else { corpo.classList.add('viajando'); som.porta(false); await porta.mover(0, 1200); zera(); corpo.classList.remove('viajando'); $('#alva .ida .descer').focus({ preventScroll: true }); som.porta(true); await porta.mover(1, 1500); } }));

// ---------- partida
textos = [...document.querySelectorAll('.texto')]; textos.forEach((el) => { el.titulos = [...el.querySelectorAll('h1, h2')]; el.linhas = [...el.querySelectorAll('h1, h2, p, caption, tr, .botoeira button')]; });
const trancado = [$('main'), $('.topo')]; trancado.forEach((el) => { el.inert = true; });
jornada.medir(); requestAnimationFrame(quadro);
(async () => {
  const t0 = performance.now(), aviso = $('#aviso');
  try { await Promise.race([document.fonts.load("500 40px 'Science Gothic'"), new Promise((ok) => setTimeout(ok, 2500))]); await construir(); } catch (e) { console.error(e); corpo.classList.add('sem-webgl'); mundo = null; }
  jornada.medir(); aviso.textContent = 'Queira entrar. São 8.000 metros até o fim da linha.'; $('#entrar').disabled = $('#mudo').disabled = false;
  if (import.meta.env.DEV) { window.__info = { ms: Math.round(performance.now() - t0), dpr }; window.__ready = true; window.__dev = { jornada, ajustar, som, porta, corpo, get mundo() { return mundo; }, pula(s) { atual = s; scrollTo(0, s); }, get y() { return jornada.em(atual).y; }, vida(v) { vida = vidaAlvo = v; }, anoitecer }; }
})();
