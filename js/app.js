/* Arranque y navegación */
'use strict';

const VIEWS = ['lobby', 'slots', 'ruleta', 'blackjack', 'bacara', 'holdem'];

function route() {
  const hash = (location.hash || '#lobby').slice(1);
  const [view, arg] = hash.split('/');
  const name = VIEWS.includes(view) ? view : 'lobby';
  if (HoldemUI.seated && name !== 'holdem' && HoldemUI.inHand) {
    // no se puede abandonar la mesa a mitad de mano
    toast('Termina la mano de póker antes de salir de la mesa', 'red');
    history.replaceState(null, '', '#holdem');
    return;
  }
  if (HoldemUI.seated && name !== 'holdem') HoldemUI.leave();
  if (name !== 'slots') { const a = $('slot-auto'); if (a) a.checked = false; }
  VIEWS.forEach(v => $(`view-${v}`).classList.toggle('hidden', v !== name));
  if (name === 'slots') SlotsUI.open(arg);
  if (name === 'holdem') HoldemUI.onShow();
  window.scrollTo(0, 0);
}

document.addEventListener('DOMContentLoaded', () => {
  Casino.load();
  // fichas que se quedaron en la mesa de póker si se cerró la página
  if (Casino.s.pokerSeat > 0) {
    const back = Casino.s.pokerSeat;
    Casino.s.pokerSeat = 0;
    Casino.pay(back);
    setTimeout(() => toast(`Te devolvemos ${fmt(back)} fichas de tu última mesa de póker`), 900);
  }
  SlotsUI.init();
  RouletteUI.init();
  BlackjackUI.init();
  BaccaratUI.init();
  HoldemUI.init();
  $('btn-daily').onclick = showDailyModal;
  $('btn-missions').onclick = showMissionsModal;
  $('modal-x').onclick = closeModal;
  $('modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  window.addEventListener('hashchange', route);
  route();
  if (Casino.dailyAvailable()) setTimeout(() => toast('🎁 Tu bono diario está listo. ¡Cóbralo arriba!', 'gold'), 1800);
  Casino.checkRefill();
});
