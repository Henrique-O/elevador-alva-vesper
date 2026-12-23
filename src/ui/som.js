/**
 * Trilha sintetizada na hora, sem nenhum arquivo de áudio.
 * Uma valsa original com baixo que desce: caixinha de música em Alva, cada vez mais lenta
 * e grave sob pressão, e que volta inteira, no piano, quando se chega a Vésper.
 */
const E = 76;
const MELODIA = [
  [[71, 2], [76, 1]], [[78, 2], [75, 1]], [[79, 1.5], [78, 0.5], [74, 1]], [[76, 3]], [[79, 1], [76, 1], [72, 1]], [[74, 2], [71, 1]], [[72, 1], [69, 1], [76, 1]], [[75, 2], [0, 1]],
  [[71, 1], [76, 1], [79, 1]], [[81, 1.5], [79, 0.5], [78, 1]], [[79, 1], [83, 2]], [[81, 2], [76, 1]], [[79, 1.5], [78, 0.5], [76, 1]], [[78, 1], [75, 1], [71, 1]], [[E, 3]], [[0, 3]],
];
const BAIXO = [40, 39, 38, 37, 36, 35, 45, 35, 40, 39, 38, 37, 36, 35, 40, 40];
const ACORDE = [[59, 64, 67], [57, 63, 66], [59, 62, 67], [57, 61, 64], [60, 64, 67], [59, 62, 67], [60, 64, 69], [57, 63, 66], [59, 64, 67], [57, 63, 66], [59, 62, 67], [57, 61, 64], [60, 64, 67], [57, 63, 66], [59, 64, 67], [59, 64, 67]];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const liga = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Som {
  constructor() { this.ligado = false; this.m = 4200; this.compasso = 0; }

  iniciar() {
    if (this.ctx) return; const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.geral = C.createGain(); this.geral.gain.value = 0; const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; this.geral.connect(lim).connect(C.destination);
    // reverberação gerada
    const n = C.sampleRate * 3.6, ir = C.createBuffer(2, n, C.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    this.rev = C.createConvolver(); this.rev.buffer = ir; const rg = C.createGain(); rg.gain.value = 0.34; this.rev.connect(rg).connect(this.geral);
    // ruídos de base
    const rb = C.createBuffer(1, C.sampleRate * 5, C.sampleRate), rd = rb.getChannelData(0); let br = 0; for (let i = 0; i < rd.length; i++) { const w = Math.random() * 2 - 1; br = (br + 0.03 * w) / 1.03; rd[i] = w * 0.25 + br * 2.4; }
    const ruido = (tipo, f, q) => { const s = C.createBufferSource(); s.buffer = rb; s.loop = true; s.loopStart = Math.random() * 2; const fl = C.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.geral); s.start(0, Math.random() * 4); return { fl, g }; };
    this.vento = ruido('bandpass', 520, 0.7); this.mar = ruido('lowpass', 900, 0.3); this.agua = ruido('lowpass', 210, 0.9);
    const lfo = (alvo, f, a) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(alvo); o.start(); };
    lfo(this.vento.fl.frequency, 0.09, 240); lfo(this.vento.fl.frequency, 0.23, 110); lfo(this.agua.fl.frequency, 0.07, 60);
    this.zumbido = C.createGain(); this.zumbido.gain.value = 0; for (const [f, a] of [[41.2, 0.5], [41.6, 0.4], [61.9, 0.24], [82.7, 0.12]]) { const o = C.createOscillator(), g = C.createGain(); o.type = f > 60 ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.value = a; o.connect(g).connect(this.zumbido); o.start(); } this.zumbido.connect(this.geral);
    // música
    this.filtro = C.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 9000; this.musica = C.createGain(); this.musica.gain.value = 0.5; this.filtro.connect(this.musica); this.musica.connect(this.geral); this.musica.connect(this.rev);
    this.prox = C.currentTime + 0.4; this.relogio = setInterval(() => this.agenda(), 120); this.proxBicho = C.currentTime + 9;
  }

  async alternar(on = !this.ligado) { this.iniciar(); if (on && this.ctx.state === 'suspended') await this.ctx.resume(); this.ligado = on; this.geral.gain.setTargetAtTime(on ? 0.75 : 0, this.ctx.currentTime, on ? 0.7 : 0.12); this.atualiza(this.m); return on; }

  /** aba escondida: silêncio até a pessoa voltar */
  oculto(sim) { if (this.ctx && this.ligado) this.geral.gain.setTargetAtTime(sim ? 0 : 0.75, this.ctx.currentTime, sim ? 0.2 : 0.6); }

  atualiza(m, vida = 0) {
    this.m = m; if (!this.ctx) return; const t = this.ctx.currentTime, p = (a, v, k = 0.35) => a.setTargetAtTime(v, t, k), y = m;
    p(this.vento.g.gain, y > 0 ? 0.05 + 0.17 * liga(y, 0, 1600) : 0); p(this.mar.g.gain, y >= 0 ? 0.42 * liga(y, 900, 0) : 0.05 * liga(y, -60, 0)); p(this.agua.g.gain, 0.62 * liga(y, 0, -30) * (1 - 0.4 * liga(y, -3000, -3800)));
    p(this.zumbido.gain, 0.23 * liga(y, -120, -2200) * (1 - 0.6 * liga(y, -3000, -3700)));
    const fundo = liga(y, 0, -2300), volta = liga(y, -2700, -3750); this.pressao = fundo * (1 - volta); this.volta = volta;
    p(this.filtro.frequency, y > 0 ? 9000 - 4500 * liga(y, 3600, 0) : 420 + 3000 * (1 - fundo) ** 2 + 5200 * volta); p(this.musica.gain, (y > 0 ? 1.3 - 0.45 * liga(y, 3800, 200) : 0.5 * (1 - 0.86 * fundo)) + 0.72 * volta + 0.12 * vida);
  }

  nota(f, t, d, v, piano) {
    const C = this.ctx, g = C.createGain(); g.connect(this.filtro); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (piano ? 0.006 : 0.002)); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    for (const [k, a, tp] of piano ? [[1, 1, 'triangle'], [2.001, 0.32, 'sine'], [3.004, 0.13, 'sine'], [0.5, 0.18, 'sine']] : [[1, 1, 'sine'], [3.98, 0.24, 'sine'], [6.9, 0.10, 'sine']]) { const o = C.createOscillator(), q = C.createGain(); o.type = tp; o.frequency.value = f * k; q.gain.value = a; o.connect(q).connect(g); o.start(t); o.stop(t + d + 0.05); }
  }

  agenda() {
    const C = this.ctx; if (!this.ligado || document.hidden) { this.prox = Math.max(this.prox, C.currentTime + 0.2); return; }
    while (this.prox < C.currentTime + 0.5) {
      const i = this.compasso % 16, p = this.pressao ?? 0, v = this.volta ?? 0, bat = (60 / 104) * (1 + 0.85 * p), tr = -9 * p, piano = v > 0.35; let t = this.prox;
      let b = 0; MELODIA[i].forEach(([n, d]) => { if (n) { const des = (Math.random() - 0.5) * 0.35 * p; this.nota(hz(n + tr + des + (piano ? 0 : 12)), t + b * bat, piano ? 1.9 : 1.5 + p, piano ? 0.20 : 0.085, piano); if (piano) this.nota(hz(n - 12), t + b * bat + 0.012, 1.6, 0.07, true); } b += d; });
      this.nota(hz(BAIXO[i] + tr + (piano ? 0 : 24)), t, piano ? 2.2 : 1.4, piano ? 0.24 : 0.045, piano); for (const k of [1, 2]) ACORDE[i].forEach((n, j) => this.nota(hz(n + tr + (piano ? 0 : 12)), t + k * bat + j * 0.008, piano ? 0.75 : 0.8, piano ? 0.065 : 0.017, piano));
      this.prox += 3 * bat; this.compasso++;
    }
    if (C.currentTime > this.proxBicho) { if (this.m < -150 && this.m > -2300) this.baleia(); this.proxBicho = C.currentTime + 11 + Math.random() * 10; }
  }

  baleia() { const C = this.ctx, t = C.currentTime + 0.1, o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), f0 = 150 + Math.random() * 110; o.type = 'sine'; o2.type = 'triangle'; for (const [q, k] of [[o, 1], [o2, 1.5]]) { q.frequency.setValueAtTime(f0 * k, t); q.frequency.linearRampToValueAtTime(f0 * k * 1.7, t + 1.3); q.frequency.exponentialRampToValueAtTime(f0 * k * 0.62, t + 3.6); q.connect(g); q.start(t); q.stop(t + 4); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055, t + 0.7); g.gain.linearRampToValueAtTime(0, t + 3.7); g.connect(this.rev); }
  sino() { if (!this.ligado) return; const t = this.ctx.currentTime + 0.02; for (const [f, a, d] of [[1318.5, 0.09, 1.7], [2637, 0.04, 1.1], [3730, 0.022, 0.7]]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = f * (1 - 0.35 * (this.pressao ?? 0)); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g); g.connect(this.geral); g.connect(this.rev); o.start(t); o.stop(t + d); } }
  batidas() { if (!this.ligado) return; const C = this.ctx, t0 = C.currentTime + 0.05; [0, 0.42, 0.84].forEach((q, i) => { const t = t0 + q, o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(118 - i * 5, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.2); g.gain.setValueAtTime(0.48, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.36); o.connect(g); g.connect(this.geral); g.connect(this.rev); o.start(t); o.stop(t + 0.4); }); }
  porta(abre) { if (!this.ligado) return; const C = this.ctx, t0 = C.currentTime + 0.02; for (let i = 0; i < 26; i++) { const k = i / 26, t = t0 + (abre ? k ** 0.7 : k ** 1.3) * 1.45, o = C.createOscillator(), g = C.createGain(); o.type = 'square'; o.frequency.value = 900 + Math.random() * 2300; g.gain.setValueAtTime(0.011 + 0.012 * Math.random(), t); g.gain.exponentialRampToValueAtTime(0.0002, t + 0.05 + Math.random() * 0.05); o.connect(g); g.connect(this.geral); g.connect(this.rev); o.start(t); o.stop(t + 0.12); } const o = C.createOscillator(), g = C.createGain(), t = t0 + 1.5; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.18); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.34); o.connect(g); g.connect(this.geral); g.connect(this.rev); o.start(t); o.stop(t + 0.4); }
}
