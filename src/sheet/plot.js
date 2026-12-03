// The plot card (the mock-ups' Plot): the two plots against one lord, side by side with their chance and time, the price
// of being found out, and Begin; under way, the clock and a way to let it drop. Mixed into RealmScreen. The rules are
// world/plots.js; nothing here decides anything.
import { personOf, heirOf, lordOf, firstName } from '../world/people.js';
import { PLOT_T, plotChoices, plotOf, houseOf, startPlot, dropPlot } from '../world/plots.js';
import { holdingsOf } from '../world/vassals.js';
import { ico, esc, btn, tag, minutes, clock } from './parts.js';

const MARK = { accuse: 'chronicle', kill: 'swords' };
const him = p => (p.sex === 'f' ? 'her' : 'him');
const He = p => (p.sex === 'f' ? 'She' : 'He');
const His = p => (p.sex === 'f' ? 'Her' : 'His');

export const plotCardPart = {
  // What each plot would do to them, in a line.
  plotWords(p, kind) {
    const w = this.w;
    if (kind === 'accuse') return `${He(p)} is taken and held at your seat`;
    const h = houseOf(w, p);
    if (h !== null) { const heir = heirOf(w, h); return heir ? `${His(p)} heir, ${firstName(heir.name)}, follows ${him(p)}` : 'Another of the blood follows'; }
    const held = holdingsOf(w, p).map(q => q.name);
    return held.length ? `${held.join(', ')} ${held.length > 1 ? 'pass' : 'passes'} to ${His(p).toLowerCase()} kin, or back to you` : 'No place passes with it';
  },

  // The card, or '' when there is nothing to plot against them.
  plotCard(pid) {
    const w = this.w, p = personOf(w, pid), choices = p?.alive ? plotChoices(w, 0, p) : [];
    const now = plotOf(w), here = now && now.target === p;
    if (!choices.length && !here) return '';
    const pick = choices.find(c => c.kind === (here ? now.kind : this.plotKind)) || choices.find(c => c.ok) || choices[0];
    const nodes = choices.map(c => `<button class="node${c === pick ? ' next' : ''}${here && c !== pick ? ' shut' : ''}" data-act="plot:pick:${c.kind}">
        <span class="nhead">${ico(MARK[c.kind])}<b>${c.kind === 'kill' ? `Have ${him(p)} killed` : `Accuse ${him(p)}`}</b></span>
        <small>${esc(this.plotWords(p, c.kind))}</small>
        <span class="odds"><b>${Math.round((here && c === pick ? now.chance : c.chance) * 100)}%</b><small>to work<br>${minutes(c.time)}</small></span></button>`).join('');
    const rise = houseOf(w, p) !== null ? `${p.sex === 'f' ? 'Her' : 'His'} house may go to war on you` : `${He(p)} may rise against you with ${p.sex === 'f' ? 'her' : 'his'} places`;
    const price = `${tag(`Found out: every lord ${PLOT_T.found}`, 'neg', `A plot that does not work is found out. ${p.name} holds ${PLOT_T.foundTarget} more.`)} ${tag(`${He(p)} may rise`, 'neg', rise)}`;
    const other = now && !here ? `You have a plot under way against ${now.target?.name}` : '';
    const go = here
      ? `<b class="when" title="When it comes to a head">${clock(now.left)}</b>${btn('plot:drop', 'Let it drop', { tip: 'Nobody will ever know' })}`
      : btn('plot:begin', 'Begin', { on: !pick?.why, why: other || pick?.why || '' });
    return `<div class="phead"><h4>Plot against ${esc(p.name)}</h4>${btn('plot:close', 'Back')}</div><div class="plots">${nodes}</div><div class="price">${price}<span class="grow"></span>${go}</div>`;
  },

  // data-act="plot:..." from the sheet. true: handled.
  plotAct(what, arg) {
    const w = this.w;
    if (what === 'open') { this.plot = +arg; this.plotKind = null; this.menu = this.confirm = null; }
    else if (what === 'close') this.plot = null;
    else if (what === 'pick') this.plotKind = arg;
    else if (what === 'begin') {
      const p = personOf(w, this.plot), choices = p ? plotChoices(w, 0, p) : [];
      const pick = choices.find(c => c.kind === this.plotKind) || choices.find(c => c.ok) || choices[0];
      if (!pick || !lordOf(w, 0)) this.refuse('There is no plot to lay.');
      else this.say(startPlot(w, 0, pick.kind, this.plot));
    } else if (what === 'drop') this.say(dropPlot(w));
    return true;
  },
};
