# Spec: Norrhold's magic and the homeland (V3-6)

Opus, 2026-11-28, for a Sonnet builder. Sources: `V2_V3_DESIGN.md` (V3 section 1; "More decisions": "the war goes all the way to Norrhold's homeland"; "Norrhold's homeland (V3's campaign)"), `V2_V3_BUILD_PLAN.md` V3-6, `specs/NORTH.md` (the waves as built), `specs/V3_3_SPELLS.md`, `specs/V3_2_THE_MAGE.md`, `specs/V2_5_CHARACTERS_IN_ARMIES.md`, the V3 asset scout's report (side-session notes, `v3-assets-report-2026-11-28.md`, section 1), and the code on `main` at `eafbc74`. Not yet reviewed by the creator or a second designer. Read `HOW_WE_DECIDE.md` and `HOW_WE_BUILD.md` first.

This is the game's last act. It has three parts, built in this order:

- **Part A, the frost giant in battle.** It needs only V1's battle code and V3-3's regiment of one. Build it first and check it against its bars in the combat sandbox, because the giant is the riskiest thing in V3.
- **Part B, the north's magic in the waves V1 built.** Needs V2-5 (riders), V3-2 (a mage is a person) and V3-3 (spells, the battle AI's hand). Spell keys are V3-5's.
- **Part C, the homeland.** The jarldoms and the Winter Throne beyond the Gate. Needs Parts A and B.

## Why

- **The creator's rules for the north** (`V2_V3_DESIGN.md`):
  - "The north is more magical than the kingdom. Norrhold has it first and has more of it."
  - "Norrhold's shamans cannot be captured. Norrhold brings frost giants, and its own wizards are very high-level frost mages."
  - "The jarldoms: three or four fortified holds, each under a named jarl with his own temper and family. Jarls cannot be turned. They can be captured and ransomed, and they hate you for it. Frost giants serve them as living siege engines."
  - "The Winter Throne: the final stronghold. No single answer takes it: mages, engines, men and supply together."
  - "Winning is a plain victory: the north is beaten and the realm is safe. No choice of endings."
  - "No stage of holding a supply line through frozen marches (cut as tedious in an already long end game)."
- **What V1 learned about the north** (`specs/NORTH.md`): the first invasion was judged "unfair more than tense" until every wave had a warning long enough to answer. So here every threat is announced, sized by a table, and beatable by a player who prepares. The list of how each one is seen coming is in "What the player sees".
- **The creator's taste:** "a walled city that sent them home to build siege engines" is one of the moments they love (`HOW_WE_DECIDE.md` section 1). The homeland is a run of such walls, each asking something different. Its last wall asks for everything the player has built.
- **One system in several sizes** (`HOW_WE_DECIDE.md` section 3). V1's war camps feed the waves, and taking a camp shrinks every later wave. In the homeland, jarldoms do the same for the homeland's waves and for the Throne. There is no second wave machine: `north.js` keeps one, with a table per stage.
- **What the code does today** (read on `main`, 2026-11-28):
  - `generateBeyond` (`src/world/realm.js` 193) makes twelve places past the old wall on its own stream (`rng(seed + 4111)`): the Gate farthest out, at 860 to 1,330 from the centre (north is −z), three war camps nearest the wall, and villages, mines, holds and markets.
  - `World.beginPart2` (`world.js` 2238) joins them to the map at the crowning, owned by the invader.
  - `north.js` runs the waves from `NORTH_WAVES` by wave number and camps standing.
  - `northFalls` (`north.js` 441) frees every northern place and sends every northern army home once every camp is broken and the Gate is out of the north's hands. `checkEnd` (`world.js` 2221) then declares `victory = 'north'`.
  - Engines: a ram strikes a structure for 110 every 3.2 s through `hitStructure(s, dmg, 'ram')`. `walls.js` `damage` scales a ram's blow by ×1 on a gate, ×0.8 on a palisade and ×0.25 on stone. A stone gate has 1,100 hit points, a stone wall piece 2,400, and a palisade piece 450 (`walls.js` `MATERIALS`).
  - Boiling oil (`pourOil`) hurts each man at a manned gate or tower's foot for 9, every 20 s.
  - Supply (`supply.js`): carts hold 10 minutes of food. In winter an army outside its own lands eats ×1.5 (`WINTER_EAT`). An army is fed within 70 of one of its own places, and a blockade forages and eats a quarter (`FORAGE`).
  - March speeds are foot 2.4, horse 6 and engines 1.6 a second, ×0.85 in winter (`march.js`).
  - Army caps are King 1,200, +300 with the iron duke's charter (`world.js` `ARMY_CAP`).

**The goal: past the Gate lies Norrhold itself, a short run of holds you can see from its towers, each a different wall, then the Winter Throne, which falls only to a realm that brings its mages, its engines, its men and its bread together; and every blow the north strikes on the way is told before it lands.**

## Part A: the frost giant

A giant is a regiment of one, like V3-3's mage: selection, cards, routing, the battle AI and the sandbox all work on regiments, so he needs no second code path. He is a unit, not a person: he has no name, is never taken and never wounded, and lives in `a.units` as `{ key: 'giant', count }`.

1. **A new type `giant` in `TYPES`** (`src/battle.js`):
   - `{ key: 'giant', name: 'Frost giant', role: 'Batters gates and timber walls; sweeps men aside; spears and stones bring him down', count: 1, files: 1, spacing: 4, depth: 4, speed: GIANT.speed, hp: GIANT.hp, atk: 5, def: 2, dmg: 0, reach: GIANT.reach, cooldown: GIANT.swing, morale: 100, armour: 'none', lone: true, giant: true, big: true, siege: true, norrhold: true, look: 'frostgiant' }`.
   - A unit `{ key: 'giant', count: 3 }` seats as **three regiments of one**, as `addMages` does for mages (V3-3 rule 6). One function, `addLone(side, key, n, at)`, serves both.
   - `VALUE.giant = GIANT.worth` (30 spearmen), so the battle's own strength sums count him.
   - He marches on the map at foot pace (`marchClass` already gives 'foot' to a unit that is neither mounted nor an engine).
2. **No nerve of his own,** as V3-3 rule 2 gives a mage. `updateMorale` returns at once for `r.T.giant`. He runs only when his army breaks. V3-3 rule 3's test becomes "a side whose only standing regiments are mages and giants has lost". `checkBreak` leaves giants out of `start` and `standing`, as it leaves engines out.
3. **A lone giant is mobbed.** V3-3 rule 4's cap for a lone man becomes `o.reg.T.lone ? (o.reg.T.giant ? GIANT.mobbed : MAGE.mobbed) : crowd`, in `findTarget` and `swarmFoe` alike.
4. **What strikes him:**
   - **Spears are the answer.** In `strike`, `if ((D.mounted || D.big) && A.vsMounted) chance += A.vsMounted;`. A spearman or serjeant hits a giant as he hits a horseman.
   - **His hide:** every blow on him does ×(1 − `GIANT.hide`).
   - **He is a big target.** An arrow, bolt or javelin landing within `GIANT.body` (1.6 m) of him hits him. In `updateArrows` (and V3-3's `updateMissiles`), the nearest-man test reads `T.body || 1`.
   - **Stones:** a mangonel's or trebuchet's stone landing within `GIANT.body` of him does `E.dmg × GIANT.stone` to him. That is 187 from a trebuchet and 66 from a mangonel. Men are still hit by `sdmg`.
   - **Fire:** Firebolt, Fireball and its burning ground, and boiling oil (`pourOil`) do ×`GIANT.fire` (2) to him.
   - **Frost:** Chill, Ice wall and Blizzard (V3-5) never slow him, and their damage to him is ×`GIANT.frost` (0.5). He is of the north.
   - **The bolt** (V3-3 rule 19) does its plain damage.
5. **His sweep.** Every `GIANT.swing` (3.5 s), if any enemy man is within `GIANT.reach` (4 m) in front of him (inside `GIANT.arc`, 120°):
   - he strikes up to `GIANT.most` (4) of the nearest men there for `GIANT.dmg` (8) each. Armour soaks it as it soaks any blow (`wornBy(t).def`). The number is final: battle setting F's `dmg` does not halve it;
   - each man struck is thrown `GIANT.knock` (3 m) straight away from him and cannot strike for 1 s;
   - each regiment with a man struck loses `GIANT.shake` (2) morale for each of its men struck.

   It plays the giant's `Swing` clip (`Batter` at a wall), a deep thud and the existing `clash`. He does not strike as a man does: `dmg: 0` keeps him out of the ordinary melee loop, and `updateGiant(r, dt)` does his sweep.
6. **He reaches the walkway.** A giant standing at a wall piece, a gate or a tower also sweeps men on its walkway (`level === 1`) within his reach. He is as tall as a stone wall (6 m).
7. **He batters gates and timber.** Ordered at a structure (`orderAttackWall`), he walks to its face (`faceSpot`, as a ram does) and strikes it every `GIANT.batterEvery` (4 s) through `hitStructure(s, GIANT.batter, 'ram')`. So `walls.js`'s ram rule applies unchanged:
   - a stone gate (1,100) falls to 8 blows, about 32 s;
   - a palisade piece (450) falls to 4 blows, 16 s;
   - a stone wall piece (2,400 at ×0.25) takes 64 blows, over four minutes.

   He breaks gates and timber, not stone curtains: **a stone wall is the answer to a giant**, and its gate is where he will come.
   - He needs no crew and works while he lives.
   - Men on the gate above him pour oil on him (×2: 18 a pour).
   - The struck side gets one event a battle: "A giant is at the gate!"
   - He cannot climb, take a ladder or stand on a wall. He goes where foot go (the nav treats him as foot).
8. **Walls stormed with a giant are not bare.** `World.bareWalls` (`world.js` 1262) tests `TYPES[u.key]?.engine || TYPES[u.key]?.siege`.
9. **His death.** In `kill`, when `t.reg.T.giant`:
   - an event: "The giant has fallen!" (or "Our giant…" for the north's own view);
   - his side's regiments within 60 m lose `GIANT.shock[0]` (10) morale; the enemy's within 60 m gain `GIANT.shock[1]` (6);
   - a great crash, and the death clip. The body stays, as men's do.
10. **The battle AI's giants** (`ai.js`), the same for any side that has them:
    - **Storming:** in `thinkSiegeAttack`, a giant is given a gate exactly as a ram is (the `E.kind === 'ram'` branch picks the gate; give a giant the same pick), else the nearest palisade piece. With no gate or timber standing in the way, he waits for a breach and goes through it.
    - **Defending:** in `thinkSiegeDefence`, giants stand behind the gate as the reserve and go for whatever comes through a breach.
    - **In the field** (`thinkField`): a giant goes for the enemy foot regiment with the most men within 60 m that is not bracing spears facing him; else the nearest foot. He never chases horse.
11. **The answer to giants is the AI's too.** In `thinkField`, a spear or serjeant regiment with no order within 80 m of an enemy giant goes for him. Engines with no wall to strike aim at a giant in range first. The player's horse left to itself does not go for giants (they are not `soft`).
12. **Auto-resolve:** each giant counts `GIANT.worth` (30) spearmen in `power` (through `VALUE`), and makes walls not bare (rule 8). After a fight, giants are lost as men are, by the share the loser's side lost. They are never taken and never wounded.
13. **On the map,** a host with giants shows one giant walking beside its banner (`worldview.js`), whatever their number. The hover counts them: "3 frost giants".

### If the model is plainer than hoped, or giants must be cut

14. **The rules never read the model.** Reach, body, speed and every number are in `GIANT`. The look falls back through `lookChain('frostgiant')`:
    - `frostgiant` (on `main` since commit `4ef79bf`: the bare-chested man on a skeleton of his own, about 5.7 m, rig `giant` with Idle, Walk, Hit, Death, Swing and Batter, and a club; drawn in full at every distance);
    - `giantplain` (the game's man drawn at `GIANT.scale` 3.2 in Norrhold fur, the man's own clips at half speed; no new rig);
    - `axeman` at `GIANT.scale`.

    A plainer model changes nothing in these rules.
15. **If giants are cut,** set `HOMELAND.giants = false`. Then every giant any table below would bring comes instead as **one ram and one frost mage** (at that table row's frost level), by one function, `giantsOrNot(w, n, level)`, which every table reader calls. Nothing else in this spec changes. The jarls' hosts keep their gate-breakers, now with crews to shoot at; the Throne's sallies come for your engines with rams' crews and wizards instead. Part A's rules and checks are then left in the code, unused.

### The sandbox bars (Part A's test)

16. **Five fights in the combat sandbox** (`sandbox.html`, Combat mode: the fight list in `sandbox.js` gains them; a giant is `['giant', x, z]`). Each has a bar, measured over three seeds by "Run all". If a bar is missed, tune `GIANT.hp`, `hide`, `dmg` and `most`, in that order, and say what changed:

    | # | Fight | Bar |
    |---|---|---|
    | G1 | One giant onto 80 spearmen | He dies within 40 to 75 s and kills 15 to 35 |
    | G2 | One giant onto 72 swordsmen | He dies within 35 to 65 s and kills 20 to 40: swords do it, dearer than spears |
    | G3 | 40 heavy cavalry charge one giant | They do not kill him in the charge, and lose 4 to 8 riders before he falls or they break off |
    | G4 | Hammer and anvil: spears hold his front, 40 heavy cavalry come into his back | He dies within 25 s of the horse striking |
    | G5 | A giant at a stone gate (`battle.html?mode=siege&giants=1`, a new test option) | Unopposed, the gate falls in 25 to 40 s; with oil poured and 60 spearmen sallying through a postern, he falls first in at least 2 of 3 runs; a palisade piece falls in under 20 s; a stone piece stands after 3 minutes |

    Two trebuchet stones that land on him kill him (2 × 187 against 360 health; the hide does not soak stones). The sandbox shows it in G5's set-up, with a trebuchet.

## Part B: the north's magic in the waves V1 built

### The north's mages are persons

17. **`makeNorthMage(w, school, level, at)`** in `north.js` is the one way the north gets a mage. It makes a person by V2-1's `addPerson(w, rec, 'mage')`, of `side: w.invader`, with V3-2's magic block:
    - `p.magic = { level, xp: xpFor(level), spells: NORTH_SPELLS[school](level), school, made: { at: w.time, place: at.id }, from: null, casts: {} }`;
    - `school` is `'frost'` (a frost wizard) or `'shaman'`;
    - `xpFor(level)` is the least xp `captainLevel` puts at that level.
    - **Names** come from `NORTH_NAMES` (a new list beside `JARLS`), rolled by V2-2's `roll(w, pid, k)`, never `w.rand()`. A frost wizard is "Sigrun Rime-caller"; a shaman is "Old Brand the shaman".
    - He waits in `at`'s `p.riders` (V2-5) until a host takes him.
    - No wyrdstone and no Academy: **the north's magic comes by its table, as its men do.** That is the north's nature, decided ("Norrhold has it first and has more of it"), and nothing here is sized to the player. It is put to the creator anyway (question 2), because `HOW_WE_BUILD.md` section 8 says every help for the AI is cleared first.
18. **What they know,** by school and level (`NORTH_SPELLS`, keys as V3-5 names them):
    - **Frost wizard:** the bolt, Chill and Ice wall; Blizzard from level 5; Strike (lightning) from level 7.
    - **Shaman:** the bolt, Mend and Dread; Vigour from level 3; Renew from level 5.

    Before V3-5 is built, a frost wizard knows the bolt, Firebolt and Shield, and a shaman the bolt, Mend and Terror (V3-3's six), and the report says so.
19. **In battle** they are V3-3's mages: each rides in his host's `a.riders`, and `seatRiders` gives him his own regiment (V3-3 rule 43). The north's general casts for them by V3-3 rule 37, with Norrhold's temper bias `{ blizzard: 1.4, icewall: 1.3, dread: 1.3 }` in `TEMPERS.invader.cast`. No other help.
    - **Look:** frost wizards are `unit.mage_frost` (women `unit.mage_frost_f`); shamans are `unit.mage_shaman`. These are already baked (commit `343f50e`).
20. **Fates** (V2-5 `fates`):
    - **A frost wizard is sworn,** as V3-2 makes every mage. The north never ransoms him (V2-5). Taken, he stays your prisoner until the north takes back the place that holds him. Nobody can turn him (V3-2 rule 13).
    - **A shaman cannot be captured.** Where the table says "taken", he walks into the snow instead: `hurtUntil = now + RIDE_T.hurt`, and he goes to the `p.riders` of the north's nearest place by road. Where it says "killed", he is killed. The log line reads: "The shaman Old Brand walked off into the snow." This is a branch in `fates` on `p.magic?.school === 'shaman'`, not a second fate table.

### In the waves

21. **`NORTH_WAVES` rows gain four columns:** `frost`, `frostLevel`, `shaman` and `giant`, by wave number only (Numbers). Magic and giants come from the Gate's share of each wave, not the camps': taking war camps thins the men, and taking the Gate ends the realm's waves (rule 34).
22. **Raising a wave** (`raiseHost`) gives its host the row's mages and giants:
    - **mages:** taken first from the north's free mages waiting at the muster place (`p.riders`), the highest level first; then from its other places by road, nearest first; and only for the rest made new (`makeNorthMage` at the muster place). So mages who survive a beaten wave come back in a later one, and **the count is always the table's**;
    - **giants:** `{ key: 'giant', count }` added to the host's units, through `giantsOrNot` (rule 15);
    - **a wave of two hosts:** giants and mages are dealt alternately between them, the first host taking the odd one.
23. **The Gate's own magic.** The Gate keeps `HOMELAND.gateMages` (one frost wizard of level 5, one shaman) in its `p.riders`, made when the wall falls. They defend it (V3-2 rule 12: a mage waiting in a place defends it), cast from its walls (V3-3 rule 39), and are not made good when lost.
24. **The first sight of northern magic** comes before the crowning. The Duke's one winter warband (`tickWarband`) brings one shaman (level 2) as a rider. Its herald adds: "A shaman walks with them: the north has magic, and has had it longer than we have."
25. **Relief hosts** (NORTH.md rule 14) take the row's magic and giants like any wave.

## Part C: the homeland

### The land and how it joins the map

26. **`generateHomeland(seed, beyond, size)`** in `src/world/realm.js`, beside `generateBeyond`, on its own stream `rng(seed + HOMELAND.salt)` (4333). It is called once at the world's making, after every other draw, and kept as `this.homeland` beside `this.beyond`. **No existing place, name, kind or road changes** (check 1). A save with no `homeland` makes it on load from its seed (two lines, as V3-1 does for lodes).
27. **Where it lies.** Beyond the Gate (`beyond.pass`), on its bearing `ag` (`atan2(x, z)`) and radius `rg`:
    - **Jarldoms:** `HOMELAND.jarldoms[size]` (small 3, normal 3, large 4) at radius `rg + HOMELAND.jarlOut` (340), spread evenly over ±`HOMELAND.jarlSpread` (0.2 rad) about `ag`, each jittered ±0.03 rad by the stream. Kind `'jarldom'`.
    - **Steadings:** one per jarldom, `HOMELAND.steadingOff` (140) from it, on a bearing 0.6 rad off its outward line, alternately left and right. Kind `'steading'`: a small farming village, the jarldom's larder.
    - **The Winter Throne:** one place, kind `'throne'`, at radius `rg + HOMELAND.throneOut` (600) on bearing `ag`. It is moved inward in steps of 20 until no jarldom is more than `HOMELAND.leg` (450) from it. The generator warns in the console if it cannot keep every leg under `leg`.
    - **Roads:** the Gate to each jarldom; each jarldom to its steading; each jarldom to the Throne; each jarldom to its neighbours on the arc. **The order is the player's.** Every jarldom is one march from the Gate, and the Throne one march from every jarldom.
    - **Why `leg` is 450:** engines march at 1.6 a second, 1.36 in winter, so 450 is about 5.5 minutes for a host with engines in the snow. Carts filled at a jarldom you hold last 6.7 minutes in winter abroad. So a host that takes a jarldom can reach the Throne on its own carts, and no supply line is needed to get there (the creator's cut). Supply is asked only at the Throne itself (rule 41).
28. **Names:** from `NPRE` and `NSUF` on the homeland stream, never one used beyond the wall. A jarldom takes its character's pattern (`JARLDOMS[k].named`): "Skarholt Fell", "The Rime-tower of Isenvik", "Kolgard Long Hall", "Brunmark Howe". A steading is a plain name. The Throne is "The Winter Throne".
29. **New kinds** in `PLACE_KINDS` (`realm.js` ~55), each with an `about` line, icon, pop, gold, arms, defence and garrison numbers (Numbers):
    - `jarldom` is laid out as a `'castle'` (a curtain round the keep, its village outside);
    - `steading` as a `'village'`;
    - `throne` as a `'crown'` (double walls: the castle's curtain and the town's ring, as Kingsbridge has).

    `places.js` gets one map, `LAYOUT_AS = { jarldom: 'castle', steading: 'village', throne: 'crown' }`, read by `kindOf` wherever a layout asks a kind. `p.kind` keeps the true kind for everything else. Search `kind ===` in `places.js` and cover each reader; list them in the report.
    - **Wall material** comes from the place, not the kind: `p.walls` (`'wood'` or `'stone'`), set from `JARLDOMS[k].walls`, and `'stone'` for the Throne. `wallMaterial(p)` reads `p.walls` first.
    - `defenceBonus` (`world.js` 2732) gains `jarldom: JARLDOMS[k].defence` (by the place's character) and `throne: THRONE.defence` (3.6).
    - `keepLevelFor`: a jarldom 4, the Throne 5.
30. **What the player sees of it before going in:**
    - **From the wall's fall:** the herald of `beginPart2` gains one sentence: "Beyond the Gate lies Norrhold itself: its jarls' holds, and the Winter Throne." The Gate's card (`northNote`) gains: "Beyond it: Norrhold's own land, unseen."
    - The Realm screen's strength line against Norrhold (NORTH.md) adds "Beyond the Gate: three jarldoms and the Winter Throne" (counted from `w.homeland`, which exists from the start).
    - **From the Gate's fall:** every homeland place is `seen`, with `known` men, from the moment it joins the map (rule 33): "From the Gate's towers you can see the whole of Norrhold."

### The jarls

31. **Each jarldom has a jarl**, a person (V2-1) of kind `'captain'` with `jarl: true`, side `w.invader`:
    - name "Jarl <first>" from `JARLS`, by V2-2's `roll`;
    - a `leaning` from his jarldom's character (`JARLDOMS[k].temper`: the Fell a hothead, the Rime-tower a schemer, the Long Hall a turtler, the Howe a raider). It drives his battle general's temper (`ai.js` `TEMPERS`, V3-3's cast biases) and his honours' path (V3-7);
    - a captain's level from `JARLDOMS[k].level`, with V3-7's honours by the same rule as any captain;
    - **his family:** one grown heir, made with him by V2-2's person roll (a son or daughter of the same leaning), waiting in his jarldom's `p.riders`. If the jarl dies, the heir is jarl, with the same rules. With no heir left, the jarldom is held by its guard alone, with no jarl (rule 32's effects of "no jarl").
32. **Jarls cannot be turned.** Every V2-4 action on a jarl is refused with "A jarl of Norrhold cannot be turned." Diplomacy skips the invader, as now.
33. **Captured, ransomed, and hating you for it.** A jarl is sworn in V2-5's fate table, so he is taken like any captain. The north never bargains, with **one exception, the jarls:**
    - **The offer.** `tickRansoms`' Norrhold skip lets a held jarl through. His jarldom offers `HOMELAND.ransom` (600 + 100 × level gold) for him every `RIDE_T.askEvery`, paid from the north's gold (`FACTIONS[invader].gold`), by V2-5's one offer card. The card says what each choice means:
      - "Take the gold and he goes home, swearing to burn Stowe, where you held him."
      - "Keep him and Skarholt has no jarl: its guard is not made good and it sends no men to the north's hosts."
    - **Take the gold:** he goes home free, with the trait `sold:<place>` ("Held at Stowe and sold back") and a V2-3 mark about your lord, "Held me and sold me back" (−`HOMELAND.hate`, never fading), in place of the bond "Ransomed by you". **His vengeance:** the next homeland wave that musters at his jarldom has him as its jarl and marches on the place he was held, whatever the target rule says, if that place is on a road from it. The herald says so: "Jarl Ulfr, sold back to his hold, swears to burn Stowe." Told as any wave is (rule 37). After that he is a jarl like any other.
    - **Keep him:** while he is held, his jarldom counts as having **no jarl:** its guard is not made good (rule 35), it adds no share to the homeland's waves or to the Throne (rule 36), and it cannot march out (the Fell's rule 34). His heir does not take up the hold while he lives.
    - Taking back the place he is held in frees him to the north (V2-5 rule 7.4).

### The jarldoms: a run of walls, each asking something different

34. **Each jarldom has a character** (`JARLDOMS`, dealt to the jarldoms by the homeland stream, so which lies where differs each campaign; the Howe only on large maps). Its card says in one line what it will take (`asks`), from the moment it is seen:

    | Character | Walls | What stands there | What it asks of you |
    |---|---|---|---|
    | **The Fell** (the giants' hold) | Timber | Guard 450; 3 giants; 1 frost wizard (level 5); 1 shaman. Stores 10 min. | "Its jarl will not wait behind his walls: he marches out with his giants. Beat them in the open: spears, stones and fire." |
    | **The Rime-tower** (the wizards' hold) | Stone, towers | Guard 300; 4 frost wizards (level 6) posted on its towers. Stores 15 min. | "Frost wizards hold its towers. Trebuchets outrange them; wards and your own mages let men close." |
    | **The Long Hall** (the siege) | Stone, its gate ×1.5 | Guard 700; 1 giant; 1 frost wizard (level 5); 2 shamans. Stores 30 min. | "Deep stores and a great gate: a true siege. Take its steading to cut its stores, then breach it or starve it." |
    | **The Howe** (large maps) | Timber, in forest | Guard 450, a third of them war dogs; 4 shamans (level 4). Stores 12 min. | "Its shamans heal its men and cannot be taken. Run them down with horse, and burn the hall." |

    - **The Fell marches out.** When a host of yours comes within `HOMELAND.meet` (250) of the Fell, or sits down before it, and its jarl is free, the Fell's guard and its giants (all but `HOMELAND.keepBack`, 80 men) come out as one army under the jarl. It falls on your host as a field battle. Told with `HOMELAND.meetWarn` (60 s): "Jarl Ulfr will not wait behind his walls: he leads out 370 men and three giants against you." The card has said so from the start, so the 60 s is the last word, not the warning.
    - **The Rime-tower's wizards** cast from its towers (V3-3 rule 39) at whatever comes within their range. Their range is the spells' (Chill and Ice wall about 80 to 100 m); a trebuchet's is 250. So the tower can be broken from beyond their reach, and the wizards then come down to the breach. Its wizards are its own: killed or taken, they are gone for good (rule 35).
    - **The Long Hall's gate** has ×`JARLDOMS.hall.gate` (1.5) hit points, through a `gateHp` factor on the place, read when its walls are laid (`walls.js` reads `M.gateHp × (place.gateMul || 1)`).
    - **The Howe's shamans** heal its men in battle (Mend, Renew). They are the north's clerics. Taken, they walk into the snow (rule 20) and come back to the Howe.
35. **A jarldom's guard** is made good, as the Gate's is (`guardGate`), while no army at war with the north stands within 60 of it, it is not besieged, and its jarl is free. Its mages and giants are its own, made once when the homeland opens, and **never made good:** every giant killed and wizard taken there is gone for good. Its stores are `JARLDOMS[k].stores` (`siegeFood`, as `world.js` 1099 gives the Gate its `gateStores`).
    - **The larder.** When a jarldom's steading is taken by anyone not the north, its stores fall by `HOMELAND.larder` (a third) for good, with a log line: "Skarholt's larder at Grimby is lost: its stores last a third less." The jarldom's card says so before ("Its larder is Grimby: take it and its stores last a third less").
36. **The jarldoms feed the north,** as war camps feed V1's waves:
    - **Every homeland wave** gets `HOMELAND_WAVES.waves[n].jarl` men from each jarldom standing (the north's, jarl free), on top of the Throne's share (rule 37).
    - **The Throne's guard** gets `THRONE.share` men (150) and one frost wizard for each jarldom standing.
    - When a jarldom falls, or its jarl is held, both shares are gone. The Throne's extra wizard for it leaves the Throne and rides with the next homeland wave (he is not lost; the Throne is thinner). The log line: "Skarholt has fallen: the Winter Throne loses 150 men and a frost wizard, and the north's next host is 200 smaller."

### The homeland's waves: V1's machine, a new table

37. **The stage.** `w.north.stage` is `'realm'` (V1's waves, as built) until the homeland opens, then `'homeland'`. Every reader of `NORTH_WAVES` reads `waveTable(w)`, which returns `NORTH_WAVES` or `HOMELAND_WAVES` by the stage. `row(n)` becomes `row(w, n)`, and `waveSize(n, camps, gate)` becomes `waveSize(w, n, feeders, throne)`. **Nothing else in the wave machine changes:**
    - **who musters:** `musters(w)` returns the standing jarldoms (jarl free, not besieged), the one with the shortest road to Kingsbridge first, then the Throne;
    - **the size:** the row's `throne` men while the Throne stands, plus `jarl` for each standing jarldom; the row's mages and giants as rule 22 gives them;
    - **the target:** V1's rule (`waveTarget`): the first prize on the road to Kingsbridge. From any jarldom that is the Gate, now yours, then your other places north of the wall, then the realm;
    - **the warning:** V1's rules 11 and 12 (`warning`, `near`, the fixed gap) unchanged. Homeland waves 1 to `near` go only for places your host reaches first;
    - **the relief:** V1's rule 14. A wave that musters while you besiege a jarldom or the Throne marches on your besieging army, from a standing jarldom within `reliefReach`, else from beyond the place (out of the snow behind it);
    - **a ransomed jarl's vengeance** (rule 33) overrides the target, and only the target;
    - **the first homeland wave** is told `HOMELAND_WAVES.first` (480 s) after the homeland opens, so a host at the Gate has time to fill its carts and choose.
38. **The Gate is the road home.** If the north takes the Gate back, it is the north's place again (garrisoned by the host that took it), and the homeland's waves still muster at the jarldoms. The stage never goes back to `'realm'`. To win you must hold it, or take it again on the way. The Gate's card says: "Your road home. Leave it a garrison: the north's hosts come for it first."

### Opening the homeland

39. **V1's end becomes the opening.** In V3, `northFalls` (every war camp broken, the Gate out of the north's hands) calls `openHomeland(w)` instead of ending the war, while `w.north.stage === 'realm'`:
    - **V1's part, unchanged:** every northern place south of the Gate goes free, and every northern army south of the Gate goes home (removed), as `northFalls` does now. `w.north.hosts` is emptied.
    - **The land joins the map** by `joinLand(w, land, owner)`, the code `beginPart2` uses today for the beyond, moved into one helper that both call: ids (`h0`…), seeds, links, roads, `seedHolding`, `this.half`. Owner: the invader. Then the Gate's roads to each jarldom.
    - **What stands there is made:** each jarldom's guard, its jarl and his heir (rule 31), its mages (`makeNorthMage`) and its giants (`giantsOrNot`); the Throne's guard, shares, mages, giants and King (rule 40).
    - **Seen:** every homeland place `seen`, with `known` men, as `beginPart2` does for the camps.
    - `w.north.stage = 'homeland'`, `wave = 0`, `next = now + HOMELAND_WAVES.first`, `broken = []`, `took = []`.
    - **The herald** (one card): "The Gate is yours. From its towers you can see the whole of Norrhold: the holds of Jarl Ulfr, Jarl Skuld and Jarl Orm, and beyond them the Winter Throne. The north will come for the Gate first. Leave it a garrison, take the holds to thin the Throne, and bring everything you have." The chronicle: "The Gate fell, and the realm's host looked down into Norrhold."
    - `checkEnd`'s V1 rule ("no northern place or army left") stays, and it cannot fire while the homeland stands, because the homeland is the north's.

### The Winter Throne

40. **What stands at the Throne** (`THRONE`):
    - **Double stone walls** (laid as Kingsbridge's), with its gate ×`THRONE.gate` (1.5).
    - **Guard** `THRONE.guard` (900) plus `THRONE.share` (150) for each jarldom standing (rule 36), made good while not besieged.
    - **Frost wizards** `THRONE.frost` (3) at level `THRONE.frostLevel` (8), plus one at level 6 for each jarldom standing. Two shamans. They cast from the walls.
    - **Two giants**, behind the gate: the King's sallies (below), and the reserve at a breach.
    - **The King:** King Askar of Norrhold, a person (V2-1) of kind `'lord'` on the north's side, waiting in the Throne's `p.riders`. He rides as a blood rider (V2-5: a lord steadies his whole side) in every fight at the Throne. He has no sheet (V2-7 gives the north none). He cannot be ransomed or turned.
    - **Stores** `THRONE.stores` (1,500 s: 25 minutes).
    - **Nothing grows round the Winter Throne.** An army blockading it does not forage: `eatRate` (`supply.js`) skips `FORAGE` when `a.siege` is at a place with `p.frozen` (the Throne alone). It eats in full, ×1.5 in winter. This is the one supply rule V3-6 adds, and it is on the Throne's card before you march: "Nothing grows here: a host that sits before it eats from its own carts and wagons."
41. **The King's sallies.** While a host of yours blockades the Throne on the map, every `THRONE.sally.every` (300 s) the King sends out its giants and `THRONE.sally.men` (200) of its guard against the besieging army. It is a field battle, with your engines in it, and the sally aims at them. Each sally is told `THRONE.sally.warn` (90 s) before, by herald and on the goal line: "The King's giants are gathering behind the gate. They come out at your engines in 1:30." The Throne's card says it from the start: "While you sit before it, the King sallies every 5 minutes." Giants lost in a sally are lost for good. With no giants left, sallies come with men alone. A sally never comes while a battle at the Throne is being fought.
42. **Reliefs** come by rule 37: while you besiege the Throne, every homeland wave marches on your army. With jarldoms standing they come from the nearest within `reliefReach`; with none left, from beyond the Throne, out of the snow, by the table.
43. **Winning.** When the Throne is out of the north's hands (stormed, or yielding to hunger as any besieged place does when its stores are gone), `northFalls` in the homeland stage:
    - every northern place goes free: the jarldoms "go home to their halls";
    - every northern army goes home;
    - the King's end is V2-5's fate table, read in one line on the end card: "King Askar fell on the steps of his throne", "King Askar was taken in his hall", or "King Askar fled into the snow";
    - then `checkEnd` names you the winner: `victory = 'north'`, with V3's chronicle line "The Winter Throne fell, and the north was beaten. The realm was safe."
    - It is a plain victory: no choice of endings. The end card is V1's victory card with the chronicle's last lines.

### Why no single answer takes the Throne (and why it is not a checklist)

The Throne asks for four things, but nothing checks a list: each is a number in the game's own rules, and each lever alone falls short by those numbers. Any lever can stand in part for another, at a price the player sees. These are the drafts; the measured run (Done means) checks them.

| Lever | What it is up against | Alone, it falls short because |
|---|---|---|
| **Men** | 900 + 150 a standing jarldom behind two stone rings, defence 3.6, and the King steadying them all | Storming bare walls counts the defenders ×1.4 (`WALLED`) at each ring. 1,500 men against 1,350 behind two rings lose. |
| **Engines** | Two stone rings: a stone piece 2,400, a tower 3,600; the sallies every 5 minutes aim at engines | A trebuchet breaks a stone piece in about 2 minutes once set up. Engines unguarded are wrecked by the first sally, and frost wizards close a breach with Ice wall. |
| **Mages** | 3 frost wizards of level 8, plus one a standing jarldom, casting Blizzard on men in a breach and Ice wall into it | Earth magic breaks walls but is rare (`V2_V3_DESIGN.md`). Your mages' best work is warding and burning in the breach. They do not breach two rings by themselves. |
| **Supply** | 25 minutes of stores; no forage; reliefs every 10 minutes and sallies every 5 | Starving it needs 25 minutes of food for the whole host: 1,200 men eat 15,000 food in 25 minutes, 22,500 in winter, against 6,000 on their carts. The rest comes by wagon, about two minutes from the nearest jarldom you hold. Meanwhile five sallies and two or three reliefs have to be beaten. |

- **Together they work:** engines breach while the host guards them from sallies, the mages ward the storming column and burn the ice, and the wagons keep the host fed through the minutes that takes.
- **What thins it first:** each jarldom taken is 150 men, a frost wizard and a relief fewer.
- **A player short of one lever** pays in another: no mages means more men lost in the breach; no engines means a long starvation under sallies; little food means storming sooner with fewer breaches.

### The last ten minutes

This is what the screen shows at the end of a campaign played well. It is the bar the Done means plays to.

- **Minute 0.** The siege view of the Winter Throne. Four trebuchets have been working for six minutes; the outer ring is broken in two places, and the goal line reads "The King's giants come out at your engines in 0:40". Your host is drawn up before the breach: the sworn houses' men under their own banners beside yours, captains with their honours on the host card, eight mages behind the line.
- **The sally.** The gate opens and two giants come out with the King's huscarls. Your spears close on the giants; the knights ride into their backs; a giant falls, and the whole field hears it.
- **The storm.** You send the column into the breach. The frost wizards on the inner towers wind up, their hands glowing. You select your clerics and ward the column (Shield) as the Blizzard comes down; an Ice wall rises in the breach; your wizards burn it; the column goes through.
- **The inner ring.** The trebuchets have been on the inner gate. The last giant stands in it. The houses' men and yours fight in the inner town under the falling snow. A relief from the last standing jarldom is seen on the road, announced three minutes ago, and your horse has gone out to meet it.
- **The keep.** King Askar's banner is on the keep. His blood steadies every northern regiment on the field. When he is struck down, every one of them shakes at once (V2-5's shock), and the north breaks.
- **The end.** The herald, the chronicle, the end card: "The Winter Throne fell, and the north was beaten."

**Why it is the best fight in the game:** it is the only one where everything the player has climbed for is on the field at once, against an enemy using everything by the same rules.
- the realm's men and the houses' men together;
- the captains and lords with their honours;
- the mages cast by hand;
- the engines the player learned to build at the first walled city;
- the food that let them sit there.

The north brings giants, wizards and a king. Every threat in it was told before it came: the sallies, the reliefs and the wizards on the towers. So it is tense, and fair.
