# Spec: Norrhold's magic and the homeland (V3-6)

Opus, 2026-11-28, for a Sonnet builder. Sources: `V2_V3_DESIGN.md` (V3 section 1; "More decisions": "the war goes all the way to Norrhold's homeland"; "Norrhold's homeland (V3's campaign)"), `V2_V3_BUILD_PLAN.md` V3-6, `specs/NORTH.md` (the waves as built), `specs/V3_3_SPELLS.md`, `specs/V3_2_THE_MAGE.md`, `specs/V2_5_CHARACTERS_IN_ARMIES.md`, the V3 asset scout's report (side-session notes, `v3-assets-report-2026-11-28.md`, section 1), and the code on `main` at `eafbc74`. Not yet reviewed by the creator or a second designer. Read `HOW_WE_DECIDE.md` and `HOW_WE_BUILD.md` first.

This is the game's last act. It has three parts, built in this order:

- **Part A, the frost giant in battle.** It needs only V1's battle code and V3-3's regiment of one. Build it first and check it against its bars in the combat sandbox, because the giant is the riskiest thing in V3.
- **Part B, the north's magic in the waves V1 built.** Needs V2-5 (riders), V3-2 (a mage is a person) and V3-3 (spells and autocast). Spell keys are V3-5's.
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
    - `frostgiant` (a first version on `main` since commit `4ef79bf`: the bare-chested man on a skeleton of his own, about 5.7 m, rig `giant` with Idle, Walk, Hit, Death, Swing and Batter, and a club; the model is still being made, so build to the chain, not to this version);
    - `giantplain` (the game's man drawn at `GIANT.scale` 3.2 in Norrhold fur, the man's own clips at half speed; no new rig);
    - `axeman` at `GIANT.scale`.

    A plainer model changes nothing in these rules.
15. **If giants are cut,** set `HOMELAND.giants = false`. Then every giant any table below would bring comes instead as **one regiment of `GIANT.worth` (30) Norrhold axemen**, by one function, `giantsOrNot(w, n, level)`, which every table reader calls. A jarldom or Throne row that has a gate to break (the Long Hall, the Throne) also gets one ram. Nothing else in this spec changes: the Fell still marches out, now with axemen, and the King's sallies are axemen. Part A's rules and checks are then left in the code, unused.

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

17. **`makeNorthMage(w, kind, level, at)`** in `north.js` is the one way the north gets a mage. It makes a person by V2-1's `addPerson(w, rec, 'mage')`, of `side: w.invader`, with V3-2's magic block:
    - `p.magic = { level, xp: xpFor(level), spells: NORTH_SPELLS[kind](level), school, north: true, made: { at: w.time, place: at.id }, from: null, casts: {} }`;
    - `kind` is `'frost'` (a frost wizard, `school: 'wizard'`) or `'shaman'` (`school: 'cleric'`), as V3-4 asks (its commit `80bb916`): only V3-4's school values, and the one flag `north: true` carries everything this spec makes the north's own (no house can train them, a shaman's fate, the north's spell lists);
    - `xpFor(level)` is the least xp `captainLevel` puts at that level.
    - **Names** come from `NORTH_NAMES` (a new list beside `JARLS`), rolled by V2-2's `roll(w, pid, k)`, never `w.rand()`. A frost wizard is "Sigrun Rime-caller"; a shaman is "Old Brand the shaman".
    - He waits in `at`'s `p.riders` (V2-5) until a host takes him.
    - No wyrdstone and no Academy: **the north's magic comes by its table, as its men do.** That is the north's nature, decided ("Norrhold has it first and has more of it"), and nothing here is sized to the player. It is put to the creator anyway (question 2), because `HOW_WE_BUILD.md` section 8 says every help for the AI is cleared first.
18. **What they know,** by school and level (`NORTH_SPELLS`, keys as V3-5 names them):
    - **Frost wizard:** the bolt, Chill and Ice wall; Blizzard from level 5; Strike (lightning) from level 7.
    - **Shaman:** the bolt, Mend and Shield; Vigour from level 3; Renew from level 5.

    **Only his own school's spells,** as for any mage who has taken a school (creator, 2026-11-28: "once a mage picks a specialty they should lose the unrelated skills. so just keep the basic from their new tree"; V3-2, V3-4 and V3-5). A frost wizard keeps the bolt and his tree's basic, Chill, and knows no Mend, Firebolt or Wither. A shaman is the north's cleric: he keeps the bolt and Mend, knows no Firebolt or Wither, and every spell he has is a cleric's (Dread, a sorcerer's fear spell, is gone from his list for this reason). A frost wizard's Strike is a wizard's lightning, so it stays.

    Before V3-5 is built, a frost wizard knows the bolt, Firebolt and Fireball, and a shaman the bolt, Mend and Shield (V3-3's six, each within his own school), and the report says so.

    **The list growing with his level is the north's mages' upgrade.** **Cleared by the creator on 2026-11-28** ("north king and mages get upgrades thats fine"; `HOW_WE_BUILD.md` section 8, item 3): do not take this out as a help for the AI. It is fixed by the table and never sized to the player.

    **The north's mages learn nothing.** Their level and their list are set when they are made, by the table, for life. `p.magic.north` turns off, for them alone, everything by which a mage of yours grows:
    - they gain no xp and never level (V3-2);
    - they take no picks, paths or forms, and `owed` is 0 for them (V3-5 rules 4 and 12);
    - no spell of theirs is upgraded by use (V3-5).

    **V3-2's check 1** (as changed: every schooled mage knows the bolt and his school's basic, and no other school's) skips anyone with `p.magic.north`. This spec's check 17 holds them instead: each knows exactly `NORTH_SPELLS[kind](level)`. A frost wizard knows no Mend, so left alone he always attacks: the protect-first lock the review found in the player's wizards (V3-3 rule 21) cannot reach him. His shamans heal, as clerics should.
19. **In battle** they are V3-3's mages: each rides in his host's `a.riders`, and `seatRiders` gives him his own regiment (V3-3 rule 43). **They cast by V3-3's autocast alone, as every mage left alone does** (creator, 2026-11-28; V3-3 rules 21 and 35):
    - every spell he knows, the great ones too, by its simple rules and not optimally, in V3-3's order by school: a frost wizard attacks first and protects only when no attack passes; a shaman, a cleric, protects a threatened ally first, else strikes the nearest enemy;
    - never an area spell whose circle holds one of the north's own men (friendly fire is only for spells cast by a player's hand);
    - no hand casts for the north (V3-3 rule 37 is the sandbox's only), and no temper bias on its casting. The north's battle general places its mages as V3-3 rule 6 says, and nothing more. No other help.
    - **The Fell, the Rime-tower's wizards and the Throne's** are no exception: their worth comes from how many there are and their levels in the tables below, not from better casting.
    - **Look:** frost wizards are `unit.mage_frost` (women `unit.mage_frost_f`); shamans are `unit.mage_shaman`. These are already baked (commit `343f50e`).
20. **Fates** (V2-5 `fates`):
    - **A frost wizard is sworn,** as V3-2 makes every mage. The north never ransoms him (V2-5). Taken, he stays your prisoner until the north takes back the place that holds him. Nobody can turn him (V3-2 rule 13).
    - **A shaman cannot be captured.** Where the table says "taken", he walks into the snow instead: `hurtUntil = now + RIDE_T.hurt`, and he goes to the `p.riders` of the north's nearest place by road. Where it says "killed", he is killed. The log line reads: "The shaman Old Brand walked off into the snow." This is a branch in `fates` on `p.magic?.north && p.magic.school === 'cleric'`, not a second fate table.

### In the waves

21. **`NORTH_WAVES` rows gain four columns:** `frost`, `frostLevel`, `shaman` and `giant`, by wave number only (Numbers). Magic and giants come from the Gate's share of each wave, not the camps': taking war camps thins the men, and taking the Gate ends the realm's waves (rule 34). **In the realm stage, a row's mages and giants take the place of their worth in men from the Gate's share** (a frost wizard `mageWorth(frostLevel)`, a shaman `mageWorth(1)`, a giant `GIANT.worth`; `mageWorth` is `economy.js`'s, V3-3 rule 44), so every V1 wave is the size in strength it was and the siblings' saves meet no harder north. The homeland's rows add theirs on top.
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
    - a `leaning` from his jarldom's character (`JARLDOMS[k].temper`: the Fell a hothead, the Rime-tower a schemer, the Long Hall a turtler, the Howe a raider). It drives his battle general's temper (`ai.js` `TEMPERS`; it never changes how his mages cast) and his honours' path (V3-7);
    - a captain's level from `JARLDOMS[k].level`, with V3-7's honours by the same rule as any captain. **Cleared by the creator on 2026-11-28** ("north king and mages get upgrades thats fine"; `HOW_WE_BUILD.md` section 8, item 3): do not take this out as a help for the AI. It is fixed by the table and never sized to the player.
    - **his family:** one grown heir, made with him by V2-2's person roll (a son or daughter of the same leaning), waiting in his jarldom's `p.riders`. If the jarl dies, the heir is jarl, with the same rules. With no heir left, the jarldom is held by its guard alone, with no jarl (rule 32's effects of "no jarl").
32. **Jarls cannot be turned.** Every V2-4 action on a jarl is refused with "A jarl of Norrhold cannot be turned." Diplomacy skips the invader, as now.
33. **Captured, ransomed, and hating you for it.** A jarl is sworn in V2-5's fate table, so he is taken like any captain. The north never bargains, with **one exception, the jarls:**
    - **The offer.** `tickRansoms`' Norrhold skip lets a held jarl through. His jarldom offers `HOMELAND.ransom` (600 + 100 × level gold) for him every `RIDE_T.askEvery`, paid from the King's hoard, by V2-5's one offer card. The north has no income (`north.js`), so `openHomeland` sets `FACTIONS[invader].gold = HOMELAND.hoard` (3,000: about four ransoms), and nothing but a jarl's ransom ever spends it. When the hoard cannot pay a jarl's price, no offer comes, and the jarl's card says why: "The King's hoard is spent: no one will buy him back." The card says what each choice means:
      - "Take the gold and he goes home, swearing to burn Stowe, where you held him."
      - "Keep him and Skarholt has no jarl: its guard is not made good and it sends no men to the north's hosts."
    - **Take the gold:** he goes home free, with the trait `sold:<place>` ("Held at Stowe and sold back") and a V2-3 mark about your lord, "Held me and sold me back" (−`HOMELAND.hate`, never fading), in place of the bond "Ransomed by you". **His vengeance:** the next homeland wave that musters at his jarldom has him as its jarl and marches on the place he was held, whatever the target rule says, if that place is on a road from it. The herald says so: "Jarl Ulfr, sold back to his hold, swears to burn Stowe." Told as any wave is (rule 37). After that he is a jarl like any other.
    - **Keep him:** while he is held, his jarldom counts as having **no jarl:** its guard is not made good (rule 35), it adds no share to the homeland's waves or to the Throne (rule 36), and it cannot march out (the Fell's rule 34). His heir does not take up the hold while he lives.
    - Taking back the place he is held in frees him to the north (V2-5 rule 7.4).

### The jarldoms: a run of walls, each asking something different

34. **Each jarldom has a character** (`JARLDOMS`, dealt to the jarldoms by the homeland stream, so which lies where differs each campaign; the Howe only on large maps). Its card shows what it is, from the moment it is seen: its walls, what stands there (by the scout rules), its stores and its jarl's temper. It never says what to do about it; that is the player's to work out, as the double-walled city was:

    | Character | Walls | What stands there |
    |---|---|---|
    | **The Fell** (the giants' hold) | Timber | Guard 450; 3 giants; 1 frost wizard (level 5); 1 shaman. Stores 10 min. |
    | **The Rime-tower** (the wizards' hold) | Stone, towers | Guard 300; 4 frost wizards (level 6) posted on its towers. Stores 15 min. |
    | **The Long Hall** (the siege) | Stone, its gate ×1.5 | Guard 700; 1 giant; 1 frost wizard (level 5); 2 shamans. Stores 30 min. |
    | **The Howe** (large maps) | Timber, in forest | Guard 450, a third of them war dogs; 4 shamans (level 4). Stores 12 min. |

    - **The Fell marches out.** When a host of yours marches on the Fell or sits down before it, and its jarl is free, the Fell's guard and its giants (all but `HOMELAND.keepBack`, 80 men) come out as one army under the jarl and meet your host on the road, `HOMELAND.meetWarn` (120 s) after the march is ordered. It is a field battle. Told at once, by herald and on the goal line: "Jarl Ulfr will not wait behind his walls: he leads out 370 men and three giants against you. They meet you in 2:00." Besieging a neighbouring hold never brings him out: only a march on the Fell itself does.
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
    - **The King:** King Askar of Norrhold, a person (V2-1) of kind `'lord'` on the north's side, waiting in the Throne's `p.riders`. He rides as a blood rider (V2-5: a lord steadies his whole side) in every fight at the Throne. He has no sheet (V2-7 gives the north none), but V3-7 rule 4 gives him standing 5 and the `hold` path's four Hall honours at the Throne (Stout gates, Oil and pitch, To the last, Full granary). **Cleared by the creator on 2026-11-28** ("north king and mages get upgrades thats fine"; `HOW_WE_BUILD.md` section 8, item 3): do not take this out as a help for the AI. It is fixed by the table and never sized to the player. He cannot be ransomed or turned. **Beyond those four, the Throne's strength is what is built and garrisoned there, by `THRONE`:** if the bar below is missed, raise `THRONE.guard` first, then `THRONE.frost`, then `THRONE.gate`; never add honours beyond V3-7 rule 4.
    - **Stores** `THRONE.stores` (1,500 s: 25 minutes).
    - **Nothing grows round the Winter Throne.** An army blockading it does not forage: `eatRate` (`supply.js`) skips `FORAGE` when `a.siege` is at a place with `p.frozen` (the Throne alone). It eats in full, ×1.5 in winter. This is the one supply rule V3-6 adds, and it is on the Throne's card before you march: "Nothing grows here: a host that sits before it eats from its own carts and wagons."
    - **It asks a decision, not clicks.** An army of yours blockading a `p.frozen` place sends for its own wagons: in `supplyArmies`, whenever its food on hand plus the food on the road to it is less than half its carts, `sendWagon(w, a)` is called for it, with at most `HOMELAND.wagonsOut` (3) of its wagons on the road at once. The army card says so: "Sending for wagons by itself: 2 on the road, 1,100 food". The cost stays real: every wagon empties a village of yours (`wagonFrom`, the nearest with food to spare), walks the road, and can be caught by a relief. When no village can send, the army card says so and the host starves as any host does. The choice left to the player is the one that matters: how long to sit, and when to storm.
41. **The King's sallies.** While a host of yours blockades the Throne on the map, every `THRONE.sally.every` (300 s) the King sends out its giants and `THRONE.sally.men` (200) of its guard against the besieging army. It is a field battle, with your engines in it, and the sally aims at them. Each sally is told `THRONE.sally.warn` (90 s) before, by herald and on the goal line: "The King's giants are gathering behind the gate. They come out at your engines in 1:30." The Throne's card says it from the start: "While you sit before it, the King sallies every 5 minutes." Giants lost in a sally are lost for good. When the Throne has no giants left, the King sallies no more; its card says "The King's giants are dead: he keeps behind his walls." A sally never comes while a battle at the Throne is being fought.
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
| **Supply** | 25 minutes of stores; no forage; reliefs every 10 minutes and sallies every 5 | Starving it needs 25 minutes of food for the whole host: 1,200 men eat 15,000 food in 25 minutes, 22,500 in winter, against 6,000 on their carts. The rest comes by wagon, about two minutes from the nearest jarldom you hold. Meanwhile the sallies (until both giants are dead) and two or three reliefs have to be beaten. |

- **Together they work:** engines breach while the host guards them from sallies, the mages ward the storming column and burn the ice, and the wagons keep the host fed through the minutes that takes.
- **What thins it first:** each jarldom taken is 150 men, a frost wizard and a relief fewer.
- **A player short of one lever** pays in another: no mages means more men lost in the breach; no engines means a long starvation under sallies; little food means storming sooner with fewer breaches.

### The last ten minutes

This is what the screen shows at the end of a campaign played well. It is the bar the Done means plays to.

- **Minute 0.** The siege view of the Winter Throne. Four trebuchets have broken the outer ring in two places. Your host is drawn up before the breach: the sworn houses' men under their own banners beside yours, captains with their honours on the host card, eight mages behind the line. Behind the gate, two giants wait.
- **The storm.** You send the column into the breach, and the King's giants come out of the gate to meet it (rule 10: the reserve at a breach). Your spears close on them; the knights ride into their backs; a giant falls, and the whole field hears it. The frost wizards on the inner towers wind up. You select your clerics and ward the column (Spell ward) as the Blizzard comes down. An Ice wall rises in the breach; your wizard's Boulder, or his fire, breaks it; the column goes through.
- **The inner ring.** The trebuchets have been on the inner gate. The last giant stands in it. The houses' men and yours fight in the inner town under the falling snow. A relief from the last standing jarldom is seen on the road, announced three minutes ago, and your horse has gone out to meet it.
- **The keep.** King Askar's banner is on the keep. His blood steadies every northern regiment on the field. When he is struck down, every one of them shakes at once (V2-5's shock), and the north breaks.
- **The end.** The herald, the chronicle, the end card: "The Winter Throne fell, and the north was beaten."

**Why it is the best fight in the game:** it is the only one where everything the player has climbed for is on the field at once, against an enemy using everything by the same rules.
- the realm's men and the houses' men together;
- the captains and lords with their honours;
- the mages cast by hand, where a blizzard laid wrong burns your own men in the inner town, so where you lay it matters;
- the engines the player learned to build at the first walled city;
- the food that let them sit there.

The north brings giants, wizards and a king. Every threat in it was told before it came: the sallies, the reliefs and the wizards on the towers. So it is tense, and fair.

## What the player sees

### Every threat, and how it is seen coming

| Threat | How it is told | How long before | What answers it |
|---|---|---|---|
| A wave with mages | V1's herald, Needs you line and goal line, with the counts: "Wave 3: Jarl Hrolf, about 850, a frost wizard and two shamans, sets out in 4:10 for Sedgeley" | V1's warning: at least 8 minutes, more if your road is longer | Horse for the mages (V3-3), your own wards |
| Giants in a wave | The same lines ("…and a giant"); a giant walking beside the host's banner on the map | The same | Spears, stone walls (he breaks only gates and timber), engines, fire, oil |
| The wave after this one | `nextWords` names its men, mages and giants a whole gap ahead: "Wave 4 musters in 6:00: about 1,100, 2 frost wizards, 2 shamans and a giant" | 10 minutes | Taking a war camp (men) or the Gate (everything) |
| The Duke's warband and its shaman | V1's herald, plus its shaman line | 90 s, at Duke, before the crown | Any host |
| A homeland wave on the Gate | V1's lines; the Gate's card ("the north's hosts come for it first") | V1's warning; the first one 8 minutes after the Gate falls | A garrison left at the Gate |
| The Fell's jarl marching out | The Fell's card shows its giants and its hothead jarl from the moment it is seen; a herald and goal line the moment you order a march on it | 120 s, and only for a march on the Fell itself | Meet giants in the open: spears in front, horse behind |
| The Rime-tower's wizards | Its card; in battle, wizards on its towers with mana bars, and each cast's glowing wind-up | The card: the whole homeland; a cast's wind-up | Trebuchets from beyond their range; wards; your mages |
| A relief of your siege | V1's rule-14 herald ("…marches to break the siege of Skarholt") | 3 minutes at least | Beat it, or draw off |
| A ransomed jarl's vengeance | The ransom card says it before you choose | Before you take the gold | Garrison the place he names |
| The King's sallies | The Throne's card from the start; a 90 s herald and goal line before each | 90 s, every 5 minutes, until his giants are dead | Guard your engines; kill the giants and the sallies end |
| Hunger before the Throne | The Throne's card; the Muster sheet's food line; the army card's "food for N min" and its wagons line | Before you march | Villages with food to spare (the host sends for wagons by itself); storm sooner |

### Cards, lines and heralds

- **A northern host's card and hover:** "Jarl Hrolf's host: about 850 · a frost wizard (Sigrun Rime-caller, level 4) · two shamans · a giant". The riders line is V2-5's; mages fold as V3-2 rule 11 folds yours.
- **The Gate's card:** V1's `northNote`, plus "Its own: a frost wizard and a shaman on its walls" and "Beyond it: Norrhold's own land, unseen". Once yours: "Your road home. Leave it a garrison: the north's hosts come for it first."
- **A jarldom's card:** its name and jarl ("Skarholt Fell · Jarl Ulfr, a hothead · heir: Asa"); "About 450 men, 3 giants, a frost wizard, a shaman" (when seen, by the scout rules as any place); "Its larder is Grimby: take it and its stores last a third less"; "While it stands: +200 to each of the north's hosts, and 150 men and a frost wizard at the Winter Throne".
- **The Throne's card:** "The Winter Throne · King Askar of Norrhold · two stone walls"; "Holds about 900, and 150 more and a frost wizard for each hold still standing (3): about 1,350"; "Nothing grows here: a host that sits before it eats from its own carts and wagons"; "While you sit before it, the King sallies every 5 minutes, while his giants live"; "Stores for 25 minutes".
- **The goal line** in the homeland: "Wave 2: Jarl Orm, about 1,150, two frost wizards, a shaman and a giant, sets out in 5:10 for the Gate. Holds standing: 2 of 3. The Winter Throne: about 1,200." While you besiege the Throne: "The King's giants come out at your engines in 1:20."
- **The ransom card** for a jarl (rule 33), with both meanings on it.
- **Log lines,** each said once: a jarldom's larder lost; a jarldom fallen and what the Throne and the waves lose; a shaman into the snow; a jarl's heir taking up the hold ("Asa is jarl of Skarholt now").
- **In battle:** frost wizards and shamans as V3-3's mages in their own models; giants six metres tall, seen over walls, their footfalls heard; "A giant is at the gate!"; "The giant has fallen!".

## Rules that stay

- **V1's waves in the realm stage, as built:** sizes, gaps, warnings, targets, relief, the Gate's stores and guard, camps feeding waves, winter raids (`specs/NORTH.md` rules 1 to 14). V3-6 adds mages and giants to the rows, takes their worth from the Gate's share in men (rule 21), and touches no other column.
- **NORTH.md's fairness rules (11 to 14)** hold in the homeland unchanged: the same `warning`, `near`, gap and relief.
- **The north never bargains,** but for a jarl's ransom (rule 33). No peace, no tribute, no turning.
- **V3-3's mage** (a regiment of one, mana, casting by himself alone, by the same autocast as an unattended mage of yours) and **V3-2's** (a person who rides, waits and defends in `p.riders`): the north's mages are those, with other spells.
- `walls.js` `damage` and its ram rule: the giant uses them; nothing in them changes.
- **Supply as V1 has it,** except one rule: no forage before the Throne.
- `ARMY_CAP`, `TUNING` F, `checkBreak`'s 40%: unchanged.
- **Sworn houses fight in your host** (NORTH.md rule 8), in the homeland too.
- **No help for the north** beyond its table (`HOW_WE_BUILD.md` section 8): it casts by your rules, its giants follow battle rules, its jarls take honours by V3-7's rules, and nothing is sized to the player.

## Numbers (every value a draft)

**`GIANT`**, in `src/spells.js` beside `MAGE` (the battle's V3 numbers; `battle.js` already imports that file):

```js
// The frost giant in battle (draft, 2026-11-28; the combat sandbox's G1 to G5 tune these).
export const GIANT = {
  hp: 360,          // health
  hide: 0.3,        // share of every blow his hide turns (not stones, fire or spells)
  mobbed: 10,       // most men on him at once
  speed: 2.6,       // m/s in battle (spearmen 3.0)
  body: 1.6,        // m: an arrow or stone landing this near him hits him
  swing: 3.5,       // s between sweeps
  reach: 4,         // m
  arc: 2.1,         // radians in front of him (120 degrees)
  most: 4,          // men struck by one sweep
  dmg: 8,           // to each man struck, after armour, not halved by F
  knock: 3,         // m each man struck is thrown
  shake: 2,         // morale his regiment loses for each man struck
  batter: 150,      // a blow on a structure, through hitStructure(…, 'ram')
  batterEvery: 4,   // s
  fire: 2,          // fire and boiling oil on him
  frost: 0.5,       // frost spells' damage on him; they never slow him
  stone: 0.55,      // share of a thrown stone's dmg he takes on a direct hit
  worth: 30,        // spearmen, in auto-resolve and the battle's strength
  shock: [10, 6],   // morale to his side / the foe within 60 m when he falls
  scale: 3.2,       // drawing only, for the plain fallback looks
};
```

**In `src/world/north.js`:**

```js
// Rows of NORTH_WAVES gain (gate and camp as built):
{ gate: 100, camp: 100, frost: 0, frostLevel: 3, shaman: 1, giant: 0 },
{ gate: 140, camp: 140, frost: 1, frostLevel: 3, shaman: 1, giant: 0 },
{ gate: 200, camp: 190, frost: 1, frostLevel: 4, shaman: 2, giant: 0 },
{ gate: 320, camp: 260, frost: 2, frostLevel: 4, shaman: 2, giant: 1 },
{ gate: 450, camp: 350, frost: 2, frostLevel: 5, shaman: 2, giant: 2 },
{ gate: 600, camp: 450, frost: 3, frostLevel: 5, shaman: 3, giant: 2 },

// The homeland's waves. Fields it lacks (hostMax, relief, reliefReach, beyond, raid) are NORTH_WAVES'.
export const HOMELAND_WAVES = {
  first: 480,   // s after the Gate falls until the first homeland wave is told
  gap: 600, muster: 480, near: 2,
  waves: [      // throne: the Throne's men; jarl: each standing jarldom's
    { throne: 300, jarl: 200, frost: 1, frostLevel: 5, shaman: 1, giant: 1 },   // 900 with three holds
    { throne: 400, jarl: 250, frost: 2, frostLevel: 5, shaman: 1, giant: 1 },   // 1,150
    { throne: 500, jarl: 300, frost: 2, frostLevel: 6, shaman: 2, giant: 2 },   // 1,400: two hosts
    { throne: 600, jarl: 350, frost: 3, frostLevel: 6, shaman: 2, giant: 2 },   // 1,650
    { throne: 700, jarl: 400, frost: 3, frostLevel: 7, shaman: 2, giant: 3 },   // 1,900
  ],
};

export const HOMELAND = {
  salt: 4333,                                   // the homeland's own map stream: rng(seed + salt)
  jarldoms: { small: 3, normal: 3, large: 4 },
  jarlOut: 340, jarlSpread: 0.2,                // radius beyond the Gate; bearing spread either side (rad)
  steadingOff: 140, throneOut: 600, leg: 450,   // steading from its hold; the Throne beyond the Gate; the longest hold–Throne road
  meetWarn: 120, keepBack: 80,                  // the Fell meets a host marching on it this many s after the order; it leaves this many behind
  larder: 1 / 3,                                // stores a jarldom loses with its steading
  ransom: { base: 600, level: 100 },            // a jarl's ransom
  hoard: 3000,                                  // the King's gold, set when the homeland opens; only ransoms spend it
  hate: 40,                                     // "Held me and sold me back", never fading
  wagonsOut: 3,                                 // wagons a host before the Throne sends for by itself, at most on the road at once
  gateMages: { frost: 1, frostLevel: 5, shaman: 1 },
  warbandShaman: 2,                             // the Duke's warband's shaman, his level
  giants: true,                                 // false: every giant comes as 30 axemen, with a ram where a gate must be broken (rule 15)
};

// Characters, dealt to the jarldoms by the homeland stream (the howe only on large maps).
export const JARLDOMS = {
  fell: { named: '{b} Fell', walls: 'wood', temper: 'hothead', level: 4, guard: 450, giants: 3, frost: 1, frostLevel: 5, shaman: 1, stores: 600, defence: 1.6 },
  rime: { named: 'The Rime-tower of {b}', walls: 'stone', temper: 'schemer', level: 4, guard: 300, giants: 0, frost: 4, frostLevel: 6, shaman: 0, stores: 900, defence: 2.6 },
  hall: { named: '{b} Long Hall', walls: 'stone', temper: 'turtler', level: 5, guard: 700, giants: 1, frost: 1, frostLevel: 5, shaman: 2, stores: 1800, defence: 3.0, gate: 1.5 },
  howe: { named: '{b} Howe', walls: 'wood', temper: 'raider', level: 4, guard: 450, dogs: 1 / 3, giants: 0, frost: 0, shaman: 4, shamanLevel: 4, stores: 720, defence: 1.6 },
};

export const THRONE = {
  guard: 900, share: 150,                 // its own, and each standing jarldom's
  frost: 3, frostLevel: 8, shareLevel: 6, // its wizards, and each standing jarldom's one
  shaman: 2, giants: 2,
  stores: 1500, defence: 3.6, gate: 1.5,
  sally: { every: 300, warn: 90, men: 200 },
};

// What the north's mages know, by kind and level (V3-5's keys). frost = school 'wizard', shaman = school 'cleric', both north: true.
export const NORTH_SPELLS = {
  frost: L => ['bolt', 'chill', 'icewall', ...(L >= 5 ? ['blizzard'] : []), ...(L >= 7 ? ['strike'] : [])],
  shaman: L => ['bolt', 'mend', 'shield', ...(L >= 3 ? ['vigour'] : []), ...(L >= 5 ? ['renew'] : [])],
};
```

**`PLACE_KINDS`** (`realm.js`) gains `jarldom` (pop 0.6, gold 0.5, arms 2, defence 1.6, garrison 2), `steading` (pop 0.5, gold 0.3, arms 0.5, defence 1, garrison 0.5) and `throne` (pop 1, gold 1, arms 3, defence 3.6, garrison 3). A jarldom's own `defence` comes from its character.

**The bar** (set before measuring), on the homeland test worlds, three runs each, unwatched:
- a Gate left alone holds for about an hour, then falls (the orchestrator's ruling of 2026-11-29, in place of "a passive player loses the Gate to the first three waves": only one northern host comes at the Gate at a time; measured at minutes 54, 64 and 65);
- a host of 1,500 with no engines storming the Throne with three jarldoms standing loses 3 of 3;
- a host of 1,500 with four trebuchets, six mages and wagons, after taking two jarldoms, takes the Throne in at least 2 of 3.

Tune `THRONE`, `HOMELAND_WAVES` and `JARLDOMS` to meet it; change no rule for it.

## Checks (`src/checks.js`: "The north" gains 1 to 4 and 17; a new "Homeland" group holds 5 to 16 and 18)

1. **The maps are unchanged.** Before step 3, record every realm and beyond place's id, name, kind, x, z and roads for seeds 1, 7 and 42 at each size (`tools/fixtures/maps-v3-6.json`). After, the same seeds give the same, and the homeland is extra.
2. Every northern host carries exactly its row's frost wizards, shamans and giants (after `giantsOrNot`), and its announcement named them.
3. Doubling the player's men, gold and places changes no wave's men, mages or giants, in either stage.
4. No shaman ever has a `hold`: 50 settled fights on a throwaway world with a shaman on the beaten side.
5. Giants are only ever in `a.units` or a place's garrison: never in `riders`, never held, never wounded. A giant unit of count n seats as n regiments of one.
6. The homeland: the size's number of jarldoms, one steading each, every jarldom–Throne road ≤ `HOMELAND.leg`, and every homeland place reachable from the Gate.
7. A jarldom's guard is at least its floor while its jarl is free and no enemy is near; it is not made good while its jarl is held.
8. The shares: the Throne's guard floor is `guard + share × standing`; each homeland wave's men are `throne + jarl × standing` (before a two-host split).
9. No ransom offer is made for any northern person but a jarl.
10. Opening: after `northFalls` in the realm stage, `stage === 'homeland'`, every homeland place is the invader's and seen, and no winner is named.
11. In the homeland stage, the war is won only when the Throne is out of the north's hands, and then every northern place is free and no northern army is left.
12. An army blockading the Throne eats `EAT × (winter ? WINTER_EAT : 1)` a man; one blockading any other place, a quarter of that (as V1).
13. Every sally is told at least `sally.warn` before it marches out, none marches while a battle at the Throne is being fought, and none comes once the Throne's giants are dead.
14. With `HOMELAND.giants = false`, no giant is in any army or place, every giant a table would bring is one regiment of 30 axemen, and the Long Hall's and the Throne's rows have one ram each.
15. A save and reload gives back the stage, the homeland, every jarl, heir, held jarl and `sold:` trait, the Throne's shares and the sally clock.
16. A Part 2 save from before V3-6 loads, makes its homeland from its seed, and plays on in the realm stage.
17. **The north's mages learn nothing:** each knows exactly `NORTH_SPELLS[kind](level)` at his level when made, with no picks, forms or upgrades, and his xp never moves. A realm-stage wave's strength (men plus `mageWorth` and `GIANT.worth`) equals its V1 row's men, to within one regiment's rounding.
18. Before the Throne, a host of yours never has more than `wagonsOut` of its wagons on the road, and sends one whenever its food plus food on the way is under half its carts and a village can send.

## Done means

- **Part A in the combat sandbox:** fights G1 to G5 each watched once, and "Run all" over three seeds against their bars, with the numbers in the report and any tuning named. Screenshots: a giant's sweep, a giant at a gate, a giant falling to spears and horse.
- **Test worlds** (they flatter: for trying screens, not judging balance; `HOW_WE_DECIDE.md` section 4):
  - `?test=king` as built, for the waves with magic;
  - new `?test=homeland`: King, Part 2, every war camp broken and the Gate just taken, so the homeland has opened, with a host of 1,200 at the Gate with four trebuchets and two rams, and six mages (V3-2's helper);
  - new `?test=throne`: every jarldom yours, the same host before the Throne.
- **Played by hand,** in your own clone on your own port:
  - **the King test world, 40 minutes of game time:** waves 1 to 4 met, with a frost wizard seen casting, a shaman seen walking into the snow (or the fate set by console for one fight, said so), and a giant at a gate;
  - **the homeland test world:** the opening herald and the seen homeland; each jarldom tried (the Fell marching out to a field battle; the Rime-tower broken by trebuchets from out of the wizards' reach; the Long Hall's steading taken and the stores line falling); a jarl taken and his ransom card played both ways (save and reload); a homeland wave on the Gate;
  - **the Throne test world:** a sally met, then the storm fought by hand to the end card. Say whether the last ten minutes looked like the scene above, and what did not.
- **The measured bar** above, with each run's result.
- **The frame rate** in the Throne battle with 2,400 men, 12 mages and 2 giants: say what it held.
- `checks()` 0 fails on a fresh campaign, the King, homeland and Throne test worlds, `battle.html` and `sandbox.html`. No console errors on `world.html`, `battle.html` and `sandbox.html`.
- `DESIGN_NOTES.md`: "The homeland": the giant's rules, the north's magic in the waves, the map, the jarldoms and each one's character, the Throne, the tables, and what was tuned.
- The report says what was played by hand, what was scripted, and what was not seen.

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push after each step (`git pull --rebase origin main` first); a commit needs no browser. Do not load the game, run `checks()` or play between steps, except the one mid-way check named in step 1.

Needs: V3-3 Part A for step 1; V2-1, V2-5, V3-2, V3-3 Part B and V3-5 (the spell keys) for steps 2 and 3.

1. **The giant.** Part A: `TYPES.giant`, `addLone`, rules 1 to 13, `GIANT`, the look chain and `giantsOrNot` (rules 14 and 15), the five sandbox fights and `battle.html?giants=`. **The one mid-way check:** G1 to G5's bars, once, by "Run all". Everything after this stands on the giant's numbers.
2. **The north's magic.** Part B: `makeNorthMage`, `NORTH_NAMES`, `NORTH_SPELLS`, the shaman's branch in `fates`, the rows' new columns, `raiseHost` taking and making mages, the Gate's mages, the warband's shaman, the announcement lines.
3. **The homeland.** Record check 1's fixture first. Then rules 26 to 43: `generateHomeland`, the kinds and `LAYOUT_AS`, `joinLand` out of `beginPart2`, `openHomeland`, jarls and heirs, the ransom exception, the characters, guards, larders and shares, `waveTable`, the Throne, sallies, no forage, the win.
4. **What the player sees, the test worlds and the checks.** Every card, line and herald above; the two test worlds; checks 1 to 16 written.
5. **The checking pass, once, then revise.** Everything in Done means. Revise what it found and re-check only what changed. `DESIGN_NOTES.md` and the report.

## Art and sound

- **The frost giant:** still being made; a first version is on `main` (`unit.frostgiant`, rig `giant`). Still needed: a deep footfall, a sweep's thud and a fall's crash (CC0, or Breachline's `sfx/` first), and the map's walking giant beside a banner (the same model, small).
- **The north's mages:** `unit.mage_frost`, `unit.mage_frost_f`, `unit.mage_shaman`, on `main`.
- **Places:** a jarldom is a castle in Norrhold's look (the Gate's timber and stone, as `generateBeyond`'s holds are); the Throne is the Gate's stone at Kingsbridge's size. No new building model is required. A throne hall at the keep would be a delight, not a need.
- **Portraits (Codex briefs):** four jarls, King Askar, a frost wizard and a shaman (2D, as V2-2's).
- **Icons:** `giant`, `jarldom`, `throne`.

## What this spec assumes of the other V3 specs

- **V3-1:** the north digs no wyrdstone and founds no Academy (its rule 38). The homeland holds no lode.
- **V3-2:** a mage is a person with `p.magic`; a mage waiting in a place defends it.
- **V3-3:** a mage is a regiment of one (`lone`); `addMages` becomes `addLone`; every side's mages left alone cast by one plain autocast, and the hand (rule 37) is the sandbox's only; friendly fire is for a player's hand alone; spells stop at standing walls. V3-3 rule 38 agrees (since `e2b727b`). Its autocast is by school: a wizard attacks first, a cleric protects first.
- **V3-4:** the north's frost wizards are `school: 'wizard'` and its shamans `school: 'cleric'`, each with `p.magic.north = true`, which no house can train and which build no great work (V3-4's own ask, taken).
- **V3-5:** the keys `chill`, `icewall`, `blizzard`, `strike`, `mend`, `shield`, `renew` and `vigour`. Ice wall blocks a gap for a while and can be broken by blows, stones, Earth spells or fire (V3-5 is adding fire, after the review of 2026-11-28). Earth magic may break walls (so it can breach the Throne, rarely). If V3-5 names them otherwise, use its names.
- **V3-7:** jarls take honours by the same rules as captains, from their table level, and a jarl's path follows his leaning; King Askar has standing 5 and the `hold` path (V3-7 rule 4). Both were cleared by the creator on 2026-11-28.

## For the creator

1. **V1's end at the Gate becomes the opening of the homeland.** Taking every war camp and the Gate no longer wins; it opens Norrhold, and the Winter Throne is the win. **Recommended: yes**, as decided ("that homeland is V3's end"). V1 players' saves carry on into it.
2. **The north's mages and giants come by its table, as its men do, not from wyrdstone.** That is the north being "more magical", and nothing is sized to you; but under your rule that every help for the AI is cleared by you, it is put to you. **Recommended: yes.** The jarls' levels (4 or 5) are in the same table, and their honours follow from them by V3-7's rules for any captain; King Askar takes none.
3. **When northern magic first shows:** a shaman with the Duke's warband, a shaman with the first wave, frost wizards from the second, giants from the fourth. **Recommended: as written.**
4. **A jarl taken: gold or a crippled hold.** Take his ransom and he comes back for the place that held him; keep him and his hold has no jarl. **Recommended: as written.** The north has no income, so the gold comes from a hoard of 3,000 set when the homeland opens, spent on nothing but ransoms.
5. **The holds in any order**, all one march from the Gate, against a fixed run one behind another. **Recommended: any order.** Each hold is its own wall, and choosing which to break first is a real decision.
6. **Supply is asked only at the Throne** (nothing grows there), not by an always-winter homeland. **Recommended: yes**, so your cut of the frozen-marches stage stands.
7. **If giants must be cut:** each comes as a regiment of 30 axemen (his worth), with one ram where a gate must be broken. A ram and a frost mage, as you leaned, would turn the Fell's march-out and the King's sallies into rams in a field battle. **Recommended: axemen.** The giant model is being made (a first version is on `main`), so this is unlikely to be needed.

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- A giant is a unit, not a person: no name, no capture, no wounds.
- Wave magic comes from the Gate's share, not the camps'.
- The north's mages who survive come back in later waves; the table sets the count, not the pool.
- A jarldom's mages and giants are never made good; its men are.
- A jarl has one heir, not a family of six.
- The Gate taken back by the north does not bring the realm stage back.
- The King is a lord rider with no sheet; his fate is only words on the end card.
- The Fell's march-out is its only AI decision; the other holds sit behind their walls.
- A host before the Throne sends for its own wagons (rule 40); nowhere else does a host do so.
- Homeland seasons are the realm's.
- The homeland's last wave row repeats, as V1's does.
