# Spec: the three schools and their great works (V3-4)

Opus, 2026-11-28, for a Sonnet builder. Follow it literally. Sources: `V2_V3_DESIGN.md` (V3 section 4, "Spells (final)", "Mages between battles"), `V2_V3_BUILD_PLAN.md` V3-4, the V3 asset scout's report (side-session notes, `v3-assets-report-2026-11-28.md`), and the code on `main` at `eafbc74`. Not yet reviewed by the creator or a second designer. Read `HOW_WE_DECIDE.md` and `HOW_WE_BUILD.md` first.

**What this spec builds on:**
- **V3-1** (`specs/V3_1_WYRDSTONE_AND_ACADEMY.md`): the Academy, `mageCap`, `mageCount`, `isCity`, and the `greatRule(kind)` switch in `world.js`.
- **V3-2** (`specs/V3_2_THE_MAGE.md`): a mage is a person with a `p.magic` block (`level`, `xp`, `spells`, `school`, `casts`); `school` is `'mage'` for a plain Mage; study xp (`MAGE_T.studyXp`, up to `studyTop`); a mage waits at a place in `p.riders`.
- **V3-3** (`specs/V3_3_SPELLS.md`): the mage in battle, `SPELLS`, the card, the spell bar.
- **V2-5**: riders, `p.riders`, `free(w, p)`, the Muster's rider rows.

**What builds on this spec:** V3-5 (the spell trees) gives each school its spells and reads `p.magic.school` to know which tree a level opens.

The word in the design file is "class". This spec says **school** everywhere a player reads it, because "class" means something else to many players and "school of magic" says what it is. The code field is V3-2's `p.magic.school`.

## Why

- **The design** (`V2_V3_DESIGN.md`):
  - "The Academy trains a Mage: the basic bolt, and one basic spell from each of the three focuses."
  - "A Mage can then be trained up into one of three classes, each at its own great work, as a levy is trained up into a drilled or elite soldier."
  - Cleric at the Cathedral (healing and support), Wizard at the Observatory (elemental damage), Sorcerer at the Conclave (disruption). "These three are the only classes."
  - The great works' own benefits: the Cathedral's as in V1 (mood; the houses think better of you); the Observatory's "crafting workshops in the realm work 5 to 10% faster"; the Conclave's "better spies and schemes".
  - "No special peacetime effects. Instead a mage slowly gains experience while he stays at his class's great work. The trade-off: keep him where he is useful in the field, or leave him at his building to grow."
- **What the code says today:**
  - **Training up already has one shape.** A knights' hall and a barracks share `trainsAt(b)` (`src/economy.js`): a building takes men who qualify (veterans), a fee each, and time, one batch at a time (`hall.training`), and says why it cannot (`trainCheck`). Houses do the same in `World.trainAt` (`src/world/world.js`). Schooling a mage is the same shape for a man of one: a building, a fee, a time, one at a time, and a reason when it cannot.
  - **A great building has one gate.** `Town.canPlace` asks `this.greatRule?.(kind)` for any `great: true` building, then requires 100 people. V3-1 makes `greatRule` switch on kind. The two new works join that switch. No new kind of gate.
  - **Workshop speed has one place.** `Town.speed(b)` (`SPEED[this.lv(b)]`) times every gather and every recipe in your villages; a house's places run their recipes in `holdings.js` `runEconomy`. The Observatory multiplies both, for buildings of `group: 'Craft'`.
  - **Spies have one place.** `World.spyCost`, `spyRisk`, `sendSpy`, `tickSpies` and `holdings.js` `report`. The Conclave changes their numbers and adds one line to the report.
  - **Schemes have two places.** The `scheme` event (`src/world/events.js`: a schemer house's gold turns one of your captains) and V2-4's accusation (`specs/V2_4_ACTIONS.md` 3.2, belief by `believeGap`). The Conclave weighs both.
- **The creator fears bloat, and thirty mages must not be busywork.** So this spec adds:
  - two buildings, each a great work like the Cathedral;
  - on each school's building, **one button and one toggle**, as the Academy has its one toggle;
  - on a plain mage's page, one line of three buttons.
  - No mage screen, no queue, no per-mage setting.

**The goal: a Mage becomes a cleric, a wizard or a sorcerer once, for good, at a great work you had to build, and the realm you make out of those choices fights in its own way.**

## The three schools in one line each

This is the test that the choice is real. Each is good at something the others are not, and pays for it.

| A realm of only… | Good at | Bad at |
|---|---|---|
| **Clerics** | Long fights: its hosts lose fewer men, hold their nerve, and shrug off enemy magic. The Cathedral keeps the houses and its people content. | Killing. A cleric's only harm is the bolt, so its mages can do nothing to a wall, and an enemy that will not close with it is never beaten by it. |
| **Wizards** | Killing at range, breaking packed lines, burning engines and palisades, Earth against walls. The Observatory makes the whole realm's kit faster. | Keeping its own men alive. No wizard heals or wards a man: what a host loses stays lost. Fire and storm cast by your hand hurt friends in the circle, and enemy sorcery and cavalry go through it. |
| **Sorcerers** | Unmaking an enemy before it can fight: charges stopped dead, regiments shaken, blind or turned on each other. The Conclave sees into every court. | Finishing a fight. Sorcery weakens, and no spell routs a regiment by itself; something else must kill. Nothing for walls, nothing that heals, and men who will not break (Sanctuary) shrug its fear off. |

**This is simply true, by the creator's rule (2026-11-28):** "once a mage picks a specialty they should lose the unrelated skills. so just keep the basic from their new tree." A schooled mage keeps the bolt and his school's own basic (cleric Mend, wizard Firebolt, sorcerer Wither) and forgets the other two (rule 12). Left alone he casts what he knows by plain logic (V3-3 rule 21, V3-5 rule 16), so the table holds with nobody's hand on them.

A mixed realm is better than any of these, and that is the choice: which you can build first, which you can afford, and what your enemy fields.

## Rules

### The schools

1. **Three schools, and only three:** `'cleric'`, `'wizard'`, `'sorcerer'`. A plain Mage is `'mage'` (V3-2 rule 1). These four are the only values of `p.magic.school`.
2. **A new table `SCHOOLS`** in a new file `src/world/schools.js`, which holds everything in this spec that is not a building, a panel or a line of the HUD (`SCHOOLS`, `SCHOOL_T`, `schoolAt`, `schoolRule`, `canSchool`, `schoolMage`, `tickSchools`, `craftBoost`, `conclaveOf`, `studyPlace`):

   | Key | `name` | `plural` | `building` | `colour` | `glyph` |
   |---|---|---|---|---|---|
   | `mage` | Mage | Mages | `academy` | undyed grey-brown | none |
   | `cleric` | Cleric | Clerics | `cathedral` | white and gold | a sun |
   | `wizard` | Wizard | Wizards | `observatory` | deep blue | a star |
   | `sorcerer` | Sorcerer | Sorcerers | `conclave` | near-black and violet | an eye |

   Every line the player reads names a mage by his school: "Maud of Ashford, wizard, level 3". A plain one is "mage".
3. **A mage's school is for good.** No school is ever changed, and a schooled mage is never made plain again. **Decided by the creator on 2026-11-28:** training a mage into a school is for good, as making him is; a mage draws no pay, because he can never be stood down or go back to work, like sellswords, the household guard and knights (V3-2 rule 16a). Schooling him costs only its fee (`SCHOOL_T.fee`); nothing is added to the wage bill.
   - **And it costs two spells. Decided by the creator on 2026-11-28:** a schooled mage keeps the bolt and his school's basic only, and forgets the other two basics for good (rule 12). Every button and toggle that schools a mage says so (rules 13, 14). A plain Mage may stay plain all his life: he keeps the bolt and the three basic spells and learns nothing more (V3-5 rule 4 holds his levels' spells until he is schooled).
4. **No school has a count of its own.** The only cap is the Academy's (`mageCap`, V3-1 rule 29), which counts every mage of every school. A realm may hold thirty wizards.

### The three great works

5. **The Cathedral** stays as V1 built it (`BUILDINGS.cathedral`, `cathedralRule`, `cathedralDone`): one in the realm, from Count, in a village of 100. It gains one thing: once it stands and its realm has an Academy, it schools clerics (rule 9).
6. **The Observatory**, new, in `BUILDINGS` (`src/economy.js`):
   - `observatory: { name: 'Observatory', icon: 'observatory', group: 'Village', cost: SCHOOL_T.obsCost, radius: 8, build: SCHOOL_T.obsBuild, hp: 800, mood: 5, great: true }`
   - `desc`: *"A tower of lenses and brass where wizards are schooled in fire, frost, earth and lightning. Its astronomers' instruments and tables help every workshop in your lands work faster. One in your realm. From the rank of Duke, once your realm has an Academy, in a village of 100 people."*
   - **Its own benefit:** every building of `group: 'Craft'` in every place its holder owns works `SCHOOL_T.craft` (8%) faster (rule 15).
7. **The Conclave**, new, in `BUILDINGS`:
   - `conclave: { name: 'Conclave', icon: 'conclave', group: 'Village', cost: SCHOOL_T.concCost, radius: 8, build: SCHOOL_T.concBuild, hp: 700, mood: 5, great: true }`
   - `desc`: *"A closed hall where sorcerers are schooled in curses, fear and control. Those who meet there hear what is said in every court: your spies go further, and your word carries. One in your realm. From the rank of Duke, once your realm has an Academy, in a village of 100 people."*
   - **Its own benefit:** better spies and schemes for its holder (rules 16 and 17).
8. **Who may lay the first stone.** In `world.js`, V3-1's `town.greatRule = kind => …` gains two kinds, through one function, `schoolRule(w, p, side, kind)` in `schools.js`, which returns the first reason that holds or null:
   1. *"From the rank of Duke"* (`SCHOOL_T.rank`; the side's rank by `rankOfSide`, as V3-1 does);
   2. *"Needs an Academy in your realm"* (the side holds a standing Academy, `academyAt(w, side)` from V3-1);
   3. *"Your realm has its Observatory"* / *"Your realm has its Conclave"* (the side holds one, standing or building, anywhere).

   Then the existing great-building test asks for 100 people (`canPlace`). **The Cathedral's rule is unchanged for you.** For a house, rule 22 says how it builds one.
   - The finishing of either: bells, a log line and a herald through `town.onMilestone`, beside the cathedral's line:
     - Observatory: title *"An Observatory at {place}"*, text *"Its lenses turn on the sky tonight. Mages sent here come out as wizards, and every workshop in your lands works faster for its tables."*
     - Conclave: title *"A Conclave at {place}"*, text *"Its doors are shut, and what is said behind them stays there. Mages sent here come out as sorcerers, and your spies hear more in every court."*
     - Chronicle: *"The Observatory at {place} was opened."* / *"The Conclave at {place} first met."*
   - **Both are buildings like any other once they stand.** Whoever holds the town holds the building, its benefit and its schooling. A side that takes a second (a house's) schools at both and gains no double benefit (rule 15). A ruined one does nothing until it is repaired.

### Training a Mage up into a school

9. **`schoolAt(w, side, school)`** returns the side's standing buildings of that school (the Cathedral for clerics), each with its place. A building schools only while its holder holds an Academy too (rule 8.2's test): without an Academy there are no new mages to school, and this keeps the gate in one place.
10. **`canSchool(w, pid, building)`** returns `{ ok }` or `{ ok: false, why }`, the first reason that holds:
    - *"Already a {school}"* (his school is not `'mage'`);
    - *"Rides with {host}"* (he is in an army's `a.riders`; he must be waiting at a place);
    - *"Held at {place}"*, *"Mending: {n} min"* (V2-5's `free`);
    - *"Schooling {name}: {m:ss} left"* (the building is busy: one at a time);
    - *"Needs {fee} gold"* (`SCHOOL_T.fee`, from the side's purse, `FACTIONS[side].gold`, as V3-1 pays for a mage).

    There is no level asked. A mage made this minute may be schooled this minute.
11. **`schoolMage(w, pid, building)`** is the one way a mage is schooled, called by every button and toggle and by houses:
    - takes the fee;
    - moves him at once from wherever he waits into the building's place's `p.riders` (riders move instantly: V2-5's "Where the spec is silent");
    - sets `p.magic.path` (V3-5 rule 9: `'alt'` if the side's count of that school so far is odd, for wizards and sorcerers; else `'main'`);
    - sets `p.magic.training = { b: building id, place, left: SCHOOL_T.time }` and the building's `b.schooling = pid`. While training he is **not free**: he cannot ride and is not ticked on any Muster (V2-5's `free` gains `&& !p.magic?.training`).
12. **`tickSchools(w, dt)`** in the world's 5-second tick, beside V3-1's `tickAcademies`:
    - for each mage in training: `left -= dt`; at 0, `p.magic.school = SCHOOLS[kind of the building]`, `p.magic.training = null`, the building's `schooling = null`;
      - **he forgets the other two basics:** `p.magic.spells` becomes the bolt and `SCHOOL_T.keeps[school]` (cleric `'mend'`, wizard `'firebolt'`, sorcerer `'wither'`), and `p.magic.casts` and `p.magic.forms` lose the forgotten two. His picks owed (V3-5 rule 4) now wait for his school's tree;
      - a log line: *"Maud of Ashford is a wizard now, schooled at the Observatory of Ashford."*;
      - a memory: *"Schooled as a wizard at Ashford"*;
      - for the side's first of each school, a herald: title *"Your first wizard"*, text *"Maud of Ashford walks out of the Observatory with frost on her sleeves. Each level she gains now brings a wizard's spell: fire, frost, earth or lightning."* (cleric: *"…of the Cathedral in white. Each level now brings a cleric's spell: healing, wards or blessings."*; sorcerer: *"…of the Conclave, and nobody heard her go. Each level now brings a sorcerer's spell: curses, fear or control."*). Once per side and school, saved as `w.firstSchool[side][school]`.
    - **If the building's place changes hands, or the building is ruined, while he trains,** the training ends, the fee is lost, and he stays a plain Mage at that place (a captive of the taker if the place fell to a fight, by V2-5's fates). One log line: *"Maud of Ashford's schooling at Ashford is lost with the town."*
    - **Taking new mages** (rule 13's toggle): for each building of yours with the toggle on and nothing in training, take the plain mage of yours, free and waiting at any place, of the highest level (then the longest made), and `schoolMage` him there if `canSchool` allows. With several buildings on, each takes in turn in the order Cathedral, Observatory, Conclave, so a steady flow of new mages is shared out.
13. **The building's panel** (`src/townhud.js`, where a building's panel is drawn; the Cathedral's panel gains the same block once its realm has an Academy):
    - *"Clerics: 6 · plain mages waiting: 2"*, with a hover listing the realm's mages of this school by name and level, and where each waits.
    - The training now: *"Schooling Maud of Ashford: 1:10 left"*.
    - **One button, "School the next mage ({fee} gold)":** schools the plain mage rule 12 would pick. Its hover names him and the price in spells: *"Maud of Ashford, level 3. She will forget Mend and Wither."* Greyed with its reason (rule 10, or *"No plain mage is waiting"*).
    - **One toggle, "Take new mages", off by default.** On: rule 12's taking. The hover says *"Every plain mage who waits, now and later, is schooled here or at your other schools that take new mages, in turn. Each forgets the two basics not of his school."*
14. **On a plain mage's page** (V2-3's People tab, the person's page; and the Muster row's hover), one line: *"Plain mage. School {him/her} as:"* then three buttons, **Cleric · Wizard · Sorcerer**, each with its price in spells under it (*"Wizard: keeps Firebolt, forgets Mend and Wither"*), each naming its building's place and the fee, greyed with its reason by `canSchool`. A school the realm has no building for is greyed *"No Observatory in your realm"*.

### Plain or schooled: neither is simply better

14a. **At the same level, a plain Mage and a schooled one each have what the other lacks:**

   | Level | Plain Mage knows | Schooled mage knows |
   |---|---|---|
   | 1 | bolt, Mend, Firebolt, Wither (3) | bolt and his basic (1) |
   | 2 | the same 3 | basic and one of his tree (2) |
   | 3 | the same 3 | basic and two (3) |
   | 4 | the same 3 | basic and three, a third-tier spell now open (4) |
   | 5 | the same 3 | basic and four (5) |

   - **The plain Mage is wider:** he heals, burns and curses, all from one man. Below level 3 he knows more spells than a schooled mage, and at any level he is the only mage who can both mend a host and hurt its enemy.
   - **The schooled mage is deeper:** from level 3 he knows as many or more, and his second and third spells (Fireball, Terror, Raise, Earthquake) are far stronger than any basic. But he does only one thing.
   - **Keeping him plain costs no growth:** his picks wait (V3-5 rule 4) and all come at once the day he is schooled. A plain level-4 mage schooled as a wizard has three wizard's spells to choose that same minute.
   - **So a player keeps a few plain mages** for a small host or a garrison that has room for one mage (he alone both heals and hurts); before Duke, when only the Cathedral can school; and to keep the choice open until he knows what the next war needs, since schooling is for good. A realm of thirty schooled mages hits harder; a realm with two or three plain ones among them has a mage for every odd job.
   - **The check** (check 11): a plain Mage is neither strictly better nor strictly worse than a schooled one of the same level. Each knows a spell the other does not, at every level from 1 to 6.

### What each building gives its holder

15. **The Observatory's crafting.** `craftBoost(w, side)` = `SCHOOL_T.craft` if the side holds a standing Observatory, else 0. One Observatory or two, it is the same.
    - **Your villages:** `Town.speed(b)` becomes `SPEED[this.lv(b)] * (b.B.group === 'Craft' ? 1 + (this.craftBoost?.() || 0) : 1)`. `world.js` sets `town.craftBoost = () => craftBoost(this, p.owner)` where it wires the town.
    - **Houses' and vassals' places:** `runEconomy` takes `craft` beside `markets`, and multiplies `cycles` by `1 + craft` for recipes of a building whose `group` is `'Craft'`. `world.js` passes `craft: craftBoost(this, p.owner)` (a vassal's place: its liege's, as charters are).
    - The Market (group `'Village'`), gatherers (farms, woodcutters, quarries, mines, hunters) and the siege workshop are not crafting.
    - **Where the player sees it:** a workshop's panel speed line gains *"+8% (Observatory)"*; the Observatory's panel says *"Your workshops work 8% faster"*.
16. **The Conclave's spies.** `conclaveOf(w, side)` is true if the side holds a standing Conclave.
    - **Your spies** (`World.spyCost`, `spyRisk`, `sendSpy`), when you hold one:
      - the risk ×`SCHOOL_T.spyRisk` (0.5);
      - the time out ×`SCHOOL_T.spyTime` (0.6);
      - the report (`holdings.js` `report`) gains `riders`: who waits there, by name, kind and level (mages by school): *"Here: Captain Hale (3), Maud of Ashford, wizard (2)"*. Without a Conclave the report stays as today.
    - **Spies sent into a Conclave-holder's places** (yours have no spies sent at them today; a house's do): `spyRisk(p)` adds `SCHOOL_T.spyGuard` (0.15) when `conclaveOf(w, p.owner)`, within the existing 0.6 cap. This is how a house's Conclave works by the same rule: it guards its places from you.
17. **The Conclave's schemes.**
    - **Accusations** (V2-4 3.2): a listener believes an accuser who holds a Conclave unless their opinion of the accused is more than `believeGap + SCHOOL_T.believe` (20 + 10) above their opinion of the accuser. Houses accuse by the same rule, so a house's Conclave makes its accusations land too.
    - **The turncoat** (`events.js` `scheme`, "Ignore it"): the chance the captain goes over, today 0.5, is `0.5 × (the schemer house holds a Conclave ? SCHOOL_T.turnTheirs : 1) × (you hold one ? SCHOOL_T.turnYours : 1)` (1.5 and 0.5). Write it with the two factors in `SCHOOL_T`, not as a new number in `events.js`.
    - Nothing else. A Conclave does not open new actions.

### Growing at his school

18. **Study moves to his school's building.** V3-2 rule 8's "Waiting at the Academy" becomes `studyPlace(w, p)`: the place of a standing building of his school held by his side (the Academy for a plain Mage). A mage waiting (free, not riding, not training) in that place's `p.riders` gains `MAGE_T.studyXp` a minute, up to the xp of `MAGE_T.studyTop`, as V3-2 says. Anywhere else, he gains nothing between battles.
    - On his Muster row and his page: *"Studying at the Observatory, Ashford (level 3 is as far as study goes)"*, or *"Not at his school: he grows only by fighting"*.
    - **No other peacetime effect.** A mage at his building does nothing for the town, its mood or its workshops. The building's benefit is the building's.
19. **A mage's home is his school, and he goes there by himself** (the review's cut: no study buttons, and thirty mages do not scatter). Nothing to press:
    - **Schooled:** he is at his school's place already (rule 11), and stays there.
    - **Home from war:** when a host of yours goes into garrison or is disbanded, each mage riding with it who has a `studyPlace` moves at once into that place's `p.riders` (riders move instantly: V2-5), by one function, `sendHome(w, a)`, called where V2-5 puts an army's riders into a place. A mage whose school has no standing building of his side's (lost, ruined) stays where the host stopped, and goes home by himself on the next tick that one stands again (`tickSchools`).
    - **The trade-off is the Muster's alone:** a mage riding to war grows by fighting; one left at home grows by study. Nothing else asks for a choice.
20. **The Muster finds them for you.** V3-2 rule 11's default ticks the free mages at the muster place. The folded mage line now also counts the free mages of yours waiting at their schools elsewhere and takes them with one click: *"Mages: 4 ride (of 4 here) · 11 wait at their schools ▸ Take all"*. The unfolded list shows them unticked under their place (*"Observatory, Ashford: 6 wizards"*), one tick per place. So the hosts never ride short without a line saying so, and the player never hunts for a mage.
    - There is no "Send to study" button and no "Call every … home" button: rule 19 does both by itself.

### How the three are told apart at battle distance

21. **One look each, read from far off** (the model session builds them; `lookChain` falls back as V3-2 rule 20 says):
    - **The robe is the school's colour; the side's colour is on a stole and on the banner.** Plain Mage undyed grey-brown; cleric white with gold trim and a hood; wizard deep blue with the pointed hat; sorcerer near-black with a violet lining and a deep hood. For women, the Witch model carries the wizard's hat and a hood for the other two. The asset report's `robes.png` is the picture.
    - **The glow at his hands while he winds up** is the spell's colour (V3-3 rule 34's colour column; V3-5 adds the rest): gold and white for clerics, orange, pale blue, ochre and white-blue for the wizard's four elements, violet for sorcerers.
    - **His banner** (fx.js draws one over every regiment) carries the school's glyph (rule 2) in its colour beside the side's colour, so a far-off sorcerer reads as an eye on a black field before his robe is seen.
    - **His card** (V3-3 rule 31) shows the glyph before his name: *"★ Maud of Ashford, wizard 3"*.
    - **The enemy's mages read the same way.** Reading the enemy's cleric and killing him first is part of the play.

### The houses and the north, by the same rules

22. **Houses build the schools through their steward,** as V3-1 has them found the Academy:
    - before `steward(e)` runs for a house's place, the world sets `e.wantSchool` to the building its house wants next, or null:
      - only once the house holds a standing Academy;
      - **the first** is its lord's leaning's school (V2-6's `leaning`, or the house's `H.trait` before V2-6), `SCHOOL_T.byLeaning`: builder and turtler → Cathedral, merchant, raider and hothead → Observatory, schemer → Conclave;
      - **the second and third** only when the house has `SCHOOL_T.aiMore` (8) mages, in the order of `byLeaning`'s fallback list (`SCHOOL_T.aiOrder`);
      - in the place that can take it: its seat first, else its biggest place of 100 people or more;
      - `schoolRule` must allow it. A house's Cathedral uses the same `schoolRule` path with `kind: 'cathedral'` and a rank of Count, so a house can raise one; its finishing is a log line only (`cathedralDone` stays yours: the opinion of you and the vassals' pride are about your cathedral).
    - in `steward`, after V3-1's Academy line: `if (e.wantSchool && can(e.wantSchool)) return e.wantSchool;`, and the steward saves planks for it as it saves them for the hall (`AI_PLANKS`, one more term).
    - **Houses school by rule 12,** with "Take new mages" always on at every school building they hold, paying from `FACTIONS[side].gold`. No help: the same fee, time, one at a time (`HOW_WE_BUILD.md` section 8).
    - **A house's spells** are V3-5's (it takes the path, main or alt, as yours do).
23. **The north** has no school buildings and schools nobody in V3-4. Norrhold's magic is V3-6's, and these are the only three schools, so V3-6's mages each have one of them:
    - its frost wizards are `school: 'wizard'`, deep in the Frost branch (V3-5);
    - its shamans are clerics, marked as the north's (see "Asked of V3-6");
    - `p.magic.north` mages are never schooled, never sent home (rule 19) and learn nothing by level (V3-5 rule 12).

## What the player sees

**Before Duke.** The build menu shows the Observatory and the Conclave greyed, *"From the rank of Duke"*, with their full descriptions. The Cathedral may already stand.

**The first mage.** V3-1's herald, then V3-2's lines. On his page: *"Plain mage. School him as: Cleric · Wizard · Sorcerer"*, with what is greyed and why. If the Cathedral stands, Cleric is open: 100 gold, two minutes.

**Building the works.** After the Academy, the Observatory and the Conclave come off grey. Each finishes with bells and a herald. Each school building's panel: the count, the one button, the toggle.

**Thirty mages.** The player who never wants to think about it ticks "Take new mages" on the buildings they want and is done: every new mage is schooled in turn as he comes out of the Academy. The player who wants a wizard now presses one button on his page.

**In battle.** A white robe and a gold sun on the banner behind your line; a blue robe and a star; a black robe and an eye. Across the field, the enemy's, the same way.

**After a battle.** The host comes home and its mages go back to their schools by themselves, one log line: *"6 mages have gone home to their schools."* The next Muster's folded line shows where they wait, and one click takes them.

## Rules that stay

- The Cathedral's rule, cost, mood, its finishing and the opinion it gives you (`works.js`), for you.
- `trainsAt`, the knights' hall and the barracks: untouched. Schooling is its own small path in `schools.js` because a mage is a person, not a batch of men; its shape is theirs.
- V3-1's Academy, its cap, its "Keep training" toggle and its costs.
- V3-2's rules for a mage: his fate, his ransom, riding, raising to lord. A schooled mage raised to lord keeps his school.
- Spies' base cost, their base risk and their report for a side without a Conclave.
- No peacetime effect of any mage beyond his own study.
- No school is ever changed.

## Numbers (`SCHOOL_T` in `src/world/schools.js`, every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `fee` | 100 gold | To school a plain Mage, any school |
| `time` | 120 s | Schooling time, one at a time per building |
| `keeps` | cleric `'mend'`, wizard `'firebolt'`, sorcerer `'wither'` | The one basic each school keeps; the other two are forgotten (a rule, not to tune) |
| `rank` | 'Duke' | Rank to found the Observatory and the Conclave |
| `obsCost` | stone 220, planks 80, iron 60 | The Observatory's goods |
| `obsBuild` | 240 s | Its build time |
| `concCost` | stone 160, planks 160, iron 30 | The Conclave's goods |
| `concBuild` | 240 s | Its build time |
| `craft` | 0.08 | Craft workshops' speed for the Observatory's holder |
| `spyRisk` | 0.5 | A Conclave-holder's spies' risk of being caught, × |
| `spyTime` | 0.6 | Their time out, × |
| `spyGuard` | 0.15 | Added risk for spies sent into a Conclave-holder's places |
| `believe` | 10 | Added to `believeGap` for an accuser holding a Conclave |
| `turnTheirs` | 1.5 | The turncoat chance × when the schemer house holds a Conclave |
| `turnYours` | 0.5 | The turncoat chance × when you hold one |
| `byLeaning` | builder, turtler: cathedral; merchant, raider, hothead: observatory; schemer: conclave | A house's first school |
| `aiOrder` | cathedral, observatory, conclave (its first taken out) | Its second and third |
| `aiMore` | 8 | Mages a house holds before it builds a second school |

**What these give:**
- 100 gold and two minutes is two thirds of a new mage's gold (V3-1's 150) and no stone: schooling is a step up, not a second mage.
- A realm with an Academy making a mage every 150 s and one school building taking every new mage keeps pace (120 s each); three buildings clear a backlog of six in four minutes.
- 8% on crafting is about one workshop in twelve for nothing, every minute, realm-wide.
- The Conclave halves the risk at a walled seat from 0.37 to 0.19 and brings the report in a little over half the time.

## Checks (`src/checks.js`, the "Magic" group)

1. Every person with `p.magic` has `school` in `mage, cleric, wizard, sorcerer`, and no mage's school changed after it left `'mage'` (keep the school at the last check and compare). Every schooled mage not of the north knows no basic but his school's.
2. `schoolRule` gives each of its three reasons in turn on a test world that meets the one before it; a second Observatory or Conclave cannot be founded; the generic 100-people test still applies.
3. `schoolMage` takes exactly the fee, moves the mage into the building's place's `p.riders`, and in `SCHOOL_T.time` (±1 tick) sets his school; while training he is not free and is on no Muster tick.
4. Losing the town or ruining the building during a training ends it: the mage is still `'mage'`, the fee is gone, nothing negative in any purse.
5. "Take new mages" on two buildings: three plain mages are schooled in turn, Cathedral first; with the toggle off, none is.
6. The Observatory: in a test village with a carpenter, the recipe timer is `time / (SPEED[lv] × 1.08)` with an Observatory held and `time / SPEED[lv]` without; a house's place makes 8% more planks in a minute with one, and taking the Observatory moves the boost to its taker.
7. The Conclave: `spyRisk` and the spy's time follow rule 16 for you with and without; a spy into a Conclave-house's place has +0.15 risk; the report has `riders` only with a Conclave.
8. Study: a schooled mage waiting at his school's place gains xp up to `studyTop` and no further; the same mage at any other place gains none; a plain Mage studies only at the Academy's place. Home: a host with three schooled mages goes into garrison and each is then in his `studyPlace`'s `p.riders`; with his building ruined, he stays and goes home the tick it is repaired; "Take all" ticks every free mage of yours.
9. Houses: in the existing long autoplay run (as V3-1 check 8), print per house whether it built each school building, when, and its mages by school. A report, not a pass or fail, except: no house has a school building before an Academy, none has two of a kind it founded, and no house's gold goes below 0 for a fee.
10. A save and reload gives back every mage's school, any training in progress with its time left, every building's `schooling`, each toggle, and `w.firstSchool`.
11. **Plain or schooled:** for each school and each level 1 to 6, a test plain Mage and a test schooled mage of that level each know at least one spell the other does not (rule 14a); a mage schooled as a wizard knows exactly the bolt and Firebolt, plus any picks he then makes.

## Done means

- **Played by hand,** in your own clone on your own port (`HOW_WE_BUILD.md` section 1), on V3-1's "Wyrdstone" test save with a Cathedral added and enough goods (add them to that test save, saying so):
  - found the Observatory and the Conclave, see each herald;
  - school one mage of each by the page buttons, and see the first-of-school heralds;
  - turn on "Take new mages" at two buildings and watch the Academy's next two mages schooled in turn;
  - see the "+8% (Observatory)" line on a carpenter and the faster timer;
  - send a spy with and without the Conclave; read the report's riders line;
  - muster a host with one of each school and see them told apart on the field at the default battle camera height, then the same against a house's mages (test helper);
  - bring the host home and see its mages back at their schools; muster again and take them with "Take all".
- **Screenshots:** each building's panel, a plain mage's page with the three buttons, the three schools on the field from far off, the spy report.
- `checks()` 0 fails on a fresh campaign, the Duke and King test worlds and the "Wyrdstone" test save; no console errors on `world.html`, `town.html`, `battle.html`.
- `DESIGN_NOTES.md`: a "The three schools" section: the three buildings and what each gives, how schooling works, study, the look, and the houses' rule.
- The report says what was played by hand, what was set up by script, and what was not seen (in particular whether a house schooled a mage in a real run, or only in a test world).

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push as you go, at least once per step (`git pull --rebase origin main` first); a commit needs no browser. Do **not** load the game, run `checks()` or play anything between steps. This spec needs no mid-way check: it stands on V3-1 and V3-2, already checked.

Needs V3-1 and V3-2 built.

1. **The buildings.** `schools.js` with `SCHOOLS`, `SCHOOL_T`, `schoolRule`; `BUILDINGS.observatory` and `conclave` with icons and stand-in models (Art); the `greatRule` switch; the finishing heralds; the Observatory's `craftBoost` in `Town.speed` and `runEconomy`; the Conclave's spies and schemes (rules 16, 17).
2. **Schooling and study.** `canSchool`, `schoolMage`, `tickSchools` with the toggle's taking; `free` gains the training test; the panel block on the three buildings; the page line and its buttons; the first-of-school heralds; `studyPlace` replacing V3-2's Academy-only study; `sendHome` and the Muster's "Take all" (rules 19, 20); the save fields.
3. **The look, the houses and the test save.** Robes, glyphs on banner and card (rule 21, with the model session's models if on `main`, else the colours on the placeholder and say so); `e.wantSchool` and the steward line; houses' schooling; the test save additions.
4. **The checking pass, once, then revise.** Checks 1 to 10, the play in Done means, the screenshots. Revise what it found and re-check only what changed. DESIGN_NOTES and the report.

## Art

- **3D (the model session; never Codex for 3D):**
  - **Observatory:** Fantasy RTS `Temple_SecondAge_Level2` (already credited, CC0), its red spire swapped for a dome made in code and a telescope (CreativeTrio Telescope, Poly Pizza, CC0, 734 triangles), roof recoloured so it is not the Cathedral's cousin.
  - **Conclave:** Fantasy RTS `Temple_FirstAge_Level3`, darkened. The asset report calls it the best fit of the three.
  - **Robes:** the three dyes of rule 21 on V3-2's robed man and Witch.
  - Until they exist: the Observatory as the chapel's model (`Temple_SecondAge_Level1`) at 1.2 scale with a blue roof tint; the Conclave as the cathedral's model at 0.7 scale, darkened. List which.
- **2D:** icons `observatory` (a domed tower and a star) and `conclave` (a shut door and an eye), drawn in code as the other icons are, or by Codex. Portraits: 4 per school in its robe (man and woman, young and grown), 12 in all, Codex briefs, after V3-2's 4 plain ones.

## For the creator

1. **A school is for good.** A Mage is schooled once and never changes. **Decided by the creator on 2026-11-28: yes, for good.** The choice then matters, and the realm you build shows it. A mage you regret is a reason to make the next one differently, not a button to undo it.
2. **No count per school:** any mix, thirty wizards if you like, within the Academy's cap. **Recommended: as written.** Forcing a mix would make the choice for you. The table above is why a mix is better anyway.
3. **Schooling costs 100 gold and two minutes, and no level.** A mage just made may be schooled at once. **Recommended: as written.** The other way, a mage must first fight (as a levy must have fought to be drilled), which is one more wait before the first mage is the mage you wanted.
4. **The Observatory's crafting at 8%,** inside your 5 to 10%. **Recommended: 8%,** to try.
5. **"Better spies and schemes"** means: your spies are caught half as often and come back sooner, and see who waits in a place; spies sent at you are caught more often; your accusations are believed more readily; a schemer house's gold turns your captains half as often. **Recommended: as written.** Nothing new to press.
6. **The houses build their own schools,** their lord's leaning first (a schemer the Conclave, a merchant the Observatory, a builder the Cathedral), and may now raise a Cathedral to school clerics. **Recommended: yes,** by your rule that rivals use everything you use. As V3-1 found, few houses reach Duke, so this will be rare.

7. **Study with nothing to press** (the review's cut). A mage grows a little while he waits at his school; mages go home to their schools by themselves when a host comes home, and the Muster takes them all back with one click. There is no "Send to study" or "Call home" button. **Recommended: yes.** With thirty mages the buttons were most of the walking about, and the hosts rode short without saying why. The cost: you can no longer leave a mage in a garrison town to help defend it. He fights for it only if he is mustered there.

## Changes asked of V3-2 and V3-3

- **V3-2 rule 6 (its writer is making this change, 2026-11-28):** a schooled mage keeps the bolt and his school's basic only. V3-4 rule 12 does the forgetting at the end of schooling, by `SCHOOL_T.keeps`.

- **V3-2 rule 8 ("Waiting at the Academy")** reads "at his school's building (V3-4 rule 18), the Academy for a plain Mage". V3-2 already says V3-4 moves it; this names the function, `studyPlace`.
- **V3-2 rule 1:** `p.magic` gains `training` (`{ b, place, left }` or null), and `school` takes the four values of V3-4 rule 1. V3-2 check 3's list of where a mage is gains "in training at a school's place" (he is in that place's `p.riders`, so the list holds; say so in the check's text).
- **V3-2 rule 11:** the folded mage line counts the free mages waiting at their schools elsewhere and has *"Take all"*; the unfolded list shows them unticked by place (V3-4 rule 20). V3-2 does not forbid this; it should say it.
- **V3-2 Numbers, `studyXp`:** 4 a minute (the review's R3), so study is worth something: level 2 in 10 minutes at his school, level 3 in 40. At 1 a minute it gave nothing and was not a trade-off.
- **V3-2 rule 20 and Art:** the robe is the school's colour (V3-4 rule 21), the side's colour on a stole and the banner. V3-2's "in the side's colours" holds for the plain Mage's trim only.
- **V3-3 rule 31 (the card)** shows the school glyph before the name.

## Asked of V3-6

- V3-6's draft (`bda7dd4`) gives the north's mages `school: 'frost'` and `'shaman'`. The design says "These three are the only classes. Frost is one of the wizard's elements", and V3-4 rule 1 holds `p.magic.school` to four values. Its spell keys already match V3-5's. **Asked:** a frost wizard is `school: 'wizard'` and a shaman `school: 'cleric'` (V3-6 itself calls them "the north's clerics": they heal), each with `p.magic.north = true`. That one flag carries everything V3-6 makes the north's own: no capture for a shaman, no schooling, no great work, its fixed `NORTH_SPELLS` lists in place of V3-5's levels. Their looks (`unit.mage_frost`, `unit.mage_shaman`) stay as V3-6 names them. If the orchestrator would rather keep V3-6's two values, V3-4 rule 1 widens to six and V3-4 check 1 with it; one or the other, not both.

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- The player reads "school"; the design's "class" is the same thing.
- A schooled mage keeps the bolt and his school's basic only, and forgets the other two (the creator, 2026-11-28; V3-2 rule 6 as its writer is changing it). A form he took on a forgotten basic goes with it.
- Schooling moves the mage at once; nobody walks to a school. Going home after war is just as instant.
- A schooled mage's side's second, fourth… of that school get V3-5's alt path (`p.magic.path`), set by `schoolMage`.
- The fee comes from the side's purse, as V3-1's mage gold does, not from a town's.
- A school building schools only while its holder has an Academy.
- A house's Cathedral gives no opinion of anyone; `cathedralDone` stays the player's.
- A second Observatory or Conclave taken from a house doubles nothing.
- The Conclave's spy guard applies to houses' places only, because nobody spies on yours today.
- No mage's school shows on the realm map.
