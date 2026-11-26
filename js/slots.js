/* Tragaperras: motor genérico + 4 máquinas */
'use strict';

const LINES_3 = [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]];
const LINES_5 = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 2, 0, 2, 0], [2, 0, 2, 0, 2], [0, 2, 2, 2, 0],
];

/* pay = multiplicador sobre la apuesta POR LÍNEA. scatter paga sobre la apuesta TOTAL. */
const SLOT_MACHINES = [
  {
    id: 'frutas', name: 'Frutas Clásicas', tagline: '3 rodillos · 5 líneas', art: '🍒', theme: 'th-frutas',
    reels: 3, rows: 3, lines: LINES_3,
    symbols: [
      { s: '🍒', w: 10, pay: { 2: 2, 3: 10 } },
      { s: '🍋', w: 9, pay: { 3: 18 } },
      { s: '🍊', w: 8, pay: { 3: 28 } },
      { s: '🍇', w: 6, pay: { 3: 50 } },
      { s: '🔔', w: 4, pay: { 3: 100 } },
      { s: '⭐', w: 3, pay: { 3: 160 } },
      { s: '7️⃣', w: 2, pay: { 3: 450 } },
    ],
  },
  {
    id: 'sietes', name: 'Sietes de Fuego', tagline: '3 rodillos · 1 línea · comodín x2', art: '🔥', theme: 'th-sietes',
    reels: 3, rows: 3, lines: [[1, 1, 1]], wildMult: 2,
    symbols: [
      { s: '🍒', w: 9, pay: { 2: 1, 3: 3 } },
      { s: '🍀', w: 8, pay: { 3: 4 } },
      { s: '🔔', w: 7, pay: { 3: 6 } },
      { s: '💎', w: 5, pay: { 3: 13 } },
      { s: '7️⃣', w: 3, pay: { 3: 40 } },
      { s: '🔥', w: 2, pay: { 3: 200 }, wild: true },
    ],
  },
  {
    id: 'diamante', name: 'Diamante Real', tagline: '5 rodillos · 10 líneas · comodín', art: '💎', theme: 'th-diamante',
    reels: 5, rows: 3, lines: LINES_5.slice(0, 10),
    symbols: [
      { s: '🍒', w: 12, pay: { 3: 5, 4: 12, 5: 45 } },
      { s: '🔔', w: 11, pay: { 3: 6, 4: 18, 5: 60 } },
      { s: '🍀', w: 9, pay: { 3: 9, 4: 30, 5: 90 } },
      { s: '💰', w: 7, pay: { 3: 14, 4: 45, 5: 170 } },
      { s: '👑', w: 5, pay: { 3: 24, 4: 90, 5: 350 } },
      { s: '💎', w: 3, pay: { 3: 45, 4: 230, 5: 1100 } },
      { s: '🃏', w: 2, pay: { 3: 50, 4: 250, 5: 2000 }, wild: true },
    ],
  },
  {
    id: 'faraon', name: 'Tesoro del Faraón', tagline: '5 rodillos · 20 líneas · dispersión', art: '🔺', theme: 'th-faraon',
    reels: 5, rows: 3, lines: LINES_5,
    symbols: [
      { s: '🪲', w: 13, pay: { 3: 4, 4: 11, 5: 33 } },
      { s: '🦂', w: 12, pay: { 3: 5, 4: 13, 5: 40 } },
      { s: '🐍', w: 10, pay: { 3: 8, 4: 24, 5: 80 } },
      { s: '🏺', w: 8, pay: { 3: 13, 4: 40, 5: 160 } },
      { s: '💰', w: 6, pay: { 3: 20, 4: 80, 5: 330 } },
      { s: '👑', w: 4, pay: { 3: 40, 4: 160, 5: 800 } },
      { s: '☀️', w: 2, pay: { 3: 55, 4: 270, 5: 2000 }, wild: true },
      { s: '🔺', w: 3, scatter: { 3: 4, 4: 20, 5: 100 } },
    ],
  },
];

function slotPick(m, rnd) {
  const total = m._tw || (m._tw = m.symbols.reduce((a, s) => a + s.w, 0));
  let x = rnd() * total;
  for (const s of m.symbols) { if ((x -= s.w) < 0) return s; }
  return m.symbols[0];
}

/** grid[reel][row] */
function slotSpinGrid(m, rnd) {
  const g = [];
  for (let r = 0; r < m.reels; r++) { const col = []; for (let k = 0; k < m.rows; k++) col.push(slotPick(m, rnd)); g.push(col); }
  return g;
}

function slotEvaluate(m, grid, totalBet) {
  const lineBet = totalBet / m.lines.length;
  const res = { win: 0, lines: [], scatter: null };
  m.lines.forEach((line, li) => {
    const syms = line.map((row, reel) => grid[reel][row]);
    let best = null;
    // símbolo objetivo: el primero no comodín (o comodín si todos lo son)
    const target = syms.find(s => !s.wild && !s.scatter) || (syms[0].wild ? syms[0] : null);
    const candidates = [];
    if (target && !target.scatter) candidates.push(target);
    if (syms[0].wild) candidates.push(syms[0]);
    for (const t of candidates) {
      let count = 0, wilds = 0;
      for (const s of syms) {
        if (s === t || (s.wild && !t.scatter)) { count++; if (s.wild && s !== t) wilds++; } else break;
      }
      // pagos tipo "cereza": cuenta desde la izquierda solo del símbolo exacto
      let mult = t.pay && t.pay[count] || 0;
      if (!mult && t.pay) { for (let c = count; c >= 1; c--) if (t.pay[c]) { mult = t.pay[c]; count = c; break; } }
      if (mult && m.wildMult && wilds > 0) mult *= m.wildMult;
      const amount = mult * lineBet;
      if (amount > 0 && (!best || amount > best.amount)) best = { line: li, count, sym: t.s, amount, cells: line.slice(0, count).map((row, reel) => [reel, row]) };
    }
    if (best) { res.lines.push(best); res.win += best.amount; }
  });
  const sc = m.symbols.find(s => s.scatter);
  if (sc) {
    const cells = [];
    grid.forEach((col, reel) => col.forEach((s, row) => { if (s === sc) cells.push([reel, row]); }));
    const mult = sc.scatter[Math.min(cells.length, 5)] || 0;
    if (mult) { res.scatter = { count: cells.length, amount: mult * totalBet, cells }; res.win += mult * totalBet; }
  }
  res.win = Math.floor(res.win);
  return res;
}

if (typeof module !== 'undefined') module.exports = { SLOT_MACHINES, slotSpinGrid, slotEvaluate };

/* ---------------- Interfaz ---------------- */
const SlotsUI = {
  m: null, betIdx: 2, spinning: false, grid: null,
  BETS: [5, 10, 20, 50, 100, 200, 500, 1000],

  lobbyCards() {
    $('slot-cards').innerHTML = SLOT_MACHINES.map(m =>
      `<a class="game-card slot-card ${m.theme}" href="#slots/${m.id}"><div class="gc-art">${m.art}</div><h3>${m.name}</h3><p>${m.tagline}</p></a>`).join('');
  },

  open(id) {
    const m = SLOT_MACHINES.find(x => x.id === id) || SLOT_MACHINES[0];
    this.m = m;
    $('slot-auto').checked = false;
    $('slot-title').textContent = m.name;
    $('slot-machine').className = `slot-machine ${m.theme}`;
    $('slot-marquee').innerHTML = `<span>${m.art}</span> ${m.name} <span>${m.art}</span>`;
    const w = $('slot-window');
    w.style.setProperty('--reels', m.reels);
    w.innerHTML = '';
    for (let r = 0; r < m.reels; r++) {
      const reel = document.createElement('div');
      reel.className = 'reel';
      reel.innerHTML = `<div class="strip"></div>`;
      w.appendChild(reel);
    }
    this.grid = slotSpinGrid(m, rand);
    this.drawStatic();
    // si la máquina tiene pocas líneas mostramos la línea central
    w.classList.toggle('single-line', m.lines.length === 1);
    this.renderBet();
    this.renderPaytable();
    $('slot-msg').textContent = `${m.lines.length} ${m.lines.length === 1 ? 'línea' : 'líneas'} · ¡Suerte!`;
  },

  drawStatic() {
    const reels = $('slot-window').querySelectorAll('.reel');
    reels.forEach((reel, r) => {
      const strip = reel.querySelector('.strip');
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      strip.innerHTML = this.grid[r].map((s, row) => `<div class="sym" data-cell="${r}-${row}">${s.s}</div>`).join('');
    });
  },

  renderBet() {
    const bet = this.BETS[this.betIdx];
    $('slot-bet').textContent = fmt(bet);
    $('slot-bet-label').textContent = this.m.lines.length > 1 ? `Apuesta (${fmt(bet / this.m.lines.length)}/línea)` : 'Apuesta';
  },

  renderPaytable() {
    const m = this.m;
    const lineNote = m.lines.length > 1 ? 'Premios por línea, multiplicados por la apuesta de cada línea' : 'Premios multiplicados por tu apuesta';
    const rows = m.symbols.slice().reverse().map(s => {
      if (s.scatter) return `<div class="pt-row"><span class="pt-sym">${s.s}</span><span>Dispersión, en cualquier posición: ${Object.entries(s.scatter).map(([k, v]) => `${k}× → x${v} apuesta total`).join(' · ')}</span></div>`;
      const pays = Object.entries(s.pay).map(([k, v]) => `${k}× → ${v}`).join(' · ');
      return `<div class="pt-row"><span class="pt-sym">${s.s}</span><span>${pays}${s.wild ? ` · <b>Comodín</b>: sustituye a todos${m.wildMult ? ` y multiplica x${m.wildMult}` : ''}` : ''}</span></div>`;
    }).join('');
    $('slot-paytable').innerHTML = `<h3>Tabla de premios</h3><p class="muted">${lineNote}. Las combinaciones cuentan de izquierda a derecha.</p>${rows}`;
  },

  async spin() {
    if (this.spinning) return;
    const bet = this.BETS[this.betIdx];
    if (!Casino.bet(bet)) { $('slot-auto').checked = false; return; }
    this.spinning = true;
    $('slot-spin').disabled = true;
    $('slot-msg').textContent = 'Girando...';
    $('slot-window').querySelectorAll('.sym.win').forEach(e => e.classList.remove('win'));
    const m = this.m;
    const grid = slotSpinGrid(m, rand);
    const reels = $('slot-window').querySelectorAll('.reel');
    const symH = reels[0].querySelector('.sym').offsetHeight;
    const proms = [];
    reels.forEach((reel, r) => {
      const strip = reel.querySelector('.strip');
      const extra = 14 + r * 5;
      const filler = [];
      for (let k = 0; k < extra; k++) filler.push(slotPick(m, rand));
      // tira: símbolos finales arriba del todo, relleno debajo, símbolos actuales al final
      const all = [...grid[r], ...filler, ...this.grid[r]];
      strip.style.transition = 'none';
      strip.innerHTML = all.map((s, i) => `<div class="sym" ${i < m.rows ? `data-cell="${r}-${i}"` : ''}>${s.s}</div>`).join('');
      const startY = -(all.length - m.rows) * symH;
      strip.style.transform = `translateY(${startY}px)`;
      void strip.offsetHeight;
      const dur = 900 + r * 280;
      strip.style.transition = `transform ${dur}ms cubic-bezier(.15,.65,.25,1.04)`;
      strip.style.transform = 'translateY(0)';
      proms.push(sleep(dur));
    });
    await Promise.all(proms);
    this.grid = grid;
    this.drawStatic();
    const res = slotEvaluate(m, grid, bet);
    Casino.track('slots_spin');
    if (res.win > 0) {
      Casino.track('slots_win');
      Casino.pay(res.win, res.win - bet);
      res.lines.forEach(l => l.cells.forEach(([a, b]) => this.cell(a, b).classList.add('win')));
      if (res.scatter) res.scatter.cells.forEach(([a, b]) => this.cell(a, b).classList.add('win'));
      const big = res.win >= bet * 20;
      $('slot-msg').innerHTML = `${big ? '🎉 ¡GRAN PREMIO! ' : '¡Premio! '}<b>+${fmt(res.win)}</b>`;
      $('slot-machine').classList.toggle('bigwin', big);
      if (big) toast(`🎰 ¡Gran premio de ${fmt(res.win)} fichas!`, 'gold');
    } else {
      $('slot-msg').textContent = 'Sin premio. ¡Otra vez!';
      $('slot-machine').classList.remove('bigwin');
    }
    this.spinning = false;
    $('slot-spin').disabled = false;
    if ($('slot-auto').checked && location.hash.startsWith('#slots')) {
      await sleep(res.win > 0 ? 1100 : 450);
      if ($('slot-auto').checked && location.hash.startsWith('#slots')) this.spin();
    }
  },

  cell(r, row) { return $('slot-window').querySelector(`[data-cell="${r}-${row}"]`); },

  init() {
    this.lobbyCards();
    $('slot-spin').onclick = () => this.spin();
    $('slot-bet-up').onclick = () => { if (!this.spinning && this.betIdx < this.BETS.length - 1) { this.betIdx++; this.renderBet(); } };
    $('slot-bet-down').onclick = () => { if (!this.spinning && this.betIdx > 0) { this.betIdx--; this.renderBet(); } };
    $('slot-auto').onchange = e => { if (e.target.checked && !this.spinning) this.spin(); };
  },
};
