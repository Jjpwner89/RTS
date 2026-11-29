// The three ties (specs/V2_3_RELATIONSHIPS.md section 3): friend, rival, and spouse or kin. Spouse and kin come from
// families (people.js) and are never stored; friendships and rivalries are kept in w.ties = [{ a, b, kind, at, why }],
// a < b (pids), `why` the words of how it began ("since the field at Rookdale"). What each tie does is read by the code
// that acts on it, through the questions at the end of this file.
//
// Friends are made by bonds (fighting side by side, favours kept), rivals by slights. Both end by what the two think of
// each other, and a friendship also by an insult (openly) or a betrayal.
import { OPINION_T } from './opinion-table.js';
import { personOf, lordOf, relationTo, isGrown, firstName, married, pairKey } from './people.js';
import { opinionOf, markOn, stale, sideLed } from './opinion.js';
import { boundHouse } from './vassals.js';
import { leaveLeague } from './diplomacy.js';
import { onRivalry } from './court.js';

const person = (w, x) => (x === null || x === undefined ? null : typeof x === 'object' ? x : personOf(w, x));
const you = w => lordOf(w, 0);
const lower = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
const pair = (a, b) => (a.pid < b.pid ? [a.pid, b.pid] : [b.pid, a.pid]);

// ---- reading ----

export function tieRecord(w, a, b) {
  if (!a || !b || !w.ties) return null;
  const [x, y] = pair(a, b);
  return w.ties.find(t => t.a === x && t.b === y) || null;
}
// 'spouse' or 'kin' (parent, child, brother or sister), or null.
export function blood(a, b) {
  if (!a || !b || a === b) return null;
  if (a.spouse === b.pid) return 'spouse';
  if (a.parents?.includes(b.pid) || b.parents?.includes(a.pid) || (a.parents && b.parents && a.parents.some(x => b.parents.includes(x)))) return 'kin';
  return null;
}
export const friends = (w, a, b) => tieRecord(w, person(w, a), person(w, b))?.kind === 'friend';
export const rivals = (w, a, b) => tieRecord(w, person(w, a), person(w, b))?.kind === 'rival';
// The one word for what ties a and b, in the order spouse, kin, friend, rival.
export function tieOf(w, a, b) {
  const p = person(w, a), q = person(w, b);
  return blood(p, q) || tieRecord(w, p, q)?.kind || null;
}
// Everyone p is tied to by this kind of friendship or rivalry, living.
export const tiedWith = (w, p, kind) => (w.ties || []).filter(t => t.kind === kind && (t.a === p.pid || t.b === p.pid))
  .map(t => personOf(w, t.a === p.pid ? t.b : t.a)).filter(q => q?.alive);

// The lines a tie adds to what p thinks of q (opinion.js).
export function tieReasons(w, p, q, add) {
  const kind = blood(p, q);
  const her = p.sex === 'f' ? 'Her' : 'His';
  if (kind === 'spouse') add(OPINION_T.spouse, `${her} ${q.sex === 'f' ? 'wife' : 'husband'}`);
  else if (kind === 'kin') add(OPINION_T.kin, `${her} ${relationTo(w, q, p)}`);
  const t = tieRecord(w, p, q);
  if (t?.kind === 'friend') add(OPINION_T.friend, `Friends ${t.why}`);
  else if (t?.kind === 'rival') add(-OPINION_T.rival, `Rivals ${t.why}`);
}
// A lord's court speaks of you (section 5): each grown member of his family there who is your friend or your rival.
export function courtVoices(w, L, add) {
  const mine = you(w), h = L.side;
  if (!mine || !w.ties?.length || !(h > 0)) return;
  let fore = 0, against = 0;
  for (const p of w.people) {
    if (!p.alive || p === L || p.family !== h || p.side !== h || !isGrown(w, p)) continue;
    const t = tieRecord(w, p, mine);
    if (t?.kind === 'friend' && fore < OPINION_T.voiceMax) { fore++; add(OPINION_T.voice, `${firstName(p.name)} speaks for you`); }
    else if (t?.kind === 'rival' && against < OPINION_T.voiceMax) { against++; add(-OPINION_T.voice, `${firstName(p.name)} speaks against you`); }
  }
}

// ---- naming, for heralds and lines ----

const mine = (w, p) => p === you(w);
export const callThem = (w, p) => (mine(w, p) ? 'you' : p.kind === 'captain' ? `Captain ${p.name}` : p.name);
const cap = s => s[0].toUpperCase() + s.slice(1);
const house = (w, p) => w.houses[sideLed(w, p) ?? p.family ?? p.side ?? 0];
// Whether you know both well enough to hear of it.
const known = (w, p) => { const h = sideLed(w, p) ?? p.family ?? p.side; return h === 0 || h === null || h === undefined || !!w.knows?.(h); };
function tell(w, a, b, title, text, other) {
  if (mine(w, a) || mine(w, b)) {
    w.log?.(text.replace(/\*\*/g, ''), 1);
    w.hooks?.herald?.({ house: house(w, other) || w.houses[0], person: other, title, text });
  } else if (known(w, a) && known(w, b)) w.log?.(text.replace(/\*\*/g, ''), 2);
}

// ---- making and ending ----

const count = (w, p, kind) => (w.ties || []).filter(t => t.kind === kind && (t.a === p.pid || t.b === p.pid)).length;
const sideOf = p => p.side ?? p.family ?? null;
const atWarWithYou = (w, side) => side !== null && side !== undefined && side > 0 && !!w.atWar?.(0, side);
// Two whose sides are at war, or leagued the one against the other, are in no state to become friends.
function opposed(w, a, b) {
  const x = sideOf(a), y = sideOf(b);
  if (x === null || y === null || x === y) return false;
  if (w.atWar?.(x, y)) return true;
  if ((x === 0 && w.coalition?.members.includes(y)) || (y === 0 && w.coalition?.members.includes(x))) return true;
  return !!w.leagues?.some(L => (L.target === x && L.members.includes(y)) || (L.target === y && L.members.includes(x)));
}
function drop(w, t) {
  w.ties.splice(w.ties.indexOf(t), 1);
  stale(w);
}
function put(w, a, b, kind, why) {
  const [x, y] = pair(a, b);
  (w.ties ||= []).push({ a: x, b: y, kind, at: Math.round(w.time), why });
  stale(w);
}

// A friendship begins (tickTies, or at once after a bond), if both would have it.
function mayBefriend(w, a, b) {
  if (!a?.alive || !b?.alive || a === b || blood(a, b) || tieRecord(w, a, b) || opposed(w, a, b)) return false;
  if (count(w, a, 'friend') >= OPINION_T.friendsMax || count(w, b, 'friend') >= OPINION_T.friendsMax) return false;
  const bonds = (p, q) => (p.marks || []).filter(m => m.kind === 'bond' && m.of === q.pid && w.time - m.at < m.fade).length;
  return bonds(a, b) >= OPINION_T.friendBonds && bonds(b, a) >= OPINION_T.friendBonds
    && opinionOf(w, a, b).total >= OPINION_T.friendAt && opinionOf(w, b, a).total >= OPINION_T.friendAt;
}
// "since the field at Rookdale", from the latest thing that bound them.
function sinceBond(w, a, b) {
  const m = (a.marks || []).filter(x => x.kind === 'bond' && x.of === b.pid).sort((x, y) => y.at - x.at)[0];
  if (!m) return 'of old';
  if (m.place) return `since the field at ${m.place}`;
  return `since ${lower(m.text)}`;
}
// A friendship at once, with no bonds (a child raised at your table, now grown: court.js).
export function befriendNow(w, a, b, why) {
  if (!a?.alive || !b?.alive || a === b || blood(a, b) || tieRecord(w, a, b) || opposed(w, a, b)) return false;
  if (count(w, a, 'friend') >= OPINION_T.friendsMax || count(w, b, 'friend') >= OPINION_T.friendsMax) return false;
  put(w, a, b, 'friend', why);
  return true;
}
function befriend(w, a, b) {
  if (!mayBefriend(w, a, b)) return false;
  put(w, a, b, 'friend', sinceBond(w, a, b));
  const other = mine(w, a) ? b : a;
  if (mine(w, a) || mine(w, b)) {
    const they = other.sex === 'f' ? ['she', 'her'] : ['he', 'him'];
    const last = (other.marks || []).filter(x => x.kind === 'bond' && x.of === you(w).pid).sort((x, y) => y.at - x.at)[0];
    const kept = last?.place ? 'Twice now you have stood together' : 'Twice now you have done each other good turns';
    tell(w, a, b, `A friend in ${callThem(w, other)}`, `**A friend in ${callThem(w, other)}.** ${kept}, and ${they[0]} has not forgotten it. While this holds ${they[0]} will not take up arms against you.`, other);
  } else if (![a, b].some(p => atWarWithYou(w, sideOf(person(w, p))))) tell(w, a, b, 'Friends', `${cap(callThem(w, a))} and ${callThem(w, b)} are friends now.`, a);   // (friendships among those you are at war with are not your news: they filled the log after a battle)
  return true;
}

// Two become rivals. `why`: the words of how ("since you took Wick"); `place`: where, for the herald. A friendship
// between them ends first. At the cap, no new rivalry forms.
export function makeRivals(w, a, b, why, { place = null, quiet = false } = {}) {
  const p = person(w, a), q = person(w, b);
  if (!p?.alive || !q?.alive || p === q || blood(p, q) === 'spouse') return false;
  const t = tieRecord(w, p, q);
  if (t?.kind === 'rival') return false;
  if (t) drop(w, t);
  if (count(w, p, 'rival') >= OPINION_T.rivalsMax || count(w, q, 'rival') >= OPINION_T.rivalsMax) return false;
  put(w, p, q, 'rival', why);
  onRivalry(w, p, q);   // (friends of either take sides: court.js)
  if (quiet) return true;
  const other = mine(w, p) ? q : p;
  if (mine(w, p) || mine(w, q)) {
    const they = other.sex === 'f' ? ['She', 'her'] : ['He', 'him'];
    tell(w, p, q, `${callThem(w, other)} is your rival`, `**${cap(callThem(w, other))} is your rival.** ${place ? `${they[0]} will not forget ${place}. ` : ''}${they[0]} will seek you out, and take no easy peace.`, other);
  } else tell(w, p, q, 'Rivals', `${cap(callThem(w, p))} and ${callThem(w, q)} are rivals now, ${why.replace(/^since /, 'since ')}.`, p);
  return true;
}

export function endRivalry(w, a, b) {
  const t = tieRecord(w, person(w, a), person(w, b));
  if (t?.kind !== 'rival') return false;
  drop(w, t);
  return true;
}

// A friendship ends: openly (an insult), by what they think (tickTies), or in a claim's press (F1b).
export function endFriendship(w, a, b) {
  const t = tieRecord(w, person(w, a), person(w, b));
  if (t?.kind !== 'friend') return false;
  drop(w, t);
  return true;
}
// War on a friend's side, an arrest, a banishment, a judgement against: the one betrayed is a rival now, and the
// betrayer's other friends hear of it.
export function betray(w, betrayer, betrayed) {
  const a = person(w, betrayer), b = person(w, betrayed);
  if (!a || !b || !endFriendship(w, a, b)) return false;
  makeRivals(w, a, b, mine(w, a) ? 'since you betrayed them' : `since ${a.name} betrayed ${callThem(w, b)}`, { quiet: true });
  for (const f of tiedWith(w, a, 'friend')) markOn(w, f, a, OPINION_T.betrayedOthers[0], `Betrayed ${mine(w, b) ? 'you' : b.name}`, OPINION_T.betrayedOthers[1]);
  if (mine(w, a)) {
    const who = callThem(w, b);
    w.hooks?.herald?.({ house: house(w, b), person: b, title: 'You have made an enemy of a friend', text: `**You have made an enemy of a friend.** ${cap(who)} will not forgive this. Your other friends have heard of it.` });
    w.log?.(`You betrayed your friend ${who}: they are your rival now.`, 1);
  } else tell(w, a, b, 'A friendship betrayed', `${cap(callThem(w, a))} has betrayed ${callThem(w, b)}. They are rivals now.`, a);
  return true;
}

// The insult (F1a): the friendship ends openly, no betrayal, and the one insulted holds it against them. `place`: what
// the insulter wants, for the herald's words.
export function insult(w, from, to, { place = null, quiet = false } = {}) {
  const a = person(w, from), b = person(w, to);
  if (!a || !b || !endFriendship(w, a, b)) return false;
  markOn(w, b, a, OPINION_T.insult, INSULTED, OPINION_T.insultFade, { slight: true, why: mine(w, a) ? 'since you insulted them' : `since the insult` });
  const they = a.sex === 'f' ? ['she', 'her'] : ['he', 'his'];
  if (quiet) return true;   // (told by the break it is part of: court.js)
  if (mine(w, a)) w.log?.(`You have insulted ${callThem(w, b)} before your court. The friendship is over.`, 1);
  else if (mine(w, b)) {
    const H = house(w, a), mins = Math.round(OPINION_T.insultWait / 60);
    const said = place ? `'A friend who sits on ${place}, at my border, is no friend of mine. I am done with you.'` : `'I am done with you.'`;
    const text = `**${a.name} insults you before ${a.sex === 'f' ? 'her' : 'his'} court.** ${said} Your friendship is over. In ${['', 'one', 'two', 'three', 'four', 'five', 'six'][mins] || mins} minutes ${they[1]} house may come for you as any house may.`;
    w.log?.(text.replace(/\*\*/g, ''), 1);
    w.hooks?.herald?.({ house: H, person: a, title: `${a.name} insults you`, text });
  } else if (known(w, a) && known(w, b)) w.log?.(`${a.name} has insulted ${b.name}. They are friends no longer.`, 2);
  return true;
}

const INSULTED = 'Insulted me before his court';
// Whether house h's lord has insulted you and it still stands: the wait, or the memory of it.
export const hasInsulted = (w, h) => insultWaiting(w, h, 0) || !!you(w)?.marks?.some(m => m.of === lordOf(w, h)?.pid && m.text === INSULTED && w.time - m.at < m.fade);
// A gift in the wait after house h's lord insulted you is the apology (F1a): the insult's mark goes outright, so does a
// rivalry it made, and the wait ends. The friendship stands again at once if each still thinks well enough of the other
// by the ordinary rule (friendAt). Returns null if there was no insult to take back, else { friends }.
export function takeBackInsult(w, h) {
  const me = you(w), L = lordOf(w, h), ai = w.houses[h]?.ai;
  if (!L || !me || ai?.insulted?.on !== 0 || w.time >= ai.insulted.at + OPINION_T.insultWait) return null;
  const kinds = ai.insulted.kinds || ['friend'];
  // (what you hold of it goes: the insult, each break's slight, the grievance for a tie set aside)
  me.marks = (me.marks || []).filter(m => !(m.of === L.pid && (m.text === INSULTED || m.brk)));
  const t = tieRecord(w, L, me);
  if (t?.kind === 'rival' && (t.why === 'since the insult' || t.why === 'since the break')) endRivalry(w, L, me);
  // (an alliance or a marriage tie given up in the same break stands again; a ward or a hostage sent home stays home)
  if (kinds.includes('alliance') && w.dip?.[h]) w.dip[h].allied = true;
  if (kinds.includes('marriage') && w.dip?.[h]) delete w.dip[h].betrayed;
  ai.insulted = null;
  ai.broke = null;
  ai.mendedAt = w.time;   // (a mend holds a while: court.js mendHolds)
  stale(w);
  const again = kinds.includes('friend') && !tieRecord(w, L, me) && !blood(L, me) && !opposed(w, L, me) && opinionOf(w, L, me).total >= OPINION_T.friendAt && opinionOf(w, me, L).total >= OPINION_T.friendAt;
  if (again) put(w, L, me, 'friend', 'since your apology');
  return { friends: again, kinds };
}

// ---- bonds and slights ----

// A shared battle or a favour: each remembers the other for it, and two may become friends.
export function bond(w, a, b, text, { place = null } = {}) {
  const p = person(w, a), q = person(w, b);
  if (!p?.alive || !q?.alive || p === q) return;
  const more = { kind: 'bond', ...(place ? { place } : {}) };
  const words = o => text.replace('{name}', o.pid === you(w)?.pid ? 'you' : o.name);
  markOn(w, p, q, OPINION_T.bond, words(q), OPINION_T.bondFade, more);
  markOn(w, q, p, OPINION_T.bond, words(p), OPINION_T.bondFade, more);
  befriend(w, p, q);
}
// Everyone who fought on one side of a battle and lives holds a bond of every other.
export function bondAll(w, pids, place) {
  const ps = [...new Set(pids)].map(pid => personOf(w, pid)).filter(p => p?.alive);
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const [p, q] = [ps[i], ps[j]];
    // ("Fought beside {name} at Rookdale" on each about the other)
    bond(w, p, q, `Fought beside {name} at ${place}`, { place });
  }
}
// A league's host wins or takes a place: every two lords of its members stood together.
export function bondLeague(w, members, against) {
  const lords = members.map(h => lordOf(w, h)).filter(Boolean);
  const who = against === 0 ? 'you' : w.houses[against]?.name;
  for (let i = 0; i < lords.length; i++) for (let j = i + 1; j < lords.length; j++) bond(w, lords[i], lords[j], `Stood together against ${who}`);
}

// After a slight is written (opinion.js markOn): if it leaves the holder thinking badly enough, they are rivals.
export function slighted(w, holder, about, why, place = null) {
  const p = person(w, holder), q = person(w, about);
  if (!p?.alive || !q?.alive || w.noRivalry) return;
  stale(w);
  if (opinionOf(w, p, q).total <= OPINION_T.rivalAt) makeRivals(w, p, q, why, { place });
}

// A duel fought in a battle, its loser living: he holds it against the winner (3.2).
export function afterDuel(w, battle, where) {
  const D = battle.duelResult;
  if (!D) return;
  const won = personOf(w, D.won), lost = personOf(w, D.lost);
  if (!won?.alive || !lost?.alive) return;
  markOn(w, lost, won, -15, `Beat me in single combat at ${where}`, 3600, { slight: true, why: `since the duel at ${where}` });
}

// ---- time ----

// Every thirty seconds: the dead's ties end, friendships that have cooled and rivalries that have warmed too, and
// new friendships are made of the bonds.
export function tickTies(w, dt = 5) {
  w.tieClock = (w.tieClock ?? 0) - dt;
  if (w.tieClock > 0) return;
  w.tieClock = 30;
  w.ties ||= [];
  for (const t of [...w.ties]) {
    const a = personOf(w, t.a), b = personOf(w, t.b);
    if (!a?.alive || !b?.alive || (t.kind === 'rival' && blood(a, b) === 'spouse') || (t.kind === 'friend' && blood(a, b))) { drop(w, t); continue; }
    stale(w);
    // (what each thinks of the other, less the tie's own line)
    const less = (p, q) => opinionOf(w, p, q).total - (t.kind === 'friend' ? OPINION_T.friend : -OPINION_T.rival);
    if (t.kind === 'friend' && Math.min(less(a, b), less(b, a)) < OPINION_T.friendEnd) {
      drop(w, t);
      lostFriend(w, a, b, t);
    } else if (t.kind === 'rival' && less(a, b) >= OPINION_T.rivalEnd && less(b, a) >= OPINION_T.rivalEnd) {
      drop(w, t);
      tell(w, a, b, 'A quarrel forgotten', `${cap(callThem(w, a))} and ${callThem(w, b)} are rivals no longer.`, mine(w, a) ? b : a);
    }
  }
  keepApart(w);
  // New friendships among those who hold bonds of one another.
  for (const p of w.people) {
    if (!p.alive || !p.marks?.some(m => m.kind === 'bond')) continue;
    for (const pid of new Set(p.marks.filter(m => m.kind === 'bond').map(m => m.of))) {
      const q = personOf(w, pid);
      if (q && p.pid < q.pid) befriend(w, p, q);
    }
  }
}
// Rivals made since they joined: the later of two leaves a house's league, your league (not one against a pressed
// claim, which is forced) and your vassals' faction (R1).
function keepApart(w) {
  const apart = members => members.reduce((kept, h) => (kept.some(k => lordsRivals(w, h, k)) ? kept : [...kept, h]), []);
  for (const L of w.leagues || []) L.members = apart(L.members);
  const C = w.coalition;
  if (C?.members.length && !C.claim) for (const h of C.members.filter(h => !apart(C.members).includes(h))) leaveLeague(w, h);
}
function lostFriend(w, a, b, t) {
  const other = mine(w, a) ? b : a, me = mine(w, a) ? a : b;
  if (!mine(w, a) && !mine(w, b)) { tell(w, a, b, 'A friendship ended', `${cap(callThem(w, a))} and ${callThem(w, b)} are friends no longer.`, a); return; }
  const worst = opinionOf(w, other, me).why.filter(r => r[0] < 0).sort((x, y) => x[0] - y[0])[0]?.[1];
  const her = other.sex === 'f' ? 'her' : 'him';
  tell(w, a, b, `${callThem(w, other)} is your friend no longer`,
    `**${cap(callThem(w, other))} is your friend no longer.** ${worst ? `"${worst}" weighed more with ${her} than ${t.why.replace(/^since /, '')}. ` : ''}${other.sex === 'f' ? 'Her' : 'His'} house may come for you now as any house may.`, other);
}

// ---- what the ties do: the questions asked by those who act ----

// The lords of two sides: friends, rivals.
export const lordsFriends = (w, h, s) => friends(w, lordOf(w, h), lordOf(w, s));
export const lordsRivals = (w, h, s) => rivals(w, lordOf(w, h), lordOf(w, s));
// F1a: the insult's wait. Neither the insulter's house nor yours may march on the other until it is out.
export function insultWaiting(w, h, s) {
  if (s === 0 || h === 0) {
    const x = h || s;
    if (w.houses[x]?.ai?.insulted?.on === 0 && w.time < w.houses[x].ai.insulted.at + OPINION_T.insultWait) return true;
    return h === 0 && w.dip?.[s]?.youInsulted !== undefined && w.time < w.dip[s].youInsulted + OPINION_T.insultWait;
  }
  const I = w.houses[h]?.ai?.insulted;
  return !!I && I.on === s && w.time < I.at + OPINION_T.insultWait;
}
// K1: a lord does not take up arms against a side whose lord is his husband, wife or kin (a tie made in play may be set
// aside openly, though the couple stay wed: court.js breakWith).
export const tieSetAside = (w, h, s) => (h > 0 && s > 0 ? !!w.betrayed?.[pairKey(h, s)] : !!w.dip?.[h || s]?.betrayed);
export const lordsBlood = (w, h, s) => { const k = blood(lordOf(w, h), lordOf(w, s)); return k === 'spouse' ? !tieSetAside(w, h, s) : !!k; };
// Kin by birth, or wed before the campaign: no open break undoes these.
export const kinByBirth = (w, h, s) => { const a = lordOf(w, h), k = blood(a, lordOf(w, s)); return k === 'kin' || (k === 'spouse' && !(a.wedAt > 0)); };
// Two houses joined by marriage keep the peace, unless their lords are rivals (V2-4a). Yours are kept by V1's own rule.
export const housesTied = (w, h, s) => h > 0 && s > 0 && married(w, h, s) && !lordsRivals(w, h, s);
// A house that has given side s a hostage holds to its word while it lasts.
export const gaveSurety = (w, h, s) => w.people.some(p => p.alive && p.hold?.kind === 'hostage' && p.side === h && p.hold.by === s);
// F1, F1a, K1: house h holds off side s.
export const holdsOff = (w, h, s) => lordsFriends(w, h, s) || lordsBlood(w, h, s) || insultWaiting(w, h, s) || housesTied(w, h, s) || gaveSurety(w, h, s) || childThere(w, h, s);
// A house whose child is being raised at side s's court holds to its good behaviour.
export const childThere = (w, h, s) => w.people.some(p => p.alive && p.ward?.by === s && p.family === h);
// F1 for your vassals: a friend of yours never refuses, never joins a faction, never rises or goes over.
export const vassalFriend = (w, v) => friends(w, v, you(w));
export const vassalRivals = (w, v, o) => rivals(w, v, o);

// You have declared war on side h: your friends there are betrayed, and your vassals wed or kin to that house mind it
// as a slight (F1, 3.2).
export function warOnFriends(w, h) {
  const me = you(w);
  for (const f of tiedWith(w, me, 'friend')) if ((f.side ?? f.family) === h) betray(w, me, f);
  for (const v of w.vassals) if (!v.gone && !v.prison && boundHouse(w, v) === h) slighted(w, v, me, 'since you went to war on their kin');
}
// A side that won a fight or took a place of another: if it fought as a league against them, its lords stood together.
export function leagueStood(w, winner, loser) {
  if (loser === 0 && w.coalition?.members.includes(winner)) bondLeague(w, w.coalition.members, 0);
  const L = w.leagues?.find(x => x.target === loser && x.members.includes(winner));
  if (L) bondLeague(w, L.members, loser);
}

// A house lord becomes a pair you can read: for the People page and the war prompt.
export function friendsAtCourt(w, h) {
  const me = you(w);
  return w.people.filter(p => p.alive && p.family === h && p.side === h && p !== lordOf(w, h) && friends(w, p, me));
}

// ---- F2: a friend at a house's court tells you what it means to do ----

const place = (w, p) => (typeof p === 'string' || typeof p === 'number' ? w.byId[p]?.name : p?.name);
// What house h means to do, as its mind stands.
function meaning(w, H) {
  const ai = H.ai || {}, P = ai.plan, E = ai.eye, stance = ai.stance === 'war' ? 'arms' : 'builds';
  if (P?.target) {
    const where = P.phase === 'march' ? `Its host marches from ${P.staging?.name || 'home'} on ${P.target.name}.` : `Its host gathers at ${P.staging?.name || 'home'} for ${P.target.name}.`;
    return `${H.short} ${stance}. ${where}`;
  }
  if (E) return `${H.short} ${stance}, and looks over ${place(w, E.at)}.`;
  return ai.stance === 'war' ? `${H.short} arms, and has named no place yet.` : `${H.short} builds, and means no war.`;
}
// The line on a house's card and Houses row when you have a friend there, else ''.
export function courtWord(w, h) {
  const f = friendsAtCourt(w, h)[0], H = w.houses[h];
  return f && H ? `${f.name} tells you: ${meaning(w, H)}` : '';
}
// Once for each plan of theirs that names a place of yours, and once when they join a league against you.
export function tickCourtWord(w) {
  for (const H of w.houses) {
    const h = H.index;
    if (!h || H.bandit || H.invader || H.alive === false || !H.ai) continue;
    const f = friendsAtCourt(w, h)[0];
    if (!f) continue;
    const P = H.ai.plan, L = lordOf(w, h);
    const kin = L ? `${f.sex === 'f' ? 'Her' : 'His'} ${relationTo(w, L, f)}` : 'The lord';
    const send = text => {
      w.log?.(text.replace(/\*\*/g, ''), 1);
      w.hooks?.herald?.({ house: H, person: f, title: `Word from ${f.name}`, text });
    };
    if (P?.target?.owner === 0 && H.ai.toldPlan !== P.target.id) {
      H.ai.toldPlan = P.target.id;
      send(`**Word from ${f.name}.** ${kin} gathers men at ${P.staging?.name || 'home'}. They mean to march on ${P.target.name}.`);
    } else if (!P) delete H.ai.toldPlan;
    const league = w.coalition?.members.includes(h) ? w.coalition.since : null;
    if (league !== null && H.ai.toldLeague !== league) { H.ai.toldLeague = league; send(`**Word from ${f.name}.** ${H.name} has joined the league against you.`); }
  }
}
