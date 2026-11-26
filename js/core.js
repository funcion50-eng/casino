/* Núcleo: fichas, niveles, bono diario, misiones y utilidades de interfaz */
'use strict';

const fmt = n => Math.floor(n).toLocaleString('es-ES');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

const STORE_KEY = 'granCasinoRoyal_v1';
const START_CHIPS = 1000;
const REFILL_AMOUNT = 500;
const REFILL_WAIT_MIN = 5;
const REFILL_BELOW = 50;

const MISSION_POOL = [
  { id: 'slots_spin', text: 'Gira {n} veces en las tragaperras', n: [20, 30, 50], reward: [250, 350, 500] },
  { id: 'slots_win', text: 'Consigue {n} premios en tragaperras', n: [5, 8, 12], reward: [250, 350, 500] },
  { id: 'roulette_spin', text: 'Juega {n} tiradas de ruleta', n: [8, 12, 20], reward: [250, 350, 500] },
  { id: 'roulette_win', text: 'Gana {n} tiradas de ruleta', n: [3, 5, 8], reward: [250, 350, 500] },
  { id: 'bj_win', text: 'Gana {n} manos de blackjack', n: [3, 5, 8], reward: [250, 400, 600] },
  { id: 'bj_blackjack', text: 'Consigue {n} blackjack natural', n: [1, 2], reward: [400, 700] },
  { id: 'bac_play', text: 'Juega {n} manos de bacará', n: [8, 12, 20], reward: [250, 350, 500] },
  { id: 'holdem_hand', text: 'Juega {n} manos de Texas Hold\'em', n: [5, 10, 15], reward: [300, 450, 650] },
  { id: 'holdem_win', text: 'Gana {n} botes en Texas Hold\'em', n: [2, 3, 5], reward: [300, 450, 700] },
  { id: 'wager', text: 'Apuesta {n} fichas en total', n: [2000, 5000, 10000], reward: [300, 500, 800] },
  { id: 'big_win', text: 'Gana {n} fichas o más de una sola vez', n: [300, 800, 2000], reward: [300, 500, 800] },
];

function seededRand(seed) {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}

const Casino = {
  s: null,

  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { s = null; }
    if (!s || typeof s.chips !== 'number') {
      s = { chips: START_CHIPS, xp: 0, level: 1, lastDaily: null, streak: 0, lastRefill: 0, missions: null, stats: {} };
      this.s = s;
      this.save();
      setTimeout(() => toast('¡Bienvenido! Te regalamos 1.000 fichas para empezar 🎉', 'gold'), 600);
    }
    this.s = s;
    this.ensureMissions();
    this.render();
    setInterval(() => this.checkRefill(), 15000);
  },

  save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(this.s)); } catch (e) { /* almacenamiento lleno o bloqueado */ } },

  get chips() { return this.s.chips; },

  canBet(n) { return n > 0 && n <= this.s.chips; },

  /** Resta una apuesta. Devuelve false si no hay fichas suficientes. */
  bet(n) {
    n = Math.floor(n);
    if (!this.canBet(n)) { toast('No tienes fichas suficientes', 'red'); this.checkRefill(true); return false; }
    this.s.chips -= n;
    this.addXP(n);
    this.track('wager', n);
    this.save(); this.render();
    return true;
  },

  /** Suma fichas (premios, devoluciones). */
  pay(n, isWinProfit = 0) {
    n = Math.floor(n);
    if (n <= 0) return;
    this.s.chips += n;
    if (isWinProfit > 0) this.trackMax('big_win', isWinProfit);
    this.save(); this.render(true);
  },

  addXP(n) {
    this.s.xp += n;
    let need = this.xpNeeded();
    while (this.s.xp >= need) {
      this.s.xp -= need;
      this.s.level++;
      const reward = 150 + this.s.level * 50;
      this.s.chips += reward;
      toast(`⭐ ¡Nivel ${this.s.level}! Premio: ${fmt(reward)} fichas`, 'gold');
      need = this.xpNeeded();
    }
  },

  xpNeeded() { return 400 + (this.s.level - 1) * 300; },

  /* ---------- bono diario ---------- */
  dailyAvailable() { return this.s.lastDaily !== todayKey(); },

  claimDaily() {
    if (!this.dailyAvailable()) return 0;
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yKey = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
    this.s.streak = (this.s.lastDaily === yKey) ? Math.min(this.s.streak + 1, 7) : 1;
    this.s.lastDaily = todayKey();
    const amount = 300 + (this.s.streak - 1) * 100;
    this.s.chips += amount;
    this.save(); this.render(true);
    return amount;
  },

  /* ---------- recarga ---------- */
  refillReadyIn() {
    const wait = REFILL_WAIT_MIN * 60000 - (Date.now() - (this.s.lastRefill || 0));
    return Math.max(0, wait);
  },

  checkRefill(force) {
    if (this.s.chips >= REFILL_BELOW) return;
    if (!force && $('modal').classList.contains('hidden') === false) return;
    if (force || this.refillReadyIn() === 0) showRefillModal();
  },

  doRefill() {
    if (this.s.chips >= REFILL_BELOW || this.refillReadyIn() > 0) return false;
    this.s.chips += REFILL_AMOUNT;
    this.s.lastRefill = Date.now();
    this.save(); this.render(true);
    return true;
  },

  /* ---------- misiones ---------- */
  ensureMissions() {
    const key = todayKey();
    if (this.s.missions && this.s.missions.day === key) return;
    const rnd = seededRand(key + (this.s.level % 3));
    const pool = [...MISSION_POOL];
    const list = [];
    while (list.length < 3 && pool.length) {
      const m = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      const tier = Math.floor(rnd() * m.n.length);
      list.push({ id: m.id, text: m.text.replace('{n}', fmt(m.n[tier])), target: m.n[tier], reward: m.reward[tier], progress: 0, done: false, claimed: false });
    }
    this.s.missions = { day: key, list };
    this.save();
  },

  track(id, amount = 1) {
    this.ensureMissions();
    for (const m of this.s.missions.list) {
      if (m.id !== id || m.done) continue;
      m.progress = Math.min(m.target, m.progress + amount);
      if (m.progress >= m.target) { m.done = true; toast(`📜 Misión completada: ${m.text}. ¡Cobra el premio!`, 'gold'); }
    }
    this.s.stats[id] = (this.s.stats[id] || 0) + amount;
    this.save(); this.renderBadge();
  },

  trackMax(id, value) {
    this.ensureMissions();
    for (const m of this.s.missions.list) {
      if (m.id !== id || m.done) continue;
      m.progress = Math.max(m.progress, Math.min(m.target, value));
      if (value >= m.target) { m.done = true; toast(`📜 Misión completada: ${m.text}`, 'gold'); }
    }
    this.save(); this.renderBadge();
  },

  claimMission(i) {
    const m = this.s.missions.list[i];
    if (!m || !m.done || m.claimed) return;
    m.claimed = true;
    this.s.chips += m.reward;
    this.save(); this.render(true);
    toast(`+${fmt(m.reward)} fichas`, 'gold');
  },

  /* ---------- render ---------- */
  _shown: null,
  render(animate) {
    const el = $('chips');
    const target = this.s.chips;
    if (this._shown === null || !animate) { this._shown = target; el.textContent = fmt(target); }
    else {
      const from = this._shown, start = performance.now(), dur = 600;
      const step = now => {
        const f = Math.min(1, (now - start) / dur);
        el.textContent = fmt(from + (target - from) * (1 - Math.pow(1 - f, 3)));
        if (f < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      this._shown = target;
      el.parentElement.classList.remove('bump'); void el.parentElement.offsetWidth; el.parentElement.classList.add('bump');
    }
    $('lvl').textContent = `Nv ${this.s.level}`;
    $('xpfill').style.width = `${Math.min(100, this.s.xp / this.xpNeeded() * 100)}%`;
    $('btn-daily').classList.toggle('pulse', this.dailyAvailable());
    this.renderBadge();
  },

  renderBadge() {
    const n = this.s.missions ? this.s.missions.list.filter(m => m.done && !m.claimed).length : 0;
    $('btn-missions').classList.toggle('pulse', n > 0);
  },
};

/* ---------- interfaz ---------- */
function toast(text, kind = '') {
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = text;
  $('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

function openModal(html) {
  $('modal-body').innerHTML = html;
  $('modal').classList.remove('hidden');
}
function closeModal() { $('modal').classList.add('hidden'); }

function showRefillModal() {
  const wait = Casino.refillReadyIn();
  const ready = wait === 0 && Casino.chips < REFILL_BELOW;
  openModal(`<h2>Recarga gratis</h2>
    <p>${Casino.chips < REFILL_BELOW ? 'Te estás quedando sin fichas.' : 'La recarga gratis está disponible cuando tienes menos de ' + REFILL_BELOW + ' fichas.'}</p>
    <p>Recibe <b>${fmt(REFILL_AMOUNT)} fichas</b> gratis${ready ? '' : ` en <b id="refill-count">${Math.ceil(wait / 1000)}</b> s`}.</p>
    <button class="btn big gold" id="refill-btn" ${ready ? '' : 'disabled'}>Recargar</button>`);
  const btn = $('refill-btn');
  btn.onclick = () => { if (Casino.doRefill()) { toast(`+${fmt(REFILL_AMOUNT)} fichas gratis`, 'gold'); closeModal(); } };
  if (!ready && Casino.chips < REFILL_BELOW) {
    const iv = setInterval(() => {
      const c = $('refill-count');
      if (!c) return clearInterval(iv);
      const w = Casino.refillReadyIn();
      c.textContent = Math.ceil(w / 1000);
      if (w === 0) { clearInterval(iv); btn.disabled = false; c.parentElement.textContent = `Recibe ${fmt(REFILL_AMOUNT)} fichas gratis.`; }
    }, 1000);
  }
}

function showDailyModal() {
  if (Casino.dailyAvailable()) {
    const amount = Casino.claimDaily();
    openModal(`<h2>🎁 Bono diario</h2><p class="big-num">+${fmt(amount)}</p>
      <p>Racha: <b>${Casino.s.streak}</b> ${Casino.s.streak === 1 ? 'día' : 'días seguidos'}. Vuelve mañana para cobrar más (hasta 900 al día con 7 días de racha).</p>
      <button class="btn big gold" onclick="closeModal()">¡Genial!</button>`);
  } else {
    openModal(`<h2>🎁 Bono diario</h2><p>Ya has cobrado el bono de hoy. Vuelve mañana.</p>
      <p>Racha actual: <b>${Casino.s.streak}</b> ${Casino.s.streak === 1 ? 'día' : 'días'}.</p>
      ${Casino.chips < REFILL_BELOW ? '<button class="btn gold" onclick="showRefillModal()">Recarga gratis</button>' : ''}`);
  }
}

function showMissionsModal() {
  Casino.ensureMissions();
  const rows = Casino.s.missions.list.map((m, i) => `
    <div class="mission ${m.claimed ? 'claimed' : ''}">
      <div class="m-text">${m.text}<div class="m-bar"><div style="width:${m.progress / m.target * 100}%"></div></div>
      <small>${fmt(m.progress)} / ${fmt(m.target)}</small></div>
      <div class="m-reward">${m.claimed ? '✔ Cobrada' : m.done ? `<button class="btn small gold" data-claim="${i}">Cobrar ${fmt(m.reward)}</button>` : `🪙 ${fmt(m.reward)}`}</div>
    </div>`).join('');
  openModal(`<h2>📜 Misiones de hoy</h2>${rows}<p class="muted">Las misiones se renuevan cada día.</p>`);
  document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => { Casino.claimMission(+b.dataset.claim); showMissionsModal(); });
}

/** Ficheros de fichas seleccionables (rack). onChange(value) */
const CHIP_VALUES = [5, 10, 25, 100, 500, 1000];
function buildChipRack(el, onChange, initial = 10) {
  el.innerHTML = '';
  let current = initial;
  CHIP_VALUES.forEach(v => {
    const c = document.createElement('button');
    c.className = `chip chip-${v}` + (v === current ? ' sel' : '');
    c.textContent = v >= 1000 ? (v / 1000) + 'K' : v;
    c.onclick = () => { current = v; el.querySelectorAll('.chip').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); onChange && onChange(v); };
    el.appendChild(c);
  });
  return () => current;
}

function chipMarker(amount) {
  const v = [...CHIP_VALUES].reverse().find(x => amount >= x) || 5;
  return `<span class="chip mini chip-${v}">${amount >= 1000 ? (amount / 1000).toFixed(amount % 1000 ? 1 : 0) + 'K' : amount}</span>`;
}
