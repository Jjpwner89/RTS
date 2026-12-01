// The game menu: one for every page (world, village, battle, muster). A Menu button in the
// top bar and Esc (when Esc has nothing else to close or cancel) open it; opening it pauses
// the game. As the approved mock-up has it: Resume, Save, Load, How to play (ui/howto.js, a page
// of this menu), sound and music, and Leave to the title, which asks only when something would
// be lost: progress since the last save, or a battle in progress inside the campaign. Ironman
// saves itself on the way out (leaving, a closed tab, a reload) whenever saving is allowed.
//
// The page loads this file first (so its key listener comes before the game's) and then calls
//   menu.use({ pause: { get, set }, save: { ... } })
// with what it knows: how to pause, and, for the campaign only, how saving stands
// (ironman, can(), run(), unsaved(), last(), fight(), over(), test). A page that gives
// nothing (village, battle, muster) has nothing to lose, so Quit just goes.
//
// Esc: the game's own jobs for it (cancel a placement, close the Realm screen, clear the
// selection, ...) mark the keydown with `e.escUsed = true`; the menu opens on an Esc that
// nobody used. Checks and tests can drive it through window.gameMenu.
import { why } from './why.js';
import { renderHowto } from './howto.js';
import { soundAndPicture } from './settings.js';
import { mountSaves } from './savedlist.js';
import { style } from './style.js';

style('kit.css');
style('menu.css');

const MENU_PAGE = 'index.html';
let host = {};
let isOpen = false, view = 'main', wasPaused = null, leaving = false, returnFocus = null, failed = null;
let tab = 'village', direct = false, said = '';   // How to play's tab; opened straight to a page; a line to say under the menu
let btn = null, veil = null, card = null;

const el = (tag, attrs = {}, text) => Object.assign(document.createElement(tag), attrs, text === undefined ? {} : { textContent: text });

// "3 min ago" for a save made at wall-clock time `at`
function ago(at) {
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 60) return 'under a minute ago';
  if (s < 90 * 60) return `${Math.round(s / 60)} min ago`;
  if (s < 36 * 3600) return `${Math.round(s / 3600)} hours ago`;
  return `${Math.round(s / 86400)} days ago`;
}

// What leaving has to ask, or null when nothing would be lost.
function plan() {
  const sv = host.save;
  if (!sv || sv.over?.()) return null;
  const fight = sv.fight?.() || null;
  let dirty = true;
  try { dirty = sv.unsaved(); } catch { /* a snapshot that won't build counts as unsaved */ }
  const can = sv.can();
  // Ironman saves itself, on the way out too (ironSave), so it has nothing to lose while saving is
  // allowed. While it isn't (a battle, a village fought over) leaving would be a way out of a lost
  // fight, so it asks as any campaign does.
  const lost = dirty && (!sv.ironman || !can.ok);
  if (!fight && !lost) return null;
  const last = sv.last();
  const since = last == null ? 'This campaign has not been saved yet: all of it will be lost.' : `Progress since your last save (${ago(last)}) will be lost.`;
  let text;
  if (fight) text = `The battle in progress will be lost.${lost ? ` ${since}` : ''} Saving waits until the battle ends.`;
  else text = `${since}${can.ok ? '' : ` It can't be saved right now: ${can.reason.toLowerCase()}.`}`;
  return { fight, lost, text, canSave: !fight && can.ok };
}

function leave() { leaving = true; location.href = MENU_PAGE; }

function saveNow() {
  const r = host.save.run();
  return r?.ok !== false ? { ok: true } : { ok: false, reason: r.reason || "It couldn't be saved" };
}

// Ironman writes the campaign as you leave, whenever saving is allowed. { ok, reason }
function ironSave() {
  const sv = host.save;
  if (!sv?.ironman || sv.over?.() || !sv.can().ok) return { ok: true };
  return saveNow();
}

// Leave to the title: ask if something would be lost, or if ironman's save on the way out failed.
function quit() {
  failed = null;
  if (!plan()) {
    const r = ironSave();
    if (r.ok) return leave();
    failed = r.reason;
  }
  view = 'confirm';
  render();
}

function button(label, onclick, { primary = false, id, title, small = false } = {}) {
  const b = el('button', { type: 'button', onclick, className: `btn ${small ? 'sm' : 'big'}${primary ? ' on' : ''}` }, label);
  if (id) b.id = id;
  if (title) b.title = title;
  return b;
}

const head = (title, backLabel = 'Back') => {
  const h = el('div', { className: 'gm-head' });
  h.append(el('h2', {}, title), button(backLabel, back, { id: 'gm-back', small: true }));
  return h;
};

// Back to the menu's first page, or out of it if it was opened straight to this one.
function back() {
  if (direct) return close();
  view = 'main'; render(view === 'main' ? '#gm-resume' : undefined);
}

const show = (v, focus) => { view = v; render(focus); };

// The saved campaigns and the files: what Load opens.
function renderLoad() {
  const sv = host.save;
  card.append(head('Load'));
  const state = el('p', { className: 'gm-text', id: 'gm-state', hidden: true });
  const tell = text => { state.textContent = text; state.hidden = false; };
  if (sv.test) card.append(el('p', { className: 'gm-text' }, 'This is a test campaign, in its own slot. Loading a save here leaves it.'));
  const list = el('div', { className: 'gm-saves' });
  card.append(list);
  // (loading leaves this campaign as the browser last saved it: nothing may save over the one chosen on the way out)
  mountSaves(list, { before: () => { leaving = true; }, lost: () => !!plan()?.lost });
  const row = el('div', { className: 'gm-files' });
  if (sv.exportFile) row.append(button('Save to a file', () => {
    const r = sv.exportFile();
    tell(r.ok ? (r.live ? 'Saved to a file, from now.' : `Saved to a file, from your last save (${ago(r.info.savedAt)}).`) : `${r.reason}.`);
  }, { id: 'gm-export', small: true, title: 'A copy of the campaign as a file you keep: for safety, or to carry it to another browser' }));
  // The run log, for balancing (world/runlog.js): kept or not, and saved to a file.
  const log = host.runLog;
  if (log) {
    const box = el('input', { type: 'checkbox', id: 'gm-runlog', checked: log.on() });
    box.onchange = () => log.set(box.checked);
    const label = el('label', { className: 'gm-check', title: 'A record of your realm and the houses every five minutes, kept on this computer, for balancing' });
    label.append(box, el('span', {}, 'Keep a run log'));
    row.append(button('Download run log', () => {
      const r = log.download();
      tell(r.ok ? `Run log saved as ${r.name}.` : `${r.reason}.`);
    }, { id: 'gm-runlog-file', small: true, title: 'The run log as a file. Nothing is sent anywhere' }), label);
  }
  card.append(row, state);
}

function render(focus) {
  card.replaceChildren();
  card.dataset.view = view;
  const sv = host.save;
  if (view === 'confirm') {
    const p = failed ? { fight: null, text: `It couldn't be saved: ${failed.charAt(0).toLowerCase()}${failed.slice(1)}.`, canSave: false } : plan() || { text: '', canSave: false };
    card.append(el('h2', {}, p.fight ? 'Leave the battle?' : 'Leave the game?'), el('p', { className: 'gm-text' }, p.text));
    const items = el('div', { className: 'gm-items' });
    const warn = el('p', { className: 'whyline', hidden: true });
    if (p.canSave) items.append(button('Save and leave', () => {
      const r = saveNow();
      if (r.ok) leave(); else { warn.textContent = `${r.reason}.`; warn.hidden = false; }
    }, { primary: true, id: 'gm-save-quit' }));
    items.append(button('Leave without saving', leave, { id: 'gm-quit-anyway' }), button('Cancel', () => show('main', '#gm-resume'), { id: 'gm-cancel', primary: !p.canSave }));
    card.append(items, warn);
    (card.querySelector(focus || (p.canSave ? '#gm-save-quit' : '#gm-cancel')))?.focus();
    return;
  }
  if (view === 'howto') {
    renderHowto(card, { tab, host, pick: k => { tab = k; render(`[data-ht="${k}"]`); }, close: back, redraw: render });
    card.querySelector(focus || '#gm-back')?.focus();
    return;
  }
  if (view === 'load') {
    renderLoad();
    card.querySelector(focus || '#gm-back')?.focus();
    return;
  }
  card.append(el('h2', { className: 'gm-title' }, 'Paused'));
  const items = el('div', { className: 'gm-items' });
  items.append(button('Resume', close, { primary: true, id: 'gm-resume', title: 'Back to the game' }));
  if (sv) {
    const last = sv.last();
    const b = button('Save', () => {
      const r = saveNow();
      said = r.ok ? 'Saved just now.' : `${r.reason}.`;
      if (r.ok) host.flash?.('Saved. Continue from the title screen any time.', true);
      render('#gm-save');
    }, { id: 'gm-save', title: `${last == null ? 'Not saved yet.' : `Last saved ${ago(last)}.`}${sv.test ? ' A test campaign, in its own slot.' : ''} It also saves itself every two minutes, between fights` });
    why(b, sv.over?.() ? 'The campaign is over' : sv.ironman ? 'Ironman: the campaign saves itself, when you leave too' : sv.fight?.() ? 'Saving waits until the battle ends' : sv.can().ok ? '' : sv.can().reason);
    const load = button('Load', () => show('load'), { id: 'gm-load', title: 'Your saved campaigns, and files' });
    items.append(b, load);
  }
  items.append(button('How to play', () => { tab = 'village'; show('howto'); }, { id: 'gm-help', title: 'How the game works, and every key' }));
  card.append(items);
  if (said) card.append(el('p', { className: 'gm-text', id: 'gm-state' }, said));
  card.append(soundAndPicture());
  const out = el('div', { className: 'gm-out' });
  out.append(button('Leave to the title', quit, { id: 'gm-quit', small: true }));
  card.append(out);
  card.querySelector(focus || '#gm-resume')?.focus();
}

function openMenu(page = 'main') {
  if (isOpen) return;
  isOpen = true; view = page; direct = page !== 'main'; said = '';
  if (page === 'howto') tab = 'village';
  returnFocus = document.activeElement;
  wasPaused = host.pause ? host.pause.get() : null;
  host.pause?.set(true);
  render();
  veil.classList.add('open'); card.classList.add('open');
  document.body.classList.add('menu-open');
  btn?.setAttribute('aria-expanded', 'true');
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  veil.classList.remove('open'); card.classList.remove('open');
  document.body.classList.remove('menu-open');
  btn?.setAttribute('aria-expanded', 'false');
  if (host.pause && wasPaused === false) host.pause.set(false);   // back to how it was
  // A button that keeps focus would be pressed again by Space's key-up, as the toolbar's do.
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  returnFocus = null;
}

// Something the player has to answer (an event card, the end screen) is not for Esc to cover.
const answering = () => {
  const end = document.getElementById('end');
  return !!document.querySelector('.modal.open') || (!!end && !end.hidden && getComputedStyle(end).display !== 'none');
};

function build() {
  if (btn) return;
  btn = el('button', { type: 'button', id: 'menu-btn', className: 'btn sm', title: 'The menu: resume, save, load, how to play, sound', onclick: () => { btn.blur(); isOpen ? close() : openMenu(); } });
  btn.dataset.key = 'Esc';
  btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
  btn.append(el('span', { className: 'lbl' }, 'Menu'));
  const bar = document.getElementById('top') || document.getElementById('muster-top');
  if (bar) bar.append(btn); else { btn.classList.add('float'); document.body.append(btn); }
  veil = el('div', { id: 'menu-veil' });
  card = el('div', { id: 'gamemenu', className: 'modal panel', role: 'dialog' });
  card.setAttribute('aria-modal', 'true');
  veil.append(card);
  veil.addEventListener('pointerdown', e => { if (e.target === veil) { e.preventDefault(); if (view === 'confirm') show('main', '#gm-resume'); else close(); } });
  document.body.append(veil);
}

// Captured on the window and registered before the game's own listeners: while the menu is
// open the game hears no keys at all (Tab, Space and Enter still work on the menu's buttons).
addEventListener('keydown', e => {
  if (isOpen) {
    if (e.key === 'Escape') { e.preventDefault(); if (view === 'confirm') show('main', '#gm-resume'); else if (view !== 'main') back(); else close(); }
    else if (e.key === 'Tab') {
      const bs = [...card.querySelectorAll('button:not(:disabled), input:not(:disabled)')];
      if (bs.length) { const i = bs.indexOf(document.activeElement); const n = bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length]; e.preventDefault(); n.focus(); }
    }
    e.stopImmediatePropagation();
    return;
  }
  if (e.key !== 'Escape' || e.repeat || e.target.closest?.('input, select, textarea')) return;
  // After the game's own handlers have had their say.
  setTimeout(() => { if (!e.escUsed && !e.defaultPrevented && !isOpen && !answering()) { build(); openMenu(); } });
}, true);

// A closed tab or a reload asks too, when there is something to lose. Not in a test campaign,
// and not under automation (webdriver or headless Chrome: its beforeunload dialog would stop
// a headless run from ever leaving the page).
const warnsOnUnload = () => !leaving && !host.save?.test && !!plan();
const automated = () => navigator.webdriver || /Headless/i.test(navigator.userAgent);
addEventListener('beforeunload', e => {
  if (automated() || !warnsOnUnload()) return;
  e.preventDefault();
  e.returnValue = '';
});

// A closed tab, a reload or any other way off the page saves an ironman campaign first. (After Quit
// it is already saved, or you chose to leave without.)
addEventListener('pagehide', () => {
  if (leaving) return;
  const r = ironSave();
  if (!r.ok) console.warn(`ironman: not saved on leaving: ${r.reason}`);
});
addEventListener('pageshow', e => { if (e.persisted) leaving = false; });   // back from the browser's page cache

export const menu = {
  use(h) { host = h || {}; build(); return menu; },
  // `page`: 'howto' to open straight to How to play
  open: page => { build(); openMenu(page); },
  close,
  plan,
  warnsOnUnload,
  get isOpen() { return isOpen; },
  get view() { return view; },
  get host() { return host; },
  // for tests: leave without asking, and without the unload warning
  mute() { leaving = true; },
};
window.gameMenu = menu;
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', build); else build();
export default menu;
