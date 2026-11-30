# Spec: characters in armies; capture and ransom (V2-5)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 sections 3, 5 and 6; "More decisions": ride together), `V2_V3_BUILD_PLAN.md` V2-5. Not yet reviewed by the creator or a second designer. **Two batches, each one builder's** (see Build order): **V2-5a**, the battle's rider list with the bench, presence and the Muster row (rules 1 to 5), built beside V2-3a once V2-1 and V2-2 are in; then **V2-5b**, one shape of capture, `fates` on every fight path and breaking a captive out (rules 6 to 8, and rule 1.7's seat that falls), after V2-3a and V2-5a have landed. V2-4 comes after V2-5b. Read the "assumed of other specs" list below before starting.

## Why

- **Decided by the creator, 2026-11-28:** "yes we need to be able to have multiple lords per battle" (so the list in place of `battle.js`'s single slots is required, not optional); and passive only. Upgrades for lords and captains are not in V2: the creator moved them to V3 ("no upgrades for lords until v3… i think probably as a tree", separate from spells).
- The creator: "Characters ride with armies easily. The Muster sheet gets a short row at the top, 'who rides with this host': your lord, kin, captains, vassals who answer in person. Each brings something and risks capture, wounds or death. This is how friendships from shared battles can form." And on abilities: "I don't want to manage activating them." A character "makes the men around him better by being there".
- "The usual price of a lost battle is capture. Then you pay the ransom, or you besiege the place that holds him and break him out."
- What the code does today (read on `main`, 2026-11-28):
  - **An army carries at most one captain and one lord.** `a.captain` is a captain id, set by `assignCaptain` (`src/world/captains.js` line 40) when any army of 20 men or more is made (`World.spawnArmy`, `world.js` ~663) or joined (`World.join`, ~962). `a.lord` is a house index; yours is set only by "Ride with this army" (`ride`, `captains.js` 65; the button at `campaign.js` 1344). A house's lord rides with its hosts of 120 or more (Dunmore's with every non-raid host), in `assignCaptain`.
  - **The battle holds one of each per side:** `this.captains = [null, null]` and `this.lords = [null, null]` (`battle.js` 291–292), filled by `setCaptain` (1599) and `setLord` (1734). Their help is `captainBonus` (1615) and `lordBonus` (1753), read in the hit chance (2843, 2847), the morale lost per death (2930) and the morale ceiling (2943). A captain's traits help only his own regiment (`hasTrait`, 1793).
  - **The battle writes the world's records:** `captainDied` (1623) and `lordDied` (1760) set `alive = false` on the object they were given.
  - **Only field battles you are in have consequences.** `afterBattle` (`captains.js` 77) is called from `campaign.js` `finishAway` and `endField` only. A fight settled by numbers (`World.autoResolve` 1285, `autoAssault` 1916, `clash` 2081) never touches a captain or lord. A village fight seats a captain (`seatCaptain` 1845) but nobody reads what became of him, and a lord riding with an army that goes into a village fight is dropped without a word when `removeArmy` runs. So today a house's lord can be taken or killed only by you, in the field; and auto-resolve is a way for your lord to avoid all risk.
  - **Capture has three shapes:** a captain's `c.captive` and `c.askedAt`; a house lord's `H.captive` and `H.askedAt`; your lord's `w.lordCaptive`, `w.lordAskedAt`, and his wound `w.lordHurt`. `tickRansoms` (`captains.js` 171) has a loop or a block for each. A prisoner is held by a side, not at a place, so nobody can be broken out.

**The goal: anyone can ride with a host by one tick, makes the men near them better just by being there, and risks being taken, hurt or killed, with one shape of capture for everyone that a siege can break.**

## The rules

All numbers are in `RIDE_T` (below), in `src/world/captains.js`. A **rider** is a person (V2-1) riding with an army. Two kinds of presence:
- **Command:** captains, and vassals who ride in person. Helps by level and by traits, most of all their own regiment.
- **Blood:** lords (yours and houses') and kin (V2-2). Steadies men; a lord steadies his whole army.

The outlaw king, the pretender and northern jarls are command riders of their armies like any captain.

### 1. Who rides: one list on the army

1. **`a.riders`**, a list of person `pid`s, is the one truth of who rides with an army. Order: the commander first, then the lord, then the rest in the order they joined.
2. **`a.captain` and `a.lord` stay, as copies,** written only by `seatRiders(w, a)` in `captains.js`: `a.captain` = the `id` of the first rider of kind `'captain'` (the commander), `a.lord` = the `side` of the rider of kind `'lord'`, or `null`. Every reader today (`captainOf`, `worldview.js` 522 and 574, `events.js` 214 and 323, `rivals.js`, `north.js` 159, `lordAt`) keeps working. Search for every other write of `a.lord =` and `a.captain =` (on 2026-11-28: `captains.js` 49, 59, 68–71, 102, 110, 151; `north.js` 158–159, 172; `crown.js` 345; `outlaws.js` 665; `world.js` 992–997, 1895; `diplomacy.js` 328; `events.js` 214) and make each one change `a.riders` and call `seatRiders`. A check (below) says the copies always agree.
3. **Every army of 20 men or more has a commander,** as today: `assignCaptain` picks the best idle captain of its side, or makes one, and puts him first in `a.riders`. Unchanged for every side. (Decided elsewhere: a new captain is raised from a remembered man in the ranks; `makeCaptain` takes him from there once that spec is built.)
4. **A rider can be in one army at a time,** and only while free (rule 6). `p.army` (captains already have it) holds the army's id for every rider.
5. **When armies join** (`World.join`), the riders of both go into one list; the better captain commands, as today, and the other becomes a rider of the joined army (today he is sent idle). **When an army is removed** (`removeArmy`) its riders go where its men go: into the garrison of the place it entered (`p.riders`, a list of pids on the place, saved), or home (rule 6) if it is beaten or scattered. **When a host marches out of a place** (`marchHost`), riders of the host waiting there in `p.riders` ride with it.
6. **Free and where.** `free(w, p)`: alive, not held (rule 9), not mending (`p.hurtUntil > w.time`), not a child (V2-2's bands), not riding. A person not riding is **at** a place: kin at their house's seat, captains in the garrison they waited in, a vassal at their first holding. **Your lord is where `lordAt()` says,** with its V1 meaning: your seat, or the place where the army he rides with stands. `whereIs(w, p)` returns the place or the army, and for your lord reads `lordAt()`; there is no second record of where he is (V2-7 keeps none).
7. **A child lord never takes the field** (the creator, 2026-11-28: "child lords cannot appear on the field"). A lord, yours or any house's, who is a child (V2-2's bands: under 16) is never on a field in any form: not a rider, not in `a.riders` or `H.riders`, not `a.lord`, not a lord whose fall shakes the men, never taken from a field. His hosts are led by their captains. Every path that puts a lord on a field checks it, with nothing put there instead:
   - **your Muster row:** "You · a child: cannot take the field (grown in 9 min)", greyed;
   - **a house's `ridersFor`**, its league host's member lords, a sworn house's lord with its men (rule 2.8), allies' lords brought by the wing (`World.lend`): the child is left out; the army keeps its commander;
   - **Dunmore's challenge** (`campaign.js` `hotheadChallenge`): no challenge while its lord is a child; the champion rule (`battle.js` `champion`) only takes lords on the field, so it needs nothing;
   - **a lord who becomes a child's place mid-ride** cannot happen (an heir who is a child is not riding: rule 1.6);
   - **his seat's defence:** he is in the keep, never seated in the fight. If the seat falls (stormed, besieged, yielded), he is taken with it: `takeCaptive(w, child, taker, seat)`, held at that seat, ransomed or broken out as any captive (rules 7 to 8). The herald: "Young Robert Varn was in the keep of Varnhold, and is your prisoner." Grown kin and lords at court are not taken when a seat falls (today's rule); only the child, who cannot ride away.
   A check (Riders group, 9): no child lord is in any army's `riders`, any battle's `riders`, or `a.lord`.

### 2. The Muster row

1. A new first group on the Muster sheet (`src/mustersheet.js` `GROUPS`, rows from `musterRows` in `world/muster.js`): **"Who rides with this host"**, group `'riders'`. One row per person who could ride, each with a tick box:
   - **You** (your lord);
   - **each grown kin of yours** who is free and holds no place;
   - **each idle captain of yours** (alive, free, `!c.army`);
   - **each vassal whose men are ticked** in the vassals group ("ride in person"). Unticking the vassal's men unticks them.
2. A row that cannot be ticked is shown greyed with why: "Mending: 4 min", "A prisoner of House Varn at Stowe", "A child", "Rides with the host of Ashford (they would leave it)" (this one *can* be ticked: it moves them), "Holds Ashford for you" (kin vassals ride as vassals, with their men).
3. **Rows read as one line:** name, what they add, what they risk. "You · steadies the whole host (+4 morale), more near you (+8) · if beaten, likely taken". "Captain Aldric Hale, level 3, steady under arrows · his regiment +6 morale, hits +4.5% · may be taken or fall". Numbers are those of rule 4, worked out for the person.
4. **The default, if the player never touches the row:** the commander (the best idle captain, ticked, as `assignCaptain` would pick him; with none, a line "A new captain will be named to command" and no tick) and nobody else. Your lord stays where he is unless you tick him (see "For the creator"). A host that adds to one already standing keeps the riders it has.
5. **The commander cannot be unticked down to nobody:** unticking him ticks the next best, or shows the "new captain" line. Ticking several captains is allowed: the best commands, the others ride with a regiment each.
6. `musterPlan` counts riders in nothing but the line (they are not men under the cap). `musterHost` writes the ticked pids to the host record: `H.riders = [pid, …]` (`w.hosts` entries gain `riders`). The riders are with the host from that moment: their row on any other sheet says "Rides with the host of Ashford". **Your lord alone does not come and go instantly.** When he is ticked onto a host or army that is not where `lordAt()` is, he joins when it stands at that place or passes through it on its march (`hostArrive` and the army's step through a place); until then the tick waits (`lordWaits: true` on the host or army, saved), and his row and the host card say so: "Joins when the host passes Ashford". Unticking him before then cancels it. He leaves an army as today: unticked, beaten or hurt, he is home at his seat at once. When the host's army forms (`marchHost`, and a column joining the field host in `hostArrive`), its riders go into `a.riders` and `seatRiders` runs. A rider of a host that is disbanded goes home (rule 1.6).
7. **The same row, from an army or a host card,** without a second code path: the army card's "Ride with this army" button (`campaign.js` 1344) becomes **"Who rides…"**, opening the Muster sheet with only the riders group (`show({ army })`, as `show({ vassal })` opens it with one row today). Ticks apply to that army at once if it stands in a place of yours (your lord: by rule 2.6's wait), as `ride` requires today ("Only from one of your own places"); otherwise the rows are greyed "Only where the army stands in a place of yours". `ride(w, a)` becomes `ride(w, a, pid)` and is the one function both use.
8. **A sworn house's lord** rides in person with his men when its sworn row is ticked and its host share is `lordFrom` men or more, by the house's own rule below (he is not on your riders row: he is his house's to send). **Houses choose by the same rows,** in code: `ridersFor(w, side, host)` in `captains.js` returns who a house sends, and `assignCaptain`'s lord rule moves into it unchanged: the commander as for you; its lord if free and the host is `lordFrom` men or more, or any host but a raid for a hothead's lord, and no other army of the house has him; its grown kin who are neither its heir nor holding a post, at most `kinMax`, with a host of `kinFrom` men or more (a hothead house sends its heir too). A house's league host (`diplomacy.js`) and great host (`rivals.js`) call it where they make their army. Nothing here is a help only one side has: you can tick the same people.

### 3. What the player risks and gains (one line each, shown under the group's title)

- **Gained:** the men near them fight better and hold longer, and they win battles, levels and friendships beside the men (V2-3's ties from shared battles).
- **Risked:** if the host is beaten they may be taken (paid for, or won back by taking the place that holds them), hurt and home for ten minutes, or killed.
- And for your lord only: **while he rides, the place he stands in loses "the lord is here"** (`LORD_HERE`, +8 mood, `world.js` 86, through `lordAt`). That is today's rule; say it on his row: "Ashford loses its +8 while you are away".

### 4. Presence: what each person adds

Passive only; no button, no ability, never anything to activate. What a person adds is **a list of named passive effects**, `presence(w, p)` in `captains.js`, returning `[{ key, name, n, reach }]` where `reach` is `'own'` (the regiment they ride with), `'near'` (regiments within the effect's reach) or `'army'` (every regiment of their side). In V2 the list is made of three parts, and nothing else adds to it:
- **their kind's own effect** (command or blood, below);
- **their traits** (`CAPTAIN_TRAITS`, as today, `reach: 'own'`);
- **their skills**, where V2-7 says a skill reaches the battlefield (for example a lord's command); V2-7 names the key, size and reach, and V2-5 only reads the list.

There are no upgrades in V2. V3's upgrade tree for lords and captains will add its entries to this same list; nothing here needs to change for it.

The battle reads effects by `key` (`command`, `blood`, a trait's key, and any key V2-7's skills add, each read where that stat is read: hit chance, morale ceiling, morale lost per death, arrows taken, charge). The host card's hover is this list, worded: one line an effect. For each regiment `r`:
- **Command** = the best, over command riders of its side, of: the rider's level `L` for his own regiment; `L × nearShare` for a regiment within `commandReach` metres of him. A vassal in person counts as level `1 + title` (Sir 1, Baron 2, Count 3, Duke 4: `v.title + 1`). Command gives, per point: hit chance `+cmdHit`, morale ceiling `+cmdMorale`, and `cmdSteady` less morale lost per man killed (most `cmdSteadyMax`). These are today's 0.015, 2, 0.03 and 0.3, unchanged.
- **Traits** (`CAPTAIN_TRAITS`) help the rider's own regiment, as today: `hasTrait(r, key)` is true if any command rider riding with `r` has it.
- **Blood** = the larger of: the lord's army-wide `lordArmy` (1) for every regiment of his side; `lordNear` (2) within `lordReach` metres of the lord; `kinNear` (1) within `kinReach` metres of a kin rider. Blood gives, per point, hit chance `+bloodHit` and morale ceiling `+bloodMorale`: today's 0.01 and 4.
- **Command and blood add;** two riders of the same kind never stack on one regiment. More riders help by covering more regiments, not by piling up. **Any other effects of the same `key` follow the same rule** (the best one reaching a regiment counts); effects of different keys add.
- **Several lords in one battle** (the creator's ruling): a side may carry any number of lords, its own and its allies' (the wing's armies, `World.lend`, bring their riders into the battle with their men; a league host's member lords; a sworn house's lord riding with his men in your host, rule 2.8). Each is a blood rider with his own fate; the best blood reaching a regiment counts, whichever lord it is. When any lord of a side is struck down, the shock (below) falls on his own house's regiments in full and on the rest of his side at half.
- **Where they ride** (`seatRiders(battle, side, army, regs)` in `captains.js`, called by `campaign.js` `leaders` (547) and in place of `World.seatCaptain` (1845) for village fights): the commander with the biggest foot regiment, the lord with the next (today's rule, `leaders`), each vassal in person with the biggest regiment of their own men (`u.vas === v.id`) or else the biggest left, then everyone else with the biggest regiment that has no rider yet, then doubling up from the biggest. Village fights seat every rider of the attacking army (today only its captain) and every rider in the place's `p.riders` for the defence.
- **Hit points:** a captain `40 + 4L` (today), a lord 70 (today), kin `kinHp`, a vassal as a captain of his level.
- **Struck down** (his soldier's hp reaches 0): the battle marks the rider down, takes him off the field and shakes both armies by kind: command `−12` to his side / `+6` to the foe (today's captain), a lord `−20` / `+8` (today's), kin `−8` / `+4`. **The battle never writes the person's record;** what became of him is the world's to decide (rule 7).

On the host card and the army card the riders show as one line: "Rides: You · Captain Hale (3) · Aelis". Hover gives each one's numbers, worked out: "You: the whole host +4 morale and +1% to hit; within 60 m of you +8 and +2%".

### 5. The battle code, in steps that each leave battles as they are

`battle.js` is 3,253 lines; change it in this order, each step a commit, and run the bench check (Checks, 1) once when step 4 is done (the one mid-way check of the build order).

1. **One list (required: several lords and captains per side).** Add `this.riders = []` to the constructor. An entry: `{ person, kind: 'command' | 'blood', lord: true|false, house, side, reg, soldier, startXp, effects, died: false }` (`effects` is `presence(w, person)`, handed in with the person; `house` the lord's own house, for the shock), and, so every reader of today keeps its fields, a command entry also has `captain: person` and a blood entry `lord: person`. `setCaptain(side, captain, reg)` and `setLord(side, lord, reg)` push an entry, keeping their signatures and everything they do now; calling `setLord` twice for a side adds a second lord, it no longer replaces. Replace the two arrays with getters for today's readers: `get captains()` returns, for each side, its first command entry or `null`; `get lords()`, its first entry with `lord: true` or `null`. New code reads `this.riders`. Add `addRider(side, person, kind, reg)` for kin and vassals (as `setCaptain` but with `kind`; a kin soldier's look is `'captain'` until kin art exists, a woman's `'lady'` model when `person.sex === 'f'`). Nothing else changes; `audio.js` 510 reads `lords[side]` and still works.
2. **Bonuses over the list.** `captainBonus(r)` and `lordBonus(r)` loop over `this.riders` of `r.side` and return the best command and the best blood (rule 4). With one captain and one lord the numbers are exactly today's. `hasTrait` loops too.
3. **One way down.** In `kill` (2918), find the entry whose `soldier` is `t` and call `riderDown(R)`, which does what `captainDied` and `lordDied` do now (the event line, the morale shocks from `RIDE_T.shock` by kind, `reg.captain = null`) and sets `R.died = true`, **without** `person.alive = false`. `captainDied` and `lordDied` become one-line wrappers, kept so nothing else breaks. `champion()` (1647) takes the lord entry, else the first command entry, as today; the stand-in champion stays outside the list.
4. **One report.** `riderReport(R, { where, foe, at })`: what `captainReport` does today for a command rider (xp, level, a trait, a memory line), and for everyone `{ person, died, hurt: !died && soldier.hp < startHp × hurtShare, won }`. `captainReport(side)` and `lordReport(side)` become wrappers on the first entry of each kind, and `lordReport`'s `wounded` keeps meaning hp under 35 for a lord (so step 4 changes nothing). Add `ridersOf(side)` for the world to loop.
5. **Seating.** `seatRiders` (rule 4) replaces `leaders`' two lines and `World.seatCaptain`. From here on a battle can hold any number of riders.

### 6. After a fight: one fate for everyone

`fates(w, sides, where)` in `captains.js` is the one place where what became of riders is decided. `sides` is `[{ side, army or null, place or null, won, riders: [{ pid, down, hurt }] }, …]`.

1. **Who calls it:** `afterBattle` (field battles, from `battle.ridersOf`); the end of a village fight (`World.stormEnded` and the storm's `onLeave` in `attackTown` (~1858), from the town battle's `ridersOf`); and every fight settled by numbers: `World.autoResolve`, `autoAssault`, the siege's assault (~1990) and `clash`. For a settled fight, a rider is **down** with chance `lossShare × resolvedDown`, where `lossShare` is the share of his side's men lost (`r.lossA` or `r.lossD`), and never hurt.
2. **The table** (`RIDE_T.fate`, rows below) gives, for each rider, by what happened and whether his side held the field, the chance of each end. Sworn (captains, vassals, jarls) and blood (lords, kin) have their own columns.
3. **Rolls** use V2-2's `roll(w, pid, k)` with `k = 7000 + p.fates` (`p.fates` counted up on the person and saved), never `w.rand()`.
4. **The ends:**
   - **Killed:** `alive = false`, `died = { at, how: 'battle', where }`. A captain: today's log line, grudge and `a.captain = null` (`afterBattle` 86–90). A house's lord: `lordFell` (V2-2's version). A kin or vassal: V2-6's death rules. **Your lord in V2-5: never killed.** Where the table says killed, he is "struck down and carried from the field more dead than alive" as today (`lordFell`, `captains.js` 108: `hurtUntil = now + 2 × hurt`). V2-6 changes this one line.
   - **Taken:** rule 9, by the side that held the field (for a settled fight, the winner; with several winners, the one with most men there).
   - **Hurt:** `hurtUntil = now + hurt`; he leaves the army and goes home to mend (rule 1.6). A commander who goes leaves the army to `assignCaptain`'s next pick.
   - **Unharmed:** rides on.
   - **In a trial of arms** (`w.honour` set by `trial.js`), a rider who would be killed or taken is hurt instead: the trial's promise is that no grudge is kept for its dead.
5. **The outlaw king and the pretender** keep their own ends: they are never taken; when their host is broken they are done as today (`kingFalls`, `crown.js` `beaten`), with `died = { at, how: 'broken' }` in place of the bare `alive = false`. If the table kills one first, call the same end. Jarls are taken by the table like any captain; Norrhold never ransoms (rule 10).
6. **Shared battles:** V2-3's bonds from fighting side by side (its section 3.1, written where `world.js` writes the `beaten` grudge after a field fight, ~1441) read who fought from `a.lord` and `a.captain`. Change that one read to every rider in `a.riders` of each army in the fight (and `p.riders` for a village's defence), taken before `fates` runs, so the taken and the hurt bond too and the dead do not. Village fights and settled fights call the same bond rule.
7. **Captains' memories and levels** (`captainReport`'s work) happen before fates, as today, so a captain taken after a win keeps the level he earned.

### 7. One shape for capture, wounds and ransom

Every person may carry:
- `hold`: `null`, or `{ by: side, at: place id, since, askedAt, kind: 'captive' | 'hostage', movedAt, until }` (`until` only for V2-4's hostages).
- `hurtUntil`: game time until mended, or `0`.

1. **These replace, everywhere:** `c.captive`/`c.askedAt` (captains), `H.captive`/`H.askedAt` (a house's lord), `w.lordCaptive`/`w.lordAskedAt`/`w.lordHurt` (your lord). Helpers in `people.js`: `held(p)` (the holding side or `null`, for a captive or a hostage alike), `heldAt(w, p)` (the place), `hurt(w, p)`, `free(w, p)` (rule 1.6). Change every reader (on 2026-11-28: `captains.js` 46–48, 66–67, 187–197; `world.js` 2333–2337 `lordAt`; `events.js` 195–197, 443, 484; `campaign.js` 1344; checks) to the helpers. `lordAt` returns `null` while your lord is held, as now.
2. **Take:** `takeCaptive(w, p, by, near)`: sets `hold` with `at` = the holder's walled place nearest `near` by the holder's roads, else its seat, else its nearest place; for outlaws, the king's lair (`state(w).king.lair`) or else their nearest camp; for Norrhold, the Gate or its nearest war camp. Takes him from his army (`seatRiders`). Logs and heralds as `takePrisoner` and `lordTaken` do now, naming the place: "Captain Hale was taken prisoner at Rookdale. He is held at Stowe." `warEvent(w, by, side, 'captain' | 'lord', …)` as today (`'lord'` for kind lord, `'captain'` for everyone else).
3. **While held:** they cannot ride, sit on a council (V2-3), marry (V2-2 already) or hold a place's business. A held lord: his house's hosts march without him (today's rule in `assignCaptain`, now in `ridersFor`). Your lord held: "you can ride with no army", as today.
4. **Broken out by taking the place.** Whenever a place's owner changes, by any path (storm, siege, yield, a peace term, a house broken; `World.takePlace` and every other owner write: search `\.owner = ` in `world.js` and `peace.js`), each person held there: of the new owner's side, goes home free; of anyone else, is held now by the new owner at the same place. Herald for yours: "Captain Hale is free! Taking Stowe broke his chains." The chronicle writes it.
5. **What the besieger sees.** A place card (`campaign.js` place card, and the siege view's banner in `siegeview.js`) of a place holding anyone the viewer knows: "Holds: your captain Aldric Hale · Lord Edric Varn's daughter Edith". Yours are always known; others when the place is visible. Before the fight, the attack card says "Take Stowe and Captain Hale goes free." The ransom card (rule 8) names the place: "…held at Stowe (take it and he goes free)".
6. **What the holder can do:**
   - **Ransom** them (rule 8).
   - **Move** them: once every `moveRest`, to another place of the holder reached by its own roads, and only while the place is not **beset** (an enemy army at war with the holder is camped at it or storming it). Instant. You: a "Move to …" button on the place card's "Holds" line, with a list of your places. A house: moves its captives from a place, not its seat, to its seat when an army at war with it is marching on that place (its `path` ends there); said to you only if the captive is yours: "House Varn has moved Captain Hale from Stowe to Varnhold." Once beset, the line reads "can no longer be moved".
   - **Keep them as a hostage** (V2-4): V2-4's hostage term writes this same `hold` with `kind: 'hostage'`, `at` the holder's seat and `until`; a hostage is never offered for ransom while `until` lasts and goes home when it ends; taking the place frees them like any captive. **A hostage whose giver broke its word** becomes `kind: 'captive'` (`until` cleared, `askedAt` now) and is offered for ransom by rule 8. A ward (V2-4's `child.ward`) is not held and has no `hold`; V2-4 sends a ward home when the seat it lives at changes owner.
7. **Wounds for anyone:** `hurtUntil` is set by `fates` (rule 6.4) and by the lists (`events.js` 197, today `w.lordHurt = w.time + 300`). A hurt person cannot ride; their Muster row says "Mending: N min".

### 8. `tickRansoms`: one loop

```
for each person p with hold.kind === 'captive', alive, every askEvery since hold.askedAt:
  holder = FACTIONS[hold.by], theirs = FACTIONS[p.side]
  if the holder is broken or gone: free, home
  if p.side is null or their house is broken: free, and they leave the realm (side: null)
  if either side is Norrhold or the outlaws' pretender: skip (the north does not bargain)
  price = ransomPrice(p)
  if hold.by === 0: theirs offers price for them (an offer card; accept, or decline and it rests as today)
  else if p.side === 0: the holder asks price of you (an offer card; pay or decline)
  else: theirs pays the holder if it holds price + its arming reserve (holdings.js, the reserve its other spending keeps), else it waits
```

- **Prices** (`ransomPrice`, `RIDE_T.ransom`): a lord `350` (today's `LORD_PRICE`), an heir `250`, other kin `150`, a vassal `100 + 50 × title`, a captain `60 + 45 × level` (today's `price`). Outlaws ask the same and pay nothing for theirs.
- The offers' words stay as today's, with the person's name and where they are held. The resting of a declined offer (`offerResting`, `offerDeclined`) is keyed by `ransom:<pid>`. V2-3's bond "Ransomed by you" and its "Ransomed their men" mark are written by the one loop for anyone ransomed, not only captains.
- **A vassal of yours held:** pay within `vassalWait` of their capture and they mark it, "Ransomed me from Varn" (`mark(w, v, +vassalPaid, …, Infinity)`); each ask you decline marks "Left me in Varn's chains" (`−vassalLeft`, fading over 1800 s). Their spouse's house minds nothing extra.
- **Release** for nothing is V2-4's ("ransom or release a captive"): it calls `freeCaptive(w, p)`, the same function a paid ransom calls.

### 9. Saves

Each part takes one more save version (the next free number, `V2_GO.md`). Their migrations, on the raw save:

**V2-5a:**
- each person: `fates: 0`; each army: `riders` = its captain's pid if `captain`, then its lord's pid if `lord` is not null; each host in `hosts`: `riders: []`; each army and host: `lordWaits: false` (rule 2.6's waiting tick); each place: `riders: []`.

**V2-5b:**
- each captain with `captive` defined: `hold = { by: captive, at: <rule 7.2's place for the holder>, since: askedAt ?? time, askedAt: askedAt ?? time, kind: 'captive', movedAt: -1e9 }`; delete `captive`, `askedAt`. Rule 7.2's place, in the migration: the holder's seat, else its first place; for the outlaws, the king's lair (`state(w).king.lair`), else their first camp; for Norrhold, the Gate.
- each house with `captive` defined: the same on its lord's person (`lordPid`); delete `captive`, `askedAt`.
- `world.lordCaptive` not null: the same on your lord's person (`askedAt` from `lordAskedAt`); `world.lordHurt` → `hurtUntil` on your lord; delete the three keys, and drop them from `WORLD_KEYS` (`save.js` 144).
- a person who already has a `hold` of `kind: 'hostage'` (V2-4 writes that shape) keeps it as it is. A person with V2-4's older `held = { by, until, since }` (a V2-4 built before the review): `hold = { by, at: the holder's seat, since, askedAt: null, kind: 'hostage', until, movedAt: -1e9 }`; delete `held`.
- each person: `hurtUntil ?? 0`, `hold ?? null`.

## What the player sees

- **The Muster sheet:** the "Who rides with this host" group on top (rule 2), its risk and gain lines under the title, a "Tick all" and "Clear" as other groups have (Clear leaves the commander).
- **The host card and the army card:** "Rides: You · Captain Hale (3) · Aelis", hover for numbers; "Who rides…" in place of "Ride with this army".
- **A place card that holds people:** "Holds: …" with "Move to …" for yours.
- **Ransom offers** naming where the person is held.
- **Heralds, each once:** your lord taken (today's); a kin of yours taken; a captive of yours freed by a siege.
- **Log lines:** each rider's end after a fight in one line per side: "At Rookdale: Captain Hale was taken (held at Stowe); Aelis was hurt." Not one line per person.
- **In battle:** the riders' soldiers as today (captain, lord or lady models), and the event line when one is struck down.

## The bloat test

| New thing | Could it be a line on something that exists? |
|---|---|
| The riders group | It is a group on the existing sheet, same rows and ticks as the others. |
| "Who rides…" | Replaces "Ride with this army"; opens the same sheet. No new panel. |
| Presence numbers | Not on the line: only on the row's words and on hover. |
| "Holds:" on a place card | A line on the card; "Move to" only on your own. |
| `hold` and `hurtUntil` | Replace five fields; nothing new to learn. |

No new screen, no new button family, no new number on a line except the hover.

## Rules that stay

- Every army of 20 or more has a captain; houses' lords ride as today (`lordFrom`, the hothead rule).
- The size of every bonus with one captain and one lord; captains' traits, levels and xp; the duel and the champion.
- Ransom prices, the 240-second ask, offers that rest when declined, the north not bargaining.
- Your lord is never killed in V2-5 (V2-6 decides that).
- `H.lord` and `H.trait` as V2-1 and V2-2 left them.

## Numbers (`RIDE_T`, one exported table in `captains.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `lordFrom`, `kinFrom`, `kinMax` | 120, 300, 2 | A house's lord rides with hosts this big; its kin with hosts this big, at most this many |
| `cmdHit`, `cmdMorale`, `cmdSteady`, `cmdSteadyMax` | 0.015, 2, 0.03, 0.3 | Per point of command: hit chance, morale ceiling, less morale lost per man killed (today's) |
| `nearShare`, `commandReach` | 0.5, 50 m | A command rider's help to a regiment near him (today's) |
| `lordArmy`, `lordNear`, `lordReach` | 1, 2, 60 m | A lord's blood points to his whole army and near him (today's) |
| `kinNear`, `kinReach`, `kinHp` | 1, 40 m, 50 | A kin rider's blood near them; their hit points |
| `bloodHit`, `bloodMorale` | 0.01, 4 | Per point of blood: hit chance, morale ceiling (today's) |
| `shock` | command −12/+6, lord −20/+8, kin −8/+4 | Morale to his side / the foe when a rider is struck down |
| `hurtShare` | 0.5 | Under this share of his starting hp at the end, a rider is hurt |
| `resolvedDown` | 0.3 | In a fight settled by numbers, the chance a rider is down is his side's loss share times this |
| `fate` | see below | What becomes of a rider |
| `hurt` | 600 s | Mending (today's `HURT`) |
| `askEvery` | 240 s | Between ransom asks (today's) |
| `ransom` | lord 350, heir 250, kin 150, vassal 100 + 50 × title, captain 60 + 45 × level | Ransom prices |
| `moveRest` | 300 s | A captive can be moved once in this long |
| `vassalWait`, `vassalPaid`, `vassalLeft` | 600 s, 8, 6 | A vassal ransomed in time is grateful; each declined ask, a fading grudge |

**`RIDE_T.fate`** (each cell: the chance of each end; the rest is "unharmed" where none is given):

| What happened | His side | Sworn (captain, vassal, jarl) | Blood (lord, kin) |
|---|---|---|---|
| Struck down | held the field | killed 0.5, else hurt | killed 0.25, else hurt |
| Struck down | beaten | killed 0.5, else taken | killed 0.25, else taken |
| Hurt (under half his hp) | beaten | taken 0.8, else hurt | taken 0.9, else hurt |
| Standing | beaten | taken 0.33 (today's `CAPTURE`) | taken 0.5 |
| Hurt | held the field | hurt | hurt |

Today a captain struck down always dies; under this table half do. Today a wounded lord on the losing side is always taken and an unhurt one never; this table makes capture likely rather than certain, and possible unhurt. A retreat (`b.retreated`) is a beaten side.

## Checks (a new "Riders" group in `src/checks.js`)

1. **The bench.** Before step 5.1, add to `tools/fieldbench.html` a `fight` option that seats one captain on side 0 and a captain and a lord on side 1 (`setCaptain`, `setLord`, as `campaign.js` `leaders` does), and record for 6 seeds: winner, both sides' losses, the time it ended, each captain's xp after `captainReport`, whether each was struck down. Save as `tools/fixtures/bench-riders-v1.json`. After step 5.4, the same 6 seeds give the same numbers exactly. (`checks.js` can load the bench in a hidden frame as other checks load fixtures; if it cannot, run it by hand and say so in each commit.)
2. Every army's `captain` and `lord` equal what `seatRiders` would write from its `riders`; every rider is alive, free but for riding, and in exactly one army or one place's `riders`; `p.army` names the army they ride with.
3. Every army of 20 men or more has a commander first in `riders`.
4. No person has `captive`, `askedAt` (outside `hold`) or `held`; every hostage is a `hold` of `kind: 'hostage'` with an `until`; no house has `captive` or `askedAt`, and the world has no `lordCaptive`, `lordAskedAt` or `lordHurt`.
5. Every `hold.at` names a place owned by `hold.by` (or, for a hostage, the place V2-4 put them); every held person is alive and rides with nobody.
6. After a place changes owner, nobody is held there by its old owner.
7. **Ransom, all three ways,** on a throwaway world: your captain held by a house (an offer comes, paying frees him and moves the gold); their lord held by you (an offer comes); a house's captain held by another house with gold enough (paid within two asks, with no offer to you).
8. **A settled fight** with a house's lord riding on the beaten side: over 50 fights on a throwaway world, he is taken in roughly the table's share, and never by `w.rand()` (the world's random stream is the same before and after `fates` runs: compare `w.rand` state, or count calls). V2-6 replaces this check with its check 11 when it lands.
9. No child lord is in any army's `riders` or `a.lord`, in any battle's `riders`, or on a Muster row as tickable; a seat that falls with a child lord in it leaves him held by the taker.
10. An old save loads: every `tools/fixtures/save-v2-*.json` there is, and both V1 fixtures, migrate, with captives (one held by the outlaws), a captive house lord, any hostage, and your lord's wound carried into `hold` and `hurtUntil`; a save and reload gives back every rider, hold, wound and waiting tick.

## Done means

**Both parts:** `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Riders group's checks for that part pass; every earlier group still passes. The report says what was played by hand, what was set up by script, and what was not seen.

**V2-5a:**
- The bench numbers match (check 1), once after the battle steps and again in its checking pass. Checks 2, 3, and 9's riding half (no child lord rides) pass.
- **Played by hand,** in your own clone on your own port: a Muster with you, a kin and a second captain ticked; your lord ticked onto a host away from his seat, its "Joins when the host passes…" line, and his joining as it passes; the host card's riders line and its hover; a field battle fought by hand where a kin's soldier is seen with a regiment that is not the commander's; "Who rides…" from an army card; a house's host with its lord and kin riding (read from `window.game`, and the army's hover on the map). Screenshots of each.
- `DESIGN_NOTES.md`: "Riders": the rider list, the copies `a.captain` and `a.lord`, presence, your lord's waiting tick.
- After the checking pass, export `tools/fixtures/save-v2-5a.json` from the Duke test world with at least: an army with three riders, a host with riders waiting, a place's `riders`, your lord waiting on a host (list them in the report). Every later spec's "an old save loads" check loads it.

**V2-5b:**
- Checks 4 to 8, 9's seat half (a child lord taken in his keep) and 10 pass.
- **Played by hand:** a lost battle in which someone of yours is taken (play it, or set the odds to 1 by console for one fight and say so); the ransom card naming the place; that place's card showing "Holds"; taking the place by storm and the herald of the freed captain; a settled fight's one log line of riders' ends. Screenshots of each.
- A measured run: 10 passive seeds to 120 minutes (`tools/housesim/` or a passive campaign), counting house lords and kin taken, ransomed, freed by siege and killed; say the counts. Bar, set now: at least one house lord taken by another house in most seeds; no captive held longer than 20 minutes by a house that could pay.
- `DESIGN_NOTES.md`: "Riders and captives" gains the fate table, `hold`, where captives are held, and breaking them out.
- After the checking pass, export `tools/fixtures/save-v2-5b.json` from the Duke test world with at least: a captain, a house's lord and your lord each held, one held by the outlaws, a moved captive, a hurt rider mending (list them in the report).

## Build order (`HOW_WE_BUILD.md` section 9: build the batch, then check the batch, then revise)

Two batches, each one builder's, each with its own steps and one checking pass. Commit and push after every step (`git pull --rebase origin main` first), so a stop loses nothing. **Do not load the game, run `checks()` or play between steps,** with the one exception named in V2-5a step 1.

### V2-5a: the battle's rider list, presence, the Muster row

Can be built beside V2-3a: it touches `battle.js`, `mustersheet.js`, `world/muster.js`, `campaign.js` (`leaders` and the army card), and the writes of `a.lord` and `a.captain` (rule 1.2), but neither `tickRansoms` nor `lordFell`. Rules 1 (all but 1.7's seat that falls), 2, 3, 4 and 5; section 9's V2-5a part.

1. **The battle's list of riders.** The bench fixture on today's code (check 1), then battle steps 5.1 to 5.4. **The one mid-way check:** run the bench once when 5.4 is done; the same 6 seeds must give the same numbers. Everything after this stands on the list, so it must be right first. Commit after each part.
2. **Riders on armies:** `a.riders`, `seatRiders`, the copies, every write of `a.lord` and `a.captain`, joining and removing armies, `p.riders`, `H.riders`, battle step 5.5 (seating), your lord's waiting tick (rule 2.6), V2-5a's save migration. Until V2-5b, `afterBattle` keeps today's ends, read from the wrapper reports (a captain whose report says `died` is killed as today, a lord as `lordFell` does today), so nothing changes in the world but who rides. Commit.
3. **What the player sees:** the Muster row and "Who rides…", `presence` and the hover, houses' `ridersFor`, rule 1.7 on every riding path; checks 1 to 3 and 9's riding half written. Commit.
4. **Check V2-5a once, then revise.** One pass: the bench again, checks 1 to 3 and 9's riding half, `checks()` on a fresh campaign and every test world, V2-5a's part of "Done means" played by hand, with screenshots. Fix what the pass found and re-check only what changed. Export `tools/fixtures/save-v2-5a.json`; `DESIGN_NOTES.md`; the report. Commit.

### V2-5b: one shape of capture, fates on every fight path, breaking out (after V2-3a and V2-5a have landed)

It rewrites `tickRansoms` and `lordFell`, which V2-3a also changes, so it waits for V2-3a. It touches `captains.js`, the fight paths in `world.js`, `siegeview.js`, `events.js` and `save.js`. Rules 6, 7 and 8, rule 1.7's seat that falls; section 9's V2-5b part.

1. **One shape of capture:** `hold`, `hurtUntil`, the helpers, every reader moved, `tickRansoms` as one loop, prices, V2-5b's save migration. Commit.
2. **Fates and captives:** `fates` and its table from every fight path (your lord struck down as today), the trial of arms (rule 6.4), the bonds' read of `a.riders` (rule 6.6, if V2-3b has landed; if not, say in the report that V2-3b must read `a.riders`), `takeCaptive`'s place, the child lord taken in his keep, breaking out by taking the place, moving, what the besieger sees, the lines and heralds; checks 4 to 8, 9's seat half and 10 written. Commit.
3. **Check V2-5b once, then revise.** One pass: checks 4 to 10, `checks()` on a fresh campaign and every test world, the measured run, V2-5b's part of "Done means" played by hand, with screenshots. Fix what the pass found and re-check only what changed. Export `tools/fixtures/save-v2-5b.json`; `DESIGN_NOTES.md`; the report. Commit.

## Art

None needed. Kin ride as the captain model, women kin as the lady model, until V2-2's portraits and any kin models exist. (If the creator wants kin on the field to read apart from captains, that is one model brief: a mounted noble in house colours without a banner.)

## Assumed of the other specs

- **V2-3** (pushed while this was written, `specs/V2_3_RELATIONSHIPS.md`): `opinionOf`, marks through `mark` and `markOn`, bonds from fighting side by side (rule 6.6 changes only who it counts), "Ransomed by you" (rule 8), and the People tab, where captives already show under Your captains.
- **V2-3** may put kin and vassals on a council; a held person sits on none (rule 7.3).
- **V2-4**'s "Ride together" is this row: V2-5 builds the riding; V2-4 owns what friendship it yields. V2-4 is built after V2-5b: its hostage writes this spec's `hold` with `kind: 'hostage'`, `at` and `until` (its section 2.5, after the review), a ward stays `child.ward`, and its "release a captive" calls `freeCaptive`.
- **V2-6** turns "your lord is never killed" into the real rule, decides what follows a kin's, vassal's or captain's death, and replaces check 8.
- **V2-7** gives your lord skills; where one reaches the battlefield it is an entry in `presence(w, p)` (rule 4) with its key, size and reach in V2-7's table. There are no upgrades in V2 (V3 adds them to the same list). V2-7 keeps `lordAt()` as the one record of where your lord is (no `lordStay` or `lordRoad`), and its command enters presence as his blood entry, scaled, so the battle and the Muster hover read one list.

## Decided by the creator (2026-11-28)

1. **Your lord rides with a host only when you tick him, never by default:** "yes". He is never put at risk without your choosing, and keeping him home keeps his seat's +8. The houses' lords ride with their great hosts by their own choice, as today.
2. **Captains struck down die half as often, the rest taken or hurt:** "yes". Today a captain struck down always dies; under the fate table half are taken or hurt instead.
3. **Several lords and captains in one battle:** "yes we need to be able to have multiple lords per battle" (rule 4, battle step 5.1).
4. **A child lord never takes the field** ("child lords cannot appear on the field", V2-6 rule 4.4): rule 1.7 here.

Also decided elsewhere, which this spec keeps to: a victor may demand a hostage (V2-4, `hold.kind = 'hostage'`); the lord creator lets you be a woman (V2-7: every line names your lord by `sex`, and a woman rides the lady model); a new captain is raised from a remembered man in the ranks (rule 1.3: where `assignCaptain` makes a new captain, it uses that rule's source, V2-7 or V2-8, once built).

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- Captains, kin and vassals come and go from a host instantly, wherever they are; nobody walks to the muster. Only your lord waits for the host to reach him (rule 2.6), because V2-7 makes where he is matter; leaving an army, he is home at once, as today.
- Sellswords' captains do not ride as people in V2-5; companies keep their captain's name only.
- A rider's presence is not added to a settled fight's power: auto-resolve reckons men as today. (If riders should count there, it is one factor in `resolve` and `autoOdds` together; leave it out unless the measured run shows houses' riders never matter.)
- The outlaw king and the pretender are never taken.
- A captive is held where he is taken to; he does not walk there.
