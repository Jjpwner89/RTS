// The Houses door (the mock-ups' Houses): one line a house down the sheet; beside it, sizing the rival up: their numbers
// against yours, their people as faces that open each one's card, their places with the men in each, and one Actions
// button with the same dealings as the house's card on the map (diplomacy.js actions and act, warpanel.js peace terms).
// Mixed into RealmScreen (realmscreen.js).
import { FACTIONS, headcount } from '../world/world.js';
import { actions as dipActions, act as dipAct, strengthWords, houseOpinion, grudgeLines, houseFigures, envoyLine } from '../world/diplomacy.js';
import { termsFor } from '../world/peace.js';
import { proposeTerm, warView, duesLine } from '../warpanel.js';
import { warOf, warScore } from '../world/warbook.js';
import { opinionOf, familyMark } from '../world/opinion.js';
import { lordOf, familyOf, heirOf, married, personOf, relationTo } from '../world/people.js';
import { sheetLine } from '../world/lordsheet.js';
import { courtWord, tiedWith } from '../world/ties.js';
import { wardLine } from '../world/court.js';
import { houseClaimLine } from '../world/crown.js';
import { charterOf, charterText } from '../world/charters.js';
import { stageOf, STANCE } from '../world/rivals.js';
import { walledPlace, wallMaterial } from '../world/places.js';
import { seatPower, yourMen } from '../world/vassals.js';
import { unlocked } from '../ui/unlocks.js';
import { leads } from '../honoursheet.js';
import { aKind } from '../realmscreen.js';
import { ico, num, also, esc, fig, signed, plural, cap, minutes, face, houseFace, row, op, btn, h5, menuRow, menuHead, skillsRow, lordTraitTags, bigFace, tug, whys } from './parts.js';

const AMBITION = ['Settling its own lands', 'Reaching beyond its lands, and eyeing weak neighbours', 'Playing to win the realm'];
const plainText = html => String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// What a house is to you, in a few words.
function tieWords(w, h) {
  const d = w.dip[h.index];
  if (!h.alive) return 'broken';
  if (d.vassal) return 'sworn to you';
  if (married(w, h.index)) return d.allied ? 'married, allied' : 'married';
  if (d.allied) return 'allied';
  if (w.atWar(0, h.index)) return w.coalition?.members.includes(h.index) ? 'at war with you, in the coalition' : 'at war with you';
  return w.time < d.truceUntil && d.truceUntil < Infinity ? 'truce' : 'at peace';
}

// Their men as far as you know: what you can see, or last saw, in each place and on the road.
function knownMen(w, h) {
  const places = w.pois.reduce((n, p) => n + (p.owner === h && p.visible ? headcount(p.garrison || []) : p.known?.owner === h ? p.known.men || 0 : 0), 0);
  return places + w.armies.reduce((n, a) => n + (a.side === h && !a.gone && !a.wagon && (a.visible || w.sworn(h)) ? headcount(a.units) : 0), 0);
}

export const houses = {
  knownHouses() { const w = this.w; return FACTIONS.slice(1, w.bandits).filter(h => w.knows(h.index) || (w.atWar(0, h.index) && h.alive)); },

  sheet_houses(doors) {
    const w = this.w, list = this.knownHouses();
    if (!list.length) return this.down(doors, '<p class="sub">You have met no great house yet: explore to find their lands.</p>');
    if (this.house !== null && !list.some(h => h.index === this.house)) this.house = (list.find(h => h.alive && w.atWar(0, h.index)) || list[0]).index;
    const rows = list.map(h => {
      const o = houseOpinion(w, h.index), pay = duesLine(w, h.index);
      return row({ lead: houseFace(w, h.index, h.lord), title: esc(h.name), sub: esc(tieWords(w, h)), act: `house:${h.index}`, on: this.house === h.index, cls: h.alive ? '' : 'gone',
        end: h.alive ? op(o, o <= -10 ? 'neg' : o >= 10 ? 'pos' : 'dim', 'What they think of you') : '', tip: [strengthWords(w, h.index) && `Their strength: ${strengthWords(w, h.index)}`, pay].filter(Boolean).join('. ') });
    }).join('');
    const envoy = seatPower(w, 'envoy');
    const note = `<p class="sub" title="${envoy ? `Your envoy makes every house think ${envoy} better of you` : 'An envoy on your council would make every house think better of you'}">Your strength ${fig(w.strength(0))}</p>`;
    const unmet = FACTIONS.slice(1, w.bandits).filter(h => h.alive && !list.includes(h)).length;
    const beside = this.house === null || this.house === undefined ? '' : this.houseCard(FACTIONS[this.house]);
    return this.down(doors, `${rows}${unmet ? `<p class="sub" title="Explore to find their lands">${plural(unmet, 'more house')} not yet met</p>` : ''}${note}`, beside, 400);
  },

  houseCard(h) {
    const w = this.w, i = h.index, d = w.dip[i], L = lordOf(w, i), war = h.alive && w.atWar(0, i), f = houseFigures(w, h);
    const men = knownMen(w, i), o = houseOpinion(w, i);
    const figures = `<div class="nums">${num('shields', fig(men), '', `Their men, as far as you know${f.strength ? `. Their strength: ${f.strength}` : ''}`)}${num('castle', f.places, '', 'Their places')}${num('gold', fig(f.gold), this.gain(this.rate(s => s.purses[`h${i}`])), 'Their gold and what it gains a minute, as far as you know')}</div>`;
    const sheet = h.alive && L && unlocked(w, 'lordsheets');
    const skills = sheet ? skillsRow(w, L) : '', traits = sheet ? lordTraitTags(w, L) : '';
    const tree = L && leads(w, L) ? btn(`honours:${L.pid}`, 'Skill tree') : '';
    const head = `<div class="cardhead">${bigFace(w, L, L ? ` data-act="who:${L.pid}" title="${esc(L.name)}"` : '')}<div class="grow"><h4>${esc(h.name)}</h4><p class="sub">${esc(h.lord)} · the ${esc(h.trait)}</p>${figures}${skills || tree ? `<div class="skillline">${skills}${tree}</div>` : ''}${traits ? `<div class="tags">${traits}</div>` : ''}</div>${btn('shut-house', 'Close', { cls: 'close' })}</div>`;
    if (!h.alive) return `${head}<p class="sub">Broken.</p>`;
    // What they think of you, how things stand, whom they stand with and against.
    const R = war ? warOf(w, 0, i) : null;
    const state = war ? `<div class="opline" data-act="warfold" title="War score ${signed(Math.round(warScore(w, 0, i)))}. Click for the war"><b class="bad">At war</b> <small>${R ? minutes(w.time - R.since) : ''} ${this.folds.has('war') ? '▴' : '▾'}</small></div>`
      : `<div class="opline still"><b>${cap(tieWords(w, h))}</b>${w.time < d.truceUntil && d.truceUntil < Infinity ? ` <small>${minutes(d.truceUntil - w.time)}</small>` : ''}</div>`;
    const tied = kind => (L ? tiedWith(w, L, kind).map(t => personOf(w, t.a === L.pid ? t.b : t.a)).filter(q => q?.alive) : []);
    const faces = (title, list) => (list.length ? `<div class="faces"><small class="sub">${title}</small><div>${list.map(q => face(w, q, q === lordOf(w, 0) ? 'You' : q.name, ` data-act="who:${q.pid}"`)).join('')}</div></div>` : '');
    const second = `<div class="second"><div class="opline" data-act="why" title="Why they think so">${op(o, o < 0 ? 'neg big' : 'pos big')} <small>of you ${this.why ? '▴' : '▾'}</small></div>${state}${faces('Friends', tied('friend'))}${faces('Rivals', tied('rival'))}</div>`;
    const why = this.why && L ? `<div class="whybox">${whys(opinionOf(w, L, lordOf(w, 0)).why)}</div>` : '';
    const A = this.armyFigures();
    const mine = A.all > A.own ? `${fig(A.own)}${also(fig(A.all))}` : fig(A.own);
    const balance = `<div class="balance" title="Your men, and with all you could call, against theirs as far as you know. ${esc(f.strength ? `Their strength: ${f.strength}` : '')}"><small class="sub">You <span class="num">${mine}</span></small>${tug(A.all, men)}<small class="sub">${fig(men)} them</small></div>`;
    const fight = war && this.folds.has('war') ? warView(w, i) : '';
    const owed = duesLine(w, i) ? `<p class="sub">${esc(duesLine(w, i))}</p>` : '';
    // Their house, as faces: each opens that one's card.
    const heir = heirOf(w, i), mark = familyMark(w, i);
    const kin = [L, heir, ...familyOf(w, i).filter(p => p !== L && p !== heir)].filter(p => p?.alive);
    const house = kin.length ? `${h5('Their house')}<div class="kinrow">${kin.map(p => face(w, p, [p.name, p === L ? 'their lord' : `${relationTo(w, p, L)}${p === heir ? ', the heir' : ''}`, mark(p)].filter(Boolean).join(', '), ` data-act="who:${p.pid}"`)).join('')}</div>` : '';
    // Their places that you know of, with the men in each.
    const known = w.pois.filter(p => (p.visible && p.owner === i) || (!p.visible && p.seen && p.known?.owner === i)).sort((a, b) => (b === h.seat) - (a === h.seat));
    const shown = this.folds.has(`places:${i}`) ? known : known.slice(0, 5);
    const places = shown.map(p => {
      const walls = walledPlace(p) ? `${wallMaterial(p) === 'stone' ? 'stone' : 'timber'} walls` : '', n = p.visible ? headcount(p.garrison || []) : p.known?.men;
      const what = [p === h.seat ? 'their seat' : aKind(p), walls].filter(Boolean).join(' · ');
      return `<div class="sline" data-act="map:${p.id}" title="${p.visible ? 'In sight now' : 'As last seen'}. Click to see it on the map"><b>${esc(p.name)}</b> <span class="sub">${what}</span><span class="num end">${ico('shields')}<b>${n ?? '?'}</b></span></div>`;
    }).join('');
    const unseen = f.places - known.length;
    const placeList = `${h5('Their places')}${places}${known.length > 5 ? `<button class="more" data-act="fold:places:${i}">${this.folds.has(`places:${i}`) ? 'Fewer' : `and ${known.length - 5} more`}</button>` : ''}${unseen > 0 ? `<p class="sub">${plural(unseen, 'place')} you have not seen</p>` : ''}${!known.length && unseen <= 0 ? '<p class="sub">None.</p>' : ''}`;
    // The rest of what is said of them, behind one line.
    const lines = [houseClaimLine(w, i), sheetLine(w, i) && unlocked(w, 'lordsheets') ? sheetLine(w, i) : '', courtWord(w, i), wardLine(w, i), envoyLine(w, i),
      charterOf(w, i).length ? `Rules as ${charterOf(w, i).map(C => `${C.name} (${charterText(C.key)})`).join(', ')}` : '',
      grudgeLines(w, h).length ? `Holds against you: ${grudgeLines(w, h).slice(0, 2).map(l => l[0].toLowerCase() + l.slice(1)).join('; ')}.` : '',
      `${AMBITION[stageOf(h)]} · ${h.short} ${STANCE[h.ai?.stance] || STANCE.build}`].map(plainText).filter(Boolean);
    const said = `<button class="more" data-act="fold:said">What is said of them ${this.folds.has('said') ? '▴' : '▾'}</button>${this.folds.has('said') ? lines.map(t => `<p class="sub">${esc(t)}</p>`).join('') : ''}`;
    const sworn = w.sworn(i) ? this.swornActs(h) : '';
    const key = `deal:${i}`;
    const menu = `<div class="has-menu actions"><button class="btn${this.menu === key ? ' on' : ''}" data-act="menu:${key}">Actions ${this.menu === key ? '▴' : '▾'}</button>${this.menu === key ? `<div class="menu">${this.houseRows(h)}</div>` : ''}</div>`;
    return `${head}${second}${why}${balance}${fight}${owed}${house}${placeList}${said}${sworn}${menu}`;
  },

  // The house's dealings, the same list and the same call as its card on the map; at war, the terms of a peace first.
  houseRows(h) {
    const w = this.w, i = h.index, out = [];
    if (w.atWar(0, i)) {
      out.push(menuHead('Terms of peace'));
      for (const r of termsFor(w, i)) {
        const k = r.term.place ? `${r.term.kind}:${r.term.place}` : r.term.kind;
        out.push(menuRow(`term:${i}:${k}`, esc(r.label), { why: r.ok ? '' : r.why, tip: r.ok ? (r.term.kind === 'buy' ? 'You pay; they take it' : 'They would take it now') : '' }));
      }
    }
    for (const a of dipActions(w, i)) {
      const m = a.label.match(/^(.*?)\s*\(([^()]*gold)\)$/), words = m ? m[1] : a.label;
      // (who would be wed to whom is said on hover: the line stays a line)
      const [short, who] = a.id.startsWith('marry') ? words.split(/: (.*)/) : [words];
      out.push(menuRow(`dip:${i}:${a.id}`, esc(short), { extra: m ? esc(m[2]) : '', why: a.ok ? '' : a.why, tip: who ? cap(who) : '', cls: a.warn ? 'warn' : '' }));
      // More than one match to be had: each possible pair is a line of its own.
      if (a.choose) {
        out.push(menuRow('fold:choose', `Choose who ${this.folds.has('choose') ? '▴' : '▾'}`));
        if (this.folds.has('choose')) for (const c of a.choose) out.push(menuRow(`dip:${i}:${c.id}`, esc(cap(c.words))));
      }
    }
    return out.join('');
  },

  housesClick(act, a) {
    const w = this.w, [id] = a, rest = a.slice(1).join(':'), done = () => { this.update(true); return true; };
    if (act === 'shut-house') { this.house = null; this.menu = null; return done(); }
    if (act === 'warfold') { this.fold('war'); return done(); }
    if (act === 'dip') {
      if (rest === 'host') { this.hide(); this.hooks.muster({ sworn: +id }); return true; }
      const r = dipAct(w, +id, rest);
      // (breaking with them asks twice: the list stays for the second press)
      if (rest !== 'break') this.menu = null;
      if (r?.text) this.hooks.flash?.(r.text, r.ok);
      return done();
    }
    if (act === 'term') {
      const r = proposeTerm(w, +id, rest);
      this.menu = null;
      if (r.text) this.hooks.flash?.(r.text, r.ok);
      return done();
    }
    return false;
  },
};
