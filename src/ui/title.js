// The title screen (index.html): Continue, a new campaign in two short steps, practice grounds, saves, settings.
// A new campaign never takes the old one's place without a word (it goes on the shelf: world/saveslots.js).
import { listSaves, minutesIn, ago } from '../world/saveslots.js';
import { mountSaves } from './savedlist.js';
import { BUILD } from '../version.js';
import { MEN, WOMEN_NAMES } from '../world/people.js';
import { cleanName } from '../world/lordt.js';
import { loadIcon, ico } from '../icons.js';

const $ = id => document.getElementById(id);
$('buildstamp').textContent = `Build ${BUILD.sha}${BUILD.at ? `, ${BUILD.at}` : ''}`;
for (const i of document.querySelectorAll('i.ico[data-i]')) { loadIcon(i.dataset.i); i.outerHTML = ico(i.dataset.i); }
// (the buttons click, as everywhere: audio.js listens once it is in)
import('../audio.js').catch(e => console.warn(`title: no sound (${e.message})`));

// ---- the layers ----
const layers = [...document.querySelectorAll('[data-layer]')];
let open = null;
function show(name) {
  open = name;
  for (const l of layers) l.hidden = l.dataset.layer !== name;
  for (const b of document.querySelectorAll('[data-open]')) b.classList.toggle('on', b.dataset.open === name);
  // (the blue cloth is on one entry at a time: what you opened, else Continue)
  $('continue').classList.toggle('on', !name);
  if (name === 'new') step(1);
  if (name === 'quests') drawQuests();
  if (name === 'settings') import('./settings.js').then(m => $('settings').replaceChildren(m.soundAndPicture()));
}
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => show(open === b.dataset.open ? null : b.dataset.open);
addEventListener('keydown', e => { if (e.key === 'Escape' && open) show(null); });

// ---- quests: short ways into one part of the game (world/quests.js) ----
// The approved screen's order, ink icon and one short line for each. A quest added later still appears by itself,
// after these, with a flag and the first sentence of its blurb (or its own `line` and `icon`, if it carries them).
const QUEST_LOOK = {
  heroes: ['swords', 'A lord, a captain and a wizard against the Red Company'],
  vassals: ['people', 'A duke; one lord close to rising'],
  sorcerer: ['academy', 'A lode of wyrdstone, and nothing built'],
  knights: ['horses', 'Veterans and iron, no armoury'],
  heir: ['crown', 'An old lord, and a succession to come'],
  north: ['invader', 'A king with mages, at the Gate'],
};
async function drawQuests() {
  const box = $('quests');
  try {
    const { QUESTS, readQuest } = await import('../world/quests.js');
    const known = Object.keys(QUEST_LOOK);
    const keys = [...known.filter(k => QUESTS[k]), ...Object.keys(QUESTS).filter(k => !known.includes(k))];
    box.replaceChildren(...keys.map(key => {
      const Q = QUESTS[key], [icon, line] = QUEST_LOOK[key] || [Q.icon || 'flag', Q.line || String(Q.blurb || '').split('. ')[0]];
      // (one left half-way is carried on from its own slot: said as the title says it for a campaign)
      const kept = readQuest(key);
      const row = Object.assign(document.createElement('a'), { className: 'prow', href: `world.html?quest=${key}` });
      row.innerHTML = `${ico(icon)}<div><b></b><div class="sub"></div></div><span class="sub">${Q.minutes} min</span><span class="btn sm${kept ? ' on' : ''}">${kept ? 'Continue' : 'Play'}</span>`;
      row.querySelector('b').textContent = Q.name;
      row.querySelector('div .sub').textContent = kept ? `${line} · under way, ${minutesIn(Math.max(0, kept.world.time - kept.world.options.q.started))} in` : line;
      return row;
    }));
  } catch (e) {
    console.error('title: the quests could not be listed', e);
    box.textContent = `The quests could not be listed (${e.message}). Reload the page.`;
  }
}

// ---- Continue: whose campaign, and how far ----
const saves = listSaves(), cur = saves.find(s => s.label === 'Current');
const playable = cur && (cur.info.status === 'ok' || cur.info.status === 'old');

// "Simon of Ashford · Lord · 3 places · 49 min in", as far as the save tells it.
async function summary(save) {
  const i = save.info, time = `${minutesIn(i.time)} in${i.part === 2 ? ', at war with the north' : ''}`;
  try {
    const d = JSON.parse(save.raw);
    const you = d.world.people?.find(p => p.pid === d.houses?.[0]?.lordPid);
    const places = d.pois.filter(p => p.owner === 0).length;
    const { rankOf } = await import('../world/arriere.js');
    return [you && you.name !== 'You' ? you.name : '', d.world.crowned ? 'King' : rankOf(places), `${places} place${places === 1 ? '' : 's'}`, time].filter(Boolean).join(' · ');
  } catch (e) {
    console.warn(`title: the save's summary could not be read (${e.message})`);
    return `${time}, saved ${ago(i.savedAt)}`;
  }
}
if (cur) {
  const entry = $('continue'), words = entry.querySelector('span');
  words.textContent = playable ? `${minutesIn(cur.info.time)} in` : `Your saved campaign can't be opened (${cur.info.reason}). Nothing is deleted: open it to see what can be done`;
  entry.hidden = false;
  entry.title = `Saved ${ago(cur.info.savedAt)}`;
  if (playable) summary(cur).then(t => { words.textContent = t; });
} else $('new-button').classList.add('on');
try { if (localStorage.getItem('rts.campaign.test')) $('continue-test').hidden = false; } catch (e) { /* no test save */ }
mountSaves($('saves'));

// ---- a new campaign ----
const form = $('new-campaign'), ask = $('new-ask');
function step(n) {
  for (const s of form.querySelectorAll('[data-step]')) s.hidden = +s.dataset.step !== n;
  ask.hidden = true;
}
$('next').onclick = () => step(2);
$('back').onclick = () => step(1);
// (Enter on the first step goes on to the second, never straight into a game)
form.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !form.querySelector('[data-step="1"]').hidden) { e.preventDefault(); step(2); }
});
// A fresh browser starts on the kind setting; after that, what you chose last time.
let last = null; try { last = JSON.parse(localStorage.getItem('rts.newgame')); } catch (e) { /* none */ }
if (!saves.length && !last) { form.size.value = 'small'; form.aggression.value = 'gentle'; }
else if (last) for (const k of ['size', 'aggression']) if (last[k]) form[k].value = last[k];
// Your lord (specs/V2_7_YOUR_LORD.md rule 5): filled in already, so Begin works untouched. (Math.random is right here:
// there is no world yet, and the name is handed to it.)
const nameBox = form.lord;
let typed = false, rolled = '';
const rollName = () => { const list = form.look.value === 'player-f' ? WOMEN_NAMES : MEN; rolled = list[Math.floor(Math.random() * list.length)]; nameBox.value = rolled; typed = false; };
if (last) {
  if (last.look) form.look.value = last.look;
  if (last.lean) form.lean.value = last.lean;
}
rollName();
if (last?.lord) { nameBox.value = cleanName(last.lord) || rolled; typed = nameBox.value !== rolled; }
$('roll-name').onclick = rollName;
nameBox.oninput = () => { const clean = nameBox.value.replace(/[^\p{L} '’-]/gu, ''); if (clean !== nameBox.value) nameBox.value = clean; typed = !!nameBox.value; };
for (const r of form.querySelectorAll('[name=look]')) r.onchange = () => { if (!typed) rollName(); };
form.addEventListener('submit', e => {
  if (!cleanName(nameBox.value)) nameBox.value = rolled;   // (empty means the rolled one)
  try { localStorage.setItem('rts.newgame', JSON.stringify({ size: form.size.value, aggression: form.aggression.value, lord: typed ? nameBox.value : '', look: form.look.value, lean: form.lean.value })); } catch (err) { /* not kept */ }
  if (!playable || form.dataset.sure === '1') return;
  e.preventDefault();
  ask.querySelector('p').textContent = `You have a campaign saved (${minutesIn(cur.info.time)} in, saved ${ago(cur.info.savedAt)}). A new one puts it on the shelf: it stays under Load a save, and you can bring it back.`;
  ask.hidden = false;
});
ask.querySelector('[data-go]').onclick = () => { form.dataset.sure = '1'; form.requestSubmit(); };
ask.querySelector('[data-no]').onclick = () => { ask.hidden = true; };

// ---- the builders' part ----
try { if (/[?&]dev\b/.test(location.search)) localStorage.setItem('rts.dev', '1'); if (/[?&]nodev\b/.test(location.search)) localStorage.removeItem('rts.dev'); $('dev').hidden = localStorage.getItem('rts.dev') !== '1'; } catch (e) { /* hidden */ }

// (a link from a save that wouldn't open: loadfail.js)
if (location.hash === '#saves') show('load');
