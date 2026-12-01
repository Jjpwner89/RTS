// The People door (the mock-ups' People): your house, your vassals, your captains and mages down the sheet; the one you
// picked beside it, leading with what they are and have, then one figure for what they think (a click opens the
// reasons), their friends and rivals as faces, and one Actions button with every dealing the game has with them.
// Mixed into RealmScreen (realmscreen.js). The rules are world/*; nothing here decides anything.
import { FACTIONS, headcount } from '../world/world.js';
import { living, holdingsOf, opinion, outlook, powerOf, factionView, arrestOdds, seatHolder, seatPower, seatRival,
  moodWord as vassalWord, TEMPERS, DUES, LEVIES, WANTS, KNACKS, SEATS, TITLES, TITLED, titleCap, titleName, duesShare, levyShare, GIFT, RECONCILE, HONOUR_EVERY, DEMAND_MIN,
  suitors, matchCost, kinWar, KIN_WARMTH, WAR_ON_KIN, MATCH_WARM, graceWords } from '../world/vassals.js';
import { courtHonour, lordTraitName, traitTip, lordWhere, heirBest, skillWords } from '../world/lordsheet.js';
import { mood } from '../world/diplomacy.js';
import { opinionOf, reasonsTip, OPINION_T, peopleGroups, allShown, troubled, kinOf, met, tooYoung } from '../world/opinion.js';
import { lordOf, relationTo, isHeir, heirOf, heirReason, grownIn, isGrown, canWed, lesserMatch, personOf, toldYears, lifeWord, bornElsewhere, PEOPLE_T, firstName, hurtLeft, SUCCESSION_T, band } from '../world/people.js';
import { ageWords } from '../world/realm.js';
import { yearName } from '../world/yearpage.js';
import { lordName } from '../world/captains.js';
import { tiedWith } from '../world/ties.js';
import { waitingAt, magesWhere, mageWord, mageLevel, mageMana, spellWords, MADE_FOR_GOOD } from '../world/mages.js';
import { choiceWords } from '../world/spellbook.js';
import { SCHOOLS, SCHOOL_T, schoolChoices, schoolMage, studyWords, pronouns } from '../world/schools.js';
import { COURT_T, feastPlan, holdFeast, askable, declines, giftBar, giftPerson, mayRelease, releaseCaptive, isWard, fosterBar, askFoster, sendWardHome, backBar, backByYou, demandWardBar } from '../world/court.js';
import { plotChoices } from '../world/plots.js';
import { claimOn, isGreat, CLAIM, GREAT } from '../world/claims.js';
import { BUILDINGS } from '../economy.js';
import { traitName, CAPTAIN_TRAITS } from '../battle.js';
import { unlocked } from '../ui/unlocks.js';
import { leads } from '../honoursheet.js';
import { ico, num, also, esc, fig, signed, plural, cap, clock, face, row, op, btn, tag, heading, h5, menuRow, menuHead, skillsRow, whys, bigFace } from './parts.js';

const the = p => (p.sex === 'f' ? 'her' : 'him');
const She = p => (p.sex === 'f' ? 'She' : 'He');

export const people = {
  // Who has a line on the sheet, by group.
  peopleLists() {
    const w = this.w, G = peopleGroups(w), mine = new Set([...G.family, ...G.vassals, ...G.dungeon, ...G.captains, ...(G.mages || [])]);
    const court = [...G.houses.flatMap(g => g.members), ...w.people.filter(p => p.alive && !p.gone && p.parents && (p.family === null || p.family === undefined))].filter(p => !mine.has(p) && ((isWard(p) && p.ward.by === 0) || (p.hold && p.hold.by === 0)));
    return { G, groups: [['Your house', G.family], ['Your vassals', G.vassals], ['In your dungeon', G.dungeon], ['Captains and mages', [...G.captains, ...(G.mages || [])]], ['At your court', court]] };
  },

  sheet_people(doors) {
    const w = this.w, me = lordOf(w, 0);
    if (!me) return this.down(doors, '<p class="sub">Nobody to show.</p>');
    const { groups } = this.peopleLists(), all = groups.flatMap(g => g[1]);
    let picked = this.pick === null ? null : this.pick === undefined ? null : personOf(w, this.pick);
    if (this.pick !== null && !picked?.alive) {
      picked = all.find(p => troubled(w, p)) || heirOf(w, 0) || me;
      this.pick = picked.pid;
    }
    const line = p => {
      const V = this.viewOf(p), choose = p.magic ? choiceWords(w, p) : '';
      const shown = V && !(p.kind === 'mage' && p.side === 0 && Math.abs(V.now) < 5);
      return row({ lead: face(w, p), title: esc(p === me && me.name === 'You' ? lordName(w, 0) : p.name), sub: esc(this.rowWords(p)), act: `who:${p.pid}`, on: p === picked, cls: troubled(w, p) || choose ? 'need' : '',
        tip: [choose, troubled(w, p) ? 'Needs you' : ''].filter(Boolean).join('. '), end: shown ? op(V.now, '', `${V.word}: of you`) : '' });
    };
    const heir = heirOf(w, 0);
    const none = !heir || heir.cadet ? `<p class="bad" title="If you fall, a cousin from the cadet line will come, a stranger to all (−${SUCCESSION_T.stranger})">No heir of your blood</p>` : '';
    const noVassals = w.rank === 'Reeve' ? 'From the rank of Lord (two places) you can give a village to a vassal.' : 'None yet: give a village of yours to a vassal.';
    const list = groups.map(([title, rows]) => {
      if (title === 'Your house') return `${h5(title)}${rows.map(line).join('')}${none}`;
      if (title === 'Your vassals' && !rows.length) return `${h5(title)}<p class="sub">${noVassals}</p>`;
      return rows.length ? `${h5(title, title === 'Captains and mages' && rows.some(p => p.kind === 'mage') ? magesWhere(w, 0) : '')}${rows.map(line).join('')}` : '';
    }).join('');
    // (the plot card stands where the person's card did, until Back)
    const plot = !this.feast && this.plot && this.plot === picked?.pid ? this.plotCard(this.plot) : '';
    const beside = this.feast ? this.feastCard() : plot || (picked ? this.personCard(picked) : '');
    return this.down(doors, list, beside, plot ? 420 : 370);
  },

  // The line under a name: short.
  rowWords(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me) return `you · ${(w.crowned ? 'King' : w.rank).toLowerCase()}`;
    const what = this.whatTo(p), age = toldYears(w, p), life = p.born === null || p.born === undefined || age !== null ? '' : lifeWord(w, p);
    return [what, age !== null && p.family === 0 ? String(age) : '', life && !what.includes(life) ? life : '', this.saysOld(p) && life !== 'old' ? 'old' : ''].filter(Boolean).join(' · ');
  },

  // Your lord, your heir and your vassals say so once they are old (V2-6 rule 7.4).
  saysOld(p) {
    const w = this.w, mine = p === lordOf(w, 0) || (p.family === 0 && isHeir(w, p)) || (p.kind === 'vassal' && p.side === 0 && !p.gone);
    return mine && band(w, p) === 'old';
  },

  // What p is to you, in a few words.
  whatTo(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me) return me.name === 'You' ? 'you' : 'lord of your house';
    const held = p.kind === 'vassal' && !p.gone ? holdingsOf(w, p).map(q => q.name).join(', ') : '';
    const place = p.kind !== 'vassal' ? '' : p.prison ? 'in your dungeon' : p.landless || !held ? 'landless, at your court' : `holds ${held}`;
    if (p.family === 0) {
      const rel = `your ${relationTo(w, p, me)}${isHeir(w, p) ? ', your heir' : ''}`;
      if (isWard(p)) return `${rel}, ${p.ward.forced ? 'kept as a ward' : 'fostered'} at ${FACTIONS[p.ward.by]?.name}'s court`;
      return place ? `${rel}, ${place}` : isGrown(w, p) ? rel : `${rel}, a child (grown in ${Math.max(1, Math.ceil(grownIn(w, p) / 60))} min)`;
    }
    if (p.kind === 'vassal') return place;
    if (p.kind === 'mage') {
      const whose = p.side === 0 ? `your ${mageWord(p)}` : `a ${mageWord(p)} of ${FACTIONS[p.side]?.name || 'a house'}`;
      if (p.hold) return `${whose}, held by ${FACTIONS[p.hold.by]?.name || 'the enemy'}${w.byId[p.hold.at] ? ` at ${w.byId[p.hold.at].name}` : ''}${FACTIONS[p.hold.by]?.invader ? ' (the north does not bargain)' : ''}`;
      if (p.side !== 0) return whose;
      const at = waitingAt(w, p)?.name;
      return `${whose}, ${p.walking ? 'on the road to a muster' : hurtLeft(w, p) ? 'mending' : at ? `at ${at}` : 'riding with a host'}`;
    }
    if (p.kind === 'captain') {
      if (p.hold) return `your captain, held by ${FACTIONS[p.hold.by]?.name || 'the enemy'}${w.byId[p.hold.at] ? ` at ${w.byId[p.hold.at].name}` : ''}`;
      const a = w.armies.find(o => !o.gone && o.captain === p.id);
      return a ? `captain of ${a.name.replace(/^The /, 'the ')}` : 'your captain, at home';
    }
    // (a child of a vassal of yours: of no great house)
    const parent = (p.family === null || p.family === undefined) && p.parents ? w.vassals.find(v => p.parents.includes(v.pid)) : null;
    if (parent) return `${parent.name}'s ${p.sex === 'f' ? 'daughter' : 'son'}${isWard(p) && p.ward.by === 0 ? ', your ward' : ''}`;
    const h = p.family ?? p.side, H = FACTIONS[h], L = lordOf(w, h);
    if (!H) return '';
    if (isWard(p) && p.ward.by === 0) return `of ${H.name}, your ward (raised at your court)`;
    if (p === L) return `lord of ${H.name}`;
    const kin = kinOf(w, me).includes(p) ? `your ${relationTo(w, p, me)}, ` : '';
    const from = bornElsewhere(w, p);
    return `${kin}${isHeir(w, p) ? `heir of ${H.name}${p.leaning ? `, a ${p.leaning}` : ''}` : `${L.name}'s ${relationTo(w, p, L)}${p.leaning ? `, a ${p.leaning}` : ''}`}${from ? `, born of ${from.name}` : ''}`;
  },

  // Their opinion of you: { o, now, word, falling } or null (you, or a child with no view yet).
  viewOf(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me || tooYoung(w, p)) return null;
    const o = opinionOf(w, p, me), later = opinionOf(w, p, me, w.time + OPINION_T.ahead).total, d = later - o.total;
    const word = !o.why.length ? 'No view' : p.kind === 'vassal' ? vassalWord(o.total) : mood(o.total);
    const trend = (p.kind === 'vassal' && p.prison) || Math.abs(d) < 2 ? 0 : Math.sign(d);
    return { o, now: o.total, later, word, trend };
  },

  // The line of facts under a name on the card: what they are, their years, and what is theirs to say.
  factsOf(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me) {
      const age = toldYears(w, me);
      return ['You', w.crowned ? 'King' : w.rank, age ? `${age} years` : '', lordWhere(w).text].filter(Boolean).join(' · ');
    }
    const facts = [cap(this.whatTo(p))], years = ageWords(w, p);
    if (years && !facts[0].includes(years)) facts.push(years);
    if (p.family === 0 && w.kinAtCourt().includes(p)) facts.push('at your court');
    // (a child born in your time: the year of it, as the world would say; of anyone else nothing needs saying)
    if (typeof p.born === 'number' && p.born >= 0 && p.parents?.length) facts.push(`born in ${yearName(p.born).replace(/^The/, 'the')} of your rule`);
    return facts.join(' · ');
  },

  // What they have: men, gold and what it gains, a mage's level and mana.
  figuresOf(p) {
    const w = this.w, me = lordOf(w, 0), out = [];
    if (p === me) {
      const A = this.armyFigures(), m = this.money();
      out.push(num('shields', fig(A.own), A.all > A.own ? also(fig(A.all)) : '', 'Your men; and with the ban and your vassals'), num('gold', fig(FACTIONS[0].gold), this.gain(m.net), 'Your gold, and what it gains a minute'));
    } else if (p.kind === 'vassal' && !p.gone) {
      const P = powerOf(w, p), share = P.share >= 0.4 ? 'bold enough to think themselves your equal' : P.share >= 0.2 ? 'a real force beside yours' : 'small beside yours';
      out.push(num('shields', fig(P.men), '', `Their men: ${share} (${Math.round(P.share * 100)}% of yours). ${fig(P.people)} people. They have sent you ${fig(p.sent || 0)} men`),
        num('gold', fig(P.gold), this.gain(this.rate(s => s.purses[`v${p.id}`])), `Their gold, and what it gains a minute. They have paid you ${fig(p.paid || 0)}`));
    } else if (p.kind === 'captain' && !p.hold) {
      const a = w.armies.find(o => !o.gone && o.captain === p.id);
      if (a) out.push(num('shields', fig(headcount(a.units)), '', 'The men of the host they lead'));
    }
    if (p.magic) out.push(num('academy', mageLevel(p), '', 'Their level'), num('wyrd', fig(mageMana(p)), '', 'Their mana when full'));
    return out.length ? `<div class="nums">${out.join('')}</div>` : '';
  },

  traitsOf(p) {
    const w = this.w, out = [], knack = () => (p.knack && KNACKS[p.knack] ? tag(cap(KNACKS[p.knack].name.replace(/^an? /, '')), '', `Has ${KNACKS[p.knack].name}: a council seat that suits it does its full work`) : '');
    if (p.kind === 'vassal') { const T = TEMPERS[p.temper]; out.push(tag(cap(T.name), '', T.about), knack()); }
    if (p.kind === 'captain') out.push(tag(`Level ${p.level || 1}`));
    if (p.magic) out.push(tag(cap(mageWord(p)), '', `${spellWords(p)}. ${MADE_FOR_GOOD}`));
    // (their own traits, a lord's or a captain's)
    out.push(...(p.traits || []).map(k => tag(esc(cap(lordTraitName(k) || traitName(k))), '', lordTraitName(k) ? traitTip(w, p, k) : CAPTAIN_TRAITS[k] ? cap(CAPTAIN_TRAITS[k].does.replace(/^his /, 'their ')) : '')));
    if (p.leaning && p.kind !== 'vassal') out.push(tag(cap(p.leaning)));
    if (p.family === 0 && p.kind !== 'vassal' && p !== lordOf(w, 0)) {
      out.push(knack());
      // (an heir has no skills of their own until they follow you: what they would take up is told, as it always was)
      const best = isHeir(w, p) && unlocked(w, 'heirsheets') && isGrown(w, p) && !p.skills ? heirBest(w, 0, p) : null;
      if (best) out.push(tag(`Would be ${/^[aeiou]/.test(skillWords(...best)) ? 'an' : 'a'} ${skillWords(...best)}`, '', 'Were they to follow you today'));
    }
    const mate = p.spouse ? personOf(w, p.spouse) : null;
    if (mate?.alive && p.kind !== 'vassal') out.push(tag(`Wed to ${esc(mate.name)}`));
    const html = out.filter(Boolean).join('');
    return html ? `<div class="tags">${html}</div>` : '';
  },

  // What presses about them: a vassal's trouble and want, a captive's lot, a choice owed.
  warnings(p) {
    const w = this.w, out = [];
    const line = (words, tip = '', cls = 'amb') => out.push(`<div class="item ${cls}"><b title="${esc(tip)}">${words}</b></div>`);
    if (p.kind === 'vassal' && !p.gone && !p.prison) {
      const ahead = outlook(w, p), want = WANTS[p.want];
      if (p.refusing) line('Refuses dues and men', 'Too aggrieved to pay you or send men. They pay again once their opinion rises above −17.', 'red');
      if (w.faction?.members.includes(p.id)) line('In a faction against you', this.factionWords(factionView(w)), 'red');
      if (ahead.warn) line(esc(ahead.warn), `${signed(ahead.soon)} then`, 'red');
      if (p.feud) { const foe = w.vassals.find(x => x.id === p.feud); if (foe) line(`Feuding with ${esc(foe.name)}`, 'Both their villages bleed people, and both mind that you do nothing.'); }
      const claim = isGreat(p) && claimOn(w, p);
      if (claim) line(`Claims ${esc(claim.name)} by right`, p.claim.asked ? 'It weighs on them more each minute' : `It weighs on them more each minute; within ${Math.max(0, Math.ceil((p.claim.since + CLAIM.press - w.time) / 60))} min, or sooner if they turn angry, they press it`);
      if (want) { const has = want.met(w, p); line(`${has ? 'Has' : 'Wants'} ${esc(want.text)}`, has ? 'Met for long enough, they will be grateful and want something new.' : `${want.how}. Wanted for ${clock(w.time - p.wantSince)}.`, has ? 'ink' : 'amb'); }
      if (p.favours) line(`Owes you ${plural(p.favours, 'favour')}`, 'A demand or harder terms will pass without bad blood.', 'ink');
    }
    if (p.kind === 'vassal' && p.wed) {
      const H = FACTIONS[p.wed.house];
      line(p.wed.broken ? `Was wed into ${esc(H.name)}` : `Wed into ${esc(H.name)}`, p.wed.broken ? 'That house is broken.' : `${H.lord} thinks better of you while they are content with you; they mind it (${WAR_ON_KIN}), will not march against it, and rise with it if already sour with you, should you go to war on it.`, 'ink');
    } else if (p.kind === 'vassal' && p.spouse && personOf(w, p.spouse)) line(`Wed to ${esc(personOf(w, p.spouse).name)}`, '', 'ink');
    return out.join('');
  },

  personCard(p) {
    const w = this.w, me = lordOf(w, 0), V = this.viewOf(p);
    const name = p === me && me.name === 'You' ? lordName(w, 0) : p.name;
    const mine = p.magic && p.side === 0 && p.alive && !p.hold && !p.magic.north;
    const spells = mine ? btn(`mage:${p.pid}`, choiceWords(w, p) ? 'Spells · to choose' : 'Spells', { tip: choiceWords(w, p) || 'Their spells' }) : '';
    const tree = leads(w, p) ? btn(`honours:${p.pid}`, 'Skill tree') : '';
    const skills = p === me && !unlocked(w, 'lordsheet') ? '' : p.skills && (p === me || p.side === 0 || unlocked(w, 'lordsheets')) ? skillsRow(w, p) : '';
    const head = `<div class="cardhead">${bigFace(w, p)}<div class="grow"><h4>${esc(name)}</h4><p class="sub"${p.family === 0 && p !== me && isHeir(w, p) ? ` title="${esc(`Heir as your ${heirReason(w, p)}`)}"` : ''}>${esc(this.factsOf(p))}</p>${this.figuresOf(p)}${skills || tree || spells ? `<div class="skillline">${skills}${tree}${spells}</div>` : ''}${this.traitsOf(p)}</div>${btn('shut', 'Close', { cls: 'close' })}</div>`;
    const faces = (title, list, tip = '') => (list.length ? `<div class="faces"><small class="sub">${title}</small><div>${list.map(q => face(w, q, [q === me ? 'You' : q.name, title === 'Kin' && q !== me ? relationTo(w, q, p) : '', tip].filter(Boolean).join(', '), ` data-act="who:${q.pid}"`)).join('')}</div></div>` : '');
    const tied = kind => tiedWith(w, p, kind).map(t => ({ q: personOf(w, t.a === p.pid ? t.b : t.a), why: t.why })).filter(x => x.q?.alive).map(x => x.q);
    const heir = p === me ? heirOf(w, 0) : null;
    const opinionLine = V ? `<div class="opline" data-act="why" title="${esc(`${V.word}. Why they think so`)}">${op(V.now, V.now < 0 ? 'neg big' : 'pos big')} <small>of you${V.trend > 0 ? ', rising' : V.trend < 0 ? ', falling' : ''} ${this.why ? '▴' : '▾'}</small></div>` : '';
    const more = this.othersOf(p), kin = kinOf(w, p).filter(q => q !== heir);
    const second = `<div class="second">${opinionLine}${heir ? faces('Heir', [heir], toldYears(w, heir) ? `${toldYears(w, heir)} years` : lifeWord(w, heir)) : ''}${faces('Kin', kin)}${faces('Friends', tied('friend'))}${faces('Rivals', tied('rival'))}${more ? `<div class="faces"><small class="sub">&nbsp;</small><div><span class="face more${this.others ? ' on' : ''}" data-act="others" title="Their ties, and what they think of others">···</span></div></div>` : ''}</div>`;
    const held = p.kind === 'vassal' ? graceWords(w, p) : '';   // (after a succession: not part of their opinion, but what holds them back from rising)
    const memory = p.memory?.length ? `<div class="memory">${p.memory.slice(-6).reverse().map(m => `<div><small>${clock(m.at)}</small> ${esc(m.text)}</div>`).join('')}</div>` : '';
    const why = this.why && V ? `<div class="whybox">${whys(V.o.why)}${held ? `<div class="why pos">${esc(held)}</div>` : ''}${V.later !== V.now ? `<p class="sub">In five minutes: ${signed(V.later)}</p>` : ''}${memory ? `${h5('They remember')}${memory}` : ''}</div>`
      : this.why && p === me && memory ? `<div class="whybox">${memory}</div>` : '';
    const others = this.others ? more : '';
    const acts = this.actionsFor(p);
    const menu = acts ? `<div class="has-menu actions"><button class="btn${this.menu === `acts:${p.pid}` ? ' on' : ''}" data-act="menu:acts:${p.pid}">Actions ${this.menu === `acts:${p.pid}` ? '▴' : '▾'}</button>${this.menu === `acts:${p.pid}` ? `<div class="menu">${acts}</div>` : ''}</div>` : '';
    return `${head}${this.warnings(p)}${second}${why}${others}${this.schoolBlock(p)}${this.raiseBlock(p)}${menu}`;
  },

  // Behind the three dots: their friendships and rivalries, and the three strongest opinions they hold of people you know.
  othersOf(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p === me && !(w.ties || []).some(t => t.a === me.pid || t.b === me.pid)) return '';   // (what others think of you is the list's own figures)
    const named = q => (q === me ? 'you' : q.name);
    const pair = q => `${named(p)} of ${named(q)}: ${reasonsTip(opinionOf(w, p, q).why) || 'nothing'}\n${named(q)} of ${named(p)}: ${reasonsTip(opinionOf(w, q, p).why) || 'nothing'}`;
    const ties = (w.ties || []).filter(t => t.a === p.pid || t.b === p.pid).map(t => [t, personOf(w, t.a === p.pid ? t.b : t.a)]).filter(([, q]) => q?.alive)
      .map(([t, q]) => `<div class="sline" data-act="who:${q.pid}" title="${esc(pair(q))}"><b>${esc(q === me ? 'You' : q.name)}</b> <span class="sub">${t.kind === 'friend' ? 'friends' : 'rivals'}, ${esc(t.why)}</span></div>`);
    const top = tooYoung(w, p) ? [] : allShown(peopleGroups(w)).filter(q => q !== p && q !== me && met(w, p, q)).map(q => ({ q, o: opinionOf(w, p, q) }))
      .filter(x => x.o.total).sort((a, b) => Math.abs(b.o.total) - Math.abs(a.o.total)).slice(0, 3)
      .map(({ q, o }) => `<div class="sline" data-act="who:${q.pid}" title="${esc(reasonsTip(o.why))}"><b>${esc(q.name)}</b> <span class="sub">${mood(o.total)}</span><span class="end">${signed(o.total)}</span></div>`);
    const part = (title, rows) => (rows.length ? `${h5(title)}${rows.join('')}` : '');
    return `${part('Ties', ties)}${part('What they think of others', top)}`;
  },

  // A mage of yours who is plain may be schooled; where a schooled one studies.
  schoolBlock(p) {
    const w = this.w;
    if (p.kind !== 'mage' || !p.magic || p.side !== 0 || !p.alive || p.hold) return '';
    const study = `<p class="sub">${esc(studyWords(w, p))}</p>`;
    if (p.magic.school !== 'mage' || p.magic.training) return study;
    const [, obj] = pronouns(p);
    const buttons = schoolChoices(w, p).map(c => `<button class="node${c.ok ? ' next' : ' shut'}" data-act="school:${p.pid}:${c.kind}:${c.spot?.p.id || ''}"${c.ok ? '' : ` disabled data-why="${esc(c.why)}"`} title="${esc(c.ok ? `${p.name} goes to the ${BUILDINGS[c.kind].name} of ${c.spot.p.name} and comes out a ${c.school} for good. ${SCHOOL_T.fee} gold` : cap(c.price))}"><b>${SCHOOLS[c.school].name}</b><small>${esc(cap(c.price))}</small></button>`).join('');
    return `${h5(`School ${obj === 'them' ? 'them' : obj} as`)}<div class="three">${buttons}</div>${study}`;
  },

  // Where a mage of yours is raised to lord is a village's card: their card says so, and shows the way.
  raiseBlock(p) {
    const w = this.w;
    if (p.kind !== 'mage' || !p.magic || p.side !== 0 || !p.alive || p.hold) return '';
    if (!w.knightable().includes(p)) return '';
    const spots = w.pois.filter(q => q.owner === 0 && !q.vassal && w.canGrant(q).ok).slice(0, 3);
    const word = p.sex === 'f' ? 'lady' : 'lord';
    return spots.length ? `<div class="acts"><span class="sub" title="Give a village from its card; they keep their spells">May be raised to ${word}:</span>${spots.map(q => btn(`map:${q.id}`, `Show ${esc(q.name)}`)).join('')}</div>` : '';
  },

  // Every dealing the game has with this person, as lines of one list. '' when there is none.
  actionsFor(p) {
    const w = this.w, me = lordOf(w, 0);
    if (p.kind === 'vassal' && !p.gone) return p.prison ? this.prisonerRows(p) : this.vassalRows(p);
    const out = [];
    if (p === me) out.push(...this.ownRows());
    const gift = giftBar(w, p);
    if (gift !== null) out.push(menuRow(`gift:${p.pid}`, 'Send a gift', { extra: `${GIFT} gold`, why: gift, tip: `+${COURT_T.gift} with them for ${Math.round(COURT_T.giftFade / 60)} minutes` }));
    if (mayRelease(p)) out.push(this.confirm === `release:${p.pid}`
      ? `${menuHead(`${She(p)} goes home and you ask no gold.`)}${menuRow(`release:${p.pid}`, `Yes, free ${the(p)}`, { cls: 'warn' })}${menuRow('cancel', 'No')}`
      : menuRow(`release:${p.pid}`, `Free ${the(p)}`, { tip: `No ransom: a favour ${p.sex === 'f' ? 'she' : 'he'} will remember` }));
    // (their child at your court; yours to send home)
    const foster = fosterBar(w, 0, p);
    if (foster !== null) out.push(menuRow(`foster:${p.pid}`, `Offer to foster ${esc(firstName(p.name))}`, { why: foster, tip: 'The child lives at your seat until grown, growing fond of your lord; if their house marches on you while the child is with you, you may put the child to death, and if you march on them you are dishonoured. If the child dies here by chance, it is never forgiven.' }));
    if (isWard(p) && p.ward.by === 0) out.push(menuRow(`wardhome:${p.pid}`, `Send ${esc(firstName(p.name))} home`, { extra: `grown in ${Math.max(1, Math.ceil(grownIn(w, p) / 60))} min`, tip: p.ward.forced ? 'They were made to be given: sent home early, their family is grateful' : 'No cost; their lord is glad of it' }));
    // (a feud of theirs: take their side)
    for (const t of tiedWith(w, p, 'rival')) {
      const foe = personOf(w, t.a === p.pid ? t.b : t.a), bar = foe && backBar(w, me, p, foe);
      if (!foe || bar === null || foe === me) continue;
      out.push(menuRow(`back:${p.pid}:${foe.pid}`, `Back ${esc(p.name)} against ${esc(foe.name)}`, { why: bar, tip: `A favour between you and ${p.name}; ${foe.name} becomes your rival` }));
    }
    out.push(this.seatRows(p), this.matchRowFor(p));
    const h = p.family ?? p.side;
    if (h > 0 && FACTIONS[h]?.alive && lordOf(w, h) === p) {
      if (tiedWith(w, p, 'friend').some(t => t.a === me.pid || t.b === me.pid)) out.push(this.confirm === `insult:${h}`
        ? `${menuHead(`This ends your friendship openly. ${She(p)} will remember it, and you may not march on ${the(p)} for ${Math.round(OPINION_T.insultWait / 60)} minutes.`)}${menuRow(`insult:${h}`, `Yes, insult ${the(p)}`, { cls: 'warn' })}${menuRow('cancel', 'No')}`
        : menuRow(`insult:${h}`, `Insult ${the(p)}`, { cls: 'warn', tip: 'The honest way to end a friendship before a war: it is no betrayal' }));
      out.push(menuRow(`house:${h}`, `Deal with ${esc(FACTIONS[h].short || FACTIONS[h].name)}`, { tip: 'Gifts, peace, alliance and marriage' }));
    }
    out.push(this.plotRow(p));
    return out.filter(Boolean).join('');
  },

  // On your own card: a feast, and a match for your heir.
  ownRows() {
    const w = this.w, P = feastPlan(w, 0, askable(w, 0).filter(h => !declines(w, h, 0))), may = !!P.seat && !P.familyOnly;
    const out = [menuRow('feast', 'Hold a feast', { extra: P.seat ? `${P.cost.gold} gold, ${P.cost.food} food` : '', why: may ? '' : P.seat ? 'A feast needs a guest beyond your own family: wait for a vassal, a captain, or a house that will come' : P.why,
      tip: may ? `Warm everyone at once, at ${P.seat.name}: the cost and the gain are shown first` : '' })];
    const heir = heirOf(w, 0);
    if (heir && heir.family === 0 && isGrown(w, heir) && !heir.spouse && canWed(w, heir)) {
      out.push(menuRow(`match:${heir.pid}`, 'Find a match for your heir', { extra: `${PEOPLE_T.lesserMatch} gold`, why: FACTIONS[0].gold >= PEOPLE_T.lesserMatch ? '' : `Needs ${PEOPLE_T.lesserMatch} gold`, tip: 'A husband or wife from a family of no great house: no tie, but children' }));
    }
    return out;
  },

  // A seat for your own blood (offered from when the Council itself opens: ui/unlocks.js).
  seatRows(p) {
    const w = this.w;
    if (!unlocked(w, 'tab:council') || !w.kinAtCourt().includes(p)) return '';
    const seats = Object.entries(SEATS).map(([k, S]) => {
      const h = seatHolder(w, k);
      if (h === p) return '';
      return menuRow(`kin:${p.pid}:seat:${k}`, `${p.council ? 'Move to' : 'Seat as'} ${S.name}`, { extra: S.knack === p.knack ? 'suits' : '', tip: `${S.does(S.knack === p.knack ? S.full : S.half)}${h ? `. Puts ${h.name} off the council (−10 with them).` : ''} Your own blood never refuse you.` });
    }).join('');
    return `${seats}${p.council ? menuRow(`kin:${p.pid}:unseat`, 'Put off the council', { tip: 'They will mind it (−10)' }) : ''}`;
  },

  matchRowFor(p) {
    const w = this.w;
    if (!(p.family === 0 && isGrown(w, p) && !p.spouse && canWed(w, p))) return '';
    const ok = FACTIONS[0].gold >= PEOPLE_T.lesserMatch;
    return menuRow(`match:${p.pid}`, p === lordOf(w, 0) ? 'Find a match for yourself' : 'Find a match', { extra: `${PEOPLE_T.lesserMatch} gold`, why: ok ? '' : `Needs ${PEOPLE_T.lesserMatch} gold`, tip: 'A husband or wife from a family of no great house: no tie, but children' });
  },

  prisonerRows(v) {
    const back = holdingsOf(this.w, v).map(p => (this.confirm === `v:${v.id}:revoke:${p.id}`
      ? `${menuHead(`Take ${esc(p.name)} from ${esc(v.name)}? Your other vassals will think the less of you.`)}${menuRow(`v:${v.id}:revoke:${p.id}`, 'Yes, take it back', { cls: 'warn' })}${menuRow('cancel', 'No')}`
      : menuRow(`v:${v.id}:revoke:${p.id}`, `Take back ${esc(p.name)}`, { cls: 'warn', tip: `You get ${p.name} back as it stands. Every other vassal minds it (−12).` }))).join('');
    return menuRow(`v:${v.id}:pardon`, 'Pardon them', { tip: 'Out and grateful (+25), home to their lands if any are left them; the others think better of you (+5)' })
      + back
      + menuRow(`v:${v.id}:banish`, 'Banish them', { cls: 'warn', tip: `They leave the realm for good${holdingsOf(this.w, v).length ? ', and what they hold comes back to you' : ''}; the others mind it` })
      + this.plotRow(v);
  },

  // The way into the plot card (sheet/plot.js), for anyone a plot means anything against.
  plotRow(p) {
    const choices = plotChoices(this.w, 0, p);
    return choices.length ? menuRow(`plot:open:${p.pid}`, 'Plot against them…', { cls: 'warn', tip: 'What cannot be done openly: it takes time, and may be found out' }) : '';
  },

  vassalRows(v) {
    const w = this.w, T = TEMPERS[v.temper], me = FACTIONS[0], out = [];
    // ok: true, or the reason it can't be done.
    const line = (act, words, { ok = true, tip = '', extra = '', cls = '' } = {}) => menuRow(`v:${v.id}:${act}`, words, { why: ok === true ? '' : ok || tip, tip, extra, cls });
    const sure = act => this.confirm === `v:${v.id}:${act}`;
    // The places you could give them. "Grant land" turns the list into the choice of which; Back, or Esc, leaves it.
    const grants = w.pois.filter(p => p.owner === 0 && p.town && p !== w.home && w.canGrant(p).ok);
    if (this.confirm === `grantland:${v.id}` && grants.length) return [menuHead(`Grant ${esc(v.name)} which place?`),
      ...grants.map(p => line(`grant:${p.id}`, esc(p.name), { tip: w.canGrant(p).warn || `${p.name} goes to ${v.name} to run for you` })),
      menuRow('cancel', 'Back')].join('');
    const ask = (words, act, yes) => `${menuHead(words)}${menuRow(`v:${v.id}:${act}`, yes, { cls: 'warn' })}${menuRow('cancel', 'No')}`;
    // Terms: dues and levies, each a step lighter or heavier.
    const term = (words, down, up, now, tip, downOk, upOk) => `<div class="mrow term" title="${esc(tip)}"><span>${words}</span>${btn(`v:${v.id}:${down}`, '−', { why: downOk === true ? '' : downOk, tip: `Lighter ${words.toLowerCase()} please them` })}<b>${now}</b>${btn(`v:${v.id}:${up}`, '+', { why: upOk === true ? '' : upOk, tip: v.favours ? 'They owe you: no bad blood' : `Heavier ${words.toLowerCase()} anger them` })}</div>`;
    out.push(term('Dues', 'dues-', 'dues+', `${DUES[v.dues].name} ${Math.round(duesShare(v) * 100)}%`, v.title >= GREAT ? 'A quarter more, for a great vassal' : v.title ? 'A quarter less, for their title' : '', v.dues > 0 || 'Dues are as light as they go', v.dues < 2 || 'Dues are as heavy as they go'));
    out.push(term('Levies', 'levy-', 'levy+', `${LEVIES[v.levy].name} ${Math.round(Math.min(0.9, levyShare(v)) * 100)}%`, v.title >= GREAT ? 'Twice over, for a great vassal' : v.title ? 'Half again, for their title' : '', v.levy > 0 || 'Levies are as light as they go', v.levy < 2 || 'Levies are as heavy as they go'));
    // Favour.
    const honourWait = Math.max(0, (v.honoured ?? -1e9) + HONOUR_EVERY - w.time);
    out.push(line('gift', 'Send a gift', { extra: `${GIFT} gold`, ok: giftBar(w, personOf(w, v.pid) || v) || true, tip: `+15${T.dues ? ' (more for the greedy)' : ''}, fading over 15 minutes` }));
    out.push(line('honour', 'Honour before your court', { extra: honourWait ? `${Math.ceil(honourWait / 60)} min` : 'free', ok: !honourWait || `Honoured lately: again in ${Math.ceil(honourWait / 60)} min`, tip: `+${8 * (T.honour || 1) + courtHonour(w)} with ${v.name}${courtHonour(w) ? '; your lord is at court' : ''}; the proud among the others mind being passed over (−3)` }));
    out.push(this.titleRow(v, line), this.claimRows(v, line, ask), this.matchRows(v, line, ask));
    // Council.
    const seats = Object.entries(SEATS).map(([k, S]) => {
      const h = seatHolder(w, k);
      if (h === v) return v.oldSeat ? line(`seat:${k}`, `Confirm as ${S.name}`, { tip: 'Their seat was the old lord’s gift: confirm it, and it warms them to you' }) : '';
      const rival = seatRival(w, v, h);
      return line(`seat:${k}`, `${v.council ? 'Move to' : 'Seat as'} ${S.name}`, { extra: S.knack === v.knack ? 'suits' : '', ok: rival ? `Will not sit with ${rival.name}` : true, tip: `${S.does(S.knack === v.knack ? S.full : S.half)}${h ? `. Puts ${h.name} off the council (−10 with them).` : ''} A seat pleases them (+15).` });
    }).join('');
    out.push(menuHead('Council'), v.council ? `<div class="mrow said"><span>Sits as ${SEATS[v.seat]?.name || 'councillor'}${v.refusing ? ' (does nothing while refusing you)' : ''}</span><small>${SEATS[v.seat] ? SEATS[v.seat].does(seatPower(w, v.seat)) : ''}</small></div>` : '', seats, v.council ? line('unseat', 'Put off the council', { tip: 'They will mind it (−10)' }) : '');
    // Land.
    const held = holdingsOf(w, v);
    out.push(menuHead('Land'));
    if (!held.length && !grants.length) out.push('<div class="mrow said"><span>They hold nothing</span></div>');
    for (const p of held) out.push(menuRow(`visit:${p.id}`, `Look round ${esc(p.name)}`, { extra: `${Math.round(p.eco?.pop || 0)} people · ${headcount(p.garrison || [])} men`, tip: 'You can look, not build or give orders' }));
    if (grants.length) out.push(menuRow(`grantland:${v.id}`, 'Grant land', { extra: `${grants.length} ${grants.length === 1 ? 'place' : 'places'}`, tip: `Choose a place of yours for ${v.name} to run for you` }));
    // Demands.
    const places = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal), demand = Math.floor((v.gold || 0) / 2);
    out.push(menuHead('Demands'));
    out.push(line('demand', `Demand ${demand} gold`, { ok: demand >= DEMAND_MIN || `Their purse holds too little to ask for (${fig(v.gold || 0)} gold; at least ${DEMAND_MIN * 2} needed)`, tip: v.favours ? 'They owe you: they pay without bad blood' : `Half their purse. −15${T.dues ? ' (more for the greedy)' : ''}; refused if they are resentful` }));
    out.push(line('muster', 'Muster a host with their men', { ok: v.refusing ? `${v.name} refuses to send anyone` : kinWar(w, v) ? `${v.name} won't march against their spouse's kin, ${kinWar(w, v).name}` : v.landless ? 'They hold no land to raise men from' : !places.length ? 'You run no village to gather them at' : w.rank === 'Reeve' ? 'From the rank of Lord' : true,
      tip: `Their share of men (${LEVIES[v.levy].name.toLowerCase()} levies${seatPower(w, 'marshal') ? ', more with your marshal' : ''}). ${v.want === 'glory' ? 'They want a war: they come gladly.' : 'Called again within ten minutes, they grumble (−6).'} Taking a rival's place while their men are out wins them glory.` }));
    const foe = v.feud && w.vassals.find(x => x.id === v.feud);
    if (foe) {
      out.push(menuHead(`Their feud with ${esc(foe.name)}`), line('judge', `Judge for ${esc(v.name)}`, { tip: `+15 with them, −20 with ${foe.name}; they owe you a favour` }),
        menuRow(`v:${foe.id}:judge`, `Judge for ${esc(foe.name)}`, { tip: `+15 with ${foe.name}, −20 with ${v.name}` }),
        line('reconcile', 'Reconcile them', { extra: `${RECONCILE} gold`, ok: me.gold >= RECONCILE || `Needs ${RECONCILE} gold; you have ${fig(me.gold)}`, tip: 'Both a little pleased' }));
    }
    // Justice.
    const odds = arrestOdds(w, v);
    out.push(menuHead('Justice'), sure('arrest') ? ask(`${odds ? `About ${Math.round(odds * 100)}% they flee to their men and rise.` : 'They will come quietly.'} Every other vassal will mind it (−10).`, 'arrest', 'Yes, arrest them')
      : line('arrest', 'Arrest them', { cls: 'warn', tip: `They go to your dungeon; their places stay theirs until you take them back. ${odds ? `Defiant: about ${Math.round(odds * 100)}% they flee and rise instead.` : 'They are not defiant: they will come quietly.'}` }));
    const bar = demandWardBar(w, v);
    if (bar !== null) out.push(line('ward', 'Demand a ward', { ok: bar || true, cls: 'warn', tip: 'Their child comes to your seat until grown. While the child is with you they pay, send men and stand in no faction. They mind it, and so do your other vassals.' }));
    out.push(this.plotRow(v));
    // Your own blood, set to run a village, is still your family (a seat, a match).
    if (!v.wed && !v.spouse && v.family === 0) out.push(this.matchRowFor(v));
    return out.filter(Boolean).join('');
  },

  // Arrange a match into a great house: you pay half the dowry; the house warms to you while their kin is a content
  // vassal, and the vassal minds a war on it.
  matchRows(v, line, ask) {
    const w = this.w, me = FACTIONS[0];
    if (v.wed || v.spouse || v.family === 0 || v.landless) return '';
    const list = suitors(w, v), warm = FACTIONS.slice(1, w.bandits).filter(H => H.alive && w.knows(H.index) && !w.atWar(0, H.index)).length;
    const tip = `Wed into the house: +6 for good with them, a favour owed, and ${KIN_WARMTH} warmer from the house while they are content; they mind it (${WAR_ON_KIN}) and will not march against it if you go to war on it; one already sour with you rises with it. The proud and ambitious among the rest mind it (−3). You pay half the dowry.`;
    if (!list.length) return line('marry', 'Arrange a match', { ok: warm ? `No house likes you well enough yet (it takes ${MATCH_WARM}): send gifts` : 'You have met no house at peace with you', tip });
    return list.map(H => (this.confirm === `v:${v.id}:marry:${H.index}`
      ? ask(`${esc(v.name)} will not march against ${esc(H.name)}, their spouse's house, if you go to war with it (−15 with them), and a vassal already sour with you rises with it. ${matchCost(w, H.index)} gold, half the dowry.`, `marry:${H.index}`, 'Yes, arrange the match')
      : line(`marry:${H.index}`, `Wed into ${esc(H.name)}`, { extra: `${matchCost(w, H.index)} gold`, ok: me.gold >= matchCost(w, H.index) || `Needs ${matchCost(w, H.index)} gold; you have ${fig(me.gold)}`, tip }))).join('');
  },

  // A great vassal's claim (world/claims.js): what they say is theirs, and the grant.
  claimRows(v, line, ask) {
    const w = this.w, p = claimOn(w, v);
    if (!isGreat(v) || !p) return '';
    const held = w.vassals.find(o => o.id === p.vassal);
    const cost = held ? `${held.name} loses it and minds it (−${-CLAIM.lost})` : 'you no longer run it yourself';
    return this.confirm === `v:${v.id}:claim` ? ask(`${esc(p.name)} becomes theirs (+${CLAIM.grant + w.grantFavour(p)}); ${esc(cost)}.`, 'claim', 'Yes, grant it')
      : line('claim', `Grant ${esc(p.name)}, which they claim`, { tip: `+${CLAIM.grant + w.grantFavour(p)} with them; ${cost}; the proud and ambitious among the rest mind it (−${-CLAIM.rivals}).` });
  },

  // Raise them a title: one below your own rank, kept for good.
  titleRow(v, line) {
    const w = this.w, k = (v.title || 0) + 1, top = titleCap(w), T = TEMPERS[v.temper];
    if (k >= TITLES.length) return '';
    const name = titleName(v, k), seat = holdingsOf(w, v)[0];
    const why = v.landless ? 'They hold no land to take a title from' : k > top ? `From the rank of ${TITLES[k].from.toLowerCase()} you can make ${TITLES[k].name.toLowerCase()}s` : '';
    const trade = k === GREAT ? ' A duke is a great vassal: twice the men when called and a quarter more in dues, but they claim a place near their lands as theirs by right, and press it if you leave it.' : v.title ? '' : ` A titled vassal sends ${Math.round((TITLED.levy - 1) * 100)}% more men when called but pays ${Math.round((1 - TITLED.dues) * 100)}% less in dues; in a faction against you their men count double, and every vassal minds harm done to them half again as much.`;
    return line('title', `Make them ${name}${seat ? ` of ${esc(seat.name)}` : ''}`, { extra: 'free', ok: why || true, tip: `Free, and for good: +${10 * (T.honour || 1)}${T.honour ? ' (the proud twice over)' : ''}; the proud and ambitious among the rest mind it (−4).${trade}` });
  },

  // The feast, one card: who comes, what it costs, what it gives, before you commit (specs/V2_4_ACTIONS.md 2.1).
  feastCard() {
    const w = this.w, F = this.feast, P = feastPlan(w, 0, [...F.ask]);
    if (!P.seat) return `${heading('A feast', 'feast:no')}<p class="sub">${esc(P.why)}.</p>`;
    const coming = P.houses.filter(h => !h.declines), n = P.guests.length;
    const who = [P.court.length && `your court ${P.court.length}`, P.vassals.length && `your vassals ${P.vassals.length}`, P.captains.length && `your captains ${P.captains.length}`,
      ...coming.map(x => `${FACTIONS[x.h].name} ${x.people.length}`)].filter(Boolean);
    const foes = P.rivals.map(([a, b]) => `${a === P.host ? 'You' : a.name} and ${b === P.host ? 'you' : b.name} are rivals: ${a === P.host || b === P.host ? 'it will sour the evening for both' : 'both will be the worse for it'}.`);
    const no = P.houses.filter(h => h.declines).map(x => `${FACTIONS[x.h].lord} would decline.`);
    const ticks = F.choosing ? askable(w, 0).map(h => `<div class="prow" data-act="feast:ask:${h}"><span class="box${F.ask.has(h) ? ' on' : ''}"></span><div class="grow"><b>${esc(FACTIONS[h].name)}</b>${declines(w, h, 0) ? '<div class="sub">would decline</div>' : ''}</div></div>`).join('') || '<p class="sub">No house is at peace with you and free to come.</p>' : '';
    return `${heading(`A feast at ${esc(P.seat.name)}`)}<p>${esc(cap(who.join(' · ') || 'nobody yet'))} <span class="sub">(${plural(n, 'guest')})</span></p>
      <div class="nums">${num('gold', fig(P.cost.gold), '', 'Gold')}${num('food', fig(P.cost.food), '', `Food: ${P.seat.name} has ${fig(P.have)}`)}</div>
      <p class="good-words" title="${P.hosted ? 'You host in person' : 'You are away with an army'}">Each guest +${Math.round(P.warm)} toward you for ${Math.round(COURT_T.feastFade / 60)} minutes</p>
      ${foes.map(t => `<p class="bad">${esc(t)}</p>`).join('')}${no.map(t => `<p class="sub">${esc(t)}</p>`).join('')}
      <div class="acts">${btn('feast:hold', 'Hold the feast', { on: P.ok, why: P.ok ? '' : P.why })}${btn('feast:choose', 'Choose guests', { on: !!F.choosing })}${btn('feast:no', 'Not now')}</div>${ticks}`;
  },

  peopleClick(act, a) {
    const w = this.w, [id, x, y] = a, done = () => { this.update(true); return true; };
    if (act === 'shut') { this.pick = null; this.menu = this.confirm = null; return done(); }
    if (act === 'plot') { this.plotAct(id, x); return done(); }
    if (act === 'why') { this.why = !this.why; return done(); }
    if (act === 'grantland') { this.confirm = `grantland:${id}`; return done(); }
    if (act === 'others') { this.others = !this.others; return done(); }
    // (an act that closes the list it came from)
    const said = r => { this.menu = null; this.say(r); return done(); };
    if (act === 'match') {
      const p = personOf(w, +id), r = p ? lesserMatch(w, p) : { ok: false, why: 'Nobody to match' };
      if (!r.ok) { this.refuse(r.why); return true; }
      const words = `${p === lordOf(w, 0) ? 'You are' : `${p.name} is`} wed to ${r.spouse.name}, of a lesser family.`;
      w.chron(words);
      w.log(words, 1);
      this.menu = null;
      this.hooks.flash?.(words, true);
      return done();
    }
    if (act === 'feast') {
      this.menu = null;
      if (!id) { this.feast = { ask: new Set(), choosing: false }; return done(); }
      if (id === 'no') this.feast = null;
      else if (id === 'choose') this.feast.choosing = !this.feast.choosing;
      else if (id === 'ask') { const h = +x; if (!this.feast.ask.delete(h)) this.feast.ask.add(h); }
      else if (id === 'hold') { const r = holdFeast(w, 0, [...this.feast.ask]); this.say(r); if (r.ok) this.feast = null; }
      return done();
    }
    if (act === 'kin') {
      const q = personOf(w, +id);
      if (!q) { this.refuse(`No such person (${id}).`); return true; }
      return said(x === 'unseat' ? w.unseatKin(q) : w.seatKin(q, y));
    }
    if (act === 'gift') return said(giftPerson(w, +id));
    if (act === 'school') { const r = schoolMage(w, +id, { p: w.byId[y], kind: x }); return said(r.ok ? { ok: true, text: `Sent to the ${BUILDINGS[x].name} of ${w.byId[y].name}.` } : { ok: false, text: r.why }); }
    if (act === 'foster') return said(askFoster(w, +id));
    if (act === 'wardhome') return said(sendWardHome(w, +id));
    if (act === 'back') return said(backByYou(w, +id, +x));
    if (act === 'release') return this.sure(`release:${id}`) ? said(releaseCaptive(w, +id)) : done();
    if (act === 'insult') return this.sure(`insult:${id}`) ? said(w.insultByYou(+id)) : done();
    if (act === 'v') {
      // v:vassal:act[:arg]. Arrests, taking land back, a match and a claim ask twice.
      const v = w.vassals.find(o => o.id === +id);
      if (!v) { this.refuse(`No such vassal (${id}).`); return true; }
      const key = ['v', ...a].join(':');
      if (['arrest', 'revoke', 'marry', 'claim'].includes(x) && !this.sure(key)) return done();
      this.confirm = null;
      // Their men are called by the Muster sheet, with only their share ticked.
      if (x === 'muster') { this.hide(); this.hooks.muster({ vassal: v.id }); return true; }
      const r = w.vassalAct(v, x, x === 'grant' || x === 'revoke' ? w.byId[y] : y);
      // (dues and levies step by step: the list stays for the next step)
      if (!/^(dues|levy)/.test(x)) this.menu = null;
      this.say(r);
      return done();
    }
    return false;
  },
};
