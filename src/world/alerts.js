// What needs you, worst first: one list on the map, after Stellaris's outliner. Each
// alert names a place or an army to look at. Worked out fresh from the world's state, so
// an alert goes away by itself when its trouble does.
//
// Levels: 5 a village of yours is being fought in or going hungry (with why: playtest, 2026-11-21), 4 enemies marching on you or a revolt,
// 3 hunger and pay, 2 grumbling, 1 good to know, 0 news (buildings finished in the last
// minute and a half; houses aren't news).
import { OPINION_T } from './opinion-table.js';
import { FACTIONS, headcount, seenAs, verb } from './world.js';
import { foodLeft } from './supply.js';
import { living, opinion } from './vassals.js';
import { plotOf } from './plots.js';
import { MAGE_NEWS } from './wyrd.js';
import { choiceWords } from './spellbook.js';
import { armyStep } from './march.js';
import { hostStatus } from './muster.js';
import { eyesOnYou } from './pounce.js';
import { listed } from './chores.js';
import { waveHosts } from './north.js';
import { hideouts, kingOf, kingHost, about as roughMen } from './outlaws.js';
import { pretenderHost } from './crown.js';
import { trialLine, trialHost } from './trial.js';

const mins = s => s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`;
// For the screen's short line (ui/campaignhud.js): when it bites, in a figure.
const soon = s => `${Math.max(1, Math.round(s / 60))} min`;

// Road distance still to go for an army.
function ahead(a) {
  let d = 0, x = a.x, z = a.z;
  for (const p of a.path) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
  return d;
}

// Needs you is for things that need the player. A line that only nags (hands without work, a
// building standing idle) is shown once: it can be dismissed, goes by itself after a while on
// screen, and the same cause does not bring it back for NAG.rest seconds (the scout, 2026-11-28:
// "12 of 12 without work" sat there for ten minutes). `w.quiet[cause] = { at, off }` is saved.
export const NAG = { show: 120, rest: 1200 };
const resting = (w, key) => {
  const q = w.quiet?.[key];
  if (!q || w.time - q.at >= NAG.rest) return false;
  return !!q.off || w.time - q.at >= NAG.show;
};
// The map has shown it: its time on screen starts.
export function nagShown(w, key) {
  const q = (w.quiet ||= {})[key];
  if (!q || w.time - q.at >= NAG.rest) w.quiet[key] = { at: w.time };
}
export function nagDismiss(w, key) { (w.quiet ||= {})[key] = { at: w.time, off: true }; }

export function alerts(w) {
  const out = [];
  const add = (level, text, at, icon, find, nag) => out.push({ level, text, at, icon, find, nag });
  // The line just added, for the screen: which tab it stands under (war, court or realm), its few words, when it
  // bites ('now', '2 min' or '') and what its button says. The whole sentence is its tooltip.
  const say = (cat, short, when = '', act = '') => Object.assign(out.at(-1), { cat, short, when, act });
  // The line just added is of a kind a rank may leave to others (chores.js).
  const kind = (k, town) => { if (!listed(w, k, town)) out.pop(); };

  for (const p of w.pois) {
    const t = p.town;
    if (p.owner !== 0 || !t) continue;
    if (t.underAttack) {
      const n = t.attackers.reduce((k, g) => k + g.regs.reduce((j, r) => j + (r.gone ? 0 : r.alive), 0), 0);
      add(5, `${p.name} is under attack${n ? ` by ${n} men` : ''}`, p, 'siege');
      say('war', `${p.name} is under attack`, 'now');
    }
    if (t.revolt) { add(4, `${p.name} is in revolt`, p, 'warning'); say('realm', `${p.name} is in revolt`, 'now'); }
    else if (t.misery > 30) { add(3, `${p.name} is close to revolt (mood ${Math.round(t.mood)})`, p, 'people'); say('realm', `${p.name} is close to revolt`, soon(Math.max(0, 120 - t.misery))); }
    if (t.starving) { const h = t.hungerWhy(); add(5, `${p.name} is going hungry: ${h.why}. ${h.fix[0].toUpperCase()}${h.fix.slice(1)}`, p, 'food'); say('realm', `${p.name} is going hungry`, 'now'); }
    else {
      // Food seen coming up short, early, with the cause and the fix (playtest round 3).
      const fo = t.foodOutlook();
      if (fo) { add(fo.level, `${p.name}: ${fo.text}. ${fo.fix[0].toUpperCase()}${fo.fix.slice(1)}`, p, 'food'); say('realm', `${p.name} is short of food${/^winter/.test(fo.text) ? ' for winter' : ''}`, soon(/^winter/.test(fo.text) ? (t.winterOutlook?.()?.inMin || fo.mins) * 60 : fo.mins * 60)); }
    }
    const wo = t.woodOutlook();
    if (wo) { add(3, `${p.name}: ${wo.text}. ${wo.fix[0].toUpperCase()}${wo.fix.slice(1)}`, p, 'warning'); say('realm', `Building is held up at ${p.name}`); kind('wood'); }
    const jo = !t.underAttack && !t.hostile && t.jobsOutlook();
    if (jo && !resting(w, `jobs:${p.id}`)) { add(2, `${p.name}: ${jo.text}`, p, 'pick', null, [`jobs:${p.id}`]); say('realm', `Hands with no work at ${p.name}`); kind('jobs', t); }
    const dry = t.buildings.filter(b => b.dry && b.state === 'active' && !resting(w, `dry:${p.id}:${b.id}`));
    if (dry.length) {
      // Click to go to the nearest deposit nobody is working, when there is one.
      const next = dry.map(b => t.nextDeposit(b)).filter(Boolean).sort((a, b) => a.m - b.m)[0];
      add(2, `${p.name}: ${dry.length > 1 ? `${dry.length} workplaces stand` : `the ${dry[0].B.name.toLowerCase()} stands`} idle, worked out${next ? `: the next deposit is ${next.m} m ${next.to} (click to look)` : `: ${dry.some(b => /^(rock|ore)$/.test(b.B.gather?.node)) ? 'no other deposit left; ' : ''}move or pull down`}`, p, 'warning', next && next.node, dry.map(b => `dry:${p.id}:${b.id}`));
      say('realm', `Worked out at ${p.name}`);
      kind('dry', t);
    }
  }

  // A house that has broken openly with you, in its wait (court.js breakWith, ties.js F1a).
  for (const H of Array.isArray(w.houses) ? w.houses : []) {
    const I = H.ai?.insulted;
    if (!H.index || I?.on !== 0 || H.alive === false || w.time >= I.at + OPINION_T.insultWait) continue;
    add(4, `${H.lord} has broken with you: ${mins(I.at + OPINION_T.insultWait - w.time)} before ${H.name} may march. A gift may mend it`, H.seat || null, 'warning');
    say('court', `${H.lord} has broken with you`, soon(I.at + OPINION_T.insultWait - w.time));
  }

  // Enemy columns you can see, marching on a place of yours.
  for (const a of w.armies) {
    // (the first winter's outlaws are announced as they set out, so they are listed from then, seen or not)
    if (a.gone || a.side === 0 || a.wagon || !(a.visible || a.outlaws) || a.retreating || a.wave || a.king || a.pretender) continue;   // (a northern wave, the outlaw king and a pretender have their own lines)
    const to = a.target;
    if (!to || to.owner !== 0) continue;
    const eta = ahead(a) / armyStep(w, a);
    const raid = a.mode === 'raid' || FACTIONS[a.side]?.bandit;
    // (the outlaws' number was said as they set out, so it is said here too)
    const S = a.outlaws ? { name: 'Outlaws', men: headcount(a.units) } : seenAs(a);
    add(4, `${S.name}${S.men ? ` (${S.men})` : ''} ${raid ? 'raiding toward' : 'marching on'} ${to.name}, ${mins(eta)} away`, a, raid ? 'raid' : 'invader');
    say('war', raid ? `Raid on ${to.name}` : `${S.name} marching on ${to.name}`, soon(eta));
  }

  // The outlaw king's host marching on a place of yours, from the day it sets out.
  const kh = kingHost(w), to = kh?.target;
  if (to?.owner === 0 && !kh.retreating) {
    add(4, `${kingOf(w).name}'s host (about ${roughMen(headcount(kh.units))}) is marching on ${to.name}, ${mins(ahead(kh) / armyStep(w, kh))} away`, kh, 'invader');
    say('war', `The outlaw king marches on ${to.name}`, soon(ahead(kh) / armyStep(w, kh)));
    out.at(-1).keep = true;
  }
  // A trial of arms waiting (trial.js): where, when and about how many.
  const trial = trialLine(w);
  if (trial && trialHost(w)) {
    add(4, `${trial.text}: ${trial.field.name}`, trialHost(w), 'invader');
    say('war', 'A trial of arms waits for you');
    out.at(-1).keep = true;
  }
  // The pretender's host, from the day they rise (crown.js).
  const ph = pretenderHost(w);
  if (ph) {
    add(4, `${ph.kingName}'s host (${headcount(ph.units)}) is marching on Kingsbridge, ${mins(ahead(ph) / armyStep(w, ph))} away`, ph, 'invader');
    say('war', `${ph.kingName} marches on Kingsbridge`, soon(ahead(ph) / armyStep(w, ph)));
    out.at(-1).keep = true;
  } else if (w.crownBid?.stand?.held && w.crown.owner === w.bandits) { add(4, `${w.crownBid.stand.name} holds Kingsbridge: take it back`, w.crown, 'invader'); say('war', 'Kingsbridge is taken from you'); }
  // A hideout preying on what is yours: said once, then rested like any nag (outlaws.js).
  for (const p of hideouts(w)) {
    if (p.lair || !p.preys || w.time - p.preys.at > 300 || resting(w, `outlaws:${p.id}`)) continue;
    add(3, `Outlaws from ${p.wood} are ${p.preys.doing}`, p, 'raid', null, [`outlaws:${p.id}`]);
    say('war', `Outlaws from ${p.wood} are abroad`);
  }

  // The north's waves, each with its target and its time (north.js).
  for (const x of waveHosts(w)) { add(x.to.owner === 0 || x.H.relief ? 4 : 3, x.text, x.army || x.to, 'invader'); say('war', `A northern host is coming to ${x.to.name}`); out.at(-1).keep = true; }

  // A host still gathering (specs/MUSTER.md): one line, not one a column.
  for (const H of w.hosts || []) {
    const S = hostStatus(w, H);
    if (S.coming && S.at) { add(1, `${H.name}: ${S.here} of ${S.here + S.coming} here, the rest in ${S.eta < 60 ? 'under a minute' : `about ${mins(S.eta)}`}`, S.at, 'crown'); say('war', `${H.name} is gathering`, soon(S.eta)); out.at(-1).keep = true; }
  }

  // A house's outriders at a place of yours: the time left to close the opening (pounce.js); and what the marshal saw of
  // borders, yours left alone or a neighbour's emptied.
  for (const { h, p, left } of eyesOnYou(w)) { add(4, `${h.short}'s outriders are counting the men at ${p.name}: ${mins(left)} to man it, bring an army back or pay them off`, p, 'invader'); say('war', `Scouts at ${p.name}`, `${soon(left)} to respond`); out.at(-1).keep = true; }
  for (const n of w.pounce?.news || []) if (n.until > w.time) { add(n.level, n.text, w.byId[n.at], 'watchtower'); say('war', `News of the border at ${w.byId[n.at]?.name || 'your edge'}`); }

  // Your own armies: storming, hungry.
  for (const p of w.pois) if (p.town?.hostile) { add(3, `Your men are storming ${p.name}`, p, 'castle'); say('war', `Storming ${p.name}`, 'now'); }
  for (const a of w.armies) {
    if (a.gone || a.side !== 0 || a.wagon) continue;
    const left = foodLeft(w, a);
    if (left <= 0) { add(4, `${a.name} ${verb(a.name, 'is', 'are')} starving: men are deserting`, a, 'food'); say('war', `${a.name} ${verb(a.name, 'is', 'are')} starving`, 'now'); }
    else if (left < 120) { add(3, `${a.name} ${verb(a.name, 'has', 'have')} food for ${mins(left)}`, a, 'food'); say('war', `${a.name} ${verb(a.name, 'is', 'are')} short of food`, soon(left)); }
  }

  for (const c of w.companies || []) {
    if (c.employer !== 0 || !c.unpaid) continue;
    add(c.grumbled ? 3 : 2, `${c.name[0].toUpperCase()}${c.name.slice(1)} are owed wages`, null, 'gold');
    say('realm', 'Wages are owed');
  }

  for (const v of living(w)) {
    const held = w.pois.find(p => p.vassal === v.id);
    if (v.landless) { add(1, `${v.name} waits at your court for land`, null, 'crown'); say('court', `${v.name} waits for land`); kind('court'); continue; }
    const foe = v.feud && w.vassals.find(o => o.id === v.feud);
    if (foe && v.id < foe.id) { add(2, `${v.name} and ${foe.name} are feuding`, held, 'crown'); say('court', `${v.name} and ${foe.name} are feuding`); kind('court'); }
    if (v.refusing) { add(3, `${v.name} refuses dues and men`, held, 'crown'); say('court', `${v.name} refuses dues and men`); }
    else if (opinion(w, v).total <= -10) { add(2, `${v.name} is resentful`, held, 'crown'); say('court', `${v.name} is resentful`); }
  }

  // Your own plot's clock (plots.js).
  const plot = plotOf(w);
  if (plot?.target) {
    add(1, `Your plot against ${plot.target.name} comes to a head in ${mins(plot.left)}`, null, 'chronicle');
    say('court', `Plot against ${plot.target.name}`, soon(plot.left));
    Object.assign(out.at(-1), { person: plot.target.pid, keep: true });
  }

  if (w.coalition?.members.length) { add(3, w.coalition.members.length > 1 ? `${w.coalition.members.length} houses are leagued against you: ${w.coalition.members.map(h => FACTIONS[h].short).join(', ')}` : `${FACTIONS[w.coalition.members[0]].name} is in arms against your claim`, null, 'invader'); say('war', w.coalition.members.length > 1 ? 'A league stands against you' : `${FACTIONS[w.coalition.members[0]].name} is in arms against you`); }
  if (w.faction?.members.length >= 2) { add(3, `${w.faction.members.length} vassals have formed a faction against you`, null, 'warning'); say('court', 'Your vassals have formed a faction'); }

  // Good to know: an army of yours standing idle away from home.
  for (const a of w.armies) {
    if (a.gone || a.side !== 0 || a.wagon || a.musterFor || a.parted || a.path.length || !a.at || a.at.owner === 0) continue;
    if (a.siege) { const p = w.byId[a.siege.p]; add(1, `${a.name} besieges ${a.at.name}${p?.siegeFood <= 0 ? ': it is starving' : ''}`, a, 'siege'); say('war', `${a.name} besieges ${a.at.name}`); continue; }
    add(1, `${a.name} ${verb(a.name, 'waits', 'wait')} for orders at ${a.at.name}`, a, 'map');
    say('war', `${a.name} ${verb(a.name, 'waits', 'wait')} at ${a.at.name}`);
  }

  // The first time any mage of yours has a spell to choose, one line that opens their page; never again after.
  const asked = w.spellAsked, picker = asked && !w.byPath && w.time - asked.at < MAGE_NEWS ? w.people.find(m => m.pid === asked.pid && m.alive && m.side === 0) : null;
  if (picker && choiceWords(w, picker)) { add(2, `${picker.name} can learn a new spell`, null, 'academy'); say('court', `${picker.name} can learn a new spell`); Object.assign(out.at(-1), { person: picker.pid, keep: true }); }
  // The first mage, for a while after he walks out (world/wyrd.js): the line opens the Muster.
  const N = w.mageNews, mage = N && w.time - N.at < MAGE_NEWS ? w.people.find(m => m.pid === N.pid && m.alive) : null;
  if (mage && w.byId[N.p]?.owner === 0) { add(2, `${mage.name} is ready at ${w.byId[N.p].name}`, w.byId[N.p], 'academy'); say('war', `${mage.name} is ready at ${w.byId[N.p].name}`); Object.assign(out.at(-1), { muster: true, keep: true }); }   // (kept: the seven worst never crowd it off)

  const fresh = new Map();
  for (const b of w.built || []) if (w.time - b.at < 90) (fresh.get(b.p) || fresh.set(b.p, []).get(b.p)).push(b);
  for (const [id, list] of fresh) {
    const p = w.byId[id];
    if (p?.owner === 0) { add(0, list.length > 1 ? `${list.length} buildings finished at ${p.name}` : `${list[0].name} finished at ${p.name}`, p, list.at(-1).icon); kind('built'); }
  }
  return out.sort((x, y) => y.level - x.level);
}
