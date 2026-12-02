# Parked features

Ideas the creator has set aside, not cut. Nothing here gets built without the creator's go. When one is taken up, move it to ROADMAP.md or DESIGN_NOTES.md and strike it here. When one is dropped for good, delete it.

First look: after the creator's playtest of the march C, seasons and merc ladder build (late November 2026).

## Seasons

### Campaigning season for the houses
Parked 2026-11-23. The creator: "i don't really like campaigning season at the moment, let's park that in favor of the simplified seasons... keep possible for later."
- **The idea:** houses read the calendar as a player would.
  - Their war choice (`stanceScore`, rivals.js) gets a season term: spring +0.2, summer +0.5, autumn 0, winter −0.6.
  - New great hosts muster in spring and summer unless threatened; a plan already under way finishes.
  - Norhold does the reverse: its winter raids as now, plus −0.4 in summer.
  - Bandit camps get +0.3 to raid in autumn, when the barns are full.
- **Why it might come back:** wars get a rhythm. Summer is when trouble comes, and winter is a breather to build in.
- **What it would need:** a herald that warns of the campaigning season (spring and summer lines were drafted and then softened when this was parked). The full spec is in the seasons plan, section 3 (orchestrator notes, 2026-11-23).

## Army

### Choosing the household guard's weapons
Parked 2026-11-30. The creator: "I kind of want to go change their weapons, but it seems like they're built to have swords for now... household guard use swords, and it's the highest quality melee weapon anyway... but with an understanding that I think we'll want to add in customization."
- **The idea:** on the guard's card, pick what they carry (spears, bows, lances and a horse) as you already pick their armour, paid from your own racks.
- **Practice version, 2 December 2026.** The Village roll lets a fresh household company exchange swords, spears, bows or mounted lances and its armour against the real racks. Campaign-wide issuing and carrying those choices between settlements still await playtest feedback.

### Calling up more regiments while mustering
Parked 2026-11-30, the creator's thought while looking at the muster mock-up: from the muster, call up further regiments from the village rather than only the ones already standing.

## Economy

### Chained hauls
Parked 2026-11-22. The creator preferred carts first: "chained hauls might get like confusing".
- **The idea:** a hauler drops goods at a halfway store, and another carries them on, so far-flung villages move goods faster.
- **What was built instead:** storehouse carts carry two crates and move 15% faster.

## Platform

### Touch controls
Parked 2026-11-23 for V1, since the creator's sister plays on a laptop. The game has no touch handlers, so phones and tablets can't play. The March buttons on place cards mean a trackpad never needs right-click.

## Later, with an API key

### A Claude director
Parked since the first design notes. Now and then, Claude reads a simple summary of the game and turns a few dials: a rival's mood, an event, an invasion's timing. Build the game so its state can be summarised and those dials exist.

## For V2 "Heroes"

### Villagers with names
Parked 2026-11-28 by the creator, for V2 when characters come into the game: "a quick pop-up when you select a villager that gives a name, and some random details about them… this would be a bigger change so should be parked until we do v2 and add characters".
- **The idea:** click a villager and a small card names them and gives a few details: their trade, where they came from, a battle they fought in.
- **What it would build on:** veterans already carry experience and battles home; captains already keep names, traits and a memory. A villager's card would draw on the same records.

### Heroes as their own units, joining and leaving regiments
Raised 2026-12-01 by the creator, to come high on the list after the usage reset: "getting heros to work better will be up there. like getting them to be independent units and also join / exit regiments."
- **Built 2026-12-01 (standalone in battle):** lords, captains, vassals and kin stand as their own mounted units; their help reaches the regiments within 60 m. They join and leave regiments with one button each (Join on the hero, Alone on the regiment). See `AGENTS.md`.
- **Before:** lords and captains rode seated with a regiment and gave passive help only (V2 design).
- **The wish:** a lord or captain can stand on the field as their own unit, and can join a regiment or leave it.
- **Keep:** no active abilities to press (the creator finds them unfun); their help stays passive, and mages keep the only spells.

## Quests

### Carry the lodestone back to the capital
Parked 2026-11-30, an idea the creator liked; not on the current build list. "I didn't transport it to my capital... There's a part of me that likes that idea a lot."
- **The idea:** the lodestone has to be carried home to the capital, rather than counting where it is found.
