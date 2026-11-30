# Spec: houses that thrive (how a house's stewards decide)

Fable, 2026-11-28. The creator: "should fix AI econ too. interesting that they broke on my run." Evidence: `diag-houses-report-2026-11-28.md` (rts-diag-houses; the creator's real save at minute 77 and fresh campaigns on three seeds).

## Why

In the creator's own game at minute 77 every rival house held 0 to 16 gold and 50 to 130 people across 4 to 7 places, some with more soldiers than people. No league could be paid for, no great host raised, and a house folded at the first setback. The diagnosis: the houses earn what the player would from the same places, and lose it to how their stewards run them. They are not short of rules in their favour; they decide badly. **Fix the decisions. No free gold, no free men, no caps, no rule the player lacks.**

## The changes

Each is a decision a competent player already makes. Line numbers are from c22449b; find them again on `main`.

1. **The food forecast is for the people.** `holdings.js` runEconomy (~165): the year's forecast that decides whether a place takes newcomers (~218) and whether it buys food (`buyFood` ~146-155) counts the people only (`ahead(e, now, 0)`), because the garrison only ever eats the surplus (`feedMen`). Soldiers the place cannot feed are handled by 5 below, not by starving the village of newcomers.
2. **Farms and lodges are manned first when food is short.** `holdings.js` runEconomy (~169-170), `foodRate` (~117): when the forecast is short, hands go to food workplaces first and the rest are shared as now. This is what the player's villages do (`economy.js` updateFoodHands ~1992). One helper if the two can share it.
3. **No new workplace while jobs already pass hands.** `holdings.js` nextBuild (~247-276): a steward builds homes, not workplaces, while the place has more jobs than workers, as the player's governor holds back (`governor.js` ~80). It never fills its slots with farms, mills, bakeries and wells nobody can work.
4. **A purse with a reserve.** A house holds back the price of one call of its ban (`banCost` for its places at its rank) before it spends on wares (`treasury.js` rivalShop ~181-194), hall and barracks training (`world.js` trainAt ~412) or companies. The ban itself is called against a host that is really coming or a war it means to fight, not at the first alert while Settling (`rivals.js` ~408-413), and a call never takes the purse below one minute's wages.
5. **No draft a place cannot feed or the purse cannot pay.**
   - A place drafts no man it could not feed over the last two minutes, unless a foe is within the existing deep-draft range (the rule in DESIGN_NOTES "How deep a house drafts").
   - A man stood down for hunger is not drafted again for five minutes unless that same threat appears. This ends the churn (about 11,000 drafts and 10,000 stand-downs in 80 minutes).
   - A house drafts and musters only while its wages stay under 80% of its income, except to defend a place under attack; when wages pass income it stands down its dearest surplus men first, before pay fails.
   - `chooseStance` (`rivals.js` ~345-354) reads the purse: a house that cannot pay its ban or is running a deficit leans to building (−0.5), as a thin larder already does.
6. **Standing down returns the whole kit.** `holdings.js` standDown (~394) returns only weapons; armour and shields vanish. It returns everything, as the player's disband does (`economy.js` rackKit ~1066). A bug, and a parity one.
7. **A company is hired against all wages.** `companies.js` rivalHire (~278) leaves out companies already hired when it checks the new wage. It counts them.

## The seat, as an experiment to measure (do not ship without the numbers)

The player runs their seat by hand at full output and the rest by governor; a house's every place is steward-run at four tenths (`holdings.js` 12-15) with newcomers at one family every 30 s. Try, behind a switch: **a house's lord runs his own seat as the player runs theirs** (full output, the player's newcomer rate, the player's mood rule), his other places unchanged. Report people, soldiers, gold and the biggest field force for all houses with and without it, on the three seeds. The orchestrator decides after seeing the numbers.

## What to measure, and the bar

Rerun the diagnosis harness on `main` with the changes, seeds 377328, 7 and 21, player passive, minute 0 to 80, and the creator's save for 20 minutes. Report beside the "now" columns of the diagnosis:

- people, soldiers and gold held for the five houses, minutes 60 to 80;
- houses able to pay their ban (of 5); house leagues announced; the biggest field force of one house; food bought; drafts and stand-downs;
- the minute a passive player falls (it was about 54 on seed 377328: say if it moves a lot).

**The bar:** people at least 1.4× now, gold held at least 4×, at least 3.5 of 5 houses able to pay their ban on each seed, food bought under a quarter of now, drafts and stand-downs under a tenth of now. If a change doesn't help on the numbers, say so and leave it out.

## The harness stays

Commit the headless runner and logger as `tools/housesim/` with a README: how to run a seed or a save for N minutes and get the tables. It must read the game from outside (no logging hooks left in `src/`). Later balance work (wars, the crown, the north) will use it.

## Checks (src/checks.js, a "Houses' stewardship" group)

1. A house place with a garrison and food for its people takes newcomers.
2. With food short and more jobs than hands, the farms are fully manned before any other workplace.
3. A steward with more jobs than workers builds a home next, not a workplace.
4. A house with less than its ban's price buys no wares and trains nobody; a ban call leaves a minute's wages.
5. A man stood down hungry is not drafted again within five minutes without a foe in range; a house whose wages pass income stands men down.
6. `standDown` returns armour and shields.
7. `rivalHire` counts companies already hired.

## Done means

The numbers above reported for three seeds and the save, `checks()` 0 fails on lord, count, duke and king, DESIGN_NOTES gains "Houses that thrive" (what changed and the measured effect), commits pushed to `main`. Say plainly what was measured against inferred.
