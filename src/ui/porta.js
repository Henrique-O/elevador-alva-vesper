/** Porta pantográfica: a treliça sanfonada dos elevadores antigos, desenhada em canvas. */
export class Porta {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.a = 0; // 0 fechada · 1 aberta
    this.medir(); addEventListener('resize', () => { this.medir(); this.desenha(); });
    this.desenha();
  }
  medir() { const d = Math.min(devicePixelRatio || 1, 2); this.w = innerWidth; this.h = innerHeight; this.cv.width = this.w * d; this.cv.height = this.h * d; this.d = d; }

  desenha() {
    const { c, w, h, d, a } = this; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    if (a >= 1) { this.cv.style.visibility = 'hidden'; return; } this.cv.style.visibility = 'visible';
    const meia = w / 2, passo0 = Math.max(46, Math.min(92, w / 15)), n = Math.ceil(meia / passo0), braco = passo0 * 2.35;
    const larg = meia + (n * 7.5 - meia) * a, passo = larg / n, some = a > 0.86 ? ((a - 0.86) / 0.14) ** 2 * n * 9 : 0;
    for (const lado of [-1, 1]) {
      c.save(); c.translate(lado < 0 ? -some : w + some, 0); c.scale(lado < 0 ? 1 : -1, 1);
      this.folha(n, passo, braco, h); c.restore();
    }
    // trilhos
    for (const y of [0, h - 9]) { const g = c.createLinearGradient(0, y, 0, y + 9); g.addColorStop(0, '#2a1d10'); g.addColorStop(0.35, '#c49a58'); g.addColorStop(1, '#3a2814'); c.globalAlpha = 1 - Math.max(0, a - 0.8) * 5; c.fillStyle = g; c.fillRect(0, y, w, 9); c.globalAlpha = 1; }
  }

  folha(n, s, L, h) {
    const { c } = this, dy = Math.sqrt(Math.max(1, L * L - s * s)), linhas = Math.ceil(h / dy) + 1, off = (h - linhas * dy) / 2;
    const barra = (x0, y0, x1, y1, e, claro) => {
      const dx = x1 - x0, ddy = y1 - y0, l = Math.hypot(dx, ddy) || 1, nx = (-ddy / l) * e, ny = (dx / l) * e;
      const g = c.createLinearGradient(x0 - nx, y0 - ny, x0 + nx, y0 + ny); g.addColorStop(0, '#1f150b'); g.addColorStop(0.28, claro ? '#e2bd7c' : '#9b7742'); g.addColorStop(0.55, claro ? '#a87d43' : '#6d5029'); g.addColorStop(1, '#1a1109');
      c.fillStyle = g; c.beginPath(); c.moveTo(x0 - nx, y0 - ny); c.lineTo(x1 - nx, y1 - ny); c.lineTo(x1 + nx, y1 + ny); c.lineTo(x0 + nx, y0 + ny); c.fill();
    };
    c.save(); c.shadowColor = 'rgba(10,20,34,.38)'; c.shadowBlur = 10; c.shadowOffsetX = 5; c.shadowOffsetY = 7;
    for (let i = 0; i < n; i++) for (let k = 0; k < linhas; k++) barra(i * s, off + (k + 1) * dy, (i + 1) * s, off + k * dy, 2.7, false);
    c.restore();
    for (let i = 0; i < n; i++) for (let k = 0; k < linhas; k++) barra(i * s, off + k * dy, (i + 1) * s, off + (k + 1) * dy, 2.7, true);
    for (let i = 0; i <= n; i++) barra(i * s, 0, i * s, h, i === n ? 6.5 : 3.6, true);
    for (let i = 0; i <= n; i++) for (let k = 0; k <= linhas; k++) for (const [x, y, r] of [[i * s, off + k * dy, 4.4], ...(i < n ? [[(i + 0.5) * s, off + (k + 0.5) * dy, 3.4]] : [])]) { const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.2, x, y, r); g.addColorStop(0, '#fff0cd'); g.addColorStop(0.4, '#c79c58'); g.addColorStop(1, '#2b1d0e'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
    // puxador
    const px = n * s - 15, py = h * 0.5; const g = c.createLinearGradient(px - 6, 0, px + 6, 0); g.addColorStop(0, '#2a1b0c'); g.addColorStop(0.35, '#f3d59a'); g.addColorStop(1, '#5a3d1c'); c.fillStyle = g; c.beginPath(); c.roundRect(px - 5, py - 46, 10, 92, 5); c.fill();
  }

  /** anima até aberta (1) ou fechada (0) */
  mover(alvo, ms = 1700) {
    return new Promise((ok) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 1;
      const de = this.a, t0 = performance.now(), ease = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
      const f = (t) => { const k = Math.min(1, (t - t0) / ms); this.a = de + (alvo - de) * ease(k); this.desenha(); k < 1 ? requestAnimationFrame(f) : ok(); };
      requestAnimationFrame(f);
    });
  }
}
