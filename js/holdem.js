/* Texas Hold'em sin límite contra 3 rivales controlados por el ordenador */
'use strict';

const PK_SB = 10, PK_BB = 20, PK_BUYIN = 1000, PK_MIN_BUYIN = 200;
const PK_BOTS = [
  { name: 'Don Vito', av: '🧔🏻', aggr: 0.55, tight: 0.55 },
  { name: 'La Duquesa', av: '👩🏼‍🦰', aggr: 0.35, tight: 0.7 },
  { name: 'El Tahúr', av: '🤠', aggr: 0.8, tight: 0.35 },
  { name: 'Lady Ases', av: '👸🏽', aggr: 0.5, tight: 0.5 },
  { name: 'Max Farol', av: '🕵🏻', aggr: 0.9, tight: 0.25 },
  { name: 'Doña Fortuna', av: '🧙🏼‍♀️', aggr: 0.3, tight: 0.6 },
];

/** Probabilidad de ganar estimada por Montecarlo */
function pkEquity(hole, board, opponents, iters = 140) {
  const used = new Set([...hole, ...board].map(c => c.r * 4 + SUITS.indexOf(c.s)));
  const deck = [];
  for (const s of SUITS) for (let r = 0; r < 13; r++) if (!used.has(r * 4 + SUITS.indexOf(s))) deck.push({ r, s });
  let score = 0;
  for (let it = 0; it < iters; it++) {
    // barajado parcial
    const need = (5 - board.length) + opponents * 2;
    for (let i = 0; i < need; i++) { const j = i + Math.floor(Math.random() * (deck.length - i)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    let k = 0;
    const full = board.concat(deck.slice(k, k + 5 - board.length)); k += 5 - board.length;
    const mine = bestHand(hole.concat(full)).score;
    let best = 1, ties = 0;
    for (let o = 0; o < opponents; o++) {
      const s = bestHand([deck[k], deck[k + 1]].concat(full)).score; k += 2;
      const c = cmpScore(mine, s);
      if (c < 0) { best = 0; break; }
      if (c === 0) ties++;
    }
    if (best) score += ties ? 1 / (ties + 1) : 1;
  }
  return score / iters;
}

const HoldemUI = {
  seated: false, players: [], dealer: 0, board: [], deck: [], pot: 0, inHand: false, waitHuman: null, botPool: [],

  init() {
    $('pk-sit').onclick = () => this.sit();
    $('pk-leave').onclick = () => this.leave();
    $('pk-next').onclick = () => this.startHand();
    $('pk-fold').onclick = () => this.human({ type: 'fold' });
    $('pk-check').onclick = () => this.human({ type: 'check' });
    $('pk-call').onclick = () => this.human({ type: 'call' });
    $('pk-raise').onclick = () => this.human({ type: 'raise', to: +$('pk-raise-range').value });
    $('pk-raise-range').oninput = () => { $('pk-raise-val').textContent = fmt(+$('pk-raise-range').value); };
    document.querySelectorAll('[data-raise]').forEach(b => b.onclick = () => this.quickRaise(b.dataset.raise));
    this.renderJoin();
  },

  onShow() { this.renderJoin(); if (!this.seated) this.renderEmpty(); },

  renderJoin() {
    const buy = Math.min(PK_BUYIN, Casino.chips);
    $('pk-buyin-val').textContent = fmt(buy);
    $('pk-join').classList.toggle('hidden', this.seated);
  },

  renderEmpty() {
    for (let i = 0; i < 4; i++) $(`seat-${i}`).innerHTML = i === 0 ? '<div class="seat-empty">Tu asiento</div>' : '<div class="seat-empty">Libre</div>';
    $('pk-board').innerHTML = ''; $('pk-pot').textContent = '0';
    $('pk-msg').textContent = `Ciegas ${PK_SB}/${PK_BB}. Siéntate con hasta ${fmt(PK_BUYIN)} fichas.`;
  },

  newBot() {
    if (!this.botPool.length) this.botPool = shuffle([...PK_BOTS]);
    const b = this.botPool.pop();
    return { ...b, stack: PK_BUYIN, cards: [], bet: 0, total: 0, folded: false, allIn: false, human: false, acted: false, last: '' };
  },

  sit() {
    const buy = Math.min(PK_BUYIN, Casino.chips);
    if (buy < PK_MIN_BUYIN) { toast(`Necesitas al menos ${PK_MIN_BUYIN} fichas para sentarte`, 'red'); return; }
    if (!Casino.bet(buy)) return;
    this.botPool = shuffle([...PK_BOTS]);
    this.players = [{ name: 'Tú', av: '😎', stack: buy, cards: [], bet: 0, total: 0, folded: false, allIn: false, human: true, acted: false, last: '' },
      this.newBot(), this.newBot(), this.newBot()];
    this.dealer = Math.floor(rand() * 4);
    this.seated = true;
    this.saveSeat();
    this.renderJoin();
    this.startHand();
  },

  saveSeat() { Casino.s.pokerSeat = this.seated ? this.players[0].stack + this.players[0].total : 0; Casino.save(); },

  leave() {
    if (this.inHand) return;
    const stack = this.players[0].stack;
    this.seated = false;
    Casino.s.pokerSeat = 0;
    if (stack > 0) { Casino.pay(stack); toast(`Te levantas con ${fmt(stack)} fichas`); }
    Casino.save();
    $('pk-actions').classList.add('hidden'); $('pk-next').classList.add('hidden'); $('pk-leave').classList.add('hidden');
    this.renderJoin(); this.renderEmpty();
  },

  async startHand() {
    if (this.inHand) return;
    $('pk-next').classList.add('hidden'); $('pk-leave').classList.add('hidden');
    const me = this.players[0];
    if (me.stack <= 0) {
      this.seated = false; Casino.s.pokerSeat = 0; Casino.save();
      $('pk-msg').textContent = 'Te has quedado sin fichas en la mesa.';
      this.renderJoin(); return;
    }
    for (let i = 1; i < 4; i++) if (this.players[i].stack <= 0) { this.players[i] = this.newBot(); toast(`${this.players[i].av} ${this.players[i].name} se sienta a la mesa`); }
    this.inHand = true;
    this.deck = newDeck(1);
    this.board = []; this.pot = 0;
    for (const p of this.players) Object.assign(p, { cards: [], bet: 0, total: 0, folded: false, allIn: false, acted: false, last: '', win: false, showName: '' });
    this.dealer = (this.dealer + 1) % 4;
    const sbI = (this.dealer + 1) % 4, bbI = (this.dealer + 2) % 4;
    this.commit(this.players[sbI], PK_SB); this.players[sbI].last = 'Ciega peq.';
    this.commit(this.players[bbI], PK_BB); this.players[bbI].last = 'Ciega gr.';
    this.saveSeat();
    $('pk-msg').textContent = '';
    for (let r = 0; r < 2; r++) for (let k = 1; k <= 4; k++) this.players[(this.dealer + k) % 4].cards.push(this.deck.pop());
    this.render();
    Casino.track('holdem_hand');
    await sleep(500);
    this.currentBet = PK_BB; this.minRaise = PK_BB;
    if (!(await this.bettingRound((this.dealer + 3) % 4))) return this.endHand();
    for (const n of [3, 1, 1]) {
      this.collect();
      for (let k = 0; k < n; k++) this.board.push(this.deck.pop());
      for (const p of this.players) p.last = p.folded ? 'Fuera' : p.allIn ? 'All-in' : '';
      this.render();
      await sleep(650);
      this.currentBet = 0; this.minRaise = PK_BB;
      if (!(await this.bettingRound((this.dealer + 1) % 4))) return this.endHand();
    }
    this.endHand(true);
  },

  commit(p, amount) {
    amount = Math.min(amount, p.stack);
    p.stack -= amount; p.bet += amount; p.total += amount;
    if (p.stack === 0) p.allIn = true;
    return amount;
  },

  collect() {
    for (const p of this.players) { this.pot += p.bet; p.bet = 0; p.acted = false; }
  },

  livePlayers() { return this.players.filter(p => !p.folded); },

  /** Devuelve false si solo queda un jugador */
  async bettingRound(start) {
    for (const p of this.players) p.acted = false;
    let i = start;
    let guard = 0;
    while (guard++ < 200) {
      if (this.livePlayers().length === 1) return false;
      const canAct = this.players.filter(p => !p.folded && !p.allIn);
      const pending = canAct.filter(p => !p.acted || p.bet < this.currentBet);
      if (!pending.length) break;
      // si solo uno puede actuar y ya iguala la apuesta, no hay más acción
      if (canAct.length === 1 && canAct[0].bet >= this.currentBet && this.livePlayers().length > 1 && canAct[0].acted) break;
      const p = this.players[i];
      if (!p.folded && !p.allIn && (!p.acted || p.bet < this.currentBet)) {
        if (canAct.length === 1 && p.bet >= this.currentBet) { p.acted = true; }
        else {
          this.turn = i; this.render();
          const action = p.human ? await this.askHuman() : await this.botAct(p);
          this.apply(p, action);
          this.saveSeat();
          this.render();
          await sleep(p.human ? 150 : 250);
        }
      }
      i = (i + 1) % 4;
    }
    this.turn = -1;
    return this.livePlayers().length > 1;
  },

  apply(p, a) {
    const toCall = this.currentBet - p.bet;
    if (a.type === 'fold') { p.folded = true; p.last = 'Se retira'; }
    else if (a.type === 'check' && toCall <= 0) { p.last = 'Pasa'; }
    else if (a.type === 'call' || (a.type === 'check' && toCall > 0)) { const put = this.commit(p, toCall); p.last = p.allIn ? 'All-in' : put ? `Iguala ${fmt(put)}` : 'Pasa'; }
    else if (a.type === 'raise') {
      let to = Math.min(a.to, p.stack + p.bet);
      const minTo = this.currentBet + this.minRaise;
      if (to < minTo && to < p.stack + p.bet) to = minTo;
      if (to <= this.currentBet) { const put = this.commit(p, toCall); p.last = put ? `Iguala ${fmt(put)}` : 'Pasa'; }
      else {
        const raiseBy = to - this.currentBet;
        this.commit(p, to - p.bet);
        if (raiseBy >= this.minRaise) { this.minRaise = raiseBy; for (const o of this.players) if (o !== p) o.acted = false; }
        else for (const o of this.players) if (o !== p && o.bet < to) o.acted = false;
        this.currentBet = to;
        p.last = p.allIn ? 'All-in' : (this.board.length === 0 && this.currentBet > PK_BB || toCall > 0 ? `Sube a ${fmt(to)}` : `Apuesta ${fmt(to)}`);
      }
    }
    p.acted = true;
  },

  /* ---------- humano ---------- */
  askHuman() {
    const me = this.players[0];
    const toCall = Math.min(this.currentBet - me.bet, me.stack);
    $('pk-actions').classList.remove('hidden');
    $('pk-check').classList.toggle('hidden', toCall > 0);
    $('pk-call').classList.toggle('hidden', toCall <= 0);
    $('pk-call').textContent = me.stack <= toCall ? `All-in ${fmt(toCall)}` : `Igualar ${fmt(toCall)}`;
    const minTo = Math.min(this.currentBet + this.minRaise, me.stack + me.bet);
    const maxTo = me.stack + me.bet;
    const canRaise = maxTo > this.currentBet && me.stack > toCall;
    document.querySelector('#pk-actions .raise-row').classList.toggle('hidden', !canRaise);
    const r = $('pk-raise-range');
    r.min = minTo; r.max = maxTo; r.step = 10; r.value = minTo;
    $('pk-raise-val').textContent = fmt(minTo);
    $('pk-msg').textContent = 'Tu turno';
    return new Promise(res => { this.waitHuman = res; });
  },

  quickRaise(kind) {
    const me = this.players[0];
    const potNow = this.pot + this.players.reduce((a, p) => a + p.bet, 0);
    const toCall = this.currentBet - me.bet;
    let to;
    if (kind === 'all') to = me.stack + me.bet;
    else if (kind === 'pot') to = this.currentBet + potNow + toCall;
    else to = this.currentBet + Math.floor((potNow + toCall) / 2);
    const r = $('pk-raise-range');
    to = Math.max(+r.min, Math.min(+r.max, to));
    r.value = to; $('pk-raise-val').textContent = fmt(to);
  },

  human(a) {
    if (!this.waitHuman) return;
    const res = this.waitHuman; this.waitHuman = null;
    $('pk-actions').classList.add('hidden');
    $('pk-msg').textContent = '';
    res(a);
  },

  /* ---------- bots ---------- */
  async botAct(p) {
    await sleep(500 + Math.random() * 600);
    const opp = this.livePlayers().length - 1;
    const eq = pkEquity(p.cards, this.board, Math.max(1, opp), this.board.length ? 160 : 110);
    const toCall = this.currentBet - p.bet;
    const potNow = this.pot + this.players.reduce((a, o) => a + o.bet, 0);
    const odds = toCall > 0 ? toCall / (potNow + toCall) : 0;
    const fair = 1 / (opp + 1);              // equidad "media" en esta mesa
    const rel = eq / fair;                    // >1: mejor que la media
    const noise = (Math.random() - 0.5) * 0.25;
    const strength = rel + noise - (p.tight - 0.5) * 0.4;
    const bluff = Math.random() < 0.05 + p.aggr * 0.06;
    const raiseTo = mult => Math.round((this.currentBet + Math.max(this.minRaise, (potNow + toCall) * mult)) / 10) * 10;

    if (strength > 1.9 && eq > 0.55) {
      if (eq > 0.8 && Math.random() < 0.35 + p.aggr * 0.3) return { type: 'raise', to: p.stack + p.bet };
      return { type: 'raise', to: raiseTo(0.6 + p.aggr * 0.6) };
    }
    if (strength > 1.35) {
      if (Math.random() < p.aggr * 0.6 && this.currentBet < p.stack * 0.5) return { type: 'raise', to: raiseTo(0.5) };
      if (toCall === 0) return { type: 'check' };
      return eq > odds * 0.9 || toCall <= PK_BB ? { type: 'call' } : { type: 'fold' };
    }
    if (toCall === 0) {
      if (bluff && this.board.length > 0) return { type: 'raise', to: raiseTo(0.5) };
      return { type: 'check' };
    }
    if (eq > odds + 0.04 && toCall < p.stack * 0.6) return { type: 'call' };
    if (toCall <= PK_BB && strength > 0.8) return { type: 'call' };
    if (bluff && toCall < potNow * 0.4) return { type: 'call' };
    return { type: 'fold' };
  },

  /* ---------- final de mano ---------- */
  async endHand(showdown = false) {
    this.collect();
    $('pk-actions').classList.add('hidden');
    const live = this.livePlayers();
    let wonPots = 0;
    if (live.length === 1) {
      const w = live[0];
      w.stack += this.pot; w.win = true; w.last = `Gana ${fmt(this.pot)}`;
      if (w.human) { wonPots++; Casino.trackMax('big_win', this.pot - w.total); }
      $('pk-msg').innerHTML = `<b>${w.name}</b> se lleva el bote de ${fmt(this.pot)}`;
    } else {
      // completar mesa si hubo all-in antes del river
      while (this.board.length < 5) { this.board.push(this.deck.pop()); this.render(true); await sleep(700); }
      for (const p of live) { const b = bestHand(p.cards.concat(this.board)); p.score = b.score; p.showName = HAND_NAMES[b.score[0]]; }
      // botes secundarios
      const levels = [...new Set(this.players.map(p => p.total).filter(t => t > 0))].sort((a, b) => a - b);
      let prev = 0, carry = 0;
      const winsText = [];
      for (const lvl of levels) {
        let amount = carry;
        for (const p of this.players) amount += Math.min(p.total, lvl) - Math.min(p.total, prev);
        prev = lvl;
        const elig = live.filter(p => p.total >= lvl);
        if (!elig.length) { carry = amount; continue; }
        carry = 0;
        let best = [elig[0]];
        for (const p of elig.slice(1)) {
          const c = cmpScore(p.score, best[0].score);
          if (c > 0) best = [p]; else if (c === 0) best.push(p);
        }
        const share = Math.floor(amount / best.length);
        best.forEach((p, k) => { p.stack += share + (k === 0 ? amount - share * best.length : 0); p.win = true; p.won = (p.won || 0) + share; });
        if (best.some(p => p.human)) wonPots++;
        winsText.push(`${best.map(p => p.name).join(' y ')} (${best[0].showName})`);
      }
      if (carry) live[0].stack += carry;
      for (const p of this.players) if (p.win) p.last = `Gana ${fmt(p.won || 0)}`;
      const me = this.players[0];
      if (me.win) Casino.trackMax('big_win', (me.won || 0) - me.total);
      $('pk-msg').innerHTML = `Gana: <b>${[...new Set(winsText)].join(' · ')}</b>`;
    }
    this.pot = 0;
    this.players.forEach(p => p.won = 0);
    if (wonPots) Casino.track('holdem_win');
    this.inHand = false;
    this.turn = -1;
    this.players.forEach(p => p.total = 0);
    this.saveSeat();
    this.render(live.length > 1);
    $('pk-next').classList.remove('hidden');
    $('pk-leave').classList.remove('hidden');
    if (this.players[0].stack <= 0) {
      $('pk-next').classList.add('hidden');
      $('pk-msg').innerHTML += '<br>Te has quedado sin fichas en la mesa.';
      this.seated = false; Casino.s.pokerSeat = 0; Casino.save();
      $('pk-leave').classList.add('hidden');
      this.renderJoin();
    }
  },

  /* ---------- dibujo ---------- */
  render(reveal = false) {
    const potNow = this.pot + this.players.reduce((a, p) => a + p.bet, 0);
    $('pk-pot').textContent = fmt(potNow);
    $('pk-board').innerHTML = this.board.map(c => cardHTML(c)).join('');
    this.players.forEach((p, i) => {
      const show = p.human || (reveal && !p.folded);
      const cards = p.cards.map(c => cardHTML(c, !show)).join('');
      $(`seat-${i}`).innerHTML = `
        <div class="seat-box ${p.folded ? 'folded' : ''} ${this.turn === i ? 'turn' : ''} ${p.win ? 'winner' : ''}">
          ${i === this.dealer ? '<span class="dealer-btn">D</span>' : ''}
          <div class="seat-av">${p.av}</div>
          <div class="seat-info"><b>${p.name}</b><span>🪙 ${fmt(p.stack)}</span></div>
          <div class="cards small">${cards}</div>
          ${p.last ? `<div class="seat-last">${p.last}</div>` : ''}
          ${p.showName && reveal && !p.folded ? `<div class="seat-hand">${p.showName}</div>` : ''}
          ${p.bet ? `<div class="seat-bet">${chipMarker(p.bet)}</div>` : ''}
        </div>`;
    });
    document.querySelectorAll('#view-holdem .card.deal').forEach(el => el.classList.remove('deal'));
  },
};

if (typeof module !== 'undefined') module.exports = { pkEquity };
