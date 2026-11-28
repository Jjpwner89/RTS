// A war as you see it (specs/WARS.md): the terms of a peace you can put to a house, drawn
// the same wherever it shows (the house's panel on the map, Realm > Houses).
import { termsFor, offerTerms, settleLine } from './world/peace.js';
import { warOf, warScore } from './world/warbook.js';
import { FACTIONS } from './world/world.js';

const termKey = t => (t.place ? `${t.kind}:${t.place}` : t.kind);

// The peace list: a button a term, with whether they would take it now, and why not.
export function peaceList(w, h) {
  return `<div class="terms"><h4>Terms of peace</h4>${termsFor(w, h).map(r => `<button data-term="${termKey(r.term)}" class="wide" ${r.ok ? '' : 'disabled'}>${r.label}<small>${r.ok ? (r.term.kind === 'buy' ? 'You pay; they take it' : 'They would take it now') : r.why}</small></button>`).join('')}</div>`;
}
// What the list says, to know when to draw it again.
export const peaceKey = (w, h) => termsFor(w, h).map(r => `${termKey(r.term)}${r.label}${r.ok}${r.why}`).join();

// A click on one of them: { ok, text }.
export function proposeTerm(w, h, key) {
  const [kind, place] = key.split(':');
  return offerTerms(w, 0, h, place ? { kind, place } : { kind });
}

// ---- the war itself ----

const signed = n => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const tone = n => (n > 0 ? 'good' : n < 0 ? 'bad' : '');
// One line of the record, as you see it: what happened, and what it did to your score.
export function entryWords(e) {
  const mine = e.by === 0, at = e.place || 'the field', near = e.place ? ` near ${e.place}` : '';
  const [yours, theirs] = {
    took: [`${at} taken`, `${at} lost`],
    seat: [`Their seat ${at} taken`, `Your seat ${at} lost`],
    host: [`Their great host beaten${near}`, `Your great host beaten${near}`],
    field: [`Fight won${near}`, `Fight lost${near}`],
    repulsed: [`Their assault on ${at} thrown back`, `Your assault on ${at} thrown back`],
    raidDriven: [`Their raid on ${at} driven off`, `Your raid on ${at} driven off`],
    raidPlunder: [`Your raid on ${at} plundered`, `Their raid on ${at} plundered`],
    siege: [`Your siege of ${at}`, `Their siege of ${at}`],
    captain: ['Their captain taken', 'Your captain taken'],
    lord: ['Their lord taken', 'You were taken'],
  }[e.what] || [e.what, e.what];
  return { text: mine ? yours : theirs, points: signed(mine ? e.delta : -e.delta), good: mine };
}

// The score as a tug-of-war in the two houses' colours.
export function warBar(w, h) {
  const score = Math.round(warScore(w, 0, h)), share = (score + 100) / 2;
  return `<div class="warbar" title="War score ${signed(score)}: from −100 (${FACTIONS[h].name} has won) to +100 (you have)"><i style="width:${share}%;background:${FACTIONS[0].color}"></i><i style="width:${100 - share}%;background:${FACTIONS[h].color}"></i><u></u></div>`;
}

// What either of you still owes the other by the terms of a peace.
export function duesLine(w, h) {
  return (w.dues || []).filter(d => (d.payer === 0 && d.to === h) || (d.payer === h && d.to === 0))
    .map(d => `${d.payer === 0 ? 'You still owe them' : 'They still owe you'} ${d.left} gold, ${Math.min(d.each, d.left)} a minute.`).join(' ');
}

// The war with house h: the bar, its last lines and what they would settle for now.
export function warView(w, h, lines = 4) {
  const R = warOf(w, 0, h);
  if (!R) return '';
  const score = Math.round(warScore(w, 0, h)), last = R.entries.slice(-lines).reverse();
  return `<div class="war">${warBar(w, h)}
    <div class="warnum"><span>You</span><b class="${tone(score)}">${signed(score)}</b><span>${FACTIONS[h].short}</span></div>
    ${last.length ? `<ul>${last.map(e => { const x = entryWords(e); return `<li><span>${x.text}</span><b class="${x.good ? 'good' : 'bad'}">${x.points}</b></li>`; }).join('')}</ul>` : '<p class="note">No blow struck yet.</p>'}
    <p class="settle">${settleLine(w, h)}</p></div>`;
}

// A small bar for each of your wars, beside the realm panel's list of houses.
export function warChips(w) {
  return FACTIONS.filter(H => H.index && H.alive && warOf(w, 0, H.index)).map(H => {
    const score = Math.round(warScore(w, 0, H.index));
    return `<div class="h pick warchip" data-house="${H.index}" title="Your war with ${H.name}: open it"><span>War: ${H.short}</span>${warBar(w, H.index)}<b class="${tone(score)}">${signed(score)}</b></div>`;
  }).join('');
}
