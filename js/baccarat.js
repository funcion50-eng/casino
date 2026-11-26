/* Bacará Punto Banco con reglas estándar de tercera carta */
'use strict';

const bacVal = c => c.r === 12 ? 1 : c.r >= 8 ? 0 : c.r + 2;
const bacTotal = cards => cards.reduce((a, c) => a + bacVal(c), 0) % 10;

function bankerDraws(bTotal, playerThird) {
  if (playerThird === null) return bTotal <= 5;
  const p = bacVal(playerThird);
  if (bTotal <= 2) return true;
  if (bTotal === 3) return p !== 8;
  if (bTotal === 4) return p >= 2 && p <= 7;
  if (bTotal === 5) return p >= 4 && p <= 7;
  if (bTotal === 6) return p === 6 || p === 7;
  return false;
}

const BaccaratUI = {
  shoe: new Shoe(8), bets: { player: 0, banker: 0, tie: 0 }, last: null, busy: false, road: [], getChip: null,

  init() {
    this.getChip = buildChipRack($('bc-chips'), null, 25);
    document.querySelectorAll('.bac-spot').forEach(el => el.onclick = () => this.place(el.dataset.spot));
    $('bc-clear').onclick = () => { if (!this.busy) { this.bets = { player: 0, banker: 0, tie: 0 }; this.renderBets(); } };
    $('bc-repeat').onclick = () => { if (!this.busy && this.last) { this.bets = { ...this.last }; this.renderBets(); } };
    $('bc-deal').onclick = () => this.deal();
  },

  total() { return this.bets.player + this.bets.banker + this.bets.tie; },

  place(spot) {
    if (this.busy) return;
    const v = this.getChip();
    if (this.total() + v > Casino.chips) { toast('No tienes fichas suficientes', 'red'); return; }
    this.bets[spot] += v;
    this.renderBets();
  },

  renderBets() {
    if (this.total() > Casino.chips) { this.bets = { player: 0, banker: 0, tie: 0 }; }
    for (const k of ['player', 'banker', 'tie']) $(`bc-amt-${k}`).innerHTML = this.bets[k] ? chipMarker(this.bets[k]) : '';
  },

  async deal() {
    if (this.busy) return;
    const total = this.total();
    if (!total) { $('bc-msg').textContent = 'Coloca una apuesta primero.'; return; }
    if (!Casino.bet(total)) return;
    this.busy = true;
    if (this.shoe.needsShuffle()) { this.shoe.reset(); toast('Barajando el sabot...'); }
    const P = [], B = [];
    const show = () => {
      $('bc-player').innerHTML = P.map(c => cardHTML(c)).join('');
      $('bc-banker').innerHTML = B.map(c => cardHTML(c)).join('');
      $('bc-p-total').textContent = P.length ? `· ${bacTotal(P)}` : '';
      $('bc-b-total').textContent = B.length ? `· ${bacTotal(B)}` : '';
      document.querySelectorAll('#view-bacara .card.deal').forEach(el => el.addEventListener('animationend', () => el.classList.remove('deal'), { once: true }));
    };
    $('bc-msg').textContent = '';
    show();
    for (const t of [P, B, P, B]) { t.push(this.shoe.draw()); show(); await sleep(420); }
    const pT = bacTotal(P), bT = bacTotal(B);
    if (pT < 8 && bT < 8) {
      let third = null;
      if (pT <= 5) { third = this.shoe.draw(); P.push(third); show(); await sleep(600); }
      if (bankerDraws(bacTotal(B), third)) { B.push(this.shoe.draw()); show(); await sleep(600); }
    }
    const fp = bacTotal(P), fb = bacTotal(B);
    const outcome = fp > fb ? 'player' : fb > fp ? 'banker' : 'tie';
    let ret = 0;
    if (outcome === 'player') ret += this.bets.player * 2;
    if (outcome === 'banker') ret += this.bets.banker * 1.95;
    if (outcome === 'tie') ret += this.bets.tie * 9 + this.bets.player + this.bets.banker; // en empate se devuelven Jugador y Banca
    ret = Math.floor(ret);
    Casino.track('bac_play');
    if (ret) Casino.pay(ret, ret - total);
    const names = { player: 'Gana el Jugador', banker: 'Gana la Banca', tie: 'Empate' };
    const net = ret - total;
    $('bc-msg').innerHTML = `<b>${names[outcome]}</b> (${fp} a ${fb}). ${net > 0 ? `Ganas <b>+${fmt(net)}</b>` : net === 0 ? 'Recuperas tu apuesta' : `Pierdes ${fmt(-net)}`}`;
    document.querySelectorAll('.bac-spot').forEach(el => el.classList.toggle('won', el.dataset.spot === outcome));
    this.road.push(outcome);
    if (this.road.length > 48) this.road.shift();
    $('bc-road').innerHTML = this.road.map(o => `<span class="road ${o}">${o === 'player' ? 'J' : o === 'banker' ? 'B' : 'E'}</span>`).join('');
    this.last = { ...this.bets };
    this.bets = { player: 0, banker: 0, tie: 0 };
    this.renderBets();
    this.busy = false;
  },
};
