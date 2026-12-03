// A mage's page (the mock-ups' Mage; specs/V3_5_SPELL_TREES.md rules 11 and 13): the paths of their school side by
// side, what is held, what can be learned, casts toward the next form, and shaping a spell in a small window with the
// three ways and the exact change each makes. One click learns a spell; one picks a form. The rules are
// world/spellbook.js; nothing here decides anything.
import { TREES, FORMS, MAGIC_SET, spellNumbers } from './spells.js';
import { owed, learnable, whyNotLearn, learnSpell, upgradeSpell, formOf, formWords, readyFor, readyList, castsOf, castsNeeded, pathNext, mayLearn, teachAll, toggleByPath } from './world/spellbook.js';
import { personOf } from './world/people.js';
import { mageWord, mageLevel, MADE_FOR_GOOD } from './world/mages.js';
import { faceOf } from './world/realm.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = s => s[0].toUpperCase() + s.slice(1);
const nameOf = k => spellNumbers(MAGIC_SET.live, k).name;
const numbers = (k, form) => spellNumbers(form ? { ...MAGIC_SET.live, form } : MAGIC_SET.live, k);
const n1 = v => +v.toFixed(v >= 10 ? 0 : 1);

// What a spell does, in figures: [field, how it is said]. A multiplier is said as a percentage.
const MAIN = [
  ['dmg', v => `${n1(v)} damage`], ['dps', v => `${n1(v)} damage a second`], ['tick', v => `${n1(v)} burn a second`], ['heal', v => (v < 1 ? `heals ${n1(v)} a second` : `heals ${n1(v)} a man`)],
  ['cut', v => `${Math.round((1 - v) * 100)}% less harm`], ['blow', v => `takes ${Math.round(v * 100)}% of their nerve`], ['harm', v => `+${Math.round((v - 1) * 100)}% harm to them`],
  ['hits', v => `+${Math.round((v - 1) * 100)}% blows`], ['fast', v => `+${Math.round((v - 1) * 100)}% pace`], ['weak', v => `their blows −${Math.round((1 - v) * 100)}%`],
  ['hp', v => `${n1(v)} strength of wall`], ['drain', v => `drains ${n1(v)} nerve a second`], ['wallDmg', v => `${n1(v)} to walls`], ['jumps', v => `leaps ${v} times`],
  ['men', v => (v === 1 ? '1 man' : `${v} men`)], ['loss', v => `each death costs ×${n1(v)}`],
];
const SIZE = [['area', v => `${n1(v)} m ring`], ['length', v => `${n1(v)} m long`], ['lasts', v => `for ${n1(v)} s`]];
const figures = S => {
  const main = MAIN.filter(([f]) => S[f]).slice(0, 2).map(([f, say]) => say(S[f]));
  const size = SIZE.filter(([f]) => S[f]).slice(0, 1).map(([f, say]) => say(S[f]));
  return [...main, ...size, `${Math.round(S.mana)} mana`].join(' · ');
};
export { tip as spellTip };
const tip = (p, k) => {
  const S = numbers(k, formOf(p, k)), n = castsOf(p, k);
  return `${S.desc}. ${Math.round(S.mana)} mana, every ${+S.cd.toFixed(1)} s${S.range ? `, range ${Math.round(S.range)} m` : ''}.${p.magic.spells.includes(k) ? ` Cast ${n} ${n === 1 ? 'time' : 'times'}.` : ''}`;
};

// Whether a form may be chosen for a spell now: ready, or ahead of time where your realm has already chosen another.
const shapeable = (w, p, k) => p.magic.spells.includes(k) && k !== 'bolt' && !formOf(p, k) && (readyFor(p, k) || (!p.magic.ahead?.includes(k) && !!w.realmForms?.[0]?.[k]));

function node(screen, w, p, k) {
  const S = numbers(k, formOf(p, k)), mine = p.magic.spells.includes(k), why = mine ? '' : whyNotLearn(p, k);
  if (mine) {
    const form = formOf(p, k), ahead = !form && p.magic.ahead?.includes(k) ? p.magic.forms[k] : null, realm = w.realmForms?.[0]?.[k];
    let under = '';
    if (!form && readyFor(p, k)) under = `<button class="pill" data-act="shape:${k}">Upgrade</button>`;
    else if (!form && k !== 'bolt') {
      const need = castsNeeded(k), done = Math.min(need, castsOf(p, k));
      under = `<div class="casts"><div class="track"><i style="width:${Math.round(done / need * 100)}%"></i></div><small>${ahead ? `${FORMS[ahead].name} at ${need} casts` : `${done} of ${need} casts`}</small></div>${shapeable(w, p, k) ? `<button class="pill" data-act="shape:${k}" title="${esc(`Your realm’s is ${FORMS[realm].name}. Choose another, taking hold when ready`)}">Upgrade</button>` : ''}`;
    }
    return `<div class="node have" title="${esc(tip(p, k))}"><b>${esc(S.name)}${form ? ` · ${FORMS[form].name}` : ''}</b><small>${figures(S)}</small>${under}</div>`;
  }
  if (!why && owed(p)) return `<div class="node next" data-act="learn:${p.pid}:${k}" title="${esc(`Click to learn it. ${tip(p, k)}`)}"><b>${esc(S.name)}</b><small>${figures(S)}</small></div>`;
  return `<div class="node shut" title="${esc(`${why || 'At a level to come'}. ${tip(p, k)}`)}"><b>${esc(S.name)}</b><small>${figures(S)}</small></div>`;
}

// The small window: three ways to shape a spell, with the exact change each makes.
function shaping(w, p, k) {
  if (!k || !shapeable(w, p, k)) return '';
  const plain = numbers(k), ready = readyFor(p, k);
  const pct = (a, b) => `${a >= b ? '+' : '−'}${Math.abs(Math.round((a / b - 1) * 100))}%`;
  const main = MAIN.find(([f]) => plain[f]);
  const way = f => {
    const S = numbers(k, f), changes = [];
    if (main && S[main[0]] !== plain[main[0]]) changes.push(`${main[1](plain[main[0]])} becomes ${main[1](S[main[0]])}`);
    for (const [field, say] of SIZE) if (plain[field] && S[field] !== plain[field]) changes.push(`${say(plain[field])} becomes ${say(S[field])}`);
    if (S.wide === 'spread' && S.spread) changes.push(`and those within ${S.spread} m`);
    if (S.cd !== plain.cd) changes.push(`ready in ${n1(S.cd)} s, was ${n1(plain.cd)} s`);
    const sums = [];
    if (main && S[main[0]] !== plain[main[0]] && !['cut', 'weak'].includes(main[0])) sums.push(`${pct(S[main[0]], plain[main[0]])} strength`);
    if (S.cd !== plain.cd) sums.push(`${pct(S.cd, plain.cd)} wait`);
    if (Math.round(S.mana) !== Math.round(plain.mana)) sums.push(`${pct(S.mana, plain.mana)} mana`);
    return `<button class="node next" data-act="form:${p.pid}:${k}:${f}" title="${esc(formWords(k, f))}"><b>${FORMS[f].name}</b>${changes.map(t => `<small>${esc(t)}</small>`).join('')}<small class="sum">${sums.join(', ')}</small></button>`;
  };
  return `<div class="panel pop"><div class="scroll"><div class="phead"><h4>Upgrade ${esc(nameOf(k))}</h4><button class="btn sm close" data-act="shape">Not now</button></div>
    <p class="sub">One of three, for good${ready ? '' : ': it takes hold when the casts are done'}.</p><div class="three">${['potent', 'wide', 'swift'].map(way).join('')}</div></div></div>`;
}

export function magePage(screen, pid) {
  const w = screen.w, p = personOf(w, pid);
  if (!p?.magic || p.side !== 0 || !p.alive || p.hold || p.magic.north) { screen.page = null; return ''; }
  const school = p.magic.school || 'mage', plain = school === 'mage', n = owed(p), can = learnable(p).length;
  const branches = plain ? [['Basics', ['mend', 'firebolt', 'wither']]] : Object.entries(TREES[school]).map(([branch, list]) => [cap(branch), list]);
  const choose = plain ? 0 : Math.min(n, can), up = readyList(p).length, next = !plain && pathNext(p);
  const sub = [cap(mageWord(p)), `level ${mageLevel(p)}`, choose ? `${choose} ${choose === 1 ? 'spell' : 'spells'} to choose` : '', up ? `${up} to upgrade` : '', plain && n ? `${n} to wait for a school` : ''].filter(Boolean).join(' · ');
  // One pick for everyone waiting: offered for a few seconds after you teach one.
  let teach = '';
  const T = screen.taught;
  if (T && T.pid === p.pid && performance.now() - T.at < 10000) {
    const others = mayLearn(w, 0, T.k).length;
    if (others) teach = `<button class="btn sm" data-act="teach:${T.k}">Teach ${esc(nameOf(T.k))} to the ${others} other ${school}${others === 1 ? '' : 's'} who may learn it</button>`;
  }
  const columns = branches.map(([label, list]) => `<div class="branch"><h4>${label}</h4>${list.map(k => (plain ? `<div class="node ${p.magic.spells.includes(k) ? 'have' : 'shut'}" title="${esc(tip(p, k))}"><b>${esc(nameOf(k))}</b><small>${figures(numbers(k))}</small></div>` : node(screen, w, p, k))).join('')}</div>`).join('');
  const side = plain ? `<div class="schooling">${screen.schoolBlock(p)}</div>` : '';
  return `<div class="panel page mage"><div class="scroll"><div class="pagehead"><span class="portrait"><span class="face">${faceOf(p, w)}</span></span><div class="grow"><h4 title="${esc(MADE_FOR_GOOD)}">${esc(p.name)}</h4><p class="sub"${next ? ` title="${esc(`The school’s path would take ${nameOf(next)} next`)}"` : ''}>${sub}</p>${plain ? '' : screen.schoolBlock(p)}</div>${teach}<button class="btn sm${w.byPath ? ' on' : ''}" data-act="bypath" title="On: every spell and upgrade your mages are owed is chosen at once by each school’s path, and every later one as it comes. Off: they wait for you. Nothing already chosen is undone.">Choose by the path</button><button class="btn" data-act="back-page" title="Back (Esc)">Back</button></div>
    <div class="branches">${columns}${side}</div></div></div>${shaping(w, p, screen.shaping)}`;
}

// The page's clicks; true if the act was one of them.
export function mageClick(screen, act, [a, b, c]) {
  const w = screen.w;
  if (act === 'shape') { screen.shaping = a || null; return true; }
  if (act === 'bypath') { toggleByPath(w); return true; }
  if (act === 'learn') {
    const r = learnSpell(w, +a, b);
    if (r.ok) screen.taught = { pid: +a, k: b, at: performance.now() };
    screen.say(r.ok ? { ok: true, text: `Learned ${nameOf(b)}.` } : { ok: false, text: r.why });
  } else if (act === 'form') {
    const r = upgradeSpell(w, +a, b, c);
    screen.shaping = null;
    screen.say(r.ok ? { ok: true, text: r.ahead ? `${nameOf(b)} will be ${FORMS[c].name} when it is ready.` : `${nameOf(b)} is ${FORMS[c].name} now.` } : { ok: false, text: r.why });
  } else if (act === 'teach') {
    const n = teachAll(w, 0, a);
    screen.taught = null;
    screen.say({ ok: !!n, text: n ? `${n} learned ${nameOf(a)}.` : 'Nobody was waiting for it.' });
  } else return false;
  return true;
}
