/* Cartas: mazos, dibujo y evaluador de manos de póker */
'use strict';

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function newDeck(decks = 1) {
  const d = [];
  for (let k = 0; k < decks; k++) for (const s of SUITS) for (let r = 0; r < 13; r++) d.push({ r, s });
  return shuffle(d);
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Aleatoriedad criptográfica cuando está disponible */
function rand() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] / 4294967296;
  }
  return Math.random();
}

class Shoe {
  constructor(decks) { this.decks = decks; this.reset(); }
  reset() { this.cards = newDeck(this.decks); this.cut = Math.floor(this.cards.length * 0.25); }
  draw() { if (this.cards.length <= this.cut) this.reset(); return this.cards.pop(); }
  needsShuffle() { return this.cards.length <= this.cut; }
}

function cardHTML(c, hidden = false, delay = 0) {
  if (hidden) return `<div class="card back deal" style="animation-delay:${delay}ms"></div>`;
  const red = c.s === '♥' || c.s === '♦';
  const rk = RANKS[c.r];
  return `<div class="card deal ${red ? 'red' : ''}" style="animation-delay:${delay}ms">
    <span class="c-tl">${rk}<br>${c.s}</span><span class="c-mid">${c.s}</span><span class="c-br">${rk}<br>${c.s}</span></div>`;
}

/* ---------- Evaluador de póker ---------- */
const HAND_NAMES = ['Carta alta', 'Pareja', 'Doble pareja', 'Trío', 'Escalera', 'Color', 'Full', 'Póker', 'Escalera de color'];

/** Evalúa 5 cartas -> array comparable [categoría, desempates...] */
function eval5(cards) {
  const rs = cards.map(c => c.r).sort((a, b) => b - a);
  const flush = cards.every(c => c.s === cards[0].s);
  const uniq = [...new Set(rs)];
  let straightHigh = -1;
  if (uniq.length === 5) {
    if (rs[0] - rs[4] === 4) straightHigh = rs[0];
    else if (rs[0] === 12 && rs[1] === 3) straightHigh = 3; // A-2-3-4-5
  }
  const counts = {};
  rs.forEach(r => counts[r] = (counts[r] || 0) + 1);
  const groups = Object.entries(counts).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  if (straightHigh >= 0 && flush) return [8, straightHigh];
  if (groups[0][0] === 4) return [7, groups[0][1], groups[1][1]];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, groups[0][1], groups[1][1]];
  if (flush) return [5, ...rs];
  if (straightHigh >= 0) return [4, straightHigh];
  if (groups[0][0] === 3) return [3, groups[0][1], ...groups.slice(1).map(g => g[1])];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, groups[0][1], groups[1][1], groups[2][1]];
  if (groups[0][0] === 2) return [1, groups[0][1], ...groups.slice(1).map(g => g[1])];
  return [0, ...rs];
}

function cmpScore(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

const COMBOS_7 = (() => {
  const out = [];
  for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) out.push([a, b]);
  return out; // pares a excluir
})();

/** Mejor mano de 5 entre 5-7 cartas */
function bestHand(cards) {
  if (cards.length === 5) return { score: eval5(cards), cards };
  let best = null, bestCards = null;
  if (cards.length === 6) {
    for (let x = 0; x < 6; x++) {
      const h = cards.filter((_, i) => i !== x);
      const s = eval5(h);
      if (!best || cmpScore(s, best) > 0) { best = s; bestCards = h; }
    }
  } else {
    for (const [a, b] of COMBOS_7) {
      const h = cards.filter((_, i) => i !== a && i !== b);
      const s = eval5(h);
      if (!best || cmpScore(s, best) > 0) { best = s; bestCards = h; }
    }
  }
  return { score: best, cards: bestCards };
}

if (typeof module !== 'undefined') module.exports = { eval5, bestHand, cmpScore, newDeck, HAND_NAMES };
