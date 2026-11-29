// The homecoming (specs/DELIGHT.md 2). Men who have won a field battle or taken a place carry `glory`, the
// time of it (economy.js marks), until they bring it home or are beaten. When they march into a village of
// yours that was yours before that (not the place they have just taken), it turns out: for a few seconds the
// villagers who can be spared line the road, the bells ring once, and the mood is lifted a while. Once per
// army per march, and nothing to click.

// secs: the walk out and about fifteen seconds lining the road; near: how far from the keep the head of the column
// is when the village turns out; wait: it turns out by then whatever the column does.
export const HOMECOMING = { secs: 20, lift: 6, lasts: 300, near: 85, wait: 150 };

export const triumph = (units, at) => { for (const u of units || []) u.glory ||= at; };
export const beaten = units => { for (const u of units || []) delete u.glory; };

// `units` have just come into p's village as the regiments `regs`, by the road at `angle`.
export function comeHome(w, p, units, regs, angle) {
  const t = p.town;
  if (p.owner !== 0 || !t || t.hostile) return false;
  const home = x => x.glory && (p.since ?? -1) < x.glory;
  if (!units.some(home)) return false;
  beaten([...units, ...regs].filter(home));   // (brought home: once a march)
  if (t.underAttack || t.revolt || t.homecoming || t.time < (t.homecomingUntil || 0)) return false;
  // The column comes in from the edge of the map: the village turns out as its head draws near (economy.js welcomeStep).
  const back = w.folkBack?.(p, units);   // one remembered man of them, if one is of this village (folk.js)
  t.homecoming = { angle, regs, by: t.time + HOMECOMING.wait, go() {
    t.homecomingUntil = t.time + HOMECOMING.secs;
    t.menHomeUntil = t.time + HOMECOMING.lasts;
    t.lineTheRoad(angle, regs, HOMECOMING.secs);
    w.hooks.sound?.('bells');   // audio (once, within the chime limits)
    w.log(`${p.name} turns out: the men are home.${back ? ` ${back}` : ''}`);
  } };
  return true;
}
