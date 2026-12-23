/** Mostrador de andares: meia-lua de latão com ponteiro, como em cima das portas antigas. */
const FLOORS = [['alva', 'A', 'Alva'], ['nuvens', 'M', 'Mezanino, nas nuvens'], ['terreo', 'T', 'Térreo'], ['s1', '1', '1º subsolo'], ['s2', '2', '2º subsolo'], ['s3', '3', '3º subsolo'], ['s4', '', 'Não consta'], ['vesper', 'V', 'Vésper']];
const CX = 150, CY = 142, R = 126;
const pol = (a, r) => [CX - Math.cos(a) * r, CY - Math.sin(a) * r];
const ang = (i) => 0.16 + (i / (FLOORS.length - 1)) * (Math.PI - 0.32);

export class Mostrador {
  constructor(ir) {
    const svg = document.getElementById('arco'), arcoD = (r) => { const [x0, y0] = pol(0, r), [x1, y1] = pol(Math.PI, r); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
    let s = `<path d="${arcoD(R + 10)}" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="${arcoD(R + 5)}" fill="none" stroke="currentColor" stroke-width=".8"/><path d="${arcoD(R - 34)}" fill="none" stroke="currentColor" stroke-width=".8"/><path d="M4 ${CY}H296" stroke="currentColor" stroke-width="2.2"/>`;
    for (let i = 0; i <= 56; i++) { const a = ang((i / 56) * 7), g = i % 8 === 0, [x0, y0] = pol(a, R + 4), [x1, y1] = pol(a, R - (g ? 5 : 1)); s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="currentColor" stroke-width="${g ? 1.8 : 0.7}"/>`; }
    for (let i = 0; i < 13; i++) { const a = ((i + 0.5) / 13) * Math.PI, [x0, y0] = pol(a, 24), [x1, y1] = pol(a, i % 2 ? 40 : 52); s += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="currentColor" stroke-width="1"/>`; }
    s += `<g id="ponteiro"><path d="M${CX - 3.6} ${CY}L${CX - 1.3} ${CY - R + 52}L${CX - 7} ${CY - R + 54}L${CX} ${CY - R + 33}L${CX + 7} ${CY - R + 54}L${CX + 1.3} ${CY - R + 52}L${CX + 3.6} ${CY}z" fill="currentColor"/></g><path d="M${CX - 19} ${CY}a19 19 0 0 1 38 0z" fill="currentColor"/>`;
    svg.innerHTML = s; this.p = svg.querySelector('#ponteiro'); this.alt = document.getElementById('altitude'); this.v = 7; this.vel = 0;
    const ol = document.getElementById('andares');
    this.links = FLOORS.map(([id, l, nome], i) => { const li = document.createElement('li'), a = document.createElement('a'), [x, y] = pol(ang(i), R - 19); a.href = `#${id}`; a.textContent = l || '·'; a.dataset.nome = nome; a.setAttribute('aria-label', nome); a.style.left = `${x / 3}%`; a.style.top = `${(y / 156) * 100}%`; a.addEventListener('click', (e) => { e.preventDefault(); ir(id); }); li.append(a); ol.append(li); return a; });
    this.atual = -1;
  }
  /** ponteiro com mola: passa um pouco do andar e volta, como os de verdade */
  tique(alvo, m, dt) {
    this.vel += ((alvo - this.v) * 90 - this.vel * 13) * Math.min(dt, 0.033); this.v += this.vel * Math.min(dt, 0.033);
    this.p.setAttribute('transform', `rotate(${(((ang(this.v) - Math.PI / 2) * 180) / Math.PI).toFixed(2)} ${CX} ${CY})`);
    const r = Math.abs(m) >= 100 ? Math.round(m / 10) * 10 : Math.round(m), txt = `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toLocaleString('pt-BR')} m`; if (txt !== this.txt) this.alt.textContent = this.txt = txt;
    const i = Math.round(alvo); if (i !== this.atual) { this.links[this.atual]?.removeAttribute('aria-current'); this.links[i].setAttribute('aria-current', 'location'); this.atual = i; return true; }
    return false;
  }
}
