# Spec: the Mage (V3-2)

Opus, 2026-11-28, for a Sonnet builder. Sources: `V2_V3_DESIGN.md` (V3 sections 3 and 4, "More decisions": "Mages are treated like captains", "Mages between battles"), `V2_V3_BUILD_PLAN.md` V3-2, the V3 asset scout's report (side-session notes, `v3-assets-report-2026-11-28.md`), and the code on `main` at `ab420c6`. Not yet reviewed by the creator or a second designer.

**What this spec builds on:**
- **V2-1** (`specs/V2_1_CHARACTERS.md`): every person is a record in `w.people`.
- **V2-5** (`specs/V2_5_CHARACTERS_IN_ARMIES.md`):
  - who rides is `a.riders`;
  - one fate table for everyone after a fight;
  - one shape of capture (`hold`) and of wounds (`hurtUntil`);
  - one ransom loop.
- **V3-3 Part A** (`specs/V3_3_SPELLS.md`): the mage's battle unit, `TYPES.mage`, and `src/spells.js`.

**What builds on this spec:** V3-1's Academy calls `makeMage`, the one way a mage comes into the world. Build V3-2 before or with V3-1. Until the Academy exists, the test worlds and a console helper make mages.

## Why

- **The design** (`V2_V3_DESIGN.md`):
  - "Every mage is a single named unit: one powerful character on the field."
  - "The first mage is a big event."
  - "Anyone can become a mage, and becoming one is what names them (a villager sent to the Academy gets a name and a history from that day)."
  - "Mages are treated like captains: they can be captured, ransomed, befriended and ride with hosts, but cannot hold a town or marry unless raised to a lord. A mage raised to a lord rides a horse (a mounted mage model) and keeps his spells."
  - "Rival houses train mages by the same rules."
- **Thirty of them must not be a chore.** A realm at its limit has about thirty (V3-1). Putting them in hosts, keeping them alive and getting them back when taken must use the rows and rules every person already uses (V2-5). There is no mage screen.
- **Each is worth a stone you had to fetch** (V3-1). Losing one must hurt, so death and capture are real. Getting him back must also be possible, so capture is likelier than death, as for a captain.

**The goal: a mage is one named person, made from one of your villagers with a stone you had to fetch, who rides with your hosts like a captain and wins fights at range, and whom a charge can take from you.**

## The rules

### The person

1. **A mage is a person** (V2-1's `w.people`) of `kind: 'mage'`, with a magic block, `p.magic`:

   | Field | Meaning |
   |---|---|
   | `level`, `xp` | As a captain's: `captainLevel(xp)` (`battle.js`) |
   | `spells` | The keys of the spells he knows (`SPELLS` in `src/spells.js`), in the order he learned them |
   | `school` | `'mage'` now; V3-4 sets `'cleric'`, `'wizard'` or `'sorcerer'` |
   | `made` | `{ at, place }`: when and where he was made (the Academy's place) |
   | `from` | The village he came from (a place id) |
   | `casts` | `{ [spell]: n }`, how often he has cast each; V3-5's upgrades read it |

   `addPerson(w, rec, 'mage')` is how he enters the world, as for anyone. V2-1's list of kinds gains `'mage'`. The block, not the kind, is what makes him a mage: a mage raised to lord keeps it (rule 17).
2. **Anyone can become a mage**: a villager of yours, or of a house, from the town where the Academy stands. V3-1 says what it costs and how long it takes.
3. **`makeMage(w, place, side)`** in a new file `src/world/mages.js` is the one way a mage is made. It is called by V3-1's Academy when a training is done, and by the test worlds. It:
   - takes one person from the town's people: `population` falls by one, through the same call a levy uses to take a man;
   - makes the person (rule 4);
   - puts him in that place's `p.riders` (V2-5: people waiting at a place);
   - tells the world (rule 4's lines).
4. **Becoming a mage names him.**
   - **Name:** a first name from V2-2's name table, rolled by V2-2's `roll(w, pid, k)` (never `w.rand()`), then "of" and his home village: "Maud of Ashford".
   - **Sex:** rolled the same way, even. The model follows it (rule 20).
   - **First memory:** "Left Ashford for the Academy at Kingsbridge" (`{ at, text }`).
   - **Log:** "Maud of Ashford is a mage of your house."
   - **Chronicle:** "Maud of Ashford, a villager of Ashford, became a mage at Kingsbridge."
   - **V2-8's ladder, in one line:** if V2-8 has already given this villager a record (a named veteran), that record becomes the mage (`kind` and `p.magic` set on it, his name and history kept), as knighting keeps the man (V2-1 rule 3). Otherwise he is a new person.

### In battle

5. **He fights as V3-3's mage,** a regiment of one (`TYPES.mage`). V2-5's `seatRiders` gives each mage rider his own regiment (V3-3 rule 43) and sets, from his record:
   - **Health:** `MAGE.hp + MAGE_T.hpLevel × (level − 1)`.
   - **Mana:** `manaMax = MAGE.mana + MAGE_T.manaLevel × (level − 1)`.
   - **Spells:** `r.spells = p.magic.spells`.
   - **His standard attack is the bolt** (V3-3 rule 19), with its own projectile in `b.missiles`: a small bright ball and trail, aimed at one man, ignoring armour, costing nothing.
6. **Every mage starts with the bolt and three basic spells,** one from each focus: **Mend** (a small heal), **Firebolt** (a small elemental spell) and **Wither** (a small curse). Each is the first spell of a branch in the decided table.
   - **When he takes a school, he keeps the bolt and that school's own basic only, and loses the other two for good** (creator, 2026-11-28, decided: "once a mage picks a specialty they should lose the unrelated skills. so just keep the basic from their new tree"): a cleric keeps Mend, a wizard Firebolt, a sorcerer Wither. From then on he grows by his school's tree (V3-4, V3-5).
   - This is also what keeps the schools apart when left alone: a wizard or a sorcerer has nothing to heal with, so his autocast attacks (V3-3 rule 21).
7. **Wither** is added to `SPELLS` in `src/spells.js` (V3-3 has the other two):
   - **Numbers:** `wither: { name: 'Wither', mana: 25, cd: 10, wind: 0.8, range: 80, men: 12, dps: 1.5, lasts: 10, morale: 0.5, ai: 0.9 }`.
   - **What it does:** a regiment, at once. Its `men` men nearest its centre each take `dps` a second for `lasts` seconds (ignoring armour, cut by Shield). The regiment loses `morale` a second while it lasts.
   - **Look:** `impact-blight.png` under the regiment, tinted green-black (`fx.js` already tints Breachline-style sheets by a colour ramp, `TINTS` in Breachline's `fx.js`; copy the ramp idea).
   - **Sound:** `curse` (Breachline, lentikula, already copied by V3-3).
   - **Casting by himself:** it is one of V3-3 rule 21's attack spells, with no test of its own: cast on the nearest enemy regiment in range when it is the dearest attack spell he can pay for (it ties Firebolt at 25 mana; `SPELLS` order breaks the tie). Its wind-up (0.8 s) makes it a quick spell when he is pressed.
   - **Its test for the hand** (V3-3 rule 22, the sandbox only): an enemy regiment in range with at least 12 men, in melee with ours or within 50 m of ours, not already withered.
8. **Experience.**
   - **A battle he fought in:** `xp += 2 × his kills (bolt and spells) + MAGE_T.winXp if his side held the field + healing done / 20`. This is written by V2-5's `riderReport` for a mage, before fates, as for a captain.
   - **Waiting at the Academy:** a plain Mage gains `MAGE_T.studyXp` (4) a minute, up to the xp of level `MAGE_T.studyTop` (3): level 2 in about 10 minutes, level 3 in about 40, about one battle's worth every half hour. Beyond that he has to fight. This is the design's "slowly gains experience while he stays at his class's great work"; V3-4 moves it to his class's building.
   - **What a level gives in V3-2:** health, mana and worth (`MAGE.perLevel` in auto-resolve), nothing else. A new spell a level is V3-5's.
   - A new level is a log line ("Maud of Ashford is now a mage of level 3") and a memory.
9. **Weak to melee and to a charge,** by V3-3 rules 4 and 5 (`TUNING.crowd` does not apply to a lone man). The numbers are V3-3's, as the sandbox tunes them (`MAGE.hp` 40 at level 1 when this was written); this spec restates none of them. What holds whatever the tuning:
   - a full heavy cavalry regiment that reaches him kills him within 5 s and loses 2 to 4 riders, most of them to the Firebolt he throws as it comes (V3-3 rule 5's bar);
   - knights kill him on impact;
   - swordsmen and spearmen take longer, but kill him;
   - each level adds `MAGE_T.hpLevel` health: about one more blow of each at level 5.

   The sandbox's fight 2 is the test (V3-3 check 5).
10. **What protects him by default,** so that you never have to babysit him (V3-3 rule 6):
    - he stands 30 m behind the centre of his side's foot line;
    - he steps back 30 m from a melee regiment coming within 25 m, at most once every 6 s;
    - foot of his side with no order go for whoever is striking him.

    He has no guard of his own, and you can still send him anywhere. Against a cavalry charge none of this saves him, and it should not. That is the answer the enemy sees coming.

### In the realm

11. **He rides with hosts as a rider** (V2-5 `a.riders`). His row on the Muster sheet, in V2-5's words:
    - "Maud of Ashford, mage, level 2 · the bolt, Mend, Firebolt, Wither · weak to horse; may be taken or fall".
    - **One choice for all who wait.** The Muster sheet has one mage line, folded whenever there are more than three: **"Mages: 11 ride (6 here, 5 at Stowe) ▸"**, with one tick that rides or keeps back every free mage of yours **wherever he waits**. It unfolds to each one's row and tick, for the player who wants to keep one back. (2026-11-28 review: mages scattered over five places and the hosts rode short with nothing to say so.)
    - **The default is ticked:** every free mage of yours rides, best level first. This is unlike V2-5's other riders, who are not ticked.
    - **Those waiting elsewhere come to the muster** the way men raised from your other villages do (`muster.js`'s arriving men): they set out when the muster is called and ride when they arrive. A host that marches before they arrive leaves them waiting at the muster place, and the line says so: "2 mages still on the road from Stowe".
    - **The army card** counts them in its riders line: "Rides: Captain Hale (3) · 3 mages". Hover lists them.
    - A host may carry any number of mages. They are people, not men, so they do not count against the host's cap (Muster and "Army caps by rank").
12. **Where he waits.** A mage not riding waits at a place, in its `p.riders`, as every rider does under V2-5:
    - at the Academy's place when he is made;
    - wherever his host last stood when it went into garrison.

    **The realm says where they are, in one line:** the Realm screen's people list (V2-1) and the Academy's panel both show "Mages: 11 (Ashford 6, Stowe 5)", and the Muster line above gathers them. Nobody has to hunt for the third mage.

    **A mage waiting in a place defends it.** V2-5's `seatRiders` seats the place's riders for the defence in a village fight, so he becomes a mage regiment there (casting from the walls; V3-3 rule 39). Gaining xp is rule 8's, only at the Academy.
13. **Fates, capture and ransom: the captain's.** A mage is **sworn** in V2-5's fate table:
    - struck down: killed 0.5, else hurt or taken;
    - standing on a beaten side: taken 0.33.

    Held, hurt and freed by V2-5's one shape (`hold`, `hurtUntil`, broken out by taking the place that holds him).
    - **Ransom:** `RIDE_T.ransom` gains `mage: 200 + 60 × level`. That is dearer than a captain (60 + 45 × level), because a mage cost a stone.
    - **The north never ransoms** (V2-5's loop skips Norrhold). A mage taken by the north comes back only by taking the place that holds him. Say so on the line: "held at the Gate (the north does not bargain)".
    - A held mage casts for nobody. No one can turn him.
14. **A fight settled by numbers.** V2-5's `fates` already handles mages, as riders. On each side, a mage is down with chance `lossShare × RIDE_T.resolvedDown` and never hurt; then the table. Auto-resolve's odds count him by V3-3 rule 44 (`mageWorth`).
15. **Friendship.** V2-3's ties from shared battles apply to a mage like anyone who rides (V2-5 rule 6.6 calls them). A mage who fought beside your lord at Rookdale may become his friend, by V2-3's rules and numbers. There is nothing mage-only.
16. **No town, no marriage.** While `kind` is `'mage'`:
    - he is not offered a place: `World.grant`, the place card's "Give it to …" buttons and V2-2's lists skip mages;
    - he is never a match (V2-2's marriage rules skip `kind: 'mage'`);
    - he sits on no council (V2-3).

    The way to any of that is rule 17.
16a. **A mage is made for good, and draws no pay** (creator, 2026-11-28, decided: "yeah they draw no pay, because they can't be disbanded, they can never return back to work, like mercenaries, household guards and knights (if not already in, we should add this, can't unknight a knight ya know)"):
    - **He can never be stood down into a villager.** No button, order or rule turns a mage back into one of the people: not the Muster, not a disband, not a host breaking up, not hunger or an empty treasury. A host that disbands leaves him waiting at the place, in its `p.riders` (rule 12). `makeMage` is the only change of kind into a mage, and nothing changes him back; only rule 17 changes him again, to a lord who keeps his magic.
    - **He draws no pay**, ever, in gold or food. His price is the stone and the fee (V3-1), paid once. That is the reason he cannot go back to work: he is like hired men, the household guard and knights, who also cannot return to the village (`Town.disband` in `src/economy.js` stands down only levies and the retinue, and sends the household away with nobody joining the village). Nothing changes for them.
    - **He leaves the realm only by dying.** Taken, he is held and ransomed (rule 13); never released into a village.
    - **The Academy's panel and the mage's own card say it once**, in the same words: "A mage is made for good: he draws no pay and never goes back to the fields."
17. **Raised to a lord.** Raising a mage to lord uses the button that knights a captain (`World.knight`, `knightable`, `KNIGHT_LEVEL` 3), "Raise Maud of Ashford to lady of <place>". It turns the mage's own record into a vassal (V2-1 rule 3, `makeVassal(w, p, person)`): `kind: 'vassal'`, and `p.magic` stays.
    - **As a vassal**, he holds the place, can marry (V2-2), sits on councils (V2-3), and has a vassal's temper, opinion and wants, like any knighted captain.
    - **In battle**, he rides as a **mounted mage**: his own regiment of one of a new type, `magelord`. It is `TYPES.mage` plus:
      - `mounted: true`;
      - `speed: 7`;
      - `hp` +25;
      - spacing and depth of a horseman;
      - `look: 'magelord'`, falling back to `'lord'`.
    - He keeps his spells and mana.
    - **He also gives a vassal's command in person** (V2-5 rule 4: level `1 + title`), measured from where his regiment stands.
    - **Mounted means he can outride foot** and get clear of most charges, but light cavalry still run him down, and spearmen's `vsMounted` bites him.
    - **His fates** are V2-5's for a vassal (sworn).
18. **Rivals train and use mages by the same rules.**
    - **Making them:** a house that holds an Academy (V3-1 says how houses get one) trains mages there by the same cost, time and cap as you (V3-1). Its mages are people of its side.
    - **Riding:** V2-5's `ridersFor(w, side, host)` gains one line. A house sends every free mage waiting at the place its host musters from with any host of `RIDE_T.mageFrom` (150) men or more, and the rest stay to defend. The same default as yours (rule 11).
    - **In battle,** its mages cast by V3-3's autocast alone (V3-3 rules 21 and 35). The battle AI places them and gives them no cast orders.
    - **Capture and ransom:** its mages are taken and ransomed by V2-5's loop; a house pays for its mage when it can, as for a captain.
    - **No help:** no free mage for a house, no cheaper training, no mage that ignores the cap (`HOW_WE_BUILD.md` section 8).
19. **The north** brings its own magic in V3-6: shamans that cannot be captured, and frost wizards. They will be persons with a `p.magic` block of their own school, marked `p.magic.north = true`. This spec's rules on spells, xp and study do not apply to them (V3-6 sets their spells). Nothing in V3-2 is for Norrhold. A mage of yours taken by the north follows rule 13.
20. **His look.**
    - **On foot:** a robed man, or for women the Quaternius Witch, from the model session's bake. The model keys are whatever that session names; this spec calls them `unit.mage` and `unit.magef`. `lookChain('mage')` falls back to `'folk'` until they exist, and a woman (`p.sex === 'f'`) uses `'magef'` first.
    - **A staff** in the weapon slot.
    - **Casting:** the KayKit `Ranged_Magic_Shoot` and `Ranged_Magic_Spellcasting` clips (`assets/scout/anims/kaykit-rig-medium/Rig_Medium_CombatRanged.glb`). `skin.js` retargets the KayKit rig already but loads only its Tools and General files, so add CombatRanged.
    - **Mounted** (rule 17): the lord party's rider in the mage's robe, on the 2018 horse. Casting from the saddle has no clip: he plays `Ride_Idle` while casting until one is made from `Ride_Idle`'s legs and `Ranged_Magic_Shoot`'s arms (the asset report's plan).
    - **His portrait** is initials on his house's colour (V2-1's default) until the portraits in Art exist.
21. **Saves.** A mage is a person, so V2-1 already saves him. `p.magic` rides along. A save from before V3-2 has no mages and needs no migration. Bump `saveslots.js` `VERSION` only if a field needs filling on old people. On 2026-11-28 none does.

## What the player sees

- **The first time** a mage is made: V3-1's moment, a herald and a card.
- **Each one after:** a log line, "Maud of Ashford is a mage of your house," and a chronicle line.
- **On the Muster sheet:** the mages' rows, folded into one line past three (rule 11).
- **On the army card:** "Rides: Captain Hale (3) · 3 mages".
- **In battle:** V3-3 (cards with Health and Mana, the spell bar).
- **After a battle,** in the report's riders lines (V2-5):
  - "Maud of Ashford killed 14 and healed 120. She is now level 3."
  - Or: "Maud of Ashford fell at Rookdale." / "Maud of Ashford was taken at Rookdale. She is held at Stowe."
- **On the place card where mages wait:** "Here: 4 mages" in the existing riders line (V2-5). Hover lists them with their levels.
- **Ransom cards:** V2-5's, with the mage's name and price.
- **Knighting:** a mage of level 3 or more appears in the knighting list with "(mage)" after his name. The card says "She keeps her spells and rides to war on horseback".

## Rules that stay

- **V2-5's shapes:** one rider list, one fate table, one hold, one ransom loop. A mage is never a second path through any of them.
- **The captain's rules:** a captain is not a mage, and a captain cannot become one, except through V2-8's ladder (rule 4) by being sent to the Academy as a villager would be. Decided by the recommendation (For the creator 3): a captain stays a captain.
- **A mage is never in `a.units`.** Men are units; people are riders.
- **Armies' caps count men only.**
- **No active ability for any person but a mage** (V2's passive-only rule).
- **Nobody goes back down:** hired men, the household guard and knights already cannot be stood down into villagers; a mage joins them (rule 16a).

## Numbers (`MAGE_T` in `src/world/mages.js`, every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `hpLevel` | 3 | Health a level above 1 (battle `MAGE.hp`, 40 at level 1 as tuned) |
| `manaLevel` | 8 | Mana a level above 1 (`MAGE.mana` is 100) |
| `winXp` | 20 | Xp for a battle his side held the field in |
| `studyXp` | 4 a minute | Xp while waiting at the Academy: level 2 in about 10 minutes, level 3 in about 40 (one battle's worth every half hour) |
| `studyTop` | 3 | The highest level waiting can reach |
| `RIDE_T.ransom.mage` | 200 + 60 × level | His ransom (in V2-5's table) |
| `RIDE_T.mageFrom` | 150 | A house sends its free mages with hosts this big (in V2-5's table) |
| `magelord` | as `TYPES.mage`, `mounted`, `speed` 7, `hp` +25 | The mounted mage (in `TYPES`, `battle.js`) |
| `SPELLS.wither` | rule 7 | The basic curse (in `src/spells.js`) |

The cost of making a mage (gold, wyrdstone, time) is V3-1's (`WYRD_T`). The battle numbers are V3-3's (`MAGE`, `SPELLS`).

## Checks (`src/checks.js`, the "Magic" group)

1. Every person with a `p.magic` block not marked `north` has `level ≥ 1`, `xp ≥ 0`, `level === captainLevel(xp)`, and every key of `spells` in `SPELLS`. An unschooled mage (`school` `'mage'`) knows `'bolt'`, `'mend'`, `'firebolt'` and `'wither'`. A schooled one knows `'bolt'` and his school's basic (cleric `'mend'`, wizard `'firebolt'`, sorcerer `'wither'`) and **neither of the other two**.
2. No person of `kind: 'mage'` holds a place, is married, sits on a council, or is in any army's `units`.
3. Every mage is in exactly one of:
   - an army's `a.riders`;
   - a place's `p.riders`;
   - held (`hold`);
   - mending at home;
   - or dead.
4. `makeMage` takes exactly one person from the town: the town's people fall by one and `w.people` grows by one (or, with V2-8's record, stays the same and that record gains `p.magic`).
5. In a battle with a mage rider, his regiment's `manaMax` and health match rule 5 for his level, and `ridersOf` reports him.
6. A mage raised to lord is the same `pid`, `kind: 'vassal'`, still has `p.magic`, and in a battle rides as a `magelord` regiment.
7. A house's mages ride by `ridersFor` and no house has more mages than V3-1's cap allows.
8. A save and reload gives back every mage, block and all, `pid` for `pid`.
9. A mage is never stood down (rule 16a): in a test world, disband the host he rides with, empty the treasury and starve the place he waits at. He is still `kind: 'mage'`, the town's people do not grow by one, and no gold or food was ever paid to him.

## Done means

- **On the Duke test world** with two mages given by a test helper (`makeMage` at the test world's city), played by hand in your own clone and port:
  - muster a host with them (the folded line, the default ticks);
  - march and fight a field battle; see them cast by themselves, then cast by hand and as a group;
  - read the battle report's lines;
  - have one taken (lose a battle on purpose, or by console on a throwaway copy) and ransom him;
  - raise a level-3 mage to lord and see him ride as a mounted mage;
  - see a house's mage in a battle against you.
- **Screenshots:** the Muster row, the army card, a mage in battle (placeholder or new model), the report lines, the knighting card.
- `checks()` 0 fails on a fresh campaign, the Duke and King test worlds, and `battle.html`.
- `DESIGN_NOTES.md`: a "Mages" section saying what a mage is (a person with a `p.magic` block), how he rides, what becomes of him, and what V3-1, V3-4 and V3-5 add.
- The report says what was played and what was set up by script.

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push as you go, at least once per step, so a stop loses nothing (`git pull --rebase origin main` first); a commit needs no browser. Do **not** load the game, run `checks()` or play anything between steps. This spec needs no mid-way check: every step stands on V3-3 Part A, already checked.

Needs V2-1, V2-5 and V3-3 Part A built.

1. **The person.** `mages.js`: `makeMage`, `MAGE_T`, `p.magic`, names and history, the log and chronicle lines, the test-world helper.
2. **In battle and in the realm.** `seatRiders` gives a mage his regiment (V3-3 rule 43); `riderReport` for a mage (xp, rule 8); Wither (rule 7); the Muster's folded line and defaults (rule 11); the army and place cards; waiting and defending (rule 12); fates and ransom price (rule 13); auto-resolve (rule 14 with V3-3 rule 44).
3. **Raised to lord, rivals and the look.** `magelord` and knighting a mage (rule 17); `ridersFor`'s line (rule 18), with V3-1's cap or a stub cap of 10 a city until V3-1 lands (say which); the model session's mage models and casting clips if they are on `main` (rule 20), else the placeholder, said so.
4. **The checking pass, once, then revise.** Checks 1 to 9, the play in Done means, the screenshots. Revise what it found and re-check only what changed. DESIGN_NOTES and the report.

## Art

- **3D (the model session is building these now; never Codex for 3D):**
  - the robed man;
  - the Witch for women;
  - the mounted mage;
  - the staff;
  - the casting clips retargeted;
  - later, a casting-from-the-saddle clip.
- **2D portraits (Codex briefs):** 4 generic mage portraits, a man and a woman, young and grown, in an undyed robe so any house can use them (like V2-2's lesser families). The class robes are V3-4's.
- **The bolt** is made in code (V3-3).

## For the creator

1. **Do all free mages ride with a host by default?** **Recommended: yes.** A mage left at home does nothing but study slowly, and thirty ticks would be a chore. Untick one to keep him back. *No answer (2026-11-28): the recommendation stands.*
2. **When a mage is struck down, half die and half are taken or hurt** (the captain's odds). **Recommended: as written.** The other way is never killed, only taken, which makes him safe; or always killed, which makes the first mage too fragile to risk. *No answer (2026-11-28): the recommendation stands.*
3. **Can a captain become a mage?** **Recommended: no.** A mage is a villager who went to the Academy. A captain who wants magic stays a captain. This keeps "becoming one is what names them". *No answer (2026-11-28): the recommendation stands.*
4. **Mages draw no pay? Decided, 2026-11-28: yes, and it is now a rule.** The creator: "yeah they draw no pay, because they can't be disbanded, they can never return back to work, like mercenaries, household guards and knights (if not already in, we should add this, can't unknight a knight ya know)" Rule 16a: a mage is made for good and can never be stood down into a villager.

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- A mage's name is "<first name> of <home village>", as V2-2 names your kin.
- His sex is rolled even.
- He has no traits of his own in V3-2; captains' traits are not his.
- His xp formula is new (rule 8), not `captainReport`'s, because his kills are few and his healing counts.
- A mage made for a house comes from the people of the house's Academy town, as yours do.
- The magic block stays on a mage raised to lord; nothing else in the vassal rules changes for him.
- A held mage cannot be used by his holder.
- Mages are not counted against any army cap.
