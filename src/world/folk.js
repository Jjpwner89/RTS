// Villagers with names (specs/V2_8_NAMED_VILLAGERS.md). An ordinary villager has a name and a trade when clicked and
// nothing is saved for him: both come from the place and his slot (Town.addVillager). Nothing here draws from the
// world's random stream or a village's: every roll is a hash.
import { MEN, WOMEN_NAMES, SURNAMES, VASSAL_SURNAMES } from './people.js';
import { compass } from '../economy.js';

export const FOLK_T = {
  women: 0.5,        // share of ordinary villagers named as women
  perReg: 3,         // remembered men kept in a named regiment
  perPlace: 6,       // remembered people kept per home place
  max: 150,          // remembered records in the whole world
  deeds: 6,          // deeds kept on one record (the first always kept)
  cardDeeds: 4,      // deeds shown on the card
  namesOnLine: 3,    // names on a line before "and N more"
  lostAfter: 60,     // seconds a named regiment is unseen before its men went home with it, or are lost
  awayMax: 1200,     // seconds away with an unnamed regiment: the `marched` deed, and first to be forgotten
  pickRadius: 1.5,   // metres: how near a click must be to a villager
};

// ---- an ordinary villager: a name and a trade, nothing saved ----

const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
// A number in [0, 1) that is this slot's own, in this place, for purpose k (mulberry32 of a hash of the three).
export function slotHash(placeKey, slot, k) {
  let t = (strHash(`${placeKey}|${slot}|${k}`) + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const LAST = [...SURNAMES, ...VASSAL_SURNAMES];
// A name from three numbers in [0, 1): his sex, his first name, his surname. { name, sex }.
export function nameFrom(a, b, c) {
  const sex = a < FOLK_T.women ? 'f' : 'm', first = sex === 'f' ? WOMEN_NAMES : MEN;
  return { name: `${first[Math.floor(b * first.length)]} ${LAST[Math.floor(c * LAST.length)]}`, sex };
}
// The name of the villager in `slot` of the place `placeKey` (its id in a campaign, 'village' on town.html).
export const folkName = (placeKey, slot) => nameFrom(slotHash(placeKey, slot, 0), slotHash(placeKey, slot, 1), slotHash(placeKey, slot, 2));

// What each workplace makes of the people in it: the word, and where they are if it is worth saying.
export const TRADES = {
  storehouse: { noun: 'storekeeper' }, woodcutter: { noun: 'woodcutter' }, quarry: { noun: 'stonecutter' }, mine: { noun: 'miner' },
  hunter: { noun: 'hunter' }, farm: { noun: 'farmer', at: b => `at the ${compass(b)} field` }, flax: { noun: 'flax grower' },
  carpenter: { noun: 'carpenter' }, ropemaker: { noun: 'ropemaker' }, smelter: { noun: 'smelter' }, bowyer: { noun: 'bowyer' },
  weaponsmith: { noun: 'weaponsmith' }, armourer: { noun: 'armourer' }, tanner: { noun: 'tanner' }, mill: { noun: 'miller', at: () => 'at the mill' },
  bakery: { noun: 'baker' }, stable: { noun: 'stablehand' }, market: { noun: 'trader', at: () => 'at the market' },
};
const aN = word => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
const regWords = r => (r.called ? r.called.replace(/^The /, 'the ') : `the ${lower(r.name)}`);

// His trade as the card says it, worked out from what he is doing now. Never stored.
export function tradeOf(town, v) {
  const place = town.placeName || 'the village';
  if (v.state === 'soldier') return `under arms, with ${regWords(v.soldier.reg)}`;
  const job = v.job && TRADES[v.job.kind];
  if (v.state === 'shelter' || v.state === 'flee' || v.state === 'rebel' || v.folk) return `${aN(job ? job.noun : 'villager')} of ${place}`;
  if (v.task?.kind === 'haul' || v.state === 'haul') return 'a carter';
  if (v.state === 'build') return v.site ? `a builder, at the ${v.site.B.name.toLowerCase()}` : 'a builder';
  if (v.state === 'work' && v.job) return job ? `${aN(job.noun)}${job.at ? ` ${job.at(v.job)}` : ''}` : `works at the ${v.job.B.name.toLowerCase()}`;
  return 'a labourer, out of work';
}
