import { Battle, TYPES } from './battle.js';
import { Town, guardKit } from './economy.js';
import { TownHud } from './townhud.js';
import { prepareMuster } from './muster-practice.js';
import { RIDE_DRILL } from './sandbox-ride.js';
import { rng } from './noise.js';

const flat = () => 0;
const freshBattle = () => new Battle(flat, 7, { deploy: false });
function village() {
  const b = freshBattle();
  const town = new Town(b, flat, { spots: [], fell() {} }, rng(61), { villagers: 14, retinue: false });
  return { town, b, p: prepareMuster(town) };
}

export function aboutFaceChecks() {
  const issues = [], reverse = Math.PI;
  const drill = (key, count, files, moving, formation = 'line') => {
    const b = new Battle(() => 0, 7, { deploy: false });
    const r = b.addRegiment(0, key, 0, 0, 0, { count });
    r.files = files; r.formation = formation;
    const start = r.soldiers.map(s => {
      const p = b.slotPos(r, s.slot);
      Object.assign(s, { x: p.x, z: p.z, lx: p.x, lz: p.z, yaw: p.face });
      return p;
    });
    b.step(0.01);
    b.orderMove([r], 0, moving ? -55 : 0, reverse);
    let travel = 0, midTurn = false;
    for (let i = 0; i < 12; i++) {
      b.step(0.04);
      for (const [j, s] of r.soldiers.entries()) {
        // The rings already separate overlapping men where the two circumferences meet.
        const position = formation === 'square' ? b.slotPos(r, s.slot) : s;
        travel = Math.max(travel, Math.hypot(position.x - start[j].x, position.z - start[j].z));
        if (Math.abs(Math.sin(s.yaw)) > 0.7) midTurn = true;
      }
    }
    if (travel > 0.25 || (formation !== 'square' && !midTurn)) issues.push(key + ' ' + formation + ' moved ' + travel.toFixed(2) + ' m during the pivot');
    for (let i = 0; i < 650; i++) b.step(0.04);
    if (moving && r.cz > -35) issues.push(key + ' failed to march away after turning');
    if (!moving && formation === 'line' && r.soldiers.some((s,j) => Math.hypot(s.x - start[j].x,s.z - start[j].z) > 0.35 || Math.cos(s.yaw) > -0.99)) issues.push(key + ' changed places when facing back');
    if (new Set(r.soldiers.map(s => s.slot)).size !== count) issues.push('Duplicate slots after reversing ' + key);
  };
  for (const moving of [false,true]) { drill('cav',16,8,moving); drill('spear',37,10,moving); }
  drill('cav',24,8,true,'wedge');
  drill('spear',36,8,false,'square');
  return issues;
}

export function marchingTurns() {
  const issues = [];
  for (const [key, count, degrees] of [['spear',80,90], ['spear',37,-55], ['cav',24,135]]) {
    const b = freshBattle(), r = b.addRegiment(0, key, 0, 0, 0, { count });
    b.checkWinner = false;
    const angle = degrees * Math.PI / 180, dx = Math.sin(angle), dz = Math.cos(angle);
    const start = r.soldiers.map(s => ({ x: s.x, z: s.z }));
    b.orderMove([r], dx * 65, dz * 65, angle);
    b.step(0.05);
    const first = r.soldiers[0];
    if (degrees === 90 && (b.flankOf(first.x, first.z + 5, first) !== 0 || b.flankOf(first.x + 5, first.z, first) !== 1))
      issues.push('a march order turned the front of a shield before its bearer');
    for (let i = 1; i < 10; i++) b.step(0.05);
    if (r.soldiers.some((s,i) => (s.x - start[i].x) * dx + (s.z - start[i].z) * dz < 0.25))
      issues.push(key + ' left men wheeling behind the new direction');
    const gap = () => Math.max(...r.soldiers.map(s => {
      const p = b.slotPos(r, s.slot);
      return Math.hypot(s.x - p.x, s.z - p.z);
    }));
    const initial = gap();
    for (let i = 0; i < 260; i++) b.step(0.05);
    if (!r.dest || initial < 2 || gap() > initial * 0.65) issues.push(key + ' did not reform during the march');
    // Interrupt one unfinished march with a new order. Everyone must use the new line.
    if (degrees < 0) b.orderMove([r], dx * -40, dz * 25, Math.PI / 2);
    for (let i = 0; i < 1600 && r.dest; i++) b.step(0.05);
    for (let i = 0; i < 100; i++) b.step(0.05);
    if (r.dest || r.marchDress || gap() > 0.5 || new Set(r.soldiers.map(s => s.slot)).size !== count)
      issues.push(key + ' did not arrive in distinct files');
  }
  return issues;
}

export function redirectedLineChecks() {
  const issues = [], distance = (s, t) => Math.hypot(s.x - t.x, s.z - t.z);
  for (const wing of [0, 2]) {
    const b = freshBattle();
    for (const side of [0, 1]) for (const [i, key] of ['spear', 'sword', 'spear'].entries())
      b.addRegiment(side, key, (i - 1) * 34, side ? -19 : 19, side ? 0 : Math.PI, { count: 60 });
    b.step(0.001);
    for (let i = 0; i < 3; i++) {
      b.orderAttack([b.regs[i]], b.regs[i + 3]);
      b.orderAttack([b.regs[i + 3]], b.regs[i]);
    }
    const a = b.regs[wing], foe = b.regs[wing + 3];
    b.orderMove([a], 0, -34, Math.atan2(-a.cx, -34 - a.cz)); b.hurry([a]);
    const near = () => a.soldiers.some(s => foe.soldiers.some(t => distance(s,t) < 12));
    for (let i = 0; i < 500 && !near(); i++) b.step(0.05);
    b.orderPlayerAttack([a], foe);
    for (let i = 0; i < 300 && a.metReg !== foe; i++) b.step(0.05);
    let gap = 0, samples = 0;
    for (let i = 0; i < 180; i++) {
      b.step(0.05);
      if (i < 120 || i % 5) continue;
      const line = a.soldiers.filter(s => s.alive && s.target?.reg === foe && distance(s,s.target) <= a.T.reach + 0.1);
      for (const s of a.soldiers) if (s.alive && b.heldBack(s) && line.length) {
        gap += Math.min(...line.map(t => distance(s,t))); samples++;
      }
    }
    if (!samples || gap / samples > 2 * a.T.spacing) issues.push('the rear rank detached from the fighting line on wing ' + wing);
    b.orderMove([a], a.cx, 65, 0); b.step(0.05);
    if (a.meleeFiles) issues.push('the withdrawn regiment still follows its old melee files');
  }
  // Losing an outside file while the rear rank is incomplete must not exchange wings.
  for (const reversed of [false, true]) {
    const b = freshBattle(), r = b.addRegiment(0, 'spear', 0, 0, 0, { count: 37 });
    r.files = 10; r.rearFirst = reversed;
    const before = r.soldiers.map(s => b.slotPos(r,s.slot));
    r.meleeFiles = r.soldiers.slice();
    for (const lost of [0, 14]) b.kill(r.soldiers[lost]);
    const survivors = r.soldiers.filter(s => s.alive);
    if (new Set(survivors.map(s => s.slot)).size !== r.alive || survivors.some(s => s.slot < 0 || s.slot >= r.alive))
      issues.push('a casualty left a missing or duplicate file');
    if (r.soldiers.some((s,i) => s.alive && distance(before[i], b.slotPos(r,s.slot)) > 3 * r.T.spacing))
      issues.push('a casualty summoned a replacement from the opposite wing');
  }
  return issues;
}

export function contactSpacingChecks() {
  const issues = [], b = freshBattle();
  const line = b.addRegiment(0, 'spear', 7, -4, 0, { count: 40 });
  const foe = b.addRegiment(1, 'spear', 0, 0, Math.PI, { count: 40 });
  line.targetReg = line.metReg = foe;
  for (const s of foe.soldiers) Object.assign(s, b.slotPos(foe, s.slot));
  for (const shift of [0, 9]) {
    foe.soldiers.at(-1).z += shift;
    b.time += 0.05;
    line.attackFace = b.attackFront(line);
    if (!line.attackFace) return ['an overlapping line lost the contact face'];
    const middle = b.attackSlot(line, 0, { x: line.x, z: line.z });
    if (Math.abs(middle.x - line.x) > 0.05) issues.push('an enemy rear corner pulled the middle file across the front');
  }
  const clearance = range => {
    const scene = freshBattle(), pair = scene.addRegiment(0, 'sword', 0, 0, 0, { count: 2 }).soldiers;
    const enemy = scene.addRegiment(1, 'sword', 0, range, Math.PI, { count: 1 }).soldiers[0];
    Object.assign(enemy, { x: 0, z: range });
    pair.forEach((s,i) => Object.assign(s, { x: i * 0.5, z: 0, yaw: 0, target: enemy }));
    scene.buildGrid(); scene.separate();
    return pair[1].x - pair[0].x;
  };
  if (clearance(5) <= clearance(1.5) + 0.1) issues.push('foot soldiers chasing an opponent were already planted against a shove');
  const pursuit = freshBattle();
  const man = pursuit.addRegiment(0, 'sword', 0, 0, 0, { count: 1 }).soldiers[0];
  const opponent = pursuit.addRegiment(1, 'sword', 0, 5, Math.PI, { count: 1 }).soldiers[0];
  Object.assign(man, { x: 0, z: 0, target: opponent, searchCd: 1 });
  Object.assign(opponent, { x: 0, z: 5 });
  pursuit.spellFires.push({ x: 0, z: 1, r: 3 });
  pursuit.updateSoldier(man, 0.05);
  if (man.target || man.z >= 0) issues.push('a swordsman chasing through fire kept walking into it');
  Object.assign(man, { x: 0, z: 0, target: opponent, cd: 0 });
  opponent.z = man.reg.T.reach * 0.8;
  pursuit.updateSoldier(man, 0.05);
  if (man.struckAt !== pursuit.time || man.target !== opponent) issues.push('a swordsman already within reach abandoned his blow');
  return issues;
}

export function approachChecks() {
  const b = freshBattle(), issues = [];
  const horse = b.addRegiment(0, 'cav', 0, 24, Math.PI, { count: 8 });
  const spears = b.addRegiment(1, 'spear', 0, 0, 0, { count: 24 });
  for (const s of spears.soldiers) Object.assign(s, b.slotPos(spears, s.slot));
  const expect = (name, x, z, flank, braced) => {
    Object.assign(horse, { cx: x, cz: z });
    const a = b.meleeApproach(horse, spears);
    if (a?.flank !== flank || a.braced !== braced) issues.push(name);
  };
  expect('front of a spear line', 0, 24, 0, true);
  expect('side of a spear line', 40, 0, 1, false);
  expect('rear of a spear line', 0, -24, 2, false);
  spears.formation = 'square';
  expect('spears facing out behind the square', 0, -24, 0, true);
  spears.formation = 'line'; spears.unbracedUntil = b.time + 1;
  expect('spears disrupted by a spell', 0, 24, 0, false);
  spears.unbracedUntil = 0; spears.marchDress = {};
  for (const s of spears.soldiers) s.yaw = Math.PI;
  expect('a man still turning into his place', 0, 24, 2, false);
  const bows = b.addRegiment(0, 'archer', 0, 24, Math.PI, { count: 8 });
  if (b.meleeApproach(bows, spears) || b.meleeApproach(horse, bows)) issues.push('a ranged or friendly target produced a melee preview');
  for (const state of ['routing', 'unseen', 'truce']) {
    spears[state] = true;
    if (b.meleeApproach(horse, spears)) issues.push('preview on a ' + state + ' target');
    spears[state] = false;
  }
  if (horse.targetReg || horse.dest || spears.targetReg) issues.push('looking at an approach issued an order');
  return issues;
}

export function cavalryPass() {
  const issues = [], b = freshBattle(), f = RIDE_DRILL;
  for (const [side, list] of [[0,f.blue],[1,f.red]]) for (const [key,x,z,count] of list)
    b.addRegiment(side,key,x,side ? -z : z,side ? 0 : Math.PI,{ count });
  f.setUp(b);
  for (let i=0;i<260;i++) b.step(.05);
  const [horse, other, bows] = b.regs;
  if (horse.cz > -23 || !bows.soldiers.some(s => s.hp < bows.T.hp)) issues.push('The first company did not strike and pass');
  if (!other.braced || other.cz < -11) issues.push('The spear front failed to catch the other company');
  if (!other.soldiers.some(s => s.braceImpactAt != null) || !b.regs[3].soldiers.some(s => s.braceImpactAt != null) ||
      horse.soldiers.some(s => s.braceImpactAt != null) || b.events.filter(e => e.text.includes('caught the charge')).length !== 1)
    issues.push('A brace failed to show one contact on both sides or reported a false stop');
  b.orderAttack([horse],bows);
  if (horse.hold || horse.dest?.rideThrough || horse.targetReg !== bows) issues.push('An attack order kept the passing move');
  return issues;
}

export function villageRoll() {
  const {town,b,p}=village(), issues=[];
  const smith=town.villagers[0], population=town.population;
  const stock=()=>town.kitHave(town.kitPool([p.rack]),'spears'), before=stock();
  if(!smith.record.output.spears) issues.push('Finished work was missing from a personal history');
  const formed=town.raise('spear',p.rack);
  if(!formed.ok) return [formed.reason];
  const r=formed.reg, men=r.soldiers.map(s=>s.villager), survivor=men[0], casualty=men.at(-1);
  if(town.population!==population || town.underArms!==men.length || before-stock()!==men.length ||
      men.some(v=>v.job || v.musterJob || !v.record.service.length)) issues.push('History changed the automatic muster or reserved a job');
  const victim=b.addRegiment(1,'bandit',10,20,0,{count:2});
  const leader=b.addRider(1,{name:'Edric',alive:true,level:1},'command',victim);
  b.hurt(leader,1e5,r,null,null,r.soldiers[0]);
  if(survivor.record.kills!==1 || survivor.record.service[0].deeds?.[0]?.name!=='Edric') issues.push('The slayer lost credit for the enemy captain');
  b.kill(casualty.soldier); town.fell(casualty); town.disband(r);
  if(survivor.soldier || survivor.job || survivor.state!=='idle' || survivor.record.service[0].home==null || stock()!==before-1 ||
      !casualty.record.fallen || !p.roll.has(casualty.slot)) issues.push('A survivor was bound to a trade, or service and losses were miscounted');
  const beforeHistory=survivor.record;
  town.findWork(survivor);
  if(survivor.record!==beforeHistory) issues.push('A change of work erased service history');
  const second=town.raise('spear',p.rack);
  if(!second.ok || survivor.record.service.length!==2 || survivor.record.service[0].deeds?.[0]?.name!=='Edric')
    issues.push('A second automatic muster erased the first tour or its deed');
  return issues;
}

export function villagerCard() {
  const hud = Object.create(TownHud.prototype);
  hud.town = {};
  hud.infoEl = document.createElement('aside');
  const record = { output: { spears: 1 }, loads: 2, kills: 1, service: [
    { raised: 0, unit: 'Spearmen', home: 60, deeds: [{ at: 40, name: 'Edric' }] },
    { raised: 90, unit: 'Archers', home: 150 },
  ] };
  const person = { slot: 0, state: 'idle', record };
  hud.updateInfo(null, [], person);
  const work = hud.infoEl.querySelector('[data-f="workHistory"]');
  const service = hud.infoEl.querySelector('[data-f="serviceHistory"]');
  if (!work?.textContent.includes('1 spear') || !work.textContent.includes('2 loads delivered') ||
      !service?.textContent.includes('Joined archers') || !service.textContent.includes('2 musters · 1 kill') ||
      !service.querySelector('details')?.textContent.includes('Brought down Edric') ||
      !service.textContent.includes('Returned to village life')) return ['The selected person is missing part of their history'];
  service.querySelector('details').open = true;
  record.loads++;
  hud.updateInfo(null, [], person);
  if (!work.textContent.includes('3 loads delivered') || !service.querySelector('details').open)
    return ['The card lost its place or failed to update as the villager worked'];
  hud.updateInfo(null, [], { slot: 1, state: 'idle' });
  return hud.infoEl.querySelector('[data-f="workHistory"],[data-f="serviceHistory"]') ? ['History followed the selection to another person'] : [];
}

export function householdStores() {
  const {town,p}=village(), issues=[], pool=()=>town.kitPool([p.rack]), have=g=>town.kitHave(pool(),g);
  const before=town.atWork, gold=town.purse.gold, equipment=Object.keys(guardKit('mail',30,'knight'));
  const stocks=Object.fromEntries(equipment.map(g=>[g,have(g)]));
  const hired=town.hire('household','mail','knight'); if(!hired.ok) return [hired.reason];
  const r=hired.reg, original=r.soldiers.slice();
  if(!r.T.mounted || r.T.key!=='household' || town.atWork!==before || gold-town.purse.gold!==TYPES.household.gold*30 || equipment.some(g=>stocks[g]-have(g)!==30)) issues.push('Hiring lances lost people, kit or household identity');
  const start=town.purse.gold; p.payroll(60);
  if(Math.abs(start-town.purse.gold-p.wage())>1e-6 || !p.wage()) issues.push('The guard drew the wrong pay');
  for (const arm of ['archer','spear','sword','knight']) {
    if(!town.issueGuard(r,arm,'mail').ok || r.guardWeapon!==arm || original.some((s,i)=>s!==r.soldiers[i])) issues.push('An exchange replaced soldiers or failed to issue '+arm);
    if(arm==='archer' && (!r.T.range || r.shield || r.ammo<=0)) issues.push('The bowmen could not shoot or still carried shields');
    if(arm==='spear' && !r.T.braces) issues.push('The spears could not brace');
  }
  if(equipment.some(g=>stocks[g]-have(g)!==30) || town.atWork!==before) issues.push('Exchanging a full circuit duplicated equipment or workers');
  const bows=have('bows'); town.takeKit([p.rack],{bows});
  const round=town.purse.gold;
  if(town.issueGuard(r,'archer','mail').ok || r.guardWeapon!=='knight' || town.purse.gold!==round || equipment.some(g=>stocks[g]-have(g)!==30)) issues.push('An unaffordable kit changed the guard');
  return issues;
}
