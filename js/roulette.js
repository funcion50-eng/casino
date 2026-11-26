/* Ruleta europea (un solo cero) */
'use strict';

const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const numColor = n => n === 0 ? 'green' : RED_NUMS.has(n) ? 'red' : 'black';

/* Tipos de apuesta: clave -> {label, pays, wins(n)} */
function rouletteBetInfo(key) {
  if (key.startsWith('n')) { const v = +key.slice(1); return { label: `Pleno ${v}`, pays: 35, wins: n => n === v }; }
  const map = {
    red: ['Rojo', 1, n => numColor(n) === 'red'], black: ['Negro', 1, n => numColor(n) === 'black'],
    even: ['Par', 1, n => n > 0 && n % 2 === 0], odd: ['Impar', 1, n => n % 2 === 1],
    low: ['1-18', 1, n => n >= 1 && n <= 18], high: ['19-36', 1, n => n >= 19],
    d1: ['1ª docena', 2, n => n >= 1 && n <= 12], d2: ['2ª docena', 2, n => n >= 13 && n <= 24], d3: ['3ª docena', 2, n => n >= 25],
    c1: ['1ª columna', 2, n => n > 0 && n % 3 === 1], c2: ['2ª columna', 2, n => n > 0 && n % 3 === 2], c3: ['3ª columna', 2, n => n > 0 && n % 3 === 0],
  };
  const [label, pays, wins] = map[key];
  return { label, pays, wins };
}

const RouletteUI = {
  bets: {}, lastBets: {}, spinning: false, angle: 0, ballAngle: 0, history: [], getChip: null,

  init() {
    this.buildBoard();
    this.getChip = buildChipRack($('rl-chips'), null, 10);
    $('rl-spin').onclick = () => this.spin();
    $('rl-clear').onclick = () => { if (!this.spinning) { this.bets = {}; this.renderBets(); } };
    $('rl-repeat').onclick = () => { if (!this.spinning) { this.bets = { ...this.lastBets }; this.renderBets(); } };
    $('rl-double').onclick = () => { if (!this.spinning) { for (const k in this.bets) this.bets[k] *= 2; this.renderBets(); } };
    this.draw();
  },

  buildBoard() {
    const b = $('rl-board');
    let html = `<div class="rl-zero" data-bet="n0">0</div><div class="rl-nums">`;
    // filas: 3,6,9...; 2,5,8...; 1,4,7...
    for (let row = 3; row >= 1; row--) {
      for (let col = 0; col < 12; col++) {
        const n = col * 3 + row;
        html += `<div class="rl-num ${numColor(n)}" data-bet="n${n}">${n}</div>`;
      }
    }
    html += `</div><div class="rl-cols"><div data-bet="c3">2:1</div><div data-bet="c2">2:1</div><div data-bet="c1">2:1</div></div>
      <div class="rl-dozens"><div data-bet="d1">1ª 12</div><div data-bet="d2">2ª 12</div><div data-bet="d3">3ª 12</div></div>
      <div class="rl-outside"><div data-bet="low">1-18</div><div data-bet="even">PAR</div><div data-bet="red" class="red-spot">◆</div>
      <div data-bet="black" class="black-spot">◆</div><div data-bet="odd">IMPAR</div><div data-bet="high">19-36</div></div>`;
    b.innerHTML = html;
    b.querySelectorAll('[data-bet]').forEach(el => {
      el.onclick = () => this.place(el.dataset.bet);
      el.oncontextmenu = e => { e.preventDefault(); delete this.bets[el.dataset.bet]; this.renderBets(); };
    });
  },

  total() { return Object.values(this.bets).reduce((a, b) => a + b, 0); },

  place(key) {
    if (this.spinning) return;
    const v = this.getChip();
    if (this.total() + v > Casino.chips) { toast('No tienes fichas suficientes', 'red'); return; }
    this.bets[key] = (this.bets[key] || 0) + v;
    this.renderBets();
  },

  renderBets() {
    if (this.total() > Casino.chips) { this.bets = {}; toast('No tienes fichas para esa apuesta', 'red'); }
    $('rl-board').querySelectorAll('[data-bet]').forEach(el => {
      const a = this.bets[el.dataset.bet];
      let m = el.querySelector('.chip');
      if (m) m.remove();
      if (a) el.insertAdjacentHTML('beforeend', chipMarker(a));
    });
    $('rl-total').textContent = fmt(this.total());
  },

  async spin() {
    if (this.spinning) return;
    const total = this.total();
    if (!total) { $('rl-msg').textContent = 'Primero coloca alguna apuesta en el tapete.'; return; }
    if (!Casino.bet(total)) return;
    this.spinning = true;
    $('rl-spin').disabled = true;
    $('rl-msg').textContent = 'No va más...';
    const result = WHEEL_ORDER[Math.floor(rand() * 37)];
    const idx = WHEEL_ORDER.indexOf(result);
    const seg = Math.PI * 2 / 37;
    // la bola acaba arriba (ángulo -PI/2) sobre la casilla ganadora
    const wheelEnd = this.angle + Math.PI * 2 * 3 + rand() * Math.PI * 2;
    const target = wheelEnd + (idx + 0.5) * seg;
    const w0 = this.angle, b0 = this.ballAngle;
    const TWO = Math.PI * 2;
    const ballEndAdj = target - TWO * Math.ceil((target - b0) / TWO) - TWO * 5;
    const dur = 4800;
    const start = performance.now();
    await new Promise(res => {
      const step = now => {
        const f = Math.min(1, (now - start) / dur);
        const e = 1 - Math.pow(1 - f, 3);
        this.angle = w0 + (wheelEnd - w0) * e;
        this.ballAngle = b0 + (ballEndAdj - b0) * e;
        this.ballR = f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
        this.draw();
        if (f < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    this.ballAngle = this.angle + (idx + 0.5) * seg;
    this.ballR = 0; this.draw();
    // liquidar
    let win = 0;
    const winners = [];
    for (const [k, a] of Object.entries(this.bets)) {
      const info = rouletteBetInfo(k);
      if (info.wins(result)) { win += a * (info.pays + 1); winners.push(info.label); }
    }
    Casino.track('roulette_spin');
    this.history.unshift(result);
    this.history = this.history.slice(0, 14);
    $('rl-history').innerHTML = this.history.map(n => `<span class="rl-h ${numColor(n)}">${n}</span>`).join('');
    const colorName = { red: 'rojo', black: 'negro', green: 'verde' }[numColor(result)];
    if (win > 0) {
      Casino.track('roulette_win');
      Casino.pay(win, win - total);
      $('rl-msg').innerHTML = `Ha salido el <b>${result} ${colorName}</b>. Ganas <b>+${fmt(win)}</b> (${winners.join(', ')}).`;
    } else {
      $('rl-msg').innerHTML = `Ha salido el <b>${result} ${colorName}</b>. Esta vez no hubo suerte.`;
    }
    $('rl-board').querySelectorAll('.hit').forEach(e => e.classList.remove('hit'));
    const cell = $('rl-board').querySelector(`[data-bet="n${result}"]`);
    if (cell) cell.classList.add('hit');
    this.lastBets = { ...this.bets };
    this.bets = {};
    this.renderBets();
    this.spinning = false;
    $('rl-spin').disabled = false;
  },

  ballR: 0,
  draw() {
    const c = $('wheel');
    const ctx = c.getContext('2d');
    const W = c.width, cx = W / 2, cy = W / 2, R = W / 2 - 8;
    ctx.clearRect(0, 0, W, W);
    // marco de madera
    let g = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R);
    g.addColorStop(0, '#6b3d1a'); g.addColorStop(1, '#2b1607');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 4; ctx.stroke();
    // pista de la bola
    ctx.fillStyle = '#3a220e'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2); ctx.fill();
    const seg = Math.PI * 2 / 37;
    const r1 = R * 0.82, r2 = R * 0.58;
    for (let i = 0; i < 37; i++) {
      const n = WHEEL_ORDER[i];
      const a0 = this.angle + i * seg, a1 = a0 + seg;
      ctx.beginPath(); ctx.arc(cx, cy, r1, a0, a1); ctx.arc(cx, cy, r2, a1, a0, true); ctx.closePath();
      ctx.fillStyle = n === 0 ? '#0f7a3a' : RED_NUMS.has(n) ? '#b3121f' : '#141414';
      ctx.fill(); ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(a0 + seg / 2);
      ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(R * 0.075)}px Inter, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.translate(r1 - R * 0.07, 0); ctx.rotate(Math.PI / 2);
      ctx.fillText(n, 0, 0);
      ctx.restore();
    }
    // centro
    g = ctx.createRadialGradient(cx - 20, cy - 20, 5, cx, cy, r2);
    g.addColorStop(0, '#8a5a2b'); g.addColorStop(1, '#3b2210');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.stroke();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(this.angle);
    ctx.fillStyle = '#d4af37';
    for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-4, -r2 * 0.75, 8, r2 * 0.75); }
    ctx.beginPath(); ctx.arc(0, 0, r2 * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // bola
    const rest = r2 + (r1 - r2) * 0.32;
    const br = rest + (R * 0.86 - rest) * this.ballR;
    const bx = cx + Math.cos(this.ballAngle) * br, by = cy + Math.sin(this.ballAngle) * br;
    g = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 9);
    g.addColorStop(0, '#fff'); g.addColorStop(1, '#bbb');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, R * 0.03, 0, Math.PI * 2); ctx.fill();
    // marcador superior
    ctx.fillStyle = '#d4af37';
    ctx.beginPath(); ctx.moveTo(cx - 10, 4); ctx.lineTo(cx + 10, 4); ctx.lineTo(cx, 24); ctx.closePath(); ctx.fill();
  },
};
