// A war as you see it (specs/WARS.md): the terms of a peace you can put to a house, drawn
// the same wherever it shows (the house's panel on the map, Realm > Houses).
import { termsFor, offerTerms } from './world/peace.js';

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
