import { GOODS, guardKit } from './economy.js';
import { GUARD_ARMS, TYPES } from './battle.js';
import { folkName, TRADES } from './world/folk.js';
import { attr } from './ui/kit.js';
import { wageFor } from './world/treasury.js';

export function prepareMuster(town) {
  const roll = new Map();
  town.enrol = v => {
    v.record = { output: {}, loads: 0, service: [], kills: 0 };
    roll.set(v.slot, v);
  };
  town.villagers.forEach(town.enrol);
  const place = (kind, x, z) => town.place(kind, x, z, { ready: true }).building;
  const smith = place('weaponsmith', -20, 15);
  const smelter = place('smelter', -23, -4);
  const carpenter = place('carpenter', 19, 16);
  const rack = place('barracks', 24, -7);
  const farm = place('farm', -42, 12);
  const nearby = kind => {
    let building;
    town.gathererSpot(kind, 0, 0, [], (key, x, z) => {
      if (!town.canPlace(key, x, z, { free: true }).ok) return false;
      building = place(key, x, z);
      return true;
    });
    return building;
  };
  const mine = nearby('mine'), wood = nearby('woodcutter');
  town.buildOpeningHomes();
  // The smith can finish the first spear while the next raw materials are on the road.
  for (const [b, goods] of [[smith, { iron: 3, planks: 3 }], [smelter, { ore: 5, wood: 5 }], [carpenter, { wood: 6 }],
    [rack, { swords: 30, spears: 35, bows: 30, arrows: 300, horses: 30, lances: 30, shields: 35, mail: 30, leatherarmour: 30, armour: 30 }]]) {
    for (const [g, n] of Object.entries(goods)) town.put(b, g, n);
  }
  town.put(town.keep, 'food', 120);
  town.purse.gold = 650;
  const jobs = [smith, smelter, carpenter, mine, wood, farm].filter(Boolean);
  jobs.forEach((b, i) => {
    const v = town.villagers[i], d = town.door(b, v);
    v.job = b; v.state = 'work'; b.workers.push(v);
    v.x = d.x; v.z = d.z;
  });
  town.clearVillagers();
  for (let i = 0; i < 600; i++) { town.battle.step(0.1); town.update(0.1); }
  const guards = () => town.battle.regs.filter(r => r.T.key === 'household' && r.side === 0 && !r.gone && r.alive > 0);
  const wage = () => wageFor(guards().map(r => ({ key: 'household', count: r.alive })));
  let owed = 0;
  function raid() {
    if (town.underAttack) return;
    town.receiveAttack([{ key: 'bandit', count: 18, name: 'Fen raiders' }], Math.PI, { name: 'Fen raiders', prepare: 0 });
    town.battle.addRider(1, { name: 'Edric of the Fen', level: 1, alive: true }, 'command', town.lastRegs[0]);
  }
  return { roll, rack, guards, wage, raid, payroll(dt) {
    owed += wage() * dt / 60;
    const paid = Math.min(owed, Math.max(0, town.purse.gold));
    town.purse.gold -= paid; owed -= paid;
  }, get arrears() { return owed; } };
}

const quantity = n => String(Math.round(n * 10) / 10);
const singular = { spears: 'spear', swords: 'sword', shields: 'shield', bows: 'bow', lances: 'lance', arrows: 'arrow', horses: 'horse', planks: 'plank' };
const counted = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const goodsText = goods => Object.entries(goods).filter(([, n]) => n > 0)
  .map(([g, n]) => quantity(n) + ' ' + ((n === 1 && singular[g]) || GOODS[g].name.toLowerCase())).join(' · ');
const timeOf = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
function occupation(v) {
  if (v.record.fallen || v.dead) return 'Fallen';
  if (v.gone) return 'Left the village';
  if (v.state === 'soldier') return 'Under arms';
  if (v.site) return 'Building';
  if (v.task?.kind === 'haul' || v.state === 'haul' || v.job?.kind === 'keep') return 'Delivering goods';
  return TRADES[v.job?.kind]?.noun || 'In the village';
}
function serviceHistory(record, slot) {
  const tours = record.service;
  if (!tours.length) return record.fallen ? 'Fell at ' + timeOf(record.fellAt) : 'No service yet';
  const lines = tour => {
    const events = [timeOf(tour.raised) + ' · Joined ' + tour.unit.toLowerCase()];
    for (const deed of tour.deeds || []) events.push(timeOf(deed.at) + ' · Brought down ' + attr(deed.name));
    if (tour.home != null) events.push(timeOf(tour.home) + ' · Returned to village life');
    return events.join('<br>');
  };
  let text = lines(tours.at(-1));
  if (record.fallen) text += '<br>' + timeOf(record.fellAt) + ' · Fell';
  if (tours.length > 1) text += '<details data-history="' + slot + '"><summary>Earlier service</summary>' +
    tours.slice(0, -1).reverse().map(tour => '<p>' + lines(tour) + '</p>').join('') + '</details>';
  return text;
}

export function musterPanel(town, practice, focus) {
  const opener = document.createElement('button');
  opener.type = 'button'; opener.className = 'btn sm'; opener.textContent = 'Village roll';
  document.getElementById('top').prepend(opener);
  const dialog = document.createElement('dialog');
  dialog.className = 'muster-roll';
  dialog.innerHTML = '<header><h2>The village roll</h2><button data-close>Back to village</button></header>' +
    '<nav><button data-tab="people">Villagers</button><button data-tab="guard">Household guard</button></nav>' +
    '<section></section><footer><span role="status"></span><button data-raid>Call in raiders</button></footer>';
  document.body.append(dialog);
  const body = dialog.querySelector('section'), status = dialog.querySelector('[role=status]');
  let tab = 'people', key = 'spear', arm = 'sword', tier = 'mail', last = '';
  const reg = () => practice.guards()[0];
  function show() {
    if (!dialog.open) return;
    const at = body.scrollTop, tableAt = body.querySelector('.roll-table')?.scrollTop || 0;
    const people = [...practice.roll.values()];
    const names = x => folkName(town.placeKey, x.slot).name;
    const tag = (value, label, picked) => '<option value="' + value + '"' + (value === picked ? ' selected' : '') + '>' + label + '</option>';
    let html;
    if (tab === 'people') {
      const check = town.levyCheck(key, practice.rack);
      const levies = town.battle.regs.filter(r => r.levy && r.side === 0 && !r.gone && r.alive);
      html = '<p>' + town.atWork + ' at home · ' + town.underArms + ' under arms</p>' +
        '<div class="roll-table"><table><thead><tr><th>Villager</th><th>Work completed</th><th>Service history</th></tr></thead><tbody>' +
        people.map(v => '<tr><td>' + names(v) + '<small>' + occupation(v) + '</small></td><td>' + (goodsText(v.record.output) || '—') +
          (v.record.loads ? '<small>' + counted(v.record.loads, 'load') + ' delivered</small>' : '') + '</td><td>' +
          serviceHistory(v.record, v.slot) + (v.record.service.length ? '<small>' + counted(v.record.service.length, 'muster') + ' · ' + counted(v.record.kills, 'kill') + '</small>' : '') +
          '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="roll-actions"><label>Village levy <select data-levy>' + ['spear','sword','archer'].map(k=>tag(k,TYPES[k].name,key)).join('') +
        '</select></label><button data-muster' + (check.ok ? '' : ' disabled') + '>Raise levy' + (check.ok ? ' · ' + check.n : '') + '</button></div>' +
        (check.ok ? '' : '<small>' + check.reason + '</small>') +
        levies.map(r => '<p>' + attr(r.name) + ' · ' + r.alive + ' <button data-home="' + r.id + '"' + (town.underAttack || r.routing ? ' disabled' : '') + '>Stand down</button></p>').join('');
    } else {
      const r = reg(), n = r?.alive || TYPES.household.count;
      const kit = guardKit(tier, n, arm), pool = town.kitPool([practice.rack]);
      const c = r ? town.issueGuard(r, arm, tier, true) : town.hireCheck('household', tier, arm);
      const same = r && (r.guardWeapon || 'sword') === arm && r.armour === tier;
      html = '<p>' + (r ? r.alive + ' guards in service · ' + GUARD_ARMS[r.guardWeapon || 'sword'].name + ' · ' + r.armour : 'Hire 30 professionals for 300 gold. Every worker stays at their post.') +
        '</p><div class="roll-actions"><label>Weapons <select data-arm>' + Object.entries(GUARD_ARMS).map(([k,a])=>tag(k,a.name,arm)).join('') +
        '</select></label><label>Armour <select data-tier>' + ['none','leather','mail','plate'].map(k=>tag(k,k,tier)).join('') + '</select></label></div>' +
        '<table><thead><tr><th>Equipment</th><th>Full kit</th><th>In stores</th></tr></thead><tbody>' +
        Object.entries(kit).map(([g,n])=>'<tr><td>' + GOODS[g].name + '</td><td>' + n + '</td><td>' + town.kitHave(pool,g) + '</td></tr>').join('') +
        '</tbody></table><p>' + Math.floor(town.purse.gold) + ' gold in the purse · ' + wageFor([{key:'household',count:n}]) + ' gold per minute in service' +
        (practice.arrears >= 1 ? ' · ' + Math.floor(practice.arrears) + ' gold owed' : '') + '</p>' +
        (r && c.ok && !same ? '<p>Draw ' + (goodsText(c.take) || 'nothing') + '<br>Return ' + (goodsText(c.give) || 'nothing') + '</p>' : '') +
        '<button data-issue' + (!c.ok || same ? ' disabled' : '') + '>' + (same ? 'Kit issued' : r ? 'Exchange equipment' : 'Hire and equip guard') + '</button>' +
        (r ? ' <button data-view>Find guard</button>' : '') + (c.ok ? '' : '<p>' + c.reason + '</p>');
    }
    if (html !== last) {
      const opened = [...body.querySelectorAll('details[open]')].map(el => el.dataset.history);
      body.innerHTML = last = html;
      for (const slot of opened) body.querySelector('[data-history="' + slot + '"]')?.setAttribute('open', '');
      body.scrollTop = at;
      const table = body.querySelector('.roll-table');
      if (table) table.scrollTop = tableAt;
    }
    dialog.querySelector('[data-raid]').disabled = town.underAttack;
    for (const btn of dialog.querySelectorAll('[data-tab]')) btn.setAttribute('aria-pressed',String(btn.dataset.tab === tab));
  }
  dialog.onchange = e => {
    const d=e.target.dataset;
    if ('levy' in d) key=e.target.value;
    if ('arm' in d) arm=e.target.value;
    if ('tier' in d) tier=e.target.value;
    show();
  };
  dialog.onclick = e => {
    const button=e.target.closest('button'); if (!button) return;
    const d=button.dataset;
    if ('close' in d) return dialog.close();
    if ('tab' in d) { tab=d.tab; status.textContent=''; }
    if ('muster' in d) {
      const c=town.raise(key,practice.rack);
      status.textContent=c.ok ? c.reg.alive + ' joined the levy.' : c.reason;
    }
    if ('home' in d) {
      const r=town.battle.regs.find(r=>r.id===+d.home);
      if (r && !town.underAttack && town.disband(r)) status.textContent='The survivors returned their kit and went home.';
    }
    if ('issue' in d) {
      const c=reg() ? town.issueGuard(reg(),arm,tier) : town.hire('household',tier,arm);
      status.textContent=c.ok ? GUARD_ARMS[arm].name + ' issued to ' + c.reg.alive + ' guards.' : c.reason;
    }
    if ('view' in d && reg()) { dialog.close(); focus(reg()); }
    if ('raid' in d && !town.underAttack) {
      practice.raid();
      dialog.close();
    }
    show();
  };
  const open=()=>{ dialog.showModal(); show(); };
  opener.onclick=open;
  open();
  let shown=-1;
  return () => { const second=Math.floor(town.time); if (dialog.open && second !== shown && !dialog.querySelector('select:focus')) { shown=second; show(); } };
}
