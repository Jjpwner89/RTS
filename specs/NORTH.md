# Spec: the north as a host you can see

Fable, 2026-11-28. Approved by the creator. Source: IDEAS 2.7; the late-game scout's report (`scout-late-report-2026-11-28.md`).

## Why

On the King test world, 8,641 northerners marched in loops between their own places while the Gate of Kolnes stood guarded by 6 men. Their hosts never reached the player's heartland; the player's 600-man levy met 26 men. Waves grow with the player's strength (a hidden rubber band, which the creator has ruled out: "a ramp without rubber bands"). Half the session went on assembling and walking, and nothing on screen says how the north is beaten.

The goal: **Part 2 is a run of visible walls. Each wave is one named host on a road you can see, marching on a place you can name, with time to choose how to meet it. The schedule rises by itself, and what you destroy weakens what comes next.**

## Rules

1. **One named host per wave.** Each wave musters at the Gate (or at a standing war camp), under a named jarl with a captain's record (`captains.js`), and marches as ONE army down a drawn road to ONE named target. No shuffling of garrisons between northern places: remove the invader's muster-chasing (`rivals.js` ~448-458 sends every place's surplus to a muster that keeps moving).
2. **Announced with a countdown.** When a wave begins to muster: a herald, a Needs you line and the Part 2 goal line all say who, about how many, the target and when ("The host of Jarl Hrolf, about 850, marches on Sedgeley in 4 minutes"). The road it will take is drawn on the map while it musters and marches.
3. **A fixed, rising schedule.** Wave sizes and gaps come from one exported table (`NORTH_WAVES`), by wave number only, never by the player's strength, places or gold. A first setting: the first wave 3 minutes after the wall falls at about 400 men, then one every 7 to 8 minutes growing by about 40% each, levelling off where one field stays within what the battle view carries (keep any single battle under about 2,400 men in all; a wave beyond that comes as two hosts on two roads at once). Tune it on the King test world so a player who musters well can hold the first three waves and must take camps to survive the later ones.
4. **War camps feed the waves.** Each standing war camp adds a visible share to the next wave ("3 camps stand: +300") and is where part of it musters. Taking a camp removes its share for good and shortens the host's reach. The goal line counts camps standing.
5. **The Gate keeps a real guard,** never less than a strong garrison by the table, and holds the reserve. Taking every war camp and then the Gate ends the invasion (the existing win rule: no northern place or army left).
6. **Targets by a rule the player can read.** A wave goes for the nearest strong prize on the road toward Kingsbridge that the previous wave did not take, then onward: the frontier first, the heartland later. It says its target and keeps it unless the place falls first. A host that takes its target garrisons it and stops; the next wave starts from there.
7. **Between waves,** small raiding bands as now (the winter raids), sized by the table too.
8. **Sworn houses fight in your host.** Calling a sworn house to war no longer sends 40 to 80 of its men alone against a camp. Its men come as a row on the Muster sheet (`src/world/muster.js`, `src/mustersheet.js`) and march in your host under their own banner, with the existing cooling of their opinion per call.
9. **The north is heard before the crown.** From Count: the refugees event names the north. At Duke, once: a winter warband of 150 to 250 comes over the wall against the northernmost place of the realm (whoever holds it), announced. Mending the old wall (works.js) can be bought before the crowning at a place just south of a breach-to-be; a mended stretch makes the first waves go round.
10. **The same rules as everyone:** northern hosts eat, are slowed by winter and by rivers, and can be starved or caught on the road. They cannot be bargained with.

## What the player sees

- The Part 2 goal line (the late-game fixes added Part 2 goals; extend them): "Wave 3: Jarl Hrolf, about 850, on Sedgeley in 4:10. War camps: 3 of 5 standing."
- The road drawn; the host's banner large on the map; its jarl named in heralds and the chronicle.
- The Realm screen's strength comparison against Norrhold (already added) shows the next wave and the camps.

## Checks (a "The north" group)

1. Never more than one northern host per wave on the march (two when the table splits a wave); no northern column moves between two northern places except a wave to its muster.
2. Wave size depends only on the wave number and the camps standing: doubling the player's strength changes nothing.
3. Every wave is announced with target and time before it marches, and the goal line agrees with the world.
4. The Gate's garrison never falls below its floor while Norrhold lives.
5. A sworn house's call adds its men to the player's host and sends no army of its own.
6. Taking every camp and the Gate wins.

## Done means

Played on the King test world on a real screen for 40 minutes of game time: the first three waves met (one in the field by hand, one at a wall, one auto-resolved), a camp taken and the next wave seen to shrink, a sworn house marching in the host, and the Gate assaulted. Report each wave's size, target, where it was met and how it went, and whether a player who does nothing loses (they should, in time). Screenshots of the goal line, the drawn road and a wave on the march. `checks()` 0 fails on lord, count, duke and king. DESIGN_NOTES "The north as a host you can see" with the table. Say plainly what was not seen.
