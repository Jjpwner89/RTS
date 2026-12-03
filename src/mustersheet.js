// The Muster's two faces (specs/MUSTER.md): the sheet that raises a host, one button, and the
// host's card on a place's card and an army's on the map (how it stands, March the host, send
// its ban home, disband it). The rules are in world/muster.js.
import { hostStatus, hostsAt, hostsIn, marchPlan, marchHost, disbandHost, guardDefault, hostById,
  musterPlan, musterRows, musterHost, defaultPicks, gathers, standing, swornIn, riderRows, defaultRiders, bestCaptain, tickHostRider, hostArmy, commanderToBe, onTheRoad, leftKey } from './world/muster.js';
import { midName } from './world/names.js';
import { ride, ridesLine, ridersOfArmy } from './world/captains.js';
import { waitingAt, mageWord } from './world/mages.js';
import { choiceWords } from './world/spellbook.js';
import { SCHOOLS, studiesAt } from './world/schools.js';
import { BUILDINGS } from './economy.js';
import { lordOf, personOf } from './world/people.js';
import { faceOf } from './world/realm.js';
import { sendBanHome, yourLevies, musterPlace, banServe, ARRIERE } from './world/arriere.js';
import { capWhy, capMore, FACTIONS } from './world/world.js';
import { ico } from './icons.js';
import { openHonours } from './honoursheet.js';

const num = n => Math.round(n).toLocaleString('en-GB');
const mins = s => (s < 60 ? 'under a minute' : `about ${Math.round(s / 60)} min`);
const CALLED = ['villages', 'vassals', 'sworn', 'ban', 'armies'];   // (the groups under "Called in")
const GARRISONS = [[0, 'nobody'], [20, 'the guard'], [50, '50 men'], [100, '100 men']];
const chosen = new Map();     // host id → the garrison you chose to leave
let sure = null;              // the Disband button asked for once

// The one line that says how a host stands.
export function hostLine(w, H) {
  const S = hostStatus(w, H), at = S.at?.name || 'its muster';
  const parts = S.coming ? [`${num(S.here)} of ${num(S.here + S.coming)} at ${at}, the rest in ${mins(S.eta)}`] : S.here ? [`${num(S.here)} men at ${at}`] : [];
  for (const [p, n] of S.awayAt) parts.push(`${num(n)} wait at ${p.name}`);
  for (const [p, n] of S.heldAt) parts.push(`${num(n)} wait outside ${p.name}: no road round it`);
  const moving = S.away - [...S.awayAt.values()].reduce((a, b) => a + b, 0);
  if (moving > 0) parts.push(`${num(moving)} on the march`);
  if (onTheRoad(w, H)) parts.push(onTheRoad(w, H));
  return parts.join(' · ');
}

// (those on the road have not started their time yet: arriere.js)
const banLine = (S, serve) => (S.ban ? `${num(S.ban)} of them are the arrière-ban: ${S.banLeft === Infinity ? `they serve ${Math.round(serve / 60)} minutes from the march` : S.banLeft > 0 ? `home in ${Math.max(1, Math.ceil(S.banLeft / 60))} min` : 'going home'}` : '');

// Who rides with a host: those on its list, and whoever has joined its army in the field besides.
function hostPids(w, H) {
  const army = hostArmy(w, H.id), me = lordOf(w, 0)?.pid;
  const all = [...new Set([...(army?.riders || []), ...(H.riders || [])])].filter(pid => !(H.lordWaits && pid === me));
  return all;
}

// The cards for the selected place or army, as HTML ('' with no host there).
export function hostCards(w, it) {
  if (!it || it.house) return '';
  const place = !it.units;
  let hosts = place ? hostsAt(w, it) : it.side === 0 ? hostsIn(w, it) : [];
  if (place && it.owner === 0) hosts = [...new Set([...hosts, ...(w.hosts || []).filter(H => H.at === it.id)])];
  return hosts.map(H => {
    const S = hostStatus(w, H), ban = banLine(S, banServe(w, 0));
    let march = '';
    if (place) {
      const leave = chosen.get(H.id) ?? guardDefault(H), M = marchPlan(w, H, it, leave);
      if (M.men || M.stay) {   // (with nobody here yet there is nothing to march)
        const label = S.coming ? `March with the ${num(M.men)} here; the rest follow` : H.marched ? `March the host on (${num(M.men)})` : `March the host (${num(M.men)})`;
        const over = M.men > w.armyCap ? ` ${num(M.men - w.armyCap)} stay: one army of yours holds ${num(w.armyCap)}.` : '';
        march = (it.town ? `<div class="leave"><span>Leave as garrison</span>${GARRISONS.map(([n, t]) => `<button data-host="leave:${H.id}:${n}" class="${n === leave ? 'on' : ''}">${t}</button>`).join('')}</div>${M.stay ? `<p class="note">${num(M.stay)} men stay at ${it.name}.</p>` : ''}` : '')
          + `<button data-host="march:${H.id}" class="wide" ${M.ok ? '' : 'disabled'} title="${M.ok ? `Every regiment of the host here leaves as one army.${over}` : M.why}">${ico('battle')} ${label}</button>`;
      }
    }
    const asked = sure === H.id;
    const rides = ridesLine(w, hostPids(w, H), { waits: H.lordWaits ? w.lordAt()?.name || 'where you are' : null });
    return `<div class="hostcard"><h4>${ico('crown', '#8d3b16')} ${H.name}</h4><p class="status">${hostLine(w, H)}</p>${rides ? `<p class="note">${rides}</p>` : ''}<button data-host="riders:${H.id}" class="wide" title="Tick who rides with this host, or send them home">${ico('crown')} Who rides…</button>${ban ? `<p class="note">${ban}</p>` : ''}${swornIn(w, H.id).map(x => `<p class="note">${num(x.men)} of them march under the banner of ${x.house.name}.</p>`).join('')}`
      + (!place && it.musterFor === H.id ? '<p class="note">On its way to join. Order it elsewhere and it leaves the muster.</p>' : '')
      + march
      + (S.ban ? `<button data-host="ban:${H.id}" class="wide" title="They go home now, and their places rest before they answer again">${ico('spears')} Send the ban home</button>` : '')
      + `<button data-host="disband:${H.id}" class="wide${asked ? ' warn' : ''}" title="Levies go back to their villages as villagers, vassals' men to their lords, the ban home; knights and hired men stay soldiers, and armies you gathered stay armies">${asked ? 'Yes, disband the host' : 'Disband the host'}</button></div>`;
  }).join('');
}

// A click on a host card. Returns { army } (the host marched: select it), { flash, good } or nothing.
export function hostClick(w, data, it) {
  const [act, id, arg] = data.split(':'), H = hostById(w, +id);
  if (!H) return { flash: 'That host is gone.' };
  if (act !== 'disband') sure = null;
  if (act === 'riders') return { muster: { host: H.id } };
  if (act === 'leave') { chosen.set(H.id, +arg); return {}; }
  if (act === 'march' && it && !it.units) {
    const army = marchHost(w, H.id, it, chosen.get(H.id));
    chosen.delete(H.id);
    return army ? { army } : { flash: 'None of the host can march from here now.' };
  }
  if (act === 'ban') {
    const S = hostStatus(w, H), theirs = yourLevies(w).filter(u => u.hostId === H.id);
    sendBanHome(w, [...S.banFrom].map(p => w.byId[p]).filter(Boolean), theirs);
    return {};
  }
  if (act === 'disband') {
    if (sure !== H.id) { sure = H.id; return {}; }
    sure = null;
    const r = disbandHost(w, H.id);
    return r.ok ? {} : { flash: r.why };
  }
  return {};
}

// ---- the sheet ----
// The approved mock-up's Muster: who comes in two columns (here and the mages; whom you call in, and who leads), a
// greyed row saying why on hover, the roads they will take lit on the map, and one line for what it adds up to.

const esc = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const arrives = r => (r.eta ? `${r.eta < 60 ? 'under a minute' : `${Math.round(r.eta / 60)} min`} by road` : '');
const upper = t => (t ? t[0].toUpperCase() + t.slice(1) : '');
// The places a host may gather at: yours, and not being fought over.
export const musterPlaces = w => w.pois.filter(p => p.owner === 0 && p.kind !== 'camp' && !p.town?.hostile && !p.town?.underAttack && !p.town?.revolt);

// One row: a tick, who, a line under, and how many. `key` ties the tick to the plan; `off`: why it may not be ticked.
const tickRow = ({ key, on, some = false, off = '', name, sub = '', men = null, extra = '', tip = '' }) =>
  `<div class="prow${on && !off ? ' on' : ''}${off ? ' off' : ''}"${off || tip ? ` title="${esc(off || tip)}"` : ''}><label><input type="checkbox" class="tick" data-row="${key}"${on && !off ? ' checked' : ''}${some ? ' data-some' : ''}${off ? ' disabled' : ''}>`
  + `<span><b>${esc(name)}</b>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span></label>${extra}${men === null ? '' : `<span class="num men">${ico('shields')}<b>${num(men)}</b></span>`}</div>`;
const small = (act, text, tip = '') => `<button class="btn sm" data-act="${act}"${tip ? ` title="${esc(tip)}"` : ''}>${text}</button>`;
const colHead = (words, acts = '', tip = '') => `<div class="colhead"${tip ? ` title="${esc(tip)}"` : ''}><h4>${words}</h4>${acts}</div>`;

export class MusterSheet {
  // hooks: done(place, result) after a call, flash(text).
  constructor(world, hooks) {
    this.w = world;
    this.hooks = hooks;
    this.dest = null;
    this.picks = new Set();
    this.only = null;          // a vassal asked for from the Realm screen
    this.lit = [];
    this.at = 0;
    MusterSheet.shown = this;  // the one sheet, for checks()
    this.el = document.createElement('aside');
    this.el.id = 'muster';
    this.el.className = 'panel kit crd';
    this.el.hidden = true;
    document.body.appendChild(this.el);
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('change', e => this.change(e));
    // Never redrawn under a pressed button, or the press would land on a replaced one.
    this.el.addEventListener('pointerdown', () => { this.pressed = true; });
    addEventListener('pointerup', () => { this.pressed = false; });
  }

  get open() { return !this.el.hidden; }
  // Opens for `dest` (a place of yours; else the muster place as the arrière-ban picks it);
  // `vassal` or `sworn` (a house): only their share ticked. `army` or `host` (an id): only who rides with it, each tick
  // applying at once.
  show({ dest = null, vassal = null, sworn = null, army = null, host = null } = {}) {
    this.only = vassal ? `vas:${vassal}` : sworn ? `sw:${sworn}` : null;
    this.army = army;
    this.host = host;
    this.choosing = this.leading = this.banOpen = false;
    if (!army && host === null) this.setDest(dest && musterPlaces(this.w).includes(dest) ? dest : musterPlace(this.w));
    this.el.hidden = false;
    this.html = null;
    this.update(true);
    this.el.querySelector('.body').scrollTop = 0;
  }
  hide() { this.el.hidden = true; }
  setDest(p) {
    this.dest = p;
    const rows = musterRows(this.w, p);
    const H = musterPlan(this.w, p, new Set()).host;
    this.picks = this.only ? new Set([...rows.filter(r => r.ok && r.key === this.only).map(r => r.key), ...defaultRiders(this.w, H, p)]) : defaultPicks(rows, this.w, H, p);
  }

  // The rows in front of you.
  rows() {
    if (this.army) return riderRows(this.w, { army: this.army });
    if (this.host !== null && this.host !== undefined) return riderRows(this.w, { host: hostById(this.w, this.host) });
    return musterRows(this.w, this.dest);
  }
  // The roads to light on the map while the sheet is open: from each place that comes to where it gathers (as drawn).
  roads() { return this.open && !this.army && (this.host === null || this.host === undefined) ? this.lit : []; }
  // A rider's row ticked or cleared.
  tickRider(key, on) {
    const w = this.w, pid = +key.slice(2), p = personOf(w, pid);
    if (!p) return;
    if (this.army) {
      const r = ride(w, this.army, pid, on);
      this.hooks.flash(r.ok ? r.text : r.why, r.ok);
      return;
    }
    const H = this.host !== null && this.host !== undefined ? hostById(w, this.host) : null;
    if (H) return tickHostRider(w, H, pid, on);
    if (on) this.picks.add(key); else this.picks.delete(key);
    // The command is never left empty while a captain stands idle: clearing the last one ticks the next best.
    if (!on && p.kind === 'captain' && ![...this.picks].some(k => k.startsWith('r:') && personOf(w, +k.slice(2))?.kind === 'captain')) {
      const next = bestCaptain(w, new Set([key, ...this.picks]));
      if (next) this.picks.add(`r:${next.pid}`);
    }
  }

  change(e) {
    const key = e.target.dataset.row, on = e.target.checked;
    if (!key) return;
    if (key === 'mages') { for (const r of this.rows().filter(r => r.group === 'riders' && r.here)) this.tickRider(r.key, on); }
    else if (key.startsWith('mages:')) { const k = key.slice(6); for (const r of this.rows().filter(r => r.group === 'riders' && r.away && `${r.away.id}:${r.person.magic.school}` === k)) this.tickRider(r.key, on); }
    else if (key.startsWith('r:')) this.tickRider(key, on);
    else if (key.startsWith('no:')) { if (on) this.picks.delete(key); else this.picks.add(key); if (on) this.picks.add(e.target.dataset.of); }
    else if (key === 'ban') { for (const r of this.rows().filter(r => r.group === 'ban' && r.ok)) if (on) this.picks.add(r.key); else this.picks.delete(r.key); }
    else if (on) this.picks.add(key); else this.picks.delete(key);
    e.target.blur?.();
    this.update(true);
  }

  click(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const [act, arg] = b.dataset.act.split(/:(.*)/);
    const w = this.w;
    if (act === 'honours') return openHonours(w, +arg);
    if (act === 'close') return this.hide();
    if (act === 'places') this.choosing = !this.choosing;
    if (act === 'dest') { this.setDest(w.byId[arg]); this.choosing = false; }
    if (act === 'lead') this.leading = !this.leading;
    if (act === 'banopen') this.banOpen = !this.banOpen;
    if (act === 'mages') { if (arg === 'all') { for (const r of this.rows().filter(r => r.group === 'riders' && (r.here || r.away))) this.tickRider(r.key, true); } else this.magesOpen = !this.magesOpen; }
    if (act === 'all' || act === 'none') {
      const rows = this.rows();
      if (arg === 'riders') {
        const riders = rows.filter(r => r.group === 'riders');
        // (Clear leaves the commander)
        const cmd = act === 'none' ? riders.filter(r => r.person.kind === 'captain' && (r.on || this.picks.has(r.key))).sort((a, b) => b.person.xp - a.person.xp)[0] : null;
        // ("Tick all" never takes a mage from another host)
        for (const r of riders) if (r.ok && r !== cmd && !(act === 'all' && r.person.kind === 'mage' && r.move)) this.tickRider(r.key, act === 'all');
      } else for (const r of rows.filter(r => CALLED.includes(r.group))) if (act === 'all' && r.ok) this.picks.add(r.key); else this.picks.delete(r.key);
    }
    if (act === 'home') {
      const places = arg === 'all' ? musterRows(w, this.dest).filter(r => r.group === 'ban' && r.out).map(r => r.place) : [w.byId[arg]];
      sendBanHome(w, places);
    }
    if (act === 'call') {
      const dest = this.dest, r = musterHost(w, dest, this.picks);
      if (!r.ok) this.hooks.flash(r.why);
      else { this.hide(); return this.hooks.done?.(dest, r); }
    }
    this.update(true);
  }

  update(now = false) {
    if (!this.open) return;
    const t = performance.now();
    if (!now && (t - this.at < 1000 || this.pressed)) return;
    this.at = t;
    const w = this.w;
    if (this.army?.gone || this.host !== null && this.host !== undefined && !hostById(w, this.host)) return this.hide();
    if (!this.army && (this.host === null || this.host === undefined) && !musterPlaces(w).includes(this.dest)) {
      const next = musterPlace(w);
      if (!musterPlaces(w).includes(next)) { this.hooks.flash('No place of yours can gather a host just now.'); return this.hide(); }
      this.setDest(next);
    }
    const html = this.draw();
    if (html === this.html) return;
    this.html = html;
    const top = this.el.querySelector('.body')?.scrollTop || 0;
    this.el.innerHTML = html;
    for (const el of this.el.querySelectorAll('input[data-some]')) el.indeterminate = true;   // (some ticked, not all)
    this.el.querySelector('.body').scrollTop = top;
  }

  // With no captain ticked: who will be named to command, a remembered man of a named regiment by name (world/folk.js).
  toBeNamed() {
    const m = this.dest ? commanderToBe(this.w, this.dest, this.picks) : null;
    return m ? `${m.name} of ${midName(m.reg)} will be named to command` : 'A new captain will be named to command';
  }

  // A rider's row. `picked`: is this row ticked.
  riderRow(r, picked) {
    const can = r.ok && !(r.needs && !r.on && !this.picks.has(r.needs));
    const off = !r.ok ? r.why : !can ? 'Tick their men to bring them' : '';
    return tickRow({ key: r.key, on: picked(r), off, name: r.name, sub: [r.note, r.move].filter(Boolean).join(' · ') });
  }

  // The mages: a row each; past three they are one line, one tick for every free one waiting here, and it unfolds.
  mageRows(rows, picked) {
    const mages = rows.filter(r => r.person.kind === 'mage');
    if (mages.length <= 3) return mages.map(r => this.riderRow(r, picked)).join('');
    // The line's tick is the free mages waiting at this place, and only them: those waiting elsewhere come with "Take
    // all" or a tick a place, and one riding with another host is never touched by the line.
    const here = mages.filter(r => r.here), away = mages.filter(r => r.away), on = mages.filter(r => r.ok && picked(r)), where = new Map();
    for (const r of on) { const at = waitingAt(this.w, r.person)?.name || (r.person.walking ? 'the road' : 'the field'); where.set(at, (where.get(at) || 0) + 1); }
    const places = [...where].map(([at, n]) => (at === this.dest?.name ? `${n} here` : at === 'the road' ? `${n} on the road` : `${n} at ${at}`)).join(', ');
    const waits = away.filter(r => !picked(r)), schooled = waits.every(r => studiesAt(this.w, r.person, r.away)), others = mages.filter(r => r.ok && r.move && !picked(r)).length;
    const ticked = here.filter(picked).length, choose = mages.filter(r => choiceWords(this.w, r.person)).length;
    const sub = [where.size ? places : '', waits.length ? `${waits.length} ${waits.length === 1 ? 'waits' : 'wait'} ${schooled ? (waits.length === 1 ? 'at their school' : 'at their schools') : 'elsewhere'}` : '',
      others ? `${others} with another host` : '', choose ? `✦ ${choose} have spells to choose` : ''].filter(Boolean).join(' · ');
    const acts = `${waits.length ? small('mages:all', 'Take all', 'Every free mage of yours rides, those waiting elsewhere too (never one riding with another host)') : ''}${small('mages', this.magesOpen ? '▾' : '▸', this.magesOpen ? 'Fold them into one line' : 'Show each mage and their tick')}`;
    let out = tickRow({ key: 'mages', on: here.length > 0 && ticked === here.length, some: ticked > 0 && ticked < here.length, name: `Mages: ${on.length} ride`, sub, extra: acts,
      tip: here.length ? `Tick or clear the ${here.length === 1 ? 'free mage' : `${here.length} free mages`} waiting here` : on.length ? 'They come from elsewhere: untick them a place at a time (▸)' : 'None of your free mages waits here' });
    if (!this.magesOpen) return out;
    out += mages.filter(r => !r.away).map(r => this.riderRow(r, picked)).join('');
    const at = new Map();
    // (one line a place and school: "Observatory, Ashford: 6 wizards")
    for (const r of away) { const k = `${r.away.id}:${r.person.magic.school}`; at.set(k, [...(at.get(k) || []), r]); }
    for (const [k, list] of at) {
      const q = list[0].away, m = list[0].person, word = studiesAt(this.w, m, q) ? `${BUILDINGS[SCHOOLS[m.magic.school].building].name}, ` : '';
      out += tickRow({ key: `mages:${k}`, on: list.every(picked), name: `${word}${q.name}: ${list.length} ${list.length === 1 ? mageWord(m) : `${mageWord(m)}s`}`, sub: list.map(r => r.name).join(' · ') });
    }
    return out;
  }

  // Who leads: the lord if they ride, else the best captain ticked; "Change" opens everyone who may ride.
  leadRows(rows, picked) {
    const people = rows.filter(r => r.person.kind !== 'mage');
    if (!people.length && !this.dest) return '';
    const on = people.filter(picked), me = lordOf(this.w, 0);
    const lead = on.find(r => r.person === me) || on.filter(r => r.person.kind === 'captain').sort((a, b) => b.person.xp - a.person.xp)[0];
    const also = on.filter(r => r !== lead).map(r => r.name);
    const title = lead ? lead.name : this.army ? 'Nobody' : this.toBeNamed();
    const line = [lead?.note, also.length ? `with ${also.join(', ')}` : ''].filter(Boolean).join(' · ');
    const head = `<div class="prow on lead"${lead ? ` title="Gained: the men near them fight better and hold longer, and they win battles and levels beside them. Risked: if the host is beaten they may be taken, hurt and home for a while, or killed"` : ''}>`
      + `<span class="face-sm">${lead ? faceOf(lead.person, this.w) : ico('crown')}</span><span class="who"><b>${esc(title)}</b>${line ? `<span class="sub">${esc(line)}</span>` : ''}</span>`
      + `${people.length ? small('lead', this.leading ? 'Done' : 'Change', 'Who rides with this host') : ''}</div>`;
    return head + (this.leading ? `<div class="unfold">${people.length > 1 ? `<div class="acts">${small('all:riders', 'All')}${small('none:riders', 'None')}</div>` : ''}${people.map(r => this.riderRow(r, picked)).join('')}</div>` : '');
  }

  // The arrière-ban as one line, which unfolds to each place: ready, out or resting, and "Send home".
  banRows(rows) {
    if (!rows.length) return '';
    const ready = rows.filter(r => r.ok), ticked = ready.filter(r => this.picks.has(r.key));
    const sum = (list, f) => list.reduce((n, r) => n + (r[f] || 0), 0), of = ticked.length ? ticked : ready;
    const eta = Math.max(0, ...of.map(r => r.eta)), outs = rows.filter(r => r.out);
    let html = tickRow({ key: 'ban', on: ready.length > 0 && ticked.length === ready.length, some: ticked.length > 0 && ticked.length < ready.length,
      off: ready.length ? '' : rows[0].why, name: 'The ban', men: ready.length ? sum(of, 'men') : null,
      sub: ready.length ? `${num(sum(of, 'men'))} armed${eta >= 30 ? ` · gathers in ${mins(eta)} min` : ''} · ${num(sum(of, 'gold'))} gold` : 'none ready',
      tip: `The countryside's spearmen, beyond your village people. A man serves ${Math.round(banServe(this.w, 0) / 60)} minutes from the march; then that place rests ${ARRIERE.rest / 60}`,
      extra: small('banopen', this.banOpen ? '▾' : '▸', 'Place by place') });
    if (!this.banOpen) return html;
    html += `<div class="unfold">${outs.length ? `<div class="acts">${small('home:all', 'Send all home')}</div>` : ''}${rows.map(r => tickRow({ key: r.key, on: this.picks.has(r.key), off: r.ok ? '' : r.why, name: r.name, men: r.men,
      sub: r.state === 'ready' && r.ok ? [arrives(r) || 'at once', `${num(r.gold)} gold`, `${num(r.food)} food a minute`].join(' · ') : r.why,
      extra: r.out ? small(`home:${r.place.id}`, 'Send home', `Your ${num(r.out)} men of its countryside go home now, and it rests ${ARRIERE.rest / 60} minutes before it answers again`) : '' })).join('')}</div>`;
    return html;
  }

  // Only who rides: with an army, or with a host already standing.
  drawRiders() {
    const w = this.w, rows = this.rows(), H = this.army ? null : hostById(w, this.host);
    const name = (this.army ? this.army.name : H.name).replace(/^The /, 'the ');
    const line = this.army ? ridesLine(w, ridersOfArmy(w, this.army).map(p => p.pid), { waits: this.army.lordWaits ? w.lordAt()?.name : null })
      : ridesLine(w, hostPids(w, H), { waits: H.lordWaits ? w.lordAt()?.name : null });
    const picked = r => r.on, people = rows.filter(r => r.person.kind !== 'mage'), mages = rows.filter(r => r.person.kind === 'mage');
    return `<div class="mhead"><h4>Who rides with ${esc(name)}</h4>${small('close', 'Close', 'Close (Esc)')}</div>
      <div class="body"><div class="cols"><div class="col">${colHead('To ride', people.length > 1 ? `<span class="acts">${small('all:riders', 'All')}${small('none:riders', 'None')}</span>` : '')}${people.map(r => this.riderRow(r, picked)).join('')}</div>
      <div class="col">${mages.length ? colHead('Mages') + this.mageRows(rows, picked) : ''}</div></div></div>
      <footer class="send"><span class="sub">${line ? esc(line) : 'Nobody rides with it'}</span></footer>`;
  }

  draw() {
    if (this.army || this.host !== null && this.host !== undefined) return this.drawRiders();
    const w = this.w, P = musterPlan(w, this.dest, this.picks), H = P.host, D = this.dest;
    this.lit = P.picked.filter(r => r.group !== 'riders').flatMap(r => (r.going || [r]).map(g => [g.place || g.p, g.to])).filter(([from, to]) => from && to && from !== to);
    const picked = r => this.picks.has(r.key), riders = P.rows.filter(r => r.group === 'riders');
    const of = g => P.rows.filter(r => r.group === g).sort((a, b) => (b.place === D) - (a.place === D) || a.eta - b.eta);

    // Here: what stands under arms at the muster.
    const here = of('here')[0];
    const kinds = new Map();
    if (here) for (const r of standing(D)) kinds.set(r.T.name.toLowerCase(), (kinds.get(r.T.name.toLowerCase()) || 0) + r.alive);
    // Under a place, each of its regiments with its own tick (the creator: "pick which regiments muster").
    const regRows = r => (r.ok && r.regs ? r.regs.map(g => `<div class="prow preg${picked(r) && g.on ? ' on' : ''}"><label><input type="checkbox" class="tick" data-row="${leftKey(r.place, g.rid)}" data-of="${r.key}"${picked(r) && g.on ? ' checked' : ''}>`
      + `<span><b>${esc(g.name)}</b><span class="sub">${esc([g.kind, g.service].filter(Boolean).join(' · '))}</span></span></label><span class="num men">${ico('shields')}<b>${num(g.men)}</b></span></div>`).join('') : '');
    const some = r => !!r.regs && r.regs.some(g => !g.on);
    const hereRow = here ? tickRow({ key: here.key, on: picked(here), some: picked(here) && some(here), off: here.ok ? '' : here.why, name: 'Its garrison and levies', sub: [...kinds].map(([k, n]) => `${k} ${n}`).join(' · '), men: here.men }) + regRows(here)
      : '<p class="sub">Nobody under arms here</p>';
    const mages = riders.filter(r => r.person.kind === 'mage');

    // Called in: your villages' spare men, your vassals, your sworn houses, your armies, and the ban as one line.
    const called = [
      // (what each keeps back, and how it comes, wait on hover; a muster elsewhere than asked is said on the row)
      ...of('villages').map(r => tickRow({ key: r.key, on: picked(r), some: picked(r) && some(r), off: r.ok ? '' : r.why, name: r.name, men: r.men, sub: arrives(r) || 'at once', tip: upper(r.note) }) + regRows(r)),
      ...of('vassals').map(r => tickRow({ key: r.key, on: picked(r), off: r.ok ? '' : r.why, name: r.name, men: r.men, sub: ['your vassal', arrives(r)].filter(Boolean).join(' · '), tip: upper(r.note) })),
      ...of('sworn').map(r => tickRow({ key: r.key, on: picked(r), off: r.ok ? '' : r.why, name: r.name, men: r.men, sub: ['sworn house', arrives(r)].filter(Boolean).join(' · '),
        tip: `${r.note ? `${upper(r.note)}. ` : ''}Half the men of each of their places, under their own banner. They serve a term from the march, then go home; the house rests ${ARRIERE.rest / 60} minutes` })),
      ...(gathers(w) ? of('armies').map(r => tickRow({ key: r.key, on: picked(r), off: r.ok ? '' : r.why, name: r.name, men: r.men, sub: ['your army', arrives(r), r.note].filter(Boolean).join(' · '),
        tip: 'It stays an army if the host is disbanded' })) : []),
    ];
    const ban = this.banRows(of('ban'));
    const calls = P.rows.filter(r => CALLED.includes(r.group)).length;

    const places = this.choosing ? `<div class="places">${musterPlaces(w).sort((a, b) => a.name.localeCompare(b.name)).map(p => `<button class="btn sm${p === D ? ' on' : ''}" data-act="dest:${p.id}">${esc(p.name)}</button>`).join('')}</div>` : '';

    // What it adds up to. The food: how long the stores where they gather will feed them.
    const stored = D?.town ? D.town.free('food') + D.town.free('bread') : D?.eco?.stock ? (D.eco.stock.food || 0) + (D.eco.stock.bread || 0) : null;
    const fed = stored !== null && P.food ? stored / P.food : Infinity;
    const hungry = P.picked.length > 0 && fed < P.eta / 60 + 5;
    const stage = [...new Set(P.picked.filter(r => r.to && r.to !== D).map(r => r.to.name))];
    const sofar = H && P.total > P.men ? ` (${num(P.total - P.men)} of them the host's already)` : '';
    const foot = `<span class="num${P.over ? ' bad' : ''}" data-f="total" title="${num(P.total)} of ${num(P.cap)} men in the host${esc(sofar)}">${ico('shields')}<b>${num(P.total)}</b></span>`
      + `<span class="num" data-f="gold" title="${num(P.gold)} gold to call them (you have ${num(Math.floor(FACTIONS[0].gold))})">${ico('gold')}<b>${num(P.gold)}</b></span>`
      + (Number.isFinite(fed) ? `<span class="num${hungry ? ' bad' : ''}" data-f="food" title="${esc(`${D.name}'s stores will feed this host about ${fed < 1 ? 'under a minute' : `${Math.floor(fed)} min`}; it eats ${num(P.food)} food a minute.${hungry ? ' Levies with nothing to eat go home hungry.' : ''}`)}">${ico('food')}<b>${fed < 1 ? '&lt;1' : Math.floor(fed)} min</b></span>` : '')
      + (P.picked.length ? `<span class="sub">${P.eta >= 30 ? `all gathered in ${P.eta < 60 ? 'under a minute' : `${Math.round(P.eta / 60)} min`}` : 'all gathered at once'}</span>` : '')
      + (P.over ? `<span class="tag neg" title="${esc(`${capWhy(w.rank, capMore(w))}`)}">${num(P.over)} stay behind</span>` : '')
      + (stage.length ? `<span class="tag" title="${esc(`No friendly road to ${D.name}`)}">some gather at ${esc(stage.join(' and '))}</span>` : '')
      + `<span class="grow"></span><button class="btn on" data-act="call"${P.ok ? '' : ` disabled data-why="${esc(P.why)}"`}>Muster</button>`;

    return `<div class="mhead"><h4>Muster a host at <button class="btn sm place" data-act="places" title="${H ? esc(`This adds to ${H.name.replace(/^The/, 'the')}: ${hostLine(w, H)}`) : 'Gather somewhere else'}">${esc(D.name)} ▾</button></h4>${small('close', 'Close', 'Close (Esc)')}</div>${places}
      <div class="body"><div class="cols">
        <div class="col">${colHead('Here')}${hereRow}${mages.length ? colHead('Mages') + this.mageRows(riders, picked) : ''}</div>
        <div class="col">${calls || ban ? colHead('Called in', calls > 2 ? `<span class="acts">${small('all:called', 'All')}${small('none:called', 'None')}</span>` : '') + called.join('') + ban : ''}${colHead('Led by')}${this.leadRows(riders, picked)}</div>
      </div></div>
      <footer class="send totals">${foot}</footer>`;
  }
}
