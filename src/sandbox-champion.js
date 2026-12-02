import { HONOUR_PATHS, honourRow } from './world/honourst.js';
import { fieldEffects } from './world/honours.js';
import { presenceEffects } from './world/ridet.js';

const perks = HONOUR_PATHS.champion.slice(0, 3);

export const CHAMPION_DRILL = {
  name: 'Captain against the Hill bows',
  note: 'Charge Ashford’s eighteen basic archers. You decide when the Road spears join in.',
  blue: [], red: [['archer', 0, 10, 18]],
  setUp(b) {
    const bows = b.regs[0];
    bows.name = 'Hill bows';
    b.setHold([bows], true);
    const person = { name: 'Ashford captain', kind: 'captain', side: 0, level: 1, xp: 0, alive: true, upgrades: [...perks] };
    const captain = b.addRiderHero(0, person, 'command', {
      effects: [...presenceEffects('command', { level: person.level }), ...fieldEffects(person)],
      at: { x: 0, z: 18, angle: Math.PI },
    });
    b.orderAttack([captain], bows);
    b.orderCharge([captain]);
    b.championDrill = { captain, bows, spears: null };
  },
};

export function sendRoadSpears(b) {
  const drill = b.championDrill;
  if (!drill || drill.spears || b.winner !== null || !b.usable(drill.captain)) return;
  const s = drill.captain.soldiers[0], x = -28, z = -10;
  const r = b.addRegiment(1, 'spear', x, z, Math.atan2(s.x - x, s.z - z), { count: 36, name: 'Road spears' });
  drill.spears = r;
  b.orderAttack([r], drill.captain);
  b.orderCharge([r]);
}

export function championPanel(el, b) {
  const { captain, bows, spears } = b.championDrill;
  if (!el.querySelector('[data-road-spears]')) {
    el.innerHTML = '<h4>Captain against the Hill bows</h4><p>' + perks.map(k => honourRow(k).name).join(' · ') +
      '</p><p data-captain-status></p><button type="button" data-road-spears>Send in 36 spearmen</button>' +
      '<p><small>Resume to charge. Restart to try the same fight again.</small></p>';
  }
  const s = captain.soldiers[0];
  const health = s.alive ? `Captain ${s.hp.toFixed(1)}/${captain.T.hp.toFixed(1)} HP` : 'Captain fallen';
  const result = b.winner === null ? '' : b.winner === 0 ? ' · Victory' : ' · Defeat';
  el.querySelector('[data-captain-status]').textContent = health +
    ' · ' + bows.alive + '/' + bows.initial + ' archers alive' + (bows.routing ? ' (routing)' : '') + (spears ? ' · ' + spears.alive + '/' + spears.initial + ' spearmen' : '') + result;
  const button = el.querySelector('[data-road-spears]');
  button.disabled = !!spears || b.winner !== null || !b.usable(captain);
  button.textContent = spears ? 'Road spears committed' : 'Send in 36 spearmen';
  button.onclick = () => { sendRoadSpears(b); championPanel(el, b); };
}
