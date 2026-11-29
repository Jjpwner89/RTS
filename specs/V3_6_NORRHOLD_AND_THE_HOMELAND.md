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

   It plays the giant's swing clip, a deep thud and the existing `clash`. He does not strike as a man does: `dmg: 0` keeps him out of the ordinary melee loop, and `updateGiant(r, dt)` does his sweep.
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
    - `frostgiant` (the model session's reshaped man, in progress);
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

**Part C, the homeland, follows in the next commit.**
