import { syncWallView } from './world/places.js';
// The campaign: one world map, and a zoom into any place on it. Your villages are the
// full village game; meetings on the road and attacks on other places become field
// battles you fight (or auto-resolve). URL option: ?seed=123 for a fixed map.
import { inHomeland, kingsEnd } from './world/homeland.js';
import { look, dayDial, DAY } from './look.js';
import { createStage } from './stage.js';
import { TownLabels } from './townlabels.js';
import { lootSize, lootWords } from './world/relief.js';
import { showOrderHint } from './ui/orderhint.js';
import { RoadView, placeRoad } from './roadview.js';
import { makeHeight, drawGround, plantTrees, drawTrees, HOMES } from './terrain.js';
import { Battle, TYPES, seated, gathered, manned } from './battle.js';
import { BattleView, keepModel } from './view.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { banners, before, after } from './ui/battlecampaign.js';
import { resultCard, menOf } from './ui/battleresult.js';
import { TownView } from './townview.js';
import { TownHud } from './townhud.js';
import { UNMARCHED } from './world/arriere.js';
import { thinkAI, unwatched } from './ai.js';
import { attachSiege } from './siegeui.js';
import { SiegeView } from './siegeview.js';
import { addCopses, makeRiver, carveRiver, pickWeather } from './battlefield.js';
import { landMask, drawCover } from './scenery.js';
import { FieldView } from './fieldview.js';
import { rng } from './noise.js';
import { World, headcount, ownerOf, FACTIONS, walledPlace, capWhy, capMore, ONE_SIDED, verb } from './world/world.js';
import { why } from './ui/why.js';
import { fedAt, homeland, foodLeft, wagonFrom, sendWagon, cartsNear, escort, runCheck, sendRun, canRecallRun, recallRun, loadText, spareFood, winterAbroad, WINTER_EAT, CARRY } from './world/supply.js';
import { worksAt, startWork, WORKS } from './world/works.js';
import { WARES, buyCheck, buy, isMarket, priceAt, elitePay } from './world/treasury.js';
import { stageOf, STANCE } from './world/rivals.js';
import { DECREES, decreeCheck, toggleDecree, canDecree } from './world/decrees.js';
import { hostCards, hostClick, MusterSheet } from './mustersheet.js';
import { hostsIn, freeMagesAt } from './world/muster.js';
import { northNote } from './world/north.js';
import { canSave, saveGame, exportCurrent, loadSlot, loadGame, clearSave, snapshot as saveData, markClean, lastSaved, unsaved, unsavedNotice } from './world/save.js';
import { menu } from './ui/menu.js';
import { TEST_RANKS, QUEST_WORLDS, makeTestCampaign } from './world/testsaves.js';
import { QUESTS, questOf, updateQuest, questNow, questView, readQuest, saveQuest } from './world/quests.js';
import { turnOut } from './world/militia.js';
import { KINDS, faceOf, familyRow, BLURB, miniFace } from './world/realm.js';
import { BUILDINGS, TEMPLATES, carry, combineUnits } from './economy.js';
const ghostKind = k => k === 'road' || k?.startsWith('tpl:') ? null : k;
import { worth, FOCUS_NAMES, WEALTH, builtCount } from './world/holdings.js';
import { offer, wage, fullWage, hire as hireCompany, release, marchTo } from './world/companies.js';
import { nameOf, lordOf, married, isGrown, personOf, firstName, SUCCESSION_T } from './world/people.js';
import { vassalOf, holdingsOf, living, prisoners, opinion, outlook, duesShare, levyShare, DUES, LEVIES, TEMPERS, WANTS, SEATS, GIFT, RECONCILE, moodWord, moodColor, graceWords } from './world/vassals.js';
import { GOALS, updateGoals, goalNow, goalAt, goalDone, northGoals, neighbourGoal, updateNeighbour } from './world/goals.js';
import { coronation } from './world/events.js';
import { canPress, confirmCard, claimLine, houseClaimLine } from './world/crown.js';
import { trialOffer, trialCard } from './world/trial.js';
import { alerts, nagShown, nagDismiss } from './world/alerts.js';
import { FOLK_T, folkCard, amongThem, amongVeterans } from './world/folk.js';
import { cleanName, SKILLS, levelOf } from './world/lordt.js';
import { getsAway, takenWords, lordWhere, lordTip, sheetLine, himOf } from './world/lordsheet.js';
import { makeMage, mageWord, withMages, mageLevel, waitingAt } from './world/mages.js';
import { schoolView, toggleTake, schoolAt, schoolMage, schoolOfKind, canSchool, plainWaiting } from './world/schools.js';
import { lordName, afterBattle, captainLine, captainMemory, ridersLine, fieldRiders, seatMages, markAllies, holdsLine, heldThere, holdsWords, moveTargets, whyNotMove, moveCaptive, freesWords, ridersOfArmy, captainOf, riderHover } from './world/captains.js';
import {  } from './world/people.js';
import { atLeast } from './world/chores.js';
import { pageHtml, TICK } from './world/yearpage.js';
import { ico } from './icons.js';
import { RealmScreen } from './realmscreen.js';
import { CampaignHud, placeOwnerLine } from './ui/campaignhud.js';
import { MOMENTS, painting } from './ui/moments.js';
import { portrait, meetBody, offerBody, crownMark, rankBody, successionBody, endBody } from './ui/cards.js';
import { openRunLog, logOn, setLogOn } from './world/runlog.js';
import { scoutReport } from './world/scout.js';
import { charterAhead, charterLine } from './world/charters.js';
import { lodeCard, academyView, startTraining, mageList } from './world/wyrd.js';
import { actions as dipActions, act as dipAct, mood, grudgeLines, warCost, houseFigures, envoyLine, houseOpinion, matchWords } from './world/diplomacy.js';
import { houseWhy, familyMark } from './world/opinion.js';
import { eyesOnYou, minutes, pounceOf } from './world/pounce.js';
import { unreadDeclarations, warOf } from './world/warbook.js';
import { peaceList, peaceKey, proposeTerm, warView, warChips, duesLine } from './warpanel.js';
import { WorldView } from './world/worldview.js';
import { WorldControls } from './world/worldcontrols.js';
import * as THREE from 'three';
import { LOD } from './models.js';
import { audio } from './audio.js';
import { unlocked, ahead } from './ui/unlocks.js';
import * as news from './ui/news.js';
import { showLoadFailure, download } from './ui/loadfail.js';
import { nudge } from './ui/nudge.js';
import { updateSeasonRing, seasonEmblem } from './ui/seasonring.js';
import { fileName } from './world/saveslots.js';
import { kingLine, kingHost, lairOf } from './world/outlaws.js';
import { afterDuel, rivals, courtWord } from './world/ties.js';
import { wardLine } from './world/court.js';
import { prepareHeroes } from './heropreparation.js';
import { openHonours, closeHonours, honoursOpen } from './honoursheet.js';
import { wordsFor } from './world/honourst.js';
import { armyHonour, hallHonour, hereHonours, whyBy, honourNames } from './world/honours.js';
import { jarlOf } from './world/homeland.js';

const params = new URLSearchParams(location.search);
// Your lord as the front page's form made them (specs/V2_7_YOUR_LORD.md rule 5): ?lord=, ?look= and ?lean=. Anything
// missing or malformed takes the default, and what was malformed is said.
function lordFromUrl() {
  const pick = (key, ok, other) => { const v = params.get(key); if (v === null || ok(v)) return v ?? other; console.warn(`[new campaign] ?${key}=${v} is not understood; using ${other || 'a rolled name'}`); return other; };
  return { name: pick('lord', v => v === cleanName(v), ''), look: pick('look', v => v === 'player' || v === 'player-f', 'player'), bent: pick('lean', v => SKILLS.includes(v), 'stewardship') };
}
// ?continue picks up the saved campaign (?continue=test the test one); ?test=lord, count,
// duke or king makes a fresh test campaign at that rank; otherwise a new one, on ?seed= if given.
// A save that can't be opened is never a reason to start a new campaign: say so and keep the data (ui/loadfail.js).
const slot = params.has('continue') ? loadSlot(params.get('continue') === 'test') : null;
if (slot && slot.status !== 'ok') await showLoadFailure(slot, { test: params.get('continue') === 'test' });
// ?quest=sorcerer, knights or north: a feature quest (world/quests.js), carried on from its own slot unless it is
// over or &new asks for it afresh. (A quest by a name nobody knows goes back to the title: it must never begin a
// campaign that would save over yours.)
if (params.has('quest') && !QUESTS[params.get('quest')]) { location.replace('index.html'); await new Promise(() => {}); }
const questKey = params.get('quest');
const keptQuest = questKey && !params.has('new') ? readQuest(questKey) : null;
const loaded = slot ? slot.data
  : questKey ? keptQuest || await testCampaign(questKey)
  : TEST_RANKS[params.get('test')] ? await testCampaign(params.get('test')) : null;
async function testCampaign(key) {
  const note = document.createElement('div');
  note.className = 'test-making';
  document.body.appendChild(note);
  const T = TEST_RANKS[key] || QUEST_WORLDS[key], what = QUEST_WORLDS[key] ? `the quest “${T.name}”` : `a ${T.name} test campaign`;
  const say = m => { note.textContent = `Preparing ${what}: ${Math.round(m / T.minutes * 100)}%…`; };
  say(0);
  await new Promise(r => setTimeout(r, 50));
  const data = saveData(await makeTestCampaign(key, say));
  note.remove();
  return data;
}
const seed = loaded ? loaded.seed : +params.get('seed') || Math.floor(Math.random() * 1e6);

const canvas = document.getElementById('view');
const stage = createStage(canvas);
const labels = new TownLabels(canvas);
const $ = id => document.getElementById(id);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let paused = true, speed = 1;
// A ceremony (a new rank, the coronation) plays at normal speed whatever speed is set, then speed returns.
// It is timed in frames (each capped at 0.1 s), so a stall while a new map is built does not eat it.
let ceremonyLeft = 0;
const ceremony = ms => { ceremonyLeft = Math.max(ceremonyLeft, ms / 1000); };
const pace = () => (ceremonyLeft > 0 ? 1 : speed);
const ceremonyStep = dt => { ceremonyLeft = Math.max(0, ceremonyLeft - dt); };   // one frame's worth (checks() steps it by hand)
let mode = 'world', current = null;     // current: the village or battle on screen
let selected = null;                    // on the world map: an army or a place
let lordOpen = false;                   // your realm's card, from your portrait
let hud = null, townHud = null;
const asks = [];                        // decisions waiting for the player, oldest first
function queueWarNotice() {
  if (!asks.some(a => a.kind === 'warNotice')) asks.unshift({ kind: 'warNotice' });
}
const bundles = new Map();              // place → its drawn village, made on first visit

const hooks = {
  watching: () => (mode === 'town' ? current.poi : null),
  levelUp: text => flash(text, true),   // (a mage's new level, and where it came from)
  // A fight with nothing in doubt is a notice, not a halt (World.oneSided); the rest are put to you.
  ask: enc => { if (enc.auto !== undefined) oneSidedNotice(enc); else asks.push({ kind: 'encounter', enc }); },
  notice: text => notify(text),
  settled: (enc, text, won) => { const n = notices.get(enc); if (n) n.settle(text, won); else notify(text, { good: won }); },
  townAttacked: (p, army) => {
    audio.play('horn'); // audio: horn
    const here = mode === 'town' && current.poi === p, t = p.town;
    // A band your men there outweigh many times over does not stop the game: a notice, and the way there if you want it.
    const foes = t.attackers.filter(g => !g.leaving && g.mode !== 'hold').flatMap(g => g.regs);
    const theirs = t.strength(foes), ours = t.strength(t.garrison());
    const raid = army?.mode === 'raid';
    if (!raid && !here && ours >= theirs * ONE_SIDED.ratio) {
      const n = foes.reduce((k, r) => k + r.alive, 0);
      notify(`${n} men attack ${p.name}; your garrison there far outweighs them.`, { button: 'Take command', run: () => enterTown(p), secs: 12 });
      return;
    }
    // A raid at 4× can be over in six real seconds: drop to 1× and say so (QC round 3).
    if (speed > 1) { speed = 1; flash(`${p.name} is attacked: the game drops to normal speed.`); }
    if ((raid || !here) && !asks.some(a => a.kind === 'alarm' && a.poi === p)) asks.push({ kind: 'alarm', poi: p, raid });
  },
  fell: p => {
    if (mode === 'town' && current.poi === p) showWorld();
    dropBundle(p);
  },
  captured: () => {},
  // A new place, and many already in your own hand: rule it or grant it (World.offerRule).
  ruleOffer: (p, why) => asks.push({ kind: 'taken', poi: p, why }),
  // A place given up by a peace: whoever was looking at it is back on the map, and it is drawn anew.
  ceded: p => {
    if (mode === 'town' && current.poi === p) showWorld();
    dropBundle(p);
  },
  granted: p => {
    if (mode === 'town' && current.poi === p) showWorld();
    dropBundle(p);
    selected = p;
  },
  // A place you stormed is won, beaten off, or given up.
  stormEnded: (p, won, chose) => {
    fightSeen = performance.now();   // the calm after a fight starts here, frames or not
    const here = mode === 'town' && current.poi === p;
    if (won && p.gone) {   // an outlaw hideout: razed, nothing left to hold (world.js razeStormed)
      if (here) resultCard({ ...stormResult(`The outlaw camp in ${p.wood} is razed`), go: () => { showWorld(); dropBundle(p); } });
      else dropBundle(p);
      return;
    }
    if (won) {
      if (here) {
        // (read before the village's own screen replaces the storm's, and shown over it)
        const card = stormResult(`Victory at ${p.name}`);
        setMode('town', townBundle(p));
        resultCard({ ...card, go: () => {} });
      }
      else if (!p.undecided) asks.push({ kind: 'news', title: `${p.name} is taken`, text: 'Your army has stormed it. It is yours now, with whatever is left standing.' });
      return;
    }
    if (here) {
      if (chose) { showWorld(); dropBundle(p); }
      else resultCard({ ...stormResult(`Defeat at ${p.name}`), go: () => { showWorld(); dropBundle(p); } });
    } else dropBundle(p);
  },
  // (the end cards' "New campaign" goes to the title page, where one is made: a reload of a ?continue page would only
  // open the old save again)
  ended: winner => {
    const toTitle = () => { location.href = 'index.html'; };
    audio.setMood(winner === 0 ? 'victory' : 'defeat'); if (winner === 0) audio.play('bells'); // audio
    if (winner !== 0 && world.options.ironman) clearSave(world.options.test);   // ironman: a lost campaign is gone
    if (winner !== 0) return showEnd(world.part === 2 ? 'The north has taken all you built' : 'Your last village has fallen', false, toTitle);
    if (inHomeland(world)) return showEnd('The Winter Throne has fallen', true, toTitle, kingsEnd(world));
    if (world.part === 2) return showEnd('The north is broken', true, toTitle);
    // Crowned: the end of Part 1. First the coronation at Kingsbridge, where you choose how the
    // realm remembers the day (events.js coronation); then the victory card breaks, and the wall with it.
    audio.play('crown'); // audio
    const ev = coronation(world);
    ev.then = text => showResult(`You are ${lordOf(world, 0)?.sex === 'f' ? 'Queen' : 'King'}`, text, 'Continue', () => crownedThenNorth(), true, null, { key: 'rank-king', opens: ['Royal decrees'] });
    asks.unshift({ kind: 'choice', ev });
  },
  herald: msg => herald(msg),
  // Your lord has died (world/succession.js): the big card, before anything else that waits.
  succession: card => asks.unshift({ kind: 'succession', card }),
  // The Gate has fallen and Norrhold lies open: the map is made again with the new land on it.
  homeland: () => remapWorld(),
  // Peace takes back the war news that is still up or waiting: "declares war" must not outlive the war.
  peace: h => {
    for (let k = heraldQueue.length - 1; k >= 0; k--) if (heraldQueue[k].house === h && /declares war/.test(heraldQueue[k].title)) { if (k) heraldQueue.splice(k, 1); else $('herald').classList.remove('show'); }
    for (const l of [...$('log').children]) if (l.dataset.base === `${h.name} has declared war on you!`) l.remove();
  },
  rankUp: what => { ceremony(8000); audio.play(what === 'hall' ? 'title' : 'rankup'); }, // audio: a new rank, or a knights' hall standing
  sound: name => audio.play(name), // audio: realm news from the world files
  // The first mage walks out of the Academy's door, if you are there to see it, with the sound of his bolt after the
  // bells (world/wyrd.js firstMage).
  mageOut: (p, m) => {
    audio.preloadSpells(); // audio
    setTimeout(() => audio.play('bolt'), 1200); // audio
    if (mode === 'town' && current?.poi === p) current.townView.mageWalk(m.sex);
  },
  offer: o => asks.push({ kind: 'offer', ...o }),
  warNotice: queueWarNotice,
  leagueVictory: members => asks.push({ kind: 'leagueVictory', members }),
  choice: ev => { audio.play(String(ev.id).startsWith('petition') ? 'petition' : 'scroll'); asks.push({ kind: 'choice', ev }); }, // audio
  yearPage: page => { audio.play('scroll'); asks.push({ kind: 'year', page }); },   // the winter page (world/yearpage.js)
  claim: card => asks.unshift({ kind: 'claim', card }),   // the realm answers your claim (world/crown.js)
};
const world = loaded ? await (async () => { try { return loadGame(loaded, hooks); } catch (e) { console.error('load failed', e); return showLoadFailure({ status: 'failed', reason: `it loaded with an error (${e.message})`, raw: slot?.raw }, {}); } })() : new World(seed, hooks, { size: params.get('size') || 'normal', aggression: params.get('aggression') || 'normal', ironman: params.get('ironman') === '1', lord: lordFromUrl() });
if (unreadDeclarations(world).length) queueWarNotice();
// The seasons and the day turn on the campaign's clock (look.js), but a fight in a village or
// town you are watching keeps the hour it began at, deployment and all, so a storm that forms
// up at dusk isn't fought in the dark. (A field battle stops the world's clock anyway.) Once
// it is over the light catches up with the clock over five seconds rather than jumping.
let foughtAt = null, catchUp = null;
look.clock = () => {
  const b = mode === 'town' && current?.town?.battle;
  const on = b && b.winner === null && (b.deploying || b.regs.some(r => r.side === 1 && !r.gone && r.alive > 0));
  if (on) { foughtAt ??= catchUp ? look.clock.shown : world.time; catchUp = null; return (look.clock.shown = foughtAt); }
  if (foughtAt !== null) { catchUp = { from: foughtAt, at: world.time }; foughtAt = null; }
  const k = catchUp ? Math.min(1, (world.time - catchUp.at) / 5) : 1;
  if (k >= 1) catchUp = null;
  return (look.clock.shown = catchUp ? catchUp.from + (world.time - catchUp.from) * k : world.time);
};

// A lord's words or big news, shown for a while at the top without stopping the game.
const heraldQueue = [];
// (`msg.card`: said on a card of its own instead, a rank's, or a moment's the first time)
function herald(msg) { if (msg.card === 'rank' || msg.card && !world.moments?.[msg.card]) return; heraldQueue.push(msg); if (heraldQueue.length === 1) showHerald(); }
function showHerald() {
  const msg = heraldQueue[0];
  if (!msg) return;
  // A herald comes from a house, or from one of your vassals ({ name, color }, no portrait).
  const el = $('herald'), h = msg.house || { name: msg.title, color: '#8a6a3a' };
  el.style.setProperty('--hc', h.color);
  // (a person's face where the news is of one; a great house's is its lord's)
  const who = msg.person || (h.index !== undefined && !h.bandit && lordOf(world, h.index)) || h;
  el.innerHTML = `<div class="face">${msg.season === undefined ? faceOf(who, world) : seasonEmblem(msg.season)}</div><div><h4>${msg.title}</h4><p>${msg.text}</p></div>`;
  el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { heraldQueue.shift(); showHerald(); }, 500); }, 7500 + Math.max(0, (msg.text || '').length - 140) * 40);   // a long herald stays longer
}

// The odds on the card are auto-resolve's. Where storming it yourself goes far better, it says so
// (world.js STORMED).
export const stormLine = o => (o.chance >= 0.65 || !o.led ? '' : o.led === 'likely'
  ? '\n\nThat is if the captains fight it. It has no walls: storm it and give the orders yourself, and it is likely to fall.'
  : '\n\nThat is if the captains fight it. It has no walls: storm it and give the orders yourself, and your chances are better than that.');
// What is at stake for yours riding into the fight on the card (V2-6 rule 2). A trial of arms takes and kills nobody
// (captains.js fates).
export function riskLines(w, riding, enc) {
  const me = lordOf(w, 0), lordIn = riding.includes(me), kin = riding.filter(q => q !== me && q.kind === 'kin');
  if (!lordIn && !kin.length) return [];
  if (enc.trial !== undefined) return ['A trial of arms: nobody of yours is killed or taken. Any who would fall or be taken are hurt instead, and no grudge is kept.'];
  const risk = [];
  if (lordIn) {
    // (prowess makes a beaten lord harder to take: lordsheet.js)
    const keep = 1 - getsAway(w, me);
    risk.push(`At risk for you: if beaten you ${keep < 1 ? 'may be' : 'are likely to be'} taken (${takenWords(SUCCESSION_T.lordFate.standing.beaten[1] * keep)}), and you can be killed only if your guard is cut down to the last man (in auto-resolve, only if half your men are lost).`);
  }
  for (const q of kin) risk.push(`${firstName(q.name)} rides with this host: beaten, ${q.sex === 'f' ? 'she' : 'he'} may be taken.`);
  return risk;
}
// What each answer on the attack card does (world.js blockade, burnFields, treat, pullBack).
export const ENCOUNTER_TIPS = {
  'Storm it': 'Go into the place and fight for it yourself: you give the orders',
  'Fight it': 'Fight the battle yourself: you give the orders',
  'Leave it to the captain': 'Your captain fights it while you carry on elsewhere; you can take command at any moment',
  'Auto-resolve': 'Settle it at once, by the odds said above',
  'Treat with them': 'Pay for the place: it becomes yours and nobody fights',
  'Starve them out': 'Camp outside until their food runs out. Your army eats too: keep it supplied',
  'Burn the fields': 'Burn their farms and most of their grain without storming. You lose a few men, their house resents it, and your army stays outside',
  'Pull back': 'March away without a fight',
};
// Sends the selected army to place p (the right-click, and the March buttons on a place's card).
function orderTo(p) {
  if (!selected || !selected.units || selected.side !== 0) return;
  if (world.canEnterHolding(selected, p)) {
    const a = selected;
    world.enterHolding(a, p, a.last);
    selected = a.gone ? p : a;
    panelKey = null;
    return;
  }
  if (p.units) {
    if (world.pursue(selected, p)) flash(`${selected.name} will intercept ${p.name} on the road.`, true);
    else flash('Your army cannot reach that party by an open road.');
    return;
  }
  // A great house's place you are at peace with: attacking it means war, so ask first.
  if (p.owner !== null && p.owner !== 0 && !FACTIONS[p.owner]?.bandit && !world.atWar(0, p.owner) && !world.friendly(p)) { asks.push({ kind: 'war', army: selected, poi: p }); return; }
  // Already waiting outside a place it may now attack (war declared since): attack it.
  if (selected.at === p && !selected.path.length && world.canAttack(0, p)) { selected.musterFor = selected.parted = selected.held = null; world.arrive(selected, p); return; }
  if (!world.order(selected, p)) flash(selected.retreating ? 'They are falling back and will not turn yet.' : 'They are already there.');
  else selected.musterFor = selected.parted = selected.held = null;   // your order now: no longer a column of a muster (world/muster.js)
}

let worldView = new WorldView(stage, world);
const worldControls = new WorldControls(stage.camera, canvas, worldView, {
  togglePause: () => { paused = !paused; },
  setSpeed: s => { speed = s; paused = false; },
  select: it => { selected = it; },
  hasSelection: () => !!selected,
  order: p => orderTo(p),
  canIntercept: e => world.canPursue(selected, e),
  enter: p => enterTown(p),
  hint: (p, x, y) => showOrderHint(world, selected, p, x, y),
});

// ---- your villages ----

// look: a vassal's village to look round (world.viewTown), not kept between visits.
// A knight's village is "Sir X's village"; a sworn house's place is "held by House Y".
const heldBy = r => (r.index !== undefined ? `held by ${r.name}` : `${r.name}'s village`);
function townBundle(p, look = null) {
  const old = !look && bundles.get(p);
  if (old && old.town === p.town) return old;
  if (old) dropBundle(p);
  const town = look ? look.town : p.town, heightAt = look ? look.heightAt : p.heightAt;
  const scene = stage.newScene();
  // Its roads run out from the keep toward the places they lead to (scenery.js).
  const trees = look ? look.trees : p.trees;
  // ... and its lanes off them, where a place was laid out with them (places.js).
  const roads = (p.roadAngles || []).map(a => ({ pts: [[0, 0], [Math.sin(a) * 400, Math.cos(a) * 400]], width: 6 })).concat(town.lanes || []);
  const land = landMask(p.seed, { homes: [{ x: 0, z: 0 }], roads, wear: [{ x: 0, z: 0, r: 24 }] });
  drawGround(scene, heightAt, p.seed, { land });
  drawTrees(scene, heightAt, trees);
  drawCover(scene, heightAt, p.seed, { land, trees, avoid: (x, z) => Math.hypot(x, z) < 16 });
  const view = new BattleView(scene, town.battle, heightAt, { capacity: 400, keeps: false });
  const townView = new TownView(scene, town, heightAt, rng(p.seed + 11));
  const st = { placing: null, hoverAt: null, selected: null, man: null, roadFrom: null };   // man: the villager clicked
  const b = { kind: 'town', poi: p, town, scene, view, townView, roadView: new RoadView(scene, town, heightAt), st, heightAt, look: !!look,
    // short, to fit the top bar; who holds it is in the panel and the tooltip
    title: look ? `${p.name} · looking round` : null, holder: look ? `${p.name}, ${heldBy(town.readOnly)}: you may look, not build or give orders` : null };
  b.hooks = {
    togglePause: () => { paused = !paused; },
    setSpeed: s => { speed = s; paused = false; },
    selectionChanged: sel => { if (sel && sel.size) st.selected = st.man = null; },
    selectCard: (r, add) => b.controls.setSelection([r], add),
    focus: r => b.controls.focus([r]),
    watchOnly: () => !!look,   // a look-round: nothing to select or order (controls.js)
    startPlacing: kind => { if (look) return; st.placing = kind; st.roadFrom = null; st.selected = st.man = null; b.controls.setSelection([]); },
    pullBack: () => world.endStorm(p, true),
    // While you storm this place the screen is the battle's (hud.js): who leads each side, and the way out.
    fight: () => {
      const h = town.hostile;
      if (!h || look) return null;
      b.was ||= { ...before(world, town.battle), men: [...(h.men || [])] };
      return {
        banners: () => { const sides = banners(world, town.battle, { theirs: h.owner, names: [h.army, h.where] }); b.faces = sides.map(x => x.face); return sides; },
        fallBack: () => world.endStorm(p, true),
        note: () => { const n = town.buildings.filter(o => o.state === 'ruined').length; return n ? `${n} of their buildings burned` : ''; },
      };
    },
    templates: () => world.rank !== 'Reeve',
    goal: () => (questOf(world) ? questNow(world) : goalNow(world) && { ...goalNow(world), aside: neighbourGoal(world)?.text }),
    need: key => campHud.toggle(key),
    opened: () => campHud.open,
    unlocked: key => unlocked(world, key),
    ahead: key => ahead(world, key),
    companies: () => (world.companies || []).map(c => {
      const road = c => { const secs = marchTo(world, c, p), at = world.byId[c.home]?.name; return secs > 0 ? `marches from ${at}, about ${Math.max(1, Math.round(secs / 60))} min` : `waits at ${at}`; };
      const o = offer(world, c, 0), boss = c.employer !== null && c.employer !== undefined ? FACTIONS[c.employer] : null;
      const where = world.byId[c.home]?.name;
      return { id: c.id, known: c.employer === 0 || !!world.byId[c.home]?.seen, name: c.name, size: c.size, unit: TYPES[c.key].name.toLowerCase(), wage: c.employer === 0 ? wage(c) : fullWage(c), ok: o.ok, why: o.why,
        // (a company marches to you from where it waits: say how far, so a hire is weighed before it is paid for)
        status: c.employer === 0 ? 'in your service' : `${o.ok ? `${o.price} gold${o.outbid ? ` (outbid ${boss.name})` : ''}` : o.why}${where ? ` · ${road(c)}` : ''}` };
    }),
    hireCompany: id => { const c = world.companies.find(o => o.id === id); return hireCompany(world, c, 0, p); },
    companyOf: r => { const c = (world.companies || []).find(c => c.employer === 0 && c.name === r.name); return c && { ...c, captain: nameOf(world, c.captainPid), wage: wage(c) }; },
    dismissCompany: r => { const c = (world.companies || []).find(o => o.employer === 0 && o.name === r.name); if (c) release(world, c, 'dismissed'); },
    findDeposit: n => { Object.assign(b.controls.cam, { x: n.x, z: n.z, dist: Math.min(b.controls.cam.dist, 70) }); townView.markDeposit(n); },
    // The village's tax as the campaign reckons it (World.taxOf): with its market's dues and the kind of place.
    tax: () => ({ gold: world.taxOf(p) * 60, ...world.taxMultipliers(p) }),
    academy: () => academyView(world, p),
    academyTrain: () => startTraining(world, p),
    mages: () => mageList(world, 0).map(m => ({ ...m, face: faceOf(personOf(world, m.pid), world) })),
    mageWaiting: kind => plainWaiting(world, 0).map(m => ({ pid: m.pid, name: m.name, level: mageLevel(m), at: waitingAt(world, m)?.name, ...canSchool(world, m.pid, { p, kind }) })),
    schoolMage: (pid, kind) => { const to = kind ? schoolAt(world, 0, schoolOfKind(kind)) : []; const spot = to.find(b => b.p === p) || to.find(b => canSchool(world, pid, b).ok) || to[0]; return spot ? schoolMage(world, pid, spot) : { ok: false, why: 'No such school in your realm' }; },
    openMage: pid => realm.showMage(pid),
    school: kind => schoolView(world, p, kind),
    schoolTake: kind => toggleTake(world, p, kind),
    findBuilding: g => { Object.assign(b.controls.cam, { x: g.x, z: g.z, dist: Math.min(b.controls.cam.dist, 70) }); b.controls.setSelection([]); st.selected = g; st.man = null; },
    findAttackers: () => b.controls.focus(town.attackers.flatMap(g => g.regs).filter(r => !r.gone && !r.routing)),
    place: (g, e) => {
      if (!st.placing) return false;
      if (town.hostile) { st.placing = null; return true; }
      if (!g) return true;
      if (st.placing === 'road') { placeRoad(town, st, g, e, townHud); return true; }
      const res = st.placing.startsWith('tpl:') ? town.placeTemplate(st.placing.slice(4), g.x, g.z) : town.place(st.placing, g.x, g.z);
      if (res.ok && res.message) townHud.flash(res.message);
      // The same building stays in hand, to place several; right-click or Esc ends it.
      if (!res.ok) townHud.flash(res.reason);
      return true;
    },
    cancelPlacement: () => { if (!st.placing) return false; if (st.roadFrom) { st.roadFrom = null; return true; } st.placing = null; return true; },
    toastOff: () => townHud?.flash(''),
    hover: g => { st.hoverAt = g; },
    // what the realm remembers of a villager, a regiment, the village's veterans (world/folk.js)
    folk: v => folkCard(world, v),
    amongThem: r => amongThem(world, r.called),
    amongVeterans: () => amongVeterans(world, p),
    pickVillager: (g, eye) => { st.man = g ? townView.villagerAt(g, FOLK_T.pickRadius, eye) : null; if (st.man) st.selected = null; return !!st.man; },
    clearVillager: () => { const had = !!st.man; st.man = null; return had; },
    pickBuilding: g => { st.selected = g ? townView.buildingAt(g) : null; return !!st.selected; },
    deselect: () => { st.selected = st.man = null; b.controls.setSelection([]); },
    selectRegiment: r => { st.selected = st.man = null; b.controls.setSelection([r]); },
    moraleLabel: r => town.battle.moraleLabel(r),
  };
  b.controls = new Controls(stage.camera, canvas, town.battle, view, heightAt, b.hooks);
  b.controls.enabled = false;
  Object.assign(b.controls.cam, { x: 0, z: 40, dist: 120 });
  // An army waiting to march in in victory (parade.js): from behind it, out on its side of the road, looking past
  // it at the place it marches on.
  const P = town.battle.parade;
  if (P && P.start == null) {
    const go = P.list.filter(e => e.stage === 'wait'), n = go.length || 1;
    const x = go.reduce((k, e) => k + e.ground.x, 0) / n, z = go.reduce((k, e) => k + e.ground.z, 0) / n;
    const side = Math.sign(x * P.cos - z * P.sin) || 1, spread = Math.max(0, ...go.map(e => Math.hypot(e.ground.x - x, e.ground.z - z)));
    Object.assign(b.controls.cam, { x: x * 0.8, z: z * 0.8, dist: Math.min(130, 72 + spread * 0.5), yaw: Math.atan2(P.sin + 0.5 * side * P.cos, P.cos - 0.5 * side * P.sin) });
  }
  // Storming: start over your own men on the ground they form up on, looking in at the keep.
  if (town.hostile) { const a = town.hostile.entry; Object.assign(b.controls.cam, { x: Math.sin(a) * 115, z: Math.cos(a) * 115, dist: 170, yaw: a }); }
  b.hooks.cancelOtherPlacing = () => { st.placing = null; };
  attachSiege(b, { scene, town, heightAt, flash: t => townHud.flash(t) });      // walls and engines (sets b.siege)
  if (!look) bundles.set(p, b);
  return b;
}

function dropBundle(p) {
  const b = bundles.get(p);
  if (!b) return;
  b.controls.enabled = false;
  stage.dispose(b.scene);
  bundles.delete(p);
}

function enterTown(p) {
  if (world.overseer(p)) return visitVassal(p);   // a knight's village or a sworn house's place: look, not run
  if (!p.town) { selected = p; return; }
  setMode('town', townBundle(p));
}

// A vassal's village, to look round but not to run.
function visitVassal(p) {
  const look = world.viewTown(p);
  if (!look) { selected = p; return; }
  setMode('town', townBundle(p, look));
  townHud.flash(`${look.town.readOnly.name} holds ${p.name}: you may look round, but it is theirs to run.`);
}

function showWorld() { setMode('world', null); }

// The first village you stand in says how to look round it, once (a trackpad player had nothing
// on screen about the camera: the scout, 2026-11-28).
const LOOK_KEY = 'rts.lookSeen';
export const lookText = () => `Look round: arrows or WASD, the screen edges, or two fingers on a trackpad. Pinch or the wheel zooms; Q, E or ${/Mac/.test(navigator.platform) ? 'Option' : 'Alt'}-drag turns.`;
function lookHint(show) {
  let el = $('lookhint');
  if (!show) { el?.remove(); return; }
  try { if (localStorage.getItem(LOOK_KEY)) return; } catch { return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'lookhint';
    el.innerHTML = `<span></span><button title="Got it">✓</button>`;
    el.querySelector('button').onclick = () => { try { localStorage.setItem(LOOK_KEY, '1'); } catch { /* not kept */ } el.remove(); };
    document.body.append(el);
  }
  el.querySelector('span').textContent = lookText();
}

// ---- the first goals ----
// A short list in the corner of the map, the next step lit; finishing one says so wherever you are.
const goalSeen = { visited: !!loaded };
let goalsShown = -1;
// The next step glows (ui/nudge.js): Ashford on the map until you are in it, then the building to place.
function goalNudge() {
  const g = goalAt(world), home = world.home, t = home?.town;
  if (g > 3 || world.part === 2 || !home || !t) return nudge(null);
  let el = null;
  const want = g === 1 ? ['woodcutter', 'farm'] : g === 3 ? ['barracks'] : [];
  if (g === 2) return nudge(null);
  if (mode === 'world') el = worldView.places.get(home)?.label || null;
  else if (mode === 'town' && current.poi === home && townHud) {
    const miss = want.find(k => !t.buildings.some(b => b.kind === k));
    if (miss) { const bar = townHud.buildEl, btn = bar.querySelector(`[data-build="${miss}"]`); el = btn && !btn.hidden && btn.getClientRects().length ? btn : bar.querySelector(`[data-tab="${BUILDINGS[miss].group}"]`); }
  }
  nudge(el);
}
// The goals are shut until their tab is clicked (ui/campaignhud.js), on the map and in a village alike.
function showLadder(on) {
  if ((campHud.open === 'goal') !== on) campHud.toggle(on ? 'goal' : null);
}
// The optional goal's place, shown on the map with its card and scout words (world/goals.js).
function showNeighbour() {
  const n = neighbourGoal(world);
  if (!n || mode === 'field') return;
  showLadder(false);
  showWorld();
  selected = n.place;
  worldControls.lookAt(n.place);
}
// The outlaw king: their host if it is out and in sight, else their lair.
function showKing() {
  const host = kingHost(world), it = host?.visible ? host : lairOf(world);
  if (!it || mode === 'field') return;
  showLadder(false);
  showWorld();
  selected = it;
  worldControls.lookAt(it);
}
// A click shows the whole road to the crown, or only the step you are on.
$('goals').onclick = e => {
  if (e.target.closest('[data-prepare]')) {
    paused = true;
    enterTown(world.home);
    prepareHeroes(world, () => saveQuest(world));
    return;
  }
  const again = e.target.closest('.again');
  if (again) {   // (twice, so a stray click loses nothing)
    if (again.dataset.sure) location.href = `${location.pathname}?quest=${world.options.quest}&new=1`;
    else { again.dataset.sure = '1'; again.textContent = '◦ Click again to lose this one and start afresh'; }
    return;
  }
  if (e.target.closest('.king')) return showKing();
  if (e.target.closest('.aside')) return showNeighbour();
  $('goals').classList.toggle('folded');
};
// A feature quest's goals stand where the campaign's would (world/quests.js).
function questGoals() {
  updateQuest(world);
  const v = questView(world), el = $('goals'), key = JSON.stringify(v);
  if (goalsShown === key) return;
  if (goalsShown === -1) el.classList.remove('folded');   // (the whole chain, the first time)
  goalsShown = key;
  el.hidden = false;
  const mark = { now: '▸', done: '✓', later: '·' };
  el.innerHTML = `<h4>${v.title}</h4>` + v.rows.map(r => `<div class="${r.state}">${mark[r.state]} ${r.text}${r.tip ? `<small>${r.tip}</small>` : ''}</div>`).join('')
    + (world.options.quest === 'heroes' && !v.closing && !v.lost ? '<button class="btn sm" data-prepare>Prepare heroes</button>' : '')
    + (v.closing ? `<div class="now">✓ ${v.closing}</div>` : '') + (v.lost ? `<div class="now">Quest lost. ${v.lost}</div>` : '')
    + `<div class="bar-line" title="Goals done. Click the list for all of them, or fewer"><div class="track"><i style="width:${Math.round(v.done / v.of * 100)}%"></i></div><span>${v.done} of ${v.of}</span></div>`
    + `<div class="aside again" title="Throws this one away and sets the stage afresh">◦ Start this quest again</div>`;
}
function goals() {
  if (questOf(world)) return questGoals();
  if (mode === 'town') goalSeen.visited = true;
  for (const g of updateGoals(world, goalSeen)) {
    const next = GOALS[goalAt(world)];
    world.log(`Goal done: ${g.text.split(':')[0].replace(/\.$/, '')}.${next ? ` Next: ${next.text[0].toLowerCase()}${next.text.slice(1)}` : ''}`);
  }
  updateNeighbour(world);
  const el = $('goals'), north = northGoals(world), aside = neighbourGoal(world);
  // while an outlaw king lives, a line says where he is (outlaws.js)
  const king = kingLine(world), kingRow = king ? `<div class="aside king" title="Show it on the map">◦ ${king}</div>` : '';
  if (north) {   // after the crowning, the war with the north (world/goals.js)
    const key = 'north:' + north.map(g => g.done + g.tip).join() + king;
    if (goalsShown === key) return;
    goalsShown = key;
    el.hidden = false;
    el.innerHTML = `<h4>The war in the north</h4>` + north.map(g => `<div class="${g.done ? 'done' : 'now'}">${g.done ? '✓' : '▸'} ${g.text}<small>${g.tip}</small></div>`).join('') + kingRow;
    return;
  }
  const at = goalAt(world), tip = typeof GOALS[at]?.tip === 'function' ? GOALS[at].tip(world) : '', key = tip + king + (aside?.text || '') + world.goals + ':' + world.armed + ':' + world.part + ':' + FACTIONS.some(h => h.index && h.ai?.stage) + ':' + world.outlaws?.wave + world.outlaws?.beaten;
  if (goalsShown === key) return;
  goalsShown = key;
  el.hidden = at >= GOALS.length && !king;
  const done = GOALS.filter((g, i) => goalDone(world, i)).length;
  el.innerHTML = GOALS.map((g, i) =>
    `<div class="${i === at ? 'now' : goalDone(world, i) ? 'done' : 'later'}">${i === at ? '▸' : goalDone(world, i) ? '✓' : '·'} ${g.text}${i === at && g.tip ? `<small>${typeof g.tip === 'function' ? g.tip(world) : g.tip}</small>` : ''}</div>`).join('')
    + `<div class="bar-line" title="Goals done. Click the list for all of them, or fewer"><div class="track"><i style="width:${Math.round(done / GOALS.length * 100)}%"></i></div><span>${done} of ${GOALS.length}</span></div>`
    + (aside ? `<div class="aside" title="Show it on the map">◦ <b>Optional.</b> ${aside.text}</div>` : '') + kingRow;
}

function setMode(m, b) {
  campHud.toggle(null);   // what a tab had open shuts with the screen
  if (current?.controls) current.controls.enabled = false;
  if (current?.look && current !== b) stage.dispose(current.scene);
  mode = m;
  current = b;
  worldControls.enabled = m === 'world';
  worldView.hideLabels(m !== 'world');
  document.body.className = `campaign mode-${m}${b?.look ? ' readonly' : ''}`;
  $('cards').innerHTML = '';
  if (m === 'world') $('log').replaceChildren();   // (a village's news strips stay behind: on the map the Log has them)
  // A fight's own panels leave with the view of it (a storm ended by a peace while deploying left its
  // banner over the map); the next view's HUD opens what its battle calls for.
  for (const id of ['deploy', 'duel', 'terms']) $(id)?.classList.remove('open');
  hud = townHud = null;
  if (m === 'world') lookHint(false);
  if (m === 'world') stage.use(worldView.scene);
  else {
    stage.use(b.scene);
    b.controls.enabled = true;
    hud = new Hud(b.battle || b.town.battle, b.hooks, { endPanel: false, fresh: true });
    if (m === 'town') townHud = new TownHud(b.town, b.hooks);
    lookHint(m === 'town' && !b.look && !b.town.hostile);
  }
}

// ---- field battles ----

// Lays out an army facing `angle`: foot in the front line, archers behind, horse on the wings.
function deploy(battle, side, units, cx, cz, angle) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const width = u => Math.min(TYPES[u.key].files, Math.max(4, Math.ceil(u.count / 2))) * TYPES[u.key].spacing + 6;
  const put = (u, lx, back) => {
    const gear = carry(u);
    const r = Object.assign(battle.addRegiment(side, u.key, cx + cos * lx - sin * back, cz - sin * lx - cos * back, angle, { count: u.count, name: u.name, xp: u.xp || 0, ...gear }), gear);
    r.spec = u;
    r.levy = u.levy || null;
    r.retinue = !!u.retinue;
  };
  const row = (list, back) => {
    let x = -list.reduce((n, u) => n + width(u), 0) / 2;
    for (const u of list) { put(u, x + width(u) / 2, back); x += width(u); }
    return -x;
  };
  const bows = u => u.key === 'archer' || u.key === 'yeoman';
  units = seated(units);   // (giants come as regiments of one)
  const foot = units.filter(u => !bows(u) && u.key !== 'cav');
  const archers = units.filter(bows), horse = units.filter(u => u.key === 'cav');
  const half = foot.length ? row(foot, 0) : 0;
  if (archers.length) row(archers, foot.length ? 24 : 0);
  horse.forEach((u, i) => put(u, (i % 2 ? -1 : 1) * (half + 30 + Math.floor(i / 2) * 50), 8));
}

// Lord Hal Dunmore, a hothead, calls out your champion when his host meets yours in the
// open: always when he is outnumbered, and then to settle the battle; otherwise one time
// in two, for honour.
function hotheadChallenge(enc) {
  const e = enc.enemy, H = e && FACTIONS[e.side];
  if (!H?.alive || H.trait !== 'hothead') return null;
  const L = lordOf(world, e.side);
  if (L && !isGrown(world, L)) return null;   // (a child lord never takes the field)
  const odds = headcount(e.units) / Math.max(1, headcount(enc.army.units));
  if (odds < 0.75) return { name: H.lord, level: 4, decides: true };
  return world.rand() < 0.5 ? { name: H.lord, level: 4, decides: false } : null;
}
// A house lord riding against someone of yours who is his rival calls them out (ties.js R2).
function rivalChallenge(enc) {
  const e = enc.enemy, H = e && FACTIONS[e.side], L = H && lordOf(world, e.side);
  if (!H?.alive || !L || !(e.riders || []).includes(L.pid) || !isGrown(world, L)) return null;
  // (a challenge you accepted by herald: events.js)
  if (world.challenged?.h === e.side) { world.challenged = null; return { name: H.lord, level: 4, decides: false }; }
  const foe = (enc.army.riders || []).map(pid => personOf(world, pid)).find(p => p && rivals(world, L, p));
  return foe ? { name: H.lord, level: 4, decides: false } : null;
}
function issueChallenge(b) {
  if (!b.challenge || b.battle.deploying || b.battle.time < 4) return;
  const { decides, ...champion } = b.challenge;
  b.challenge = null;
  b.battle.challenge(1, champion, { decides });
}

// Everyone who rides takes the field with their army (world/captains.js fieldRiders): the captain with the biggest foot
// regiment, the lord with the next. `place`: a place assaulted, whose riders defend it.
function leaders(battle, side, army, place = null) {
  const pids = army ? army.riders : place?.riders;
  if (army) markAllies(battle, side, army);
  fieldRiders(world, battle, side, pids, battle.regs.filter(r => r.side === side), army ? army.side : place?.owner, { riding: !!army });
  if (!army) return;
  // The house's temper and habit steer its plan in the field (ai.js general); a jarl of Norrhold's own hold goes by his.
  const jarl = (army.riders || []).map(pid => world.people.find(q => q.pid === pid)).find(q => q?.jarlOf);
  battle.generals[side] = jarl ? { trait: jarl.leaning, name: side ? jarl.name : null }
    : { trait: FACTIONS[army.side]?.trait, name: side && army.lord != null ? lordName(world, army.lord) : null };
}

function startField(enc, { watch = true } = {}) {
  const fseed = seed + 50000 + Math.floor(world.time * 7);
  const assault = enc.kind === 'assault';
  const keepAt = { x: 0, z: -150 };
  const river = makeRiver(fseed, { chance: 0.4 });       // sometimes a river to cross (battlefield.js)
  const heightAt = carveRiver(makeHeight(fseed, assault ? [keepAt, HOMES[0]] : HOMES), river);
  const scene = stage.newScene();
  const homes = [{ x: 0, z: 240 }, assault ? keepAt : { x: 0, z: -240 }];
  const land = landMask(fseed, { homes, river, fields: true });
  drawGround(scene, heightAt, fseed, { land });
  const wet = (x, z) => river && Math.abs(river.across(x, z)) < river.half + 3;
  const trees = plantTrees(fseed, (x, z) => (Math.abs(x) < 120 && Math.abs(z) < 250) || (assault && Math.hypot(x - keepAt.x, z - keepAt.z) < 60) || wet(x, z), 0.56, 900);
  addCopses(trees, fseed, { avoid: (x, z) => (assault && Math.hypot(x - keepAt.x, z - keepAt.z) < 60) || wet(x, z) });   // woods to hide in (battlefield.js)
  drawTrees(scene, heightAt, trees);
  drawCover(scene, heightAt, fseed, { land, trees, avoid: (x, z) => (river && Math.abs(river.across(x, z)) < river.half + 1.5) || (assault && Math.hypot(x - keepAt.x, z - keepAt.z) < 30) });
  // You come from the south; defenders of a place run back to its keep, others leave the field.
  const battle = new Battle(heightAt, fseed, { deploy: false, homes: [{ x: 0, z: 240 }, assault ? keepAt : { x: 0, z: -240 }], disbandAtHome: [true, !assault] });
  const fieldHouses = [enc.army.side, assault ? enc.poi.owner : enc.enemy?.side];
  battle.sideColors = fieldHouses.map(id => id === null ? '#b8ab90' : FACTIONS[id]?.color);
  battle.heraldry = r => world.heraldry(r);
  battle.riderDye = rider => world.vassals.find(v => v.pid === rider.person?.pid)?.color || FACTIONS[rider.house]?.color;
  battle.hosts = fieldHouses.map(side => FACTIONS[side]?.invader ? 'norrhold' : 'south');
  battle.setWoods(trees);
  battle.setRiver(river);
  deploy(battle, 0, enc.army.units, 0, 95, Math.PI);
  deploy(battle, 1, enc.defenders, 0, assault ? -95 : -95, 0);
  leaders(battle, 0, enc.army);
  leaders(battle, 1, enc.enemy, enc.kind === 'assault' ? enc.poi : null);
  if (enc.sally) battle.sallyAim = 1;   // (the Winter Throne's sally goes for your engines)
  battle.checkWinner = true;
  if (assault) {
    const keep = new THREE.Mesh(keepModel(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    keep.position.set(keepAt.x, heightAt(keepAt.x, keepAt.z) - 0.5, keepAt.z);
    keep.castShadow = keep.receiveShadow = true;
    scene.add(keep);
  }
  const view = new BattleView(scene, battle, heightAt, { keeps: false });
  const b = { kind: 'field', enc, battle, scene, view, heightAt, assault, aiClock: 0, done: false };
  b.hooks = {
    togglePause: () => { paused = !paused; },
    setSpeed: s => { speed = s; paused = false; },
    selectionChanged: () => {},
    selectCard: (r, add) => b.controls.setSelection([r], add),
    focus: r => b.controls.focus([r]),
    fight: () => ({
      banners: () => b.banners ||= banners(world, battle, { theirs: assault ? enc.poi.owner : enc.enemy.side, names: [enc.army.name, assault ? enc.poi.name : enc.enemy.name] }),
      fallBack: () => { b.retreated = true; endField(false); },
    }),
  };
  b.controls = new Controls(stage.camera, canvas, battle, view, heightAt, b.hooks);
  b.controls.enabled = watch;
  Object.assign(b.controls.cam, { x: 0, z: 135, dist: 105, yaw: 0 });
  battle.step(0.001);
  battle.setWeather(pickWeather(fseed));   // clear, rain or fog (battlefield.js)
  b.challenge = rivalChallenge(enc) || hotheadChallenge(enc);
  b.title = assault ? `Battle for ${enc.poi.name}` : `Battle at ${enc.poi ? enc.poi.name : 'the road'}`;
  if (!watch) return b;
  battle.startDeployment(0);        // place the army before the fight (battle.js)
  $('field-title').textContent = b.title;
  setMode('field', b);
  return b;
}

// ---- fights left to the captain ----
// A battle on the road you don't watch is still fought for real, by both captains in
// ai.js's unwatched(), three times as fast as the world goes. One at a time (the world
// holds other meetings back meanwhile). You can take command of it at any moment.
let away = null;   // { b, run }
const standing = (battle, side) => battle.regs.filter(r => r.side === side && !r.gone && !r.routing).reduce((n, r) => n + r.alive, 0);

function leaveToCaptain(enc) {
  const b = startField(enc, { watch: false });
  away = { b, run: unwatched(b.battle) };
  world.log(`${enc.army.name} ${verb(enc.army.name, 'gives', 'give')} battle to ${enc.enemy.name}; its captain commands.`);
}

function stepAway(dt) {
  if (!away) return;
  const { b, run } = away, bt = b.battle;
  issueChallenge(b);
  // A captain won't stake a battle he is winning on one man; any other challenge he takes up.
  if (bt.duelOffer?.decides && standing(bt, 0) > standing(bt, 1)) bt.refuseDuel();
  // Battle time owed runs ahead of the world's; each run() slice may overshoot a little,
  // and the next frames wait for the debt to catch up.
  away.goal = (away.goal ?? bt.time) + dt * 3;
  const t0 = performance.now();
  let done = bt.winner !== null;
  while (!done && bt.time < away.goal && performance.now() - t0 < 8) done = run.run(1);
  if (done) finishAway();
}

// A live picture of the captain's fight in the bottom-right corner while you are elsewhere;
// click it to take command. Drawn into a corner of the same canvas after the main view.
const awayCam = new THREE.PerspectiveCamera(45, 1.6, 1, 2000);
const CORNER = { w: 340, h: 200, pad: 16 };
function renderAway() {
  const box = $('corner');
  if (!away || mode === 'field') { box.hidden = true; return; }
  const b = away.b, bt = b.battle, r = stage.renderer;
  const live = bt.regs.filter(g => !g.gone && g.alive > 0);
  if (!live.length) return;
  const n = live.reduce((k, g) => k + g.alive, 0);
  const cx = live.reduce((k, g) => k + g.cx * g.alive, 0) / n, cz = live.reduce((k, g) => k + g.cz * g.alive, 0) / n;
  const y = b.heightAt(cx, cz);
  // Close enough to see the regiments: as far back as the fighting is spread out.
  const spread = Math.max(...live.map(g => Math.hypot(g.cx - cx, g.cz - cz)));
  const d = Math.max(40, Math.min(140, spread * 0.95));
  awayCam.position.set(cx + d * 0.25, y + d * 0.75, cz + d);
  awayCam.lookAt(cx, y, cz);
  awayCam.aspect = CORNER.w / CORNER.h;
  awayCam.updateProjectionMatrix();
  const was = LOD.camera;
  LOD.camera = awayCam;
  b.view.update(new Set());
  LOD.camera = was;
  const W = innerWidth, x = W - CORNER.w - CORNER.pad, yb = CORNER.pad;
  r.setScissorTest(true);
  r.setScissor(x, yb, CORNER.w, CORNER.h);
  r.setViewport(x, yb, CORNER.w, CORNER.h);
  r.render(b.scene, awayCam);
  r.setScissorTest(false);
  r.setViewport(0, 0, W, innerHeight);
  box.hidden = false;
  const text = `${b.enc.army.name} against ${b.enc.enemy.name}: ${standing(bt, 0)} to ${standing(bt, 1)} · click to take command`;
  if (box.dataset.text !== text) { box.dataset.text = text; box.querySelector('span').textContent = text; }
}
$('corner').onclick = () => { if (away) takeCommand(); };

function finishAway() {
  const b = away.b, bt = b.battle;
  away = null;
  b.done = true;
  const won = bt.winner !== null ? bt.winner === 0 : standing(bt, 0) > standing(bt, 1);
  const where = b.enc.poi ? b.enc.poi.name : 'the road';
  const mine = survivors(bt, 0), theirs = survivors(bt, 1);
  afterBattle(world, bt, [b.enc.army, b.enc.enemy], b.enc.poi?.name, won, sidesOf(b.enc), { trial: b.enc.trial !== undefined, assault: b.enc.kind === 'assault' });
  world.settle(b.enc, won, mine, theirs);
  afterDuel(world, bt, where);
  flash(`${won ? 'Victory' : 'Defeat'} at ${where}: you lost ${bt.losses[0]}, they lost ${bt.losses[1]}.${earned()}`, won);
  stage.dispose(b.scene);
}

function takeCommand() {
  if (!away) return;
  const { b } = away;
  away = null;
  $('field-title').textContent = b.title;
  setMode('field', b);
}

// Who fought each side of an encounter.
const sidesOf = enc => [enc.army.side, enc.enemy?.side ?? enc.poi?.owner];
// The battle's report says which regiments of yours earned a name in it (world/names.js).
const earned = () => (world.lastNamed || []).filter(n => n.side === 0).map(n => ` ★ ${n.name} earned their name.`).join('');
const alive = r => r.soldiers.filter(s => s.alive && !s.captain).length;   // captains and lords are not men of the ranks
// Survivors keep the experience they earned (battle.js veterans): xp on each unit.
const survivors = (battle, side) => {
  const vets = battle.veterans(side), xp = new Map(vets.map(v => [v.reg, v.xp])), mend = new Map(vets.map(v => [v.reg, v.mend]));
  return gathered(battle.regs.filter(r => r.side === side && !r.T.person)   // (a mage is a person, never a unit)
    .map(r => ({ ...r.spec, ...carry(r), battles: (r.battles || 0) + 1, count: alive(r), xp: xp.get(r) ?? r.spec?.xp ?? 0, ...(mend.get(r) ? { mend: mend.get(r) } : {}), ...(r.routs ? { lostBattle: (r.battles || 0) + 1 } : {}) })).filter(manned));
};

function endField(won) {
  fightSeen = performance.now();
  const b = current;
  if (b.done) return;
  b.done = true;
  const mine = survivors(b.battle, 0), theirs = survivors(b.battle, 1);
  const was = before(world, b.battle), men = menOf(b.battle, (b.banners || b.hooks.fight().banners()).map(x => x.face));
  afterBattle(world, b.battle, [b.enc.army, b.enc.enemy], b.enc.poi?.name, won, sidesOf(b.enc), { trial: b.enc.trial !== undefined, assault: b.enc.kind === 'assault' });
  world.settle(b.enc, won, mine, theirs);
  afterDuel(world, b.battle, b.enc.poi?.name || 'the field');
  const where = b.enc.poi ? `${b.enc.kind === 'assault' ? 'at' : 'near'} ${b.enc.poi.name}` : 'on the road';
  resultCard({
    title: `${won ? 'Victory' : b.retreated ? 'Retreat' : 'Defeat'} ${where}`, ...men, ...after(world, was, { spoils: won }), said: earned().trim(),
    go: () => { stage.dispose(b.scene); showWorld(); },
  });
}

// How a storm you watched came out: what its result card says.
function stormResult(title) {
  const b = current, bt = b.town.battle, was = b.was || { riders: [], gold: 0, stores: {}, men: [] };
  const men = menOf(bt, ['', '']);
  men.sides.forEach((side, i) => {
    const all = was.men[i] ?? side.left + bt.losses[i];
    Object.assign(side, { face: b.faces?.[i] || '', words: `${i ? 'They' : 'You'} lost ${Math.min(all, bt.losses[i])} of ${all}`, left: Math.max(0, all - bt.losses[i]) });
  });
  delete b.was;
  return { title, ...men, ...after(world, was, { spoils: false }) };
}

// Before the Winter Throne a host sends for its own wagons (world/supply.js): said on its card.
const ownWagonWords = a => (a.side !== 0 || !a.ownWagons ? '' : a.ownWagons.none && !a.ownWagons.n ? '<b class="war">No village can send a wagon.</b> '
  : `Sending for wagons by itself: ${a.ownWagons.n} on the road, ${a.ownWagons.food.toLocaleString('en-GB')} food. `);

// ---- the chronicle ----
// The campaign as a book: a chapter a year (twenty minutes of play), a season to each
// five minutes, and what the chronicler wrote down (world.chron).
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'], YEAR = 1200;
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
// The tick box that stops the yearly card (the page is still written into the chronicle).
function yearTick() {
  const label = Object.assign(document.createElement('label'), { className: 'yeartick' });
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!world.options.noYearPage });
  box.onchange = () => { world.options.noYearPage = box.checked; };
  label.append(box, TICK);
  return label;
}
function yearBody(page) {
  const el = Object.assign(document.createElement('div'), { className: 'page', innerHTML: pageHtml(page) });
  el.append(yearTick());
  return el;
}
const attrSafe = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function openChronicle() {
  const box = $('book'), years = new Map();
  for (const e of world.chronicle || []) {
    const y = Math.floor(e.at / YEAR);
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(e);
  }
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  box.querySelector('.pages').innerHTML = years.size ? [...years].map(([y, list]) => `<h4>The ${ORDINALS[y] || `${y + 1}th`} year</h4>`
    + list.map(e => (e.page ? `<div class="page"><h5>${esc(e.page.title)}, as winter came</h5>${pageHtml(e.page)}</div>`
      : `<p><b>${SEASONS[Math.floor((e.at % YEAR) / (YEAR / 4))]}.</b> ${esc(e.text)}</p>`)).join('')).join('')
    : `<p>Nothing worth the ink yet. Your story begins in ${esc(world.home.name)}.</p>`;
  // (ticked off on a card, the yearly card can be asked for again here)
  if (world.options.noYearPage) box.querySelector('.pages').append(yearTick());
  box.querySelector('button').onclick = () => box.classList.remove('open');
  box.classList.add('open');
  const pages = box.querySelector('.pages');
  pages.scrollTop = pages.scrollHeight;
}

// ---- prompts ----

// News, events and houses' proposals wait while you command a fight; alarms and
// encounters on the road do not.
const fighting = () => mode === 'town' && !current?.look && !!(current?.town?.underAttack || current?.town?.hostile);
const WAITS = new Set(['choice', 'offer', 'warNotice', 'leagueVictory', 'news', 'year', 'first']);
// News cards (a fair, a fever, newcomers, masons) sit in a corner card that waits: the clock runs on and
// right-clicks reach the map. Real decisions (petitions, a tournament, a fight, an offer) still stop it.
const SOFT = new Set(['harvest', 'fever', 'knight', 'refugees', 'fair', 'bandits', 'pilgrims', 'quarrel', 'fall']);
const isSoft = a => a.kind === 'captain' || a.kind === 'choice' && (SOFT.has(a.ev.id) || String(a.ev.id).startsWith('settlers-'));
// A storm begun and left standing: after 20 s with no order given, your captain asks once whether to take it (QC,
// 2026-11-28: the army stood for as long as you let it). An order of yours takes it back from them.
const CAPTAIN_WAIT = 20;
function captainOffer() {
  const t = mode === 'town' && !current.look && current.town, h = t && t.hostile;
  if (!h || t.battle.deploying || t.battle.winner !== null) return;
  const given = current.controls.orders || 0;
  if (h.captain && given !== h.captainAt) { h.captain = false; flash('Yours to command again, my lord.', true); }
  if (h.askedCaptain) return;
  if (h.begun === undefined) { h.begun = t.battle.time; h.ordersAt = given; }
  if (given !== h.ordersAt) h.askedCaptain = true;
  else if (t.battle.time - h.begun >= CAPTAIN_WAIT) { h.askedCaptain = true; asks.push({ kind: 'captain', town: t, poi: current.poi, controls: current.controls }); }
}
let softAsk = null;   // the news card now open, if one

// A walled place, and an army with nothing to climb or break the walls with.
function bareHanded(enc) {
  return walledPlace(enc.poi) && !enc.army.units.some(u => TYPES[u.key]?.engine || TYPES[u.key]?.siege);
}

// Events, offers and news wait while you command a fight and for a few seconds after it
// (playtest, 2026-11-19): a capture isn't buried under "Masons on the road".
const CALM = 5000;
let fightSeen = 0;

// Big decisions between houses (an offer, a declaration of war, an event put to you) ignore clicks for a moment
// after they open, with a bar filling under the text: a quick click on "offers to bend the knee" must not
// decide it before it is read (creator, 2026-11-22).
const ARM_MS = 800;
let armUntil = 0;
const armed = () => performance.now() >= armUntil;
let shown = [];   // the open box's [button, choice] pairs: re-read every frame, as the purse changes
// A house's panel on the map, from wherever you are.
function openHouse(h) {
  if (mode !== 'world') showWorld();
  realm.hide();
  selected = { house: h };
  panelKey = null;
}
// What each choice gives, said the same on the card and on the place's panel.
const RULE_IT = 'Rule it yourself: its taxes, and full control.';
const GRANT_IT = 'Grant it: dues, men, and a vassal with a mind of their own.';
let grantPick = null;   // the place whose "Grant it to…" is open on its panel

// A place just taken by a lord with many in hand: rule it or grant it, on its panel until chosen (World.offerRule).
const offerBlock = it => (it.undecided && grantPick !== it.id && it.owner === 0 && it.town && world.rank !== 'Reeve' && world.home !== it
  ? `<div class="grant"><div class="row"><button data-act="ruleit">Rule it yourself</button><button data-act="pickvassal">Grant it to…</button></div><p class="note">${RULE_IT}<br>${GRANT_IT}</p></div>` : '');
// "Grant it to…": the vassals are listed low on the panel, so bring them into view once it is drawn.
function pickVassal(p) {
  grantPick = p.id;
  panelKey = null;
  setTimeout(() => { const g = document.querySelector('#wpanel [data-act="grant"]')?.closest('.grant'); g?.classList.add('open'); g?.scrollIntoView({ block: 'nearest' }); }, 200);
}

// ---- the cards (ui/cards.js says what stands on them) ----

// What each rank opens, as the rank card names it.
const RANK_OPENS = {
  Lord: ['Muster a host', 'Household guard', 'Vassals', 'Drilled veterans'],
  Count: ["Knights' hall", 'A second company', 'The council', 'A cathedral'],
  Duke: ['A third company', 'Armies in your muster', 'Your claim to the crown'],
};
const ORDINAL = n => ({ 1: 'first', 2: 'second', 3: 'third' }[n] || `${n}th`);

// The card's own parts, taken down before the next is put up.
const clearCard = box => { for (const el of box.querySelectorAll('.card-body, .card-sub, .mark, .face-mark, .page')) el.remove(); };
const cardBody = (box, html) => {
  const el = Object.assign(document.createElement('div'), { className: 'card-body', innerHTML: html });
  box.querySelector('.row').before(el);
  return el;
};
const cardSub = (box, text) => box.querySelector('p').before(Object.assign(document.createElement('div'), { className: 'card-sub sub', textContent: text }));

// Two armies meet, or yours stands before a place: who, how many, how it is likely to go, and what you can do.
function meetCard(box, enc) {
  const army = enc.army, assault = enc.kind === 'assault', trial = enc.trial !== undefined;
  const us = headcount(army.units), them = headcount(assault ? enc.defenders : trial ? enc.defenders : enc.enemy.units);
  const o = world.autoOdds(enc), tenths = Math.round(o.chance * 10);
  const riding = ridersOfArmy(world, army), me = lordOf(world, 0), lordIn = riding.includes(me);
  const lead = lordIn ? me : riding.find(q => q.kind === 'captain') || riding[0];
  const foeSide = trial ? enc.trial : enc.enemy?.side ?? enc.poi?.owner, F = FACTIONS[foeSide];
  const foeLord = F?.index && !F.bandit ? lordOf(world, F.index) : null;
  const folk = assault ? headcount(turnOut(enc.poi, army.units, FACTIONS[enc.poi.owner])) : 0;
  const where = enc.poi ? enc.poi.name : 'the road';
  box.querySelector('h2').textContent = assault ? `Attack ${enc.poi.name}?` : trial ? 'The trial of arms' : `Armies meet near ${enc.poi ? enc.poi.name : world.nearName(army)}`;
  box.querySelector('p').textContent = enc.bound ? `${enc.poi.name} stands on the road to ${enc.bound.name} and blocks it.` : trial ? 'No war is declared. Win, and they back your claim.' : '';

  const word = o.yields ? 'They would yield on terms' : o.chance >= 0.95 ? 'You are all but certain to win' : o.chance >= 0.65 ? 'You are likely to win' : o.chance >= 0.35 ? 'It is a gamble'
    : o.chance >= 0.05 ? 'You are likely to lose' : 'You are all but certain to lose';
  const tip = o.yields ? 'Against so many it cannot hold: left to auto-resolve, its garrison marches out and nearly nine in ten of its people stay. Stormed, seven in ten.'
    : `${lordIn ? 'With you in the field, auto-resolve' : 'Auto-resolve'}: your ${us} against about ${o.them}${tenths > 0 && tenths < 10 ? `, about ${tenths} in 10` : ''}${o.chance >= 0.05 ? `; a win would cost about ${Math.max(1, Math.round(us * o.winLoss))} men` : ''}.`;
  const count = (n, one) => (n ? `${n} ${one}${n > 1 ? 's' : ''}` : '');
  const here = [count(o.mages, 'mage'), lordIn ? 'you ride' : ''].filter(Boolean);
  const there = [assault ? `held by ${/^House /.test(ownerOf(enc.poi).name) ? ownerOf(enc.poi).name : ownerOf(enc.poi).name.toLowerCase()}` : '', count(o.theirMages, 'mage'),
    assault && walledPlace(enc.poi) ? 'walled' : '', folk ? `+${folk} townsfolk` : ''].filter(Boolean);
  const notes = [];
  if (assault && bareHanded(enc)) notes.push({ text: 'No ladders, ram or engines', tip: 'Storming it, your men must break a gate under the walls first.', bad: true });
  if (stormLine(o)) notes.push({ text: 'Better if you storm it yourself', tip: stormLine(o).trim() });
  const frees = assault ? freesWords(world, enc.poi) : '';
  if (frees) notes.push({ text: frees });
  const risk = riskLines(world, riding, enc);
  if (risk.length) notes.push({ text: trial ? 'Nobody of yours is killed or taken' : lordIn ? 'You can be taken or killed' : 'Your kin can be taken', tip: risk.join(' '), bad: !trial });
  cardBody(box, meetBody({
    left: { face: lead ? faceOf(lead, world) : ico('shields'), name: army.name, men: us },
    right: { face: foeLord ? faceOf(foeLord, world) : ico('raid'), name: assault ? enc.poi.name : foeLord?.name || enc.enemy?.name || F?.name, men: them },
    share: us / Math.max(1, us + them), here, there, word, tone: o.chance >= 0.65 ? 'pos' : o.chance >= 0.35 ? 'amb' : 'neg', tip, notes }));

  const resolve = () => {
    const won = world.autoResolve(enc);
    flash(won ? `Victory at ${where}.` : `Defeat at ${where}.`, won);
  };
  const buttons = [{ label: assault ? 'Storm it' : 'Fight it yourself', run: () => {
    // A place is fought for in the place itself; armies on the road meet in the open.
    if (assault) { world.storm(enc); enterTown(enc.poi); } else startField(enc);
  } }];
  if (!assault && !away) buttons.push({ label: lead?.kind === 'captain' ? `Leave it to ${firstName(lead.name)}` : 'Leave it to the captain', tip: ENCOUNTER_TIPS['Leave it to the captain'], run: () => leaveToCaptain(enc) });
  buttons.push({ label: 'Auto-resolve', run: resolve });
  if (assault) {
    // From Count, a free place can be bought instead (world.treat).
    const deal = world.canTreat(enc);
    if (deal.price || deal.ok) buttons.push({ label: `Treat with them (${deal.price} gold)`, run: () => { const r = world.treat(enc); flash(r.text, r.ok); }, off: !deal.ok, why: deal.why });
    buttons.push({ label: 'Starve them out', run: () => world.blockade(enc) });
    if (enc.poi.eco) buttons.push({ label: 'Burn the fields', run: () => world.burnFields(enc) });
    buttons.push({ label: 'Pull back', run: () => world.pullBack(enc) });
  }
  for (const b of buttons) b.tip ||= Object.entries(ENCOUNTER_TIPS).find(([k]) => b.label.startsWith(k))?.[1] || '';
  // The lit button is the sensible choice: the captains when the odds are good, pulling back from a place you would
  // likely lose (playtest round 2: "Storm it" led new players into the worst option), unless storming it yourself is
  // likely to take it.
  const pick = o.chance >= 0.65 ? 'Auto-resolve' : assault && o.chance < 0.35 && o.led !== 'likely' ? 'Pull back' : null;
  return { buttons, on: Math.max(0, buttons.findIndex(b => b.label === pick)) };
}

// Who is asking: the face beside the offer, and the name under its heading.
function asker(a) {
  const H = a.house;
  const who = a.person || (H.index && !H.bandit ? lordOf(world, H.index) : null) || world.people.find(q => q.alive && q.name === H.name);
  return { face: who ? faceOf(who, world) : faceOf(H), name: who?.name || H.lord || H.name };
}
function askerCard(box, a, heading, text) {
  const from = asker(a);
  box.dataset.card = 'offer';
  box.prepend(Object.assign(document.createElement('div'), { className: 'face-mark', innerHTML: portrait(from.face, 'big') }));
  box.querySelector('h2').textContent = heading;
  cardSub(box, from.name);
  box.querySelector('p').textContent = text;
}
function offerCard(box, a) {
  askerCard(box, a, a.heading || a.title, a.quote || a.text);
  if (a.quote) box.querySelector('p').title = a.text;
  const pair = a.pair?.map(pid => personOf(world, pid)).filter(Boolean);
  const body = offerBody({
    pair: pair?.length === 2 ? pair.map(p => ({ face: faceOf(p, world), name: p === lordOf(world, 0) ? 'You' : firstName(p.name), title: matchWords(world, p) })) : null,
    marks: a.marks || [],
  });
  if (body) cardBody(box, body);
  // A card with its own answers (the first envoy): each says its consequence, and the house's panel is open after.
  if (a.answers) return { on: -1, buttons: a.answers.map(c => ({ label: c.label, sub: c.sub, off: !c.ok, why: c.why, run: () => { const r = c.run(); if (r?.text) flash(r.text, r.ok ?? true); selected = { house: a.house }; panelKey = null; } })) };
  // A demand you cannot pay says so on its greyed button: what is left is the ordinary refusal.
  const short = a.short?.();
  const buttons = [{ label: a.yes || 'Accept', off: !!short, why: short, live: a.short && { get ok() { return !a.short(); }, get why() { return a.short(); } }, run: () => { const r = a.accept(); if (r?.text) flash(r.text, r.ok ?? true); } },
    { label: a.no || 'Decline', run: () => a.decline() }];
  // Terms of peace can be answered with your own: their panel opens with the list (warpanel.js).
  if (a.counter) buttons.push({ label: 'Counter', run: () => { a.counter(); openHouse(a.house); } });
  return { buttons, on: short ? 1 : 0 };
}

// A rank gained, and the charter chosen with it (world/charters.js charterCard).
function rankCard(box, ev) {
  const now = ev.rank === world.rank, places = world.pois.filter(p => p.owner === 0).length;
  box.dataset.card = 'rank';
  box.prepend(crownMark());
  box.querySelector('h2').textContent = now ? `You are a ${ev.rank}` : `A ${ev.rank.toLowerCase()}'s charter`;
  box.querySelector('p').textContent = `${places} places answer to ${lordOf(world, 0)?.name || 'you'}.`;
  box.querySelector('p').title = ev.text;
  cardBody(box, rankBody(now ? RANK_OPENS[ev.rank] || [] : [], true));
}

// Your lord is dead (world/succession.js): who they were, who follows, what it changes.
function successionCard(box, c) {
  const D = c.person, N = c.heir;
  const level = (p, k) => levelOf(p?.skills?.[k]);
  const SKILL = { command: ['battle', 'Command'], stewardship: ['castle', 'Rule'], diplomacy: ['crown', 'Court'], prowess: ['swords', 'Prowess'] };
  box.dataset.card = 'succession';
  box.querySelector('h2').textContent = c.title;
  box.querySelector('p').textContent = c.ended;
  const changed = SKILLS.filter(k => level(N, k) !== level(D, k)).map(k => ({ text: `${SKILL[k][1]} ${level(N, k)}, was ${level(D, k)}` }));
  cardBody(box, successionBody({
    dead: { face: faceOf(D, world), line: world.crowned ? 'King' : world.rank },
    heir: { face: faceOf(N, world), name: N.name, tip: c.heirLine, skills: SKILLS.map(k => ({ icon: SKILL[k][0], word: SKILL[k][1], n: level(N, k) })) },
    marks: [...c.lines.map(text => ({ text, tone: /warmer/.test(text) ? 'pos' : 'neg' })), ...changed],
  }));
  const title = world.crowned ? (N.sex === 'f' ? 'Queen ' : 'King ') : N.sex === 'f' ? 'Lady ' : N.sex === 'm' ? 'Lord ' : '';
  return { buttons: [{ label: `Long live ${title}${firstName(N.name)}`, run: () => {} }], on: 0 };
}

function nextAsk() {
  if (armUntil && armed()) { armUntil = 0; $('prompt').classList.remove('arming'); }
  // (a petition's "(you have N)" and a greyed answer are read live, as the purse changes)
  for (const [btn, c] of shown) {
    if (!c.text && c.label !== undefined && btn.textContent !== c.label) btn.textContent = c.label;
    why(btn, c.ok ? '' : c.why || 'Not now');
  }
  if (mode === 'field' || fighting()) fightSeen = performance.now();
  // A decision that comes while a news card is open takes its place; the card goes back to wait. Only a decision that can be
  // shown now may do it: in a fight an offer or a choice waits (WAITS), and bumping the captain's card for one that cannot show
  // put the card back up every frame, so its buttons never answered (QC, 2026-11-29).
  const calmNow = performance.now() - fightSeen >= CALM;
  const prompt0 = $('prompt');
  // The captain's question goes away with its fight, queued or on screen. (A failed storm sets no winner: the place
  // simply no longer holds that storm, and the card stayed up beside "The attack has failed".)
  const over = a => a.kind === 'captain' && (!a.town?.hostile || a.town.battle?.winner != null || (!!a.poi && a.poi.town !== a.town));
  for (let k = asks.length - 1; k >= 0; k--) if (over(asks[k])) asks.splice(k, 1);
  if (softAsk && over(softAsk)) { softAsk = null; prompt0.classList.remove('open', 'soft'); }
  if (prompt0.classList.contains('open') && prompt0.classList.contains('soft') && softAsk && asks.some(a => !isSoft(a) && (calmNow || !WAITS.has(a.kind)))) { asks.push(softAsk); softAsk = null; prompt0.classList.remove('open', 'soft'); }
  if (mode === 'field' || $('prompt').classList.contains('open') || $('result').classList.contains('open') || !asks.length) return;
  // a decision goes before a news card
  const i = performance.now() - fightSeen < CALM ? asks.findIndex(a => !WAITS.has(a.kind)) : Math.max(0, asks.findIndex(a => !isSoft(a)));
  if (i < 0) return;
  const a = asks.splice(i, 1)[0];
  // Anything that asks you to choose is put up at once (creator, 2026-11-30: "the choice should appear, and you make a
  // choice"): never a line to open first. A small matter's card waits at the foot while the clock runs.
  softAsk = isSoft(a) ? a : null;
  if (a.kind === 'encounter' && (a.enc.army.gone || world.encounter !== a.enc)) return nextAsk();
  const box = $('prompt');
  box.classList.toggle('soft', !!softAsk);
  clearCard(box);
  box.dataset.card = a.kind;
  const pic = box.querySelector('img'), head = box.querySelector('h2'), text = box.querySelector('p');
  pic.hidden = true;
  head.title = text.title = '';
  text.textContent = '';
  const picture = src => {
    pic.onload = () => { pic.hidden = false; };
    pic.onerror = () => { pic.hidden = true; };
    if (!src) { pic.hidden = true; pic.removeAttribute('src'); }
    else if (pic.src.endsWith(src) && pic.complete) pic.hidden = !pic.naturalWidth;
    else pic.src = src;
  };
  // buttons: { label, run, off, why, sub, tip, live (read again every frame) }; `on`: the lit one (-1 none)
  let buttons = [], on = 0;
  const add = (label, run, more = {}) => buttons.push({ label, run, ...more });
  if (a.kind === 'choice') {
    const ev = a.ev;
    // The tournament is the realm's, not a village's: it is always put to you.
    if (ev.id !== 'tournament' && ev.id !== 'coronation' && ev.id !== 'charter' && (ev.at.owner !== 0 || !ev.at.town)) {
      ev.choices.at(-1).run();
      flash(`${ev.title}: it passes without you, as ${ev.at.name} ${ev.at.owner !== 0 ? 'is no longer yours' : 'is not a village you run'}.`, false);
      return nextAsk();
    }
    if (ev.id === 'charter') { rankCard(box, ev); picture(painting(`rank-${ev.rank.toLowerCase()}`)); on = -1; }
    else if (ev.from) askerCard(box, { house: { name: ev.from.name }, person: personOf(world, ev.from.pid) }, ev.title, ev.text);   // (a vassal's petition: their face)
    else { head.textContent = ev.title; text.textContent = ev.text; picture(ev.image); }
    if (ev.unlit) on = -1;   // (a choice too grave to suggest: no button is lit)
    // a choice answers with its text, or { ok, text } when it can be refused; a greyed one says why
    for (const c of ev.choices) add(c.label, () => {
      const r = c.run();
      if (!r) return;
      // A result with a story to it (a tournament won or lost) stays on a card until read, not a toast that is gone in a moment (QC round 2).
      const said = r.text ?? r;
      if (ev.then) return ev.then(said);
      if (said.length > 70) showResult(ev.title, said, 'Continue', () => {}); else flash(said, r.ok ?? true);
    }, { off: !c.ok, why: c.why, live: c, sub: c.text });
  } else if (a.kind === 'claim') {
    // Your claim to the crown: how each house answers, a row each (crown.js).
    const C = a.card;
    head.textContent = C.title;
    text.textContent = C.text;
    text.after(claimList(C.rows));
    add(C.yes, () => { const r = C.run?.(); if (r && !r.ok) flash(`${r.why}.`, false); panelKey = null; });
    if (C.no) add(C.no, () => {});
  } else if (a.kind === 'year') {
    // The year in one page, in the chronicle's own hand; it stops time like any card.
    head.textContent = a.page.title;
    text.textContent = 'Winter has come. The chronicler writes:';
    text.after(yearBody(a.page));
    add('Close', () => {});
  } else if (a.kind === 'captain') {
    const h = a.town.hostile;
    // The fight is over: the captain's question is dropped, not put back to wait. (Left as the waiting soft card, it was
    // pushed back and picked again without end when the storm was won with an offer queued: a stack overflow that stopped the clock.)
    if (!h || a.town.battle.winner !== null) { softAsk = null; box.classList.remove('soft'); return nextAsk(); }
    head.textContent = 'Your captain';
    text.textContent = 'Shall I take it from here, my lord?';
    add('Yes', () => { h.captain = true; h.captainAt = a.controls.orders || 0; });
    add('Not yet', () => {});
  } else if (a.kind === 'war') {
    // Marching on a house you are at peace with (the order above): say what war costs.
    const p = a.poi, H = FACTIONS[p.owner], army = a.army;
    if (!H?.alive || army.gone || world.atWar(0, p.owner)) { if (!army.gone && world.atWar(0, p.owner ?? -1)) { if (army.at === p) world.arrive(army, p); else world.order(army, p); } return nextAsk(); }
    head.textContent = army.at === p ? `Attack ${p.name}?` : `March on ${p.name}?`;
    text.textContent = `${p.name} belongs to ${H.name}, and you are at peace with them. To attack it you must declare war first: ${warCost(world, p.owner).join('; ')}.${(r => r ? ` What you know of it: ${r.text}` : '')(scoutReport(world, p, army))}`;
    add(army.at === p ? 'Declare war and attack' : 'Declare war and march', () => { const r = dipAct(world, p.owner, 'war'); if (r?.text) flash(r.text, r.ok ?? true); if (army.at === p) world.arrive(army, p); else if (!world.order(army, p)) flash('They cannot march there now.', false); else selected = army; });
    if (army.at !== p) add('March there in peace', () => { if (world.order(army, p)) flash(`${army.name} ${verb(army.name, 'marches', 'march')} to ${p.name}, and will wait outside: you are at peace with ${H.name}.`, true); });
    add('Stay', () => {});
  } else if (a.kind === 'warNotice') {
    const records = unreadDeclarations(world);
    if (!records.length) return nextAsk();
    const notices = records.map(war => war.notice);
    const declared = notices.filter(n => n.declared), one = notices.length === 1;
    const house = n => FACTIONS[n.house].name;
    head.textContent = one && declared.length ? `${house(notices[0])} has declared war on you`
      : declared.length ? 'War declared against you' : 'A league has formed against you';
    if (one) {
      const H = FACTIONS[notices[0].house];
      box.prepend(Object.assign(document.createElement('div'), { className: 'face-mark', innerHTML: portrait(faceOf(lordOf(world, H.index) || H, world)) }));
    }
    const lines = notices.map(n => {
      const news = n.declared ? 'declared war on you' : 'was already at war with you';
      if (n.kind === 'league') return `${house(n)} ${news} and joined the league${n.reason ? ` because ${n.reason}` : ''}.`;
      if (n.kind === 'claim') return `${house(n)} ${news} and opposes your claim to the crown.`;
      return one ? n.reason : [`${house(n)} ${news}.`, n.reason].filter(Boolean).join(' ');
    });
    const inLeague = notices.some(n => n.kind !== 'house' && world.coalition?.members.includes(n.house));
    if (inLeague) lines.push(world.coalition.claim ? 'The houses opposing your claim fight under one banner. Defeating their host breaks their opposition to your claim.' : 'The league will muster one host. Defeating it breaks the league and lets you choose peace house by house.');
    text.textContent = lines.join('\n\n');
    const acknowledge = () => { records.forEach((war, i) => { if (war.notice === notices[i]) delete war.notice; }); };
    add('Understood', acknowledge);
    add(one ? `View ${house(notices[0])}` : 'View houses', () => {
      acknowledge();
      if (one) openHouse(FACTIONS[notices[0].house]); else realm.show('houses');
    });
  } else if (a.kind === 'leagueVictory') {
    const houses = a.members.filter(h => world.atWar(0, h) && warOf(world, 0, h)?.leaguePeace).map(h => FACTIONS[h]);
    head.textContent = 'You broke the league';
    text.textContent = houses.length
      ? `You defeated the league host. You are still at war with ${houses.map(h => h.short).join(', ')}. Each offers to leave the borders where they stand. You can carry on with your siege and return to any house’s peace terms later.`
      : 'You defeated the league host. Its houses have gone their separate ways.';
    add(houses.length ? 'Keep fighting' : 'Continue', () => {});
    for (const house of houses) add(`Terms with ${house.short}`, () => openHouse(house));
  } else if (a.kind === 'news') {
    head.textContent = a.title;
    text.textContent = a.text;
    add('Good', () => {});
  } else if (a.kind === 'succession') {
    ({ buttons, on } = successionCard(box, a.card));
  } else if (a.kind === 'first') {
    // A moment, the first time it happens (checkMoments).
    head.textContent = a.title;
    text.textContent = a.text;
    text.title = a.tip || '';
    picture(painting(a.key));
    if (a.see) add('See them', a.see);
    add('Go on', () => {});
  } else if (a.kind === 'taken') {
    const p = a.poi;
    if (!p.undecided || p.owner !== 0 || !p.town) { box.classList.remove('open'); return nextAsk(); }
    head.textContent = `${p.name} is yours`;
    text.textContent = `${a.why || `You rule ${world.ruledByYou(p)} places yourself.`}\n${RULE_IT}\n${GRANT_IT}`;
    add('Rule it yourself', () => { delete p.undecided; panelKey = null; });
    add('Grant it to…', () => { showWorld(); selected = p; worldControls.lookAt(p); pickVassal(p); });
  } else if (a.kind === 'offer') {
    if (!a.house.alive) return nextAsk();
    ({ buttons, on } = offerCard(box, a));
  } else if (a.kind === 'alarm') {
    const p = a.poi;
    if (!p.town) return nextAsk();
    head.textContent = `${p.name} is under attack!`;
    // The nearest army of yours free to march can be sent to relieve it.
    const help = world.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.halted && !a.retreating)
      .map(a => [a, world.route(a.at || a.last, p).length + Math.hypot(a.x - (a.at || a.last).x, a.z - (a.at || a.last).z)])
      .filter(([, d]) => Number.isFinite(d)).sort((x, y) => x[1] - y[1])[0]?.[0];
    text.textContent = `Enemy soldiers are in the village. Your garrison will fight on its own if you stay away.`
      + (help ? ` ${help.name} (${headcount(help.units)} men) could march to its relief.` : '');
    add(a.raid ? `Defend ${p.name}` : `Go to ${p.name}`, () => enterTown(p));
    if (help) add(`Send ${help.name}`, () => { if (world.order(help, p)) { selected = help; flash(`${help.name} marches to relieve ${p.name}.`, true); } });
    add(a.raid ? 'Let the garrison fight' : 'Stay here', () => {});
  } else {
    box.dataset.card = 'meet';
    ({ buttons, on } = meetCard(box, a.enc));
  }
  const row = box.querySelector('.row');
  row.innerHTML = '';
  shown = [];
  // An answer with words of its own (a charter, an envoy's gift) is a card: its name over what it does.
  const cards = buttons.some(b => b.sub);
  row.classList.toggle('nodes', cards);
  buttons.forEach((b, k) => {
    const btn = document.createElement('button');
    if (b.sub) { btn.className = 'node'; btn.innerHTML = '<b></b><small></small>'; btn.firstChild.textContent = b.label; btn.lastChild.textContent = b.sub; }
    else btn.textContent = b.label;
    if (!cards && k === on && !b.off) btn.classList.add('on');
    if (b.tip) btn.title = b.tip;
    why(btn, b.off ? b.why || 'Not now' : '');
    if (b.live) shown.push([btn, b.sub ? { get ok() { return b.live.ok; }, get why() { return b.live.why; }, text: b.sub } : b.live]);
    btn.onclick = () => { if (!armed()) return; box.classList.remove('open', 'arming'); softAsk = null; b.run(); };
    row.append(btn);
  });
  const arm = a.kind === 'offer' || a.kind === 'warNotice' || a.kind === 'leagueVictory' || a.kind === 'war' || a.kind === 'claim' || (a.kind === 'choice' && !isSoft(a));
  armUntil = arm ? performance.now() + ARM_MS : 0;
  box.classList.toggle('arming', arm);
  box.classList.add('open');
}

// The houses on a claim card: name, stand, and what one that is not with you asks.
function claimList(rows) {
  const el = document.createElement('div');
  if (!rows) return el;
  el.className = 'page claimrows';
  el.innerHTML = rows.map(r => `<div class="r ${r.stand}"><i style="background:${r.color}"></i><div><b>${r.name}</b> <small>${r.lord}</small><em>${r.standWords}</em>${r.quote ? `<p>“${r.quote}”</p><small>${r.ask}</small>` : `<small>${r.why}</small>`}</div></div>`).join('')
    || '<p>No great house is left to answer.</p>';
  return el;
}

// ---- Part 2: the victory shatters ----

// The map made again, with new land on it (the wall's fall, and Norrhold past the Gate).
function remapWorld() {
  const old = worldView;
  worldView = new WorldView(stage, world);
  worldControls.view = worldView;
  if (mode === 'world') stage.use(worldView.scene);
  stage.dispose(old.scene);
  selected = null;
  panelKey = null;
}

// The crowned screen breaks into shards that fall away; behind it, the wall is down and
// the land beyond it is on the map.
function crownedThenNorth() {
  const shot = snapshot('You are crowned', 'Long live the king.');
  if (mode !== 'world') showWorld();
  world.beginPart2();
  audio.play('collapse'); // audio: the wall falls
  const old = worldView;
  worldView = new WorldView(stage, world);
  worldControls.view = worldView;
  stage.use(worldView.scene);
  stage.dispose(old.scene);
  const b = world.wall.breaches[0];
  if (b) Object.assign(worldControls.cam, { x: b.x, z: b.z + 220, dist: 760 });
  selected = null;
  panelKey = null;
  paused = false;
  ceremony(4500);   // the shards take 3.6 s to fall: the north waits for them (set last: building the new map stalls a frame)
  shatter(shot);
}

// This frame of the map with the crowned card drawn over it, as an image.
function snapshot(title, text) {
  stage.renderer.render(stage.current(), stage.camera);
  const src = stage.renderer.domElement, c = document.createElement('canvas');
  c.width = innerWidth; c.height = innerHeight;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0, c.width, c.height);
  const w = Math.min(460, c.width - 40), h = 150, x = (c.width - w) / 2, y = c.height / 2 - h / 2;
  g.fillStyle = '#e8d9b0'; g.strokeStyle = '#4a3018'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(x, y, w, h, 3); g.fill(); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#8d3b16'; g.font = "30px 'IM Fell English SC', Georgia, serif";
  g.fillText(title, c.width / 2, y + 62);
  g.fillStyle = '#6a5a40'; g.font = "16px 'Alegreya Sans', system-ui, sans-serif";
  g.fillText(text, c.width / 2, y + 100);
  return c.toDataURL();
}

function shatter(url) {
  const box = document.createElement('div');
  box.id = 'shatter';
  document.body.append(box);
  const cols = 8, rows = 6, jit = () => (Math.random() - 0.5) * 0.7;
  const pt = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const edge = i === 0 || j === 0 || i === cols || j === rows;
    pt.push({ x: (i + (edge ? 0 : jit())) / cols * 100, y: (j + (edge ? 0 : jit())) / rows * 100 });
  }
  const at = (i, j) => pt[j * (cols + 1) + i];
  const tris = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
    if ((i + j) % 2) tris.push([a, b, c], [a, c, d]); else tris.push([a, b, d], [b, c, d]);
  }
  const shards = tris.map(t => {
    const el = document.createElement('div');
    el.className = 'shard';
    el.style.backgroundImage = `url(${url})`;
    el.style.clipPath = `polygon(${t.map(p => `${p.x}% ${p.y}%`).join(',')})`;
    const cx = t.reduce((n, p) => n + p.x, 0) / 3, cy = t.reduce((n, p) => n + p.y, 0) / 3;
    el.style.transformOrigin = `${cx}% ${cy}%`;
    box.append(el);
    return { el, cx, cy };
  });
  document.body.classList.add('quake');
  // A moment of cracks, then everything falls, the middle first.
  setTimeout(() => {
    for (const s of shards) {
      const dx = s.cx - 50, dy = s.cy - 50, far = Math.hypot(dx, dy);
      const delay = far * 9 + Math.random() * 120;
      s.el.style.transition = `transform 1.7s cubic-bezier(.45,.05,.85,.4) ${delay}ms, opacity 1.2s ease-in ${delay + 600}ms`;
      s.el.style.transform = `translate(${dx * 6}px, ${900 + Math.random() * 400}px) rotate(${(Math.random() - 0.5) * 140}deg) scale(${0.85 + Math.random() * 0.3})`;
      s.el.style.opacity = '0';
    }
  }, 450);
  setTimeout(() => document.body.classList.remove('quake'), 1100);
  setTimeout(() => box.remove(), 3600);
}

// A card that says how something came out. `book`: the chronicle can be read from it. `end`: the campaign's last card,
// with its figures ({ stats, crown }).
function showResult(title, text, button, fn, book = false, end = null, rank = null) {
  const box = $('result');
  box.dataset.card = end ? 'end' : rank ? 'rank' : 'result';
  for (const el of box.querySelectorAll('.card-body, .mark, .book, img')) el.remove();
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = text;
  const row = box.querySelector('.row'), btn = row.querySelector('button');
  btn.textContent = button;
  btn.classList.toggle('on', !end);
  btn.onclick = () => { box.classList.remove('open'); fn(); };
  if (end?.crown || rank) box.prepend(crownMark());
  if (rank) {
    const pic = Object.assign(document.createElement('img'), { className: 'event', alt: '', hidden: true });
    pic.onload = () => { pic.hidden = false; };
    pic.src = painting(rank.key);
    box.prepend(pic);
    row.before(Object.assign(document.createElement('div'), { className: 'card-body', innerHTML: rankBody(rank.opens, false) }));
  }
  if (end) row.before(Object.assign(document.createElement('div'), { className: 'card-body', innerHTML: endBody(end.stats) }));
  // At the end of a campaign, its story can be read before you go on.
  if (book && world.chronicle?.length) {
    const b = Object.assign(document.createElement('button'), { className: `book${end ? ' on' : ''}`, textContent: 'Read the chronicle' });
    b.onclick = () => openChronicle();
    if (end) btn.before(b); else btn.after(b);
  }
  box.classList.add('open');
}

// The last card: the title, one line of who ruled and when, and the campaign's figures.
function showEnd(title, won, toTitle, more = '') {
  const me = lordOf(world, 0), held = world.pois.filter(p => p.owner === 0);
  const people = Math.round(held.reduce((n, p) => n + (p.town ? p.town.population : p.eco?.pop || 0), 0));
  const mins = Math.round(world.time / 60), time = mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
  const rank = world.crowned ? (me?.sex === 'f' ? 'Queen' : 'King') : world.rank;
  const year = ORDINAL(Math.floor(world.time / YEAR) + 1), whose = me?.sex === 'f' ? 'her' : me?.sex === 'm' ? 'his' : 'their';
  const R = world.record || { won: 0, lost: 0 };
  showResult(title, [me ? `${me.name}, ${rank}, in the ${year} year of ${whose} house's ${won ? 'rise' : 'story'}.` : '', more].filter(Boolean).join(' '), 'New campaign', toTitle, true, {
    crown: won,
    stats: [{ icon: 'castle', value: held.length, word: 'Places' }, { icon: 'battle', value: R.won, rest: R.lost, word: 'Battles won, and lost' },
      { icon: 'people', value: people.toLocaleString('en-US'), word: 'People' }, { icon: 'chronicle', value: time, word: 'Time played' }],
  });
}

// " · 60 levies home in 7 min", for an army card.
function levyLine(a) {
  return [['levies', u => u.sworn === undefined], ['sworn men', u => u.sworn !== undefined]].map(([what, ok]) => {
    const ls = a.units.filter(u => u.until && ok(u));
    if (!ls.length) return '';
    const n = headcount(ls), t = Math.min(...ls.map(u => u.until));
    return t >= UNMARCHED ? ` · ${n} ${what}: their term begins at the march` : ` · ${n} ${what} home in ${Math.max(1, Math.ceil((t - world.time) / 60))} min`;
  }).join('');
}

// ---- notices ----
// News belongs in the Log and the middle of the screen stays clear: only what needs you, or went against you, gets a
// line, top left under the tabs (in a village or a battle, at the top). `button`: what the line offers. `secs`: real
// seconds a line stays (0: until it is dealt with; a one-sided fight's waits as long as the fight, World.oneSided).
const notices = new Map();   // encounter → its line
const noticeBox = Object.assign(document.createElement('div'), { id: 'notices', className: 'hud kit' });
function placeNotices() {
  const home = mode === 'world' ? $('alerts') : document.body;
  if (noticeBox.parentElement !== home) home.append(noticeBox);
}
function notify(text, { button = null, run = null, secs = 7, good = true } = {}) {
  if (!button && good) return null;   // (news: whoever sent it has written it in the log)
  const el = Object.assign(document.createElement('div'), { className: `urgent${good ? ' amb' : ''}` }), line = document.createElement('b');
  line.textContent = text;
  el.append(line);
  let timer = null;
  const card = {
    el,
    close: () => { clearTimeout(timer); el.remove(); },
    // (the fight it offered is over: won, it is only news; lost, it is said for a while)
    settle: (words, won) => { if (won) return card.close(); line.textContent = words; el.querySelector('button')?.remove(); el.classList.remove('amb'); clearTimeout(timer); timer = setTimeout(card.close, 7000); },
  };
  if (button) {
    const b = Object.assign(document.createElement('button'), { className: 'btn sm', textContent: button });
    b.onclick = () => { card.close(); run(); };
    el.append(b);
  }
  if (secs) { timer = setTimeout(card.close, secs * 1000); el.dataset.passing = '1'; }
  noticeBox.append(el);
  // (only a passing line is ever pushed off: one waiting on you stays until it is dealt with)
  while (noticeBox.children.length > 4 && noticeBox.querySelector('[data-passing]')) noticeBox.querySelector('[data-passing]').remove();
  placeNotices();
  return card;
}
function oneSidedNotice(enc) {
  const o = world.autoOdds(enc), where = enc.poi ? enc.poi.name : 'the road';
  const text = enc.kind === 'assault'
    ? `${enc.army.name} (${o.us}) comes on ${where}, held by ${o.them}: it will settle itself.`
    : `${enc.army.name} (${o.us}) meets ${enc.enemy.name.replace(/^The /, 'the ')} (${o.them}) at ${where}: it will settle itself.`;
  const card = notify(text, { button: 'Take command', secs: 0, run: () => {
    notices.delete(enc);
    if (world.encounter !== enc || mode === 'field') return;
    enc.auto = undefined;
    if (enc.kind === 'assault') { world.storm(enc); enterTown(enc.poi); } else startField(enc);
  } });
  notices.set(enc, card);
}
// Cards whose fight is over, however it ended, go.
function tickNotices() {
  for (const [enc, card] of notices) {
    if (world.encounter === enc && enc.auto !== undefined) continue;
    notices.delete(enc);
    if (card.el.querySelector('button')) card.close();   // (a settled card says how it went, and goes by itself)
  }
}

function flash(text, good = false) {
  const t = $('toast');
  for (const line of $('log').children) if (line.textContent === text) line.remove();   // said once, below
  t.textContent = text;
  t.classList.toggle('good', good);
  t.classList.add('show');
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => t.classList.remove('show'), 2200);
}

const blocked = () => $('starthere').classList.contains('open') || ($('prompt').classList.contains('open') && !$('prompt').classList.contains('soft')) || $('result').classList.contains('open') || !!$('battleresult');

// ---- the world panel ----

// Great works at a place (works.js): what is being built there, the restored city's
// stages, and what can be started, each with its price and why not.
function worksBox(p) {
  const W = world.works, doing = W?.doing?.p === p.id ? W.doing : null;
  const done = p.kind === 'crown' ? Object.entries(WORKS).filter(([k]) => W?.done?.[k]).map(([, x]) => x.done) : [];
  const open = doing ? [] : worksAt(world, p);
  if (!doing && !done.length && !open.length) return '';
  return `<h4>Great works</h4>`
    + done.map(t => `<p class="note">${ico('crown', '#e8c45a')} ${t}</p>`).join('')
    + (doing ? `<p class="status">${doing.name}: ${Math.round(100 * (1 - doing.left / doing.of))}% · ${clock(doing.left)} left</p>` : '')
    + open.map(o => `<button data-act="work:${o.key}" class="wide" ${o.ok ? '' : 'disabled'} title="${o.ok ? o.W.about : `${o.why}. ${o.W.about}`}">${ico(o.W.icon, '#e8c45a')} ${o.W.name}${o.br ? ` above ${p.name}` : ''} (${o.W.gold} gold)</button>`).join('');
}

// A market town's wares (treasury.js): a lot of each at today's price, carted to your
// nearest village. The price rises with every lot you buy and settles back slowly.
function marketBox(p) {
  if (!isMarket(p) || !p.seen) return '';
  const rows = Object.entries(WARES).map(([g, W]) => {
    const c = buyCheck(world, p, g), price = priceAt(p, g);
    return `<button data-act="buy:${g}" class="wide" ${c.ok ? '' : 'disabled'} title="${c.ok ? (c.to === p ? 'Straight into the stores' : `A cart takes them to ${c.to.name}; raiders can rob it`) : c.why}">${ico(g)} ${W.lot} ${W.name} · ${price} gold${c.ok || !c.to ? '' : `<small>${c.why}</small>`}</button>`;
  }).join('');
  return `<h4>Buy at the market</h4>${rows}`;
}

let panelKey = null;
const hideoutAbout = p => (p.lair ? "The outlaw king's lair. Storm it while they are home and they are beaten: their hoard is yours."
  : 'An outlaw hideout: they live by what they take from carts and villages. Stormed, it is razed, not held, and its plunder is yours.');
// The one button for raising men (specs/MUSTER.md).
const musterButton = (words = 'Muster a host') => `<button data-act="host" data-f="musterbtn" class="wide" title="Call men from your villages, vassals and countryside${['Duke', 'King'].includes(world.rank) ? ', and your armies in the field,' : ''} to one place as one host. You see who comes and what it costs first">${words}</button>`;
// The head of a card; what the thing is, in words, waits in its tooltip.
const tipSafe = t => attrSafe(t).replace(/"/g, '&quot;');
const head = (words, about = '', extra = '') => `<h3${about ? ` title="${tipSafe(about)}"` : ''}><span>${words}</span>${extra}</h3>`;
// Several ways to do one thing stand behind one button.
const foldRow = (words, tip, body, cls = '') => `<div class="fold${cls ? ` ${cls}` : ''}"><button data-act="fold" class="wide" title="${tipSafe(tip)}">${words} ▾</button><div class="fold-body">${body}</div></div>`;
function worldPanel() {
  const el = $('wpanel'), it = selected;
  if (it) lordOpen = false;
  // (your own realm's card says what the Realm screen says, so it waits while that is open)
  el.hidden = !it && (!lordOpen || realm.open);
  el.classList.toggle('house', !!it?.house);
  if (el.hidden) { panelKey = null; return; }
  const own = it && (it.units ? it.side === 0 : it.owner === 0);
  const waitingAt = it && it.units && it.at && !it.path.length ? it.at : null;
  if (it?.house) return housePanel(el, it.house);
  const canEnter = !!waitingAt && world.canEnterHolding(it, waitingAt);
  const company = waitingAt ? world.armies.filter(o => o !== it && o.side === 0 && !o.wagon && o.at === waitingAt && !o.path.length).length : 0;
  const carts = own && it.units && !it.wagon && !it.escort ? cartsNear(world, it) : [];
  const recall = it?.wagon?.run && canRecallRun(world, it);
  const key = !it ? `none:${world.home?.owner}:${world.rank}` : it.hideout ? `h${it.id}:${!!it.town}:${!!it.lair}:${world.rank}` : it.units ? `a${it.id}:${waitingAt?.id || ''}:${canEnter}:${it.retreating}:${company}:${carts.map(c => c.id)}:${it.escort || ''}:${!!recall}` : `p${it.id}:${it.owner}:${!!it.town}:${world.rank}:${world.pois.filter(q => q.owner === 0 && q.town).length}:${it.vassal || ''}:${world.overseer(it) ? 'look' : ''}:${living(world).map(v => v.id).join('.')}:${world.kinAtCourt().map(q => q.pid).join('.')}:${it.undecided ? grantPick === it.id ? 'pick' : 'ask' : ''}`;
  if (key !== panelKey) {
    panelKey = key;
    if (!it) el.innerHTML = head('Your realm', 'Click a house to deal with its lord. Click a place or an army on the map to select it; double-click one of your villages to go there.', '<button class="close-t" data-act="closelord" title="Close" data-key="Esc">×</button>') + `<p data-f="rank" class="status"></p><p data-f="lord" class="lordline" data-act="findlord"></p><p data-f="realm"></p><p data-f="gold"></p><div data-f="claim"></div><div data-f="charters"></div><div class="houses" data-f="wars"></div><div class="houses" data-f="houses"></div><div class="vassals" data-f="vassals"></div><div class="decrees" data-f="decrees"></div>`
      + (world.rank !== 'Reeve' ? musterButton() : '')
      + `<button data-act="chronicle" class="wide">Read the chronicle</button>`;
    else if (it.wagon?.trade) el.innerHTML = head(it.name, 'Caravans carry gold between market towns. When one arrives, its lord is paid, and the market at the other end takes half as much again. An enemy or outlaw army that meets it takes the gold; one of your armies can ride with it as an escort.') + `<p data-f="men"></p><p class="status" data-f="status"></p>`;
    else if (it.wagon?.house) el.innerHTML = head(it.name, "A house's cart, bringing food (and sometimes arms) to a place of theirs that is short. Meet it on the road at war, and the food is yours.") + `<p data-f="men"></p><p class="status" data-f="status"></p>`;
    else if (it.wagon?.run) el.innerHTML = head(it.name, `${it.wagon.order ? 'A wagon ferrying a shipment between your holdings.' : 'Spare goods and a few families for another of your villages.'} A raider who meets it on the road seizes the lot; one of your armies can ride with it.`) + `<p data-f="men"></p><p class="status" data-f="status"></p>` + (recall ? '<button class="wide" data-act="recallrun">Recall wagon</button>' : '');
    else if (it.wagon) el.innerHTML = head(it.name, 'Wagons drive straight for their army. Enemy armies that meet one on the way take its food.') + `<p data-f="men"></p><p class="status" data-f="status"></p>`;
    else if (it.units) el.innerHTML = head('<span data-f="name"></span>', own ? 'To march: click a place and press March on its card, or right-click it. Right-click a visible enemy party to intercept it on the road.' : '') + `<p data-f="men"></p><p data-f="units" class="units"></p><div data-f="combine"></div><p data-f="food"></p><p class="note" data-f="captain"></p><p class="note" data-f="riders"></p><p class="status" data-f="status"></p><div data-f="hosts"></div>`
      + (!own ? '<p data-f="plunder"></p><div data-f="intercept"></div>' : '')
      + (own && !it.wagon && world.rank !== 'Reeve' ? musterButton() : '')
      + (own ? `<button data-act="ride" class="wide" data-f="ride"></button>` : '')
      + (own ? `<button data-act="wagon" class="wide" data-f="wagon"></button>` : '')
      + carts.map(c => `<button data-act="escort:${c.id}" class="wide" title="The army rides beside the cart until it arrives. A raider must beat it first.">Escort the ${c.name.replace(/^(Caravan|Supply)/, m => m.toLowerCase())}</button>`).join('')
      + (own && waitingAt ? world.armies.filter(o => o !== it && o.side === 0 && !o.wagon && o.at === waitingAt && !o.path.length).map(o => `<button data-act="join:${o.id}" class="wide" title="${capWhy(world.rank, capMore(world))}">Join with ${o.name} (${Math.min(headcount(o.units), Math.max(0, world.armyCap - headcount(it.units)))} of ${headcount(o.units)} fit)</button>`).join('') : '')
      + (canEnter ? `<button data-act="garrison" class="wide">Enter ${waitingAt.name}</button>` : '');
    else el.innerHTML = head(it.name, [it.epithet ? `${it.name}, ${it.epithet}` : '', it.hideout ? hideoutAbout(it) : `${KINDS[it.kind].name}: ${KINDS[it.kind].about}`].filter(Boolean).join('\n'))
      + `<p class="sub" data-f="owner"></p>${it.wyrd ? '<p class="note" data-f="wyrd"></p>' : ''}<div data-f="eye"></div><p class="sub" data-f="men"></p><p class="scout" data-f="scout"></p><p class="status" data-f="status"></p><div data-f="holds"></div><p class="note" data-f="here"></p>${offerBlock(it)}<div data-f="hosts"></div>`
      // (what the mock-up's card leads with: go in, call men here, give it away; the marches under them)
      + (it.town ? `<button class="wide" data-act="enter">Enter ${it.kind === 'village' ? 'the village' : it.name}</button>${world.rank === 'Reeve' ? '<button class="wide" data-act="muster">Muster the garrison</button>' : ''}`
        + (own && world.rank !== 'Reeve' ? musterButton('Muster a host here') : '')
        // (while the offer of a new place is open it stands at the top of the card instead: offerBlock)
        + (own && !(it.undecided && grantPick !== it.id) && world.rank !== 'Reeve' && world.home !== it ? foldRow('Give it to a vassal', 'A vassal runs it for you: a share of its gold and men, and one less village to watch. Taking it back means holding them prisoner.',
          `<button data-act="grant" class="wide" data-f="grant">Give it to a new vassal</button>`
          + living(world).map(v => `<button data-act="grant:${v.id}" class="wide">Give it to ${v.name}</button>`).join('')
          + world.kinAtCourt().map(q => `<button data-act="kin:${q.pid}" class="wide" title="Loyal for good, and never in a faction or a rising">Give it to ${world.kinWords(q)}</button>`).join('')
          + world.knightable().map(c => c.kind === 'mage'
            ? `<button data-act="knight:p${c.pid}" class="wide">Raise ${c.name} (${mageWord(c)}) to ${c.sex === 'f' ? 'lady' : 'lord'} of ${it.name}<small>${c.sex === 'f' ? 'She keeps her' : 'He keeps his'} spells and rides to war on horseback</small></button>`
            : `<button data-act="knight:${c.id}" class="wide" title="Captain ${c.name} becomes a loyal vassal and leaves the army">Knight Captain ${c.name} with it</button>`).join('')
          + (it.undecided ? `<button data-act="ruleit" class="wide">Rule it yourself</button>` : ''), 'grant') : '')
        // (creator, 2026-11-20) Supplies are asked for by the village that needs them: another
        // of your villages sends half its spare food and building goods here.
        + (own ? (q => q.length ? foldRow('Ask for supplies', 'Another of your villages sends half its spare food and building goods here, and four families if it can spare them.',
          q.map(o => `<button data-act="run:${o.id}" class="wide" data-f="run${o.id}">Ask ${o.name} for supplies</button>`).join(''), 'runs') : '')(world.pois.filter(o => o !== it && o.owner === 0 && o.town).sort((a, b) => Math.hypot(a.x - it.x, a.z - it.z) - Math.hypot(b.x - it.x, b.z - it.z)).slice(0, 4)) : '')
        : '')
      + `<div data-f="march" class="marchbtns"></div>${northNote(world, it) ? `<p class="note">${it.homeland ? northNote(world, it) : `<b>${northNote(world, it)}</b>`}</p>` : ''}<div class="works" data-f="works"></div><div class="market" data-f="market"></div>`
      + (it.town ? ''
        : it.vassal ? `${own && world.rank !== 'Reeve' ? musterButton('Muster a host here') : ''}<div data-f="vassal"></div>
          <div class="dues"><span>Dues</span><button data-act="v:dues-" title="Lighter dues please them">−</button><b data-f="dues"></b><button data-act="v:dues+" title="Heavier dues anger them">+</button></div>
          <div class="dues"><span>Levies</span><button data-act="v:levy-" title="Lighter levies please them">−</button><b data-f="levy"></b><button data-act="v:levy+" title="Heavier levies anger them">+</button></div>
          <div class="row"><button data-act="v:gift">Gift (${GIFT} gold)</button><button data-act="v:honour" title="Free, now and then: they are pleased, the proud among the others less so">Honour them</button></div>
          <div class="feud" data-f="feud"></div>
          <button data-act="deal" class="wide" title="Opinion and its reasons, wants, power, the council, land, demands, calling to arms and arrest">Deal with them in the Realm screen</button>
          <button data-act="visit" class="wide" title="See their village as it stands. You can look, not build or give orders.">Look round ${it.name}</button>
          <div class="row" data-f="takeback"></div>`
        : world.overseer(it) ? `<button data-act="visit" class="wide" title="${FACTIONS[it.owner].name} is sworn to you: its places and armies light the map for you. You can look round, not build or give orders.">Look round ${it.name}</button><div data-f="intel" class="intel"></div>`
        : it.hideout ? ''
        : `<div data-f="intel" class="intel"></div><button data-act="spy" class="wide" data-f="spy"></button>`);
  }
  const set = (f, v) => { const e = el.querySelector(`[data-f="${f}"]`); if (e && e.dataset.was !== v) { e.dataset.was = v; e.innerHTML = v; } };
  if (it) set('hosts', hostCards(world, it));
  if (it && !it.units && !it.house) set('eye', eyeBlock(it));
  if (it && !it.units && !it.house) set('holds', holdsBlock(it));
  if (it && !it.units && !it.house) set('here', hereWords_(it));
  if (!it) {
    const held = world.pois.filter(p => p.owner === 0);
    const men = held.reduce((n, p) => n + (p.town ? p.town.garrison().reduce((k, r) => k + r.alive, 0) : headcount(p.garrison)), 0)
      + world.armies.filter(a => a.side === 0).reduce((n, a) => n + headcount(a.units), 0);
    set('rank', world.crowned ? (world.part === 2 ? 'King of the realm · the north is at war with you' : 'King of the realm') : `${world.rank} of ${world.home.owner === 0 ? world.home.name : 'nowhere'}`);
    // Your lord: who and where, in a line; the skills and traits on hover, a click finds them (V2-7 rule 8).
    const me = lordOf(world, 0), where = lordWhere(world);
    set('lord', me?.skills ? `${miniFace(world, me, 0)} <span>${attrSafe(me.name)} · ${attrSafe(where.text)}</span>` : '');
    const ll = el.querySelector('[data-f="lord"]'), lt = me?.skills ? `${lordTip(world)}\nClick to find ${himOf(me)} on the map.` : '';
    if (ll && ll.title !== lt) ll.title = lt;
    set('realm', `${held.length} of ${world.pois.length} places held · ${men} soldiers`);
    const backing = FACTIONS.filter(h => world.dip[h.index]?.backs && h.alive).length;
    const pay = elitePay(world, 0);
    set('gold', `${ico('gold', '#e8c45a')} ${Math.floor(FACTIONS[0].gold)} gold${pay ? ` · your soldiers draw ${Math.round(pay)} a minute` : ''}${backing ? ` · ${ico('crown', '#e8c45a')} ${backing} house${backing > 1 ? 's' : ''} back your claim` : ''}`);
    set('claim', claimLine(world));
    set('wars', warChips(world));
    set('charters', charterAhead(world));
    const list = el.querySelector('[data-f="houses"]');
    // Houses you have not met share one line; you learn who they are by finding their lands.
    const unmet = FACTIONS.slice(1, world.bandits).filter(h => !world.knows(h.index) && h.alive && !world.atWar(0, h.index));
    const rows = FACTIONS.slice(1, world.bandits).filter(h => !unmet.includes(h)).map(h => {
      const met = world.knows(h.index), war = world.atWar(0, h.index);
      const n = world.pois.filter(p => p.seen && p.known?.owner === h.index).length;
      const d = world.dip[h.index];
      const tie = d.vassal ? 'your vassal' : married(world, h.index) ? 'married' : d.allied ? 'allied' : war ? (world.coalition?.members.includes(h.index) ? 'in the coalition' : 'at war') : 'peace';
      return `<div class="h${h.alive ? "" : " gone"}${met && h.alive ? ' pick' : ''}" data-house="${h.index}"><i style="background:${met ? h.color : "#8a8478"}"></i><span>${met ? `${h.lord}` : 'An unknown house'}<br><small>${met ? `${h.name} · ${mood(houseOpinion(world, h.index)).toLowerCase()}` : 'not yet met'}</small></span><small class="${war ? 'war' : ''}">${!h.alive ? 'broken' : tie}</small></div>`;
    }).join('') + (world.invader !== null ? (h => `<div class="h${h.alive ? '' : ' gone'}"><i style="background:${h.color}"></i><span>${h.lord}<br><small>${h.name} · no terms</small></span><small class="war">${h.alive ? 'at war' : 'broken'}</small></div>`)(FACTIONS[world.invader]) : '') + (unmet.length ? `<div class="h unmet"><i style="background:#8a8478"></i><span>${unmet.length === FACTIONS.slice(1, world.bandits).length ? `${unmet.length} great houses` : `${unmet.length} more house${unmet.length > 1 ? 's' : ''}`}<br><small>not yet met: explore to find their lands</small></span><small></small></div>` : '');
    if (list.dataset.html !== rows) { list.dataset.html = rows; list.innerHTML = rows; }
    // Your vassals, after Crusader Kings 2: one opinion number, the reasons on hover.
    const vl = el.querySelector('[data-f="vassals"]'), vs = living(world);
    const vrows = vs.length ? `<h4>Vassals</h4>` + vs.map(v => {
      const o = opinion(world, v), held = holdingsOf(world, v);
      const men = held.reduce((n, p) => n + headcount(p.garrison), 0);
      const initials = v.name.split(' ').slice(1).map(w => w[0]).join('');
      const why = [...o.why.map(([n, t]) => `${n > 0 ? '+' : ''}${n} ${t}`), graceWords(world, v)].filter(Boolean).join('\n');
      const foe = v.feud && world.vassals.find(x => x.id === v.feud);
      const marks = (world.faction?.members.includes(v.id) ? ' · <b class="war">⚑ faction</b>' : '') + (foe ? ` · <b class="war">feuding with ${foe.name}</b>` : '');
      return `<div class="h pick" data-vassal="${v.id}" title="${moodWord(o.total)}\n${why}"><i class="shield" style="background:${v.color}">${initials}</i><span>${v.name}${v.council ? ` ${ico('crown', '#e8c45a')}` : ''}<br><small>${v.landless ? 'Landless, at your court: give them a village' : `${held.map(p => p.name).join(', ')} · ${men} men · paid ${Math.floor(v.paid)}`}${v.refusing ? ' · <b class="war">refusing</b>' : ''}${marks}</small></span><b class="op" style="color:${moodColor(o.total)}">${o.total > 0 ? '+' : ''}${o.total}</b></div>`;
    }).join('') : '';
    const jail = prisoners(world);
    const prows = vrows + (jail.length ? `<h4>In your dungeon</h4>` + jail.map(v => `<div class="h"><i class="shield" style="background:${v.color}">${v.name.split(' ').slice(1).map(w => w[0]).join('')}</i><span>${v.name}<br><small>${TEMPERS[v.temper].name}</small></span><button data-act="pardon:${v.id}" title="Out, grateful and landless, until you give them a village">Pardon</button></div>`).join('') : '');
    if (vl && vl.dataset.html !== prows) { vl.dataset.html = prows; vl.innerHTML = prows; }
    set('decrees', canDecree(world) ? '<h4>Royal decrees</h4>' + Object.entries(DECREES).map(([k, D]) => { const on = world.decrees?.on?.[k], c = decreeCheck(world, k);
      return `<button data-act="decree:${k}" class="wide${on ? ' on' : ''}" ${c.ok ? '' : 'disabled'} title="${D.good} ${D.bad}${c.ok ? '' : `\n${c.why}`}">${ico(D.icon, on ? '#e8c45a' : undefined)} ${on ? 'In force: ' : 'Decree '}${D.name.toLowerCase()}</button>`; }).join('') : '');
  } else if (it.wagon?.trade) {
    set('men', it.side === 0 || it.visible ? `${it.wagon.gold} gold · ${FACTIONS[it.side]?.name || ''}` : 'A caravan');
    const guard = world.armies.find(o => o.escort === it.id && !o.gone);
    set('status', `On the road to ${it.wagon.to.name}${guard ? `, guarded by ${guard.name}` : ''}`);
  } else if (it.wagon?.run) {
    set('men', it.wagon.empty ? (recall ? 'Empty, going back for more' : 'Empty wagon') : loadText(it.wagon));
    const guard = world.armies.find(o => o.escort === it.id && !o.gone);
    set('status', `${it.wagon.to === it.wagon.from ? 'Returning to' : 'On the road to'} ${it.wagon.to.name}${guard ? `, guarded by ${guard.name}` : ''}`);
  } else if (it.wagon) {
    set('men', `${it.wagon.food} food`);
    set('status', it.wagon.to.gone ? `Going back to ${it.wagon.from.name}` : `On the way to ${it.wagon.to.name}`);
  } else if (it.units) {
    const hurt = (it.wounded || []).reduce((n, u) => n + u.count, 0);
    // a rival army is only as clear as your eyes on it (world.updateVision): there, how big, which troops
    const know = it.side === 0 ? 3 : it.know ?? 3, men = headcount(it.units);
    set('name', know >= 2 ? it.name : 'An army in the distance');
    set('men', know < 2 ? 'Too far off to count' : know < 3 ? `About ${men < 100 ? Math.max(10, Math.round(men / 10) * 10) : Math.round(men / 50) * 50} men`
      : `${men}${it.side === 0 ? ` of ${world.armyCap}` : ''} men${hurt ? ` · ${hurt} wounded` : ''}${levyLine(it)}`);
    if (it.side === 0) { const e = el.querySelector('[data-f="men"]'); if (e && e.title !== capWhy(world.rank, capMore(world))) e.title = capWhy(world.rank, capMore(world)); }
    if (it.side === 0 || it.visible) {
      const home = fedAt(world, it), left = foodLeft(world, it);
      const heals = home && hallHonour(world, home, 'physicians'), fe = el.querySelector('[data-f="food"]');
      const why = [armyHonour(world, it, 'lean'), it.cartBoost && home && hallHonour(world, home, 'feeds')].filter(Boolean).map(h => `${wordsFor(h.line, personOf(world, h.by))} (${whyBy(world, h)})`).join('\n');
      if (fe && fe.title !== why) fe.title = why;
      set('food', `${ico('food', it.food > 0 ? '#c9b26a' : '#ff8a5a')} ` + ownWagonWords(it) + (home ? `Fed from ${home.name}${hurt ? `; the wounded are mending${heals ? ` twice as fast (${attrSafe(whyBy(world, heals))})` : ''}` : ''}`
        : it.food <= 0 ? (it.fedBy ? `Carts empty: fed from ${it.fedBy}` : it.quartered ? `<b class="war">Carts empty: living off the farms round ${it.quartered}</b>` : '<b class="war">Out of food: men are deserting</b>')
        : `Food for ${clock(left)}${it.siege && !world.byId[it.siege.p]?.frozen ? ', foraging' : ''}${winterAbroad(world, it) ? ' <span title="In winter your men eat half again as much outside your lands.">· winter: half again as much</span>' : ''}${left < 60 ? homeland(world, it) ? ', then your villages feed them' : ' <b class="war">running low</b>' : ''}`));
    }
    if (own) {
      const w = fedAt(world, it) ? null : wagonFrom(world, it), btn = el.querySelector('[data-f="wagon"]');
      const coming = world.armies.some(o => o.wagon?.to === it);
      // No wagon to send is no matter in your own lands (Manager, 2026-11-21: 147 mustered men
      // read "No village has food to send" at home): say how they will eat instead.
      const land = !w && homeland(world, it);
      set('wagon', coming ? 'A wagon is on its way' : w ? `Send ${w.load} food from ${w.p.name}` : land ? `No village has food to spare for a wagon; in your own lands the farms round ${land.name} will feed them` : 'No village has food to send');
      if (btn) why(btn, coming ? 'A wagon is already on its way.' : !w ? (land ? 'No village has food to spare for a wagon.' : 'No village has food to send.') : '');
      if (btn) btn.hidden = !!fedAt(world, it);
    }
    set('units', know < 3 ? 'Too far off to make out which troops' : unitLines(it.units, it.side === 0));
    const spare = it.side === 0 && !it.wagon ? it.units.length - combinedCount(it) : 0;
    set('combine', spare > 0 ? `<button data-act="combine" class="wide" title="Regiments of one kind become one; gear and experience are averaged by the number of men">Combine like regiments (${it.units.length} into ${it.units.length - spare})</button>` : '');
    if (own || it.visible) { const listed = own && hostsIn(world, it).length ? '' : ridersLine(world, it); set('captain', captainLine(world, it, { listed: !!listed || own && hostsIn(world, it).length > 0 }) + commanderHonours(it)); set('riders', listed); const ce = el.querySelector('[data-f="captain"]'); if (ce) ce.title = captainMemory(world, it); }
    // (a host's army has the button on the host's card, which keeps the host's list: one button for it)
    if (own) { set('ride', 'Who rides…'); const rb = el.querySelector('[data-f="ride"]'); if (rb) rb.hidden = hostsIn(world, it).length > 0; }
    if (!own && it.visible) {
      set('intercept', world.armies.filter(a => world.canPursue(a, it)).map(a => `<button class="wide" data-act="march:${a.id}">Attack with ${attrSafe(a.name)} (${headcount(a.units)})</button>`).join(''));
      set('plunder', lootSize(it.loot) ? `Carrying ${attrSafe(lootWords(it.loot))}. Win the battle to recover it.` : '');
    }
    const sp = it.siege && world.byId[it.siege.p];
    const slow = sp && [hallHonour(world, sp, 'laidup'), armyHonour(world, it, 'siegemaster')].filter(Boolean).map(h => attrSafe(whyBy(world, h))).join('; ');
    if (sp) set('status', (sp.siegeFood > 0 ? `Besieging ${sp.name}: its stores last about ${clock(sp.siegeFood / (armyHonour(world, it, 'siegemaster')?.n2 || 1))}` : `Besieging ${sp.name}: the place is starving`) + (slow ? ` (${slow})` : ''));
    else if (it.pursue != null) set('status', `Intercepting ${attrSafe(world.armies.find(a => a.id === it.pursue)?.name || 'an enemy party')}`);
    else if (it.escort) set('status', `Riding with the ${world.armies.find(o => o.id === it.escort)?.name.replace(/^(Caravan|Supply)/, m => m.toLowerCase()) || 'caravan'}`);
    else set('status', it.retreating ? `Falling back to ${it.path.at(-1)?.name}` : it.halted ? 'In battle' : it.path.length ? `Marching to ${it.path.at(-1).name}` : world.insideHolding(it) ? `Defending ${waitingAt.name} from inside` : waitingAt ? `Waiting at ${waitingAt.name}` : 'Waiting');
  } else {
    const lord = vassalOf(world, it);
    set('owner', placeOwnerLine(world, it, lord));
    if (it.wyrd) set('wyrd', `${ico('wyrd', '#a8e4dc')} ${lodeCard(world, it)}`);
    set('works', worksBox(it));
    set('market', marketBox(it));
    if (it.town) {
      const can = world.canGrant(it);
      for (const b of el.querySelectorAll('[data-act^="grant"], [data-act^="knight"], [data-act^="kin:"]')) { b.disabled = !can.ok; b.title = can.ok ? can.warn || '' : can.why; b.classList.toggle('warn', !!can.warn); }
      for (const b of el.querySelectorAll('[data-act^="run:"]')) { const r = runCheck(world, world.byId[b.dataset.act.slice(4)], it); b.disabled = !r.ok; b.title = r.ok ? `It would send ${loadText(r.load)}` : r.why; }
      set('march', marchButtons(it));
      set('men', `${it.town.atWork} at work · ${it.town.garrison().reduce((n, r) => n + r.alive, 0)} soldiers${it.town.underArms ? `, ${it.town.underArms} villagers under arms` : ''}${it.owner === 0 && !it.vassal ? ` · ${Math.floor((it.town.stock.food || 0) + (it.town.stock.bread || 0))} food` : ''}`);
      set('status', it.town.underAttack ? `${ico('battle', '#ff8a5a')} Under attack!` : '');
      const mb = el.querySelector('[data-act="muster"]'), men = it.town.garrison().reduce((n, r) => n + r.alive, 0);
      if (mb && men) {
        // As many as one army may hold march (world.js ARMY_CAP); the tooltip says so when some stay.
        const go = Math.min(men, world.armyCap), m = Math.floor(Math.min(spareFood(it.town), go * CARRY) / go * 2);
        const over = men > go ? ` ${men - go} stay: ${capWhy(world.rank, capMore(world))}` : '';
        mb.title = (m ? `${go} men march out with food for ${m} minute${m > 1 ? 's' : ''}${world.winter ? ` (about ${Math.max(1, Math.floor(m / WINTER_EAT))} outside your lands: in winter your men eat half again as much there)` : ''}.` : `${go} men, and no spare food for their carts: they will desert away from home.`) + over;
        mb.classList.toggle('warn', !m || !!over);
      }
    } else {
      // What you can tell of a place you do not hold: how strongly, how long ago you saw it, what is near it (world/scout.js).
      const sr = scoutReport(world, it, selected?.units && selected.side === 0 ? selected : null);
      set('men', !it.seen ? 'Send an army near to see it' : sr ? `<span class="${sr.stale ? 'stale' : ''}">${sr.held}</span>` : (it.visible || it.known?.men != null ? `About ${it.visible ? headcount(it.garrison) : it.known.men} men in the garrison` : 'Seen, but its strength is not known'));
      set('scout', sr ? `<span class="${sr.stale ? 'stale' : ''}">${sr.near}.</span>` : '');
      set('status', it.seat !== undefined && it.seen ? `Seat of ${FACTIONS[it.seat].name}` : '');
      set('intel', intelText(it));
      set('march', marchButtons(it));
      if (lord) {
        const o = opinion(world, lord), e = it.eco, T = TEMPERS[lord.temper];
        set('vassal', `<p title="${o.why.map(([n, t]) => `${n > 0 ? '+' : ''}${n} ${t}`).join('\n')}"><b style="color:${moodColor(o.total)}">${moodWord(o.total)} (${o.total > 0 ? '+' : ''}${o.total})</b> · ${T.name}: ${T.about}</p>`
          + `<p class="note">${WANTS[lord.want].met(world, lord) ? "Has" : "Wants"} ${WANTS[lord.want].text}${lord.council ? ` · your ${SEATS[lord.seat]?.name.toLowerCase() || 'councillor'}` : ''}. Hover the opinion for the reasons.</p>`
          + (w => w ? `<p><b class="war">⚠ ${w}</b></p>` : '')(outlook(world, lord).warn)
          + `<p>${Math.round(e.pop)} people · ${builtCount(e)} buildings · stores worth about ${worth(e.stock)} gold</p>`
          + `<p>Has paid you ${Math.floor(lord.paid)} gold and sent ${lord.sent} men${lord.refusing ? ' · <b class="war">refuses dues and levies</b>' : ''}</p>`);
        set('dues', `${DUES[lord.dues].name} (${Math.round(duesShare(lord) * 100)}%)`);   // the Realm screen's numbers: a title changes both
        set('levy', `${LEVIES[lord.levy].name} (${Math.round(Math.min(0.9, levyShare(lord)) * 100)}%)`);
        // (a grant is taken back only from a vassal you hold prisoner)
        set('takeback', `<button data-act="revoke" class="warn" ${lord.prison ? '' : 'disabled'} title="${lord.prison ? 'You get the village back as it stands. Your other vassals will think the less of you.' : `Only from a vassal you hold prisoner: imprison ${lord.name} first`}">Take it back</button>`);
        const foe = lord.feud && world.vassals.find(x => x.id === lord.feud);
        set('feud', foe ? `<p><b class="war">Feuding with ${foe.name}</b>: both their villages suffer, and both mind that you do nothing.</p>`
          + `<div class="row"><button data-act="v:judge" title="They are pleased; ${foe.name} is not">Judge for them</button><button data-act="v:reconcile" title="Both a little pleased">${ico('gold', '#e8c45a')} Reconcile (${RECONCILE})</button></div>` : '');
      }
      const btn = el.querySelector('[data-f="spy"]'), can = world.canSpy(it), going = world.spies.find(s => s.at === it.id);
      if (btn) {
        btn.hidden = !it.seen || it.owner === 0 || !it.eco?.buildings;
        btn.disabled = !can.ok;
        set('spy', going ? `A spy is on the way<small>back in about ${clock(Math.max(0, going.back - world.time))}</small>` : `Send a spy (${world.spyCost(it)} gold)${can.ok ? `<small>${Math.round(world.spyRisk(it) * 100)}% chance of being caught</small>` : `<small>${can.why}</small>`}`);
      }
    }
  }
}

// What your last spy saw in a place: as it was that day, not as it is now.
// A March button for each of your nearest armies, on the card of any place: the right-click, spelled out.
// (Your own villages and places not yet explored had none, though the army's card promised one: QC, 2026-11-28.)
function marchButtons(p) {
  const free = world.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.escort && !a.musterFor && !a.parted && a.units && !a.retreating && !a.halted && (a.at !== p || world.canAttack(0, p) || world.canEnterHolding(a, p)));
  free.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  return free.slice(0, 3).map(a => {
    if (world.canEnterHolding(a, p)) return `<button data-act="march:${a.id}" class="wide">Bring ${a.name} inside ${p.name} (${headcount(a.units)})</button>`;
    const attack = p.seen && world.canAttack(0, p);   // (what waits at a place never seen is not given away)
    const forced = armyHonour(world, a, 'forced');
    return `<button data-act="march:${a.id}" class="wide" title="${a.name} sets off for ${p.name}${attack ? ' and attacks it' : ''}${forced ? `. A tenth faster (${attrSafe(whyBy(world, forced))})` : ''}">${attack ? 'Attack with' : 'March'} ${a.name} (${headcount(a.units)})${attack ? '' : ' here'}</button>`;
  }).join('');
}

function intelText(p) {
  const r = p.intel;
  if (!r) return p.seen && p.owner !== 0 ? '<p class="note">Its stores and buildings are unknown. A spy can find out.</p>' : '';
  const age = world.time - r.at;
  const when = age < 60 ? 'just now' : `${clock(age)} ago`;
  const stock = Object.entries(r.stock).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([g, q]) => `${ico(g)} ${q}`).join(' ');
  const built = Object.entries(r.buildings).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${BUILDINGS[k]?.name || k}${n > 1 ? ` ×${n}` : ''}`).join(', ');
  return `<p class="status">Spy report, ${when}</p>`
    + `<p>A ${WEALTH[r.wealth].name} place of ${r.pop} people, living by ${FOCUS_NAMES[r.focus]}. ${r.walls === 'none' ? 'No walls.' : r.walls === 'stone' ? 'Stone walls.' : 'A wooden palisade.'}</p>`
    + `<p>${r.men} men under arms${r.kits ? `, and kit in store for ${r.kits} more` : ''}.</p>`
    + `<p>${ico('gold', '#e8c45a')} ${r.gold} gold · stores worth about ${worth(r.stock, r.gold)} gold</p>`
    + (stock ? `<p class="units">${stock}</p>` : '') + `<p class="note">${built}</p>`
    + (r.riders ? `<p>${r.riders.length ? `Here: ${r.riders.join(', ')}` : 'Nobody of note waits here.'}</p>` : '');
}

// A rival lord: what they think of you, and what you can put to them.
// What a house is about (rivals.js STAGES), as the realm would put it.
let chooseFor = null;   // the house whose matches are listed out on its card
const AMBITION = ['Settling its own lands', 'Reaching beyond its lands, and eyeing weak neighbours', 'Playing to win the realm'];
function housePanel(el, h) {
  const d = world.dip[h.index], list = dipActions(world, h.index), war = world.atWar(0, h.index) && h.alive;
  const tie = married(world, h.index), choosing = chooseFor === h.index;
  const key = `h${h.index}:${list.map(a => a.id + a.ok + (a.choose?.length || '')).join()}:${tie}${d.allied}${d.vassal}${d.backs}${choosing}:${lordOf(world, h.index)?.pid}:${war ? peaceKey(world, h.index) : ''}`;
  if (key !== panelKey) {
    panelKey = key;
    const ties = [d.vassal && 'Your vassal', tie && 'Joined to you by marriage', d.allied && 'Your ally', d.backs && 'Backs your claim to the crown'].filter(Boolean);
    el.innerHTML = `<div class="housecard"><div class="about"><div class="lord"><div class="face" style="background:${h.color}">${faceOf(lordOf(world, h.index) || h, world)}</div>
      <div><h3 style="color:${h.color}">${h.lord}</h3><small>${h.name} · the ${h.trait}</small></div></div>
      <div data-f="family"></div><p class="note">${BLURB[h.trait] || h.blurb || ''}</p><p data-f="claim" class="note"></p><p data-f="charters"></p><p data-f="sheet" class="note"></p><p class="note honline">${lordOf(world, h.index) ? `<button data-act="honours:${lordOf(world, h.index).pid}">Their lord's honours ▸</button>` : ''}</p><p data-f="mood" class="status"></p><p data-f="state"></p><p data-f="grudges" class="note"></p>${ties.length ? `<p>${ties.join(' · ')}</p>` : ''}</div><div class="decide"><div data-f="war"></div>
      ${war ? peaceList(world, h.index) : ''}
      <div class="dip">${list.map(a => `<button data-dip="${a.id}" class="wide${a.warn ? ' warn' : ''}" ${a.ok ? '' : 'disabled'} title="${a.ok ? '' : a.why}">${a.label}${a.ok ? '' : `<small>${a.why}</small>`}</button>`
        // More than one match to be had: each possible pair is a button of its own.
        + (a.choose ? `<button data-choose="${h.index}" class="wide">Choose who</button>${choosing ? `<div class="choose">${a.choose.map(c => `<button data-dip="${c.id}" class="wide">${c.words[0].toUpperCase()}${c.words.slice(1)}</button>`).join('')}</div>` : ''}` : '')).join('')}</div>
      <button data-act="back" class="wide">Back to your realm</button></div></div>`;
  }
  const set = (f, v) => { const e = el.querySelector(`[data-f="${f}"]`); if (e && e.dataset.was !== v) { e.dataset.was = v; e.innerHTML = v; } };
  const warmth = houseOpinion(world, h.index);
  set('mood', `<span title="${houseWhy(world, h.index).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">${mood(warmth)} toward you (${warmth})</span>`);
  const wards = h.alive ? wardLine(world, h.index) : '';
  set('family', h.alive && !h.invader ? familyRow(world, h.index, familyMark(world, h.index)) + (wards ? `<p class="note">${wards.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` : '') : '');
  set('claim', houseClaimLine(world, h.index));
  set('charters', charterLine(world, h.index) ? `Rules as ${charterLine(world, h.index)}` : '');
  set('sheet', h.alive && unlocked(world, 'lordsheets') ? attrSafe(sheetLine(world, h.index)) : '');
  // (the rest of what he holds is among the mood's reasons: here, the two that weigh most)
  const held = grudgeLines(world, h).slice(0, 2).map(l => l[0].toLowerCase() + l.slice(1));
  // (with a friend at their court, their word stands where the grudges did)
  const word = h.alive ? courtWord(world, h.index) : '';
  set('grudges', [word || (held.length ? `Holds against you: ${held.join('; ')}.` : ''), envoyLine(world, h.index)].filter(Boolean).join(' '));
  const f = houseFigures(world, h);
  set('war', war ? warView(world, h.index) : (d => d ? `<p class="note">${d}</p>` : '')(duesLine(world, h.index)));
  set('state', `${world.atWar(0, h.index) ? 'At war with you' : world.time < d.truceUntil && d.truceUntil < Infinity ? `Truce for ${clock(d.truceUntil - world.time)}` : 'At peace'} · ${f.places} places · ${ico('gold', '#e8c45a')} ${f.gold}<br><small>${f.strength ? `Their strength: ${f.strength}` : ''}</small><br><small>${AMBITION[stageOf(h)]} · ${h.short} ${STANCE[h.ai?.stance] || STANCE.build}</small>`);
}

// An army's regiments on its card: each by name up to a handful, past that by kind ("12 regiments of spearmen, 430
// men"), each kind's names on hover (QC, 2026-11-28: fifty names pushed the card's buttons off the screen).
const HANDFUL = 6;
function unitLines(units, yours) {
  const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  // (on hover, the men remembered among a named regiment of yours: world/folk.js)
  const among = u => (yours ? amongThem(world, u.called) : '');
  if (units.length <= HANDFUL) return units.map(u => { const a = among(u), line = `${u.name}: ${u.count}`; return a ? `<span title="${attr(a)}">${line}</span>` : line; }).join(' · ');
  const kinds = new Map();
  for (const u of units) (kinds.get(u.key) || kinds.set(u.key, []).get(u.key)).push(u);
  return [...kinds].map(([key, list]) => [list, headcount(list), (TYPES[key]?.name || key).toLowerCase()]).sort((a, b) => b[1] - a[1])
    .map(([list, men, kind]) => `<span title="${attr([list.map(u => `${u.name}: ${u.count}`).join(', '), ...list.map(u => (among(u) ? `${u.name}. ${among(u)}` : ''))].filter(Boolean).join('\n'))}">${list.length === 1 ? `${list[0].name}: ${men}` : `${list.length} regiments of ${kind}, ${men.toLocaleString('en-GB')} men`}</span>`).join('<br>');
}

// A house's outriders at this place of yours: every answer the warning names, here (pounce.js; QC, 2026-11-28: the line
// opened a card with no way to pay).
// Who is held at a place that you know of (captains.js), and, for those you hold, where else they may be taken.
// "Here: 4 mages", each by name on hover, for a place of yours or one you can see.
function magesHere(p) {
  const list = p.owner === 0 || p.visible ? (p.riders || []).map(pid => personOf(world, pid)).filter(m => m?.alive && m.kind === 'mage') : [];
  if (!list.length) return '';
  const tip = list.map(m => `${m.name}, level ${m.magic.level}`).join('\n').replace(/"/g, '&quot;');
  return `<p class="note" title="${tip}">Here: ${list.length === 1 ? `${list[0].name}, a ${mageWord(list[0])}` : `${list.length} mages`}</p>`;
}
function holdsBlock(p) {
  const line = holdsLine(world, p);
  if (!line) return magesHere(p);
  const mine = heldThere(world, p).filter(q => q.hold.by === 0).map(q => {
    const why = whyNotMove(world, q), to = why ? [] : moveTargets(world, q).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 3);
    if (why) return `<small>${holdsWords(world, q)}: ${why.toLowerCase()}</small>`;
    return to.map(t => `<button data-move="${q.pid}:${t.id}" class="wide">Move ${holdsWords(world, q)} to ${t.name}</button>`).join('');
  }).join('');
  return `${magesHere(p)}<p class="note"><b>${line}</b></p>${mine}`;
}

// The commander's honours under the captain's line, with the riders' hover, and the door to their sheet.
function commanderHonours(a) {
  const c = captainOf(world, a);
  if (!c?.upgrades?.length) return '';
  return `<br><span class="rider" data-act="honours:${c.pid}" title="${attrSafe(riderHover(world, c)).replace(/"/g, '&quot;')}">Honours: ${attrSafe(honourNames(c))} ▸</span>`;
}
// "Here: Sir Odo (Stout gates, Laid up for siege)", for a place you hold or can see, and the jarl's door (honoursheet.js).
function hereWords_(p) {
  if (p.owner !== 0 && !p.visible) return '';
  const words = hereHonours(world, p), jarl = jarlOf(world, p);
  return `${words ? `Here: ${attrSafe(words)}` : ''}${jarl ? ` <button data-act="honours:${jarl.pid}">${attrSafe(jarl.name)}'s honours ▸</button>` : ''}`;
}
function eyeBlock(p) {
  return eyesOnYou(world).filter(e => e.p === p).map(({ h, left }) => {
    const pay = pounceOf(world).pay, short = FACTIONS[0].gold < pay;
    const near = world.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.halted && !a.retreating && a.units.length && !(a.at === p && !a.path.length))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2);
    return `<div class="runs"><p class="note"><b>${h.short}'s outriders are scouting ${p.name} now.</b> You have ${minutes(left)} to reinforce the garrison or pay them off before their lord decides whether to attack.</p>`
      + `<button data-eye="pay:${h.index}" class="wide" ${short ? `disabled title="Needs ${pay} gold"` : ''}>${ico('gold', '#e8c45a')} Pay their riders to turn back (${pay} gold)</button>`
      + (near.length ? '' : '<p class="note">No army of yours is out to bring back.</p>')
      + near.map(a => `<button data-eye="army:${a.id}" class="wide">${ico('spears')} Bring ${a.name} back (${headcount(a.units)} men)</button>`).join('')
      + `<p class="note">To man it: call men to it on the Muster sheet${p.town ? ', or go there and muster its people' : ''}.</p></div>`;
  }).join('');
}

$('wpanel').onclick = e => {
  const move = e.target.closest('[data-move]');
  if (move) {
    const [pid, to] = move.dataset.move.split(':'), r = moveCaptive(world, personOf(world, +pid), world.byId[to]);
    flash(r.ok ? r.text : r.why, r.ok);
    panelKey = null;
    return;
  }
  const eye = e.target.closest('[data-eye]');
  if (eye && !eye.disabled) {
    const [act, id] = eye.dataset.eye.split(':'), p = selected;
    if (act === 'pay') { const r = dipAct(world, +id, 'riders'); if (r.text) flash(r.text, r.ok); }
    else {
      const a = world.armies.find(o => o.id === +id);
      if (a && !a.gone && world.order(a, p)) { a.musterFor = a.parted = a.held = null; flash(`${a.name} ${verb(a.name, 'marches', 'march')} back to ${p.name}.`, true); }
      else flash('They cannot march there now.', false);
    }
    panelKey = null;
    return;
  }
  const vrow = e.target.closest('[data-vassal]');
  if (vrow) { realm.showVassal(+vrow.dataset.vassal); return; }
  const row = e.target.closest('[data-house]');
  if (row && row.classList.contains('pick')) { selected = { house: FACTIONS[+row.dataset.house] }; return; }
  const term = e.target.closest('[data-term]');
  if (term && !term.disabled) {
    const r = proposeTerm(world, selected.house.index, term.dataset.term);
    if (r.text) flash(r.text, r.ok);
    panelKey = null;
    return;
  }
  const kin = e.target.closest('[data-people]');
  if (kin) { realm.showHouse(+kin.dataset.people); return; }
  const choose = e.target.closest('[data-choose]');
  if (choose) { chooseFor = chooseFor === +choose.dataset.choose ? null : +choose.dataset.choose; panelKey = null; return; }
  const dip = e.target.closest('[data-dip]');
  if (dip && !dip.disabled) {
    if (dip.dataset.dip === 'host') return openMuster({ sworn: selected.house.index });
    const r = dipAct(world, selected.house.index, dip.dataset.dip);
    if (r.text) flash(r.text, r.ok);
    panelKey = null;
    return;
  }
  const host = e.target.closest('[data-host]');
  if (host && !host.disabled) {
    const r = hostClick(world, host.dataset.host, selected);
    if (r.army) { selected = r.army; worldControls.lookAt(r.army); }
    if (r.muster) openMuster(r.muster);
    if (r.flash) flash(r.flash);
    panelKey = null;
    return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  const it = selected;
  if (act?.startsWith('honours:')) return openHonours(world, +act.split(':')[1]);
  if (act === 'back') { selected = null; return; }
  if (act === 'closelord') { lordOpen = false; return; }
  if (act === 'fold') { e.target.closest('.fold').classList.toggle('open'); return; }
  if (act === 'chronicle') return openChronicle();
  if (act === 'findlord') { const at = lordWhere(world).at; if (at) { selected = at; worldControls.lookAt(at); panelKey = null; } return; }
  if (act === 'enter') enterTown(it);
  if (act === 'spy' && it && world.sendSpy(it)) panelKey = null;
  if (act?.startsWith('march:') && it) {
    const a = world.armies.find(o => o.id === +act.slice(6) && !o.gone);
    if (a) { selected = a; orderTo(it); panelKey = null; }
  }
  if (act === 'ruleit' && it) { delete it.undecided; panelKey = null; }
  if (act === 'pickvassal' && it) pickVassal(it);
  if (act?.startsWith('grant') && it) {
    const to = act.includes(':') ? world.vassals.find(v => v.id === +act.split(':')[1]) : null;
    const v = world.grant(it, to);
    if (v) flash(`${it.name} is now held for you by ${v.name}.`, true);
    panelKey = null;
  }
  if (act?.startsWith('kin:') && it) {
    const v = world.grantToKin(it, world.kinAtCourt().find(q => q.pid === +act.split(':')[1]));
    if (v) flash(`${v.name} holds ${it.name} for you now.`, true);
    panelKey = null;
  }
  if (act?.startsWith('knight:') && it) {
    const who = act.split(':')[1];
    const v = world.knight(it, who.startsWith('p') ? personOf(world, +who.slice(1)) : world.captains.find(c => c.id === +who));
    if (v) flash(`${v.name} holds ${it.name} for you now.`, true);
    panelKey = null;
  }
  if (act?.startsWith('v:') && it) {
    const r = world.vassalAct(vassalOf(world, it), act.slice(2));
    if (r.text) flash(r.text, r.ok);
  }
  if (act === 'revoke' && it) { const r = world.vassalAct(vassalOf(world, it), 'revoke', it); if (r.text) flash(r.text, r.ok); if (r.ok) panelKey = null; }
  if (act === 'deal' && it?.vassal) realm.showVassal(it.vassal);
  if (act?.startsWith('pardon:')) { world.pardon(world.vassals.find(v => v.id === +act.split(':')[1])); panelKey = null; }
  if (act === 'visit' && it && world.overseer(it)) return visitVassal(it);
  if (act === 'muster') {
    const regs = it.town.garrison().filter(r => !r.routing && !r.regrouping);
    const a = regs.length ? world.muster(it, regs, { riders: freeMagesAt(world, it).map(m => m.pid) }) : null;
    if (a) selected = a; else flash('Nobody fit to march.');
  }
  if (act === 'garrison' && it.at) orderTo(it.at);
  // From a place of yours, it gathers there; from an army, where that army waits; else where the sheet thinks best.
  if (act === 'host') openMuster({ dest: !it || it.house ? null : !it.units ? it : !it.path.length ? it.at : null });
  if (act === 'ride' && it?.units) openMuster({ army: it });
  if (act === 'combine' && it?.units) { combineUnits(it.units); panelKey = null; }
  if (act?.startsWith('join:')) { const o = world.armies.find(a => a.id === +act.slice(5)); if (o && !o.gone) world.join(it, o); panelKey = null; }
  if (act === 'pressclaim') return openClaim();
  if (act === 'claimbox') return realm.show('realm');
  if (act?.startsWith('decree:')) { const r = toggleDecree(world, act.slice(7)); if (!r.ok) flash(r.why); }
  if (act?.startsWith('work:')) { const r = startWork(world, it, act.slice(5)); if (!r.ok) flash(r.why); }
  if (act?.startsWith('buy:') && it) { const r = buy(world, it, act.slice(4)); flash(r.ok ? r.text : r.why, r.ok); }
  if (act?.startsWith('run:')) { const from = world.byId[act.slice(4)], r = sendRun(world, from, it); if (!r.ok) flash(r.why); }   // the news line says it set out
  if (act === 'recallrun') { const r = recallRun(world, it); flash(r.ok ? r.text : r.why, r.ok); }
  if (act?.startsWith('escort:')) { const c = world.armies.find(a => a.id === +act.slice(7)); if (!escort(world, it, c)) flash('That caravan is gone.'); panelKey = null; }
  if (act === 'wagon' && it.units && !it.wagon && !it.gone) { if (!sendWagon(world, it)) flash('No village has food to spare.'); }
};

// ---- top bar ----

$('pause').onclick = () => { paused = !paused; };
for (const b of document.querySelectorAll('[data-speed]')) b.onclick = () => { speed = +b.dataset.speed; paused = false; };
// The sheet behind your lord's four doors (realmscreen.js).
const realm = new RealmScreen(world, {
  // Two places you are sending between, brought into the part of the map the sheet leaves open.
  frame: (a, b, left, down) => { if (mode === 'world') worldControls.frame(a, b, left, down); },
  enter: p => enterTown(p),
  // Into a village, looking at one of its buildings (the steward's word).
  find: (p, b) => { enterTown(p); current?.hooks?.findBuilding(b); },
  select: it => { if (mode === 'field') return; showWorld(); selected = it; if (!it.house) worldControls.lookAt(it); },
  visit: p => { if (mode !== 'field' && world.overseer(p)) visitVassal(p); },
  muster: opts => openMuster(opts),
  press: () => openClaim(),
  trial: h => openTrial(h),
  flash: (text, good) => flash(text, good),
});
// A trial of arms (trial.js): the card that asks you to confirm it, and its marker's button on the map.
function openTrial(h) {
  if (mode === 'field') return;
  const can = trialOffer(world, h);
  if (!can.ok) return flash(`${can.why}.`, false);
  realm.hide();
  if (!asks.some(a => a.kind === 'claim')) asks.unshift({ kind: 'claim', card: trialCard(world, h) });
}
addEventListener('trialmarker', () => {
  const S = world.trial;
  if (!S || S.over || mode !== 'world') return;
  if (S.ready) { S.go = true; return; }
  // (the selected army, else the biggest not already bound there: each click sends another)
  const free = world.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.escort && !a.retreating && !a.halted && a.units.length && !a.path.at(-1)?.trialField && Math.hypot(a.x - S.field.x, a.z - S.field.z) > 40);
  const army = free.includes(selected) ? selected : free.sort((a, b) => headcount(b.units) - headcount(a.units))[0];
  if (!army) return flash('You have no army on the map: muster a host near the field first.', false);
  world.order(army, S.field);
  army.musterFor = army.parted = null;
  selected = army;
  flash(`${army.name} ${verb(army.name, 'marches', 'march')} to ${S.field.name}.`, true);
});
// Your claim to the crown (crown.js): the card that asks you to confirm it.
function openClaim() {
  if (mode === 'field') return;
  if (!canPress(world).ok) return flash(`${canPress(world).why}.`, false);
  realm.hide();
  if (!asks.some(a => a.kind === 'claim')) asks.unshift({ kind: 'claim', card: confirmCard(world) });
}
$('realm-toggle').onclick = () => { musterSheet.hide(); realm.toggle(); };
// The Muster sheet (mustersheet.js): raise a host.
const musterSheet = new MusterSheet(world, {
  flash: (text, good) => flash(text, good),
  done: (p, r) => { if (mode !== 'field') { showWorld(); selected = p; worldControls.lookAt(p); } panelKey = null; },
});
function openMuster(opts) {
  if (mode === 'field') return;
  // (who rides with an army is yours to say at any rank)
  if (world.rank === 'Reeve' && !opts?.army) return flash('From the rank of Lord: hold a second place.');
  realm.hide();
  musterSheet.show(opts);
}
addEventListener('keydown', e => {
  if (document.getElementById('hero-preparation')?.open) { e.stopImmediatePropagation(); return; }
  // (the Honours sheet lies over the Realm screen and the Muster: Esc closes it first)
  if (e.key === 'Escape' && honoursOpen()) { e.escUsed = true; e.stopImmediatePropagation(); closeHonours(); }
  else if (e.key === 'Escape' && musterSheet.open) { e.escUsed = true; e.stopImmediatePropagation(); musterSheet.hide(); }
}, true);
addEventListener('keydown', e => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'Tab') { e.preventDefault(); musterSheet.hide(); realm.toggle(); }
  else if (e.key === 'Escape' && realm.open) { e.escUsed = true; e.stopImmediatePropagation(); realm.hide(); }
}, true);
$('to-world').onclick = () => showWorld();
$('march').onclick = () => {
  if (current?.look) return;
  const regs = [...current.controls.selection];
  const a = world.muster(current.poi, regs, { riders: freeMagesAt(world, current.poi).map(m => m.pid) });
  if (!a) return flash(regs.every(r => r.T.militia) ? 'The militia never leave their village.' : 'None of these can march now: routing men must rally first.', false);
  const p = current.poi;
  showWorld();
  selected = a;
  worldControls.lookAt(p);
};
addEventListener('keydown', e => {
  if (e.key.toLowerCase() === 'm' && mode === 'town') showWorld();
});

// A loaded campaign shows only what happens from now on.
let seenWorld = loaded ? Math.max(0, world.events.length - 1) : 0;
// ---- what needs you ----
// The ranked alerts in the map's corner; in a village, a count on the World map button.
// Clicking one goes to the map and looks at the place or army.
let alertsAt = -1, alertsKey = '', shownAlerts = [];
function alertList() {
  if (performance.now() - alertsAt < 500) return;
  alertsAt = performance.now();
  const list = world.winner === null ? alerts(world) : [];
  const urgent = list.filter(a => a.level >= 3);
  const btn = $('to-world');
  btn.dataset.alerts = urgent.length || '';
  if (away) list.unshift({ level: 5, icon: 'battle', away: true, cat: 'war', short: away.b.title, when: 'now',
    text: `${away.b.title}: ${standing(away.b.battle, 0)} of yours against ${standing(away.b.battle, 1)}. Take command` });
  campHud.alerts(list);
}
function goToAlert(a) {
  if (a.away) return takeCommand();
  if (a.person) return realm.show('people', a.person);   // (their page: a spell to choose)
  if (!a.at || a.at.gone) return;
  if (a.muster) { if (mode === 'town') showWorld(); return openMuster({ dest: a.at }); }
  // a worked-out quarry or mine: go to its village and ring the next deposit
  if (a.find && a.at.town) {
    if (!(mode === 'town' && current.poi === a.at)) enterTown(a.at);
    if (mode === 'town' && current.poi === a.at) current.hooks.findDeposit(a.find);
    return;
  }
  if (mode === 'town') showWorld();
  selected = a.at;
  worldControls.lookAt(a.at);
}
// The campaign screen's standing parts (ui/campaignhud.js).
const campHud = new CampaignHud(world, {
  go: a => goToAlert(a),
  dismiss: a => { for (const k of a.nag || []) nagDismiss(world, k); alertsAt = 0; },
  // a nagging line's time starts once it is in front of you
  seen: list => { for (const a of list) for (const k of a.nag || []) nagShown(world, k); },
  // armies of the foe you can see that no line above already speaks of
  foes: list => {
    const foes = world.armies.filter(a => a.side !== 0 && a.visible && !a.wagon && !a.retreating && a.mode !== 'column' && !(a.wave && !a.path.length) && world.atWar(0, a.side) && !list.some(x => x.at === a));
    const names = foes.map(a => `${a.name} (${headcount(a.units)})`).join(', ');
    return foes.length ? { text: `${foes.length > 2 ? `${foes.length} enemy armies` : names} on the march`, title: names } : '';
  },
  door: tab => { musterSheet.hide(); if (realm.open && realm.tab === tab) return realm.hide(); realm.show(tab); },
  lord: () => { selected = null; lordOpen = !lordOpen; panelKey = null; },
  chronicle: () => openChronicle(),
  // (one thing open at a time: a village's own list gives way to the goal or the log)
  opened: key => { if (key) townHud?.shut?.(); },
});
addEventListener('keydown', e => { if (e.key === 'Escape' && lordOpen && mode === 'world' && !realm.open && !musterSheet.open) { e.escUsed = true; lordOpen = false; } }, true);

// News lines at the top. One message shows once (QC audit, 2026-11-21): a line the toast
// below is already saying is not repeated. Finished goals wait out a fight like events do
// and then come one at a time, not four at once over a storm (Orchestrator, 2026-11-21).
// Everything stays in the chronicle.
const goalsWaiting = [];
// A line stays long enough to be read, at about three words a second: the opening warning is some seventy
// words and was gone in seven seconds (QC, 2026-11-28).
export const readFor = (text, least = 7000) => Math.max(least, Math.min(30000, text.split(/\s+/).length * 350));
function newsLine(logEl, ev, key = '', least = 7000) {
  const life = readFor(ev.text, least);
  // The same line again while it is still up (raiders reaching the same place twice) counts up instead of stacking.
  const same = !key && [...logEl.children].find(l => l.dataset.base === ev.text);
  const line = same || document.createElement('div');
  if (same) { line.dataset.n = +line.dataset.n + 1; line.textContent = `${ev.text} (×${line.dataset.n})`; line.classList.remove('fade'); clearTimeout(line.t1); clearTimeout(line.t2); }
  else { line.textContent = ev.text; line.dataset.base = ev.text; line.dataset.n = 1; line.className = ev.side === 0 ? 'good' : 'bad'; }
  if (key) line.dataset.key = key;
  if (!same) logEl.prepend(line);
  // (a long line still being read is not pushed off by short ones: the oldest of those goes first)
  if (life > 12000) line.dataset.long = '1';
  while (logEl.children.length > 4) ([...logEl.children].reverse().find(l => !l.dataset.long && l !== line) || logEl.lastChild).remove();
  line.t1 = setTimeout(() => line.classList.add('fade'), life);
  line.t2 = setTimeout(() => line.remove(), life + 1000);
}
let introDone = false;
function worldLog() {
  const logEl = $('log'), toast = $('toast');
  if (window.checking) return;   // (what checks() logs is taken back afterwards, never shown)
  // The opening lines wait behind the intro card (the help, or a first visit's welcome card): they used to
  // fade while it was still being read.
  if (!introDone) { if ($('starthere').classList.contains('open')) return; introDone = true; }
  while (seenWorld < world.events.length) {
    const ev = world.events[seenWorld++];
    if (mode === 'world') continue;   // (the Log top left holds it, and what needs you stands beside it)
    if (toast.classList.contains('show') && toast.textContent === ev.text) continue;
    if ($('result').classList.contains('open') && $('result').querySelector('p').textContent === ev.text) continue;   // the card is already saying it
    if (ev.text.startsWith('Goal done:')) { goalsWaiting.push(ev); continue; }
    newsLine(logEl, ev);
  }
  const calm = mode !== 'field' && performance.now() - fightSeen >= CALM;
  if (goalsWaiting.length && mode === 'world') goalsWaiting.length = 0;
  if (goalsWaiting.length && calm && !logEl.querySelector('[data-key="goal"]')) newsLine(logEl, goalsWaiting.shift(), 'goal', 5000);
}

news.watch('realm', () => $('door-realm'));
// A new Realm tab wears its seal inside the screen; with the screen shut, its door beside your lord stands in for it.
for (const [k, door] of [['vassals', 'people'], ['houses', 'houses'], ['council', 'realm']]) news.watch(`tab:${k}`, () => (!$('realm').hidden && document.querySelector(`#realm nav [data-act="tab:${k === 'vassals' ? 'people' : k}"]`)) || [$(`door-${door}`), true]);
// (what stands on your realm's card or a place's: your portrait stands in while neither is open)
// How many units an army would have with its like regiments made one (tried on a copy).
const combinedCount = a => { const copy = a.units.map(u => ({ ...u })); return copy.length - combineUnits(copy); };
const onCard = sel => () => { const b = $('wpanel').querySelector(sel); return b?.getClientRects().length ? b : [$('lord').querySelector('.portrait'), true]; };
news.watch('muster', onCard('[data-f="musterbtn"]'));
news.watch('gather', onCard('[data-f="musterbtn"]'));
news.watch('decrees', onCard('[data-f="decrees"] button'));
function topBar() {
  if (mode !== 'field') updateSeasonRing($('clock'), world.time); else $('seasonring')?.remove();
  $('realm-toggle').hidden = false;   // (its People tab is there from the first minute; the rest comes with the rank of Lord)
  $('place').textContent = mode === 'world' ? 'World map' : mode === 'town' ? current.title || current.poi.name : $('field-title').textContent;
  const holder = mode === 'town' ? current.holder || $('place').textContent : '';
  if ($('place').title !== holder) $('place').title = holder;
  if (mode !== 'field') {
    const when = `${SEASONS[world.season]}, year ${Math.floor(world.time / YEAR) + 1}`;
    if ($('clock').textContent !== when) $('clock').textContent = when;
  }
  if (mode === 'world') {
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    document.body.classList.toggle('paused', paused);
    for (const btn of document.querySelectorAll('[data-speed]')) btn.classList.toggle('on', +btn.dataset.speed === pace());
    // (the map's own lines are said top left: no battle numbers are left behind here)
    if ($('strength').dataset.was !== '') { $('strength').dataset.was = ''; $('strength').textContent = ''; $('strength').title = ''; }
  }
  // the time of day by the clock in a battle's bar (look.js)
  if (mode !== 'field') $('daydial')?.remove();
  else { const dd = dayDial(look.clock?.() ?? world.time), el = $('daydial') || $('clock').insertAdjacentElement('beforebegin', Object.assign(document.createElement('span'), { id: 'daydial' }));
    if (el.dataset.key !== dd.key) { el.dataset.key = dd.key; el.innerHTML = dd.html; el.title = `${dd.name}: a day passes in ${+(DAY / 60).toFixed(1)} minutes. Night falls dark; torches and banners show where your men stand.`; } }
  const marching = mode === 'town' ? [...current.controls.selection].filter(r => !r.T.person) : [];
  const n = marching.length;
  $('march').hidden = !n;
  const mages = n ? freeMagesAt(world, current.poi) : [];
  marchLabel(n, mages.length);
  if (n) { const men = marching.reduce((k, r) => k + (r.alive ?? 0), 0); $('march').title = `${men} men chosen. ${capWhy(world.rank, capMore(world))}${men > world.armyCap ? ' The regiments beyond it stay.' : ''}${mages.length ? ` With them: ${mages.map(m => m.name).join(', ')}.` : ''}`; $('march').classList.toggle('warn', men > world.armyCap); }
}

// Written only when the count changes: replaced each frame, the words under the pointer were new ones between the
// press and the release, and the click never fired (the creator, 2026-11-30).
function marchLabel(n, mages = 0) {
  const el = $('march'), key = `${n}:${mages}`;
  if (el.dataset.n === key && el.firstChild) return;
  el.dataset.n = key;
  el.innerHTML = `March out <span class="long">with ${n} regiment${n === 1 ? '' : 's'}${mages ? ` and ${mages} mage${mages === 1 ? '' : 's'}` : ''}</span><span class="short">(${n}${mages ? `+${mages}✦` : ''})</span>`;
}

// ---- the moments ----
// A card the first time each happens (ui/moments.js is the list). Saved: w.moments.
function seeMoment(at) {
  if (at.house) return openHouse(at.house);
  if (at.army) { if (at.army.gone) return; showWorld(); selected = at.army; worldControls.lookAt(at.army); return; }
  if (!at.p) return;
  if (at.p.owner !== 0 || !at.p.town) { showWorld(); selected = at.p; worldControls.lookAt(at.p); return; }
  enterTown(at.p);
  if (at.reg && !at.reg.gone && current?.poi === at.p) { current.controls.setSelection([at.reg], false); current.controls.focus([at.reg]); }
}
let momentsAt = 0;
function checkMoments() {
  // (checks() puts stand-ins under arms for a moment: never counted)
  if (window.checking || world.winner !== null || performance.now() - momentsAt < 1000) return;
  momentsAt = performance.now();
  // (what you had already when this campaign was opened is not news)
  if (!world.moments) { world.moments = Object.fromEntries(Object.entries(MOMENTS).filter(([, M]) => (M.had || M.find)(world)).map(([k]) => [k, true])); return; }
  for (const [key, M] of Object.entries(MOMENTS)) {
    if (world.moments[key]) continue;
    const at = M.find(world);
    if (!at) continue;
    world.moments[key] = true;
    const title = M.title(at);
    if (key !== 'first-mage') { world.chron(`${title}. ${at.text}`); audio.play('title'); }   // audio (the mage has the bells and a line of the chronicle already)
    asks.push({ kind: 'first', key, title, text: at.text, tip: at.tip, see: at.house || at.army || at.p ? () => seeMoment(at) : null });
  }
}
checkMoments();   // (what this campaign opens with)
momentsAt = 0;

// ---- the loop ----

let last = performance.now();
let stepping = false;   // true while the world is being stepped: left true, a step threw part way (exitSave)
function frame(now) {
  // checks() has a throwaway world's houses in the global list: neither run nor draw until they are gone.
  if (window.scratchHouses) { last = now; requestAnimationFrame(frame); return; }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  realm.update();
  campHud.update();
  if (mode === 'field') musterSheet.hide(); else musterSheet.update();
  nextAsk();
  const left0 = dt * pace();
  ceremonyStep(dt);
  if (!paused && !blocked() && !window.checking) {   // (checks() holds the campaign still while it runs: checks.js)
    stepping = true;
    let left = left0;
    while (left > 1e-4) {
      const h = Math.min(0.05, left);
      if (mode === 'field') {
        const b = current;
        b.battle.step(h);
        issueChallenge(b);
        b.aiClock -= h;
        if (b.aiClock <= 0) { b.aiClock = 1; thinkAI(b.battle, 1, { hold: b.assault }); }
        if (b.battle.winner !== null && !b.endAt) b.endAt = b.battle.time + 2.5;
        if (b.endAt && b.battle.time > b.endAt) { endField(b.battle.winner === 0); break; }
      } else {
        world.update(h);
        // A vassal's village you are looking round lives on its own, a picture thrown away after.
        if (mode === 'town' && current.look) { syncWallView(current.town,current.poi); current.town.battle.step(h); current.town.update(h); }
        stepAway(h);
        autosave();
        world.runLog.tick();   // a snapshot when one is due (world/runlog.js)
      }
      left -= h;
      if (blocked() || asks.some(a => !isSoft(a))) break;
    }
    stepping = false;
  }
  if (selected?.gone || (selected?.units && selected.side !== 0 && !selected.visible)) selected = null;
  const cam = stage.camera;
  if (mode === 'world') {
    worldControls.update(dt);
    stage.placeSun(worldControls.cam, worldView.heightAt, 700);
    worldView.lit = realm.open ? realm.roads() : musterSheet.roads();
    worldView.update(cam, selected?.house ? null : selected);
    worldPanel();
  } else {
    const b = current;
    b.controls.update(dt);
    stage.placeSun(b.controls.cam, b.heightAt);
    b.view.update(b.controls.selection);
    if (b.siege) b.siege.update(dt);
    else { (b.siegeView ||= new SiegeView(b.scene, b.battle, b.heightAt)).update(dt); (b.fieldView ||= new FieldView(b.scene, b.battle)).update(dt); }
    hud.update(b.controls.selection, paused, speed);
    captainOffer();
    if (mode === 'town') {
      const st = b.st;
      if (st.selected?.removed) st.selected = null;
      if (st.man && !b.town.villagers.includes(st.man)) st.man = null;   // (gone: marched out, died or left)
      b.townView.update(st.selected, st.hoverAt, st.man);
      const ghost = ghostKind(st.placing);
      b.townView.showGhost(ghost, st.hoverAt, ghost && st.hoverAt && b.town.canPlace(ghost, st.hoverAt.x, st.hoverAt.z).ok);
      const tpl = st.placing?.startsWith('tpl:') && st.hoverAt ? st.placing.slice(4) : null;
      b.townView.showGhosts(tpl ? b.town.templateGhosts(tpl, st.hoverAt) : [], tpl && b.town.templateCheck(tpl).ok);
      townHud.update(st.selected, [...b.controls.selection], st.placing, st.man, st.hoverAt);
      b.roadView.update({ from: st.placing === 'road' ? st.roadFrom : null, at: st.hoverAt });
      if (!current.look) seatMages(world, current.poi);   // (your mages here, as regiments: captains.js)
      labels.update(b.town, stage.camera, { hoverAt: st.hoverAt, placing: st.placing === 'road' || st.placing?.startsWith('tpl:') ? st.placing : ghost, roadFrom: st.roadFrom, go: b.hooks.findBuilding });
    } else labels.hide();
  }
  if (mode === 'world') labels.hide();
  topBar();
  tickNotices();
  placeNotices();
  checkMoments();
  news.tick(world);
  goals();
  goalNudge();
  alertList();
  worldLog();
  audio.frame(cam, mode === 'world' ? worldControls.cam : current.controls.cam, mode === 'world' ? { map: true, log: world.events, world, fx: stage.current().userData.fx } // audio
    : { battle: current.town?.battle || current.battle, town: current.town, field: mode === 'field', siege: current.assault, paused, log: world.events, world, fx: stage.current().userData.fx });
  stage.renderer.render(stage.current(), cam);
  renderAway();
  requestAnimationFrame(frame);
}

// ---- saving ----
// Every two minutes of play, between fights, the campaign saves itself; the Save button
// saves at once. Continue on the menu (world.html?continue) picks it up.
let savedAt = world.time;
// Ironman's save on the way out (ui/menu.js: Quit, a closed tab). It leaves the slot alone if the game
// stopped on an error part way through a step, or if what is there now is another campaign, gone, or
// further on than this page (played in another tab): ironman keeps no copies to fall back on.
function exitSave() {
  const c = canSave(world, { busy: mode === 'field' || !!away });
  if (!c.ok) return c;
  if (stepping) return { ok: false, reason: 'The game stopped on an error, so your last save is kept as it was' };
  const s = loadSlot(!!world.options.test);
  if (s.status === 'none') return { ok: false, reason: "This campaign's save is no longer in the browser" };
  if (s.status !== 'ok') return { ok: false, reason: s.reason };
  if (s.data.id !== world.campaignId || s.data.world.time > world.time + 1) return { ok: false, reason: 'The save has moved on since this page was opened (another tab?), so it is kept' };
  const r = saveGame(world);
  savedAt = world.time;
  return r;
}
let toldUnsaved = null;   // the savedAt a "Not saved since" notice was given for
function autosave() {
  const every = world.options.ironman ? 45 : 120;
  if (world.time - savedAt < every || mode === 'field' || away) return;
  const c = canSave(world);
  if (!c.ok) {
    const text = toldUnsaved !== savedAt && world.winner === null && unsavedNotice(world.time - savedAt - every, c.reason, lastSaved());
    if (text) { toldUnsaved = savedAt; console.warn(`autosave: ${text}`); notify(text, { good: false, secs: 15 }); }
    return;
  }
  savedAt = world.time;
  if (keep().ok) flash('Saved.', true);
}
// A quest keeps to its own slot; everything else to the campaign's, or the test campaign's.
function keep() { return world.options.quest ? saveQuest(world) : saveGame(world); }
if (loaded) paused = false;
// The first campaign in this browser opens on a short Start here card (How to play is in the menu).
const startKey = 'rts.started';
let started = true; try { started = !!localStorage.getItem(startKey); } catch { /* treat as played */ }
if (!loaded && !params.has('test') && !started) {
  $('starthere').hidden = false; $('starthere').classList.add('open');
}
const closeStart = () => { $('starthere').classList.remove('open'); $('starthere').hidden = true; try { localStorage.setItem(startKey, '1'); } catch { /* not kept */ } };
$('starthere-go').onclick = () => { closeStart(); paused = false; };
$('starthere-help').onclick = () => { closeStart(); window.gameMenu.open('howto'); };
// The run log (world/runlog.js): kept beside this campaign in its slot, and written whenever the campaign is saved.
world.runLog = openRunLog(world);
// Ironman: no Save button; the campaign saves itself often, and a defeat ends it for good.
if (world.options.ironman) saveGame(world);
// The game menu (ui/menu.js) asks before Quit only when something would be lost: what the
// campaign has done since its last save or since it was loaded, or a battle in progress.
markClean(world, params.has('continue') || keptQuest ? loaded?.savedAt ?? null : null);
menu.use({
  village: () => (atLeast(world, 'Count') ? { ask: !!world.options.askVillage, toggle: () => { world.options.askVillage = !world.options.askVillage; } } : null),
  pause: { get: () => paused, set: v => { paused = v; } },
  flash: (text, good) => flash(text, good),
  runLog: {
    on: () => logOn(),
    set: on => setLogOn(on),
    download: () => {
      const log = world.runLog;
      if (!log.count) return { ok: false, reason: 'Nothing in the run log yet' };
      const name = log.fileName();
      download(name, log.text());
      return { ok: true, name };
    },
  },
  save: {
    ironman: !!world.options.ironman,
    test: !!world.options.test,
    can: () => canSave(world, { busy: mode === 'field' || !!away }),
    run: () => { if (world.options.ironman) return exitSave(); const r = keep(); savedAt = world.time; return r; },
    exportFile: () => { const r = exportCurrent(world, { busy: mode === 'field' || !!away }); if (r.ok) download(fileName(r.info), r.text); return r; },
    unsaved: () => unsaved(world),
    last: lastSaved,
    fight: () => (mode === 'field' ? 'battle' : null),
    over: () => world.winner !== null,
  },
});

setMode('world', null);
worldControls.lookAt(world.home || world.byId.ashford);
// A quest just set up waits, paused, with its goals open; and it is kept at once, so a reload carries it on.
if (questKey) {
  history.replaceState(null, '', `${location.pathname}?quest=${questKey}`);
  if (questKey === 'heroes') { enterTown(world.home); paused = true; }
  if (!keptQuest) { paused = true; saveQuest(world); }
  showLadder(true);
}
requestAnimationFrame(frame);

// On a test world only: window.game.makeMages(2) gives you mages at your seat (specs/V3_2_THE_MAGE.md).
const makeMages = world.options.test ? (n = 1) => Array.from({ length: n }, () => makeMage(world, world.home, 0)?.name) : undefined;
window.game = { marchLabel, cards: { asks, next: () => nextAsk(), fought: () => { fightSeen = performance.now(); }, calmed: () => { fightSeen = -1e9; }, result: title => showResult(title, 'A check of the card queue.', 'Back to the map', () => {}), blocked: () => blocked() }, makeMages, world, readFor, marchButtons, ceremony, ceremonyStep, pace, get worldView() { return worldView; }, worldControls, crownedThenNorth, bundles, stage, seed, get mode() { return mode; }, get current() { return current; }, get away() { return away; }, enterTown, showWorld, startField };
