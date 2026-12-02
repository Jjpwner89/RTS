// Dress the actual regiment from the same weighted issue as the roadside Muster.
import { TYPES, vetRank } from './battle.js';
import { columns, levelsFor, kitsFor, distribute } from './column-outfits.js';
import { soldierLook, unitModel } from './models.js';
import { musterLook } from './muster-kits.js';

const roster = new Map(columns.map(column => [column.id, column]));
const ranks = new Map();
const dresses = new Map();

function sequence(column, level) {
  const key = column.id + '/' + level;
  if (ranks.has(key)) return ranks.get(key);
  const kits = kitsFor(column, level);
  const total = kits.reduce((sum, kit) => sum + kit.weight, 0);
  let period = 1;
  while (kits.some(kit => Math.abs(kit.weight * period / total - Math.round(kit.weight * period / total)) > 1e-7)) period++;
  const slots = Array.from({length:period}, (_, i) => i);
  const result = [];
  distribute(slots, kits).forEach((indices, n) => indices.forEach(i => { result[i] = kits[n]; }));
  ranks.set(key, result);
  return result;
}

export function personalSlot(name) {
  return Array.from(String(name ?? '')).reduce((hash, ch) => (Math.imul(31, hash) + ch.codePointAt(0)) >>> 0, 0);
}

export function fieldIssue(key, armour, shield, ordinal = 0, { north = false, xp = 0, donor = '', female = false } = {}) {
  let id = key;
  if (north && roster.has('north-' + key)) id = 'north-' + key;
  else if (north && key === 'magelord') id = 'north-mage';
  else if (north && key === 'lady') id = 'north-lord';
  else if (vetRank(xp) === 3 && roster.has('veteran-' + key)) id = 'veteran-' + key;
  let column = roster.get(id);
  if (!column || column.native) return null;
  const requested = column;
  const level = armour || TYPES[key]?.armour || (['lord','lady','hero'].includes(key) ? 'plate' : 'none');
  let choice = levelsFor(column).includes('issued') ? 'issued' : level;
  if (!levelsFor(column).includes(choice)) {
    if (['lord','lady','hero','mage','magelord','villager'].includes(key) || TYPES[key]?.engine) choice = levelsFor(column)[0];
    else column = roster.get(TYPES[key]?.mounted ? 'lightcav' : TYPES[key]?.range ? 'archer' : 'sword');
  }
  const rank = sequence(column, choice);
  const kit = rank[Math.max(0, ordinal) % rank.length];
  const who = TYPES[key]?.engine ? 'villager' : key;
  const wearing = {...kit, female: female || kit.female, shield: shield ?? kit.shield};
  if (column !== requested) wearing.weapon = requested.weapons[ordinal % requested.weapons.length];
  if (wearing.shield && wearing.shieldType === 'issued' && !kit.shield) wearing.shieldType = 'shield-c';
  const signature = [who, donor, wearing.outfit, wearing.helmet, wearing.weapon, wearing.shield, wearing.shieldType, wearing.trim, wearing.female, wearing.armour].join('|');
  if (!dresses.has(signature)) dresses.set(signature, {signature, key:who, donor, kit:wearing});
  return dresses.get(signature);
}

export function fieldModel(issue) {
  if (!issue) return null;
  const {key, donor, kit} = issue;
  const native = (donor && soldierLook(donor, kit)) || soldierLook(key, kit);
  return musterLook(key, kit, native, kit.female && key !== 'lady' ? unitModel('person_f_maiden') : null, true);
}
