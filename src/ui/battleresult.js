// How a battle went, on one card (the approved mock-up): the outcome first, then what it cost and what it won.
// The game's own screen pieces; the campaign's facts come from ui/battlecampaign.js. One at a time.
import { ico } from '../icons.js';
import { VET_RANKS } from '../battle.js';
import { attr, figure } from './kit.js';
import { style } from './style.js';

style('kit.css');
style('battle.css');

const men = n => Math.max(0, n);
const portrait = face => `<span class="portrait"><span class="face">${face}</span></span>`;

// The two sides and your regiments, from the battle itself. `faces`: what each portrait holds (html).
export function menOf(battle, faces) {
  const of = side => battle.regs.filter(r => r.side === side && !r.T.person);
  const sum = (list, f) => list.reduce((n, r) => n + f(r), 0);
  const sides = [0, 1].map(s => {
    const list = of(s), left = sum(list, r => men(r.alive)), all = sum(list, r => r.initial);
    return { face: faces[s], words: `${s ? 'They' : 'You'} lost ${all - left} of ${all}`, left };
  });
  const vets = new Map(battle.veterans(0).map(v => [v.reg, v]));
  const rows = of(0).map(r => {
    const v = vets.get(r), left = men(r.alive);
    const note = !left ? '' : v?.promoted ? `now ${v.rank >= 3 ? 'veterans' : VET_RANKS[v.rank].toLowerCase()}` : '';
    return { name: r.name, left, of: r.initial, note };
  });
  return { sides, rows };
}

export const closeResult = () => document.getElementById('battleresult')?.remove();

// `taken`, `fallen`: [{ face, tip }]. `won`: { gold, goods: [[icon, n, word]] }.
export function resultCard({ title, sides, rows, taken = [], fallen = [], won = null, said = '', button = 'Go on', go }) {
  closeResult();
  const side = (s, flip) => `<div class="side${flip ? ' s1' : ''}">${portrait(s.face)}<div><div class="sub">${attr(s.words)}</div><b>${figure(s.left)}</b></div></div>`;
  const share = Math.round(100 * sides[0].left / Math.max(1, sides[0].left + sides[1].left));
  const row = r => `<div class="loss"><b>${attr(r.name)}</b><div class="track"><i style="width:${Math.round(100 * r.left / Math.max(1, r.of))}%"></i></div><span class="of">${r.left} <small>of ${r.of}</small></span><span class="tag${r.note ? ' pos' : ' none'}">${attr(r.note || '-')}</span></div>`;
  const faces = (label, list) => (list.length ? `<div><small class="sub">${label}</small><div class="faces">${list.map(f => `<span class="mini" title="${attr(f.tip)}">${f.face}</span>`).join('')}</div></div>` : '');
  const spoils = won && (won.gold > 0 || won.goods.length)
    ? `<div><small class="sub">Won</small><div class="spoils">${won.gold > 0 ? `<span class="num" title="Gold">${ico('gold')}<b>+${figure(won.gold)}</b></span>` : ''}${won.goods.map(([icon, n, word]) => `<span class="good" title="${attr(word)}">${ico(icon)}${figure(n)}</span>`).join('')}</div></div>` : '';
  const card = Object.assign(document.createElement('div'), { id: 'battleresult', className: 'panel modal open' });
  card.setAttribute('role', 'dialog');
  card.innerHTML = `<h4 class="title">${attr(title)}</h4>
    <div class="sides">${side(sides[0])}<div class="tug"><i style="width:${share}%"></i><span></span></div>${side(sides[1], true)}</div>
    <h4 class="men">Your men</h4><div class="losses">${rows.map(row).join('')}</div>${said ? `<p class="said">${attr(said)}</p>` : ''}
    <div class="foot">${faces('Taken', taken)}${faces('Fallen', fallen)}${spoils}<span class="gap"></span><button type="button" class="btn on go">${attr(button)}</button></div>`;
  document.body.append(card);
  const btn = card.querySelector('.go');
  btn.onclick = () => { closeResult(); go(); };
  return card;
}
