// What stands on the cards that open over the campaign, as HTML (the approved mock-ups, tools/mockups/screens.html:
// meet, offer, rank, first, succession, end). campaign.js puts the card up (#prompt, #result), works out what is true
// and does what the buttons say; the look is ui/kit.css, under .crd.
import { ico, attr, num, also } from './kit.js';

// A lord's face in the painted frame. `face`: what world/realm.js faceOf gives (an <img>, or initials).
export const portrait = (face, cls = '', title = '') => `<div class="portrait ${cls}"${title ? ` title="${attr(title)}"` : ''}><span class="face">${face}</span></div>`;

const tags = list => (list.length ? `<div class="tags">${list.map(t => `<span class="tag ${t.tone || ''}"${t.tip ? ` title="${attr(t.tip)}"` : ''}>${t.text}</span>`).join('')}</div>` : '');

// ---- two armies meet ----

const side = (s, flip) => `<div class="side${flip ? ' flip' : ''}">${portrait(s.face, 'sm')}<div><div class="sub">${attr(s.name)}</div><b>${s.men}</b></div></div>`;

// left/right: { face, name, men }; share: your part of the men, 0 to 1; here/there: what is true of each side, short;
// word: how it is likely to go, tone pos | amb | neg, tip: the figures; notes: [{ text, tip, bad }] under it.
export const meetBody = ({ left, right, share, here, there, word, tone, tip, notes }) =>
  `<div class="sides">${side(left)}<div class="tug"><i style="width:${Math.round(share * 100)}%"></i><span></span></div>${side(right, true)}</div>`
  + `<div class="odds"><span class="sub">${here.join(' · ')}</span><b class="${tone}" title="${attr(tip)}">${word}</b><span class="sub">${there.join(' · ')}</span></div>`
  + notes.map(n => `<p class="note${n.bad ? ' bad' : ''}"${n.tip ? ` title="${attr(n.tip)}"` : ''}>${n.text}</p>`).join('');

// ---- an offer, or a choice another lord puts to you ----

// pair: [{ face, name, title }] the two it concerns (a match); marks: [{ text, tone, tip }] what it would change.
export const offerBody = ({ pair = null, marks = [] }) => (pair || marks.length ? `<div class="concerns">${pair ? pair.map(p =>
  `<div class="one" title="${attr(p.title)}"><span class="face-sm">${p.face}</span><small class="sub">${attr(p.name)}</small></div>`).join('<b class="and">and</b>') : ''}${tags(marks)}</div>` : '');

// ---- the ceremonies ----

export const crownMark = () => Object.assign(document.createElement('div'), { className: 'mark', innerHTML: ico('crown') });

// A rank gained: what it opens, over the charters (which are the card's buttons).
export const rankBody = (opens, choose) => tags(opens.map(text => ({ text, tone: 'pos' }))) + (choose ? '<h4>Choose a charter</h4>' : '');

// Your lord dies: who he was, who follows, what it changes. dead: { face, line }; heir: { face, name, tip, skills:
// [{ icon, word, n }] }.
export const successionBody = ({ dead, heir, marks }) =>
  `<div class="heirs"><div class="gone">${portrait(dead.face, 'big')}<small class="sub">${attr(dead.line)}</small></div>`
  + `<div>${portrait(heir.face, 'big', heir.tip)}<b>${attr(heir.name)}</b><div class="skills">${heir.skills.map(s =>
    `<span title="${attr(s.word)}">${ico(s.icon)}<b>${s.n}</b><small>${s.word}</small></span>`).join('')}</div></div></div>`
  + tags(marks);

// The end of a campaign: its figures. stats: [{ icon, value, rest, word }].
export const endBody = stats => `<div class="stats">${stats.map(s => num(s.icon, s.value, s.rest !== undefined ? also(s.rest) : '', s.word)).join('')}</div>`;
