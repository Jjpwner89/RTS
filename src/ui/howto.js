// How to play: four short tabs, each a handful of lines (the approved mock-up). It is a page of the game menu
// (ui/menu.js open('howto')), which pauses the game under it; there is no other help sheet. The Keys tab lists every
// control for the page you are on (ui/controlslist.js) and holds the two switches that are about how you play.
import { ico } from '../icons.js';
import { controlsFor } from './controlslist.js';
import { swipeMode, setSwipeMode } from './wheel.js';
import { BUILD } from '../version.js';

// [icon, what to do, why or how]
export const PAGES = {
  village: ['The village', [
    ['house', 'Build where the resource is', 'A woodcutter by trees, a farm on open ground.'],
    ['people', 'Everyone needs work and a roof', 'Idle hands and full houses show top left.'],
    ['food', 'Keep food ahead of winter', 'Fields rest in winter; the figure shows what it will want.'],
    ['barracks', 'Arm your people before trouble comes', 'A barracks, then spears or swords from your own smith.'],
  ]],
  war: ['War', [
    ['battle', 'Pick your men, then order them', 'Right-click, or Move and Attack and then click; drag to set the line they form.'],
    ['shields', 'Spears stop horse; hit the side and the back', 'Broken men run home to gather themselves. Tired men fight worse.'],
    ['siege', 'A storm wants a ram, ladders or engines', 'Order them to Attack a wall or gate. A beaten garrison asks for terms; burning a building costs them, and you if you win.'],
    ['raid', 'The first outlaws', 'A small band comes in about five minutes: muster the militia. Arm your own men before the next, bigger one.'],
  ]],
  realm: ['Your realm', [
    ['crown', 'Rise in rank by holding places', 'Lord, Count, Duke: each opens vassals, knights and a charter. The crown is claimed from Duke.'],
    ['village', 'A place is only as safe as the men who can reach it', 'March far from a border and the houses beside it notice. What needs you stands top left.'],
    ['castle', 'Wars are settled on terms', 'Places taken and battles won move the war\'s score; spend it at the peace.'],
    ['invader', 'Beyond the old wall', 'After the crowning the north comes in waves, each told in advance. Break its camps and take the Gate.'],
  ]],
};
export const TABS = [...Object.entries(PAGES).map(([k, [name]]) => [k, name]), ['keys', 'Keys']];

const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text === undefined ? {} : { textContent: text });

const line = ([icon, what, how]) => {
  const row = el('div', { className: 'ht-line', innerHTML: ico(icon) });
  const words = el('div');
  words.append(el('b', {}, what), el('div', { className: 'sub' }, how));
  row.append(words);
  return row;
};

// The Keys tab: every control, then the switches. `host`: what the page told the menu (menu.use).
function keys(host, redraw) {
  const box = el('div', { className: 'ht-keys' });
  for (const [title, rows] of controlsFor()) {
    box.append(el('h4', {}, title));
    for (const [k, what] of rows) { const r = el('div', { className: 'gm-row' }); r.append(el('kbd', {}, k), el('span', {}, what)); box.append(r); }
  }
  const swipe = el('button', { type: 'button', id: 'gm-swipe', className: 'btn sm', title: 'What two fingers sliding on a trackpad do. Change it if a swipe or your mouse wheel does the wrong thing; a pinch always zooms' },
    `Two-finger swipe: ${swipeMode() === 'pan' ? 'pans' : 'zooms'}`);
  swipe.onclick = () => { setSwipeMode(swipeMode() === 'pan' ? 'zoom' : 'pan'); redraw('#gm-swipe'); };
  const foot = el('div', { className: 'ht-foot' });
  foot.append(swipe);
  // The one switch for your steward's small matters (world/chores.js), once there is a steward to answer them.
  const matters = host?.village?.();
  if (matters) {
    const tick = el('input', { type: 'checkbox', id: 'gm-village', checked: matters.ask });
    tick.onchange = () => matters.toggle();
    const label = el('label', { className: 'gm-check', title: 'Unticked: your steward answers small matters in villages away from your seat and writes them in the log. Ticked: every one comes to you.' });
    label.append(tick, el('span', {}, 'Ask me about village matters'));
    foot.append(label);
  }
  box.append(foot, el('p', { className: 'gm-build' }, `Hearth and Host · build ${BUILD.sha}${BUILD.at ? `, ${BUILD.at}` : ''}`));
  return box;
}

// The page itself, into `card`. `tab`: which one; `pick(tab)` and `close()` are the menu's.
export function renderHowto(card, { tab = 'village', host, pick, close, redraw }) {
  const head = el('div', { className: 'gm-head' });
  head.append(el('h2', {}, 'How to play'), el('button', { type: 'button', id: 'gm-back', className: 'btn sm', onclick: close }, 'Close'));
  const tabs = el('div', { className: 'gm-tabs' });
  for (const [k, name] of TABS) tabs.append(el('button', { type: 'button', className: `btn sm${k === tab ? ' on' : ''}`, onclick: () => pick(k) }, name));
  [...tabs.children].forEach((b, i) => { b.dataset.ht = TABS[i][0]; });
  card.append(head, tabs, tab === 'keys' ? keys(host, redraw) : Object.assign(el('div', { className: 'ht-lines' }), {}));
  if (tab !== 'keys') card.lastChild.append(...PAGES[tab][1].map(line));
}

// Everything How to play says, as one text (checks() reads it).
export const howtoText = () => Object.values(PAGES).flatMap(([name, rows]) => [name, ...rows.map(r => `${r[1]} ${r[2]}`)]).join('\n');
