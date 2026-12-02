import { ARMOUR, ARMOURS, TYPES } from './battle.js';
import { HONOUR_PATHS, HONOUR_T, honourRow } from './world/honourst.js';
import { fieldEffects } from './world/honours.js';
import { presenceEffects } from './world/ridet.js';

export const CHAMPION_SETUP = { opening: 'bows', build: 'three', troop: 'spear', armour: 'none' };
const path = HONOUR_PATHS.champion;

export const CHAMPION_DRILL = {
  name: 'Ashford captain',
  note: 'Charge the Hill bows or take on 36 spears head-on.',
  blue: [], red: [],
  setUp(b, settings = {}) {
    const setup = { ...CHAMPION_SETUP, ...settings };
    const direct = setup.opening === 'spears', full = setup.build === 'full';
    const bows = direct ? null : b.addRegiment(1, 'archer', 0, -10, 0, { count: 18, name: 'Hill bows' });
    if (bows) b.setHold([bows], true);
    const level = full ? HONOUR_T.captainAt[path.length - 1] : 1;
    const person = { name: 'Ashford captain', kind: 'captain', side: 0, level, xp: 40 * (level - 1) ** 2, alive: true,
      upgrades: full ? [...path] : path.slice(0, 3) };
    const captain = b.addRiderHero(0, person, 'command', {
      effects: [...presenceEffects('command', { level }), ...fieldEffects(person)],
      at: { x: 0, z: 18, angle: Math.PI },
    });
    b.championDrill = { setup, person, captain, bows, spears: null };
    if (direct) sendRoadSpears(b);
    b.orderAttack([captain], bows || b.championDrill.spears);
    b.orderCharge([captain]);
  },
};

export function sendRoadSpears(b) {
  const drill = b.championDrill;
  if (!drill || drill.spears || b.winner !== null || !b.usable(drill.captain)) return;
  const { troop, armour, opening } = drill.setup;
  const s = drill.captain.soldiers[0], x = opening === 'spears' ? 0 : -28, z = -10;
  const r = b.addRegiment(1, troop, x, z, Math.atan2(s.x - x, s.z - z), {
    count: 36, name: troop === 'serjeant' ? 'Road Serjeants' : 'Road spears', armour,
  });
  drill.spears = r;
  b.orderAttack([r], drill.captain);
  b.orderCharge([r]);
}

const options = rows => rows.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
const field = (key, label, rows) => `<label>${label}<select data-setup="${key}">${options(rows)}</select></label>`;

export function championPanel(el, b, restart) {
  const { setup, person, captain, bows, spears } = b.championDrill;
  if (!el.querySelector('[data-road-spears]')) {
    el.innerHTML = '<h4>Ashford captain</h4><div class="champion-settings">' +
      field('opening', 'Opening', [['bows', 'Hill bows first'], ['spears', 'Spears head-on']]) +
      field('build', 'Captain', [['three', 'Level 1 · Three Champion perks'], ['full', 'Level 8 · All seven Champion perks']]) +
      field('troop', 'Spear unit', [['spear', '36 levy spearmen'], ['serjeant', '36 drilled Serjeants']]) +
      field('armour', 'Spear armour', ARMOURS.map(k => [k, ARMOUR[k].name])) +
      '</div><p data-champion-perks></p><p data-captain-status></p><button type="button" data-road-spears></button>' +
      '<p><small>Resume to charge. Right-click clear ground to withdraw. Changing the matchup restarts it paused.</small></p>';
  }
  for (const select of el.querySelectorAll('[data-setup]')) {
    const key = select.dataset.setup;
    if (select.value !== setup[key]) select.value = setup[key];
    select.onchange = () => {
      const next = { ...setup, [key]: select.value };
      if (key === 'troop') next.armour = TYPES[next.troop].armour;
      restart(next);
    };
  }
  el.querySelector('[data-champion-perks]').textContent = person.upgrades.map(k => honourRow(k).name).join(' · ');
  const s = captain.soldiers[0];
  const health = s.alive ? `Captain ${s.hp.toFixed(1)}/${captain.T.hp.toFixed(1)} HP` : 'Captain fallen';
  const result = b.winner === null ? '' : b.winner === 0 ? ' · Victory' : ' · Defeat';
  const status = [health];
  if (bows) status.push(`${bows.alive}/${bows.initial} archers alive${bows.routing ? ' (routing)' : ''}`);
  if (spears) status.push(`${spears.soldiers.filter(s => !s.alive).length}/${spears.initial} spears killed${spears.routing ? ' (routing)' : ''}`);
  el.querySelector('[data-captain-status]').textContent = status.join(' · ') + result;
  const button = el.querySelector('[data-road-spears]');
  button.hidden = !bows;
  button.disabled = !!spears || b.winner !== null || !b.usable(captain);
  button.textContent = spears ? 'Reinforcements committed' : 'Send in 36 ' + (setup.troop === 'serjeant' ? 'Serjeants' : 'spearmen');
  button.onclick = () => { sendRoadSpears(b); championPanel(el, b, restart); };
}
