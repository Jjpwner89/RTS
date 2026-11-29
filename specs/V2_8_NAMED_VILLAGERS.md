# Spec: villagers with names (V2-8)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 7: "Anyone who has done something gets a name and a true line of history: fought at Rookdale, survived the raid, came as a refugee. Ordinary villagers get a name and a trade when clicked, and nothing more. No simulation of every life. A villager can climb: villager, veteran, captain, knighted vassal. You can follow one man up it."), `V2_V3_BUILD_PLAN.md` V2-8, and the orchestrator's ruling of 2026-11-28 (below). Not yet reviewed by the creator or a second designer.

**Needs built first:** V2-1 (`w.people`, `addPerson`, kinds, knighting keeps the record), V2-2 (`PEOPLE_T`'s names table, `roll(w, pid, k)`), V2-5 (`a.riders`, `assignCaptain` / `ridersFor`, the Muster's "who rides" row). It is the last V2 step; it does not need V2-7.

## Why

- The creator wants the character side to grow as the player rises, and the realm to stay the weight. Named regiments (`specs/DELIGHT.md` 1) and the homecoming were liked for the same reason this spec exists: they show what already happens.
- What the game has today (read on `main`, 2026-11-28):
  - **A villager is a moving body with no name.** `Town.addVillager` (`economy.js`) makes `{ id, x, z, state, job, … }`; `id` is the list's length at that moment, so it repeats. Nothing can be clicked: `controls.js` picks a regiment, else a building (`pickBuilding` → `townView.buildingAt`).
  - **In a save a village's people are a number** (`save.js` `packTown`: `people`, plus `vets` as `xp` or `[xp, regimentName]` for each villager with experience). On load the veterans are handed to the first villagers in the list. Nobody survives a reload as himself.
  - **Men on the map are counts.** A regiment marching out (`Town.takeTroops`) removes its villagers and becomes `{ key, count, name, xp, … }`; coming home (`addTroops`, `disband`) makes new villagers. A regiment carries marks (`economy.js` `MARKS`, `CARRIED`) but not men.
  - **What the game does remember:** a named regiment's name, where it was raised (`u.born`) and its battles (`u.battles`, `names.js`); the village's memory of a named regiment stood down (`town.oldNames`, and `v.of` on its old men, `names-kept.js`), and `raise` calls those men first when that kind is levied again; battles named after the nearest place (`world.js`, the cairns); those who fled a lost place and where from (`fled.from`, `militia.js` `takeIn`, `economy.js`'s "One of those who fled Rookdale has come to us"); a village's militia beating raiders off (`economy.js` `endAttack`, "The militia beat them off"); the chronicle (400 entries, the oldest dropped).
- **The orchestrator's ruling** (2026-11-28): do **not** save a record for every villager. An ordinary villager's name and trade come from a hash of the place and his slot, with nothing saved. A person record (`w.people`) is made only at the moment someone does something worth remembering; the spec caps how many are kept per place and says who is forgotten first, and says what the save grows by.

**The goal: anyone the game saw do something is a person it remembers, with a name and a history made only of what really happened; anyone else has a name and a trade when clicked; and a man from the fields can be seen to rise to captain and to knight.**

## The rules

All numbers are in `FOLK_T` (below). New code goes in `src/world/folk.js` unless a rule names another file. **Nothing in this spec calls `w.rand()`, `Math.random()` or a town's `t.rand()`**: every roll is a hash (V2-2's `roll(w, pid, k)`, or rule 1's `slotHash`), so no world and no village plays differently from its seed.

### 1. An ordinary villager: a name and a trade, nothing saved

- **A slot.** `Town.addVillager` gives each villager `slot = this.slotNext++` (`slotNext` starts at 0 on every town, and is not saved). The slot never changes while the game runs, so a man keeps his name all session however others come and go.
- **A name.** `folkName(placeKey, slot)`: `slotHash(placeKey, slot, k)` is a small hash (mulberry32 of a string hash of `placeKey` and `slot` and `k`), giving `[0, 1)`. Sex: `'f'` if `slotHash(…, 0) < FOLK_T.women` else `'m'` (see "For the creator", item 1). First name: from V2-2's names table for that sex, by `slotHash(…, 1)`. Surname: from `world/captains.js` `LAST` and `vassals.js` `LAST` together, by `slotHash(…, 2)`. "Wat Fletcher", "Ada Brand". `placeKey` is the place's `id` in a campaign and `'village'` on the stand-alone `town.html`.
- **A trade,** worked out when shown, never stored, from what he is doing now (`TRADES` in `folk.js`):

| He is | His trade reads |
|---|---|
| `state === 'work'`, `job` a building | `TRADES[job.kind]` if it has a word ("a miller at the mill", "a woodcutter", "a farmer at the north field"), else "works at the {building's name}" |
| `state === 'build'` | "a builder, at the {site's name}" |
| carrying (`task.kind === 'haul'`) | "a carter" |
| `state === 'idle'` | "a labourer, out of work" |
| a soldier (`state === 'soldier'`) | "under arms, with {regiment name}" |
| sheltering, fleeing | "a {trade before, if known, else 'villager'} of {place}" |

  Fill `TRADES` for every building kind in `BUILDINGS` that has `jobs` (grep them); the words are the builder's, short and plain ("a tanner", "a smith", "a shepherd").
- **After a reload** the town makes its villagers again in the saved order with slots 0, 1, 2 …, so an ordinary villager may answer to a different name after a save and reload if anyone left the village since the last one. That is the price of saving nothing for him, and it is accepted (the orchestrator's ruling). **Nobody the game remembers (rule 2) ever changes name**: his name is on his record.

### 2. A remembered person: a record, made only at a deed

- A remembered person is a V2-1 person of the new kind **`'folk'`** (add it to V2-1's list of kinds), made by `rememberFolk(w, { name, sex, side, home, reg, deed })` through `addPerson`. Fields beyond V2-1's common ones:

| Field | Meaning |
|---|---|
| `home` | The `id` of the place he belongs to. |
| `reg` | The name of the named regiment he serves in now (`u.called`), or `null`. |
| `away` | `null`, or `{ with, since }`: he marched with an unnamed regiment (`with`, its name) and has not been seen home since. |
| `seen` | `{ battles, men }`: his regiment's `battles` and its count when last looked at (rule 4). |
| `deeds` | `[{ at, k, place, reg, won, foe }]`: what he did, newest last, at most `FOLK_T.deeds` (6); when full, the second oldest goes (his first deed is how he came to be remembered, and stays). |
| `xp` | His experience as a soldier, the villager's `xp` when he was last a villager. |

- **The name** is the one he had: if he is a villager at the moment (rule 3 says when), `folkName(placeKey, v.slot)` and its sex; if he is a man inside a regiment on the map, with no villager to take it from, a name by the same rule from `roll(w, pid, k)` in place of `slotHash`.
- **`side`** is the side he serves: the owner of his `home` when made, or the regiment's side.
- **He does not age** (V2-2 ages family members only).
- **Every deed is a fact the game recorded at that moment** (rule 3). The words are built when shown, from the deed's fields, by `deedText(w, d)`, never stored as prose and never made up: `DEEDS` in `folk.js` has one row per `k`:

| `k` | Made when | Words |
|---|---|---|
| `named` | He was among the men when his regiment earned its name | "Stood with {reg} when they earned their name at {place}, in {year}." |
| `fought` | His regiment came through a fight | "Fought at {place} with {reg}{won ? ', and won' : ''}." |
| `fell` | He died in a fight | "Fell at {place}{reg ? ` with ${reg}` : ''}, in {year}." |
| `held` | His village beat off an attack and he fought in it | "Held {place} against {foe}, in {year}." |
| `fled` | He came to the village among those who fled a lost place | "Came here from {from} when it fell{foe ? ` to ${foe}` : ''}." |
| `home` | His named regiment was stood down in his village | "Came home to {place} when {reg} stood down." |
| `marched` | He marched with an unnamed regiment and has not come home | "Marched from {place} with {with}, in {year}." |
| `captain` | He was made a captain (rule 6) | "Made captain of {army} at {place}." |

  `{year}` is `yearName(at)` (`yearpage.js`) in small letters ("the second year"). `{place}` is the place's name, or the battle's name where the world gave it one (the cairns' naming in `world.js`: use the same name the chronicle used for that fight).

### 3. The only ways a person is remembered

Exactly these five. Each calls `rememberFolk` or adds a deed to an existing record. A village reaches the world through one hook, `town.deed(kind, villager, info)`, set by `World.makeTown` beside `moodHooks` (the stand-alone `town.html` has none, and remembers nobody).

1. **A regiment earns its name** (`names.js` `earnNames`, for every side it names): `FOLK_T.perReg` (3) of its men become remembered, `reg` = the new name, `home` = the place it was raised (`u.born`, found by name among `w.pois`, else the place of the fight), deed `named`. If the regiment stands in a village and its soldiers have villagers (`s.villager`), take the first three by `slot` (their names); else make three by `roll`. If any of its men are already remembered (they were levied from a village while remembered, rule 4), they count toward the three and get the deed.
2. **A named regiment comes through a fight**: rule 4.
3. **A village holds** (`economy.js` `endAttack`, in each branch where the village is still yours and the attackers are beaten or gone without taking it): **one** man, among the villagers who fought in it and lived (soldiers of `this.battle.regs` of side 0 with `fought`, militia or levy, with a `villager`), chosen by `slotHash(placeKey, attackCount, 3)` (`attackCount`, counted up on the town and saved with its state, so the choice is the same on any machine). If he is already remembered he gets the deed; else he becomes remembered. Deed `held`, `foe` = the attackers' name as the village's own line gives it ("Varn raiders", "outlaws").
4. **Refugees arrive** (`economy.js`, the loop that says "One of those who fled {from} has come to us"): the **first** villager of each `fled` group (mark `this.fled.told = true` once done; it is saved with `fled`) becomes remembered, deed `fled`, `from` = `fled.from`, `foe` = the house that took it if the world knows it. Into a house's place (no town, `p.eco.fled`, `world.js`'s `driftHome` for houses): the same, with no villager; he is "at home" there (rule 5).
5. **A captain is raised from him** (rule 6): the deed `captain`, and his record becomes a captain.

Nothing else makes a record: not working, not a long life, not being levied, not a battle fought in an unnamed regiment. (A man of an unnamed regiment who does something worth remembering is the one who held the village: rule 3.3.)

### 4. Remembered men in a named regiment

Once a second, in the same tick that calls `earnNames` (one sweep, `folkSweep(w)` in `folk.js`, after it), for each living remembered person with a `reg`:

- **Find his regiment** among `regiments(w)` (`names.js`) by `called === reg`. Found:
  - If its `battles` is more than his `seen.battles`, it has come through a fight. He survives with chance `min(1, men now / seen.men)` by `roll(w, pid, 100 + battles)`. Survives: deed `fought`, `won` = the regiment carries `glory` set since the last look (`homecoming.js` `triumph` marks a won field battle or a place taken). Dies: `alive = false`, deed `fell`.
  - Then `seen = { battles, men }`.
  - If fewer than `FOLK_T.perReg` of its men are remembered and alive, top it up with new records (names by `roll`), deed `fought` for the fight just past. A named regiment always has its three.
- **Not found** for `FOLK_T.lostAfter` (60 s) together: if its name is in some village's `oldNames` (it was stood down there, `names-kept.js` `remember`), he went home with it: `reg = null`, `home` = that village, deed `home`. Otherwise it is gone (destroyed, or broken up): he is counted lost, `alive = false`, deed `fell` at the place of the side's last fight that the chronicle wrote.
- **Stood down in a village** (`Town.disband` of a named levy, which calls `names-kept.js` `remember`): call the hook at once with the men, so the remembered of that regiment come home to that village then and there (deed `home`), each attached to one of the regiment's own villagers (rule 5).
- **Raised again.** `Town.raise` already calls first the men whose `v.of` is a remembered name of that kind. When a remembered villager is levied (`raise`) and his regiment then marches out (`takeTroops`): if the regiment bears a name (`called`), `reg` = that name, `seen` = its numbers now; if not, `away = { with: r.name, since: now }` and he is out of sight until he comes home (rule 5).

### 5. Remembered men at home

- **At home** means `reg` is null and he is not `away`. He is shown as one of his home village's villagers: `attachFolk(w, p)` gives each living remembered person at home there a villager (`v.pid = pid`, not saved), choosing in this order: a villager whose `of` is his last regiment's name, then the one with the highest `xp`, then the lowest `slot`, never one already attached and never a soldier. The villager's `xp` becomes the record's `xp` if higher. Called when a town is made (`World.makeTown`), after a load (`unpackTown`), and whenever someone comes home there. **The link is rebuilt, never saved:** the person is the record; which body in the crowd shows him may change on a reload, his name and history do not.
- More remembered than villagers (a village emptied): the rest are at home but not seen; they attach as people arrive.
- **A remembered villager dies in his village** (`economy.js` `fell(v)`, a levy or militia man killed there): through the hook, `alive = false`, deed `fell` at the village.
- **He leaves** with those who leave a hungry or unhappy village (`leaveClock`): prefer, there, a villager with no `pid`; if only remembered ones are left, he goes and his record says nothing more (he is forgotten first, rule 7).
- **Coming home from away.** When men come home to his `home` village by `addTroops` (levy men become villagers) or by a levy's disband, a person who is `away` with that regiment's name (`with`) is attached to one of them and `away = null`. If he is still away after `FOLK_T.awayMax` (20 minutes), deed `marched` is written once; he stays a record, away, and is forgotten before anyone at home.
- **His home is taken** by another side: his record stays at home there (`side` becomes the new owner when the place's people stay, as `World.leave` keeps some), or, if the place's people fled to a place of his old side (`World.leave`'s `kin`), he goes with them: `home` = that place, deed `fled`.

### 6. The ladder: villager, veteran, captain, knighted vassal

One man's story is the regiment's story and the homecoming's, told one rung at a time. Each rung is something the player does or sees happen:

| Rung | What moves him up | Where the player sees it |
|---|---|---|
| **Villager** | — | Click any villager: the card (rule 8), name and trade. |
| **Remembered** | A deed (rule 3): he held the village, fled to it, or his regiment earned its name. | The card gains his history. The log line of the deed, where one exists today, names him (rule 9). |
| **Veteran** | He comes home a soldier: `xp ≥ HALL.veteran` (Blooded), or he served in a named regiment. Nothing to do: it is the same "veteran" the village already counts. | The card reads "Veteran of the Ashford Spears". The village panel's "N veterans" hover names the remembered ones. The homecoming names one of them as his regiment comes home. |
| **Captain** | He rides in a host that needs a new captain: V2-5's `assignCaptain` (or `ridersFor`) has no idle captain of the side and would make a new man. It makes **him** instead: the remembered person of that side, alive, riding in one of this army's named regiments (`reg` among its units' `called`), with the most deeds, then the most battles fought, then the lowest `pid`. | The Muster's commander line, which today says "A new captain will be named to command", names him: "Hob Fletcher of the Ashford Spears will be named to command". A log and chronicle line when it happens: "Hob Fletcher of the Ashford Spears is made captain of the Marcher host." |
| **Knighted vassal** | He reaches `KNIGHT_LEVEL` (3) as a captain, and you give him a village (`World.knight`, unchanged). | The place card's "Knight Captain Hob Fletcher with it" (exists). The vassal's memory (V2-1 keeps his last ten lines) starts with his deeds. The chronicle's knighting line adds "who came from the fields of {home}". |

- **Making the captain** (`world/captains.js` `makeCaptain(w, side, person)`, a new optional third argument, as V2-1 gave `makeVassal`): the person's record becomes the captain, as knighting does in V2-1: `kind = 'captain'`, a new captain `id`, `level: 1`, `xp: 0`, `battles` = how many `fought` deeds he has, `traits: []`, `memory` = each deed as `{ at, text: deedText }`, `reg`, `away`, `seen` and `home` kept for his story. He is no longer of kind `'folk'` and leaves every folk count. He gets a `born` and a `span` as every captain does (V2-6 rule 7.1: his age at making a `roll` in `captainAge`, his `span` from `PEOPLE_T.span` with the `firstAgeDeath` floor, by his own `pid`); if V2-6 is not built yet, he gets them from V2-6's migration like every other captain.
- **He leaves the ranks.** His regiment's count falls by one when he is raised (the unit's `u.count`, and its battle regiment's `alive` if it has one, as `takeTroops` takes a man): he leaves the ranks to ride as its captain. He is never again one of its men, so he can never come home as a villager when it stands down. A regiment of one man never gives up its last man: the rung skips it (a stranger is made, as today).
- **The world's random stream:** `makeCaptain` draws `w.rand()` twice for a new man's name. When it raises a remembered man it **still draws twice and discards both**, so every later roll in the world is the one it would have been.
- **Houses by the same rule:** a house's named regiments have their remembered men, and its new captains are raised from them the same way. Their names show where a house's captain is shown today.
- **Nobody steps back down.** A captain is never turned back into a villager, and a knighted man never steps back down a rung: like sellswords, the household guard and knights, they are never disbanded and never return to work (the creator, 2026-11-28: "can't unknight a knight ya know"). A captain with no army waits idle as today; a vassal who loses his land stays a vassal.
- **No gate and no button.** The player cannot pick which villager becomes remembered or which man is raised. They choose to call the named regiment, to march, to fight, to knight: the ladder is what those choices do.

### 7. Caps, and who is forgotten first

A record is **forgotten** by removing it from `w.people` (its `pid` is never used again). It is never forgotten while it is of any kind but `'folk'`.

- **Per named regiment:** `FOLK_T.perReg` (3) living. Never more (rule 4 tops up to three, no further).
- **Per place:** `FOLK_T.perPlace` (6) living at home or away from that `home`. When a seventh would be made or come home, one is forgotten.
- **In the whole world:** `FOLK_T.max` (150) records of kind `'folk'`, living and dead.
- **The order of forgetting**, the same for every cap:
  1. the dead whose year has been written (a winter page has come since they died), oldest death first;
  2. those away and not seen for longer than `FOLK_T.awayMax`, longest first;
  3. the dead not yet written, oldest death first;
  4. the living with the fewest deeds, and among them the one whose newest deed is oldest.
- A new deed by a man who would be forgotten makes him the newest: the check runs after the deed is written.

**What the save grows by.** Only the remembered records. Each is a V2-1 person (its common fields, most of them `null`) plus `home`, `reg`, `away`, `seen`, `xp` and up to six short deeds: about 300 to 400 bytes as JSON. At the cap, 150 records, the save grows by at most about 60 KB. A town saves two numbers more in its `state` (`attackCount`, and `fled.told` inside `fled`), and nothing per villager. A save on 2026-11-28's Duke test world is far larger than this (measure it in step 3, on the commit before step 1 and after step 2, and put both numbers in the report).

### 8. The card on click

- **Picking.** In `controls.js`, where a click picks a regiment and else a building (`pickBuilding`), add a villager between the two: `pickVillager(ground)` → `townView.villagerAt(ground)`: the nearest villager within `FOLK_T.pickRadius` (1.5 m) who is not hidden, not a soldier (a soldier is his regiment's), not inside a building. Hooks in both `town.js` and `campaign.js` (as `pickBuilding` is). Selecting him clears the regiment and building selection; clicking the ground or Esc clears him; the selection ring the town draws for a hovered building is drawn at his feet.
- **The card** goes in the town's info panel (`townhud.js` `infoEl`, where a building's card goes), small, with no buttons:
  - An ordinary villager, two lines:
    > **Wat Fletcher**
    > A woodcutter, at the lodge by the river
  - A remembered one, the rung word, his trade, then his history: his first deed and his newest, up to `FOLK_T.cardDeeds` (4) lines in time order.
    > **Hob Fletcher** · veteran of the Ashford Spears
    > A farmer at the north field
    > Came here from Rookdale when it fell to House Varn.
    > Stood with the Ashford Spears when they earned their name at Stowe, in the second year.
    > Fought at Hollin Ford with the Ashford Spears, and won.
    > Came home to Ashford when the Ashford Spears stood down.
  - The card updates while open (his trade changes as he works). If he walks off screen the card stays until closed.
- In a place you are storming or looking round (`readOnly`, `hostile`), the click works the same; the card shows only what you would know: an ordinary name and trade for everyone (you do not know a foreign village's history).

### 9. A few lines in places that exist

| Where | The line |
|---|---|
| A named regiment's card (the village's regiment card in `townhud.js`, where "A mercenary company under …" is written; and the army's regiment hover on the world map) | "Remembered among them: Hob Fletcher, Ada Brand, Wat Pike" |
| The village panel's veterans count (`townhud.js`, the `data-tip` on "N veterans") | the hover gains "Among them: Hob Fletcher (the Ashford Spears), Wat Pike" (up to `FOLK_T.namesOnLine`, 3, then "and N more") |
| The homecoming (`homecoming.js` `comeHome`, its log line) | "Ashford turns out: the men are home. Hob Fletcher of the Ashford Spears is back from Stowe." (one remembered man of a returning named regiment whose `home` is that village, if any; else as today) |
| The winter page (`yearpage.js`, "The dead") | "… 41 of yours fell in the fighting, Hob Fletcher of the Ashford Spears among them, at Stowe." (up to 2 remembered who fell that year; their deaths are tagged in the chronicle with `folk: pid` so the page reads them) |
| A refugee's arrival (`economy.js`'s "One of those who fled Rookdale has come to us") | "Ada Brand, who fled Rookdale, has come to us." for the one remembered; the others as today |
| A village held (`endAttack`'s "The militia beat them off …") | adds " Wat Pike was in the thick of it." |
| The Muster's commander line and the captain's log and chronicle line | rule 6 |
| The knighting chronicle line | rule 6 |

Each line is said once, where its event is already said. No herald, no chime, no new log category.

## What the player sees

- Click a villager: a two-line card; a remembered one's card with his history.
- The lines of rule 9.
- Nothing else. No list of remembered people, no screen, no tab, no button.

## The bloat test

| New thing the player must learn | Could it be a line on something that exists? |
|---|---|
| Clicking a villager | It is the one new action, and it is the genre's own: every player clicks a man to see who he is. It shows a card in the panel that already shows a building's. |
| The card | Two lines, or six for a man worth it. No buttons, no numbers. |
| Remembered names on regiments, veterans, the homecoming, the winter page, refugees, a held village | Each is words added to a line that exists. |
| A captain raised from the ranks | Replaces the stranger the game made before, in the Muster line that already says a new captain will be named. |
| A "People" list of villagers | **Not added.** V2-3's People view lists characters (lords, kin, captains, vassals). Remembered villagers are not characters and are not listed there, so forty characters stay forty. A remembered man who rises to captain enters it as a captain. |

## Rules that stay

- Villagers' work, walking, food, levies, militia, leaving and arriving, exactly as now. Being remembered changes nothing a villager does, except that when people leave a village, an unremembered one goes first.
- Named regiments: their names, their rule of three battles, the village's memory (`oldNames`, `v.of`) and `raise` calling their old men first.
- The homecoming, the winter page and the chronicle, as built (a few words added).
- A village's save shape, but for `attackCount` and `fled.told`.
- Captains' levels, traits, memory and knighting (`KNIGHT_LEVEL`).
- The world a seed makes, and every village's own random stream: nothing here draws from either (and `makeCaptain`'s two draws are kept).

## Numbers (`FOLK_T` in `folk.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `women` | 0.5 | Share of ordinary villagers named as women (see "For the creator") |
| `perReg` | 3 | Remembered men kept in a named regiment |
| `perPlace` | 6 | Remembered people kept per home place |
| `max` | 150 | Remembered records in the whole world |
| `deeds` | 6 | Deeds kept on one record (the first always kept) |
| `cardDeeds` | 4 | Deeds shown on the card |
| `namesOnLine` | 3 | Names on a line before "and N more" |
| `lostAfter` | 60 s | A named regiment unseen this long: its men went home with it, or are lost |
| `awayMax` | 1200 s | Away this long with an unnamed regiment: the `marched` deed, and first to be forgotten |
| `pickRadius` | 1.5 m | How near a click must be to a villager |

## Checks (a "Named villagers" group in `src/checks.js`)

1. Every person of kind `'folk'` has `home` naming a place, `deeds` with 1 to `FOLK_T.deeds` entries each of a `k` in `DEEDS`, and exactly one of: a `reg` naming a regiment that exists or a village's `oldNames` entry; an `away`; or neither (at home).
2. Every deed's `place` (and `reg`, `from`) is a name the world has: a place, a battle name in the chronicle or cairns, a regiment in `w.namesGiven`. No deed text contains a name not in one of those.
3. No named regiment has more than `perReg` living remembered men; no place more than `perPlace`; the world no more than `max` of kind `'folk'`.
4. `folkName(key, slot)` is the same read twice, and is a pure function of its two arguments (it never looks at who else is in the village). Two villagers may share a name by chance; that is allowed, and a remembered person's name is never changed to avoid it.
5. Every villager with `pid` names a living folk person whose `home` is this village and who is at home; no two villagers share a `pid`; no living folk person at home in a village with more villagers than remembered people lacks a villager.
6. A save and reload gives back every folk record field by field, and after `attachFolk` every one at home has a villager again.
7. On a fixed seed, a campaign with V2-8 makes the same places, houses' gold and first armies as without it (V2-1's check 10), and a village's `t.rand` is drawn as many times in its first five minutes with V2-8 as without (count the calls).
8. A captain raised from a remembered man has the same `pid`, his name, `memory` equal to his deeds' texts, a `born` and a `span`, and is in `w.captains`, not among the folk; `w.rand` was drawn exactly twice by `makeCaptain`; his regiment's count is one less than before he was raised, and when it stands down the village gains that count of villagers, none of them him.
9. A remembered man knighted (by script on a copy) is the same `pid` as the villager he was, is in `w.vassals`, and his vassal memory's first lines are his deeds.
10. An old save (the V1 fixtures, and the last fixture of V2-1 to V2-6) loads with no folk records and no error, and remembers people from then on.

## Done means

- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Named villagers group passes; the People, Families and every V2 group before it still pass.
- **A measured run** (passive, 10 seeds to 120 minutes): records made by each of the five ways, how many forgotten and why, the most at one place, the save's size at minute 0, 60 and 120 with and without V2-8. The bar, set before measuring: by minute 60 a typical campaign has at least one remembered person in each of the player's villages that has fought or taken refugees, at least one named regiment with three remembered men, and the save grows by under 60 KB at minute 120.
- **Played by hand,** your own clone and port, screenshots of each:
  - On a fresh campaign: click five villagers at their work and read their names and trades; walk away and back and click the same men (same names).
  - A raid beaten off at your village: the "in the thick of it" line, and that man's card.
  - A regiment earning its name (on the Lord or Count test world, by three fights, or by setting `battles` by console and fighting once, say which): "Remembered among them" on its card; a fight later, one of them gone (if one died) and a `fought` line on the others; the homecoming naming one; standing it down and clicking that man in the village, his card with every line.
  - A host with that regiment and no idle captain: the Muster naming him, and then the captain's line, his memory on the army panel; if a level-3 captain can be had, knighting him and reading the vassal's memory (else by script on a copy, said so).
  - Refugees arriving after a place of yours falls (or by console), and the first one's card.
  - The winter page naming a remembered man who fell.
  - A reload: a remembered man keeps his name and history; say whether ordinary names changed.
- A V1 save and the V2 fixtures load by the menu and play five minutes with no console error.
- `DESIGN_NOTES.md`: "Villagers with names": the slot name, the five ways to be remembered, the caps and the forgetting order, the ladder table, and that ordinary names are not saved.
- **A fixture save.** After the checking pass, export `tools/fixtures/save-v2-8.json` from the Duke test world with at least one of each new state this spec adds: a remembered man at home with deeds, one in a named regiment, one `away`, one dead and not yet on a winter page, a refugee, a captain raised from the ranks (once part B is built), and a knight who came from the fields (by script on a copy if none can be had). List them in the report. Every later spec's "an old save loads" check loads it.
- The report says plainly what was played by hand, what was set up by script, and what was not seen.

## Build order

Build the whole of each part, then check it once, then revise (`HOW_WE_BUILD.md` section 9). Commit and push after each step, `git pull --rebase origin main` first, so a stop loses nothing; a commit needs no browser. **Do not load the game, run `checks()` or play between steps,** except the one mid-way check named in step 2.

The spec is built in two parts. Part A stands on V2-1 and V2-2 only and can be built now. Part B waits for the first half of V2-5 (riders, `assignCaptain` / `ridersFor` and the Muster's commander line).

### Part A: build now (needs V2-1 and V2-2 only)

Files: `src/world/folk.js` (new), `src/economy.js`, `src/ui/townhud.js`, `src/ui/controls.js`, `src/world/names.js`, and the save (`save.js`), `homecoming.js`, `yearpage.js` and `militia.js` for the lines.

1. **Names and the card.** `folk.js` with `FOLK_T`, `slotHash`, `folkName`, `TRADES`; `slotNext` and `slot` in `Town.addVillager`; `pickVillager`, `villagerAt`, the card in `townhud.js`, in `town.html` and in campaign villages. Check 4 written.
2. **The record, its deeds, named regiments and the lines.** Kind `'folk'`, `rememberFolk`, `DEEDS`, `deedText`; the `town.deed` hook; remembered by holding a village, by refugees and with named regiments (rule 3); `folkSweep` with survival, top-up, lost and home; raised again and away (rules 4, 5); `attachFolk`; deaths and leaving at home; caps and forgetting (rule 7); the card's history; `attackCount`, `fled.told`; the save version and its (empty) migration; houses by the same calls. Every line of rule 9 except the Muster's commander line, the captain's line and the knighting line. Checks 1, 2, 3, 5, 6, 10 written. **The one mid-way check:** the rest stands on the record surviving a save, so load the V1 and V2 fixtures and one save made after this step, and run `checks()`; fix what fails before going on.
3. **Check part A, then revise.** One pass: the measured run and its bar (the save's size with and without V2-8: measure "without" on the commit before step 1), every page with no console error, `checks()` on a fresh campaign and every test world, and the play by hand in "Done means" except the host and captain item. Fix what the pass found, re-check only what you changed, export the fixture (without the captain), write the `DESIGN_NOTES.md` section and the report. Part A ships on its own: until part B, every new captain is a stranger, as today.

### Part B: build after V2-5's first half

Files: `src/world/captains.js`, V2-5's `assignCaptain` / `ridersFor`, the Muster (`muster.js` and its panel), the chronicle's knighting line.

4. **The captain rung.** `makeCaptain(w, side, person)` with the two kept draws, `born` and `span`, and his regiment's count falling by one (rule 6); `assignCaptain` / `ridersFor` choosing him; the Muster's commander line; the captain's log and chronicle line; the knighting line. Checks 7, 8, 9 written.
5. **Check part B, then revise.** One pass: check 7 to 9, `checks()` on a fresh campaign and every test world, the host and captain item of "Done means" played by hand with its screenshots, the V2-8 fixture from part A loading. Fix what the pass found, re-export the fixture with a raised captain and a knight from the fields, add the ladder to `DESIGN_NOTES.md`, and report.

## Art needed

None. Remembered villagers have no portrait (the card has no face; the village shows the man himself). A captain raised from the ranks uses whatever captains use (initials until BRIEFS 6.7's captain portraits exist).

## What this spec assumes of the other V2 specs

- **V2-1:** `addPerson` accepts a new kind `'folk'`; `w.captains` and `w.vassals` stay getters over kinds, so a folk record is in neither; `makeVassal(w, p, person)` turns a captain's record into the vassal (it does not care that he was folk before).
- **V2-2:** the names table in `people.js` (men's and women's first names) and `roll(w, pid, k)`. Family members never become folk (they are already people).
- **V2-3:** its People view lists characters only; folk are not characters and are left out of it (say so in a comment there). Folk hold no opinions and are held in none.
- **V2-5:** `assignCaptain` and `ridersFor` are where a new captain is made for an army; rule 6 goes inside whichever makes the new man, for every side. The Muster's commander row says when a new captain will be named; rule 6 names him there.
- **V2-6:** nothing (folk do not inherit or succeed).
- **V3:** "a villager sent to the Academy gets a name and a history from that day" is a sixth way to be remembered, with its own deed; V3-2 adds it to rule 3 and `DEEDS`.

## For the creator

1. **Are the villagers you click both men and women?** The village shows one villager model, and levies are made from whoever is in the village. Recommendation: **yes, half and half** in the names (the game already has women captains and lords), with no change to the model or the levy; the spec is written so (`FOLK_T.women` 0.5). The other choice is men only, matching the model. *No answer from the creator; the recommendation stands (2026-11-28).*
2. **A captain from the ranks in place of a stranger.** **Decided by the creator, 2026-11-28: yes.** When a host needs a new captain and one of its named regiments has a remembered man, he is raised instead of a man nobody has heard of, always, as written.

## Where the spec is silent

Choose the simplest thing that keeps the goal (a true history for those who did something, a name and a trade for the rest, a ladder you see), and list every such choice in the report. Choices already made here, for the reviewer:

- "The first settler of a place" (the orchestrator's example) is not a way to be remembered: on 2026-11-28 the game has no founding of a village to hang it on. The first refugee of each lost place is the nearest thing, and is in.
- A man in an unnamed regiment on the map is not followed: he is "away" until men of that regiment come home to his village. Only named regiments carry their remembered men by name.
- Survival in a fight is rolled from the regiment's losses, so it can only be as true as "he was in it and it lost so many"; the deeds only ever say where he fought and whether the regiment won.
- Remembered villagers do not age, marry or have children (V2-2's families are the great houses' and yours).
- In a foreign village you see ordinary names only.
- Ordinary names may change after a reload (rule 1); remembered ones never do.
