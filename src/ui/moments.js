// The moments a campaign marks with a card, each shown once, the first time it happens (creator, 2026-11-30: "your
// first spear, your first weapon is an achievement"; leather and veterans are not). One list: an entry is added here
// and nowhere else. campaign.js looks once a second (checkMoments) and puts the card up; w.moments (saved) holds the
// ones already had. Nothing marks a loss. The words are sober, one plain line.
//
// title(at): the card's heading. find(w): null until it has happened, then { text, and where "See them" goes: p (a
// place), reg (a regiment in it), army, or house }. had(w): had already when this campaign was opened (find, unless said).
import { FACTIONS } from '../world/world.js';
import { personOf, lordOf } from '../world/people.js';

// A painting for a card, shown when the file exists (assets/art/BRIEFS.md 10.6).
export const painting = key => `assets/art/moments/${key}.png`;

const WEAPONS = ['spears', 'swords', 'bows', 'crossbows', 'lances'];
// Your own villages (a vassal's is theirs).
const towns = w => w.pois.filter(p => p.owner === 0 && p.town && !p.town.hostile && !p.town.readOnly && !p.vassal);
const regs = t => t.battle.regs.filter(r => r.side === 0 && !r.gone && r.alive > 0 && !r.T.person);
const armies = w => w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon);
// The first regiment (in a village or in the field) that `yes` says is one: `unit` reads a unit on the map the same way.
function under(w, reg, unit, say) {
  for (const p of towns(w)) { const r = regs(p.town).find(reg); if (r) return { p, reg: r, text: say(r.alive, p.name) }; }
  for (const army of armies(w)) { const u = army.units.find(unit); if (u) return { army, text: say(u.count, army.name) }; }
  return null;
}
const made = (w, what, say) => { const p = towns(w).find(q => q.town.made?.[what]); return p ? { p, text: say(p) } : null; };
const stocked = (w, goods) => towns(w).some(p => goods.some(g => (p.town.stock[g] || 0) >= 1));

export const MOMENTS = {
  'first-arms': {
    title: () => 'Your first weapons',
    find: w => made(w, 'arms', p => `The first weapons made at ${p.name} are on the racks.`),
    had: w => stocked(w, WEAPONS) || !!under(w, r => r.levy && !r.T.militia, () => false, () => ''),
  },
  'first-guard': {
    title: () => 'Your household guard',
    find: w => under(w, r => r.T.key === 'household', u => u.key === 'household', (n, at) => `${n} men at ${at}, sworn to your door.`),
  },
  'first-company': {
    title: () => 'A hired company',
    // (arrived: standing in a village of yours, or an army of yours that is no longer on its way in: companies.js)
    find: w => {
      for (const c of w.companies || []) {
        if (c.employer !== 0) continue;
        const say = at => `${c.name[0].toUpperCase()}${c.name.slice(1)} have come in at ${at}. They serve while the gold lasts.`;
        const p = towns(w).find(q => regs(q.town).some(r => r.name === c.name));
        if (p) return { p, reg: regs(p.town).find(r => r.name === c.name), text: say(p.name) };
        const army = armies(w).find(a => !a.hired && a.units.some(u => u.name === c.name));
        if (army) return { army, text: say(army.at?.name || 'your lands') };
      }
      return null;
    },
  },
  'first-knights': {
    title: () => 'Your first knights',
    find: w => under(w, r => r.T.key === 'knight', u => u.key === 'knight', (n, at) => `${n} knights at ${at}, raised from your own veterans.`),
  },
  'first-plate': {
    title: () => 'Your first plate',
    find: w => made(w, 'plate', p => `The armourer at ${p.name} has finished the first suit.`),
    had: w => stocked(w, ['armour']) || !!under(w, r => r.armour === 'plate', u => u.armour === 'plate', () => ''),
  },
  'first-mage': {
    title: () => 'Your first mage',
    find: w => {
      const mage = w.firstMage?.[0], m = mage && personOf(w, mage.pid);
      if (!m) return null;
      const p = (w.mageNews && w.byId[w.mageNews.p]) || w.home;
      const [sub, pos, obj, self] = m.sex === 'f' ? ['she', 'her', 'her', 'herself'] : m.sex === 'm' ? ['he', 'his', 'him', 'himself'] : ['they', 'their', 'them', 'themselves'];
      return { p, text: `${m.name} walks out of the Academy at ${p.name} with a light between ${pos} hands.`,
        tip: `Take ${obj} into a host from the Muster. In battle ${sub} cast${sub === 'they' ? '' : 's'} by ${self}; R switches that off. To choose a spell, select ${obj} and use the spell bar.` };
    },
  },
  // A rival house on its knees by treaty: never a vassal you made of your own people, and not the whole realm
  // kneeling at the crowning.
  'house-sworn': {
    title: at => `${at.house.name} swears to you`,
    find: w => {
      const i = w.crowned ? -1 : (w.dip || []).findIndex((d, k) => k > 0 && d?.vassal && !FACTIONS[k]?.invader);
      return i > 0 ? { house: FACTIONS[i], text: `${lordOf(w, i)?.name || FACTIONS[i].lord} has bent the knee.` } : null;
    },
  },
  'first-storm': {
    title: at => `${at.p.name} is taken`,
    find: w => { const p = w.stormed && w.byId[w.stormed]; return p ? { p, text: 'The first walls you have taken by storm.' } : null; },
  },
  'house-broken': {
    title: at => `${at.name} is broken`,
    find: w => { const H = w.broke && FACTIONS[w.broke]; return H ? { name: H.name, text: `Nothing is left to it. ${H.lord} has fled the realm.` } : null; },
  },
  // The first host out of the north is done with, and it took nothing of yours.
  'gate-held': {
    title: () => 'The first wave is turned back',
    find: w => {
      const N = w.north;
      if (!N?.past?.some(x => x.wave === 1) || N.hosts.some(H => H.wave === 1) || N.took?.length || N.past.some(x => x.wave === 1 && x.how.startsWith('took'))) return null;
      return { text: 'The first host out of the north is gone, and the realm still stands.' };
    },
  },
};
