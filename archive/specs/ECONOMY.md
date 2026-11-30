# Spec: the economy batch (the creator's list)

Fable, 2026-11-28. Every item here was asked for or agreed by the creator during and after the playtest (notes items 20, 24, 25; the fallow winter; IDEAS 2.8 and 2.9). The creator's verdict to protect: "this is an example of the supply chain concept working very well… the fact that I have to put in this thought is good." Keep the thinking; cut the hunting and the clicking.

## 1. A village's default recipes

**The problem.** Too much leather armour and too little leather: to stop the tanneries making armour the creator had to find every tannery.

- Each village keeps **one set of recipe switches per kind of workshop** (`town.recipeDefault[kind]`, a set of switched-off recipe indexes).
- Selecting any workshop shows its recipes as now, with one new line: **"All tanners here: follow this"** (a tick box, on by default). While ticked, toggling a recipe on this building sets the village default for its kind, and every building of that kind that follows the default changes with it. Unticked, this building keeps its own switches and the panel says so ("Set by hand").
- A new building of that kind starts from the village default.
- The Realm screen's Villages tab gets a small **Workshops** fold per village listing each kind once with its recipe switches, so the default can be set without going to the village.
- Rival and vassal places are run as numbers and are unaffected.

## 2. No derived goods by default

Workshops don't make their second-step goods until asked. In `BUILDINGS` (economy.js), recipes that consume the workshop's own main product start off (`off: true`), in every village, new and old campaigns alike: the carpenter's shields, the tanner's leather armour, and any other recipe of that shape (go through the table and list each one you change in DESIGN_NOTES). The first time a village holds a building with such a recipe, its panel carries the existing "New" introduction: "Shields are off until you switch them on."

The governor of an unwatched village and the stewards' numbers are not changed by this (they make what their plan says).

## 3. Raising a levy counts the whole village's kit

**The problem.** 35 horses in the keep raised no cavalry until haulers had carried them to the barracks (`levyCheck` and `raise`, economy.js ~1026-1049: "Kit is taken from this barracks' own racks").

- `levyCheck` and `raise` count the barracks' racks **plus every store of the village** (keep and storehouses; not goods inside a workshop or a yard, and not goods promised to building sites: use `free()` less what sits in workshops and yards).
- Kit is taken from the racks first, then straight from the stores, at once. No hauling wait.
- The row's reason names where the short good is when it exists but can't be used: "Needs 5 spears: 8 are still at the weaponsmith."
- `outfit` (the armour pick) and Arm the ban read the same pool. Drilling and the knights' hall already count the village's stock (`trainCheck`).
- The banner plan (`bannerPlan`, now behind the Muster in `src/world/muster.js`) must reckon levies by the same rule, so the sheet's numbers stay true.
- Hauling arms to the barracks stays (it keeps them safe and tidy), but it is no longer a gate.

## 4. Custom shipments

**The creator's decision:** one good per shipment, any amount; no standing routes. "If you can send as many of a good as you want, then you don't need to send multiple trips on a schedule."

- In Realm > Supplies (and from a village's Send button), beside the existing group runs: **Send one good**. Pick from, to, the good (any good the village holds, arms included) and the amount (a number box with − / +, and "all spare").
- The village's wagon carries one wagon-load of that good per trip (`runCap` for the realm's wagons) and **shuttles until the whole amount has been delivered**, then stops. The order shows on "On the road": "Iron ore, Millbrook → Ashford: 120 of 300 delivered, 3 more trips, about 6 min".
- While an order runs it holds one of the village's wagon slots (`runsFrom` against `wagonsOf(0).out`): with carts or wagons nothing else ships from that village; great wagons leave the second slot free.
- Goods are taken from the sender at each loading, not all at once; if the village has less than a load when the wagon returns, it takes what there is, and the order ends when the sender has none left to give (said in the log, never silently).
- Each trip is a wagon on the road that raiders can take, as now; a lost wagon loses its load, and the order goes on with the next trip.
- Cancel an order from "On the road"; the wagon in transit finishes its trip.
- The same for the houses is NOT needed (their runs are `houseRuns`); do not add a rule they lack: they may place single-good orders through the same function if their steward ever wants one, but no AI use is asked for now.

## 5. The fallow winter is the default

The creator: "im leaning towards fallow winters bc that way i would feel it even if i was prepared."

- A new campaign's winter is `hard` (the fallow winter) unless the address says `?winter=mild`. The title page says one plain line about it under New campaign: "Fields rest in winter: lay in food by autumn."
- An existing save keeps the winter it was saved with.
- The season ring, the heralds and the Stores line's forecast must speak for the fallow year (the autumn herald warns; the Stores tooltip says how many minutes of winter are left and whether the stores last).
- PARKED_FEATURES.md: strike the "fallow winter by default" entry.
- The seed-dependent checks row "a mild winter's farm made 12 meals against 11.2 in autumn" fails on some seeds today: fix the row's reckoning or its cause while here.

## 6. The steward's word

One line per village that names the single thing holding it back, from the game's own numbers, in plain words; click it and the camera goes to the buildings concerned.

- It sits in the village panel under the Stores line, and as a column in Realm > Villages (replacing the present "needs" text there if they overlap).
- A first set of causes, worst first; only the top one shows:
  1. Hunger or a larder under two minutes, and why (no farm hands, food at the farms not the stores, too few farms for the mouths).
  2. No room (beds full).
  3. A workshop stopped for want of an input, naming the input and who makes it, or naming the recipe that is eating it ("Short of leather: 3 tanners are making armour").
  4. A building site held up, and the good it waits for.
  5. Goods piling with no taker (a yard or store full).
  6. Hands idle with nothing to do, only when more than a fifth are idle.
  7. Otherwise nothing: "The village runs well."
- It must never be wrong: each cause has a check that builds the situation and reads the line. It never acts for the player.
- It replaces nothing in Needs you; it is where you look when you ask "why isn't this village growing?".

## 7. The grant offer on the capture card

When the player takes a place and already rules five or more in person, the capture card (and the place's panel afterwards) offers **Rule it yourself** beside **Grant it to…**, with one line on what each gives (taxes and control against dues, men and a vassal with a mind of their own), using the existing grant flow (`vassals.js`). Below five places the card is as now. No limit on ruling by hand is added.

## Checks (src/checks.js, an "Economy batch" group)

1. Toggling a recipe on a following workshop changes every following workshop of its kind in that village and no other village; a hand-set building keeps its switches; a new building takes the default.
2. Every recipe that consumes its own workshop's product starts off.
3. A levy can be raised from kit in the keep with empty racks; the count equals racks plus stores; kit in a workshop is not counted and is named in the reason.
4. A single-good order delivers exactly its amount over trips of at most a wagon-load, holds its slot, ends when done or when the sender runs dry, and can be cancelled.
5. A new campaign's winter is hard; `?winter=mild` gives mild; a save keeps its own.
6. One check per steward's-word cause.
7. The capture card offers a grant at five places and not at four.

## Done means

Each item played by hand on a real screen at Lord and Count (headless Chrome is fine) with screenshots: the tannery case (stop every tanner making armour in two clicks), cavalry raised from horses in the keep, a 300-ore order shuttling to its end, a fallow winter lived through with the Stores line telling the truth, the steward's word naming a leather shortage, the grant offer. `checks()` 0 fails on lord, count, duke and king and on a new campaign. DESIGN_NOTES updated for each item. Say plainly what was not seen.
