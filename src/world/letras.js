/**
 * Alfabeto desenhado para o projeto. O A é a seta de subir e guarda meio sol;
 * o V é o A de cabeça para baixo, a seta de descer, e guarda a estrela.
 */
const disco = (cx, cy, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

const A = [[0, 0], [0.075, 0], [0.36, 0.712], [0.68, 0], [0.95, 0], [0.5, 1], [0.4, 1]];
const A_FIO = [[0.88 - 0.45 * 0.05, 0.05], [0.88 - 0.45 * 0.9, 0.9], [0.85 - 0.45 * 0.9, 0.9], [0.85 - 0.45 * 0.05, 0.05]];
const vira = (p) => p.map(([x, y]) => [0.95 - x, 1 - y]);
const estrela = (cx, cy, R, r) => Array.from({ length: 16 }, (_, i) => { const a = Math.PI / 2 + (i / 16) * Math.PI * 2, k = i % 2 ? r : i % 4 === 0 ? R : R * 0.55; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; });

export const LETRAS = {
  A: { w: 0.95, partes: [{ p: A, furos: [A_FIO] }], sol: disco(0.378, 0, 0.17, 0, Math.PI) },
  V: { w: 0.95, partes: [{ p: vira(A), furos: [vira(A_FIO)] }], estrela: estrela(0.572, 0.86, 0.17, 0.035) },
  L: {
    w: 0.66,
    partes: [{ p: [[0, 0], [0.66, 0], [0.66, 0.26], [0.635, 0.26], [0.6, 0.16], [0.53, 0.095], [0.44, 0.075], [0.27, 0.075], [0.27, 1], [0, 1]], furos: [[[0.055, 0.05], [0.055, 0.95], [0.085, 0.95], [0.085, 0.05]]] }],
  },
};

/** ALVA: posições com o encaixe V/A em paralelo. */
export const ALVA = [['A', 0], ['L', 1.02], ['V', 1.44], ['A', 2.06]];
export const ALVA_W = 3.01;
export { estrela };
