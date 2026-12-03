# Known issues and open work

## Coalition gathering-place card (2026-12-03)

“Game crashes when I select where the game told me the coalition was gathering.” A herald reveals the gathering place before a scout necessarily reaches it. Its card now shows “Owner unknown” until a scouting report gives an owner.

One list, ranked. It replaces the builders' and testers' reports (archived 2026-11-30). Add a line when you find something; delete a line when it is fixed. **Feature freeze (creator, 2026-11-30): nothing new is built; the work is finishing what exists.** See `ONE_PAGE.md`.

## Outlaw raids and the roads (2026-12-03)

The creator saw outlaws reach a village and immediately leave with loot. “I also dont have the ability to attack a raiding party directly.” The road ruling was “Keep both sides on roads.” A visible party can now be intercepted on the road, and a raid on a directly managed village opens a defense choice. Before the first building is plundered, a band turning back gets no share of the stores. Field victory returns the carried goods and gold.

## Army card after a battle (2026-12-02)

At minute 19, “it happens whenever i select the bandit band on the campaign map.” Reproduced after a field battle and a save reload by selecting hired bandits resupplied at a village with Feeds the host. The village now supplies the perk description along with its effect and holder, so the army card can show where the extra food capacity comes from.

## Worker badges during village play (2026-12-02)

Fixed worker warnings lingering over empty ground. In a paused village, turning away cleared the badge, turning back showed it on the same understaffed building, and staffing the building cleared it. Switching villages also removes the previous village’s badges.

## The creator's playtest of the quests and the campaign (2026-11-30)

Being built in this order. "[built]" marks what is done (built and gated, not yet played by a person).

1. [built] Number and label changes:
   - "Training a mage should cost like 500 gold... and then like 1,000 to upgrade." 150 seconds is fine.
   - "You shouldn't say plain mages. It should say mages waiting."
   - "My sorcerer became level 2. I have no idea why... 15 casts."
   - "Mages 0 out of 6. That doesn't match with our ability to scale... the high cost, especially in Weirdstone, is something we can use to hold it down." Ruling: the rank limit goes.
   - Break the north: "Fireball could be a little larger." Overall "pretty satisfying".
   - "Giving a castle should give way more than a gift." (Improving relations is maybe a little too easy: only noted, not to be changed.)
2. [built] "The march out with regiment button does not consistently work... sometimes you have to move them around."
3. [built] Mages:
   - "I do not see the mages on the map... you cannot muster mages, so I can't use them in combat."
   - "We're training a villager of Ashford automatically. I don't like that. I want to choose to train them. Two, choose by each school's path."
   - "I should be able to manage my mage from the Ashford."
4. [built] Wyrdstone: "I see it, but I don't see a option to mine it." There's no wyrdstone icon in the resource bar.
5. [built] Screens:
   - Clicking Cranholm with the People list open does nothing: "they're not conflicting pieces of data."
   - Realm, Holdings, People and Houses buttons go in the bottom right of the town screen.
   - "I see a host of 80 dudes, but they spawned at like Cranholm Castle... even though I hold Cranholm."
   - Vassals: the actions menu is crowded, and should become "Grant land" and then you pick the place.
6. [built] Muster host (checked by `checks()` and one screenshot; not played by a person):
   - "I'd like to just be able to pick which regiments muster. So I don't have to call everybody."
   - "I've got 50 men at Ashford... 24 men at Langford... I can only see them at my castles."
7. [built] Break the north: the creator wants regiments that can be combined. (Lowest priority.)

How these were checked: `checks()` lines, the quick and full gates, the headless sorcerer quest (6 of 6 goals) and screenshots of the town mages, the pit, the Muster and a combined regiment. **Nobody has played them by hand**; not seen on screen: a combined army's button on the map, a level-up line, the school panel's per-mage buttons.

Said in passing: from levies to knights, "pretty good". The lodestone idea is in `PARKED_FEATURES.md`.

## Agreed with the creator on 2026-11-30, to build (allowed inside the freeze)

**C. Feature quests:** all five are built and open at `world.html?quest=` `vassals`, `sorcerer`, `knights`, `heir`, `north`. **Left: the front page has no button for any of them** (the creator asked for one each; the approved mock-up is `screens.html?screen=quests`).

**D. Interface: a full pass over every screen** (creator, 2026-11-30: "we kind of got to do a full UI cleanse"; the title screen "looks kind of flat and a little dated"; layering is welcome, "we don't want to layer stuff too deeply").
- **Picked: option A for the campaign screen and option A for the village screen** (`tools/mockups/screens.html`, served at `/tools/mockups/screens.html`). Build those two layouts first.
- **Title screen: option A picked** (a menu down the left over a painting; New campaign opens as a second layer, in two short steps).
- **Found 2026-11-30: the painted kit in `assets/art/ui` (9-slice panels, buttons with hover, pressed, on and disabled art, labels, a leather bar, a portrait frame, 57 painted icons) is not used anywhere in the game.** Every screen still wears the code-drawn stand-ins. Wiring the kit in is the first and cheapest step of the pass. Look 4 on the mock-up page shows it: the painted parts with layered shadows, real hover and pressed states, the portrait and icons, over the live game. The creator on looks 1 to 3: "they all look kind of cheap... Crusader Kings 3 looks more expensive": shadows and opacity for depth, a little depth on each button, textures that are not flat, better icons and art, and the map left open so the interface feels part of the game.
- **The creator on look 4 (2026-11-30):** likes the weight of the painted buttons; the painted icons are "too cartoonish... like they're for a toy set" and the round counted seals "pretty ugly"; wants "an interface that takes itself more seriously" and a light click sound. Look 4 now uses the painted panels and buttons only, the game's own ink silhouettes (`assets/icons`) for every icon, small counted tabs for what needs you, and the game's click (`assets/audio/ui/click1.mp3`). Use the painted panels, buttons, label, portrait frame; do not use the painted icons.
- **Round two of the mock-ups (2026-11-30), same page.** The layouts and the hand are fixed (A for all three screens; painted panels and buttons; ink silhouettes; all parchment; small, so the game keeps the screen). A, B and C are now three takes on what is still open: how the screen says what needs you (tabs that open, one ordered list, or quiet until it matters) and how you build in a village (a grid, a rail with a flyout, or a list with prices). Not yet picked.
- **Round three (2026-11-30), same page: the creator's own mix.** Campaign: what needs you as counted tabs top left (raids, hunger, things waiting on your answer), the one thing that cannot wait said in a line beside them, the goal and the log as tabs that stay shut until clicked, nothing in the middle of the screen. Village: people, mood, food as a total with how it is moving, and the stores always shown; its troubles as two small tabs; building from a rail of six marks, one opening its cards beside it, with Back. A has no frames on what always stands on the screen (pale ink on a darkened edge) and a parchment frame only on what you opened; B is the same with frames, to compare; C is A with fuller numbers (men on call with the ban and vassals, vassals' places, people coming a minute, what winter will want in food).
- **Picked from round three (creator, 2026-11-30):** no frames on what always stands on the screen ("between A and B, I vastly prefer A"); the fuller numbers, said short: a second, smaller, lighter figure after a stroke (86 / 340 men, 3 / 4 places), words only in the tooltip; rank progress ("3 of 5 places to Count") not on the standing screen, only inside the lord's sheet; needs as three tabs, war, diplomacy and development, with the log beside them; what cannot wait stacked in lines down the left; the village with the fuller numbers ("C is just so much better"); food as the main development need.
- **The page now shows every screen done so far with a Before and After switch** (`tools/mockups/screens.html`; Before is a picture of the game today in `tools/mockups/before/`): title, campaign, village, people (a sheet down the left with the picked person beside it, the map still showing), battle (frameless: balance of the two sides top centre, warnings stacked top left, orders as a rail, regiment cards along the bottom). Still to mock up before and after: the other realm sheets (Realm, Council, Houses, Treasury), the lord's sheet and honours, the Muster, the result of a battle, event and choice cards, a mage's page, How to play.
- **More from the creator on the sheets and the battle (2026-11-30), built into the mock-ups:** do not over-explain ("It should be obvious in the interface, not written out for the user"): a thing you cannot do yet is a greyed button whose tooltip says why; the reasons behind an opinion open on a click. Two figures that are "this and that" stand either side of a flat upright rule, not a slash. A person's card leads with what he is and has (place, men, income, the same four skills as your own lord), then what he thinks as one figure, his friends and rivals as faces, then what you can do. In battle: the two lords' portraits and numbers with a textured balance between them; a formation shown as its shape; orders as marked buttons with their names; a Spells order that appears only with a mage and opens his spells; no warning the player could not know.
- **Sheets mocked up so far, each with Before and After:** Realm (your lord, his skills, how far to the next rank, what you hold), People, Council (three seats and who could fill the empty one, by the skill that counts), Houses (one line a house; the picked lord beside the list). Still to do: Treasury, the lord's honours tree, the Muster, the result of a battle, event and choice cards, a mage's page, How to play.
- **Latest round on the sheets (creator, 2026-11-30), in the mock-ups:** a person's gold is what he has and what it gains ("240 +9"); what he thinks is a bare figure you click to open, no box; what you can do sits behind one Actions button; "what he thinks of others" is an icon, not words. Houses is "me sizing up a rival": their numbers against yours, the members of their house as faces that open each one's page, their places with the men in each. Realm is one line for each part (the crown, the purse, vassals, each place), and a click opens that part beside the sheet with its own buttons; today's Realm panel has more in it (the council's advice, the heir, the vassals' wants) and all of it has to find a home. In battle several regiments picked together share one formation picker. Portraits for captains, mages, sellswords and the north are briefed for Codex (`assets/art/BRIEFS.md` section 11).
- **Sheets added to the mock-ups at the creator's word (2026-11-30):** Holdings ("your realm management view... where you can see, oh, I've got this here and this there": every place of your own with its food and how it is moving, all your stores together, caravans on the road, and "Send here" beside a picked place with where it could come from and how far); Army (who stands, who would come, veterans ready to be more, arms in store, hosts in the field; "not as urgent"); your own card (clicking yourself in People) and a captain's and a mage's, each with traits; a skill tree for a lord (War, Rule, Trade, Court) and for a captain (Arms, Command, Troops), reached from a button beside the skills; a mage's page (four paths of three spells, what is held, what can be learned, shaping a spell as Potent, Wide or Swift, casts toward the next). The sheet's doors are now Realm, Holdings, People, Council, Houses, Army.
- **For later, the creator's wish (2026-11-30): make managing supply feel like being in the world,** not a resource screen ("is there a way to make it feel more immersive and gripping... maybe there's some kind of background art or like sounds of a market"). They enjoy pulling raw goods from newly taken places on the edge into a built-up core. Ideas to try once the screens are in: the road between the two places lit on the map while you choose, the cart seen leaving at once, market and cart sounds, a painted strip of the place at the top of its card. Finish the mock-ups first.
- **The doors, as the creator settled them (2026-11-30): four, the same on the sheet and beside your lord: Realm, Holdings, People, Houses.** Six were "too many options". The council and the army are lines inside Realm that open beside it (the army: levies, household guard, men-at-arms and any trained veterans, knights, mages; the ban, which opens to show how many are armed at each place; your vassals' men; veterans at home). **Holdings is a ledger:** every place of your own down the side, every good across the top, a figure in each square; pick a figure and "Send" opens under it with where to and how much; caravans on the road below. ("In all your stores isn't that useful... I would like a detailed view where I can see all the resources at my places, so I can move them around"; it may take more of the screen.) Skill trees give their effects as percentages; a captain may take any of the troop skills. On a mage's page a spell says what it does in figures, and Upgrade opens a small window with the three ways to shape it and the exact change each makes.
- **Holdings, as the creator settled it (2026-11-30): the summary comes first, the stores ledger second.** "The holding screen should be where you go to see a snapshot of your economy and know, oh, okay, there's something that needs my attention. Is everything going smoothly?" Summary: one line a place with people and how fast they come, mood, food and how it moves, men under arms, gold a minute, and a small mark where something wants you; a line for the whole; a picked place opens beside it with its stores and "Send here". Sending keeps the general choice the game has today ("Supplies": a cartload of what a place lives on) beside food, wood, iron and arms. The ledger is the second view, for moving one good from one place to another.
- **Sending, as the creator steered it (2026-11-30): "send what from where to where".** One line under both Holdings views: Send [what] from [where] to [where], how much, when it gets there, and Send. The three choices are drop-downs: the creator does not like drop-downs in the game generally and allowed this as the exception. "Send here" on a picked place fills the "to"; a figure picked in the stores ledger fills the "what" and the "from". The ledger itself carries no other controls.
- **Sending, as the creator picked it (2026-11-30): "a combo of B and C".** A strip under the Holdings sheet: From and To as two lists of your places; Carry in layers like building in a village (a kind first: food, building goods, crafting goods, arms and armour; then a share of all of it, or one good of it with an amount). The figure beside each place is of whatever is being chosen. While a from and a to are picked, the two places and the road between them are lit on the map with how long the road takes; the route is shown, not clicked ("that interface will be confusing"). It keeps what the game does today (`src/world/supply.js`): a share is half of what is spare, one good goes in an amount over as many trips as it takes, no choosing carts. **What to carry, as the creator set it (2026-11-30):** five kinds: a basic supply run (food and building supplies), food (raw food, flour, bread), building supplies (wood, stone), crafting supplies (from raw ingredients to planks, iron, leather), arms and armour; or one good out of a kind. "A share: half of what is spare" is out ("it doesn't really make sense... we should have a little bit better control over how many"): for a kind the player sets how much of what the place can spare (a quarter, half, three quarters, all) and sees the exact figures; for one good, an amount. **"And four families" becomes "and 4 villagers"**, still four, no slider: moving people should stay "slow and arduous... I want you to develop different villages instead of mass population transfer".
- **Carrying, said plainly in the mock-up (2026-11-30), on the trade-off the creator restated:** "you can send a general purpose basket of goods... If you want to customize your basket of goods, you have to select just one." Two tabs: **A basket** (Basics: food and building supplies; Food; Building supplies; Materials: ore, planks, iron, leather; Arms and armour), which lists what is in it with the figure that would go and one dial for how much of what can be spared; or **One good**, any single thing in an exact amount. The case to serve: a mining town on the border sends all its materials to the built-up seat without sending its building supplies. "Basics" and "Materials" are the orchestrator's names; the creator has not picked names.
- **Approved to build (creator, 2026-11-30: "consider all of that good to go"; "so clear... really easy"):** the fifteen screens under "Approved" on the mock-up page: Title, Campaign, Village, Realm, Holdings (summary first, stores second, the send strip with a basket or one good, the road lit on the map), People, Skill tree, Mage, Plot, Houses, Muster, Armies meet, Battle, Result, An offer. The creator will have more to say as they play; build from the page as it stands. On the plot cards "Found out" takes a capital and the tags carry icons. Parked from the muster: calling up further regiments from the village while mustering.
- **The other twelve screens, judged by the creator the same day and approved to build as the page now shows them:** before a battle ("generally looks good"; the frame behind Begin the battle and the Line, Deep, Wide presets are gone); a siege (the first mock-up "doesn't actually relate to the actual siege gameplay... you probably will not need it to be very different from a normal battle": it is now the battle screen, with ladder men, the ram and the trebuchet as regiments taking the same orders, and no wall gauges or special orders); a workshop (liked, with the ticked list of what it makes; the upgrade button keeps the game's own wording, level, price and what it gives; workers get their own icon, a pick for now, and the creator may want a new icon for people in general: not chosen); the keep (taxes liked; "raise the keep doesn't quite make sense", so the button names what you get, a great keep, with its price and gain; the household guard is one line that opens its own card, where they are re-armed in better armour, filled or stood down: "we'll have to make sure that we build in a way to upgrade them"); step two of a new campaign, quests, How to play, a rank gained, a first time, your lord's death and the end (all good as shown; on How to play they did not much like the tip lines "but they look fine"); the pause menu (the flat sound and music bars had "not enough texture": now a cloth track, a gold fill and a knob from the button art).
- **All twenty-seven screens confirmed by the creator (2026-11-30: "I think everything looks great to me").** Icons picked the same day: **people = the three figures side by side** (candidate C, `tools/mockups/icons/delapouite_three-friends.svg`; the creator: "kind of the bigger people"; the orchestrator read that as C, to be confirmed on sight), **workers = the pick already in use** ("I like the now"). The household guard keeps swords ("it's the highest quality melee weapon anyway"); choosing their weapons is parked.
- **More screens mocked up (2026-11-30), each with Before and After where the game has one today:** the Muster (who comes, in two columns; a greyed vassal who will not come says why on hover; the roads they take lit on the map; one line for what it adds up to), armies meeting (the two leaders, the balance, likely outcome in words, three answers), a battle's result (new), an offer (who asks, the two it concerns, what it would change, the answers), a plot (new: accuse or kill, a chance and a time on each, the price of being found out). Still to mock up: deploying before a battle, a siege, the village's building panels, new campaign's second step, the quests list, How to play, the end of the campaign.
- **Rules for every screen, as the creator corrected them (2026-11-30):** "it needs to be clear for the user where to go to achieve what they want to achieve and to know what needs their attention, because the attention is precious, but we don't want them to be surprised."
  1. Start wide: the standing screen shows the realm's totals (gold, men, people, places), and going in shows more.
  2. More than one part of the screen may ask for attention, but the order of importance must be plain at a glance; most pressing first.
  3. Only what can cost you, or waits on your answer, is a need. News ("the tannery is done") goes to a log.
  4. Nothing that can hurt the player happens without having stood among the needs first, with when it bites and one button to where it is fixed.
  5. A figure is said once. Food is the amount in store (with how it is moving, and what winter will want), not minutes.
  6. What always stands on the screen needs no frame, only enough darkness behind it to be read; a frame is for what you opened. The middle of the screen stays clear.
  7. Things that open (the goal, the log, a list, the build cards) shut again and get out of the way.
  8. No button that does nothing.
- **The look:** three treatments built from the kit Codex already painted (`assets/art/ui`) are on the mock-up page under "look": 1 all parchment as now, 2 leather frame with parchment pages, 3 leather throughout. Not yet picked. New art for the pass is briefed for Codex in `assets/art/BRIEFS.md` section 10.
- Then, in this order, each with A, B and C options at full size before it is built: the Realm panels (Realm, Villages, People, Council, Houses, Treasury), a person's card and the lord's sheet, the Muster, the battle screen and its result, the event and choice cards, the mage's page, How to play.
- One shared set of parts first (panel, button, tab, counted alert, number with its change, portrait frame), so every screen is made of the same things. Look target: Crusader Kings 3 for the campaign side, Total War (Rome, Shogun 2) for battles.

## Not started, and the main work left

1. **The interface.** Flat, not clean, unclear where to look. Target: Crusader Kings 3 for the campaign screen, Total War (Rome, Shogun 2) for battles. Mock up each screen for the creator before building it.
2. **Ceremony.** A new capability the first time (first armed men, leather, veterans, men-at-arms, knights, a mage), a place lost, a place retaken, a rank gained: each passes in a line of text. Each needs to be seen, heard and marked.
3. **The houses keeping pace.** The core loop stalls if threats do not grow. Not measured. Lay the houses' strength, minute by minute, against the creator's own run log after their next playthrough, then set a curve to hit and check each build against it with `tools/headless` and `tools/housesim`.
4. **A goal for the first weapons.** The early goals should tell the player to arm ten spearmen before the second outlaw band (creator, 2026-11-30).

## Built today, not yet played by a person
- **Interface, part one (2026-11-30): the campaign and village screens wear the approved mock-ups**, with the shared parts in `src/ui/kit.css`, `kit.js` and `campaignhud.js`. The sheets behind the four doors followed in part three. The old "Your realm" side panel now opens from your lord's portrait. The village has no Realm button (Tab, or the World map and a door).

5. The opening with nobody under arms (25 villagers, first band 6 or 7, second of about 13 at 16 to 18 minutes). The economy with 25 hands instead of 32 is not measured: the creator's next run log will show it.
6. The household guard: raised only at the seat, armed from the racks in the armour picked, refits like a levy. The keep's new buttons have not been clicked on screen.
7. **Fixed.** Hired companies march from where they wait; one lost 12 of 37 men on a 12-minute road. They were running out of food: since c1d469d a hired company keeps itself until it reaches its employer's lands.
- **Interface, part three: the sheet behind the four doors, the skill tree and a mage's page** (`tools/mockups/BUILD_NOTES.md`). Sending a basket is new. Not looked at: small and phone windows.

## Odd results, cause unknown

8. **A left/right quirk in battles.** With like facing like, the army whose archers stand on its own left wing wins 17 or 18 of 20 against the same army with them on the right (`tools/headless`).
9. Auto-resolve of a storm with ladders alone still reads optimistic (76% on the card, 0 of 3 fought).
10. Whether walled places change hands more often between houses since the storm sum was made one rule: not measured.

## Magic

- With Fireball a quarter wider, mages left alone in locked lines cost their own side 7.9 men a fight (it was held to 5). The check now allows 9. The creator may want mages warier.

11. Wall of flame kills 43 of 60 fresh spearmen who cross it; probably too much (`FLAME.sear`).
12. A Fireball takes 20 of a frost giant's 340; the spell Storm kills one in a single cast.
13. Left alone, mages cast Earthquake in about one long fight in three; a wizard who knows Firebolt never casts Fireball on his own.
14. A Boulder now wrecks a siege engine in one hit; the effect on sieges is not checked.
15. Five sorcerers rout 230 men in 12 seconds for one man lost. The creator is to judge with the strength dial.
16. Fourteen spells and six keys. A spell clicked out of reach walks the mage toward the enemy's bows before he stops (since the 25% longer reach of 2026-11-30 he stops further off).
17. **Fixed (2026-12-02).** The magic practice ground remembers each spell’s strength when reopened. Reset clears these settings.

## Small

18. **Fixed (2026-12-01).** The Magic test world's Academy read "8 of 5" mages and trained nobody: the rank limit is gone, it lists 8 mages and trains (clicked on screen in `?test=magic`).
19. "held by the norrhold host" in lower case on the attack card.
20. The run log does not count men mid-fight (a fix was written and never pushed).
21. **Fixed (2026-12-02).** The stand-alone practice village opens with the same 25 villagers, two houses and no standing guard as a new campaign.
22. Everyone has a painted face now. The sets are small, so two people can share one.

## Waiting on the creator

24. The Conclave stays the round lodge, as in the game (creator, 2026-11-30).
24a. **Built (2026-11-30): a mage's own spell hurts his own men**, at half, for you and the computer alike; a mage left alone casts into a fight only where the enemy loses clearly more (DESIGN_NOTES, Spells).
25. The name of the game (the creator does not like the working name).

## Academy screen (creator, 2026-12-01): [built]
"i will want to fix the academy interface it should just be train a mage and show the list of mages / wizards / whatever there. it should show their portrait and their level. the option to train them into something else should appear at that specific building."
- Built: the Academy has one "Train a mage" button with its price, and every mage of any school with portrait, school and level; a row opens that mage's page.
- Schooling is offered only at the Cathedral, Observatory and Conclave. It is gone from the Academy and from a mage's card and page.
- "Choose by each school's path" moved from the Academy to the mage's page (a button, "Choose by the path"). The Academy's "teach all" buttons are gone; the mage's page still offers it after you teach one.
- Checked by `checks()`, the gates and clicks in `?test=magic` and `?quest=sorcerer`. **Not played by hand.**

## Heroes as their own units, in battle (creator, 2026-12-01): [built]
- A lord, captain, vassal or kinsman is a mounted regiment of one that you select and order like any. With the relative anti-horse bonus, a level-three lord with two prowess beats four or eight levy spearmen. Twelve can go either way, and sixteen brought him down in all sixteen replays (`heroChecks`). The computer keeps its heroes behind its line.
- Each help has one reach (himself, his regiment, nearby, the whole army); a hero on his own gives nothing to "his regiment" until he joins one. Paths today: **general** (army) = a lord's blood, the Field honours (foot, bows, horse); **captain** (his regiment, a little nearby) = command and the traits killer, steady, stubborn, reckless, skittish; **champion** (himself) = prowess and a captain's level (hit points, blows) only: **no honour or trait reaches himself yet, so the champion path is thin** and was left that way. Hover and Muster wording names the reach; not looked at on screen.
- **Join and leave (same day):** the Join order (or a right-click on a friendly regiment with a hero picked) rides him to it and seats him; the Alone order on the regiment's card steps the lord (else captain) out. Clicked on screen in `battle.html`: Join, the card with its crown, Alone; hit points kept. Not placed from the Muster or army card (nothing there places riders).
- Checked by `heroChecks()` (9 lines), both gates, and a look at `battle.html` (two mounted figures behind the line, cards with a crown). **Not seen:** a campaign field battle, a village fight and the result screen with heroes in them; a hero ordered by hand; how rival heroes fight a whole battle; the battle balance with heroes outside their regiments (the headless numbers did not change because they seat no riders).

## Hero lines (creator, 2026-12-01; spec in `V2_V3_DESIGN.md`): [built, steps 2 to 4]
- Captains: ten honours from the Captain, Champion and General lines; lords: General and Steward points from command and stewardship; lords and mages can earn traits; honours already held stay. Checked by `checks()` ("Hero lines", 8 lines) and the full gate. **Not looked at on screen:** the new honours sheet, the hovers and Muster wording, a lord spending points in a real campaign. **Not tested in a whole fight:** Hard to kill's fate, and Drilled, Close ranks and Follow me beyond reaching the right regiment. Bring them home adds a quarter to the existing 35% of the fallen who come home wounded (my reading); it is lost if the regiment is wiped out. The Champion line is only for captains; vassals, jarls and the north's king are lords (points, fixed level by rank: standing less one, the king 4).

- Personal Champion honours now follow a captain through joining and leaving a regiment and into single combat. Heavy blows and Mountain of a man keep their damage bonuses. Duelist doubles his own blow on an enemy hero. Duels use his real level and include Hardy and Mountain of a man in his starting health. Covered by the Hero lines check against both captains and ordinary soldiers. In eight complete simulated duels across two seeds, a level-three captain with the five tested health, damage and armour honours beat his unupgraded counterpart on either side, alone and seated. In the practice battle, Aldric Marlowe was visible on horseback. His Join order seated him with the 2nd Spearmen, and Alone returned him to his own card with all 44 health. Campaign and village play by hand are still open.

## Muster equipment (creator, 2026-12-01)

- Fixed the fighting axes that pointed across the body (“they should be rotated 90 degrees to the right”). The cutting edge now faces forward on Norrhold axemen, men-at-arms and bandits at all three model distances. Compared the same axeman in the model viewer before and after. The weapon check tracks the edge through the standing, marching and running clips. The woodcutter’s separate axe already leads the Chop stroke.
- Fixed “i cant see that armor in the muster unit viewer from the main page”. Serjeants show their cross-marked tabard over mail and yeoman archers their hood and cape over leather. Selected both from the main-menu Muster, checked all four armour options on each figure and the serjeants’ shield toggle, and checked the marching regiments’ default outfits. The Muster armour buttons are previews. A campaign village equips its regiments through Refit as before.

- Fixed the creator’s follow-up about the cape, kettle helms and sword edges. Archers, yeomen and crossbowmen wear the swordsman’s open kettle helm. The yeoman’s cape hangs behind the hips. Verified in the main-menu Muster and in the bow draw and release clips. Swords turn 90° about the grip on all 37 sword-bearing models at full, light and far detail.

- The creator asked for “new helmet variations to add to leather kit” and liked the “Kettle and nose guard” in the asset review.
  Leather-equipped spear, sword and heavy horse models now mix a brown nasal cap, kettle and kettle with nose guard. Muster previews each helmet on its own. The Sellswords parade showed four men in each style. Checked both sides in a campaign field, a nine-figure map column, a siege and a village refit. Refitting or combining regiments now refreshes the kit on screen immediately. A 2,044-soldier practice field with 768 in leather had a median frame interval of 16.7 ms in both builds over 24 frames in one browser on this machine.

- Leather on bow troops (creator, 2026-12-01): “they should wear that if they have leather”. Archers, yeomen and crossbowmen use the three brown leather helmets with leather kit. Their other kits use the swordsman’s open steel kettle.
  Checked all three choices in the main-menu Muster on archers, yeomen, crossbowmen and hired crossbows. Saw mixed leather helmets in a field battle, siege, village and campaign column. In a campaign battle the 90 yeomen wore 30 of each style.

- Hero quest (creator, 2026-12-01). “Build a quest scenario with a lord and a captain and a mage. A wizard, actually.” The Stand at Ashford starts paused with 60 defenders, 120 incoming, and points to spend. The captain and wizard can receive separate holdings under your lord.



## Muster equipment review, 2026-12-01

The creator asked to “let me select the models and outfits in this view” and for “closed face helmets as well”. The standalone Muster now offers 27 complete field kits, detachable headpieces, weapons and shields on the marching roster. The creator can keep individual candidates in the separate asset review feed. Fielding selections in combat is a subsequent decision.

## Outfit and column review, 2026-12-01

The creator wants to see “my levy spearmen and my levy swordsmen at each different armor level” marching toward and past a movable roadside camera. Use the actual levy, trained, household, mounted, hired and northern roster. Keep the material visible at every rank, vary shields, and review assignments before making them permanent. “Assume all new weapons are messed up.” Refit the grips and blade roll across the new equipment. Add a hireable northern unit. Keep the Adventurer as the outfit body and retire the Ranger and Peasant trials.

The roadside Muster covers 43 roster columns and 121 regiment and armor combinations. Individual looks and kept selections survive a reload. The art gallery has 87 authored outfits. Reviewed helmet backs, weapon grips, braced leather and textured mail on the game rig. The Fjord free axes join the eight existing contracts without changing their seeded rolls. Verified a hire in a disposable Count campaign and ran the full game checks.

## Marching outfit playtest, 2026-12-01

“Villagers with swords and shields” for unarmored levies. Lose blue vest coloring on civilians, keep trained field dress. Weight the reviewed leather, mail and plate selections by role, use the last stated levy mail order, strip the Fellroad fur, distinguish drilled troops, and include the base villager. Set mercenary and northern columns to their issued mix. Give levy horse spears only, keep shafts clear of their riders, make the northern axes smaller than the bardiches, and animate handheld weapons on the march.

The roadside roster renders 43 columns with 84 equipment selections and 334 selectable looks. The Outfits list shows the share of each look. The 30-person levy plate ranks have 15 Gate Knights, nine Field Harnesses and six untrimmed Fellroad Harnesses. Independent roadside inspection checked the farmer and village dress, crossbow hands at walk and run, mounted spear clearance, northern axes and fixed company issue. The native battlefield rider now also carries a foot-length spear. Live combat exchanges with every new look have not been visually reviewed.

## Ashford hero choices and marching past barriers, 2026-12-02

The creator wants starting perk choices for all three heroes and a lord with moderate command and high prowess. On the march, files facing a barrier should close toward open files about three soldier-widths ahead and reform around two widths past it. Both distances should be adjustable in the combat sandbox.

The ten-file barrier drill has two live distance sliders. The creator picked 0.75 soldier-widths before and 0.5 after as the defaults. In the earlier test at 3 and 2, all 40 spearmen split, cleared the palisade, and regained their original files. With a second, staggered barrier, the front rank opened for it while the rear was still clearing the first. All 40 passed both with less than one metre of fore-and-aft lag. At 1 and 6 widths of warning, the rear rank began adjusting five widths apart. In the playable Ashford preparation screen, the lord had four honour points, the captain three, and the wizard two spell picks. Spent one on each hero and verified all three choices on reload and on upgrading an older-format quest save.

The creator played The Stand at Ashford and said, “it was fun to play with heroes.” Their captain took the first three Champion perks, charged the archers, and died when spearmen joined the fight. The creator was unsure about the captain’s balance from that encounter. The wizard felt very powerful, which suited a high-value, high-damage unit.

The creator requested a repeatable playtest of the three-perk captain charging the basic archers. Separately, the lord’s model seemed to disappear after leaving a regiment and attacking during the Ashford fight.

The captain drill starts paused with an opening charge queued against the same eighteen Hill bows and a choice to send in the thirty-six Road spears. In the seed-7 replay the captain routed the bows on their own and fell when the spears joined at first contact. On the earlier build the living lord stayed absent from every sampled frame after Alone. Refreshing the soldier models on detachment restored him on the same Ashford route. In the town fight he stayed drawn through all 416 sampled frames from detachment to melee.

## Full-front attack orders, 2026-12-02

“The whole front line of the unit advances until it makes contact with the enemy.” On a flank attack the wings should wrap around the enemy, and on an angled charge the far wing should keep closing after the near wing hits.

All 18 original front-rank swordsmen reached an opponent in 16 head-on, angled and flank engagements against four different formations. A right-click flank attack in the playable battle showed both wings closing around the end of the spears. A new move order released the regiment in each of the four approach directions.

## Battlefield stance playtest, 2026-12-02

The creator saw a unit repeatedly crouch and stand very quickly, possibly while bracing a spear.

In the captain drill the Road spears repeatedly switched from a held kneel into a single frame of marching or running as they closed their files. A settled spearman now keeps his footing through small corrections, lowers his spear afresh after moving, and stands guard between thrusts. This is a visual change.

“At his current level, he should kill maybe 15 of them before dying, less if they had plate armor.” When pulled out in time, he should “usually survive long enough for me to pull him out.” A fully upgraded Champion should beat the levy spearmen and barely survive. The creator wants to charge spearmen directly, vary their armour, and see Serjeants hold up better than levies.

The creator also felt the spears were too strong against a Champion captain. The original spear rules added 30 percentage points to hit mounted targets. In ten first-contact countercharges with the original order, the captain fell in all ten, with seven spear kills in total. Ordering him onto the spears gave 21 spear kills across the same seeds.

The practice drill now offers Hill bows first or 36 spears head-on, with levy spearmen or drilled Serjeants, four armour choices, and the original three perks or all seven Champion perks at level 8. Heavy blows now gives the captain a quicker, harder personal strike against foot soldiers. Wounding a Fearsome Champion in melee gives the attackers some courage back. A mounted hero ordered clear of a melee rides out even when a second regiment tries to draw him back in.

Across 28 seeded head-on fights, the three-perk captain averaged 13.4 levy kills without armour, 5.4 in leather, 4.6 in mail and 2.9 in plate. He averaged 3.3 kills against mail-armoured Serjeants. The full Champion defeated the 36 unarmoured levies in all 28 fights with 20% health left on average. The Serjeants beat him in all 28. In the archers-first countercharge, a ground order at half health brought the three-perk captain clear in 27 of 28 fights. The drill reports fallen soldiers separately from a rout.

The creator wants the spear bonus against cavalry to be a percent increase in an ordinary hit chance. Adding a flat 30 percentage points made spears too effective. “Also tune the Champion toward 15 kills and a narrow full-upgrade win.”

Levy spearmen and Serjeants now multiply the ordinary hit chance for a blow against a mounted target by 1.30. Set for horse makes the bonus 40%. In 1,000 evenly spaced rolls, basic levy spears landed 208 frontal hits on the Ashford captain and 403 charging hits. Heavy blows now uses the normal swing interval against foot. Mountain of a man adds a third to that interval. Wounding a Fearsome Champion restores two morale per HP inflicted in melee.

In 28 head-on fights the three-perk captain averaged 16.0 kills against unarmoured levies and 4.3 against plate. All 28 groups brought him down. The full Champion beat the unarmoured levies 25 times and had 18% health left on average in wins. Mail-armoured Serjeants beat the full Champion in all 28. In the archers-first countercharge the three-perk captain escaped on all 28 orders to withdraw at half health.

## Battlefield movement playtest, 2026-12-02

The creator reported regiments sticking on obstacles, spiralling in sharp turns, and losing their sense of weight and control on contact.

Verified an 80-man quarter-turn with every soldier keeping his file. All 32 men cleared a solid wall and, separately, a village keep. After exchanging blows, a line of 40 swordsmen obeyed a withdrawal under pressure. Confirmed the hit reaction and withdrawal in the playable battle. All six seeded rider battles repeated exactly with their original winning sides. In 20 battles with locked lines and area spells, each side averaged 8 friendly losses, with a maximum of 22.



## Fielding the reviewed equipment, 2026-12-01

“Implement this into the game.” The creator approved the reviewed outfits for the playable armies and villagers. “A light riding animation would be good. Maybe a better horse would be good too.” Preserve the rider, tack and weapon clearance at walking pace.

The approved equipment now dresses the playable regiments, their officers, campaign figures and village workers. Issue follows the actual armor, shields, veteran rank and culture. Hired companies use their reviewed mixes. Riding horses have a rounded body, five coat colors, a fitted bridle, saddle and wool blanket. Riders follow the four-beat walk, and foot travelers have two additional walking motions.

Verified with the same 20 spearmen before and after a town refit and after mustering onto the campaign map. Exercised all 43 columns and 84 selections in the field loader, including the northern host. Inspected mounted spears, a crossbow volley, melee and a cavalry column at marching speed. The full game gate passed 694 checks. The independent 2,548-figure comparison measured 13.5 to 33.9 FPS in the same close combat view and 26.9 to 27.5 FPS at distance. Machine load affected the absolute figures.

## House shields, woodland and upgraded workplaces, 2026-12-02

“All shields should take the lord's color.” Make the unit selection box fainter with a lighter border. Bring the approved trees, bushes and props into the game, give existing buildings distinct upgrade looks, explore keeps and show proposed moving workstations before integrating their animations.

Implemented in the local game. Practice grounds → Settlement yard shows all five keep levels and the upgraded work yards. The forge, sawbench and treadwheel crane motion studies are there for the creator to review.

## Settlement finishes, 2 December 2026

“i dont mind the building additions, but they dont really match the color scheme of the rest of the building, make it look consistent, organic, and detailed” Match each trade to its own original tile, framing and stone. Tie the new bays into the old buildings and carry the same material treatment through the keep upgrades.

## Compact town wards and wall prices, 2026-12-02

The creator: “yeah i like the middle wall idea. can we try some additional city and town layouts along with this? i also think ai walls should be 25% cheaper for wood and 50% cheaper for stone and stone's gold fee should be one quarter for everyone.”

Approved: rival wall materials cost 75% for timber and 50% for stone; every builder pays a quarter of the previous stone-wall gold fee. The reductions stack, including the existing castellan charter. Construction time and material reserves stay as they were. More compact-ward layouts are being explored in the isolated settlement viewer; the live town generator is not changed by that study.

Earlier discussion to preserve: levies should work between useful campaigns, while professionals remain soldiers; no literal campaigning/harvest seasons. Enemy strength should show credible muster capacity alongside troops already under arms. Those decisions and the observed food/space growth blockage remain separate from this pricing change.

Pricing review found and fixed a cancellation exploit exposed by fractional base gold: a 40 m stone line charged 10 gold but its pieces could refund 12. Purchased wall pieces and towers now remember their actual allocated invoice; splitting preserves that total, repairs record the new invoice, and capture/save/load retain it. Legacy generated walls without an invoice use their replacement cost.

Independent review exercised the Defences placement/gate/cancellation handlers, tower splitting, charter changes, repairs, save/load, remembered layouts, and ownership changes in a disposable browser: quotes and deductions agree, refunds conserve paid resources, and no console errors. No siege playtest. The isolated layout viewer now has 18 additional real settlements at 90 minutes across seeds 11, 29, and 73; all 18 timber proposals preserved every building and passed placement checks, as did the three featured stone proposals. Some dense towns force the retrofitted circuit around everything; reserving a wall corridor during growth is still needed before adopting the middle-ward generator.

Final full gate on the pricing change: 705 checks passed, zero failed; world, town, battle, and practice pages loaded without errors. The layout study remains a preview, not live generation, and its proposed walls have not been siege-playtested.

## Settlement preview feedback: capital scale and meaningful middle walls, 2026-12-02

The creator: “these designs look a lot more dynamic.” Follow-up: “kingsbridge should be bigger maybe that's true in campaign, but it should be big” and “sometimes the definition of middle v wide wall was weird or wrong ... they were still wide or barely not wide.”

Confirmed from the existing unmodified campaign snapshots: at 90 minutes Kingsbridge has 94 civilians / 39 buildings in seed 11, 99 / 40 in seed 29, and 108 / 39 in seed 73, plus 150 garrison in each. These are actual campaign tallies, not buildings removed for the preview. A larger capital needs an established civilian settlement and supporting economy; extra soldiers alone do not provide that scale. Exact starting size is not yet chosen.

The isolated middle-wall prototype selects a subset of buildings but expands its convex boundary whenever a wall or tower clips a neighbour. That expansion cascades through dense towns: seed 11 Barmere's nominal middle timber wall encloses all 68 buildings; seed 29 Kingsbridge protects every urban building, leaving only five rural buildings outside. Correction from the creator: “nooooo you stopped understanding what i meant by wider and middle. that does not mean inner adn outer wall those were the two new wall types you proposed, try again”. Middle and Wide name two alternative proposed layouts in the viewer, not two wall layers. Wide was the first enlarged enclosure; Middle was the subsequent compromise between the original compact defences and that wide proposal. Both can retain a castle curtain and an outer enclosure. The reported problem is that selecting Middle often produces a route almost as expansive as selecting Wide on the same settlement. The earlier requirement for a residential/production district outside was the assistant’s added prescription, not a new ruling from the creator. Preserve the requested layered settlement, and assess whether the two alternative footprints actually differ meaningfully. This feedback is recorded; capital size and wall generation have not been changed in the playable campaign.

## Growing and joining defences; housing accounting, 2026-12-02

The creator asked to update the viewer, then clarified: “walls can intersect one another or like kind of share a wall in some places” and “outer walls dont strictly have to fully encircly the old wall ... they could be an addition or a circle around a specific area.” The isolated viewer now explores surrounding enclosures, attached wards with real shared junctions, and separate district circuits. Existing buildings remain in place. Shared existing stretches are retained once and omitted from the new-work cost. Roads and retained lanes get gates at actual crossings; impossible proposals are explicitly unavailable. This is still a preview, not campaign wall AI.

The creator also proposed organic wall growth: “starts by trying to build inner wall then tries to enciricle high value buidlings with either an outter wall or a walled district, then it tries to expand that wall if it can ... the way a player would.” They described building a central palisade when resources allow, then expanding, strengthening, and connecting existing sections. The intended direction is a persistent paid layout that grows through useful affordable projects within the AI's economic and military priorities, rather than a fixed timeline or rebuilding a whole circuit each time. Campaign implementation has not been changed by this preview.

The creator asked whether AI housing counts the full population including garrison. Verified against the currently served holdings.js: it does not. housing(e) provides capacity; wantsHomes and immigration compare only e.pop. arm subtracts drafted men from e.pop and increments e.raised. The player Town keeps drafted villagers in its population and distinguishes atWork from underArms. Seed 29 Kingsbridge at 90 minutes has about 99 civilians, 150 garrison, 25 houses; the AI economy counts 162 housing spaces but compares only the 99 civilians against them. This hides soldier housing demand rather than directly blocking immigration. Fixing resident accounting must distinguish work status from residency, track surviving local levies while away, and avoid counting visiting armies as permanent residents. The permanent seeded garrison also needs a consistent residence rule; e.raised alone is insufficient (it is 0 for these Kingsbridge samples). No population or housing rule was changed in this viewer update.

Viewer verification: 56 settlement/material combinations checked; 47 provide 105 valid Middle variants and nine explicitly report no viable Middle route. Every displayed variant preserves all buildings and their positions, closes its wall graph, has no unsplit crossings, and is at least 22% smaller in enclosed area than Wide. Road/lane gate tests and independent code review passed. Viewed surrounding, attached and separate enclosures, both materials, price switching, unavailable states and JPEG export; no console errors. No siege playtest. The current viewer starts with seed 73 Kingsbridge’s attached timber ward.

## Sequential campaign walls approved, 2026-12-02

The creator: “can we build multiple, can we connect them together, can we upgrade portions of a wall at a time, do we always include our keep in the walls ... turn this from a cool generator into a rules list the ai can follow ... run a headless campaign at like 50x speed then inspect generated walls ... obv implement first ... then run.” Implementing persistent paid projects with a protected central keep first, useful subsequent wards that preserve and join existing walls, and affordable section-by-section stone replacement. Actual accelerated campaigns and independent review follow implementation; housing, levy policy and capital population changes remain separate from this wall-growth batch.

## Building alternatives and village work, 2 December 2026

“Give me another variation for each” and “the market should look bigger and have more stalls each time.” Replace the undersized cart, correct the blacksmith’s hammer and give the village’s staffed jobs appropriate work animations.

“Farmer should be interacting with the existing field or at least look like he is.” Put the farmer in the furrow of the actual wheat model and bring the blade down on its raised bed.

Both market layouts grow from two to four to six full-size stalls and take a loaded two-wheel cart. All nine building families have a second layout. All 19 staffed workplaces have an assigned work motion. The review yard uses the same work clips as the village.

A village farmer reached a rotated furrow, worked it and returned three food. The hoe reaches the raised soil across all four rows on the two villager rigs. The surrounding wheat bends locally and springs back. The forge hammer now brings its broad face onto the billet.

## Working yards and a wider keep, 2 December 2026

“Get these in realistic places near the buildings” and “expand out than just straight up and add heft and wealth at higher levels.” Use Forester’s lodge, Joiner’s yard, Bank quarry, Furnace yard, Open forge, Remount yard, Cloth fair and Loading gallery in the village.

Each of the 36 craft positions in a fully staffed test village was reached and worked. A two-person bank quarry ran its wheel and delivered three stone. Both villager rigs were checked at the bottom of the rotating treads. The five new keeps were compared at the same scale and the gatehouse delivery point was moved to the stockpile outside its gate.

## People, household kit and riding through, 2 December 2026

The creator redirected the left spears from behind the enemy centre onto their opposite number in Line against line. The rear files hung back and moved along the fight, and men in contact circled one another. The centre file now aims at the enemy face it actually meets, and the supporting ranks follow the men immediately ahead. Replacements fill gaps locally. Approaching foot soldiers give one another room until they reach striking distance. In four mirrored / seeded replays, the mean distance from a reserve spearman to his nearest fighting comrade fell from 5.7–6.1 m to 1.5–1.9 m. The six reference field battles repeated twice and kept the same winning sides. A soldier still chasing an opponent now breaks off to clear burning ground. A soldier already in reach can finish his blow.

“What if they starte going that way then reform on the way?” The creator cites Shogun 2 for how quickly a regiment should respond to a new direction. In an open-field quarter turn all 80 spearmen moved toward the order in the first half-second. In the ride-through drill with the archers holding fire, all 16 riders set off, narrowed their largest gap from 11.5 m to 4.8 m while riding and reached their assigned files. A 40-swordsman attack order also stepped off together and made contact.

The creator wants soldiers and riders to turn where they stand on an about-face. Braced spears may stop the charge in the ride-through drill, but the moment of impact needs to be obvious. A charge caught on the points now checks the horse back, rocks the defender, scuffs the ground at the forehooves and sounds a shield blow. The drill identifies the stop. In a right-click reversal all sixteen cavalry turned on their own ground before marching away. The six rider battles replayed identically twice with these turns. Five kept their previous winning side, and the frail-rider fight on seed 7 changed hands.

Playtest report: “i cant see it when i select the villager though i just see their name.” The selected villager now shows work and service history from the roll on a parchment card. Checked by clicking a working villager and opening earlier service after two automatic musters.

The creator wants a ground move through enemies to let cavalry strike in passing. They also approved trying household guard weapons and tracking the villager behind each weapon: “you are always facing the tradeoff of is this guy better off as a soldier or a worker.” Start with playable proofs.

Practice grounds now includes The village roll and Ride through the line. The roll records delivered goods, shared workshop output, musters, individual kills and fallen villagers. The creator clarified that mustering stays automatic and jobs remain fluid. The roll shows service and homecomings without reserving a trade or asking who should go. The household uses the usual hire price and wage and exchanges only the difference in kit. Both village experiments restart fresh on reload. Ground orders for mounted companies use normal strikes in passing throughout the game.

## Keep defenses, 2 December 2026

“Overall, I want it to look more fortified still.” Strengthen the five keep silhouettes while keeping the widening court and working entrance.

All five enclosures and entrances were reviewed from the front and rear. The fourth-level lookout sits between the tower crowns. Porters from six approaches reached the Great Ward stockpile without cutting through its walls, and the three stone tiers have a route and gate clearance check.

## Five ranks of residence, 2 December 2026

“Tiers 3, 4, and 5 are all too similar to one another.” The intended climb is “mayors hall to lord’s seat, to count’s castle, to dukes keep, to king’s palace.” Give each an architectural identity visible at village and campaign distance.

The five residences now have named tiers in the keep panel and settlement yard. Their upper plans are an asymmetric gabled castle, a square battlemented keep, and a winged palace. A held campaign town displayed all five models. In the village, 24 deliveries reached the stockpile or warehouse across the three stone tiers while keeping clear of the enlarged walls.

## Battle selection, 2 December 2026

“Remove the thick selection border and turn the color back to gold.” Selected regiments get a faint gold wash underfoot. On review, “now i cant see it at all. maybe thin border.” Add a fine gold line around the troops that stays legible at battle zoom. “What if the border was on the ground? And didn’t show through the units?” Both the edge and its tint belong on the ground beneath the men.


## Sequential AI wall growth: campaign verification, 2026-12-02

Implemented paid, persistent core enclosures, repeated connected/shared wards, separate districts and surrounding walls, plus individual stone replacements. Existing geometry and invoices survive economic growth, visits, saves and ownership changes. The AI finishes paid sites, repairs damage, protects the keep, then buys useful affordable additions or upgrades while retaining normal building reserves. No resources or people were granted for this feature; the approved wall discounts remain the only price assistance.

Accelerated campaigns exposed three integration bugs now fixed: abstract economic growth could enlarge a seeded wall without paying; a separate ward could lack an entrance; and a new ward or thicker stone section could close a route to older buildings. Starting layouts are now pinned. Every added enclosure checks all existing buildings and the keep using native pathfinding. Stone upgrades additionally preserve connected empty ground, so later infill is not trapped. Unsafe upgrades are skipped in favor of another affordable section.

Final numerical study at f5e1f85 used seeds 11, 29 and 73 for 120 minutes each, normal resources and a passive player. Player encounters auto-resolve; after a recorded player ending, the surviving realm continues for observation. The runs took 83–107 seconds including audits (about 67–87 times real time). Across 547 town snapshots, all 18,000 building routes passed. No missing rebuilt gates/towers/buildings, bad invoices, lost original wall/tower geometry, negative stores, console errors or source drift. Completed work: 14 core enclosures, 58 added wards, 722 individual stone upgrades; 800 projects started in total.

Examples at 120 minutes: Salhurst seed 29 has five added enclosures and 124 stone upgrades, spending 865 wood, 887 stone and 194 gold. Its existing wards are ultimately wrapped in an outer palisade. Northorpe Abbey seed 73 has one core plus fourteen wards (eleven attached, three separate). Bramfield seed 11 has one core plus three wards. These are campaign outcomes, not extra proposals drawn by the viewer. The final data and reproducible native audit are stored locally; tools/wall-study shows 0/15/30/60/90/120-minute snapshots and uses the ordinary grown building models.

Full gate before the latest presentation-only integration passed 730 checks with zero failures. Independent numerical review passed; the actual Salhurst, Northorpe Abbey and Bramfield renderings and caption exports were visually reviewed. Save/load, interrupted construction, capture/resumption, read-only visits, map refresh and frozen defender sites have scripted regression coverage. This batch has not been played through a complete siege by hand. Housing/garrison resident accounting, levy policy and a larger starting Kingsbridge remain separate from this wall-growth change.




## Wall cleanup and separate economy study requested, 2026-12-02

The creator likes the organic settlements but reports small single-building wards, awkward parallel walls and inaccessible-looking pockets; Northorpe Abbey seed 73 at minutes 30 and 120 are the main examples. Their screenshot shows detached wards immediately beside the main curtain. They want these attached or combined while keeping useful defensive layers: “organic yes, but nonsensical no.” All city areas and wall sections must remain accessible. Free AI wall dismantling is approved for rightsizing and cleanup, not repeated teardown/rebuilding. Treat this as no demolition charge and no resource refund; reserve removal until a replacement enclosure is complete and safe. Preserve the keep's defensive layer and remove only genuinely redundant divisions or cramped double walls.

They also ask whether slow settlement/wall growth comes from affordability, economic planning or happiness, noting strong abbey growth and early market-town stalls. Package the original simulations' resources, happiness and growth graphs plus raw data for investigation in a separate chat. Do not change economy rules or add another price discount on this hypothesis. The existing approved prices stay unchanged.


Wall cleanup implemented and measured at d7caa75. Nearby wards must join the existing curtain and justify new perimeter by the buildings gained; every bounded district requires a real gate route and native movement access, including empty ground. A funded expansion can retire obsolete non-core wall/tower sections only after all its new construction is complete. No demolition fee or refund; no standalone cleanup loops or new cooldowns. Capture or damage invalidates the pending removal order. Targeted geometry/lifecycle checks cover exact invoices, unfinished protection, save/load, capture/damage, paid-site resumption and repeated completion.

Three fresh normal-resource campaigns (11/29/73, 120 minutes) took 67–91 seconds including audit. Across 545 town snapshots all 18,559 building routes passed, with no inaccessible completed districts, native reconstruction issues, invoice errors, unlogged wall removal, negative stores, console errors or source drift. Completed 16 cores, 58 wards and 799 stone sections. Seventeen expansions performed cleanup. Northorpe at 30 minutes uses three attached wards; at 120 it retains its keep circuit inside a larger enclosure, after retiring about 540 m of obsolete curtain at minute 94.4. Its 82 buildings include 81 enclosed, compared with 55 in the original run; changed campaigns also diverge in wars and growth, so this is not a controlled economy comparison.

Full gate: 733 checks passed, zero failures, 289 seconds; all standard pages loaded without console errors. The original/revised viewer and caption exports were checked visually for Northorpe at 30/120 minutes and revised Tunham at 120. Still not played through a complete siege by hand. The original economic data remains unchanged in a separate local archive with fourteen inspected charts, raw JSON, tidy fixed-cohort tables, source evidence and a handoff note. Effective happiness was not recorded and is explicitly left missing. No economy rules or additional wall discounts were changed.

Independent replay confirmed the 17 completed cleanups removed 256 obsolete sections, 41 towers and 23 old gates (1,728.234 m of wall). Surviving wall/tower invoices and geometry remained exact, enclosed ground and the inner keep curtain were preserved, and no later construction overlapped a retired stretch. A further Bramham expansion remains unfinished at minute 120 and has not removed its older curtain. Independent visual review passed the five archived original/revised Northorpe and revised Tunham views. Review also caught a viewer-only loading race; the old timeline and settlement controls now wait for the selected campaign data. The final quick gate passed in 72 seconds before that viewer-only guard and this documentation update.


## Growth follow-up and comparison notes, 2026-12-02

The creator approves the revised wall results and is moving on to overall settlement growth: “towns that already had walls ended up with less interesting layouts,” which is “probably okay but a note.” Keep that distinction in future comparisons rather than treating all starting settlements as equivalent. They also observed that “buildings looked leveled down,” including a keep apparently dropping a tier and returning at the next time slot. Track actual saved building/keep levels separately from inferred growth appearances, population changes and viewer reconstruction before drawing growth conclusions. No request to redesign the seeded walls or change growth balance in this note.

Confirmed from the original and revised frozen records: saved keep/development fields did not decrease across the sampled checkpoints, but viewer reconstruction calls grownLevels using the current civilian population. The inferred keep and ordinary building tiers can therefore fall when a draft, losses or other population changes cross the 30/60/100/150 thresholds; these inferred peaks are not retained in the abstract snapshots. Example: revised seed 11 Kingsbridge has 101.2 civilians at minute 60 and 94.2 at minute 90, with saved shown keep 3 and development 3 at both times, so reconstruction shows tier 4 then tier 3. This is a confirmed presentation/level-persistence concern, not evidence that the AI demolished a paid upgrade. The same shared reconstruction helper is used outside the study viewer, so investigate persistence in the shared place lifecycle rather than merely smoothing comparison images. No runtime fix or new balance change was made in this note-taking pass.


## Fix attained building tiers separately, 2026-12-02

The creator explicitly requests: “fix the downgrade, that's distinct from econ work.” Persist already-attained building and keep tiers through population drops, drafts, saves and town reconstruction. Keep the existing development thresholds and economy decisions unchanged. Historical comparison layouts must recover continuity from earlier observations only and must not alter the archived economic data.

Implemented at e7220d8. Attained ordinary-building tiers live on the existing buildings in the shared remembered layout; keep tiers are retained separately from raw population peaks and paid keep entitlements. Normal holding ticks record development before drafting, and the shared layout/map caches refresh when it changes. Saves, reopening, capture/ownership conversion and ongoing wall projects carry the remembered tiers. No development thresholds, construction prices, AI priorities, resource grants or economy balance were changed. A raw player population peak cannot silently buy a great keep.

The historical viewer carries missing tiers forward from earlier observations of the same surviving building or keep, displays the rendered keep tier, and explains that compatibility treatment. It does not infer from future checkpoints, restore removed buildings or alter the original campaign/economy records. Sedgeby seed 11 at 15/30 minutes and Kingsbridge at 60/90 were checked on screen; Kingsbridge remains tier 4 as civilians fall from 101 to 94.

Verification: four new invariant groups cover real drafts, unvisited holdings, save/load, visits, ownership transfers, unpaid keep peaks, paid wall continuity, map invalidation and historical provenance. Independent numeric review also checked player transfer/return, special buildings and newly replaced buildings. Full gate passed 739 checks with zero failures in 311 seconds; all standard pages loaded without console errors. A fresh normal-resource seed 11 campaign reached 120 minutes: 182 town snapshots, 4,856 surviving-building comparisons and 50 falling-population transitions, with zero tier regressions, consistency failures or console errors. Ordinary rejected wall candidates remain logged. The complete siege flow was not replayed by hand for this persistence fix. Older saves can retain recorded tiers, but cannot recover a past peak that was never recorded anywhere.

Independent visual review passed all four saved native views: surviving Sedgeby buildings retain their developed appearance, and Kingsbridge keeps the same tier-4 stone courtyard keep and surrounding geometry. The primary browser pass operated both timelines and reported no console errors. The separate reviewer's interactive browser pass was blocked before navigation by a stalled app-selection tool; its independent numerical checks and review of all four saved views passed.

## Settlement growth in stages, 2 December 2026
The creator: “once they have filled their land allowance just give them more”; “they can keep expanding, but in stages. like fill up at first, then expand out.” They rejected the existing clearing charge: “why are they paying for expansion? i dont do that as the player?”
Also: “resource gathering buildings should go whereever they are needed and other buildings should follow that logic of fill spaces then expand.” Preserve the early town generation. Investigate scattered ore, mine siting and smelting bottlenecks separately.
Implemented in this isolated checkout: full steward settlements unlock the next stage for free, with no final multiple of the starting allowance. Normal building, labour, food and housing costs still apply. The local economy study tests this independently from the experimental production package. The played build is not updated by this work.


## Industrial targets, sharing and selective mobilization, 2 December 2026
The creator: “fix conflicts between prod targets adn costs”; “we will need the ai to share resources between its towns.” They objected to a town-wide 20 iron stopping target and described building several smelters to process surplus ore. Approved: targets that can fund real projects, iron reserves that scale with industry, and resource deliveries between a faction's own towns using real carts. Smelter decisions should follow actual downstream demand and ore supply.
The creator also clarified that preparing an attack does not mean mobilizing an entire faction: against 50 troops on the northern border, draw a sufficient 100–150 locally rather than all 500 potential troops. This is an example of context, not a fixed headcount rule. Inspect target strength, walls, relief and local defensive needs; keep uninvolved towns working.

Verification: the free-stage and industrial/shipping rules are implemented here with native checks. Full gate passed 750 checks, zero failures, in 336 seconds; standard pages, battles and campaign smoke passed. Independent real-rule tests passed 24 industrial cases and 56 production/lab parity checks, including project affordability, protected savings, smelter/fuel choices, cargo conservation, real arrivals and captured destinations. Three paired four-hour lab campaigns produced 215–301 plate (baseline zero), with mean original-town buildings +46.5% and civilians +1.0%. These are campaign comparisons with changed war outcomes, not a played battle-balance verdict. Checked by tests only; the played build is unchanged.

The lab-only selective-mobilization prototype passed 23 independent checks. A 50-spearman target drew 105 nearby spearmen from a faction with 480 standing troops, with no remote contribution or repeated over-call. Three-seed longer campaigns are separate study data. Special coalition/trial mustering and native anti-raid relief remain outside that prototype. Physical late-town extent and gatherer reach are still open: a 422-building stress layout placed every building but left 10 mineral gatherers without a usable deposit.


## Demand-led lance production, 2026-12-02

Creator: "lances should only be made if they will be given to a knight or another unit who will use it. so lances shouldnt go meaningully above projected number of knights."

Keep the recommended growth and local-force package. Tie lance manufacture to feasible training orders, count stores and deliveries, and avoid a second outfit for troops whose training already consumed it. This is being tested in the isolated economy lab; the played build remains unchanged.

### Economy sensitivity audit — 2026-12-02: temporary ban can become permanent training
Creator asked to "look for problems i have not found" while testing population, food protection, retention and advanced equipment.

Confirmed by eight isolated real-rule fixtures in both the frozen native game and the final economy-lab policy: AI hall training accepts temporary called-ban units, pays the normal fee and outfit, then creates permanent elites without their service term or home/source fields. Six temporary men became six permanent men-at-arms for 360 gold and real kit; they survived the old service deadline, while town civilians stayed 100. Fresh militia qualify under the native wealthy stage-one rule; experienced armed ban qualify earlier. The player hall uses returned civilian veterans instead, and arriving called-ban units do not create villager records.

Open, not fixed in the 96-combination sensitivity study: keep temporary service and permanent training distinct, subject to the creator's intended ban rules. Every cell retains the same native eligibility rule. Combined civilian/military counts are status totals, not proof of demographic conservation. Evidence: hearth-economy-lab/analysis/qc-native-ban-training-results.json. No played build or real save changed.

### Economy sensitivity audit — 2026-12-02: downstream capacity and unused crossbows

Further open progression limits found in the frozen lab, not changed during the sensitivity grid:

- Armourers are added when missing from a developed military town with a hall, but the repeated military growth list adds mines, smelters, carpenters, weaponsmiths and woodcutters—not additional armourers. In the final-policy normal-winter four-hour controls (seeds11/29/73), rival-held armourer counts stayed6→6,7→7,8→8 between minutes120 and240 while smelters grew53→105,82→133,67→111. More population and iron therefore need not expand plate-making capacity. Test demand-led downstream workshop expansion separately, with real workers and costs.
- The enabled advanced hall recipes manufactured mean1,886.3 crossbows by four hours, with mean1,886.3 still in stores and only0.67 issued to fit domestic troops. The ordinary native recruiting/ban loops do not select this equipment reliably. Match advanced weapon production to actual intended users; do not count unused stores as military progression. These totals are all rival factions per seed, averaged equally over the three worlds.
- The high-retention experiment has a housing interaction: houses are normally requested near65% occupancy, while70/80% field retention and65/75% guard retention can move the draft floor upward before ordinary recruitment catches up. Housing pauses, genuine local pressure, existing troops, hiring and countryside ban still provide troops. The selective policy does not use the older unpressed short-muster deep-draft fallback. Nine real-rule fixtures confirm reachable conditions, not their prevalence in the unfinished full grid.

Evidence is retained in hearth-economy-lab/analysis/qc-diagnostics-results.json and qc-retention-housing-results.json, with per-run files8caeea7efba4c31b,d1ea0f3a9116cf74,4900a159db3a3af1. Final lab engine0d72ebdae2ee31bc895fb5d062387200326089957734f681a196d8c9bcf601af. No runtime policy, played build or campaign save changed in this documentation pass.


## Efficient equipment allocation — 2026-12-02
Creator: “you give your best troops the best armor, but you always give everyone the best armot you can”; “if you have 30 knights and 30 levies but 40 plate armor you shluldnt just leave 10 on the racks”; “you can take armor from levies and give to better troops”; “everyone should have the same rule that just prioritizes equipping elite troops and views equipment totals at full level, not just elites”.
Also: “crossbows are resources that could be used elsewhere”; “im okay with factions having focuses but they shouldn't be purposefully inefficient”; “we so also have to fix allocations ... test changes just on this smaller set”.

Authorized experimental batch: replace faction armour exclusions with shared elite-first, best-remaining allocation; refit existing at-home troops and ban, preserve real kit and people, count faction-wide stores/issued/training/transit once, and align ordinary recruitment and production with existing faction troop preferences. Test the selected 35% retention / 2 meals / comfort / corrected farms package on seeds 11, 29, 73 for the first two hours. New isolated allocation lab; frozen v8 study and played build remain untouched. No new arbitrary troop caps, free equipment or remote instant refits.


## Selected economy and equipment playtest package — 2026-12-02

Creator: “okay let's see if we can fix the obvious issues then we will implement then i will test”.

Integrate the selected 35% civilian retention, two protected meals, building-comfort growth and corrected starting farms, alongside the previously approved free staged land, scaled reserves/smelting, real material carts, objective-sized local forces and demand-led lances. Use shared elite-first, best-remaining equipment for every ordinary rival; local troops can be split into correctly accounted outfits. Existing elites take priority, and others use the remaining armour. Distant kit travels by real carts, with usable interim armour retained during delivery. Marching troops and wounded are not stripped remotely.

Keep existing faction troop preferences while recruiting and refitting from actual stores. Production counts the whole force, paid training, uncalled ban, projected recruitable civilians and deliveries once. Lances remain limited to feasible native knight-training orders. Temporary ban service cannot turn into permanent elites through training. Native ban enrolment still requires ten genuinely spare body-armour pieces after existing troops are equipped; mixed tiers are allowed. Training reuses real local candidate kit. There are no new free goods, people or production-rate bonuses.

Release integration also fixes coalition musters waiting for surplus men deliberately left at home, ensures a real leader contribution, and releases equipment-export reservations after ownership/safety changes. Non-rival material requests bypass rival equipment claims.

The isolated comparison covers four packages on seeds 11/29/73, normal fallow winters, 120 minutes, 61 observations each. Baseline observations reproduce the previously selected frozen study exactly. All twelve campaigns have zero rule errors, console errors and unplaced buildings. Final integration is against the newer native checkout; these balance curves are not claimed to be bit-for-bit reruns of that newer build.

The full equipment package is a playtest candidate, not a demonstrated growth win. At minute 120 the three-world mean changes from 287 to399 fit domestic troops wearing body armour; unused crossbows749 to51; issued crossbows0 to36; issued horses23 to72. Current-rival civilian population falls2956 to2001, and knights21 to6. Endpoint combat power rises6.1%, but mean power during minutes60–120 falls5.5%. Fit domestic equipment excludes uncalled ban, wounded, training and hired kit, which the dashboard exposes separately.

All seeds still gain civilians in both final windows. Across the same original thirty towns, mean net civilian growth during minutes90–120 is11.44/minute versus26.92 in the control. Immigration is nearly unchanged; more drafts and fewer returns account for most of the civilian difference. Watch demobilization/returns and elite progression during the creator's playthrough before considering straight AI bonuses. Market purchases and mercenaries retain real prices; recorded manufacturing excludes purchases.


Validation for local playtest: independent native consistency suite751 passed/0 failed;17 focused equipment fixture groups and two coalition edge cases passed; standard gate passed battles, determinism, short campaign and all seven page loads. Two additional integrated120-minute campaigns passed (seed11 mild winter, seed29 normal fallow winter), without page errors or a stalled clock. Checked by automated tests only; campaign feel and the revised army mix await the creator's playthrough. The saved comparison dashboard was checked on screen separately.


## Population and military progression follow-up — 2026-12-02
Creator: “the whole point of the econ loop is that it feeds into war loop which allows you to grow your econ”; “if a country can sustain a field army and still grow, that's fine”; “how does it affect total population is more interesting to me than the breakdown specifically”.
Follow-up: “are you telling me total pops decreased by 1000? i thought all the changes we made we mostly to reduce waste how did population collapse that much?”

Use tracked resident population (civilians + domestic regular military + paid trainees, including wounded and deployed siege crews) alongside professionals. Countryside ban and hired people are separate; idle yard crews are missing from the frozen observations, so this is not a closed census. Current-faction totals include conquest. At120m control3854.66, allocation bundle3135.18, allocation+recruitment2981.98, full2844.22. The full package therefore has1010.44 fewer tracked residents, a26.2% relative deficit, despite growing from842.67. Extra soldiers do not explain it as a simple civilian/military transfer.

Professionals (knights, men-at-arms, serjeants, yeomen) total145.33 control versus155.33 full; hall elites127.33→103, barracks-trained18→52.33. Full professionals at30/60/90/120m:9/73.33/98.67/155.33. Knights20.67→6.33. Small three-world endpoint gains are not proof of generally stronger armies.

Same-original-town cumulative flow means: arrivals5523.73→5537.57, drafts5949.33→6210, returns4736→3983. These record repeated movements, not unique people or casualties. The troop-allocation bundle also changes training locality, ban eligibility and real-kit competition; it is not a pure equipment-redistribution control. Stopping temporary ban becoming permanent trained troops removes an old source of potentially inflated population. Its quantitative contribution has not been isolated. Changed attrition, departures, ownership and unrecorded transitions remain possible contributors. Do not attribute the deficit entirely to longer military service or call it an established acceptable tradeoff. The local full-package playtest build is5bb44e0; the relative population deficit remains unresolved balance work.


## Single matched ban-only comparison — 2026-12-02
Creator requested “under 5 minutes” and “i dont need to see another 100 sims”. One additional seed11 campaign,120 minutes,normal fallow winter,completed in66.97 seconds with zero rule/console/placement errors. Initial observations match the old seed11 exactly. Only the existing training-candidate ban exclusion was enabled unconditionally; old allocation, recruitment, production and training-locality settings stayed unchanged. No played build or dashboard-server policy changed.

Tracked population: old4183.81; old package plus ban fix3421.61; full package2962.77. Changing only the ban rule produces762.20 of the1221.04 original difference (62.4%) in this world; full package remains458.83 (13.4%) below the corrected control. This is the net effect of the rule and subsequent recruitment/war divergence, not a count of762 ban soldiers converted or saved.

At120m, old/ban-only/full respectively: professionals200/212/148; knights26/6/3; fit domestic armoured336/518/444. Therefore previous campaign armour gains cannot all be credited to shared allocation: correcting ban eligibility alone changes armour deployment substantially. Focused allocation fixtures still prove the requested best-remaining gear rule. One seed does not establish a general winner. The population comparison remains a balance investigation, now with a cleaner control. Evidence: allocation-lab/results/c7bf0e0ee818c290.json and analysis/ban-only-one-run-comparison.json.


## Local training, simultaneous recruitment and useful equipment reserves — 2026-12-02
Creator: “wdym training being local is a substantial restriction? isnt that how it always works. training and new recruitment shouldnt be mutually exclusive. i think armor could keep getting produced maybe unlike weapons. like you know what i mean, like i dont want to produce 2000 unused crossbows, but a surplus isnt horrible.”

Local training is the correct rule; the old cross-town candidate shortcut was not a design requirement. Training and recruitment may proceed in the same economy tick when actual candidates, civilians, kit and money allow. Existing professional-training reservations protect only their committed batch; unrelated equipment remains available. Armour demand covers upgrades for the entire force and recruitable population, not just elites. A weapon surplus for potential recruits is useful; unbounded manufacture for nonexistent users is not. Keep the approved leather reserve and demand-led lance orders.

Implemented follow-up: retain local recipe inputs for plate manufacture even when the faction's existing mail is already worn elsewhere; do not treat issued mail as accessible workshop input. Ordinary rearming must respect the same real training-kit reservations as fresh recruitment. No extra reserve percentage, resource grant or production bonus is introduced. Dedicated candidate marches to training towns remain unimplemented; do not describe locality alone as a measured cause of the campaign population gap.

Validation: 21 focused native equipment groups and four independent input/reservation cases pass. The old-code negative control fails exactly the three repaired cases: mail inputs exhausted by worn/distant inventory, ordinary refits consuming reserved knight horses, and temporary ban becoming permanent when allocation is disabled. Simultaneous training/recruitment and useful crossbow reserves already worked: one town starts six local men-at-arms trainees and drafts six replacements in the same tick, with conserved kit and the normal fee. Long production steps preserve order/export mail and pay real iron/leather. The standard gate passes in67 seconds, including battles, deterministic replay, a short campaign and all seven page loads. No new long campaign comparison was run. Checked by automated tests only; the earlier cached comparison curves remain evidence for the previous package.

Independent full native validation: 750 passed and one old-save fixture failed to fetch a dynamically imported module, with no console errors. A fresh-browser retry of that exact fixture and its associated checks passed26/26 with zero console errors in15.7 seconds. This is not recorded as a clean751 single run. Evidence is retained in allocation-lab/analysis/qc-native-reserve-followup-{positive,negative,full-checks,retry}-results.json. No demonstrated follow-up blocker remains; feel, dedicated training-candidate logistics and long-term campaign effects still await playtesting or a separate measured comparison.

## Village chapel, 2 December 2026

“Can we get a new chapel model?” The stone parish chapel has three models. In a practice village, both paid upgrades changed the standing building and its campaign miniature. All three fit the original plot and can be compared in the settlement yard.

## Cathedral, 3 December 2026

“new cathedral as well” and “but first put that in the game.” The village chapel is in the local game.

The cathedral now has a cruciform nave, stone-sided choir, twin bell towers and a rose window. Existing cathedrals use it when a campaign loads. In the Wyrdstone test campaign, Ashford showed the new geometry in town and in its map miniature. Independent review checked the front, sides, rear and village placement. The settlement yard compares it with the level-three chapel at the same scale.

## Supply runs, 3 December 2026

“I mistakenly sent a shipment to the wrong town and I cant stop it.” Recall the wagon where it is and carry the current load and its passengers back to the sending town.
