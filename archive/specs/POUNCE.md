# Spec: a realm too wide to be safe (houses that pounce, and that you can see coming)

Fable, 2026-11-28. Approved by the creator, who asked during the playtest: "I have all my troops on one edge of my lands attacking Dunmore, the other side is undefended next to House Varn, are they looking at that…? how opportunistic are they?" Source: IDEAS 2.2.

## Why

Today a house decides on war every 4 to 8 minutes, counts only the men standing inside each place, and picks raid targets at random. Being strongest overall makes you safe everywhere. The creator loves slow marches because they make commitment costly; this makes that cost bite: you can win anywhere, but not everywhere at once.

## Rules

1. **A place's strength, as a neighbour reckons it,** is its own defence (`w.defence(p)`) plus the field armies of its lord near enough to relieve it in time. One function, `reckoned(w, p, bySide)`: an army of the owner counts in full if it could reach the place within the relief time by the march pace (`march.js`), tapering to nothing at twice that, and not at all if it is pinned in a siege or a fight. Used wherever a house weighs a target: `preyScore`, `oddsAt`, `choosePlan`, raid sizing, and the "prey" term in `chooseStance`.
2. **Houses think again when an opening appears.** When a lord's main field strength (a third or more of it) leaves relief range of border places, each neighbour that could act (at war with him, or arming, or a raider, hothead or schemer by temper) has its war clock cut to about a minute, once per opening, with a rest before the next.
3. **The look before the blow.** Before a house declares on, or sends a raid or host at, a place opened this way, it spends a short time **eyeing** it: outriders near the place.
   - The owner is warned if he can see it: a Needs you line and a marker at the place ("Varn's outriders are counting the men at Stowe"), with the marshal's counsel on the Realm screen.
   - Lead time by what watches the place: a watchtower or a scout gives the longest warning, a garrison a shorter one, an empty place the shortest (all in one table, `POUNCE`).
   - **The opening can be closed:** bring an army back within range, raise or muster men there (the per-place ban from the Muster), finish a wall, or pay the house off. If the reckoning no longer favours the blow when the look ends, the house stands down, and the owner is told ("Varn's riders have turned for home").
4. **Raids go for the weak place:** a raid's mark is chosen by lowest reckoned strength weighted by worth, not at random (`sendRaid`, `warRaids`).
5. **The same for everyone, the player included.** A house that marches its host away opens its own border to its other neighbours by this same rule. When the player has sight of a neighbour's emptied border (a watchtower, a scout, an army nearby), the marshal says so once: "Dunmore's host has marched north: Redley lies thin."
6. **Temper sets the appetite, not the rule:** the odds lines (`ODDS.line`) stay; a turtler or builder still wants a clear edge even at an opening.
7. No change to truces, tribute peace, protection or the opening grace period.

## The dial

All numbers in one exported table `POUNCE` (relief time, the taper, the share of field strength that counts as "the host has left", the clock cut, the eyeing times by watcher, the rest between openings). The creator wants it sharp with a clear warning. Provide the table's "gentle" and "sharp" settings and make the campaign's Rivals option (Gentle, Normal, Fierce) pick among them.

## Checks (a "Pounce" group)

1. `reckoned` counts an army in range in full, half at one and a half times the range, none beyond twice, none while pinned.
2. Marching the player's host out of range of a border place cuts the bordering houses' clocks once; marching back closes it.
3. A blow at an opened place is always preceded by the eyeing time; the warning shows when the place is watched; closing the opening during the look makes the house stand down and say so.
4. A raid picks the weakest-by-worth mark.
5. A house that empties its border is eyed by its other neighbours by the same code; the player is told when he has sight.

## Done means

Played on the Count and Duke test worlds on a real screen: march the host away from a border beside an arming house and see the warning, then (a) come back in time and see them stand down, (b) call that village's ban and see the same, (c) do nothing and take the blow. Watch one house pounce on another through `window.game`. Run the house sim (`tools/housesim/`, if it has landed) or a passive campaign on two seeds to minute 80 and report wars declared and places changing hands against before, so we know it hasn't turned the realm into chaos. Screenshots of the warning and the stand-down. `checks()` 0 fails on lord, count, duke and king. DESIGN_NOTES "A realm too wide to be safe" with the table. Say plainly what was not seen.
