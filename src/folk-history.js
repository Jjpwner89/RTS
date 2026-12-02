import { GOODS } from './economy.js';
import { attr } from './ui/kit.js';

const quantity = n => String(Math.round(n * 10) / 10);
const singular = { spears: 'spear', swords: 'sword', shields: 'shield', bows: 'bow', lances: 'lance', arrows: 'arrow', horses: 'horse', planks: 'plank' };
const counted = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
export const goodsText = goods => Object.entries(goods).filter(([, n]) => n > 0)
  .map(([g, n]) => quantity(n) + ' ' + ((n === 1 && singular[g]) || GOODS[g].name.toLowerCase())).join(' · ');
const timeOf = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

export function workHistory(record) {
  const parts = [];
  const goods = goodsText(record.output);
  if (goods) parts.push(goods);
  if (record.loads) parts.push(counted(record.loads, 'load') + ' delivered');
  return parts.join('<br>') || 'No completed work yet';
}

export function serviceHistory(record, slot) {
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
  return text + '<div class="sub">' + counted(tours.length, 'muster') + ' · ' + counted(record.kills, 'kill') + '</div>';
}
