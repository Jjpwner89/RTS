import { personOf } from './world/people.js';
import { SKILLS, levelOf } from './world/lordt.js';
import { canPrepare, trainHero, grantHero, fullStanding } from './world/herotraining.js';
import { HONOURS, open, pointsLeft, sheetLines, spendHonour } from './world/honours.js';
import { learnable, learnSpell, owed } from './world/spellbook.js';
import { SPELLS } from './spells.js';
import { spellTip } from './spellpage.js';
import { honourFigures } from './honoursheet.js';
import { attr, ico } from './ui/kit.js';

const roles = { lord: 'Lord', captain: 'Captain', wizard: 'Wizard' };
const icons = { lord: 'crown', captain: 'swords', wizard: 'academy' };
let dialog;
const button = (label, action, disabled = false) => `<button type="button" class="btn sm" data-act="${action}" ${disabled ? 'disabled' : ''}>${attr(label)}</button>`;

function choices(label, list, action, enabled) {
  if (!list.length) return '';
  return `<div class="hero-pick"><select aria-label="${label}">${list.map(([k, name, why]) => `<option value="${k}" data-detail="${attr(why)}">${attr(name)}</option>`).join('')}</select>
    ${button(label, action, !enabled)}<small>${attr(list[0][2])}</small></div>`;
}

function card(w, role) {
  const q = w.options.q, p = personOf(w, q.party[role]), train = q.training[role], ready = canPrepare(w, role);
  const land = w.byId[q.lands[role]], level = p.magic?.level ?? p.level ?? 1;
  const skillInfo = { command: 'Stronger leadership and a General point.', stewardship: 'More tax income and a Steward point.',
    diplomacy: 'Improves your dealings with other houses.', prowess: 'Your lord strikes harder in person.' };
  const ranks = (role === 'lord' ? SKILLS : []).filter(k => levelOf(p.skills[k]) < 5).map(k => [k, `${k[0].toUpperCase() + k.slice(1)} · ${levelOf(p.skills[k])} → ${levelOf(p.skills[k]) + 1}`, skillInfo[k]]);
  const available = p.kind === 'mage' ? [] : HONOURS.filter(h => sheetLines(w, p).includes(h.grp) && open(p, h.key) && pointsLeft(w, p, h.grp) > 0);
  const spells = p.magic && owed(p) ? learnable(p) : [];
  const honours = p.kind === 'captain' ? pointsLeft(w, p, 'captain') : pointsLeft(w, p, 'general') + pointsLeft(w, p, 'steward');
  const known = [...(p.upgrades || []).map(k => HONOURS.find(h => h.key === k)?.name), ...(p.magic?.spells || []).map(k => SPELLS[k]?.name)].filter(Boolean);
  return `<article data-role="${role}"><h3>${ico(icons[role])}${roles[role]}</h3><strong>${attr(p.name)}</strong>
    <p class="sub">${role === 'lord' ? SKILLS.map(k => `${k} ${levelOf(p.skills[k])}`).join(' · ') : `Level ${level} · ${p.kind === 'vassal' ? 'Landed vassal' : role === 'wizard' ? 'Wizard school' : 'Company commander'}`}</p>
    <h4>${train} training point${train === 1 ? '' : 's'}</h4>
    ${role === 'lord' ? choices('Raise skill', ranks, 'skill', ready && train > 0) : button(fullStanding(w, p) ? 'Full vassal standing' : `Train to level ${level + 1}`, 'level', !ready || !train || fullStanding(w, p))}
    ${available.length ? `<h4>${honours} honour point${honours === 1 ? '' : 's'}</h4>` : ''}
    ${choices('Take honour', available.map(h => [h.key, h.name, honourFigures(h)]), 'honour', ready)}
    ${spells.length ? `<h4>${owed(p)} spell${owed(p) === 1 ? '' : 's'} to choose</h4>` : ''}
    ${choices('Learn spell', spells.map(k => [k, SPELLS[k].name, spellTip(p, k)]), 'spell', ready)}
    ${known.length ? `<p class="hero-known"><b>Learned</b> ${attr(known.join(', '))}</p>` : ''}
    ${land ? `<div class="hero-land">${p.kind === 'vassal' ? `Holds ${attr(w.pois.find(v => v.vassal === p.id)?.name || 'land')} under your lord.` :
      `${button(`Grant ${land.name}`, 'grant', !ready || !w.knightable().includes(p) || !w.canGrant(land).ok)}<small>Optional from level 3. ${role === 'wizard' ? 'Rides as a mounted wizard and keeps all spells.' : 'Keeps learned honours and opens the General and Steward lines.'}</small>`}</div>` : ''}
    ${!ready ? '<p class="sub">Training requires this hero at peace in Ashford.</p>' : ''}</article>`;
}

export function prepareHeroes(w, save) {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'hero-preparation';
    dialog.className = 'kit panel';
    dialog.setAttribute('aria-labelledby', 'hero-prep-title');
    document.body.appendChild(dialog);
  }
  const draw = () => { dialog.innerHTML = `<header><div><h2 id="hero-prep-title">Prepare your heroes</h2><p>Spend a training point to raise a skill or level. Choose the honours and spells it unlocks.</p></div>${button('Back to town', 'close')}</header>
    <div class="hero-cards">${Object.keys(roles).map(role => card(w, role)).join('')}</div>`; };
  dialog.onchange = e => { const option = e.target.selectedOptions?.[0]; if (option) e.target.closest('.hero-pick').querySelector('small').textContent = option.dataset.detail; };
  dialog.onclick = e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const action = btn.dataset.act;
    if (action === 'close') return dialog.close();
    const role = btn.closest('[data-role]').dataset.role, p = personOf(w, w.options.q.party[role]);
    const k = btn.closest('.hero-pick')?.querySelector('select').value;
    if (!canPrepare(w, role)) return draw();
    const changed = action === 'grant' ? grantHero(w, role) : action === 'honour' ? spendHonour(w, p, k)
      : action === 'spell' ? learnSpell(w, p.pid, k).ok : trainHero(w, role, k);
    if (changed) save();
    draw();
  };
  draw();
  dialog.showModal();
}
