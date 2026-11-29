// The Spells block on a mage's page (specs/V3_5_SPELL_TREES.md rules 11 and 13): the tree of his school, what he knows
// and in what form, what is open to learn, and what is ready to upgrade. One click learns a spell; one picks a form.
// The rules are world/spellbook.js; nothing here decides anything.
import { TREES, FORMS, MAGIC_SET, spellNumbers } from './spells.js';
import { owed, learnable, whyNotLearn, learnSpell, upgradeSpell, formOf, formWords, readyFor, castsOf, castsNeeded, pathNext, mayLearn, teachAll } from './world/spellbook.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = s => s[0].toUpperCase() + s.slice(1);
const nameOf = k => spellNumbers(MAGIC_SET.live, k).name;
const numbers = (k, form) => spellNumbers(form ? { ...MAGIC_SET.live, form } : MAGIC_SET.live, k);
const tip = (p, k) => {
  const S = numbers(k, formOf(p, k)), n = castsOf(p, k);
  return `${S.desc}. ${Math.round(S.mana)} mana, every ${+S.cd.toFixed(1)} s${S.range ? `, range ${Math.round(S.range)} m` : ''}.${p.magic.spells.includes(k) ? ` Cast ${n} ${n === 1 ? 'time' : 'times'}.` : ''}`;
};
const formButtons = (p, k, how) => `<span class="spellforms">${['potent', 'wide', 'swift'].map(f => `<button data-act="form:${p.pid}:${k}:${f}" title="${esc(`${formWords(k, f)}. For good${how}`)}">${FORMS[f].name}</button>`).join('')}</span>`;

function cell(w, p, k) {
  const S = numbers(k), mine = p.magic.spells.includes(k);
  if (mine) {
    const form = formOf(p, k), ahead = !form && p.magic.ahead?.includes(k) ? p.magic.forms[k] : null, realm = w.realmForms?.[0]?.[k];
    let under = '';
    if (!form && readyFor(p, k)) under = formButtons(p, k, '');
    else if (!form) under = `<small>${ahead ? `${FORMS[ahead].name} when ready · ` : ''}${castsOf(p, k)} of ${castsNeeded(k)} casts</small>${!ahead && realm ? `<small>Your realm’s is ${FORMS[realm].name}. Choose another:</small>${formButtons(p, k, ', taking hold when ready')}` : ''}`;
    return `<div class="sc known" style="--c:${S.color}" title="${esc(tip(p, k))}"><b>${esc(S.name)}${form ? ` · ${FORMS[form].name}` : ''}</b>${under}</div>`;
  }
  const why = whyNotLearn(p, k);
  if (!why && owed(p)) return `<button class="sc open" data-act="learn:${p.pid}:${k}" title="${esc(`Learn it. ${tip(p, k)}`)}"><b>${esc(S.name)}</b><small>✦ Learn</small></button>`;
  return `<div class="sc locked" title="${esc(`${why || 'At a level to come'}. ${tip(p, k)}`)}"><b>${esc(S.name)}</b></div>`;
}

export function spellBlock(w, p, screen) {
  if (!p.magic || p.side !== 0 || !p.alive || p.hold || p.magic.north) return '';
  const school = p.magic.school || 'mage', plain = school === 'mage', n = owed(p);
  const rows = plain ? [['Basics', ['mend', 'firebolt', 'wither']]] : Object.entries(TREES[school]).map(([branch, list]) => [cap(branch), list]);
  const next = !plain && pathNext(p), can = learnable(p).length;
  const head = plain ? (n ? `<p class="note">${n} ${n === 1 ? 'spell' : 'spells'} will wait for their school.</p>` : '')
    : n && can ? `<p class="spellowed">✦ ${Math.min(n, can)} ${Math.min(n, can) === 1 ? 'spell' : 'spells'} to choose${next ? ` <small title="What the school’s path would take. Click it in the tree to take it">Path: ${esc(nameOf(next))}</small>` : ''}</p>` : '';
  // One pick for everyone waiting: offered for a few seconds after you teach one.
  let teach = '';
  const T = screen?.taught;
  if (T && T.pid === p.pid && performance.now() - T.at < 10000) {
    const others = mayLearn(w, 0, T.k).length;
    if (others) teach = `<button data-act="teach:${T.k}" class="wide">Teach ${esc(nameOf(T.k))} to the ${others} other ${school}${others === 1 ? '' : 's'} who may learn it</button>`;
  }
  return `<h4>Spells</h4>${head}<div class="spellgrid">${rows.map(([label, list]) => `<small>${label}</small>${list.map(k => cell(w, p, k)).join('')}${'<span></span>'.repeat(3 - list.length)}`).join('')}</div>${teach}`;
}

export function spellClick(w, screen, act, a, b, c) {
  if (act === 'learn') {
    const r = learnSpell(w, +a, b);
    if (r.ok) screen.taught = { pid: +a, k: b, at: performance.now() };
    screen.say(r.ok ? { ok: true, text: `Learned ${nameOf(b)}.` } : { ok: false, text: r.why });
  } else if (act === 'form') {
    const r = upgradeSpell(w, +a, b, c);
    screen.say(r.ok ? { ok: true, text: r.ahead ? `${nameOf(b)} will be ${FORMS[c].name} when it is ready.` : `${nameOf(b)} is ${FORMS[c].name} now.` } : { ok: false, text: r.why });
  } else if (act === 'teach') {
    const n = teachAll(w, 0, a);
    screen.taught = null;
    screen.say({ ok: !!n, text: n ? `${n} learned ${nameOf(a)}.` : 'Nobody was waiting for it.' });
  }
}
