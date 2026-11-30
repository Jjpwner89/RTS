# Known issues and open work

One list, ranked. It replaces the builders' and testers' reports (archived 2026-11-30). Add a line when you find something; delete a line when it is fixed. **Feature freeze (creator, 2026-11-30): nothing new is built; the work is finishing what exists.** See `ONE_PAGE.md`.

## Agreed with the creator on 2026-11-30, to build (allowed inside the freeze)

**A. The court, tidied, and a stick.** The creator's rule: no two ways of doing the same thing, but real freedom in what you can do.
- **One gift.** "Send a gift should just be one": the gift to a house and the gift to a person become one action. (The first-contact envoy is an event, not an action; left as it is until the creator says.)
- **One idea for a child at your court: the ward.** Hostages and wards are merged; a hostage is a ward a beaten house is made to give. Same lock on war, same way out.
- **A stick for a vassal who is turning** (today every option is a kindness, and then open war): **demand a ward from a vassal** (his child at your court holds him), and **take back a grant**, only from a vassal you hold prisoner (the place returns to you; your other vassals think the less of you). No plot system: the creator named Crusader Kings' plots (kill, imprison, take land, accuse) and said "you don't need" them.
- **Other lords' friendships and rivalries** stay in the game and can be looked up on their cards, but never appear in the player's log.
- Backing one lord against another in their private quarrels stays as it is, and the first-contact envoy stays as it is (creator, 2026-11-30).

**B. Cut the leftover test settings** ("definitely cut"): the combat presets other than the one in use (TUNING.F), the march presets other than the one in use (MARCH.C), and the stand-alone practice village page (`town.html`) if nothing else needs it. Keep the checks honest: remove or rewrite the ones that only compared presets.

**C. Feature quests** (the creator: "go into a custom scenario with a quest, essentially the same way you do the goals early on to play out that feature"). Each is a button on the front page that opens a prepared save (`src/world/testsaves.js`) with a short chain of goals shown in the Goals panel; the player does every step. Not staged moments with one button to press.
1. **Win round your vassals.** A duke with three or four vassals; one dislikes you and holds lands that would split the realm if he rose. Gold and food for a feast, an open council seat, and the stick from A. Goal: every vassal on good terms.
2. **From stone to sorcerer.** Rich, lands won, a lode of wyrdstone not yet dug. Goals: dig the lode, build the Academy, train a mage, school a sorcerer, teach a spell, take them into a fight.
3. **From levies to knights.** A count with veterans and iron but no armoury. Goals: make mail, drill serjeants, build the knights' hall, raise men-at-arms, raise the first knights, ride them at an outlaw camp.
4. **An heir and a match.** An old lord. Goals: find the heir a marriage, foster a ward, come through the succession with the vassals still loyal.
5. **Break the north.** A king with mages. Goals: hold the Gate through one wave, take a jarl's hall, storm the Winter Throne.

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

**E. A small plot system (creator, 2026-11-30: "I like the two plots option... one plot at a time"; "we can build lightweight things").** Two plots only, for what cannot be done openly: **accuse a lord so he can be imprisoned**, and **have a lord killed**. One plot at a time, with a clock the player sees, a chance that depends on your lord and theirs, and a real price if it is found out (every lord thinks less of you; the target may rise). The houses may plot too, rarely, and the player hears of it when one is found. **Taking back a grant is allowed only from a vassal you hold prisoner** (the creator: "maybe that you can only do that if you've imprisoned somebody"), so item A's "take back a grant" changes to that.

## Not started, and the main work left

1. **The interface.** Flat, not clean, unclear where to look. Target: Crusader Kings 3 for the campaign screen, Total War (Rome, Shogun 2) for battles. Mock up each screen for the creator before building it.
2. **Ceremony.** A new capability the first time (first armed men, leather, veterans, men-at-arms, knights, a mage), a place lost, a place retaken, a rank gained: each passes in a line of text. Each needs to be seen, heard and marked.
3. **The houses keeping pace.** The core loop stalls if threats do not grow. Not measured. Lay the houses' strength, minute by minute, against the creator's own run log after their next playthrough, then set a curve to hit and check each build against it with `tools/headless` and `tools/housesim`.
4. **A goal for the first weapons.** The early goals should tell the player to arm ten spearmen before the second outlaw band (creator, 2026-11-30).

## Built today, not yet played by a person

5. The opening with nobody under arms (25 villagers, first band 6 or 7, second of about 13 at 16 to 18 minutes). The economy with 25 hands instead of 32 is not measured: the creator's next run log will show it.
6. The household guard: raised only at the seat, armed from the racks in the armour picked, refits like a levy. The keep's new buttons have not been clicked on screen.
7. Hired companies march from where they wait. One lost 12 of 37 men on a 12-minute road; cause not looked into. No check covers the march.

## Odd results, cause unknown

8. **A left/right quirk in battles.** With like facing like, the army whose archers stand on its own left wing wins 17 or 18 of 20 against the same army with them on the right (`tools/headless`).
9. Auto-resolve of a storm with ladders alone still reads optimistic (76% on the card, 0 of 3 fought).
10. Whether walled places change hands more often between houses since the storm sum was made one rule: not measured.

## Magic

11. Wall of flame kills 43 of 60 fresh spearmen who cross it; probably too much (`FLAME.sear`).
12. A Fireball takes 20 of a frost giant's 340; the spell Storm kills one in a single cast.
13. Left alone, mages cast Earthquake in about one long fight in three; a wizard who knows Firebolt never casts Fireball on his own.
14. A Boulder now wrecks a siege engine in one hit; the effect on sieges is not checked.
15. Five sorcerers rout 230 men in 12 seconds for one man lost. The creator is to judge with the strength dial.
16. Fourteen spells and six keys. A spell clicked out of reach walks the mage toward the enemy's bows before he stops.
17. Per-spell strengths in the practice ground are forgotten on reload.

## Small

18. The Magic test world's Academy reads "8 of 5" mages and trains nobody.
19. "held by the norrhold host" in lower case on the attack card.
20. The run log does not count men mid-fight (a fix was written and never pushed).
21. The stand-alone practice village (`town.html`) still starts with a retinue; campaigns do not.
22. Common-born people (captains, mages, sellswords) show initials, not pictures; lords and their families have portraits.

## Waiting on the creator

23. Confirm two earlier rulings: what a vassal holds of your house passes to the heir; every lock that holds a house off war has an open way out.
24. The Conclave: round lodge or hall. Whether shamans lose Dread. Whether a friendly mage's own cast may burn your men (recommended: no).
25. The name of the game (the creator does not like the working name).
