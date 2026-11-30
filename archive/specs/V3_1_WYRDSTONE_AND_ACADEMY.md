# V3-1. Wyrdstone and the Academy

*Spec for a Sonnet builder. Follow it literally. Where it is silent, choose the simplest thing and list it in your report under "Chosen where the spec was silent".*

**What this spec builds on:**
- `V2_V3_DESIGN.md` sections 1 to 3 and "Wyrdstone" (the decided rules);
- `V2_V3_BUILD_PLAN.md` V3-1;
- `specs/V3_2_THE_MAGE.md`: `makeMage(w, place, side)` is the one way a mage is made. This spec calls it.
- `specs/V3_3_SPELLS.md`: what a mage does in battle. Nothing here touches battle.

**Build order between the three:** V3-3 Part A (the sandbox) can come first, alone. V3-2 and V3-1 come next, in either order. Until V3-1 lands, V3-2's test worlds make mages with a helper; once it lands, the Academy is the only way in the real game.

---

## Why

**The decided rules (creator, `V2_V3_DESIGN.md`):**
- One scarce resource for all magic, found in the north of the map, in lands you can reach before the wall falls.
- It builds the Academy and makes each mage, and nothing else. No upkeep.
- The Academy is one building, in a seat grown into a real city. Magic becomes possible at the rank of **Duke**, and it is dear: "oh I can do it, but ohhh I need those resources from there or there."
- A large city supports about 10 mages; a realm pushed to its limit reaches about 30 in the late game.
- The first mage is a big event.
- "Villagers are not afraid of magic." Nothing here may make the stone a thing people fear.

**What the code says today:**
- **Rank comes from places held.** `rankOf(n)` (`src/world/arriere.js`): Duke at 11 places, Count at 5, Lord at 2. A house's rank is `rankOfSide` (`src/world/charters.js`) by the same count. A normal realm has 34 places (`SIZES` in `src/world/realm.js`) shared by you and several houses, so **a house that reaches Duke is rare**. See "For the creator", question 1.
- **A real city already has a meaning: the castle keep.** `keepLevel` reaches 5 at 150 people, and only after the castle keep is raised (`KEEP_RAISE`, 150 people and 720 gold, `src/economy.js`). A house's place keeps the same measure as `e.level` (the knights' hall waits for `e.level >= 3`, matching your keep level 3: `steward` in `src/world/holdings.js`). Kingsbridge is drawn at keep level 5 (`src/world/places.js`).
- **A great building has a pattern.** The cathedral is `great: true` in `BUILDINGS`, and `Town.canPlace` asks `town.greatRule(kind)` before it lets you lay the first stone (`src/economy.js`; the rule is `cathedralRule` in `src/world/works.js`). Its finishing is a herald and bells (`cathedralDone`). The Academy uses the same path. **No new kind of gate is needed.**
- **Houses already build a gated building by the same rule as you:** the knights' hall, through `e.wantHall` in `steward`. The Academy follows that pattern.
- **Houses choose what to take** with `preyScore` (`src/world/rivals.js`), which weighs a place by `worthOf(p)`.
- **Places are drawn from one seeded stream** in `generateRealm` (`rng(seed + 91)`). Any new draw on that stream would change every map. Lodes take their own stream.

**What the creator fears:** bloat. So the stone has **no building to dig it, no hauling, no trade and no upkeep**. A lode simply yields to whoever holds it. You see it on the map, you see what you have in the top bar, and you spend it in two places.

## The goal

**Wyrdstone lies in a few places, mostly in the north; the player sees it from the first hour, learns what it is at Count, and at Duke wants it badly enough to go and take it, because a city of theirs can raise the Academy, and the Academy turns stone and gold into mages up to what their cities can hold, by the same rules for every house.**

---

## Rules

### Where it lies

1. **A new file `src/world/wyrd.js`** holds everything in this spec that is not a building, a panel or a line of the HUD: `WYRD_T`, `placeLodes`, `tickWyrd`, `wyrdOf`, `isCity`, `mageCap`, `mageCount`, `academyRule`, `academyAt`, `tickAcademies`, `firstMage`.
2. **`placeLodes(places, seed, size)`** marks lode places with `p.wyrd = true`. It is called once, at the end of `generateRealm`, after every other draw. It uses its own stream, `rng(seed + WYRD_T.salt)`, so **every existing place, name and kind is the same as before** (check 1).
3. **How many:** `WYRD_T.lodes[size]`: small 3, normal 4, large 5.
4. **Which places can hold one:** any realm place except the crown, a house's seat, your seat, and a place within `WYRD_T.homeGap` (120) of your seat. Beyond-the-wall places (`generateBeyond`) hold none in V3-1.
5. **Mostly in the north** (north is −z):
   - `WYRD_T.near` lodes (1) go on a place with z between `WYRD_T.nearBand` (−150 and +200): the middle of the realm, reachable early, likely to be fought over.
   - All the rest go on places with z below `WYRD_T.northZ` (−150): the north, on the side of the wall.
   - No two lodes stand closer than `WYRD_T.gap` (160).
   - Draw by shuffling the candidates with the lode stream and taking them in turn while the rules hold. If too few places fit, take what fits and say so in the log of the map's making (`console.info`), never fail.
6. **Every place is reachable before the wall falls:** realm places all lie inside the wall, so this holds by rule 4. The north lodes lie nearer the breaches (`generateBeyond`): when the wall falls, they are the first threatened. That is wanted.
7. **Saves:** a world that has no place with `wyrd` set and no `w.lodesPlaced` runs `placeLodes` once on load, from its seed, and sets `w.lodesPlaced = true`. `w.lodesPlaced` and `p.wyrd` are saved. (Saves may break until V1, but this costs two lines and keeps the siblings' games.)

### Seeing it, long before using it

8. **From the start, on the realm map:** a lode place shows a small pale stone glyph beside its name, wherever `src/world/worldview.js` draws place labels, once the place is seen (the same fog as its name). Tooltip: "Wyrdstone".
9. **On the place card:** a line under the kind, with the `wyrd` icon:
   - Before Count: *"Wyrdstone. The people here turn up a pale stone that hums when it is struck. Nobody has found a use for it."*
   - From Count: *"Wyrdstone. Held by {owner}. It is dug for its holder from the rank of Count."* (and, if it is yours, *"It gives you a stone every 3 minutes."*, from `WYRD_T.digEvery`).
10. **The first time any lode place comes into sight,** one log line: *"Your riders speak of {place}, where the people turn up a pale stone that hums. Nobody has found a use for it."* Once a campaign, saved as `w.wyrdSeen`.
11. **In the town view of a lode place,** one outcrop of the new deposit kind `'wyrd'` sits near the edge of its land: pale grey stone with violet veins (`deposit('wyrd')` in `src/townview.js`, beside rock and ore). Nothing gathers from it. Its spot comes from the lode stream, not the layout's own draws. If layouts make their deposits in a way that cannot take one more without changing other draws, leave the outcrop out and list it.
12. **The Academy is in the build menu from the start,** greyed like the cathedral, with its full description (below). Its reason line names the next thing you lack (rule 20). This is how the player knows, hours ahead, what the stone is for.
13. **At Count, a herald** (after the rank herald, in the same tick, through `w.hooks.herald`):
    - Title: *"The humming stone"*
    - Text: *"A scholar has come to your court. The pale stone at {lodes} is wyrdstone, she says, and with it a great city can raise an Academy and make mages. From today the stone is dug for you at any of those places you hold. The Academy itself waits until you are a duke."*
    - `{lodes}` lists every lode place by name, the ones you hold first. The chronicle gets *"A scholar told you what wyrdstone is."*

### Digging and keeping

14. **A lode is dug for its holder** if the holder's rank is Count or more (`rankOfSide(w, side)`, `WYRD_T.digRank`). Bandits, rebels and the invader dig nothing.
15. **`tickWyrd(w, dt)`** runs in the world's 5-second economy tick (beside `tickWorks` in `World.update`). For each lode place whose holder may dig: `p.wyrdDug = (p.wyrdDug || 0) + dt / WYRD_T.digEvery`; each whole stone moves to the holder's store.
16. **The store is the side's, not a town's:** `w.wyrd[side]` (an object keyed by side, saved). No hauling, no stores to fill, no cap, no theft. Taking a lode moves its digging to the new holder; the stone already dug stays with whoever dug it.
17. **Wyrdstone is spent on two things only:** laying the Academy's first stone, and starting a mage's training. Nothing else may read `w.wyrd` to spend it. No upkeep.
18. **The top bar** (`topBar` in `src/campaign.js`) shows *"Wyrdstone {n}"* with the `wyrd` icon once you are Count or hold any. Its tooltip lists the lodes: *"Hollowmere (yours), Greywater (House Varn), Stonecross (free)…"*.

### The Academy

19. **`BUILDINGS.academy`** in `src/economy.js`:
    - `{ name: 'Academy', icon: 'academy', group: 'Village', cost: WYRD_T.academyCost, wyrd: WYRD_T.academyWyrd, radius: 9, build: WYRD_T.academyBuild, hp: 900, mood: 5, great: true }`;
    - `desc`: *"Where mages are made. One in your lands, in your seat once it is a real city (a castle keep). It costs wyrdstone to found, and a stone and gold for each mage it trains. How many mages your realm can keep is set by your cities. From the rank of Duke."*
20. **`town.greatRule` takes the kind** (it already does): in `World`'s town wiring (`src/world/world.js`, where `town.greatRule = () => cathedralRule(this)` is set), make it `kind => kind === 'academy' ? academyRule(this, p, p.owner) : cathedralRule(this)`. `academyRule(w, p, side)` returns the first reason that holds, or null:
    1. *"From the rank of Duke"* (`WYRD_T.academyRank`);
    2. *"Only in your seat"* (the side's seat: `w.home` for you, `FACTIONS[side].seat` for a house);
    3. *"Your seat must be a city first (a castle keep)"* (`isCity` is false);
    4. *"Your realm has its Academy"* (the side already holds an Academy, standing or building);
    5. *"Needs {academyWyrd} wyrdstone (you have {n}). It lies at {lodes}"*, where `{lodes}` names the lodes not yours first, at most three. **This is the creator's moment**: the player can see the city, the rank and the gold are there, and the stone is at two named places on the map.
21. **Paying:** when the site is placed, `w.wyrd[side] -= academyWyrd` in the same place the site's goods are taken. If a site is cancelled, the stone comes back as its goods do (if goods do not come back, neither does the stone).
22. **`isCity(p)`:** `p.town ? keepLevel(p.town) >= WYRD_T.cityLevel : (p.eco?.level ?? 0) >= WYRD_T.cityLevel`. (`cityLevel` 5: the castle keep.) Kingsbridge counts by its keep level.
23. **When it is finished** (`town.onMilestone`, beside the cathedral's line): bells (`w.hooks.sound?.('bells')`), a log line and a herald:
    - Title: *"An Academy at {seat}"*;
    - Text: *"Its doors are open. Every stone of wyrdstone and {mageGold} gold sent to it comes back as a mage: a villager of {seat} who walks out with a name. Your cities can keep {cap}."*;
    - Chronicle: *"The Academy at {seat} opened its doors."*
24. **The Academy is a building like any other once it stands.** Whoever holds its town holds it, and it can be ruined. A side that holds two (it took one) trains at both. Rule 20.4 only stops you founding a second.
25. **Its model:** none exists yet (Art, below). Until it does, draw it with the cathedral's model at 0.8 scale with a violet roof tint, or with the tallest existing stone tower piece if `src/models.js` has one; list which.

### Training mages

26. **The Academy's panel** (in `src/townhud.js`, where a building's panel is drawn) shows:
    - *"Mages: {count} of {cap}"*, with a tooltip naming the cities and what each allows: *"Ashford 6, Kingsbridge 10"*;
    - *"Wyrdstone {n} · a mage costs 1 stone, {mageGold} gold, {mageTime} s"*;
    - the training now: *"Training: a villager of Ashford, 1:10 left"*;
    - **one toggle, "Keep training"**, on by default. While it is on, the Academy starts the next training whenever it is idle and the cost and the cap allow. While it is off, it finishes the one it is on and stops.
    - When it cannot start, one plain reason: *"Waiting for wyrdstone"*, *"Waiting for gold"*, *"Your cities can keep no more"*, *"No villager to spare"* (rule 28).
    - There is no queue and no button per mage. Thirty mages are thirty trainings, all started by the toggle.
27. **`tickAcademies(w, dt)`** in the same 5-second tick, for every Academy that stands, in any side's town:
    - **Start** when idle, kept training, `w.wyrd[side] >= mageWyrd`, the side's gold `>= mageGold`, and `mageCount(w, side) + training < mageCap(w, side)`: take the stone and the gold, set `b.training = { left: mageTime }`.
    - **Finish** when `left` reaches 0: `makeMage(w, place, side)` (V3-2 rule 3), then `firstMage(w, side, mage)` if it is the side's first.
    - If the town changes hands while training, the stone and gold are lost and the training ends.
28. **The villager:** `makeMage` takes one villager from the Academy's town (V3-2). A training does not start if the town has fewer than `WYRD_T.minFolk` (20) people; the reason is *"No villager to spare"*.
29. **`mageCap(w, side)`** = the sum, over the side's places where `isCity(p)`, of `floor(population / WYRD_T.perMage)`. Population is `p.town.population` for a laid-out town and `p.eco.pop` otherwise. With `perMage` 25:
    - a new city of 150 → 6;
    - a large city of 250 → 10 (the creator's "about 10 in a large city");
    - three large cities, or your seat, Kingsbridge and two grown cities → about 30 (the creator's limit).
30. **`mageCount(w, side)`** = living people **with a `p.magic` block, whatever their kind,** whose side is `side`, who are not held by another side and are not the north's (`p.magic.north`). **A mage raised to lord still counts:** he keeps his magic and his place in the cap, so knighting a mage frees no slot (2026-11-28 review: counting kind `'mage'` alone let every knighting train another). A mage taken captive frees his place; when he comes home and the side is over its cap, nothing happens to anyone: training simply waits until it is under again. Losing a city lowers the cap the same way.

### The first mage

31. **`firstMage(w, side, m)`** runs once per side, saved as `w.firstMage[side]` (never again after a load).
32. **For you, it is the big event:**
    - Bells, and V3-3's spell sound for the bolt if it exists (`w.hooks.sound?.('bells')`, then the bolt's sound key).
    - **A herald with his portrait** (V3-2's portrait for his look):
      - Title: *"The first mage of {realm}"* (your house's name);
      - Text: *"{name} walks out of the Academy at {seat} with a light between {his/her} hands. Until today {he/she} was a villager of {seat}. Every house in the realm will hear of it by the week's end."* Then one plain line on what to do: *"Take {him/her} into a host from the Muster. In battle a mage casts by {him/her}self; select {him/her} for the spell bar, or press R to let every mage cast freely."*
    - **Chronicle:** *"{name} became the first mage of {realm}."*
    - **On the Needs-you list** (`src/world/alerts.js`) for a while: *"{name} is ready at {seat}"*, which opens the Muster.
    - **In the town view, if you are there:** he walks out of the Academy's door to the square (a walker with V3-2's look), as new villagers walk in.
    - **Every house's** `dip[h].opinion` is untouched. They hear of it through the log only: *"Word of {name} has reached every court."*
33. **For a house, a smaller herald** to you, because it matters for your wars: title *"House {X} has a mage"*, text *"{name}, a villager of {seat}, walked out of their Academy today. Their hosts will have a mage in them."* A log line for every later Academy a house founds; nothing for its later mages.

### The houses, by the same rules

34. **Houses dig by rules 14 to 16,** with the same rank test (`rankOfSide`).
35. **Houses found the Academy by rule 20,** through the steward, as they raise the knights' hall:
    - before `steward(e)` runs for a house's seat, the world sets `e.wantAcademy = academyRule(w, p, side) === null` (the world has `w`; the steward does not);
    - in `steward`, after the hall's line: `if (e.wantAcademy && can('academy')) return 'academy';`;
    - where the steward's pick is laid down for a house, take `academyWyrd` from `w.wyrd[side]` as rule 21 does.
    - A house that saves for its Academy keeps the goods for it, as `AI_PLANKS` keeps planks for the hall (one line beside it, for `academyCost`).
36. **Houses train by rule 27,** always kept training, paying from `FACTIONS[side].gold`, under the same cap.
37. **Houses want lodes:** in `preyScore`, a lode place scores × `WYRD_T.aiLode` (1.5) when the house is Count or more. This is the house reading the map as you do, not a bonus. Nothing else changes for houses: no free stone, no cheaper Academy, no faster training (`HOW_WE_BUILD.md` section 8). If the check shows houses almost never get mages, **report it, do not fix it** (question 1).
38. **The north and Norrhold** dig nothing and found no Academy in V3-1. Their magic is V3-6's.

---

## What the player sees

**Hour one.** A pale glyph by two or three names on the realm map, most of them up north. A place card says the people there turn up a stone that hums. The build menu has an Academy, greyed: *"From the rank of Duke"*.

**At Count.** A herald: a scholar names the stone and the places. The top bar shows *Wyrdstone 0*, or more if you already hold a lode. The stone starts to come in from any lode you hold, one every three minutes.

**On the way to Duke.** The player raises the castle keep in their seat. The Academy's reason moves down the list as they go: rank, then city, then *"Needs 6 wyrdstone (you have 2). It lies at Greywater, Hollowmere."* Greywater belongs to a house; Hollowmere is free and up north near the wall. That is the decision: go and take it.

**The Academy.** It goes up over five minutes with bells at the end. Its panel says *Mages: 0 of 6* and *Keep training* is ticked.

**The first mage.** Two and a half minutes later: bells, a herald with her face, her name, her village, and what to do with her. She is on the Needs-you list and in the Muster.

**Later.** The Academy goes on by itself while stone and gold come in. The player's only work is to hold the lodes, grow their cities and pay. A herald says when a house has its first mage.

## Rules that stay

- No new resource in any town's stores, no hauling, no market price for wyrdstone.
- The cathedral's rule, its herald and every existing `greatRule` reason stay as they are.
- `generateRealm`'s places, names, kinds, seats and roads are the same for every seed (check 1).
- Rank thresholds (`rankOf`), keep levels and `KEEP_RAISE` stay.
- Houses get no help of any kind (`HOW_WE_BUILD.md` section 8).
- Nothing here touches battle, the battle AI or V3-3's numbers.
- Villagers are not afraid of magic: no line may say they are.

## Numbers (`WYRD_T` in `src/world/wyrd.js`, every value a draft)

| Key | Draft | What it is |
|---|---|---|
| `salt` | 7177 | the lode stream: `rng(seed + salt)` |
| `lodes` | small 3, normal 4, large 5 | lodes on a map |
| `near` | 1 | lodes in the middle band |
| `nearBand` | [−150, 200] | z range of the middle band |
| `northZ` | −150 | the rest lie north of this |
| `gap` | 160 | least distance between lodes |
| `homeGap` | 120 | no lode this near your seat |
| `digRank` | 'Count' | rank from which a lode is dug for its holder |
| `digEvery` | 180 s | one stone per lode |
| `academyRank` | 'Duke' | decided by the creator |
| `cityLevel` | 5 | keep level of a city (the castle keep) |
| `academyCost` | stone 260, planks 120, iron 40 | goods, like the cathedral's |
| `academyWyrd` | 6 | wyrdstone to found it |
| `academyBuild` | 300 s | build time |
| `mageWyrd` | 1 | wyrdstone a mage |
| `mageGold` | 150 | gold a mage |
| `mageTime` | 150 s | training time |
| `minFolk` | 20 | the town must have this many people |
| `perMage` | 25 | city people per mage of the cap |
| `aiLode` | 1.5 | a house's `preyScore` for a lode, from Count |

**What these give:**
- One lode held: 6 stone in 18 minutes. Two: 9 minutes. The Academy waits on the stone more than the goods, which is the point.
- Training is the slower clock once stone flows: with two lodes, a stone every 90 s against a mage every 150 s. Six mages in about 15 minutes; thirty in about 75 minutes of late game, if the cities and the gold are there.
- 150 gold a mage is about a captain's ransom at level 2 (V2-5: 60 + 45 × level). Losing a mage should cost more than that, and does: the stone.

---

## Checks

Add these to `src/checks.js` as the existing checks are written. Each prints what it measured.

1. **Lodes.** For 20 seeds × 3 sizes:
   - the count matches `lodes[size]`, or the shortfall is logged;
   - `near` in the band, the rest north of `northZ`;
   - none at the crown, a seat, or within `homeGap` of your seat;
   - no two within `gap`;
   - **every place's name, kind, position and seat is identical** to `generateRealm` with `placeLodes` switched off.
2. **Old saves.** A save made before this spec loads, gets lodes once, and loads again with the same lodes.
3. **Digging.** A test world: below Count, a held lode gives nothing; at Count it gives 1 per `digEvery` (±1 tick); taking the place moves the digging; the store does not move; a bandit-held lode gives nothing.
4. **The Academy's rule.** Each of rule 20's five reasons shows in turn as a test world meets the one before it; the fifth names lodes, those not yours first; placing it takes `academyWyrd`; a second cannot be founded; one taken from a house trains.
5. **Training.** With Keep training on: it starts, takes 1 stone and `mageGold`, finishes in `mageTime`, calls `makeMage` (one villager fewer, one mage more), and starts the next; it stops at the cap with *"Your cities can keep no more"* and starts again when a mage dies; off, it finishes the one it is on and stops; each "Waiting" reason shows when its cause does.
6. **The cap.** Cities only; `floor(pop / perMage)` summed; a captive frees his place; a mage raised to lord does not; losing a city lowers it and nobody is lost.
7. **The first mage.** Fires once for you with herald, bells, chronicle and Needs-you line; not again after a save and load; a house's first mage sends you its herald once.
8. **Houses.** In the existing long autoplay run (normal and large, five seeds, to its usual end): print for each house its rank at the end, lodes held, stone dug, whether it founded an Academy and when, and its mages. **This is a report, not a pass or fail**, except: no house has more mages than its cap; no house's stone ever goes below 0; no house founds an Academy before Duke.
9. **Nothing else moved:** the full existing check suite passes, and the battle and sandbox checks are untouched.

## Done means

- Checks 1 to 9 pass (8 as a report), and the full suite passes.
- **Played by hand** (`HOW_WE_BUILD.md`): from a new test save **"Wyrdstone"** in `src/world/testsaves.js` (you a Duke, your seat a city of 150, 2 stone, one lode yours, one held by a house, one free in the north), take a lode, found the Academy, see the first mage's event, take him into a host, and fight one battle with him. Then let it train to the cap. Report what you saw, with the times.
- One code path: the Academy, its rule and its training are the same for every side.
- No silent failures: every "cannot" has a reason on screen.
- `DESIGN_NOTES.md`: a "Wyrdstone and the Academy" section with the rules above in a few lines, the table's name and where each part lives.

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push as you go, at least once per step, so a stop loses nothing (`git pull --rebase origin main` first); a commit needs no browser. Do **not** load the game, run `checks()` or play anything between steps, except the one mid-way check named below.

1. **The lodes.** `wyrd.js` with `WYRD_T` and `placeLodes`; the call at the end of `generateRealm`; save fields and the load backfill.
   - **The one mid-way check:** check 1 alone, from a console script. Every map in the game stands on `generateRealm`, so its places must be shown unchanged before anything is built on the lodes.
2. **Seeing and digging.** The map glyph, the place card line, the first-sight log line, the `wyrd` icon, the town outcrop (or its listing); `tickWyrd`, `w.wyrd`, the top bar, the Count herald.
3. **The Academy, training and the first mage.** `BUILDINGS.academy`, `academyRule` through `greatRule`, paying, the finishing herald, the stand-in model; `mageCap`, `mageCount`, `tickAcademies`, the panel with Keep training, the call to `makeMage`; `firstMage` for you and for houses.
4. **The houses and the test save.** Digging, `e.wantAcademy`, the steward line, goods kept, training, `preyScore`; the "Wyrdstone" test save in `testsaves.js`.
5. **The checking pass, once, then revise.** Checks 1 to 9, the hand pass in Done means, the screenshots. Revise what it found and re-check only what changed. DESIGN_NOTES and the report.

## Art

- **Icons:** `wyrd` (a pale stone with a violet vein) and `academy` (a tower with a star), in `src/icons.js`'s set. 2D: Codex may draw them, or draw them in code as the other icons are.
- **The outcrop:** made in code in `deposit('wyrd')`, like rock and ore.
- **The Academy's model:** a CC0 tower or college model, or our own bake (no Codex for 3D). Until one exists, rule 25's stand-in. Add it to the art list for the model session.
- **The first mage's portrait:** V3-2's mage portraits.

## For the creator

1. **Houses and Duke.** You decided magic comes at Duke. A house is a Duke only with 11 places, so in most games **no house will have mages**, and rivals using mages by your rules will be rare. *Recommendation:* keep Duke for everyone, build it, and let check 8 say how rare. If it is too rare, the one fair change is to open the Academy at Count for every side, you included. This spec is written on Duke. *The 2026-11-28 review recommends asking this now, before V3-1 is built:* with Duke, from Duke on your thirty mages face houses with none, and the north is the only magic left to fight.
2. **Where the stone lies.** 3 to 5 lodes by map size: one in the middle of the realm, the rest in the north, none by your seat. *Recommendation:* as written.
3. **Digging from Count, building from Duke.** The stone starts to come in a rank early, so the player can get ready, and the scholar's herald explains it then. *Recommendation:* as written.
4. **The city.** A city is a place with the castle keep; 25 of its people keep one mage (150 → 6, 250 → 10); the Academy only in your seat. *Recommendation:* as written. Kingsbridge counts towards the cap once you hold it.
5. **"Keep training" on by default,** so thirty mages need no clicks. *Recommendation:* on.
6. **No building to dig the stone.** A lode gives its stone to whoever holds it. *Recommendation:* as written, against bloat.
