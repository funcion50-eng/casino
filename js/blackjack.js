/* Blackjack: 6 barajas, la banca se planta en todos los 17, BJ paga 3:2 */
'use strict';

function bjValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) {
    if (c.r === 12) { aces++; total += 11; }
    else if (c.r >= 8) total += 10; // 10, J, Q, K
    else total += c.r + 2;
  }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
const bjIsBJ = cards => cards.length === 2 && bjValue(cards).total === 21;
const bjRankVal = c => c.r === 12 ? 11 : c.r >= 8 ? 10 : c.r + 2;

const BlackjackUI = {
  shoe: new Shoe(6), bet: 0, dealer: [], hands: [], active: 0, busy: false, getChip: null,

  init() {
    this.getChip = buildChipRack($('bj-chips'), v => this.addBet(v), 25);
    // en blackjack pulsar una ficha la añade a la apuesta
    $('bj-clear').onclick = () => { this.bet = 0; this.renderBet(); };
    $('bj-deal').onclick = () => this.deal();
    $('bj-hit').onclick = () => this.hit();
    $('bj-stand').onclick = () => this.stand();
    $('bj-double').onclick = () => this.double();
    $('bj-split').onclick = () => this.split();
    this.renderBet();
  },

  addBet(v) {
    if (this.busy || !$('bj-play-controls').classList.contains('hidden')) return;
    if (this.bet + v > Casino.chips) { toast('No tienes fichas suficientes', 'red'); return; }
    this.bet += v; this.renderBet();
  },

  renderBet() { $('bj-bet').textContent = fmt(this.bet); },

  render(hideHole = true) {
    $('bj-dealer').innerHTML = this.dealer.map((c, i) => cardHTML(c, hideHole && i === 1)).join('');
    const dv = bjValue(hideHole ? this.dealer.slice(0, 1) : this.dealer);
    $('bj-dealer-total').textContent = this.dealer.length ? `· ${dv.total}` : '';
    $('bj-player').innerHTML = this.hands.map((h, i) => {
      const v = bjValue(h.cards);
      const cls = this.hands.length > 1 && i === this.active && !h.done ? 'active' : '';
      return `<div class="hand-area ${cls}"><div class="hand-label">${this.hands.length > 1 ? `Mano ${i + 1}` : 'Tú'} · ${v.total}${v.soft && v.total < 21 ? ' (blanda)' : ''} <span class="bet-tag">${chipMarker(h.bet)}</span>${h.result ? `<span class="res ${h.resultCls}">${h.result}</span>` : ''}</div>
        <div class="cards">${h.cards.map(c => cardHTML(c)).join('')}</div></div>`;
    }).join('');
    // no reanimar cartas viejas
    document.querySelectorAll('#view-blackjack .card.deal').forEach(el => el.addEventListener('animationend', () => el.classList.remove('deal'), { once: true }));
  },

  showPlay(on) {
    $('bj-bet-controls').classList.toggle('hidden', on);
    $('bj-play-controls').classList.toggle('hidden', !on);
  },

  updateButtons() {
    const h = this.hands[this.active];
    if (!h) return;
    $('bj-double').disabled = !(h.cards.length === 2 && Casino.chips >= h.bet);
    $('bj-split').disabled = !(h.cards.length === 2 && this.hands.length === 1 && bjRankVal(h.cards[0]) === bjRankVal(h.cards[1]) && Casino.chips >= h.bet);
  },

  async deal() {
    if (this.busy) return;
    if (!this.bet) { $('bj-msg').textContent = 'Pulsa las fichas para apostar.'; return; }
    if (!Casino.bet(this.bet)) return;
    this.busy = true;
    if (this.shoe.needsShuffle()) { this.shoe.reset(); toast('Barajando el sabot...'); }
    this.dealer = []; this.hands = [{ cards: [], bet: this.bet, done: false }]; this.active = 0;
    $('bj-msg').textContent = '';
    const h = this.hands[0];
    for (const target of [h.cards, this.dealer, h.cards, this.dealer]) {
      target.push(this.shoe.draw()); this.render(); await sleep(280);
    }
    if (bjIsBJ(h.cards) || bjIsBJ(this.dealer)) { this.busy = false; return this.finish(); }
    this.busy = false;
    this.showPlay(true);
    this.updateButtons();
    $('bj-msg').textContent = '¿Pides carta o te plantas?';
  },

  async hit() {
    if (this.busy) return;
    const h = this.hands[this.active];
    h.cards.push(this.shoe.draw());
    this.render();
    const v = bjValue(h.cards).total;
    if (v >= 21) { h.done = true; await sleep(300); this.next(); }
    else this.updateButtons();
  },

  stand() { if (this.busy) return; this.hands[this.active].done = true; this.next(); },

  async double() {
    if (this.busy) return;
    const h = this.hands[this.active];
    if (h.cards.length !== 2 || !Casino.bet(h.bet)) return;
    h.bet *= 2;
    h.cards.push(this.shoe.draw());
    h.done = true;
    this.render();
    await sleep(400);
    this.next();
  },

  async split() {
    if (this.busy) return;
    const h = this.hands[0];
    if (!Casino.bet(h.bet)) return;
    this.busy = true;
    const aces = h.cards[0].r === 12;
    this.hands = [{ cards: [h.cards[0]], bet: h.bet, done: false, split: true }, { cards: [h.cards[1]], bet: h.bet, done: false, split: true }];
    for (const hh of this.hands) { hh.cards.push(this.shoe.draw()); this.render(); await sleep(300); }
    this.busy = false;
    if (aces) { this.hands.forEach(x => x.done = true); return this.next(); }
    this.render(); this.updateButtons();
  },

  next() {
    const idx = this.hands.findIndex(h => !h.done);
    if (idx === -1) return this.finish();
    this.active = idx;
    this.render(); this.updateButtons();
  },

  async finish() {
    this.busy = true;
    this.showPlay(false);
    $('bj-bet-controls').classList.add('hidden');
    this.render(false);
    await sleep(500);
    const allBust = this.hands.every(h => bjValue(h.cards).total > 21);
    const playerBJ = this.hands.length === 1 && !this.hands[0].split && bjIsBJ(this.hands[0].cards);
    if (!allBust && !playerBJ) {
      while (bjValue(this.dealer).total < 17) {
        this.dealer.push(this.shoe.draw()); this.render(false); await sleep(550);
      }
    }
    const dv = bjValue(this.dealer).total;
    const dealerBJ = bjIsBJ(this.dealer);
    let returned = 0, staked = 0, anyWin = false;
    for (const h of this.hands) {
      const pv = bjValue(h.cards).total;
      const pBJ = !h.split && bjIsBJ(h.cards);
      staked += h.bet;
      if (pv > 21) { h.result = 'Te pasas'; h.resultCls = 'lose'; }
      else if (pBJ && !dealerBJ) { h.result = '¡Blackjack!'; h.resultCls = 'win'; returned += h.bet * 2.5; anyWin = true; Casino.track('bj_blackjack'); }
      else if (dealerBJ && !pBJ) { h.result = 'Blackjack de la banca'; h.resultCls = 'lose'; }
      else if (dv > 21 || pv > dv) { h.result = 'Ganas'; h.resultCls = 'win'; returned += h.bet * 2; anyWin = true; }
      else if (pv === dv) { h.result = 'Empate'; h.resultCls = 'push'; returned += h.bet; }
      else { h.result = 'Pierdes'; h.resultCls = 'lose'; }
    }
    if (anyWin) Casino.track('bj_win');
    if (returned) Casino.pay(returned, returned - staked);
    this.render(false);
    const net = returned - staked;
    $('bj-msg').innerHTML = net > 0 ? `Ganas <b>+${fmt(net)}</b>` : net === 0 ? 'Recuperas tu apuesta' : `Pierdes ${fmt(-net)}`;
    if (this.bet > Casino.chips) this.bet = 0;
    this.renderBet();
    await sleep(700);
    this.busy = false;
    $('bj-bet-controls').classList.remove('hidden');
    $('bj-deal').textContent = 'REPARTIR';
  },
};
