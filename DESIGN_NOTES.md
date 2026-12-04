# RTS design notes

**2 December 2026, practice proposals.** The creator wants cavalry to hurt enemies as it passes on a ground order and the village economy to ask “is this guy better off as a soldier or a worker.” “I don’t want to decide who to muster based on jobs.” The barracks chooses the people and jobs stay fluid. Personal histories are a record of what happened. Try household weapons from real stocks alongside these single-session histories.

The one home for this game's goals, decisions and open questions. Working title: none yet.

## What the creator wants

- Favourites: **Total War** first, then **Crusader Kings** and **Stellaris**. Closest in feel: **Stronghold / Stronghold Crusader** and **Manor Lords**, where you build and fight in one place.
- Real time preferred.
- The feeling of **building up gradually, reaching scale, then playing with that scale**.
- **Every stage keeps its own challenge**, and combat stays engaging all the way up.
- Battles use **regiments of many soldiers** that you move as blocks.
- On 2 December 2026 the creator picked Shogun 2 for responsiveness. On an open-field march to the side or on the diagonal, the men step toward the destination together and form the new line along the way. A direct about-face still turns each soldier where he stands.
- **Routing units run home**; they don't leave the board.

## Decisions (2026-11-18)

| Topic | Decision |
|---|---|
| Setting | **Medieval**, original. Breachline's world may follow later as a spin-off, the way Total War went to Warhammer. |
| Structure | A **world map** of **points of interest (POIs)**: villages, castles, mines, fords, battlefields. Zoom into any POI to a real-time local map where you **build and fight in one place**. |
| POIs | **All POIs are equal.** Bring an army to any POI and either build there or march in and fight. |
| Who you are | A **faction**, not a dynasty of characters. |
| Length | A **long campaign** with saves. |
| Players | **Single player first.** |
| Look | **3D for now** (three.js); not final. |
| Routs | Broken units **run to the nearest friendly keep or camp and regroup**. Built into the battle test. |
| Soldiers | **Levies are your villagers.** Losses cost workers, and survivors go back to work when disbanded. |
| Unwatched POIs | Run on their own at abstract rates and switch to the full simulation when you zoom in. |
| Building placement | **Free-form**, as in Age of Empires: put a building anywhere sensible, near the resource it uses. |
| Economy | **Simple, but with a few layers** from raw input to finished goods (see below). |
| World map | **Real time with pause.** |
| Reference | *Medieval Kingdom Wars* (grand strategy with castle building and real-time battles) is the closest existing game. |
| Soldiers' look | **Quaternius modular people** with refitted knight helmets and shoulder pads, Quaternius weapons and fitted body armour. **Armour levels** (`armour: 'none' | 'leather' | 'mail' | 'plate'`, `shield: false` for none): spearmen, swordsmen, archers, crossbowmen and both horse are baked as a body with weapons plus a piece per level and a shield, put together by models.js `unitLook`. None is the team tunic and surcoat, bare-headed; leather a brown jerkin with an open-faced leather nasal cap, kettle helm or kettle with nose guard (creator, 2026-12-01); mail a dark mail shirt and an iron kettle hat (the type's own helm for horse); plate bright steel to the wrists with the plate helm and shoulder pads. Archers, yeomen and crossbowmen wear the three brown helmet variations with leather armour (“they should wear that if they have leather”, 2026-12-01). With no body armour, mail or plate they wear the swordsman’s open steel kettle. The creator chose “the kettle helm” and “Include crossbowmen” on 2026-12-01. Yeomen add a house-coloured mantle and a cape hanging behind the hips. Swords and fighting axes turn a quarter turn around the grip so their cutting edges face forward. Without armour given, each keeps its usual look: plate for spears and swords, mail for crossbows and heavy horse, leather for archers and light horse. Icons: `armour-none`, `armour-leather`, `armour-mail`, `armour-plate`, `no-shield`. Teams show on a surcoat over the armour, painted shields and archers' hoods. A lord in the field (`unit.lord`, and `unit.lady` for a woman) rides bare-headed under a gold coronet, in bright plate and a long dark house cloak on a caparisoned horse, with a bannerman in a kettle hat carrying the house banner beside them. Kettle hats, great helms and padded coats are made too (bake.js `TRIAL`) but no soldier wears them yet. Riders sit up on the horse's back (found by a ray, not the nearest vertex) with a cloth draped over it. Norrhold's host: axemen in mail under a pale fur mantle with long axes, javelin men in a felt hood and fur with a bundle of javelins on the back, and war dogs: the Quaternius wolf, mastiff-sized (0.75 m at the shoulder), under a team cloth. On the world map an army shows its own troops, about one figure for every ten men (at most 48): foot in front, bowmen behind, horse on the right flank, dogs ahead and engines at the rear, with its lord riding at its head. A rival army shows only as much as your eyes reach: far off a dark knot of men, nearer a block the right size in its colours, close up its own troops (`a.know`). The **Muster** page (muster.html) parades every kind of soldier round a field with marching bob, sway and fluttering banners, to look over on a turning plinth or follow on the march. |
| Buildings' look | **Quaternius Ultimate Fantasy RTS.** The town-centre models read as town squares, not keeps, so they're out. A village **keep is a lord's hall that grows** in five levels (30, 60, 100 and 150 people, or a level the town sets): timber tower-house, stone-and-timber hall, great hall between stone towers, stone castle, fortress. The smallest palisaded Wonder fort is the **fort** for forts and army camps. The Wonder models are a separate castle line (wood fort → wood castle → stone castle → fortress); a lord's seat shows the one for its level. Each kind of place on the world map has its own look, and Kingsbridge is a walled city. The north's mountain gate is a walled castle with the host camped outside; war camps are stake stockades full of tents. The old wall runs across the north of the map, whole in Part 1 and broken where the war camps' roads cross in Part 2. A place you run as a real village shows that village in miniature: its keep, and its buildings where they stand. Houses pick one of three styles at random: a closed timber hut at level I, tiled houses at II and III (the pack's open-frame huts read as building sites, so they aren't used). Wooden walls are a rough palisade of uneven stakes. Workshops mix in the Quaternius Medieval Village Pack (sawmill, blacksmith), which can later serve as upgrades of the RTS buildings. Building list can change to fit good models, as long as gathering and the layered production chains stay. |
| Map look | Chosen 2026-11-19 from the "Battlefield Looks" page: all five treatments, in `src/scenery.js`. **Painted ground**: grass patches, bare earth, rock ledges and drifting cloud shadows in the ground shader; the river ripples and glints. **Ground cover**: swaying grass in clumps, wildflowers, stones and bushes, drawn only within about 270 of the camera and cleared from under buildings (about 1.5 ms a frame with 130 regiments). **Mixed woods**: broadleaf, pine and birch drawn in code (Quaternius nature models are a possible upgrade). **Lived-in land**: tracks from each keep, strip fields round keeps on battlefields, village roads, trampled ground. **Light and air**: a low warm sun from the side, film-style tone mapping, a sky gradient and a soft vignette. The war-table look (parchment and contour lines) was shown but not built; it could become the far-zoom view. |
| Interface look | Chosen 2026-11-19 from the "Interface Looks" page: **parchment and ink**, the art brief's own direction, in `src/skin.css` loaded after `style.css` on the world, battle and village pages. Parchment panels with a thin bronze rim, dark ink text and rust-red headings in IM Fell English SC, body text in Alegreya Sans; a dark leather top bar; parchment ribbon buttons; house-blue cloth for whatever is picked. Textures are code (an SVG grain plus gradients) until the painted UI kit replaces `--grain` and the gradients. Regiment cards put the name across the top so full names fit. The Muster keeps its own dark styling for now. Leather and gilt, and house cloth, were the other two options. |

## How it plays (draft)

### Two layers, one game

1. **World map (real time with pause).** Armies march between POIs, and you see territory, roads, supply and rival factions. Everything keeps moving while you are zoomed into one place.
2. **POI map (real time).** A local map in the style of Stronghold or Manor Lords: a keep, fields, workshops and walls, and the battles fought there. Zoom in and out freely; there are no separate battle screens.

### Build and fight in the same place

- **Economy at each POI:** production chains (wood, stone, food, iron → weapons → troops) with organic growth in the style of Manor Lords.
- **Soldiers come from your people** (Manor Lords): levies are villagers, so losses cost workers. Routers who make it home go back to work. Professional retinues and mercenaries cost money, not people.
- **Castles and sieges** are the decisive fights: walls, gates, towers, ladders and rams.
- **Camps:** an army can set up a fortified camp at any POI, and that becomes its home to rout to. Building it up turns it into a new holding.

### The climb

The faction grows from a single holding to a realm on the world map. Each stage widens what you hold and brings a new kind of pressure:

| Stage | Holds | Main pressure | New at this stage |
|---|---|---|---|
| Lord | 1 POI, a retinue | Bandits, a rival lord next door | Building the first village and keep |
| Baron / Count | A few POIs | Neighbouring lords, raids on outlying POIs | Several holdings, roads, a field army |
| Duke / King | A region | Rival realms, sieges, unrest | Several armies, specialised POIs |
| Emperor | Many regions | Rebellions, coalitions, an endgame crisis | Running holdings you rarely visit |

**Scale stays playable** because POIs you are not watching run on their own: they produce at abstract rates, and their fights resolve automatically unless you zoom in and take command. You can always drop into any POI and play it by hand.

## Production chains (draft)

Every finished good takes two or three steps, with one or two inputs at each step. That gives enough layers to plan around without becoming a spreadsheet.

| Goods | Made at | From |
|---|---|---|
| Wood | Woodcutter (near trees) | trees |
| Stone | Quarry (near rock) | rock outcrops |
| Iron ore | Mine (near a deposit) | ore deposits |
| Food, feathers | Hunter (near woods) | game |
| Food | Farm | fields |
| Flax | Flax field | fields |
| Planks | Carpenter | wood |
| Shields | Carpenter | planks |
| String | Ropemaker | flax |
| Iron | Smelter | ore + wood |
| Bows | Bowyer | planks + string |
| Arrows | Bowyer | planks + feathers |
| Spears | Weaponsmith | iron + planks |
| Swords | Weaponsmith | iron |

**Raising troops.** Each soldier is one villager plus a kit: spearman = spear + shield; archer = bow + arrows; swordsman = sword + shield. Since 2026-11-28 it is issued from the barracks racks or straight from the stores (see "The economy batch"). Disbanding returns the survivors' kit to the nearest barracks.

Later: leather and armour (hunter hides → tanner → armourer), horses (stable) for cavalry, bread (farm → mill → bakery), siege engines.

## Technology

- **Browser game, plain JavaScript, no build step.** It runs anywhere and is easy to share.
- **three.js (WebGL) for 3D.** Soldiers are instanced: the battle test runs 4,700 soldiers with about 4.6 ms of simulation a tick.
- **Models:** baked from free CC0 Quaternius packs into `assets/models.glb` (3.7 MB); the shapes built in code remain as a fallback if it fails to load. Each soldier has a light version of about 1,500 triangles (full ones are 11,000 to 17,500), and only soldiers near the camera are drawn in full; that ran 1,000 soldiers in about 13 ms a frame and 4,000 in about 19 ms on the creator's Mac. How they are made, and how to rebuild them, is in [tools/models/README.md](tools/models/README.md).
- **2D art from Codex:** faction heraldry, event pictures, the world-map style and UI.
- **The big technical question:** how to simulate POIs nobody is watching. They need to run cheaply and abstractly, then turn into the full simulation when you zoom in.

## Built so far

`index.html` is a menu that leads to every prototype.

**Campaign** (`world.html`), 2026-11-18, the first playtest of the world map:
- Four places joined by roads. Your seat, Ashford, is in the south and House Varn's seat, Blackmoor, in the north. Between them are two free villages, Hollin and Stowe, each defended by about 40 militia and bowmen.
- Real time with pause on the map too. Click to select, right-click a place to march there, and double-click one of your villages to go into it. **M** returns to the map.
- Your villages are the full village game and keep running while you are away. Muster the garrison from the map, or select regiments in a village and press *March out*. An army that marches into one of your villages joins its garrison, and levies become that village's villagers.
- Attacking a place, or meeting an enemy army, asks you to fight it out (a field battle with your army and theirs; defenders of a place hold near its keep) or auto-resolve (a one-sided fight settles itself: Late-game fixes, 2026-11-28). Losers fall back to their nearest holding. A captured free village keeps its people and a few buildings.
- House Varn is abstract for now: a garrison at Blackmoor that grows over time, faster for each village it holds. It sends one expedition at a time. It takes the free villages first, leaves yours alone for six minutes, then raids or assaults whichever of your villages is weakest. Attacks on your villages happen inside the village, coming in by the road from the attacker's side. If you are away, the garrison fights on its own. If a keep falls, the village goes to Varn and your survivors run home.
- Take Blackmoor to win; lose every village and army to lose.
- The timed bandit raids are gone from the campaign; they stay in the standalone village as practice.

**The realm** (Realm workstream), 2026-11-19. The four-place campaign above has grown into the full map:
- A generated realm of about 30 places of six kinds, five named houses with traits and taunts, bandit camps, fog of war, and Kingsbridge, the empty royal city. Rival houses hold real villages, raid, skirmish and send siege hosts. Diplomacy covers truces, gifts, tribute, alliances, marriage and vassals; the crown is won house by house ("The crown costs deeds", below).
- **Storming a place happens in the place itself**: the place as its numbers say, laid out as below. Beat or rout every defender to take it; select any of their buildings to burn it. Its people are about the place and run for the keep when your men come near.
- **One layout per place** (2026-11-21, [src/world/places.js](src/world/places.js)): a place you don't run is laid out from its numbers (holdings.js eco) by one generator, and that layout is what you storm, take, look round, get back from a vassal and see in miniature on the world map. Towns: the keep, a square with well, market and chapel (an abbey's church on its cloister court, a market town's square biggest), streets and lanes off the roads with houses fronting them, workshops among them, tanner and smelter at the edge, gatherers at their trees, rock and ore, fields in a ring outside. Walls follow the built-up edge and the rise of the ground, with a gate on every road and towers at corners and along long runs. Castles: a curtain round a stone keep and its bailey (barracks, stables, smithy, store, well), the village outside as a burgh along the road to the gate (a small market place a little out from the gate, the street lined both sides, fields beside it); a lord's seat is a castle inside a walled town; Kingsbridge a walled city. Every building in the tally is placed; one that can't be is said so in the village and the console, never dropped. The first time you see a place up close its layout becomes its own (p.mem, the layout rule); after that it only grows. A place's yards and lanes are cleared of trees. Places remembered under the old rule are laid out anew once when a save loads (creator, 2026-11-21): owner, numbers, building levels, keep and damage carry over, and walls a player built stand as they were with the streets inside them; what can't carry over is said in the console and the log. A place's numbers' walls always match the walls that stand. `checks()` runs the layout invariants. **No free wall** (creator, 2026-11-22): a place of the player's is walled only by what is really built there. `walledPlace(p)` for an owner-0 place counts the wall pieces standing in their town (a piece still a site doesn't count) or, for a held place with no town, those it remembers; the seat's seeded numbers, its kind and a planned layout never apply to it. Everyone else's place goes by its design (what the generator lays out); the planner itself still goes by that design. A checks() row holds the line for every player place.
- **Places remember** their buildings and walls when they change hands. Lose a village and you storm your own walls to get it back; burned buildings stay burned, and broken walls stay broken unless the holders have had four minutes to mend them. An army camped at your village falls back into it to defend.
- **Part 2**: once crowned, the screen shatters, the old wall to the north falls, and the Norrhold host comes through in announced waves ("The north as a host you can see", below). The lords kneel as vassals; Norrhold can't be bargained with.
- **Food supply** (`src/world/supply.js`): a man eats one food every two minutes. Armies set out with up to four minutes of food, loaded from the village stores, and refill near their own (or a vassal's or ally's) places. Out of food, men desert. A third of the fallen in a fight are wounded: they follow the army and rejoin when it rests fed at home. From an army's panel you can send a wagon of food from your nearest village; it drives straight to the army, and enemy armies that meet it take its food.

**Villages grow up** (Realm workstream), 2026-11-19:
- **Every unit can be raised.** Barracks call up spearmen, archers, swordsmen, crossbowmen, men-at-arms, light and heavy cavalry and knights, each from its kit. New chains feed them: hunters bring hides, a tanner makes leather, an armourer makes mail (and plate, switched off by default), a stable breeds horses on grain, and the weaponsmith adds crossbows, bolts and lances (off until you switch them on).
- **Siege workshop**: materials carried there build a ladder team, a ram, a mangonel or a trebuchet, crewed by villagers.
- **Hired men** at the keep, paid in gold from your treasury: sellswords, hired crossbows and a household guard. They cost no villagers.
- **Bread**: a mill grinds grain into flour and a bakery bakes it; a loaf is a meal, so the same grain feeds more people, and bread on the table lifts the mood.
- **Mood** from 0 to 100: full larders, bread, a well, a market and a chapel raise it; hunger, crowding, high taxes, the dead and being attacked lower it. Hover the mood in the stock panel, or open the keep, for the reasons. A happy village draws newcomers faster and pays more tax; below 35 nobody new settles, and below 20 families leave.
- **Taxes** are set per village with − and + in the stock panel, from none to cruel. Gold also comes from a **market**, which sells only what is spare above a reserve (wood, stone and food on; planks, iron and swords off until you switch them on). **It buys too** (creator, 2026-11-22: "not the most efficient way to get a resource, but it can help you diversify"): five rows with gold on the left (wood, stone, food, planks, iron), off until you switch one on, each 10 goods (5 iron) for about 2.7 times what a sale pays, and the price climbs with what has been bought lately (the glut, the other way: `BUY`, `buyPrice`, mended at 60 goods a minute, held at twice the listed price). It buys only while the village holds less than the row's `keep` (100 wood, 80 stone, food and planks, 40 iron) and while the gold is there; the row shows the price now. Stewards' markets never buy.
- **Upgrades**: any building can be raised to level 2 (40 gold, a village of 30) and level 3 (120 gold, a village of 60). Each level works faster, houses hold three more, and stores keep another hauler.
- **The governor** (`src/world/governor.js`) builds in any village of yours you are not watching: farms when food runs short, houses when it is full, woodcutters, a storehouse, then a well, market, chapel, mill and bakery. One building at a time from the village's own goods; it never raises men or spends gold. Switch it off at the keep. It also develops the place for tax, slowly (see "A governor that develops for tax").
- **Revolts**: a village of 15 or more kept below mood 15 for two minutes revolts. A third of its people (6–40) throw down their tools, gather by the keep in red, march out along one road to the woods, and about 25 seconds later come back that way as a raid of "Rebel peasants". The stock panel counts down beforehand, and the game won't save mid-revolt. Afterwards the rest are cowed (+15 mood), and there is no second revolt for ten minutes.
- **Watchtower** (Military): your place sees 120 further on the realm map, more at higher levels; the best three towers count, with diminishing returns.
- **Nothing is kept back for building** (creator, 2026-11-22, which replaced the 25-plank and 20-wood reserves and the wood-first rule: "I should be able to manage my own planks... if I run out of planks, I run out of planks"). Building sites come first in hauling, so a site still gets its wood, and a recipe's `keep` limit and on/off switch are yours. Statuses "Saving planks for building" and "Waiting: wood kept for building" are gone. A steward's place (holdings.js) still keeps 25 planks back from kit for its hall.

**Running the realm** (Realm workstream), 2026-11-19:
- **Saves** (`src/world/save.js`): one slot in the browser. The game saves itself every two minutes between fights; there's also a Save button. Continue on the menu (`world.html?continue`) rebuilds the map from its seed and then puts back everything that happened.
- **Armies eat** (`src/world/supply.js`): a man eats one food every two minutes, and the carts hold four minutes' worth. Armies refill near their own places (yours draw from village stores). A starving army loses its wounded first, then deserts. A third of the men lost in a fight are wounded; they walk with the army and rejoin as it rests fed. Supply wagons go from your villages to an army far from home, and enemies can catch them.
- **The banners** (ruling, 2026-11-21; your own muster holds no guard back since 2026-11-30, see The Muster picks regiments): your villages' spare men and your vassals' share. Every village keeps its guard: its men on the walls, its militia and at least 20 men in all (the fewest whole regiments that make 20). Each barracks also raises what it can arm, keeping half its people at work. `bannerPlan` (world.js) is the one reckoning; since 2026-11-28 you call them from the Muster sheet (see "The Muster"). A host's regiments standing in a village are not spare: they stay, and count toward its guard.
  - **Never a trained kind** (creator, 2026-11-22: the banners raised "Levy men-at-arms" in no armour, men never trained; "you gotta earn those"). `bannerPlan` listed knights and men-at-arms among the best levies, so a barracks with swords, or lances and horses, levied them. Now economy.js `LEVY_KINDS` (KITS less `ELITE` and `DRILLED`) is the one list for the barracks panel, the banner call (strongest first, by `value`) and `levyCheck`/`raise()`, which refuse any other kind ("Men-at-arms are trained from veterans, not levied"). Rival houses already levied only swords, spears, archers and militia, and train men-at-arms, knights, serjeants and yeomen at a hall or barracks for fees (`trainAt`). The north is a war machine and keeps its axemen and riders. An old save's levied men-at-arms, knights, serjeants or yeomen load as Levy swordsmen, heavy cavalry, spearmen or archers (`plainLevy`), in a village or an army. They keep their men, armour and experience, and spare kit (a knight's lance, a yeoman's extra arrows) goes to the racks. Said once in the log. Played on the Lord and Count tests with every barracks stocked with swords, shields, mail, plate, lances and horses: the call raised only Levy heavy cavalry. `checks()`: "levies: calling the banners never raises an elite or drilled kind, and no levy has one".
- **Losing your seat** moves it to your biggest remaining village.
- **Rivals grow by your rules: every place keeps a real economy** (2026-11-19, [src/world/holdings.js](src/world/holdings.js)). Rival holdings and free villages are run as numbers on your own building table: so many houses, farms, workshops and stores; people who work them (seven in ten), eat a meal a minute, and settle while there is room and food; goods that pile up in its stores; and kit that turns villagers into soldiers. A steward gets four tenths of a hard-driven village's output, families come one every 30 seconds (yours: 18, or 11 in a happy village), and planks are kept back for building, as in your villages.
  - Each place builds from a plan for its trade (farming, arms, trade or timber-and-iron), one building every 40 seconds from its own goods, then a little more of its trade now and then, up to a size that fits the kind of place. Its lord takes its taxes and half of what its market sells. It fills its own garrison from its own kit and people, and its lord's field armies are armed from the stores of his places.
  - **Places vary** when the realm is made: poor (three in ten), modest or wealthy, which sets their people, buildings, stores and guard. Markets lean rich, trading towns trust coin over walls (fewer guards, rarely walled), arms towns keep more men and often a palisade, seats and castles are walled.
  - **The houses raise walls by your rules** (Orchestrator, 2026-11-22: places had only the walls they were seeded with). [src/world/walling.js](src/world/walling.js), called from each house's mind (rivals.js, every 8 s):
    - **Where.** A palisade at a place of its own that is threatened (an enemy host within 400) or on its border (another house's place, or yours, within 400), once its stores have the wood to spare. Stone at its seat or a rich place (level 3, or a trading town), once the place has the stone and its lord the gold. One wall at a time per house: the first on its list it can pay for in full (stone first), so a seat short of stone can still raise a palisade.
    - **What it costs.** The same as yours: `places.js wallsFor` lays the walls out round the place as it stands and prices every stretch, gate and tower by `WALL_COSTS` (a palisade 8 wood per 10 m; stone 20 stone and 10 gold per 10 m, and its towers and gates). Wood and stone come from the place's own stores, which keep back 40 wood and 30 stone; stone's gold comes from the lord's purse, which keeps back 150. A palisade runs about 415–890 wood and stone walls about 1,250–2,260 stone and 770–1,350 gold, so a place has to save for them.
    - **Built over time.** Its people build them as your masons do (walls.js `build`): a crew for every 25 people, up to four, and no work while an enemy is at the gate. A palisade takes five to twelve minutes with one crew. When done, its numbers say walled (`eco.walls`) and, if it is remembered, so does its memory (`wallsUp`), so the map, a storm and a look round all show them.
    - **By temper.** Each think, the chance it starts on a wall it can pay for: turtler 0.3, builder 0.25, schemer and merchant 0.12, hothead 0.05, raider 0.03.
    - **Your governor never builds walls**: that stays your choice.
    - **What they change.** A walled place is walled to you: stormed by hand you meet real walls, and auto-resolved without a ram, ladders or engines it costs more (`autoSides`, ×1.4). Between houses too (Orchestrator, 2026-11-22: the same rules): a rival's assault on a walled place with no ram, ladders or engines counts its defenders ×1.4 (`World.bareWalls`, `WALLED`, in `autoAssault` as in `autoSides`). A house reckons its targets that way (`World.defence`) until it has built engines to take (next bullet). `checks()`: "walls count between houses as against you: ×1.4 stormed bare, none with a ram". Measured (scripted player, 120 minutes, seeds 7 / 21 / 91, before → after): wars 15/23/8 → 17/21/12 (46 → 50), so houses still go to war as much; assaults on a walled house's place 6/19/3 → 3/7/8 (28 → 18), and of those taken 3/9/2 → 0/3/4 (14 → 7, from half to two in five). Before, Penhallow hammered Stonemere's Lincombe Castle six times in 27 minutes on seed 21 and lost every time; after, it tried once. Stone castles fell twice before (Greyley Castle to Penhallow, Bradton Castle to Wyndham) and never after. Who took walled places after: Dunmore 4 palisaded villages (Elmden, Garholm, Coldley, Colddale), Wyndham, Stonemere and Penhallow 1 each; before, Wyndham 4, Penhallow 4, Stonemere 3, Dunmore 2, Varn 1. Walled places per house at minute 120 hardly moved (Penhallow 5/5/8 → 2/5/8, the rest within one).
    - **Siege trains are built and paid for** (Orchestrator, 2026-11-22: the houses had rams, ladders and stone-throwers for nothing, and only against you). One path for every walled target, yours or a house's ([src/world/siege.js](src/world/siege.js), from `runPlan`'s muster: `siegeReady`, then `takeTrain` as the host marches; the league's host takes its members' engines, `leagueTrain`):
      - **A workshop first**, at the place its host gathers (or, for a camp, the house's nearest place with a real economy): your siege workshop, 25 planks and 10 stone, raised in that place's own building turn (`holdings.js nextBuild`, `wantWorks`).
      - **Then each engine** at your engine's cost (`economy.js ENGINES`): a ram 30 wood, 10 planks and 2 iron; ladders 3 planks; a mangonel 25 planks, 6 string and 2 iron; a trebuchet 40 wood, 40 planks, 10 string and 6 iron. One engine a building turn (`ENGINE_EVERY`, 40 s), from that place's stores and then the house's nearest places'. It wants a ram and ladders, a mangonel after minute 25 and, for a turtler or builder, a trebuchet after minute 40 (the gates the houses always had: you have no rank rule for engines). One it can't pay or crew yet is passed over for the next. Engines cost no gold, for you or them.
      - **Crewed by its people**, a full crew each as yours (ram 10, ladders 12, mangonel 8, trebuchet 12), from the villagers a deep draft leaves at work (`keepAtWork(e, true)`, 12). The crew leave their work when the engine is built and stand by it (`eco.crews`), as yours become its regiment, so a later draft can't take them; they eat from the place's stores as its garrison does, and those it can't feed go back to work, six at a time as its garrison stands down. When a host marches, an engine short of crew takes the rest from the people a draft could take; one it can't crew stays in the yard. They march with the host and come home with it: back at any of its real places, the engines go into its yard with their crews (`crewsHome`, each holdings tick); at a camp the crews join its people. An engine built at one of its places marches with any host it sends against walls.
      - **The odds.** Until an engine is ready, its walls count ×1.4 in its reckoning (a house's place by `World.defence`; your village by the same rule), so it gathers more men or looks elsewhere; once it has one, the place as it stands. The house's siege bill is kept (`h.ai.siegeSpent`).
      - `checks()`: "siege trains: a house builds a workshop and pays for each engine, crewed from its people; none come free".
      - **Measured** (scripted player, 120 minutes, seeds 7 / 21 / 91, three ways: the engaged player, the same with a palisade round its home, and one that also declares war; nine runs each, main → after):
        - Hosts sent at a walled house's place: 116 → 92, with engines 0 → 20 (a ram, ladders and a mangonel, a lone mangonel, or a trebuchet; 8 to 34 crew). Walled places changing hands: 79 → 70.
        - Each house's siege bill over a run: 25 to 233 planks, 10 to 40 stone, up to 150 wood, 2 to 22 iron and up to 36 string.
        - On your walls: one house host in nine runs either way (Penhallow at Cranholm Castle, which you took from it: 93 men bare on main, so not the old free train; after, 110 bare and then 232 with a ram). Houses rarely went to war on this player within two hours, so the league and your seat are covered by `checks()` more than by these runs.
    - `checks()`: "walls: a house raises a palisade where threatened and stone at its seat, at your costs, over time; a raider rarely".
    - Measured (scripted player, 120 minutes, walled places per house at minutes 30 / 60 / 120, with the houses' walls before → after; captures move walls too):

      | seed | Varn | Dunmore | Wyndham / Stonemere | Carrow | Penhallow | wars |
      |---|---|---|---|---|---|---|
      | 7 before | 2/2/4 | 2/2/1 | Wyndham 1/1/0 | 1/1/1 | 1/1/1 | 18 |
      | 7 after | 2/2/3 | 2/3/4 | Wyndham 2/2/2 | 1/2/2 | 1/2/5 | 16 |
      | 21 before | 1/1/1 | 1/1/1 | Stonemere 2/2/2, Wyndham 1/1/1 | – | 1/1/1 | 17 |
      | 21 after | 1/2/5 | 1/2/3 | Stonemere 3/3/0 (fell), Wyndham 1/1/2 | – | 1/2/8 | 25 |
      | 91 before | 1/1/1 | 1/1/2 | Stonemere 2/2/2 | 1/1/1 | 2/2/2 | 13 |
      | 91 after | 1/1/4 | 1/1/4 | Stonemere 2/2/2 | 1/2/3 | 2/2/10 | 13 |

      Wars across the three seeds: 48 before, 54 after, so walled places don't stop houses attacking (between houses the odds go by kind, above). The merchant Penhallow, rich in wood and stone, walls the most (5, 8 and 10 places by minute 120). Before the "first it can pay for" rule, a seat short of stone blocked every palisade and houses raised almost none.
  - **What you see is what is there.** Storm or take a place and its town is laid out from its tally of buildings, with its walls and its whole stores; coin found in it goes to your purse. Beat off, it keeps what was not burned. A village you lose becomes a holding as it stood. Raiders take a quarter of a holding's stores.
  - Measured on seed 7 with scripted players (rival attacks on the player off): a fast Ashford raises 4.4 men a minute in minutes 10–20, until new families run short; a slow one reaches 35 men by minute 39. A rival house raises 2–4 men a minute in minutes 10–20 (about 20–30 in the first five minutes from what its stores already hold), more as it conquers: 64 to 257 men raised by minute 40. The northern host and bandit camps keep their old rough pace.
- **Building tools** (2026-11-19): a building stays in hand after you place it, for more of the same, until right-click or Esc. B then a letter picks a building with its ghost ready; each building takes the first letter of its name not already used (H house, C carpenter, W woodcutter, F farm), shown on its button.
- **Spies** (2026-11-19): select a place you have seen and send a spy (40 gold, more for seats and the royal city). He comes back after half a minute or more with a report: people, wealth, trade, walls, men, kit in store, gold, goods and buildings, as they were that day. Walls, soldiers and seats make it harder; a caught spy costs the lord's opinion of you.
- **The climb, part one** (2026-11-19, roadmap §2): reaching Lord, Count or Duke brings a herald, drums then a horn, and a line on what the rank opens.
  - **Vassals** ([src/world/vassals.js](src/world/vassals.js)), from Lord: select a village of yours (not your seat) and grant it to a new lord or one you have. He runs it on the same tracked economy as any place you don't run, keeps your layout, pays you a share of what it earns (dues) and sends a share of his men when you muster a host (levies). One opinion number, coloured, with the reasons on hover (after Crusader Kings 2): his temper, dues and levies, a council seat, one want that weighs more the longer it goes unmet, and marks that fade (gifts, wars won, a village of his lost, others' land taken back). Below −25 he pays and sends nothing until he cools. Taking a village back gives you the town as he grew it; the others take note. You may look round a vassal's village (read-only, creator's call): it is laid out from his tally on your remembered streets, that layout is kept as the place's, and the picture is thrown away when you leave. Trouble among them: two neighbours may fall into a feud (one at a time, the realm quiet for twenty minutes after each), which bleeds both villages and costs you opinion with both until you judge for one (+15 him, −20 the other) or pay 80 gold to reconcile them; vassals at −10 or worse band into one faction, which after three minutes demands light dues and levies (or its freedom, if those are light already) and rises if refused, its villages going free to be retaken by force; you can imprison a vassal (his villages return, the rest mind) and later pardon him, landless at your court until you grant him a village.
  - **Town templates**, from Lord, on the Towns tab: hamlet, market square, workshops and barracks quarter, placed in rings round the click and paid for whole, each with a larger size once the village has 50 to 70 people. **Work the land** places gatherers instead: two woodcutters, a quarry, a mine and two farms by the resources nearest the click that none of their kind already works; any with nothing to work is left out. While placing, a ghost shows every building of the template where it will go (creator, 2026-11-20), and the cursor says how many fit there; clicking builds exactly that layout (economy.js `planTemplate`). What won't fit shows too, as a red ghost at the nearest clear spot it tried (past your land if need be, or spread round the cursor as the template would lie when the ground is packed), and the cursor names it: "won't fit: storehouse, house ×2".
  - **Mercenary companies** ([src/world/companies.js](src/world/companies.js)): six named companies under captains wait at the market towns, fords and the crown, hired from your keep. A price up front, then wages each minute; behind with their pay they grumble at 45 s and desert at 150 s, often as bandits marching on your nearest place. A company in a village costs it 4 mood. Rivals hire them by the same rules and pay wages (Penhallow most readily); a rival's company can be bought away at twice the price.
    - **Priced as what they are** (creator, 2026-11-22: mercenaries made the snowball "felt like I cheated"; Orchestrator, 2026-11-23). The same for you and the houses (`companies.js PRICE`, `WAGE`, `COMPANY_CAP`, `companyCap`):
      - **A ladder of quality** (creator, 2026-11-23: "they should range from hired bandits to knights", "if you save up a lot of money you can get a big bonus, but you really feel it, but not all mercs are super expensive. i think the cap covers most of the merc rush problem"). Price a man up front and wage a man a minute rise together (`GRADES`):

        | Kind (`battle.js` type) | Price a man | Wage a man a minute | Men | A company | Its wages a minute | On the market |
        |---|---|---|---|---|---|---|
        | Hired bandits (`hiredband`: bandit kit, no armour, morale 35) | 12 | 0.75 | 40–60 | 480–720 | 30–45 | about 20 min in 26 |
        | Sellswords (`sellsword`: sword and shield, leather) | 21 | 1 | 40–56 | 840–1,180 | 40–56 | 18 in 26 |
        | Hired crossbows (`hiredxbow`: crossbow, big shield, leather) | 24 | 1.25 | 36–50 | 860–1,200 | 45–63 | 15 in 25 |
        | Free companions (`hiredmaa`: men-at-arms in mail and shield, morale 75) | 38 | 1.75 | 30–42 | 1,140–1,600 | 53–74 | 12 in 28 |
        | Mercenary lances (`hiredlance`: knights in plate, mounted, morale 85) | 80 | 4.5 | 18–26 | 1,440–2,080 | 81–117 | 9 in 34 |

        The world reckons each kind's strength (`battle.js` VALUE, against a spearman's 1) by the men it copies: bandits 0.65, sellswords 1.3, crossbows 1.15, companions 1.45, lances 3.1. Before that, every hired kind counted as a spearman. Sellswords carry sword and shield in leather, on the swordsman's model and banner. They went from 19 to 21 a man when they got their value (creator, 2026-11-23: "shouldn't sellswords have swords?"). At 19 they cost 15 gold a point of strength against the crossbows' 21. For scale, your own men-at-arms cost about 110 a man to kit and train and draw 1.5; your knights draw 3.75. The market holds eight companies, two each of the three cheap kinds and one each of the two dear ones, shuffled over its towns. A free company is about for a while and then away on other work for a while (`roam`; the keep says "Away on other work, back in N min"), so what is on offer changes and the lances are seldom there. A house hires the dearest it can afford and keep paying (`rivalHire`), so a rich house may hire lances too.
      - **Measured with the ladder** (seeds 7 / 21 / 91, 150 minutes; main at 21a6dbb → the ladder): the merc rush (its own first place, then a company and half its home men every six minutes; three times the towns' income, home levies growing) hires its one company at Lord, the cheapest on offer (hired bandits for about 600 at minutes 31 and 48; sellswords for 836 at 98) or saving for the dear (lances for 1,840 at minutes 52 and 101, free companions for 1,444 at 38, the lances costing 7,000 to 7,300 in wages over the game). Either way it stays a lord to minute 150 with 2 to 3 places: the cap of one company holds it. The engaged player: Lord 28 / 38 / 38 → never / 28 / 48, places at 150 2 / lost at 139 / 4 → 1 / 1 / 3. Seed 7 runs another way from minute 30 (the houses at war from minute 32 instead of 83). The passive player falls at 67 / 38 / 117 → 87 / 53 / holds. Houses hire mostly the cheap kinds; free companions (Penhallow, Carrow) and lances (Penhallow) now and then.
      - **So many by rank**, as the household guard: a reeve none ("From the rank of Lord"), a lord 1, a count 2, a duke 3, a king 4. A house goes by its places' rank (`rankOf`). Buying a rival's company away counts too.
      - **Slow back to market**: let go or deserted, a company is hiring again after a year (20 minutes; it was 10); broken up, after two.
      - `checks()`: "companies: a ladder from hired bandits to lances, the dearer paid more and seldom on offer, kept by rank, a year back on the market"; "companies: a house at war hires as many as its rank keeps and its income pays the wages of, no more".
      - **Measured at the old single price (85, then 35, before the ladder): a merc rush** (scripted player, seeds 7 / 21 / 91, 150 minutes). It takes its first place with home-grown levies (the engaged bot's way), then keeps 30 men at home and 15 elsewhere. It hires every company it is offered and marches them, with half its home men, on the nearest place they can beat, every six minutes. Its towns pay three times their income, standing in for a player's markets and crafts: at the towns' own income even the old cheap companies desert unpaid. Before → after:
        - Ranks: Lord 28/28/48 → 28/38/48. Count 66/72/85 → never. Duke 132/108/122 → never.
        - Places at minute 150: 13/12/11 → 4/2/2. Most men at once: 771/574/626 → 249/288/309.
        - Companies hired: all six by minutes 41–69, for about 2,000–2,200 gold in all, then 29,000–39,000 in wages → one at a time, the first for 2,730–2,990, and on seeds 7 and 91 one more (about 4,500) once the first was gone.
        - Unspent gold then piles up (16,000–45,000 at minute 150), as this player buys nothing else. A real player spends it on drilled men, the hall and the household: the climb is now home-grown.
        - **The price barely moves the climb; the rank cap does.** Same player, but its home levies keep growing as the engaged bot's do, at 30, 35 and 40 a man: one company at minute 35 to 51 for 1,000 to 1,400, and Lord through minute 150 on every seed and price (3 places). At 35 with two companies allowed a lord (a test, not the rule): Count at 104 / 144 / 112, a second company at 52 to 58. The home-grown engaged player is a Lord at 28 / 28 / 38 and still one at 150 (2 to 3 places), with 250 to 600 gold in hand at minute 40 and 1,600 to 4,300 at minute 80, on 180 to 290 a minute.
  - **Knights' hall and veterans**: villagers who fought as levies come home as veterans (a regiment that held the field gains experience by its kills). From Count, with a keep of level 3 or more, a knights' hall trains men-at-arms (60 gold, 45 s of drill each) and knights (150 gold, 75 s) only from veterans, six at a time, 24 men a hall (fees raised from 8 and 20 on 2026-11-22). The barracks no longer trains them; from Lord it drills veterans into serjeants and yeomen instead (see "Slower midgame gold, and troops you earn").
- **Coalitions** (2026-11-19, roadmap §6, in [src/world/diplomacy.js](src/world/diplomacy.js)), after Europa Universalis: hold 30% of the realm (or 20% while nearly twice as strong as any house) and the houses that don't like you league together: peace among themselves, war on you, their hosts aimed at your places first. It ends when you shrink below 22%, when peace leaves one member, or after 40 minutes, with 30 minutes' rest before another. Not after the crown.
- **Grudges** (2026-11-19, roadmap §4, in [src/world/diplomacy.js](src/world/diplomacy.js)): a house remembers what you did to it, by place: taken (12, fading over an hour), burned (10), beaten in the field (5), its captain killed (4), your broken word (6, on top of the old broken-promise penalty), and its father killed (30, for good). The sum, fading, comes off its opinion; its hosts prefer places you took from it; its odds against you look half again better to a sore lord; its declarations of war quote one of its two worst grudges three times in four; the house panel lists them. Saved with the house.
- **Events with choices** (2026-11-19, roadmap §7, [src/world/events.js](src/world/events.js)): every seven to twelve minutes (the first at seven) something happens at a village you run and the prompt asks what to do, with a picture from Art when there is one. Six so far: blight, fever, a wandering knight, refugees, a fair and a bandit chief's terms. Costs are in gold, food, people and spells of better or worse mood; a choice you can't afford is greyed. With nobody to ask, the plain last choice is taken.
- **Great works** (2026-11-19): works.js. `w.works = { doing, done, cathedral, sealed, blows }` is saved; mended breaches cut the road links (`seal`) and are closed again after loading (`restoreWorks`). An army's `order` refuses a place with no road to it. The cathedral is economy.js `cathedral` (`great: true`, gated by `town.greatRule`).
- **Carts on the roads** (2026-11-19): supply.js holds all three. Food wagons (`wagon.food`) drive to an army; trade caravans (`wagon.trade`, `tickTrade`) carry gold between markets and pay both lords; supply runs (`wagon.run`, `sendRun`) carry goods and families between your villages; you ask for one from the village that needs it ("Ask Brackholm for supplies", creator 2026-11-20), and the other sends half its spare. Caravans and runs drive straight to a place (`moveCaravan`). `catchWagons` hands any cart to an enemy army that meets it, unless an escort (`army.escort`, `followCart`) holds the raider off or fights it.
- **Armour levels** (2026-11-19, creator's design): see ROADMAP, "Armour levels and regiments that grow". Realm keeps the economy side in economy.js (`ARMOURS`, `POLICIES`, `outfit`, `outfitKit`, `gearOf`, `refit`), holdings.js `arm` and world.js (`armourPolicy`, `loot`, armour in `power`). One level to a regiment; the best the racks hold enough of for every man.
- **The chronicle** (2026-11-19, wish list): `world.chron(text)` records a campaign's big moments, apart from the running log; saved with the world, at most 400 lines. The book groups them by year (1200 s) and season (300 s). It is the readable memory the Claude director will build on.
- **Needs you** (2026-11-19, roadmap §3, [src/world/alerts.js](src/world/alerts.js)): one ranked list in the map's corner, after Stellaris's outliner, worked out fresh each half second so an alert clears itself. Levels: 5 a village of yours being fought in; 4 enemy columns you can see marching on you (with the time to arrival), revolts, a starving army; 3 hunger, near-revolt, wages owed, storming, a vassal refusing; 2 grumbling; 1 an army idle away from home. Only what you can see is listed. In a village the World map button shows a count of level 3 and up. A village attack warning offers Go there, Send the nearest free army, or Stay.
- **Fights left to the captain, terms and Dunmore's challenge** (2026-11-19, using the Battles hooks): a meeting on the road offers Fight it, Leave it to the captain, or Auto-resolve. Left to him, the real battle runs unseen at three times the world's pace (ai.js `unwatched()`), heads the Needs you list, and can be taken over at any moment; saving waits until it ends. A stormed walled place may ask for terms (hungry places sooner); accepted, its men march out to their lord and you keep eight in ten of its people. Dunmore (hothead) challenges whenever he is outnumbered, to settle the battle, and otherwise half the time; a captain refuses a deciding duel while he is ahead. Survivors of a failed storm and of a lost village keep their experience.
- **Captains and lords in the field** (2026-11-19, [src/world/captains.js](src/world/captains.js)): every army of twenty or more marches under a named captain, the best idle one of its house or a new man. He rides with its biggest foot regiment in field battles, gains levels and traits there and keeps a memory list; he can fall. Joined armies keep the better captain. Your lord rides with one army you choose (from one of your places); a bad wound sends him home for ten minutes, and a fall for twenty. Rival lords ride with hosts of 120 or more (Dunmore with every host but raiders); a rival lord who falls is followed by an heir, and the house mourns fifteen minutes before it sends another host. An army carrying a lord has `a.lord` = the house's index, for the map banner.
- **Rival houses** hire 60 sellswords when they have gold over 500 and are at war, at most every five minutes.
- **Peace** is made on terms: see "Wars with a shape".
- **Opening**: rivals leave your places, and the free villages within 260 of Ashford, alone for the first 20 minutes. A goals panel at the top left of the map (`src/world/goals.js`) leads from "go to Ashford" through work, growth, arms and a first conquest to count and crown. Each step is ticked when the realm shows it done.

**Village** (`town.html`), 2026-11-18, the first point of interest:
- A keep and 12 villagers in a clearing in the woods, with stone outcrops and ore deposits around.
- Free building placement with a green or red ghost. Gatherers must be near their resource, and a ring shows their reach. Trees are cleared where you build.
- Villagers build sites, then stay on as the first workers. Gatherers walk out to trees, rocks, ore or fields and carry the goods back. Craftsmen work at their door.
- **The harvest rhythm** (creator, 2026-11-23: "i like seasons - put em in"; plan: the Orchestrator's notes, seasons-plan, part 1). The year runs twenty minutes, five a season (world.js `season`). A farm or flax field brings in a share of what it did before seasons, by the season (`fieldShare`, economy.js), so a year's crop is the old one within 5% and only the timing moves. Hunters, quarries and the rest are steady all year. The seasons turn on the campaign's clock (`town.clock`, set in `makeTown`), not the village's age. **Two winters, to try side by side** (creator: the fallow winter "to see if winter would feel too easy without"; `WINTERS`):
  - **mild** (the default; "maybe farms keep working in the winter for now and the AI preps for them. basically the season is just a modifier on farm yield"): spring 0.9, summer 1.2, autumn 1.4, winter 0.5, the first winter 0.7. Farms and flax work all year with their hands at the field; the status reads "Working".
  - **hard**: spring 0.75, summer 1.25, autumn 2, winter fallow (0), the first winter 0.625 (what the first build had: 1.25 times the old yield at 0.6, 1, 1.6 and 0, the first winter half). A farm's hands stay its own but carry for the village (the planHaul an idle villager uses) until spring; no new hand goes to a fallow field (`fallow(b)`: a field whose share is 0, so never in mild); status "Fallow till spring (2 min)".
  - **Choosing.** `?winter=hard` on the page's address (`?winter=mild` back); a campaign keeps the choice in its save (`world.options.winter`), so a reload keeps it, and the address overrides the save when it names one. A village on its own page reads the address too.
  - **Rival and free places** (holdings.js `runEconomy`) multiply their fields by the same `fieldShare(now)`, so the houses feel winter too, under either.
  - **Readable and fixable.** The stock panel has a short food line (`storesLine`, from `larderForecast()`): minutes in store, a bar that fills at four, and a word of state ("low", "60 at farms", "hungry", "winter short"); on hover, the meals in store and at the farms, the mouths, when winter comes and, from summer on, what it will take. `foodOutlook()` alerts one season ahead (autumn) if the stores will not see winter through. `foodCause()` (hungerWhy, the panel, the realm screen) names winter, the fields' share or their fallow, with the fixes: a hunter's lodge, food buying at a market, laying in more before autumn.
  - Rows (each winter): the year's yield within 5% (the means are 1.0), a new village with two farms through its first winter fed, the second winter lean in mild and fallow in hard (status, yield, hands, larder), and the steward's foresight.
- **A steward's foresight** (Orchestrator, 2026-11-23: with the fields fallow the houses' hungry place-minutes doubled or tripled, 137 to 258 and 99 to 323, which would quietly make the game easier; "rivals play by the player's rules", so no gentler share for them, the foresight of a good player instead). In holdings.js, for houses, vassals' places and free places:
  - **`ahead(e, now, men)`** runs the stores forward twelve months at today's people, men under arms and buildings, season by season (`foodRate` is the sum `runEconomy` makes), and says the lowest they get and whether that is under a minute's meals (`short`). Cached twenty seconds a place (`e.ahead`).
  - **Lays in a winter store.** The market will not sell food its year needs. The men eat, and armies and a house's arrière-ban draw on its stores (`feedMen`, supply.js `fromStores`, arriere.js `houseBan`), only `stewardSpare`: the stock over the lowest point the people alone reach in the next twelve months (and never the half meal a head the people eat first). The garrison that ate the autumn's harvest left the people hungry by midwinter.
  - **Builds for it.** When the year is short and there are idle hands, the next building is a hunter's lodge (feeds all year) while there is game and fewer than one and a lodge per 70 people, else another field (`nextBuild`).
  - **Buys food** at its market (`buyFood`, from `tickEconomy`): short for the year and down to three minutes' meals, with its lord's purse (its own strongbox if free), at your market's price and the same rise (`BUY`, the 'buy:food' glut).
  - **Takes no newcomers** while its stores will not see the year through (as yours let nobody settle while hungry), so a place no longer outgrows its fields in the autumn and starves in the winter.
  A place taken in late autumn with no stock can still go hungry: that is winter. Measured, the same 120-minute headless runs (hungry place-minutes in houses' and free places, by season spring, summer, autumn, winter), before seasons, with seasons alone, then with the foresight: seed 7 engaged [32,34,40,31] = 137, [111,42,6,99] = 258, [29,13,4,11] = 57; seed 91 passive [24,27,23,25] = 99, [144,47,6,126] = 323, [49,28,5,27] = 109. In your villages (seed 7) [0,5,2,0], [1,5,2,4], [0,5,1,0]; seed 91 [0,5,0,0], [0,5,0,0], [0,5,2,0]. Rows: the steward's year, buying, and the people's year before the men.
- **Hauling** (2026-11-18): goods sit where they are. Gatherers stack theirs in their own yard (30 of each, then they stop). Workshops hold their inputs and what they make. The barracks holds the arms; levies are armed from its racks, then straight from the keep and storehouses (2026-11-28). The keep and storehouses hold anything.
  - Haulers carry one crate at a time (20 goods, 80 arrows). The keep has 2 haulers and each storehouse 3; villagers with no job haul too. **A storehouse's haulers have a cart** (creator, 2026-11-22: "your default haulers, and then you build your storehouse people who help move things around a bit faster"): twice a crate and a step 15% quicker (economy.js `CART`); the keep's haulers and the jobless carry as before. A cart's load shows as a bigger crate. No chained hauls: a trip is still one good from one building to one.
  - Order of work (creator, 2026-11-22): the priority building, then materials to building sites (building is always your own act), then **food** from the farms and lodges to the stores ("the most critical resource": 222 meals lay at Stowby's farms behind workshops while its people went hungry), then inputs to workshops, then arms to the barracks, then clearing the other full yards and workshops into the nearest store. Measured on a copy of Langford with its storehouses pulled down (9 workshops, haulers keep only), 160 meals planted in the farms and ten minutes run: food reaching the stores 1069 → 1686, seconds hungry 90 → 30; Brackholm, well supplied, 1376 → 1474.
  - **"Going hungry" is honest** (the same note): it needs the stores to fall short of the meal at two meals running (`starving`), not one, and its cause names meals lying at the farms for what they are.
  - A worker who is stuck carries for their own building: builders fetch their materials, craftsmen fetch inputs or take away what they made, gatherers clear a full yard. This is slower than having haulers, so placement and storehouses matter.
  - Building costs are set aside when you place a site, but builders can only get as far as the materials carried there.
  - Meals come out of the keep and storehouses, not from food still lying at the farms.
  - A burned building loses everything stored in it. Villagers who flee keep their crate and drop it in the keep.
  - Carried goods show as a plain wooden crate with a glimpse of the goods over the rim; stores show stacked crates by the door. Later the crate could show its contents properly.
- All the production chains above. Each workshop's recipes are switches: turn off the ones you don't want, and with several on it takes turns. Two carpenters can split planks and shields. Planks, string and iron stop at a village-wide limit; weapons, shields and arrows have none, so switch a recipe off to stop it. Workshops stop asking for wood when the village is down to 20 not set aside for building.
- Food: villagers eat; houses add room; new families settle while there is food and room.
- Barracks: call up a levy of 5–20 villagers if their kit is in that barracks or the village's stores. Their deaths are villagers lost. Disband returns the survivors and their kit to work.
- **Norrhold holds out** (creator, 2026-11-22: "the first war is internal, then the second is more brutal"): its places never yielded on numbers (`standsOrYields`), so what it had was the walled garrison's ask for terms (battle.js `checkTerms`) and being starved out. Both now scale by `GRIT.invader` = 0.4 (militia.js `gritOf`; `Battle.grit`, set in `storm`; `tickSieges` waits 150 / 0.4 = 375 s). A house's garrison asks when under 0.2 of the attackers (0.1 unbreached); Norrhold's under 0.08 (0.04). Measured on the Duke test campaign after `beginPart2`, a camp of 330 stormed by 1,000 (500 spears, 280 swords, 220 archers), unwatched: Frostnes War Camp asked at 93 s with 194 left (59%) before, 273 s with 63 left (19%) now; Haldvik War Camp at 116 s with 178 left (54%) before, 187 s with 70 left (21%) now. A fair fight (700 men) drew no ask either way. The Gate of Kolnes was not run (too slow). The 0.4 is one number to turn.
- **The people are called out only when raiders are near** (creator, 2026-11-22, `CALL_RANGE` 80 m): raiders entering the map are an alert ("Bandits are raiding the village from the east! Your people turn out if they come within 80 m of the village."), and `thinkDefenders` (and the governor's call for a village you are not watching) muster the people, or shelter them against hopeless odds, only when a band is within 80 m of the keep or any building (`raidersNear`). Before, they were called as soon as raiders stood on the map: on a copy of Cranholm with 60 raiders from the east, called at second 0 with the raiders 216 m from the keep, now at second 15 with them 80 m from the nearest building. Soldiers still go out to meet raiders as before. **Undrafted villagers hurry back**: they run (3 m/s, `RUN`) to the job or site they left, for as long as that trip takes plus 2 s, rather than walking from wherever the regiment stood; the villagers' average was 2.8 m/s against 1.6.
- **Raiders weigh the danger** (creator, 2026-11-22, [src/world/relief.js](src/world/relief.js): "oh shit, there's 200 troops... we got to get out of there"). Before, a raid band left only after three buildings burned or 150 s. Now one rule for every raid band (a house's, outlaws', and your own party in a place you storm):
  - **Break off.** In a village of yours, `checkRelief` (every tick of `updateAttacks`) compares the band's strength (the power sum auto-resolve uses) with what it can see: your men within 140 m who came in while the raid was on (`r.relief`, set in `addTroops`) with those standing beside them, plus the world's armies friendly to the place that are marching on it and within 90 s (`hostsFor`, through `town.reliefComing`). Clearly stronger (1.5 times, `RELIEF.ratio`) and it makes off with its plunder, saying so ("The raiders have seen a host of about 200 men coming"). A band that sees nothing coming, or only a weaker help, stays and plunders as before (burned 3 or 150 s).
  - **Plunder is a load.** What burns with a store in it goes on the band (`g.loot`, `ruin`); outlaws' share of the stores and purse (`rob`) too. A band that gets away carries it on its army (`a.loot`, saved with it, delivered to its house or camp when it reaches home); an army of yours that beats it on the road takes it back to your nearest village ("You take back the plunder: ..."); a band wiped out in the village gives it back there. Your own party carries what it burns the same way (`town.carried`) and brings it home.
  - **Your raiding parties are warned, not commanded.** A host of the place's owner marching on a place you are storming, stronger than your men there (`warnRelief`, every 5 s, once for each host), opens a choice: "A large force is coming: about 260 men from Redham, about 30 seconds away. ... Stay and fight, or pull back?"; Pull back is the usual `endStorm`.
  - **The chase.** When you pull back, a host that was marching on the place and is the stronger follows you home along the roads if the road is no more than 600 long (`chase`, `a.chasing`): it may catch you in the open, or at your own gate. Checked: Emberley stormed by 60 men, 260 coming from Redham: warned at 10 s, pulled back, "Redham relief is following you home", its path Emberley then Brackholm. A raid on Brackholm by 80 outlaws, 200 of yours sent at second 20: they were gone by second 25 with nothing burned. Saved and loaded with a band's load on the road, it kept it.
  - Battles owns the house side (places sending relief, gathering a host to punish a raider); this reacts to any army marching on the place, whoever sends it.
  - **Raids decided at once** (`World.autoRaid`, an AI band at a place nobody watches): it calls `this.relieve?.(p, a)` first, the hook where the rivals' rules send relief, then `breaksOff`: if the places' friends have armies marching on it within 90 s of road (`hostsFor`) and their summed power is 1.5 times the band's, the band logs that it sees a host coming, turns back and fights nothing. Checked on the Lord test campaign: 300 marching on Market Brambury turned back 40 outlaws with the garrison untouched; 10 did not.
- **Nobody stands inside a building** (Orchestrator, 2026-11-23: checks() on the Duke test world, "Brackholm: nobody inside a building villager 87 (work) inside the Woodcutter"). Not the hauling change: the same row failed at 7938040, afba9ee and a8b4842 (villager 87, frozen inside the woodcutter; once also "villager 6 (build) inside the keep" at Greyley), and passed at e7ee585 only because sellswords' prices (0bc2b5a) change how the test world's 42 minutes go. It was latent, three ways, and each is mended in the shared path:
  - A gatherer whose yard is full stood where he was when given the work (`doGather`, `selfHaul` finding nothing because every meal was promised to a hauler on the road): a farm hand put inside a woodcutter when the village was made stayed there for good. He now goes to wait at his building's door, as haulers and craftsmen do.
  - Anyone at the heart of a building or the keep (under 0.6 of its radius) is set down just outside it four times a second (`clearVillagers`, from `Town.update`; it was once a second; and a loaded village (save.js) and `townsfolk` set theirs down at once, since the Duke test world's villagers stood on a ring that crossed a house, and no frame had run to move them).
  - A regiment at rest (not fighting, going anywhere or on walls) with a man at the heart of a building moves to the nearest free ground (`clearFromBuildings` through `standSlot`, once in 20 s): a 'Test spears' regiment stood with one end in Brackholm's market.
  Three new rows; Duke 195, Count 144, Lord 122, the two old saves (Lord at 701 s, the Duke save at 2621 s) 122 and 185, no fails.
- **Militia** (2026-11-20, the creator's idea): while one of your villages is attacked, *Muster the militia* in the stock panel calls every villager not already under arms out as soldiers, in regiments of up to 40 (battle.js `folk`, "Village militia": hp 9, atk 2, def 2, dmg 3, morale 35, no armour, `value` 0.35; their own look: a farmer in undyed clothes with a pitchfork, the side's colour only on a sash and hat band, and a pitchfork on their banner). They form up 16 m behind your soldiers nearest the attackers (behind the keep with none standing), and their place to come back to is behind the keep. When your soldiers go for the attackers they follow in one line about 18 m behind, running to catch up when they fall further back; once those soldiers are locked in a fight they pile into it, where numbers on a flank count most (not before: alone they break at once, and their rout shakes the men beside them). When the soldiers they followed stop or fall, they go back to their place behind the keep rather than stand in the field. With nobody else standing they go at whatever comes within 70 m of the keep. Your own orders come first; in a village nobody is watching, the governor's soldiers fight by themselves but the militia keep these rules. A militia that breaks throws down its tools at once and its villagers run for the keep to shelter with the rest (no regrouping), even in the last moment of an attack. Work stops while they are out. When the attack ends (or on *Stand the militia down*, or Disband on one regiment) they go back to the jobs and sites they left. The dead are villagers lost; survivors bring home no experience, so a muster never makes veterans for the knights' hall. Militia never march out, refit or leave with a fallen village's survivors: they stay as its people. The governor calls them out only when an assault (not a raid) outnumbers the men standing, and never against hopeless odds (below). A militia that beats an attack off (the attackers killed or routed, not gone with their plunder) lifts the mood: "they defended their homes", +8 fading to nothing over five minutes. There is no cooldown and no mood cost beyond the mourning for the dead (decided by the creator, 2026-11-20).
  - **Rival and free villages muster too** (creator, 2026-11-20), by the governor's rule: only when an assault (never a raid) outnumbers the garrison, and not outlaw camps or the north's strongholds. [src/world/militia.js](src/world/militia.js) `turnOut` adds the place's whole people (`p.eco.pop`, at most 160, in units of 40) to the defence as "People of …". In a fight reckoned by numbers (rival on rival, or your auto-resolve) they count at value 0.35 a head, and half of the militia the reckoning takes off are dead, the rest scattered home. When you storm the place they stand by the keep behind the garrison, and the real dead are counted. Either way the dead come off the place's people, the survivors never join its garrison, and a yielding garrison marches out without them. So a place with few guards and many people needs a host that outnumbers both. The attack ask says so before you choose ("Outnumbered, its people will take up tools too: about 25 more"), counted by the same `turnOut`.
  - Seed-7 check with rival musters (scripted, fights auto-resolved): a passive player sees the same house stages (Expanding 15–26, Contending 30–52), 15 of 34 places free at minute 30 (14 before) and the first war at minute 40 (38); by minute 60 the houses hold 22 places (24) with about 15% fewer people, after six musters. A fast player taking a free village every seven minutes from minute 6 with a host 1.5 times garrison plus militia: every attack still wins, each host comes home with about a fifth fewer men, and the villages taken hold 9–18 people instead of 15–30, so you have 436 people at minute 50 instead of 481. The houses' places and first war (minute 10) did not move. Measured on seed 7 (Ashford with 41 villagers and the retinue of 20, against 44 bandits, the retinue sent in): alone, the retinue dies to a man and three buildings burn; with the militia the raiders rout, 18 of the retinue live and one building burns, at the cost of 26 villagers (scripted, with the first version of their orders).
  - Played by hand (2026-11-21, seed 7, a test slot; screenshots sent to the question thread). Village fight, 38 raiders against the retinue of 20 and 41 villagers, Muster clicked, retinue sent in by hand, militia following: twice the raiders routed, once at the cost of 3 villagers and 10 of the retinue, once at the cost of about 27 villagers and 4 of the retinue, one building burned each time, and "they defended their homes" fired. With 24 villagers and no orders given, the retinue and militia beat 38 raiders off at the cost of 17 villagers (the militia broke) and two buildings. Storm: 60 men at Brackholm (11 guards) met 38 defenders, 27 of them "People of Brackholm" by the keep; won for one man, leaving the village 6 people (13 without the turnout, as a stormed place keeps half its people). Auto-resolve on the same place from the ask: "The people of Brackholm have turned out to defend it", won, 9 people left. `checks({quick:true})` passed on the world page during and after a muster and after the storm, and on town.html and battle.html. Not checked by hand: a vassal's village mustering, a rival's own muster seen in its town, a siege with walls. Casualties swing widely from fight to fight (3 to 27 villagers); whether that is too costly is a question for the creator and the battles session.
  - **The cost is kept, and said plainly** (orchestrator, 2026-11-21; the creator can override): the early game is meant to be brutal, and losing villagers when you give no orders is the lesson. When your village is attacked and could muster, the attack message ends "Your people will turn out. Lead them, or lose them." Every villager who falls under arms is counted by how (economy.js `fell`): with no soldiers of yours within 30 m (*fought with no soldiers beside them*), while the militia was routing (*cut down when the militia broke*), beside your soldiers, or in a levy. When the attack ends the village says it in one line, e.g. "The fight cost 7 villagers: 4 fought with no soldiers beside them, 3 were cut down when the militia broke." With nobody watching the village, the same line goes to the world's log, after the village's name.
  - **Your soldiers at home answer raiders by themselves** (QC, seed 61, 2026-11-21): a retinue stood "Steady" at the keep for 100 s while the first outlaw band burned a house, and its militia stood idle too. Now, with no order, a melee regiment of yours at home (the retinue, a garrison, hired men; not bowmen, engines or the militia) goes for raiders within 45 m of the keep or 25 m of a standing building (economy.js `thinkDefenders`), says so once ("Your soldiers go out to drive the raiders from the village. (Hold keeps them at the keep.)"), and comes back to where it stood when the attack ends. Hold keeps it at the keep, and an order of yours comes first. The militia follow it in as they follow any soldiers. No order button is needed. Seed 61, no orders, played both bands: band 1 (13 outlaws at 6:07) met at 7:15, nothing burned, one man of the retinue lost; band 2 (18 outlaws at 13:10, all 40 villagers mustered) met at 14:59 with the militia following, nothing burned and no villager lost to the fight. Seed 7, 38 raiders, no orders, 12 runs: 13 villagers lost (11–19), one building burned, the retinue lost to a man; the cost stays brutal when the retinue is left alone against a big band.
  - **Outlying buildings are defended too** (playtester round 3b, seed 91, 2026-11-21): the soldiers' 45 m / 25 m rule fired only once a band stood at a building, 90 s into a raid; a quarry and a woodcutter burned and the band got away with 161 food, 38 wood, 13 planks and 116 gold. Now `thinkDefenders` also goes for a band within 120 m of the building it has picked (`raidTarget`, set the moment it comes in), wherever that stands, so the retinue sets out within the first seconds and meets the band at or before the sheds. Seed 91 with the gatherers' sheds put 95–115 m out (old code: set out after 63 s, the hunter's lodge burned; new: set out after 3 s, nothing burned) and six runs of an 18-man band from two entries, with and without a muster: nothing burned and no villager lost, the band beaten in about 75 s. The natural first outlaw band of seed 91 (13 men): met after 3 s, nothing burned, "11 of them fell, none of ours". The retinue meets it out in the open, as the big-band runs show it can cost the retinue (seed 7, 38 raiders, no orders: it dies to a man).
  - **The retinue is not thrown away** (the Manager, 2026-11-21; seed 7: 38 raiders killed a retinue of 20 to a man): `thinkDefenders` reckons the band's strength against yours with the sum auto-resolve uses (economy.js `power`, now shared with world.js). If your soldiers alone are weaker than the band, the whole village is called out at once ("Outnumbered: the whole village is called out."), so soldiers and people go out together, the people behind. If even the two together are under four-fifths of the band, they keep to the keep (and walls) and meet it there, not in the open, until they are on the stronger side again: "Too many to meet in the open: falling back to Ashford's keep." The same line shows under Hold, which keeps its place anyway. Both lines, and the "go out" and Hold lines, also go to the world log ("Ashford: …") when you are not in the village (`onNote`). A village nobody watches no longer hands its foot soldiers to the general AI (`thinkAI` runs ahead of the militia and a retinue so sent died to a man); only bowmen, engines and a stormed place's walls still use it. Measured on seed 7, 12 runs each, no orders, 38 raiders: villagers lost median 0 (0–3) watched and 1 (0–3) unwatched, nothing burned, the retinue keeps 3–10 of 20 (before: 13 lost, one building burned, the retinue dead). 60 raiders (8 runs): 25 villagers lost (21–30), 2–3 buildings burned, the retinue dead (old code: 23, 0–1 burned). 80 raiders (8 runs): 22 lost, 3 burned, the retinue dead (old code: 23, 3 burned). A band that large beats the village either way; falling back did not make it better. Played by hand on seed 7 with 38 raiders: nothing burned, no villager lost, the retinue 20 to 8. A second 38-raider raid straight after, with the village unwatched and the retinue down to 9: the lines reached the world log, but 26 villagers were lost and two buildings burned (the retinue and people together were weaker than the band); it is a weakened village, not the 20-man case above.
  - **Hold says so** (QC, 2026-11-21): soldiers you ordered to Hold stand and watch raiders burn the village, as ordered; with a retinue on Hold a house burned and nothing was said. Now, once per attack, the village says it: "Your retinue holds its ground (Hold) while raiders burn the house to the west." (economy.js `thinkDefenders`, `holdSaid`). Played on seed 91 with the retinue on Hold and no other order: the line came once, a house burned, the outlaws got away with 13 wood and 53 gold ("nobody fell").
  - **The outcome line reads plainly** (the same round): "(0 of them dead, none of ours)" is now "nobody fell" when it cost nothing, else "13 of them fell, 2 of ours" or "none of them fell, 3 of ours" (world.js `toll`, for a band beaten off at a village, one that got away with plunder, or one beaten in the field).
  - **A band in the woods could not be ordered at** (the same QC): raiders with 60% of their men in trees and no foe of yours within 30 m are hidden from you (battle.js `updateSight`), so their banner is not drawn, a right-click on where it was sets no target, and idle soldiers do not answer them. That is right for an ambush in the field, wrong in your own village. A new `openGround` (the keep and 100 m round it, set by `receiveAttack`) keeps raiders on the village's land seen. A check, "raiders on the village's land are never hidden", fails without it. The militia take an attack order by right-click as ever (played by hand: a band of 16 in forced woods 80 m out, militia selected, right-click on its banner, target set).
  - After review (2026-11-21, seed 7). **The 3-to-27 swing was where the militia stood.** Formed 16 m in front of the keep, they met the raiders before the retinue whenever it held back or set off late: in 8 scripted fights with no orders they were hit first every time and lost a median of 26 villagers (23–31); with the retinue sent at once they trailed it by 23–27 m and lost 12 (5–21). Combat luck adds the rest. Now they form behind the soldiers and follow 18 m behind. Medians (villagers lost, over 8 to 16 fights each, on this code before and after the latest main): retinue sent at once 3 to 5 (1–9), sent when the raiders were 60 m out 5 (2–13), the village left to its governor 2 to 5 (0–6, nothing burned), and no orders 3 to 10 (0–26): left to hold the keep, the retinue nearly always dies, and how many villagers follow it is mostly luck. The militia were never hit first. Also fixed: a militia that broke as the attack ended stayed soldiers, so a save made at once dropped them (now they are sent home on the next second's think, before anything else, and every militia is home the moment the attack ends); a governor-run village's soldier AI ordered the militia about with its own regiments; followers stacked on one spot (now one move order for all); militia whose soldiers stopped were left standing in the field. Two checks guard this: no Muster or Stand down button at peace, and every soldier villager in a living, non-routing regiment at peace (both fail on the previous code).
  - Played by hand after review (seed 7, test slot). An assault of 44 on Ashford: Muster clicked, the retinue sent in by hand, the raiders routed; the 1st militia was made to break as they did, and 17 villagers ran for the keep within a second. Saved the moment the attack ended and reloaded: 37 people before and after, the standing militia laid down their tools on load, and `checks()` passed. A raid of 38 on Ashford, mustered and then left for the world map: the governor's retinue went in 100 m out and routed them, the militia followed and never had to fight, no villagers lost, the militia home at once when it ended. In an earlier run of the same, with a retinue of 5 left from the last fight, the retinue fell and the militia (then still allowed to go at anything within 30 m of themselves) fought on 100 m out and lost 22; that is what the 70 m-from-the-keep rule and the place behind the keep fix. Storming a rival needs no save fix: its militia are a head count, and saving waits for the fight to end.
  - **Hopeless odds: the people run or yield, and survive** (creator, 2026-11-22: a big host crushed villages whose militia "didn't surrender and just got crushed", Rookworth left with 7 people; "they should run and survive rather than all stay to get massacred"). One rule for your places, a rival's and the free folk's ([src/world/militia.js](src/world/militia.js)):
    - **No turn-out when hopeless.** If the garrison plus every one of its people is under a third of the attackers' strength (economy.js `power`, `HOPELESS` = 1/3, `outmatched`), the people stay in their homes. `turnOut` returns no one; your own village says "Too many to fight: the people of Ashford shelter in their homes rather than be cut down." (`Town.hopeless`, used by `thinkDefenders` and the governor). Outlaw camps, the north's strongholds and passes, and outlaws' or the north's own places fight as before.
    - **Walled or not, a place may yield.** `yields(p, attackers)` is the same test. Left to numbers (your auto-resolve, a rival's assault) the place yields without a fight. Its garrison marches out under arms to its house's nearest place (`World.leave`, after the place changes hands), and the attack ask says so first. Stormed by you, a held place asks for terms within a second of the fight (battle.js `holder.hopeless()`; `checkTerms` now runs once a second on unwalled ground too). Your own village under an assault, not a raid, is offered "Yield on terms" in the same way, even with no soldiers left. Away from it, the world log says "Ashford cannot hold: go there to yield it on terms, or it fights on." The walled rule (breach, hunger, few men) is unchanged.
    - **One capture share for everyone** (`STAY`, `handOver`). The old 40 cap and the 50/70/80 split are gone. Taken by storm, 7 in 10 of the people stay; yielded (on terms, or starved out), 88%. This applies to you taking a place (`capture`, `wonStorm`), to a rival taking one (`tookBy`) and to your place falling (`fall`). The rest fled, not died: a house's people go to its nearest place (next bullet). Free folk's, while the place is fed, safe and has room, drift home over about three minutes ("18 of Rookworth's people fled; they will come back if it is fed and safe."). Those still away after ten minutes have settled elsewhere. A town's `fled` is saved.
    - **Nobody made up** (Orchestrator, 2026-11-22: "never invent people"). A place taken keeps only those who really stay, even under six or none: the old floors are gone (a town of at least 6 for you, a holding of 5 for a house, 10 for outlaws and the north, and the same for your place falling, buying one on terms, taking one back from a vassal and looking round a vassal's). A floor on deaths (hunger 6, a siege's starving or a burning 8, the dead after a fight 5, a sealed mine 8) only stops the losses, `min(floor, people there)`, so it never adds anyone. A place under six people (`economy.js FEW`) draws families to its empty houses at half pace or better, bare larder or not, for you and the houses alike (`settleRate`'s `few`), so an emptied place fills again. `checks()`: "a place of 3 taken keeps only those who stay, and a town of 0 to 5 still grows and builds". Measured on seed 7, Redgate taken with 3 people (2 stay) or none: your town has 6/11/17/22/28 people (from 2), or 4/9/14/20/26 (from 0), at minutes 3/6/9/12/15, and its governor raises a mill, a bakery and a storehouse; a house's place goes 7/11/15 (from 2), or 4/8/12 (from 0), at minutes 3/6/9, and then about 54 at minute 11, when the 52 men of its new garrison run its stores dry and 34 of them, unfed, stand down to its fields (`standDown`).
    - **To their nearest friendly place** (creator, 2026-11-22: soldiers run off "TO THEIR NEAREST FRIENDLY VILLAGE, and some militia (regular villagers) too IF THEY ARE PART OF A FACTION... the people are running from me, their rival lord. Obviously some still stay"; and "dont do stuff with caps"). One path, `World.leave`, for you taking a place (`capture`, `wonStorm`), a rival taking one (`tookBy`) and your place falling (`fall`), by hand or by numbers. `kinOf(side, p)` is the house's nearest other place with people (yours too), by a road through no enemy's place (`safeFor`), which would stop its men (`moveArmy`), so a fleeing band never halts to storm a place on its way. Free places are passed, as a rival's armies always did; yours now pass them too when falling back, instead of stopping to ask whether to attack. Free folk, outlaws and the north have none, and neither does a place cut off from the rest.
      - **Its men.** The garrison men who got away go there as a band on the map, which can be caught, and join its garrison when they arrive. By numbers, those are the beaten garrison's survivors. Stormed by hand, its broken men run off the field toward that place: `holdKeep`'s `homes[1]` faces it, not the far side, and the men who leave the field (`disbandAtHome`) or are still running when it falls are counted. On terms, the whole garrison marches out there. Drafted men are the place's people under arms, so they go the same way. A regiment under 3 men walks with the people instead.
      - **Its people.** The same `STAY` share stays (7 in 10 by storm, 88% on terms), with no cap. Those who fled walk to that place and join its people over about three minutes (`militia.js takeIn`, the same drift as the fled coming home: they need it fed and safe, but come in crowded or not, having nowhere else). They do not drift back to the place they left. The log says "18 of Hollwick's people fled to Coldden with its garrison." A town that takes them in says "One of those who fled Hollwick has come to us."
      - **Nowhere to go.** A free village's men, or those of a house with no other place, stay on as its people, and its fled drift back as above. Your last place lost, your men are lost with it.
      - Measured (seed 7, Hollwick made a house's village of 60). You storm it against a garrison of 20 spears, with 40 spears, 12 bows and 12 men-at-arms:
        - auto-resolved: 26 stay, 11 flee to Coldden, and a band of 5 marches there;
        - by hand: 42 stay and 18 flee there; the garrison was cut down to the last man, so no band.
        - With 55 men (40 spears and 15 bows) against 70 spears, 20 bows, 20 men-at-arms and 15 horse: auto-resolved, 27 stay, 12 flee and a band of 15 goes; by hand, 38 stay and 18 flee (with 2 strays), and a band of 5 bows goes.
        - As a free village: auto-resolved, 29 stay and 13 drift back; by hand, 43 stay and 18 drift back.
        - Your own village of 60 falling to a host by hand: 42 stay and 18 go to your other place.
      - 120-minute sims (engaged bot, seeds 3, 7, 11, 21, 42 and 91), against 7dc1ef6. Rival houses' people at minute 120: 968, 928, 1,125, 894, 964 and 1,182, against 1,084, 1,028, 1,059, 998, 857 and 1,116. That averages 1,010 against 1,024, and each seed's own game runs differently either way. Rivals' places are 26–30 in both. On seed 7, 41 people fled to kin over the game and all arrived.
    - Measured (seed 7, a village of 60 with 20 spears, a host of 120 levy spears, 20 men-at-arms, 20 knights and 30 crossbows): yielded, 53 stay and 7 drift back. Fought to the end, 42 stay and 18 drift back. On 49c6463 the same host's auto-resolve left 21 of 60, and a storm that cut its 60 militia down left 28. The same holds for a rival's host and for your own village of 60 falling to one. A fair fight (40 spears and 12 bows against it) still turns the people out and costs real people: won, 25 stay and 10 drift back (18 before); beaten off, 43–46 are left.
    - 120-minute sims (scripted passive and engaged bots, seeds 7, 21 and 91), this build against 49c6463. Rival houses at minute 120 held 26–30 places and 941–1116 people, against 28–31 places and 797–1083; at minute 60, 23–25 places and 821–1003 people against 22–26 and 782–979. Passive players fell later: minute 55 instead of 40 on seed 7, minute 91 instead of 57 on seed 21, and seed 91 survived in both. Engaged runs survived in both.
    - `checks()`: "militia: a place's people turn out when outnumbered, and stay home against hopeless odds", "yield: an unwalled place yields on terms against hopeless odds, yours too, and its garrison marches out", "capture: the same share of people stay for every house, by storm or on terms, and the fled come home", "flee to kin: a lost place's garrison and fled people go to its house's nearest place; free folk stay". They play on throwaway worlds of seed 7 and put the live houses back. (Battles' militia scatter, 49c6463, was reverted in 911591b: routed storm defenders leave the field at `homes[1]` through `disbandAtHome`.)
- Bandit raids from 5:00, growing with each wave (archers from wave 3). Villagers flee to the keep. Raiders burn what they reach and leave after three fires or about 2½ minutes. If the keep falls, the game is lost.
- The lord's retinue of 20 swordsmen costs no villagers. You can send it to work: the men become villagers and their 20 swords and shields go to the nearest barracks (or the keep), so a barracks can arm them again as a levy.

**Sound** (`src/audio.js`, `assets/audio/`), 2026-11-19:
- Free music and sound, all CC0 or CC-BY, about 17 MB. Every file's source, author and licence is in [assets/audio/CREDITS.md](assets/audio/CREDITS.md), shown with the Quaternius models on `credits.html` (linked from the menu, each page's help and the sound panel).
- Music crossfades by mood: building (four tracks in turn), tense when raiders or an enemy are about, battle, siege (an assault on a keep), victory and defeat stingers, and the world map. Most tracks are RandomMind's CC0 medieval series; Kevin MacLeod's CC-BY tracks fill the gaps.
- Effects are heard from the camera: quieter with distance and zoom, panned left and right. Clashes, bows and arrow hits come straight from the battle; war cries when a regiment closes, a scream when one routs; chopping, picking, hammering, crates and a finished-building chime from the village; horn and drums when raiders come or a levy is raised; fire when raiders burn a building. Beds for village, forest, wind, battle din, marching feet and fire are mixed by what is on screen.
- At most 24 sounds at once, and a few of each kind; a louder sound replaces the quietest. Villages you are not watching stay silent.
- Second pass, 2026-11-20 (about 19 MB in all): sieges sound boiling oil, sappers digging and mines collapsing, a burnt bridge falling into the river, and a parley horn when a duel or terms are offered. Duels gasp at the challenge and cheer at the deciding blow; a lord rides in to a fanfare and a neigh. Dogs bark, Norrhold axes thud on shields and javelins whoosh instead of bows. Beds for cavalry gallop, armour clinking by how heavy it is, wading at fords, and rain, fog, night and the winter blizzard. The realm: coins for hiring, buying and caravans, a cart setting out, a wax seal for decrees, a quill for spy reports, scroll for choices and works, bells for great works, the cathedral and victory, a drum boom for wars, factions and coalitions, an angry mob for revolts and unpaid mercenaries walking out, and a feast in the village. The realm's sounds go through `world.hooks.sound`, so the world files stay free of audio.
- Third pass, 2026-11-21: orders and charges are heard (grunts and armour, a yell over a crowd), blows add three more hits to the clash, a building site passing a third of its work thunks, panels turn a page and close like a book, unlocks chime, greyed buttons knock, petitions close a door. Rank-ups and titles reuse the fanfare (with the horn for a rank); the coronation is a choir swell with bells after it; a seat changing hands is a slowed bell toll under a low drum; outlaws sound a low horn, a siege's end the parley horn and a cheer; the militia's muster is a bell and a crowd. Beds: men running (the march sped up), swimming, birds over a village and a breezy map. The village has its own small sounds, placed at the building that makes them: saws at carpenters and bowyers, hammer and anvil at smiths, a mill wheel, farm animals and a rooster by day, the chapel bell, thunder in rain. Beyond a name, `audio.js` warns once on a missing file or sound, `audio.status()` counts plays dropped, and `then:` layers a sound after another. Tools to rebuild the files are in `tools/audio/` (they need ffmpeg and numpy). The `lastPlayed` default was -9 s, which silently dropped any sound with a gap over 9 s on its first play after load; it is now far in the past.
- Fourth pass, 2026-11-21: the Freesound CC0 sounds and the rest of the scout's are in. Trebuchets and catapults (the engine's own shot), a ram's strike (splintering wood over the gate), every man who falls, more sword and shield clashes, a second charge shout, more horse sounds, a pig, a second thunder. A big battle adds the battlefield loop under the din; winter marching adds snow steps; a market has its street bed; children by day. **The hour** (`hour()` in audio.js, from look.js `dayOf` on the campaign clock): crickets and an owl fade in with dusk (a distant owl calls now and then in a village), birdsong and the village bed fade out, the village goes quieter after dusk, a rooster crows once at dawn and the birds swell then. The map's night bed and the birds follow the same hour. Test pages with no campaign clock stay at noon. Left unwired because the game has no such event: ballista loading, tree falling and creaking, the well bucket, sea waves, light rain, a chainmail step. Levels are by the numbers only; nobody has listened.
- 🔊 in the top bar: master, music and effects volume and mute, remembered in the browser. Sound starts on the first click.
- Hooks in other files are one line each and marked `// audio`. `audio.status()` in the console shows what is playing.

**Battle test** (`battle.html`), 2026-11-18:
- 9 regiments a side (spears, swords, archers, cavalry), about 1,200 soldiers, with a keep and village at each side's end of the field.
- Total War–style orders: box select, right-click to move or attack, right-drag to draw a front line. You can pause and still give orders.
- Selection: a box catches a regiment by its banner or any of its men; Shift, Ctrl or ⌘ adds or takes away; a double-click selects every regiment of that kind on screen. Ctrl+1–9 makes a control group (its number shows on the cards), 1–9 selects it and twice looks at it. − / + step the game speed; the screen edge pans like WASD. A storm's deploy countdown runs in real seconds whatever the speed. At a wall or gate only the front rank strikes, so a palisade gate takes two regiments about 12 s.
- Melee between individual soldiers; arcing arrows that can hit your own men; cavalry charges that braced spears stop from the front.
- Morale, flank and rear hits, and routs. Routers can rally once in the field; otherwise they run to their keep, regroup and come back under orders.
- Strategic zoom with banners that stay a fixed size on screen.
- URL options: `?seed=123` for a fixed map, `?scale=4` for four lines a side.

**Walls, sieges and the new army** (battles workstream), 2026-11-19:
- **Walls**: palisades and stone walls, towers and gates, each stretch with its own hp. In a village the Defences panel lets you drag out a wall, click towers and gates onto it, rebuild broken stretches, cut a gate into a wall or pull a stretch down for part of its cost. Walls are paid for when placed, and masons build them over time (more masons as the village grows). Villagers and your men pass your own gates; enemies have to break in.
- **On the walls**: right-click your own wall to man it. Men climb up by towers and gates. Archers shoot further from walls and furthest from towers, merlons stop many arrows, and men on the wall beat climbers and anyone hacking at the wall below.
- **Breaking in**: rams on gates, ladders on quiet stretches (defenders push them down), mangonels and trebuchets throwing stones that also hit buildings, and axes on palisades. A gate is forced open by attackers who get inside, and retaken by its owners.
- **Orders at walls with no way in** (2026-11-21, playtest round 2): an attack on men behind shut gates, a move to a spot inside enemy walls, or a Charge all send foot to break the nearest gate they can reach first (one gate for the whole order, so nobody breaks through alone), then carry on; each says so. Charge with nobody ahead takes the nearest foe within 160 m, or says nobody is near enough. The attack prompt's blue default follows its odds (world.autoOdds): Auto-resolve when likely to win (0.65 or better), Pull back when likely to fail (under 0.35), else Storm it. An AI storm with no ram, ladders or throwers re-staffs a mine whose diggers were called off, and takes axes to a stone gate after two mines are broken into.
- **New units**: crossbowmen, light and heavy cavalry, men-at-arms, knights, sellswords and hired crossbows (paid in gold), and household men. Each has a role, the kit it needs and a cost in goods for engines.
- **Captains**: one named captain per army rides with a regiment, giving a small bonus to morale and fighting. He gains levels over battles and can fall.
- **Orders bar**: formations (line, tight, loose, wedge, schiltron) on N/T/L/V/X, Charge (C), Hold (G) and Fire at will (R).
- **AI**: attackers camp, bring up engines, ladder where the walls are thin and storm once there is a way in. Defenders man the walls facing them, answer ladders and sally against engines. Siege hosts that attack your village do the same.
- `battle.html?mode=siege` storms a stone fort; `?mode=defend` holds one. At `?scale=4`, about 5,000 soldiers run at 5–7 ms a step.

**Terrain matters in battle** (battles workstream), 2026-11-19, roadmap section 5:
- **High ground**: fighting uphill is harder and a downhill charge hits harder; archers reach up to 30% further from above and 15% less from below. A holding AI army first takes the best rise near it.
- **Woods**: copses stand in the open ground between the armies. A regiment mostly inside one, with no enemy within 30 m, is hidden from the other side until it fights or shoots; the first blows from hiding are an ambush (a morale shock and better hits). Trees slow foot, slow horse badly, break formations and blunt charges.
- **Rivers**: about half of test fields and two in five campaign field battles have one. Deep water is very slow and a bad place to fight; fords are shallow; a wooden bridge crosses dry. Regiments march to the best crossing in formation (see *Gaps* below), unless it is more than ten river-widths (about 70 m) out of their way: then they swim straight over, slowly and badly placed if caught in the water, and the regiment's card reads Swimming (the Orchestrator's ruling, 2026-11-21). To make them use a crossing, order them to it first (riverWay in battle.js). A river with no ford or bridge left is swum, and the game says so. Otherwise nobody steps or is shoved off a bank, ford or bridge into the deep channel, chasing a foe or in the crush of a fight: he slides along the bank or holds at the edge (routers aside). Orders to a spot in the water are moved onto the bank (keepDry). Burn bridge (B, or the orders bar) sets one alight from your bank; it falls in about 40 s.
- **Gaps** (decided 2026-11-20, the creator: "regiments should be more dynamic"): a regiment keeps its formation all the way to a gate, breach or bridge, never forming a column when ordered. At a gap narrower than its front, only the men who don't fit change step: the files that fit walk straight through, the outer files of that rank fall in behind them (middle men first), and the ranks behind stand in their files and step up a rank at a time. Each man past the gap steps out to the side, along the far face or bank, until his place is clear of it, so the block fills out again from the front; the front walks on only as fast as the gap lets men through. Own gates are open to their own side in the path grid (the gate posts used to close the door entirely).
- **Fatigue**: fighting, charging and running tire a regiment (about 30 s of hard fighting spends it); standing still it recovers. Tired men walk slower, hit and guard worse and charge weaker, so fresh reserves win. Cards show Tiring, Tired or Exhausted.
- **Limited arrows**: about two minutes of shooting (24 arrows, 16 bolts a man). Empty bowmen refill at camp or, slowly, on their own walls; the AI sends its empty bowmen back. Cards count arrows.
- **Deployment**: field battles and storming a fort open with time stopped and your ground lit gold; right-click sets regiments down at once anywhere on it, then Begin battle (Enter). `?deploy=0` skips it.
- **Weather**: about 60% clear, 25% rain, 15% fog, the same for both sides. Rain: bows reach a fifth less and miss more, and heavy ground slows horse. Fog: no one sees past 70 m. `?weather=` picks one in the battle test.

**Wish-list battles** (battles workstream), 2026-11-19:
- **Veterans**: regiments carry `xp` and a rank (Green, Blooded, Seasoned, Veteran): one good battle bloods men, about three season them. Each rank hits a little better, holds longer and tires slower. Campaign armies keep it between battles.
- **Your lord in person**: `setLord()` puts a lord (or a lady, with her own model) in the field. His army fights and holds a little better, more so near him; if he falls, every regiment is shaken.
- **Sieges**: men on gates and towers pour boiling oil; foot dig mines (U) that bring a stretch down, and defenders who hear one counter-mine it; night (`?weather=night`) hides armies past 45 m and emboldens sallies; a beaten garrison asks for terms; a starving one (`setHunger`) breaks sooner. The siege AI digs and counter-mines too.
- **Champion duels**: a challenge you can accept or refuse; lords, captains or a champion fight in the open while the armies watch, and the result shakes or lifts each army, or settles the battle.
- **Norrhold's host** for Part 2: axemen who break shield walls, javelin men with four heavy javelins, and war dogs. About even with an equal southern host. `?enemy=norrhold`.
- **For Realm**: `unwatched()` runs a fight under its captain or garrison in slices; captains earn traits in battle (steady under arrows, stubborn, reckless in the charge, a hard killer, quick to fall back, hated by a house) and keep a memory list.

## The full game (decided 2026-11-18)

The creator answered the big design questions for building the full game in one long push. These answers lead; anything left open is Claude's call.

### The hook

**One living realm.** Every village is a real place that keeps running whether you watch it or not, every soldier is one of its villagers, and the map, the town and the battle are one game with no loading screens. Only the place you are looking at is drawn; the rest run as cheap simulation. **Your attention is the scarce resource**: while you hold Ashford's walls by hand, your other villages carry on without you.

Second: **sieges with grandeur**. Wars build up: scouts and raiding parties first, skirmishes over villages and supply, and then the great army arrives and lays siege. Skirmishing early should pay (weaken their supply, kill their raiders, burn their camp) so the siege is not just a wall of men.

Third: **named rival lords** with traits and taunts.

### The feeling to build toward

**From village mayor to king.** You start hands-on, like Age of Empires: placing every hut in one clearing and arming your first 30–50 spearmen. You finish as a king: your people strong and wealthy, a city you built, armies in the thousands, and your enemies beaten. Each step up must feel bigger and crunchier, never just more clicking.

**The scale ladder.** Every rank changes what you handle by hand and how big things get:

| Rank | You hold | Your armies | What you do by hand |
|---|---|---|---|
| Reeve | One village | 30–50 men, a few regiments | Place every building, raise each levy |
| Lord | 2–4 places | 100–200 | Your seat by hand; other villages run themselves; the first wars |
| Count | 5–10 | Several hundred, a captain per army | Order levies raised across villages in one go; field armies |
| Duke | 10–20 | 1,000+, bigger regiments | Plan campaigns and sieges; zoom in for the battles that matter |
| King | Most of the realm | Thousands, several armies | Command the realm; the city is your showpiece |

The tools grow with the rank: regiments get bigger, levies can be called from many villages at once to a muster point, captains run armies you don't watch, and the battle view draws thousands (full detail near the camera only).

**Part 2.** Uniting the realm is not the end. The victory screen cracks and falls apart: the land beyond the edge of the map opens, and a great foreign power invades. Part 2 is a war, not a unification. The invaders can't be bargained with (no diplomacy), they raid hard and bring huge hosts, and you meet them with everything you built.

### Decisions

| Topic | Decision |
|---|---|
| Campaign | One map of 25–40 places, 4–6 rival houses, 6–15 hours. A sandbox with a light tutorial opening. |
| Winning | Be crowned: press your claim as a duke, bring every great house to back it (by its deed, by war or its knee) or break it, hold Kingsbridge and see off the pretender ("The crown costs deeds"). |
| Ending | After the victory screen, pressing Next shatters it and Part 2 begins (see above). |
| Tone | Grounded medieval, stylised look, no magic. |
| Sieges | Stronghold style: free-placed walls, towers and gates; ladders, rams, catapults and trebuchets; defenders fight from the walls. The pack's first keep model reads as a fort, not your main keep. |
| Supply | Simple: armies carry **food**. Wagons bring more from your villages; starving armies desert. Wounded men recover with food and rest. |
| Money | Gold from taxes and markets. Most things cost goods; gold comes in for upgrades, mercenaries, retinues, elite pay, market goods, feasts, great keeps, stone walls and masons, and diplomacy. Nothing buys power directly (no buying men from free villages, faster building or bribed garrisons). |
| Mood | Each village has a mood from food variety, housing, taxes and war losses; mood drives growth. |
| Rivals | Real factions on the same rules (taxes included), simulated cheaply when unwatched. About six named lords with traits and taunts (builder, raider, turtler, schemer…). Stronger than you at the start, then three stages: Settling, Expanding, Contending (see below). |
| Diplomacy | War, truce, peace, alliance, tribute, vassals and **marriage alliances**. |
| Threats | Bandit camps early, rebellions when mood is low, the invasion at the end. |
| Fog of war | Yes, on the world map and in towns. Scouts and watchtowers reveal. |
| Places | About six kinds, each with a speciality: village, castle, mine, ford, monastery, market town. Army camps can grow into holdings. |
| Chains | Add gold and markets, leather and armour, horses, bread and a siege workshop. Elite units take long chains: ore → iron → mail → armour for knights. |
| Upgrades | Buildings level up with the village's population and gold. |
| Unwatched villages | No standing orders: a governor quietly keeps producing and building sensibly. |
| Battles | Levy spears, swordsmen, archers, crossbows, light and heavy cavalry, men-at-arms, knights, siege engines; retinues and mercenaries as elites. One named captain per army who levels up and can die. Formations, charge, hold, fire at will. Up to about 2,000 on screen. Ways to queue and raise troops at scale. |
| Art | The Quaternius picks everywhere; Codex for portraits, heraldry, a painted world map and UI while it is available. |
| Audio | Free music and sound (CC0 or attribution) with a credits screen. |
| Platform | Desktop browser. Not shareable yet (no GitHub Pages). |
| Spending | Never spend money. Free assets may be downloaded freely. |
| Testing | Other Claude models do quick playtests and give their thoughts; no big balance sweeps. |
| Parked | Seasons and winter. A **Claude director**: later, with an API key, Claude occasionally reads a simplified summary of the game and turns a few dials (a rival's mood, an event, an invasion's timing). Build the game so its state can be summarised and those dials exist. |

### Workstreams and who owns which files

Several sessions build this at once. Each owns its files; small hooks into another's file are fine, but keep them small and pull before pushing. Everyone commits to `main` in small, playable steps.

| Workstream | Owns |
|---|---|
| **Realm** (world, rivals, diplomacy, supply, villages' economy, campaign UI) | `src/world/world.js`, new `src/world/*` logic files, `src/economy.js`, `src/townhud.js`, `src/campaign.js`, `world.html` |
| **Battles and sieges** (walls, gates, towers, siege engines, new units, captains, formations) | `src/battle.js`, `src/ai.js`, `src/controls.js`, `src/hud.js`, new siege and wall files, `battle.html` |
| **Art** (models, the look, Codex briefs) | `assets/`, `tools/`, `src/models.js`, `src/view.js`, `src/townview.js`, `src/world/worldview.js`, `src/stage.js`, `src/terrain.js` |
| **Audio** | `src/audio.js`, `assets/audio/`, the credits screen |

### Order of work (Realm)

1. A generated realm of 25–40 places of six kinds, 4–6 houses with named lords, fog of war.
2. Rival houses that hold real villages and wage wars that build up: scouts, raids, skirmishes, then a siege army.
3. Diplomacy with relations, marriage and the diplomatic win; the shattering ending and invasion.
4. Food supply, wagons, desertion and wounded.
5. Village mood, gold, markets, the new chains, building levels and the governor.
6. Saves, the tutorial opening, and Claude playtests after each step.

## Side project

A simpler, high-level strategy game in the vein of War of Dots or Line Battle: armies as tokens on a map, fronts and supply. It is an original design built in parallel, in `fronts/`. **This deeper game takes precedence.**

**Marchfront** (built 2026-11-18) lives in [`fronts/`](fronts/) and is playable: one map (the Sundered Vale), one AI opponent with three difficulties, pause and speed controls, and a win by taking the enemy capital. Armies claim land as they move, supply runs from the capital through held land, towns have garrisons, and terrain and digging in shape every fight. Plain JavaScript and Canvas 2D, no build step. Rules, AI, controls and test notes are in [fronts/NOTES.md](fronts/NOTES.md). Ideas from it that may carry over here: supply as connected held land, and armies painting a front as they move.

## Playtest fixes (2026-11-19, from the full seed-7 campaign)

- Levies are still villagers, but the headers now say so: "17 at work · 76 under arms", and the world panel counts soldiers with how many of them are levies. A keep never shrinks back when levies march out (town.keepPeak).
- Mustering a garrison with no spare food is a loud warning, and the Muster button says how long the food will last.
- While you command a fight (in a village or in the field) and for five seconds after it ends, events, news and houses' proposals wait; alarms and road encounters still come (2026-11-21: a capture is no longer buried under the next event). Houses' proposals are at least two minutes apart across the realm; one house demands tribute at most every 30 minutes, and never within 15 minutes of making peace with you.
- A new vassal brings a household (12 men, plus one for every eight people, up to 30) when you leave too few to hold the place, and the grant buttons warn when an enemy is already marching on it.
- Governors put up a barracks from 40 people (they still never raise men), and find work for idle hands: woodcutters, a quarry, hunters, then farms.
- Shields stop at 60 in store by default; other arms have no limit.
- Hiring a bandit band always costs more than paying it off. A company is offered at the wage it will draw once hired at full strength.
- A place's name label on the map can be clicked and right-clicked like the place; the label you point at wins over a neighbour's model nearer the cursor (2026-11-21). A drag whose mouseup is swallowed no longer leaves the map following the mouse.
- Messages have two places, each said once (2026-11-21): the line at the top is news (the chronicle's latest), the toast at the bottom answers what you just clicked. A news line the toast is already saying is left out. Finished goals wait out a fight and its calm like events, then come one at a time (Orchestrator, 2026-11-21). The map's top bar never keeps a fight's "men standing" line once you are back on the map (a check in checks() watches for it).
- Small windows (QC, 2026-11-21): below 1200×720 the panels shrink to 85% and the top bar packs tighter, below 800×600 to 70% (CSS zoom, one rule in style.css); the 3D view and its labels keep their size so clicks land where you point. When the panels shrink the top bar packs tighter (the battle numbers wrap, help shows as "?") and the battle's deploy bar wraps under it. checks() fails if the top bar has to scroll.
- Playtest round 1 fixes (Orchestrator's list, 2026-11-21): Space pauses and resumes even after a toolbar button was clicked (the focused button no longer presses itself again). A building in hand that can't stand where the cursor is says why beside the cursor. A quarry, mine or lodge with nothing left to work frees its workers to find other work, says so once, and reads "worked out: move it or pull it down"; nobody is sent back until there is something to work (game breeds back). In Needs you a hungry village is at the top, with why: mouths against working food places, and how many are worked out or unmanned.
- The Storm prompt warns when the place is walled and the army brings no ladders, ram or engines.
- In a storm, ladders, rams and engines ordered onto an enemy wall go for the wall, even with its defenders standing on it.

## Walking pace (decided 2026-11-21: "B: walk and run")

The creator chose option B after seeing all three in the viewer. It replaces option A (units jogging at the game's paces).
- **Walk by default.** Normal movement is a walk, about 1.5–1.8 m/s for villagers and for soldiers in formation, so the walk clips plant their feet.
- **When units run.** Running is for charging, fleeing and routing, and for a Run order: double-click a move target, or the Run toggle on the orders bar (with its key shown). Running tires a regiment through the existing fatigue rule.
- **Roads.** Roads keep their speed bonus: villagers on a paved road walk briskly or jog, so roads matter more.
- **One place.** The paces live in anim.js and Art's pace table, and gaits still come from measured strides.
- **Tempo doesn't halve.**
  - The economy keeps its 2.5-minute farm timing and growth targets by adjusting work and carry amounts, not walking speed.
  - **As built** (economy.js, 2026-11-21): villagers walk at 1.6 m/s instead of 3.4, so each trip brings back more. A trip yields wood 4 (was 2), stone 3 in 6 s (2 in 8), ore 4 in 8 s (2 in 9), a hunt 6 food, 4 feathers and 2 hides (3, 2, 1) and takes 24% of a patch's game (12%), a farm 4 food in 8 s (3 in 10), flax 3 (2). A hauler's crate holds 20 (10). Measured on a scripted 25-minute opening, seeds 7 and 3, against the old walk: each worker brings in 98–100% of the old wood, 105% of the food from farms, 94–108% from hunting, 87–101% of the stone and 104% of the ore; the village reaches 40–42 people (42 before), with the same wood (987–1189 against 1032–1206), stone and ore. Rivals' and stewards' places count no walking, so they keep the old yields (holdings.js `OLD_YIELD`): ten minutes of six places on seed 7 match the old build to the unit.
  - Battles re-checks march-to-contact times and the storm countdown.
  - World-map travel times don't change; only the figures' animation follows.
- **Battles, as built** (battle.js `running` / `gaitPace`, 2026-11-21): a regiment walks at its pace-table walk (1.6 m/s on foot until Art's pace.js lands) and runs at its full speed when it's told to Run (the Run toggle, Z), when the order was a double right-click (that order only; the next plain order walks), and when it charges, routs or closes within 30 m of the regiment it's attacking. Men behind their place still catch up faster. Running costs the old march fatigue; walking costs almost none. The AI runs its attacks, its advance from beyond 110 m, its horse, a fog feel-forward far from the enemy, and a storm. Tempo against the old jog (AI on both sides): open field, first contact 18.5 s against 18; fog, the same; storm, the first blow on the gate at 17 s and first contact 24.6 s against 24.7, half the army fighting at 53 s against 41. The storm countdown is real seconds whatever the speed and doesn't change.
- **Done means** the village, a field battle, a storm and Muster are played by hand in a visible pane, with no skating at ½×, 1× and 4×, and checks() clean.

## Rivals' pace and gold (decided 2026-11-19)

The creator: rivals start stronger than you but take a slow road to conquest, and grow more aggressive until they play to win from where they stand; you close the gap, then get attacked. Gold should matter, but nothing should buy power outright.

- **Start**: each house begins with 40–80 men against your 20 (seats 32, other places about 14; down from 120–145). A settling house keeps half the usual men at home and at most about 30 in the field.
- **Stages** (rivals.js `STAGES`, `climb`), per house, never going back:
  - **Settling** (to about minute 20): builds up, clears outlaw camps, takes one free village next door (within a short march), declares no wars, and hires no companies. If already at war with you it only raids.
  - **Expanding** (to about minute 40): free villages further out, one every fifteen minutes or so; one war at a time, on the weakest neighbour; an enemy's place only where it is weakly held (a quarter of the house's strength), never a seat or Kingsbridge. Elsewhere it skirmishes with raiders.
  - **Contending** (from about minute 40): the old full behaviour, plus it goes for whoever leads the realm (you or a house), pushes for Kingsbridge, and only contending houses join a coalition against you.
- **Pace**: Dunmore and Varn move up a quarter sooner, Carrow and Stonemere 30% later. The title page's Rivals option scales the stages (Gentle 1.35×, Fierce 0.7×) and no longer changes how often houses raid or how big their hosts are.
- **Your growth moves them up**: after the first six minutes, a house whose strength you reach three quarters of moves to Expanding, and one you match moves to Contending. A fast player draws the fight sooner; a slow one gets more time but falls behind.
- **Rival tax**: rivals tax as you do at fair taxes (0.012 gold a person a second; merchants 1.5×), and the northern host too. The 0.004 rate is gone.
- **Gold sinks** (all on the campaign):
  - **Elite pay** (treasury.js): men-at-arms 0.6 gold a man a minute, knights 1.5, wherever they stand, for you and the rivals alike. Unpaid for 45 s they grumble; after 150 s a company stands down every 30 s, the smallest first. A rival house drills any of its men in its hall (not only veterans) once it is expanding and has 600 gold, and its hall holds 24 elites for every two places it holds.
  - **Market goods** (treasury.js `WARES`): a market town you hold or are at peace with sells 10 iron (80), 5 horses (150), 40 grain (60), 5 mail (160) or 5 swords (70). Each lot you buy there raises its price by 15%, settling back about 9% of the base a minute. A cart takes the goods to your nearest village and can be robbed. Rival houses buy there too, for their own stores, at the going price.
  - **Feasts** (economy.js `FEAST`): 2 gold a villager (at least 60) for +15 mood for five minutes, once every ten minutes.
  - **Great keeps** (economy.js `KEEP_RAISE`): the keep grows to level 3 with the village; level 4 (100 people, 300 gold, 80 stone, 30 planks) and 5 (150 people, 720 gold, 160 stone, 40 planks, 10 iron; 500 and 1,200 gold until 2026-11-22) are raised for gold, each with homes for 10 and +4 mood. Older saves keep the keeps they had; a captured place keeps its lord's.
  - **Stone walls cost gold** (walls.js `WALL_COSTS`): 10 gold a stretch, 30 a tower, 15 a gate, for the masons. **Hired masons** (80 gold, three minutes; Defences panel) double the crews and mend damaged walls and towers while no one is fighting.
  - **Diplomacy**: a marriage dowry grows with the house's strength (150 plus half its strength, to the nearest 50), and goes to the bride's house. A coalition can be bought off whole for three quarters of what buying peace from each member would cost, with the usual truce.
- **Seed-7 check (scripted runs, rival attacks resolved automatically)**:
  - Start: each house 52–63 men (strength 63–93) against your 20 (54).
  - A passive player (only the governor in Ashford): 13–14 of 34 places still free or outlaw-held at minute 30 (the old playtest had 6 by minute 37). Houses reach Expanding at 15–30 minutes and Contending at 37–60; the first war on you came at minute 40–51 and the first host at 55. Rival treasuries stood at 3–7k by minute 60 (the merchant house 13.5k), each house's elites drawing 22–28 gold a minute.
  - A fast scripted player (a free village every seven minutes from minute 6, with 20 men each): you pass every house by minute 15–20, so they move up early (Expanding by minute 10, Contending by 10–30); Varn declared war at minute 15, Penhallow at 38, and Varn gathered a host against you at 44. With a village every four minutes, every house was at war with you by minute 40 and hosts marched on your places from minute 50.
  - Still open: rival gold still builds up slowly (taxes at your rate outrun what they spend), and in the fast run the houses mostly skirmished you rather than send hosts until you held a large share of the realm.

## The early economy as a budget (built 2026-11-20)

The creator, after playing: the opening ran in a straight line to weapons and nothing pushed back. Now it is a budget of wood and people between woodcutters, houses, farms and new capability. The 14 approved items, as built (economy.js unless named):

- **Start** (`START_STOCK`): 60 wood, 12 stone, 60 food, 12 people (was 140 wood).
- **Food first**: hunting grounds are 40 m cells (`GAME`); each hunt takes 24% of a cell (12% before pace B, when a hunt brought back half as much), which breeds back over about 25 minutes, so the game near the village runs out. A hunter says how much game is in reach. A new farm brings in its first crop after 2½ minutes (flax 2), with its workers tending the field meanwhile; a farm yields 4 food a trip (3 before pace B).
- **People are the limit**: newcomers settle while the larder holds more than a meal a head (full speed at four), the village is content and its name is good (`settleRate`): about 1.2 a minute at best, as working adults. Houses only set the room. The stock panel says how fast newcomers come, or why none do, and hovering says why.
- **Name** (`REPUTE`): a chapel +0.4, a market +0.25, a well +0.15, ten quiet minutes +0.2; a raid in the last five minutes −0.4, cold hearths −0.3.
- **Firewood**: every hearth (the keep and each house) burns 1.5 wood a minute. Without it the hearths go cold: −12 mood and a worse name.
- **Settlers asking to stay** (events.js): from minute 5, then every 6–9 minutes, refugees (5–8; or take the strongest half, −3 mood), masons (3–4, with 25 stone) or foresters (3–4, with 30 wood). Only with room for them.
- **Upgrades add work places** (`UPGRADES`, `SPEED`): level 2 (15 stone, 10 planks) and level 3 (100 gold, 10 iron, 10 planks). Jobs grow with the level (two and three times the places; haulers one more a level), and each level works faster (×1.15, ×1.3), so a level 2 woodcutter out-produces two level 1s. Houses and wells don't upgrade. − / + on a building sets how many work there.
- **Paved roads** (`ROAD`, roadview.js): pick Paved road on the Village tab, click where it starts and where it ends; it carries on from there until Esc. 3 m wide, 1 stone per 3 m, up to 40 m a stretch, inside your land and clear of buildings. Anyone walking on it goes 1.5× as fast, and walkers seek roads out (roadnet.js, creator 2026-11-20): a road counts as shorter by its speed, so a walker steps onto it, follows it through junctions and crossings and steps off when that beats walking straight, and otherwise cuts across. The road network and its distances are worked out when a road is laid or lifted; each walker plans once a leg (about 0.2 ms with 48 stretches). In a test, haulers between a woodcutter and the keep walked a road laid 7 m off their straight line. Shift-click lifts a road for half its stone. The look is a plain stone strip for Art to dress (townview is Art's).
- **Deposits run out**: stone outcrops hold 500 (rich) or 220 (poor), ore deposits 320 or 140; about a third are rich (most, in mining villages). Hovering one says what is left; placing a quarry or mine says what is in reach. A worked-out deposit is gone.
- **Smarter hauling** (creator's playtest, 2026-11-20): a building site short of a fraction (firewood leaves broken logs in store, and a crate can come up short) still gets its last crate; it used to wait for ever at "9/10". Only food and bread are carried to the stores as they come, for the meals; other goods stay in the yard where they were made until it is 60% full (the creator: haul "unless they are in danger of filling up"). Workshops, building sites, the hearths' firewood and the cost of new buildings all draw straight from yards, never from building sites. The town panel says "without a job" rather than "idle": people without a job carry crates. A part-crate for a site is carried even when the store has less than a whole one. Walkers leave a road that runs through a wall (not a gate) and go the plain way: following it meant walking to the wall, round by the gate and back to the road. Checked with roads, without, and with a walled ring and one gate: every trip finished, none stood still. Walkers also step round any building in their way (economy.js `around`) rather than through it, the keep included; a farm's field is walked round too, except by its own workers. Two checks guard this (checks.js): no walker's road runs through a wall, and nobody inside a building.
- **Bottlenecks** (townlabels.js): a building stuck for six seconds says why above it ("No workers", "Waiting for planks", "Game hunted out"…).
- **Speed**: ½×, 1×, 2×, 4×.
- **A safe opening**: the first log line says the great houses are still settling their own lands, and the goals say while every house is still settling (nobody will march on you yet) and warn when one starts reaching out.
- **Rivals on the same rules** (holdings.js): their hunters thin the game, their hearths burn wood (a cold place builds a woodcutter first), and they grow by `settleRate` at a steward's middling mood (52) and the same name.
- **Openings tried** (scripted, Ashford, seed 7): a balanced plan (woodcutter, farm and hunter first, houses as room runs short) went from 12 to 42 people in 20 minutes; houses only starved by minute 5 and stalled at 14.
- **Seed-7 check after the change** (same scripted runs as in "Rivals' pace and gold"): the rivals' pace barely moved. A passive player: 14 of 34 places free at minute 30, houses Expanding at 20–30 and Contending at 35–55, the first war at minute 38; no rival place ran out of firewood, and rival places held 130–260 people a house by minute 55. A fast player (a village every seven minutes from minute 6): you pass every house by minute 20, Penhallow and Varn declare war at 12 and 17, and Varn gathers a host at 57.
- **A site doesn't wait for idle hands forever** (playtest round 3b, seed 91: a carpenter's site stood 6:34 to 13:00 because every villager had a job): after `BUILDER_WAIT` (30 s) with no builder, the site takes one from the job the village misses least (`leastNeeded`): a workshop that is waiting or has enough, then a spare hauler, a second woodcutter, any other workshop or gatherer, and a farmer or hunter last. Never the last farmer, hunter, woodcutter or hauler, nobody while food is short, nothing under attack. The site says so ("Under construction: builders taken from the storehouse", and one event), and the worker goes back to their old job when the site is done (if a place there is still free; otherwise they look for work as usual). Bench (Ashford, seed 91, balanced opening): 27 people at minute 15 against 28 without it, one hand taken.
- **The household guard is a lord's, and a drain** (creator, 2026-11-21: the first conquest is all home-grown troops; bought early for 150 gold it crushed the bandits, then became 30 free villagers): it unlocks at **Lord** (`town.householdRule`, greyed "From the rank of Lord" before), costs **300 gold** for 30 (`TYPES.household.gold` 10 a man, double), and draws a **wage of 0.4 gold a man a minute** (`HOUSEHOLD_PAY`, 12 a minute for 30, a little under a sellsword's 0.5) from the treasury like elite men (world/treasury.js `payElites`: unpaid, they grumble and then stand down). It **cannot be disbanded into villagers**: dismissing them, or "Let them go" when they are worn down, sends them away, nobody joins the village, and their kit leaves with them, as with mercenaries. The lord's own starting retinue is home-grown and may still go back to work. Rivals do not hire household guards, so there is nothing to change for them. `checks()`: Lord-only, the wage, no villagers from a disband.
  - **How many, by rank** (Manager, 2026-11-22): a Lord keeps 1 household guard, a Count 2, a Duke 3, a King 4 (world.js `HOUSEHOLD_CAP`). They are counted across the realm (`World.households`): every regiment of them with men left, in any village, any garrison of a town-less place, or any army in the field. One wiped out or let go frees its slot. A refusal reads "A count keeps 2 household guards (you have 2)", and the keep's hire button reads "Household guards 1 of 2". An old save over the cap keeps what it has but cannot hire until it is under; nothing is taken away. If a house ever hires them, `households(side)` already counts by its lord's rank. `checks()`: the cap at Lord, Count and Duke, and a lost regiment freeing its slot.
- **Gear comes back on every disband** (creator bug: "sometimes the shields and armour of troops don't get folded into stores"): the retinue branch racked only a sword per man, so shields, armour and horses were lost; the arrière-ban's end (`world/arriere.js`) dropped the regiment without racking anything. Now ONE path, `Town.disband`, racks `rackKit(r)` = `outfitKit(key, 1, gearOf(r))` (weapons, armour level, shield, horse) for every living man of a levy, an elite company (not since 2026-11-28: see Soldiers for life) or the retinue; the arrière-ban calls it. Dead men's kit is lost, as before. `checks()`: for every levy type, every armour level, with and without shields, kit out equals kit in.
- **Priority** (creator, 2026-11-21: "priority should be very simple"): one toggle, *Make it the priority*, on the card of any site or workplace; one priority per village, and setting a new one clears the old (so does finishing it or pulling it down). A prioritised **site** is first in `findWork` and takes up to 4 builders (idle hands first, then one more borrowed every 5 s through `leastNeeded`, so never the last farmer, hunter, woodcutter or hauler), and its materials are hauled first (`planHaul` rank −1). A prioritised **workplace** fills first and has its goods hauled first. Feedback is only a flag over the building (the same badge as the stuck tags, class `stuck prio`, gold border; it replaces a stuck tag on that building) and the card's status line: "Priority: 3 builders, more coming", or why it waits (`prioNote`): "no stone", "way blocked", "every hand needed", "fully staffed", "paused", "deposit worked out". Not saved with the village. Nothing in it makes the economy easier: it only reorders the same hands and crates.
- **Leather armour** (creator, 2026-11-21: "should work similar to shields... more basic and easy to access"): a new good, *Leather armour*, made at the **tanner** from 2 leather (keep 60, like shields), taken by the barracks like any arm. `ARMOUR_GOOD.leather` is now `leatherarmour`; raw leather stays the armourer's input for mail and plate. At Reeve, a hunter and a tanner are enough for a leather levy. A leather armour is 4 hides, where one leather was 2 before, so it costs more raw material, not less. The barracks card shows "Armour to hand, for a levy of 20: Leather armour 12/20 · Mail 0/20 · Plate armour 0/20", and the Craft tab's tooltip names it. Old saves: raw leather in a barracks' racks becomes leather armour one for one on load (`save.js`); regiments already wearing leather are untouched. The men who fall drop leather armour like the rest. `checks()`: the tanner recipe, the racks, a levy wearing it, the armourer keeping raw leather.

### Rival hosts that march (2026-11-21, creator: "i should feel pressure by this point (minute 100)")
At minute 107 on the creator's save no army was on the map, four houses sat in muster for 3–5 minutes and their arms piled up to 400–666. A seed-7 sim (passive player) showed the same, for four reasons, each fixed in `rivals.js` and `World.raiseFromPeople`:
- **Kit and people in different places.** `h.arms` is the kit in a house's stores, not men waiting. A seat held hundreds of kits and too few people to arm (Coldden: 476 kits, 37 people against a floor of 41), and the market towns held people and no weapons, so nobody was raised. A house now carries its kit to its people: a place with people to spare arms from another place's stores. Arms still pile up later, once a house has drained its places down to the 45% floor (people, not kit, are then the limit).
- **Muster gave up and chose the same place again.** After 600 s with too few men, a house now passes over that target for 15 minutes (`ai.passed`) and looks elsewhere.
- **Hosts were sized only to win.** A contending house marches with three quarters of its spare men, never fewer than the need. Its places keep 10% over their home guard before they send men to the muster, not 30%.
- **War with you was never felt.** A house raided only the target of its plan, and every plan went for a free village. Now a house arming for war also raids any enemy its plan is not about, you first, from whichever place has men to spare (`warRaids`). A contending house at war with you rates your places a war aim (×0.6), looks 700 away for you rather than 420, and a purse over 5,000 draws it (×1.2). Nothing holds the houses back: the creator's ruling (2026-11-21) is no AI-only caps, ramps or throttles. Their armies are limited by what limits yours (people taken from work, kit made, food), and if it swings too hard, the economics get fixed, not a cap added. The 75 s raid gap, the cap of two houses at war with you and the 10-man raid minimum, all in the first version, are gone. So is the rubber band that moved a house up a stage early once you were nearly as strong as it (`CATCH`): stages now come by time alone. If the strongest league member has no road to your best place, the next strongest leads the host; if none has a road, the league tries again later instead of every tick.

### Houses choose between building and war, on your rules (2026-11-21, creator: "make NPCs choose between econ and war the same way the player does")
- **A man raised is a person taken from work.** It already was: `arm()` takes him from the place's people, who do the work (`runEconomy`) and pay the taxes. Kit comes from the stores the place's own chain makes (iron, smith, tanner, carpenter), spent per man by the kit table. Elites and sellswords already draw wages (`payElites`, companies.js).
- **Men eat.** A house's garrison now eats from its place's stores at a villager's rate (`feedMen`), and those it cannot feed go home to their fields, six every five seconds. Its armies at home eat from that place's stores, as yours do from your village's (supply.js); before, they ate for free.
- **Each think, a stance** (`chooseStance`, shown in the house's panel as "Varn is arming" or "Carrow is building"). It scores the house's temper (raider +0.6, hothead +0.5, schemer +0.1, merchant −0.3, builder −0.4, turtler −0.2), a war it is in (+0.5), enemies within 300 of its lands (+1), something weak in reach (+0.5), a larder under three meals a mouth (−0.8) and settling (−0.3). Over 0.5 it arms, and once arming it stays armed down to 0.2.
- **Arming:** it raises men from its people, declares wars, raids, plans against houses, and strips its rear places (no enemy within 400) to half their home guard, as you would.
- **Building:** it keeps a field reserve of 30 at its muster place, sends men beyond that home to work with their weapons back in the stores, and goes only for free places and outlaw camps it can take with the men it has.
- Old saves load as they are: `h.arms` was always the kit in the stores, worked out again each tick, so there is no bank to carry over. The stance is worked out at the first think.
- **Seed runs to minute 120, normal.** The passive bot does nothing at all; the engaged bot is a proxy (Ashford's regiments kept at 30 + 1.5 a minute, other places at 30, a free place taken every 10 minutes from minute 12, but no field army, no retaking and no diplomacy).
  - Passive, seed 7: raided from minute 17, no soldiers left from minute 80, at war with Varn and Wyndham, and Varn's host is mustering on Ashford at 120. It survives, in clear danger.
  - Passive, seed 21: a Wyndham host besieges Ashford at minute 65, and it is knocked out at 69.
  - Passive, seed 91: a Stonemere host besieges Ashford at minute 76, and it is knocked out at 80.
  - Engaged, seed 7: 7 places at minute 70. All five houses league against you at 72 (a host of about 950, 691 of them levies), and 3 places are left at 120.
  - Engaged, seed 91: 7 places at minute 70. The league forms at 62, Stonemere takes five places from minute 75, and 2 are left at 120.
  - No muster stall at any minute in any run. Houses end with 3–14 places and 50–670 men.
  - The engaged proxy does not show whether an engaged player holds: it never fights in the field. The league's levies were free (60 a place at no gold). By the Orchestrator's ruling they are now each member's own arrière-ban (see "The arrière-ban").
  - After cutting `CATCH` (898083c), seed 21 passive falls at minute 105, not 69. Dunmore and Penhallow gather against Ashford from minute 57, and a Penhallow host of about 80 marches from Fenworth at 100, lays siege at 101 and takes Ashford at 105. A ramp, not a freak: Ashford had 1 soldier from minute 90, and four of the five houses were arming.
- `checks()`: 'rival houses: raised men lower production' (a rival place that raises 20 men makes less in a minute: Redham, 54 down to 15), and 'rival houses: stance follows their situation' (the score's answers for five sample situations, and every house's stance a known one).
- `checks()`: 'rival houses: no muster stalls with arms and men'. A plan in muster over 180 s fails it if the house could march, or if it has kit and people and has raised nobody for a minute.
- Free villages do grow (seed 7, minute 105: levels 2–4, 17–105 buildings), but they stop at their caps. Two the same size, like Garton and Iveden on the creator's save, have both reached their caps.

### A ramp without rubber bands (2026-11-21, creator: "if you fall too far behind you won't be able to catch up")
Rival houses grow by your rules, so a gap compounds. Nothing in this section adapts to how you are doing.
- **Leagues form on real reasons** (diplomacy.js `leagueReason`, `leagueReady`). A house joins one only if the side it leagues against borders it (a place within 420), has warred on or wronged it, or holds a place it claims. It must also be arming and able to pay its own arrière-ban (`banCost`). There is no "you hold 30% of the realm" trigger any more, and no "you no longer frighten them" end: a league ends when it falls below two members, wears out (40 minutes) or loses its host. Peace, marriage, alliance, vassalage or tribute keep a house out, as before.
- **The same against a house.** When two or more houses have a reason against another, they make peace among themselves and go to war on it together (`thinkRivalLeagues`, `w.leagues`, saved). There is no single host: each marches its own. A house is in one league at a time.
- **Cut:** the ×1.6 war odds and ×0.7 prize against whoever leads. War choice now comes from odds, borders, grudges, temper and a full purse, the same for every target, and any enemy's places are a war aim (×0.6) to a contending house. **Kept:** the 20-minute grace on the free villages around your start, a fixed opening that is the same every game (the comment in `choosePlan` says why).
- **Free villages grow** (holdings.js `clear`). A place at its building limit clears new ground for 60 wood and 30 stone, if fed: 2 more buildings and room for 6 more people, up to twice its starting land. Its limits are now land and food, not a number fixed at the start. Seed 21, minute 120: two free castles had cleared up to their limit (20 to 40 and 23 to 47 buildings), with 10–12 people against room for 120–141. The houses had taken every other free place.
- **Sims to minute 120, normal.** The engaged bot now marches a real field army (half of Ashford's men) every 10 minutes on a free or enemy place it outnumbers, but it still gets free garrison top-ups.
  - Passive, seed 7: Varn and Penhallow league against you at minute 98 with a host of about 450 (390 levies paid), and Ashford falls at 101.
  - Passive, seed 21: no soldiers left, Wyndham raiders at Ashford from minute 92, at war with Varn and Wyndham. Alive at 120, in clear danger. Varn and Wyndham were leagued against Penhallow, so they had no league free for you.
  - Passive, seed 91: a Varn host lays siege at minute 63, Varn and Stonemere league the same minute (host about 400), and Ashford falls at 67.
  - Engaged, seed 7: 3 places and 333 men at minute 120, more men than any house (Wyndham, the biggest, has 9 places and 275). Never leagued against. Its attacks on walled Cranholm Castle failed until minute 108.
  - Engaged, seed 21: 6 places and 341 men by minute 80, 371 at 100, never attacked. Rows after about minute 95 were spoiled by the page's own campaign rewiring the house table, so the sims now run on muster.html.
  - Engaged, seed 91: Varn and Stonemere league against you at minute 37 (host about 350). Ravenham changes hands four times, and the bot ends with 5 places and 509 men, the most men in the realm. The league's second host at minute 49 had no levies: its members' countryside was resting.
  - Leagues are 2 houses each, as the Orchestrator expected. There is one muster-stall minute in seed 21 passive, not yet looked into.

### Houses have ambition (2026-11-21, Orchestrator: lords at peace with nothing left to settle go looking for land)
- **Ambition** (rivals.js `chooseStance`, `ambitionOf`). Past its first stage, a house counts the time from when it has nothing left to settle: no free place in reach that it could take with twice its spare men (kit in the stores is not men, and Kingsbridge doesn't count), nobody hungry (or a larder of 3), and its places at least half manned. The longer that lasts, the more it leans toward arming: a point every 300 s for raiders and hotheads, 600 s for schemers and steady turtlers, and 1,100 s for merchants and builders, up to 2.5. That is enough for even a builder with a thin larder to arm in about half an hour. A hungry spell or a free place coming into reach wears ambition down twice as fast as it grew.
- **Prey** (`thinkWars`, `preyScore`). The same inputs for every target, the player too. Each neighbour's places within reach (420, or 700 once a house contends, for everyone; before, 700 applied to you alone) are scored by weakness, worth, threat, claims, grudges and purse:
  - Weakness: the spare men the house could field against the place's men and walls.
  - Worth: its people, (people + 10) / 60 up to 5, ×1.3 for a seat and ×1.5 for Kingsbridge.
  - A claim (a place the lord wants back) ×1.5, and for you a lord's grudge.
  - A full purse ×1.2.
  - A neighbour holding more places than the house ×1.6, as a threat.

  The best place names the war if its score × the temper's war factor beats 0.6.
- **League reasons, tightened** (diplomacy.js `leagueReason`). A border counts only when the side over it holds more places than the house (the one that borders and threatens). A war counts only when the other side started it: `w.warBy`, saved, records who declared. Houses that declared on a weak player no longer league up on that war alone (seed 21 passive had a coalition at minute 33 and fell at 39 before this).
- **Muster fix.** A house that saw it could march but couldn't take a single man out, or had no road, now passes that target for 15 minutes instead of retrying every think (seed 21: Dunmore on near-empty Dunden, four stall minutes).
- **Sims to minute 120, seeds 7, 21 and 91.** Three bots: *passive*; *peaceful* (the old engaged bot: 30 men in every place, a field army on free or enemy places, never declares war; its army now carries food, and it skips a place it failed to take twice); and *fighter* (the same, but with nothing to take it declares on the house whose place it can beat nearest).

  | Seed | Passive | Peaceful | Fighter |
  |---|---|---|---|
  | 7 | Varn at war from 13; falls at 113 | no war on you; 2 places, 277 men | as peaceful (never found a house to declare on) |
  | 21 | Wyndham at war from 13, Varn from 23; falls at 68 | no war on you; 6 places, 515 men | declared on Wyndham at 117; 6 places, 566 men |
  | 91 | Varn at war from 60; alive at 120 with 13 men | Varn at war from 95; 6 places, 516 men | as peaceful |

  - Houses now arm once settled and fight each other all game.
  - Leagues against a house formed 2–5 times a run, including against the runaway Penhallow (seed 7 at 115, 21 at 82, 91 at 70).
  - No league formed against you in any run.
  - No muster stalls.
- **The gap left.** By these inputs the peaceful bot is the hardest target in reach, so it is picked last. Its places hold 30+ men, and towns count their people as defenders. Rival places stand at 0–40 men because rival villages sit at 20–30% of their room: food doesn't move between a house's places, garrisons eat the rest, and stood-down men overfill one village while another holds 8,000 food. Scores at seed 21, minute 113: a Dunmore village 7.1, the player's best 4.3. Making the player a natural target needs either houses whose places are manned (the economics) or a looser bot.

### Every soldier is paid; the arrière-ban gathers near the front; events keep the seasons (2026-11-21, Orchestrator, after round 4)
- **Wages** (world/treasury.js `wagesOf`, `payElites`). In round 4 the player sat on 6,000–14,000 idle gold. Now, in each place, the first 12 men (`HOME_GUARD`, cheapest first) are its home guard and draw nothing. Every other soldier draws gold every minute, wherever he stands, for rivals as for you:
  - Levies (militia): 0.2.
  - Trained foot: 0.3.
  - Mail or horse: 0.35.
  - Household: 0.4, unchanged.
  - Sellswords hired at the keep: their company rate, 0.5 to 0.6.
  - Men-at-arms 0.6 and knights 1.5, unchanged.
  - (All scaled by 1.8 the same day: see "Wages scaled" below.)

  Not paid by this: a hired company (it is paid by companies.js), the arrière-ban (paid up front), the village militia called out to fight, and engines. An army has no home guard. Unpaid men grumble after 45 s, then a company at a time stands down from 150 s, as the elite did before. The realm's treasury shows "Soldiers' wages (N men)", and the top bar says "your soldiers draw N a minute".
- **The share it takes.** Count test save at minute 24: 78 men paid, 23 a minute of 139 tax. In the sims the peaceful bot's wages run at a fifth to a half of its tax: 133 of 683 (seed 21), 122 of 272 (seed 7) and 176 of 335 (seed 91) at minute 120, with 20,000–47,000 gold still banked. The tax grows with the people far faster than an army's wages. With the household's 12 a minute kept as the dearest native wage, gold does not become the limit on army size; the Orchestrator has the question. Rival houses take in about 70–90 a minute and pay 10–90, and none ran short in nine runs.
- **The arrière-ban gathers near the front** (arriere.js `musterPlace`). With no place picked, it is called to the place of yours nearest your biggest army in the field. With none out, it goes to the place nearest an enemy, a place or an army (outlaws are not a front). At peace it goes to your seat. The overview button names the place.
- **Events keep the seasons** (events.js `IN_SEASON`, `eventReady`), by world time (`World.season`), not the sky's clock:
  - The midsummer fair comes in summer only.
  - Blight comes in summer or autumn.
  - Tournaments come in spring or summer; pilgrims in spring to autumn.
  - No event comes twice in a year (`EVENT_AGAIN`, `w.eventAt`, saved). Round 4 had fevers again and again.

### A house's economy on your rules; wages scaled; leagues the same for every side (2026-11-21, Orchestrator)
- **Carts between a house's places** (supply.js `houseRuns`, `HOUSE_RUN`). Once a minute each house looks over its places with a real economy. The one with the fewest minutes of food (under 3, or hungry) gets a cart from the one with the most (over 6), carrying up to 600 food: enough for 8 minutes there, while the sender keeps 4. A minute's food is one a head, people and garrison alike. With nobody hungry, a place short of its guard that has people to arm and no kit gets weapons for up to 30 men from the place with the most kit to spare. Carts are wagon armies of the house (`wagon.run` with `house: true`). They drive straight at the road's real speed, at most two out per house and one per place, and an enemy army that meets one takes its food. Their panel note says what they are. Before this, Hollbury held 8,600 food while Millbury starved; now hungry places are fed within a few minutes.
- **The people eat first** (holdings.js `feedMen`, `PEOPLE_FIRST`). A garrison eats only what is left once one meal for the people is kept back, as your villages keep one back when an army draws on them. A garrison that can't be fed stands down.
- **Men stood down go home** (holdings.js `standDown`). Men go back to the house's places that gave them (`e.raised`, men given and not yet back), most owed first, as far as each has room. Any left over stay where they stand. Before, every one went into the muster village.
- **A house keeps its people working** (holdings.js `AT_WORK`). A house's place arms men for its guard only down to 60% of its homes, and for the field army down to 65% (it was 40% and 45%). It also builds a house once its people reach 65% of its homes, ahead of them as you would, instead of waiting until it was nearly full. A vassal's place, being yours, still keeps 40%.
- **How full rival places run.** Before (seed 21, minute 80), people filled 39–46% of their homes and 20–25% of the land they could clear (`maxPop`). Now, across nine runs at minute 80, they fill 52–77% of their homes (mostly 57–65%) and 31–48% of their land. The land can't fill further because a place's building slots (`maxBuilt`, at most twice its start) fill with farms and workshops before houses. Men under arms per house stay about where they were: 63–311 at minute 80.
- **Wages** were first scaled by 1.8; the next ruling ("gold as a real limit, judged by outcome") took them to 2.5 (see the section below).

- **Leagues on one rule** (diplomacy.js `leagueReason`, `strongestReason`, `formLeagues`).
  - Grudges and claims now count against houses as against you. A house that takes another's place leaves a "took" grudge against the taker (World.takePlace, `grudge(..., by)`, saved in the house's grudges; one without `by` is against you, so old saves load). A house's claim, its grudge factor in choosing a war, and its wish to take back what was taken now work against any side.
  - The reasons rank: a war the other side started (4) > a claim (3) > a wrong (2) > a bigger neighbour on the border (1). Each free house that is arming and can pay joins against the side its strongest reason names, and of equal reasons the nearer side. Anyone two or more houses choose is leagued against. A house whose choice found no partner tries its next reason.
  - You are not weighed first. Leagues against houses form even while one is against you, from the houses not in it.
  - Peace, marriage, alliance and tribute still keep a house out of a league against you. The herald's quarrel lines are unchanged.
  - checks(): "leagues: equal reasons against you and a house go to the nearer, not always to you".
- **The climb's wording** (rivals.js `climb`). A house contending for the crown "looks further afield for weak or rich neighbours to make war on, presses the wars it has, and pushes for Kingsbridge", in place of "goes for whoever leads", which stopped being true with the leagues' ruling.
- **Sims** (seeds 7, 21, 91, to minute 120, after all the above):
  - Passive: alive on all three to minute 120 (before, seed 21 fell at minute 99). First war on it at minutes 22, 27 and 108.
  - Peaceful: no war on seeds 7 and 21; war at minute 59 on seed 91 (48 before).
  - Fighter: the same as peaceful, because its declare path still never fires (a known sim bug, skipped by ruling).
  - Leagues: house-against-house leagues formed in every run (two to four), none against you.

### Gold as a real limit (2026-11-21, Orchestrator: judged by outcome, both levers)
The target is that a peaceful player banks a few thousand by minute 120, not 14,000–47,000, and that an engaged player fielding a Count-sized army runs near break-even. Rivals follow the same rules, and none may go broke on its home guard alone.
- **Where the gold came from.** The sims' gold ledger (by the function that moved it) for the peaceful bot, minutes 0–120, under the 1.8 wages:

  | Seed | Tax | Plunder | Workshops | Caravans | Wages | Banked |
  |---|---|---|---|---|---|---|
  | 7 | 15,400 | 6,600 | 6,700 | 0 | −13,400 | 14,600 |
  | 21 | 33,300 | 11,700 | 11,100 | 2,000 | −12,900 | 44,800 |
  | 91 | 18,400 | 9,900 | 4,200 | 0 | −12,900 | 19,200 |

- **A strongbox, not a treasury** (World.tickEconomy, `COFFER` = 5 gold a head). A place keeps at most 5 gold a head of its people. A house's place sends the rest to its lord, and a free place spends it. Before, a market town banked half its trade all game: one taken at minute 88 held 7,050 gold. Plunder over 120 minutes fell to 0.8k–1.7k. The box is also applied when a save made before strongboxes loads (`save.js loadGame`, the same `World.strongbox` the tick uses: the excess to its house, or to nobody for a free place; a newer save carries `boxed` and loads exactly as it was, since a place can stand up to six heads' gold over until the next tick, after men were armed from its people), and when a house takes a place and its people shrink, so `checks()` holds straight after a load. Before, a save from 431e424 loaded with seven places over their box until the first world tick.
- **A keep's reach** (economy.js `KEEP_REACH`, `taxedHeads`, `Town.taxed`). A keep taxes in full only as far as it reaches, and each head beyond pays a third (`BEYOND_REACH`). Reach by keep level: 20, 40, 60, 90, 130 (gone since 2026-11-22: tax now follows what a place has built; see "Tax from what a place has built"). So a village that has outgrown its keep pays less a head until a greater keep is raised (then 500 and 1,200 gold), which makes those raises pay. A house's place uses its own level. Its effect on rival places is small, because few of them outgrow their level. The town panel's tax and the Realm screen use it.
- **Wages ×2.5** (in the same order, for you and the houses). Gold a man a minute:

  | Levy | Foot | Mail or horse | Household | Sellsword | Crossbowman | Man-at-arms | Knight |
  |---|---|---|---|---|---|---|---|
  | 0.5 | 0.75 | 0.9 | 1 (30 for 30) | 1.25 | 1.5 | 1.5 | 3.75 |

  The 12 free home guard per place stay.
- **Outcome** (seeds 7, 21, 91, to minute 120). Wage share is wages over tax.

  | Run | Banked at 60 | Wage share at 60 | Banked at 120 | Wage share at 120 | First war on you |
  |---|---|---|---|---|---|
  | Passive 7 | 1,488 | 9% | 4,703 | 4% | 22 |
  | Passive 21 | 1,724 | 0% | 5,025 | 0% | 27 |
  | Passive 91 | 1,594 | 8% | 4,715 | 7% | 35 |
  | Peaceful 7 | 1,313 | 114% | 1,917 | 151% | 28 |
  | Peaceful 21 | 4,694 | 58% | 29,763 | 62% | 99 |
  | Peaceful 91 | 135 | 134% | 3,133 | 121% | 98 |

  - On seeds 7 and 91 the peaceful bot's ~300 men at minute 80 run near break-even (wages 196 and 213 against tax 131 and 176, plus workshops). Its army is then held by its purse: men stood down unpaid 30 and 57 times, and the bot tops them up for free.
  - Seed 21 still banks 29,800. That realm holds four market towns: a market's tax counts double (realm.js KINDS), and its workshops' sales brought 13,700 by minute 120. The levers for the Orchestrator: a market's tax at 1.5 instead of 2, or sale prices that fall as a market sells more.
  - The passive player banks 4,700–5,000 by minute 120 and pays 0–5 a minute from its home guard. No house went broke: the poorest hover at 300–500 gold, paying wages above their free guard.
- checks(): "treasury: a keep taxes in full only as far as it reaches, and places keep only a strongbox".

### Markets that fill, and the passive player in danger again (2026-11-21, Orchestrator's ruling (b), then (a))
- **Sale prices fall as a market sells** (economy.js `GLUT`, `priceShare`, `glut`). Each good a place sells adds to its glut, which drains at 60 a minute. A sale brings `1 / (1 + glut / 120)` of its price: half after 120 sold, back to full a few minutes after selling stops. Below 35% of the price, the workshop holds the goods back rather than sell. The same rule applies to your market workshops (Town.doCraft), a house's trade (holdings.js runEconomy) and caravans (supply.js moveCaravan, by the gold the market pays). So trading across several markets pays, and one town can't absorb everything. The town panel shows the price a sale brings now, and the market note says why.
- **Market tax ×1.5** (realm.js KINDS, was 2). With (b) alone, seed 21's peaceful player still banked 26,100 by minute 120, from four market towns.
- **The draft floor below the homes** (holdings.js `AT_WORK` guard 0.45, field 0.5; `HOMES_AHEAD` 0.65). A house built its next home once its people filled 65% of the homes, and drafted no one below 65%. So every new home raised the floor with it, and almost no one was drafted after the opening. At minute 110 on seed 7, Varn had 143 men and 580 sets of kit in its stores, its places at 60–65% of their homes. It had marched on the passive player's seat once (minute 84) and given up after 10 minutes without the men. Homes still go up at 65%; men may now be drafted down to half.
- **Outcome** (seeds 7, 21, 91, to minute 120; wage share is wages over tax, and over all income in brackets):

  | Run | Banked 60 / 90 / 120 | Wage share 60 / 90 / 120 | First war on you | Fell |
  |---|---|---|---|---|
  | Passive 7 | n/a | n/a | 14 | 58 |
  | Passive 21 | 990 at 60 | 14% at 60 | 14 | 66 |
  | Passive 91 | 1,632 / 3,129 / 4,982 | 12% / 9% / 6% | 15 | alive |
  | Engaged 7 | 607 / 454 / 0 | 116% / 122% / 126% (89% / 96% / 101%) | none | alive |
  | Engaged 21 | 221 / 4,349 / 10,928 | 107% / 85% / 78% (97% / 65% / 60%) | none | alive |
  | Engaged 91 | 42 / 920 / 803 | 119% / 114% / 125% (102% / 90% / 96%) | none | alive |

  - Passive at minute 110: it fell on seeds 7 and 21. On seed 91 it holds its seat with 10 men, at war with Varn, but no enemy army or place is within 400. Varn there is poor (4 places, 101 men, 1,424 gold) and the strong houses are far off.
  - The engaged bot fields 190 men at 60, 280–350 at 90 and 400–490 at 120. On seeds 7 and 91 it runs at break-even from minute 60 and is held by its purse: men stood down unpaid 36–58 times. Seed 21 banks 10,900 by minute 120 from four market towns.
  - No house declared war on the engaged bot by minute 120 (before: minutes 28, 99 and 98). The sims' "peaceful" bot is this engaged bot (30 men a place, a field army that marches).
- **The opening still holds.** With the draft fix, Varn (a raider) declares on the passive player at minutes 13.7–14.8, when it reaches its second stage. But no house army comes within 150 of Ashford before minute 28 (Wyndham's raiders on seed 21), minute 30 (Varn's raiders on seed 7), or by minute 30 at all on seed 91. Before minute 20 only outlaws raid Ashford, at minutes 5–7 and 13–15.
- **Why no house makes war on the engaged player** (rivals.js thinkWars, the two nearest houses, seeds 7, 21 and 91). A war needs score × the temper's war factor > 0.6, so the bar is 0.46 for a raider and 0.75 for a merchant.
  - At minute 60, on seeds 21 and 91, it is honest deterrence. The player scores 0.07–0.46, below the bar, because the houses field 8–58 men against defences of 70–212 (weak 0.03–0.46).
  - At minute 60 on seed 7, and at minute 90 on every seed, the player is above the bar for every one of these houses (1.25–4.54). Two things keep them off:
    - Every house is at its limit of wars: one at a time, two for a raider or hothead past its first stage. Each is at war with other houses, wars the leagues feed. On seed 7 at minute 90, Penhallow is building, not arming.
    - When a war ends, thinkWars takes the best place of any neighbour. Another house's nearly empty place scores 3.5–9.8 (defence 0–32), against 1.2–4.5 for the player's.
  - Grudges, claims and a full purse play no part: their factors are 1 throughout (the player stays under 5,000 gold). The bigger-neighbour factor (×1.6) applies once: Varn on seed 21 at minute 90, with 2 places to the player's 4.
  - Note: `field` counts a house's kit in store (`h.arms`) as men, in thinkWars and chooseStance. Varn's 281 at minute 90 on seed 7 includes 218 sets of kit. (Fixed below.)

### No war cap for the houses; kit is not men (2026-11-21, Orchestrator's rulings)
- **The war cap is cut** (rivals.js thinkWars). A house used to make one war at a time, or two for a raider or hothead past its first stage. That was a count only the houses had; you have no such limit. Now a house already at war takes on another only when its free men beat the new target's defence by its temper's margin (defence × `need` + 20, as a host must before it marches). Free men are its field less what its wars tie up: enemy hosts within 400 of its places, and the host it is gathering against an enemy's place (`committed`). The target is still the best by preyScore. A settling house still makes no wars.
- **Kit is not men** (rivals.js `fieldOf`, used by thinkWars and chooseStance). A house's field is the men its places can spare, plus its kit only as far as it has people it could draft now, above the floor World.raiseFromPeople keeps. Fields fell from 140–280 (mostly kit) to 7–160 at minute 90.
- **Outcome** (seeds 7, 21, 91, to minute 120):

  | Run | First war on you | Banked 60 / 90 / 120 | Fell |
  |---|---|---|---|
  | Engaged 7 | none | 384 / 417 / 5 | alive |
  | Engaged 21 | none | 755 / 6,165 / 16,580 | alive |
  | Engaged 91 | none | 116 / 1,505 / 1,783 | alive |
  | Passive 7 | Varn 13, Wyndham 27 | n/a | 50 |
  | Passive 21 | Varn 13, Wyndham 25 | 1,006 at 60 | 61 |
  | Passive 91 | Varn 15 | 1,651 / 2,736 at 60 / 90 | 94 |

  - Seed 21's engaged bot banked more this run (16,600 against 10,900): it holds the same four places, two of them market towns, and its tax was 24,800 by minute 120 against 20,100.
  - **What keeps the houses off the engaged player now:**
    - Seed 7 at minute 60: Varn has only 15 men to spare and three wars, so you score 0.16 against its bar of 0.46. Penhallow is building.
    - Seed 7 at minute 90: Varn's best target is you (1.21, over its bar), but its free men are 20 (77 in the field, 57 tied up in its two wars) against the 159 that Brackholm needs. The new test holds it back. The other houses score you 0.03–0.43, under their bars, or are building.
    - Seed 91 at minute 90: Varn (0.95) and Penhallow (1.66, with 157 free against 139 needed) rate you over their bars. But Stonemere's nearly empty Redholm (needs 33–34) scores higher for both (2.11 and 3.80), and Stonemere scores you 0.73 against its bar of 1.20.
  - So it is honest: houses with few men to spare, other prey that is easier, and once a house's free men against your defences.
- checks(): Lord 71/0, Count 90/0, King 126/0.

### How deep a house drafts: a judgement, not a floor (2026-11-21, Orchestrator's ruling (c), after the Manager)
- **Why.** You may levy any villager who isn't a soldier, limited only by kit, LEVY_MAX a call and wages. Your soldiers who march out leave the villager list (Town.takeTroops), freeing homes and paying no tax, exactly as a house's drafted men do. So the fixed AT_WORK floor was a limit only the houses had.
- **The rule** (holdings.js `keepAtWork`; rivals.js houseMind sets `h.ai.deep`). A house that is building and at peace, with no enemy host near, keeps its workers: half its homes for the field army and 45% for its guard, as before. A house that is arming, at war with anyone (outlaws aside), or has an enemy host within 400 of its places drafts down to the last 12 people, for as long as that lasts. Once it is over it stops arming, and its men beyond the reserve stand down to work (standDown). World.raiseFromPeople, the guard's arming, `fieldOf` and the muster-stall check all use it, so the war test sees the same numbers.
- **Outcome** (seeds 7, 21, 91, to minute 120):

  | Run | First war on you | Banked 60 / 90 / 120 | Fell |
  |---|---|---|---|
  | Engaged 7 | none | 1,157 / 3,243 / 5,298 | alive |
  | Engaged 21 | none | 1,017 / 4,473 / 10,739 | alive |
  | Engaged 91 | none | 0 / 0 / 0 | alive |
  | Passive 7 | Varn 13, Wyndham 60 | 1,381 / 2,650 | 95 |
  | Passive 21 | Varn 13, Wyndham 57 | 1,507 at 60 | 73 |
  | Passive 91 | Varn 15, Penhallow 113 | 1,630 / 3,198 / 5,066 | alive |

  - Engaged 91 held 2 places this run, not 3. Its wages (344 a minute) outran its tax (196), so it ran at 0 gold; the bot tops up its men for free.
  - Passive 91 is alive at minute 120 with its seat and 16 men. Varn is at war with it but poor, and nothing came near.
  - **House fullness at minute 80** (homes / land, %):
    - Engaged 7: 42/27, 46/27, 16/8, 49/21, 36/21.
    - Engaged 21: 39/23, 27/18, 39/19, 19/11, 18/10.
    - Engaged 91: 43/32, 13/7, 21/8, 47/28, 38/26.
    - Passive 7: 41/25, 38/23, 30/17, 19/10, 42/24.
    - Passive 91: 43/31, 17/7, 14/8, 32/15, 55/36.
    - Almost every house is arming or at war with another house for most of the game, so it drafts deep most of the time: 13–55% of its homes, against 41–57% under the fixed floor.
- **Narrowed** (Orchestrator: "peacetime" means no threat near, not no war anywhere). Drafting deep is decided place by place (holdings.js `pressedAt`, rivals.js houseMind `h.ai.pressed`).
  - A place drafts down to the last 12 only with an enemy host or enemy place, outlaws aside, within 400 of it.
  - A muster still short of what its target needs (`h.ai.muster`) also drafts deep, as many as it is short. It draws from the house's places within 400 of where it gathers, nearest the target first. A muster that can never fill (Carrow's, 460–540 short) hollowed out every place for its 10 minutes before this limit.
  - Arming, or a war far off, keeps the half-homes floor.
  - Men beyond the reserve stand down to work whenever a place is hollow with its threat gone and no muster holding them (before, only when the house had no plan at all).
- **Outcome** (seeds 7, 21, 91, to minute 120; wage share is wages over all income):

  | Run | First war on you | Banked 60 / 90 / 120 | Wage share to 120 | Fell |
  |---|---|---|---|---|
  | Engaged 7 | none | 642 / 1,298 / 4 | 101% | alive |
  | Engaged 21 | Dunmore 106 | 899 / 4,557 / 9,747 | 63% | alive |
  | Engaged 91 | none | 482 / 1,909 / 2,077 | 90% | alive |
  | Passive 7 | Varn 13, Wyndham 24 | n/a | n/a | 56 |
  | Passive 21 | Varn 26, Wyndham 47 | n/a | n/a | 56 |
  | Passive 91 | Varn 63 | 1,639 / 3,133 / 4,777 | 7% | alive |

  - Passive 91 at minute 110 holds its seat, at war with Varn alone, with no enemy army or place within 400 and no league. Varn there is small and poor: 2 places, 86 men and 515 gold at minute 80, beaten down by its neighbours. Penhallow, the strong house (10 places, 7,390 gold), is not at war with it.
  - **House fullness at minute 80** (homes %, the house's places with buildings):
    - Engaged 7: 22, 31, 43, 27, 38.
    - Engaged 21: 32, 46, 23, 34, 20.
    - Engaged 91: 33, 25, 50, 14, 36.
    - Passive 91: 45, 36, 51, 36, 55.
    - On seed 7 at minute 80, places with no threat near ran at 40–60% (a few at 14–21% where a muster that could not fill drew on them). Places on a front ran at 8–46%. On a crowded map most houses have several places within 400 of an enemy's.
    - The house figures also count places newly taken, whose people are few.
- checks(): Lord 71/0, Count 90/0, King 126/0.
- **Only a host is a threat** (Orchestrator, the last drafting step). An enemy place within 400 no longer counts; only an enemy host does, outlaws aside. A border alone isn't danger until an army shows up, as a player reads it. So a front sits half full and must surge when a host appears. A short muster still drafts deep as before.
  - Passive seed 91 is accepted as losing: 1 place against Penhallow's 10 by minute 120 can't be caught up.

  | Run | First war on you | Banked 60 / 90 / 120 | Wage share to 120 | Fell |
  |---|---|---|---|---|
  | Engaged 7 | none | 662 / 876 / 0 | 102% | alive |
  | Engaged 21 | Penhallow 117 | 499 / 3,407 / 5,747 | 74% | alive |
  | Engaged 91 | Varn 99, Penhallow 118 | 482 / 1,219 / 1,266 | 94% | alive |
  | Passive 7 | Varn 13, Wyndham 24 | 512 at 60 | n/a | 60 |
  | Passive 21 | Varn 26, Wyndham 44 | 1,347 at 60 | n/a | 60 |
  | Passive 91 | Varn 61 | 1,659 / 3,168 / 4,924 | 8% | alive |

  - **House fullness at minute 80** (homes %):
    - Engaged 7: 38, 32, 34, 44, 49.
    - Engaged 21: 30, 44, 25, 40, 27.
    - Engaged 91: 44, 38, 38, 22, 48.
    - Passive 91: 47, 39, 15, 39, 50.
    - Mostly 30–49%, up from 14–55% (mostly about 30%).
  - checks(): Lord 71/0, Count 90/0, King 126/0.

- **War by the odds** (creator's ruling, 2026-11-21: "the AI should declare war if it thinks it can win. But it's okay for the AI to declare war if it's pretty even... It shouldn't try to do a suicidal war"). rivals.js thinkWars still finds prey by preyScore over PREY_BAR, then weighs the house's free men (fieldOf less what it has committed) against the target's defence + 20: the odds (`ODDS`, `oddsAt`). The same for you as for any house.
  - **The line by temper:** raider and hothead go at 0.8 (somewhat worse than even), schemer at 1, builder at 1.2, merchant and turtler at 1.3 (a clear edge). At 1.25 or better the house reckons on winning; below that, about even.
  - **Bold:** with no target over its line, a house rarely takes a long shot by temper (hothead 12%, raider 10%, schemer 4%, others 2% a think), and only at 0.5 or better: never a hopeless one.
  - **Cornered:** a house with no good war, squeezed by one at least 1.5× its places that borders it and either holds a grudge from it or has a host near its places, counts its own free men plus those of every house that would join a league against the squeezer (diplomacy.js `wouldJoin`). With hope of 0.5 or better it declares on the squeezer and calls the houses to arms (`callToArms`, 10 minutes; once in 15). A call is a reason to league (leagueReason, weighed as a grudge), so formLeagues can take it up.
  - The war line says what the house saw: "reckons on winning, at about 2 to 1", "reckons the odds about even", "takes a long shot", "Hard pressed by ..., ... calls on the other houses to join the fight." It goes in the log and, for war on you, the herald.
  - Wars on a passive player still come mostly from a refused tribute demand (diplomacy.js `TRIBUTE`: a raider or schemer house at 1.8× your strength asks, and half of refusals mean war). The war from a refused tribute, either way round, now carries the same odds line (rivals.js `oddsOn`: free men against your nearest place), so every war reads as a choice (Orchestrator, 2026-11-21).
  - **Seeds 7/21/91 to minute 120.** Wars declared through thinkWars: 57 to win, 21 about even, 1 bold, 7 cornered (leagues followed some calls, e.g. seed 91 passive at 65: Varn and Carrow against Penhallow).

  | Run | First war on you | Banked 60 / 90 / 120 | Wage share to 120 | Fell |
  |---|---|---|---|---|
  | Engaged 7 | none | 720 / 844 / 0 | 101% | alive |
  | Engaged 21 | Stonemere 108 (to win, about 2 to 1), Penhallow 109 | 1,326 / 8,280 / 22,164 | 54% | alive |
  | Engaged 91 | none | 588 / 1,561 / 1,710 | 92% | alive |
  | Passive 7 | Varn 13, Wyndham 25 (tribute refused) | n/a | n/a | 55 |
  | Passive 21 | Varn 24, Wyndham 77 (tribute refused) | n/a | n/a | 106 |
  | Passive 91 | Varn 63 (tribute refused) | n/a | n/a | alive |

  - Engaged 21 banks 22k by 120, over the "about 20k" bar: 6 places and their market towns (tax 29.7k, workshops 7.9k, wages −18.9k).
  - checks(): Lord 72/0, Count 91/0, King 127/0.

- **A front refills between hosts** (Manager, 2026-11-22, making the code do what the "men stand down once it is over" ruling said). Before, men stood down only from the muster place, only above keepHome + 30 and outside a muster, so a house at war never refilled a drafted front: Varn's Emberley sat at 13–18 of 72 people for 8 minutes after a host left. Now a place drafted below its floor gets its men back once it has been calm for 30 s (`CALM`, no enemy host near): in every calm place, the muster place among them, men above keepHome stand down, home to the places that raised them. Never the men a muster in progress counts on, nor a host that has marched.
  - Probe, seed 7: a 400-man host held 250 from Emberley for 4 minutes drafts its people from 32 down to 12; after it leaves, they climb back to 19 within 40 s and 27 within 100 s, with Varn at war throughout. The next muster drafts them again, and they refill after it marches.
  - Sims to minute 120 (other sessions' changes since b0739aa are in these too): passive 7 fell at 70, passive 21 at 62, passive 91 alive at 120. Engaged 7 banked 0 / 0 / 0 at 60 / 90 / 120 and holds 5 places, engaged 21 965 / 5,415 / 12,149, engaged 91 495 / 1,218 / 438. No stalls.
  - The 6 men drafted and stood down every half minute at a hungry peaceful house aren't from this rule: under people-eat-first, a muster place with no food sends its men home, and the house raises them again. That churn is left as it is.
  - checks(): Lord 72/0, Count 91/0, King 127/0.

- **Better caravans** (creator, 2026-11-22: "can i unlock better caravans so i can send more goods at once? and send more goods. one settlement had all the iron. okay with coming at cost… maybe just include ore or do building goods and crafting goods separately"; spec by the Manager, the Orchestrator's same-rules conditions). supply.js.
  - **What a run carries** (`RUN_GROUPS`, `RUN_KINDS`): food (food, bread); building goods (wood, planks, stone); crafting goods (ore, iron, flax, hides, feathers, string, leather, flour); food, building and crafting goods together; and arms and armour, sent only when chosen, because a house's carts carry kit. Iron moved from building to crafting goods.
  - **Caps** (`RUN_GOODS`): food 120, bread 60, wood 80, planks 30, stone 60, ore 60, iron 40, the other crafting goods 30–40, and arms for 30 men (30 of each weapon, shield and bow, 300 arrows or bolts, 20 leather armour or mail, 10 plate, lances or horses). Half of what is spare still stays home, and a raider still takes the lot.
  - **Wagons** (`WAGONS`), bought once for the realm in Realm > Supplies, the planks and iron from the sending village or the seat: Wagons (Lord) cost 400 gold, 40 planks and 20 iron, for twice the load; Great wagons (Count) cost 1,200 gold, 80 planks and 40 iron, for three times the load and two out from a village at once. Greyed out with "From the rank of …" until then. A side's tier is `FACTIONS[i].wagons`, saved with the house; old saves start at plain carts.
  - **Houses on the same rules:** a house's carts (houseRuns) hold to the same caps by its own tier, and what they can't carry stays home (house food carts were up to 600 before; plain carts now take 180). A house buys the next tier at your price and rank, once it holds twice the gold. Two checks() rows: no wagon past its caps or more out than its tier allows, yours or a house's; and every good a house's cart carries is one you can send too.
  - Sims to minute 120: houses bought Wagons in every run (2 or 3 of the 5 houses by minute 120), and none reached Great wagons. Passive 7 fell at 58, passive 21 at 50, passive 91 at 119. Engaged 7 banked 405 / 487 / 11 at 60 / 90 / 120, engaged 21 858 / 4,371 / 10,061, engaged 91 175 / 1,235 / 1,574.
  - checks(): Reeve 65/0, Lord 75/0, Count 94/0, and a save stripped of the new fields loads with a wagon on the road keeping its load (94/0).

## Test campaigns (built 2026-11-20)

The creator tests by playing the campaign and wanted a save at each rank to try templates and diplomacy. The title page's **Test campaigns** card offers Lord, Count and Duke (testsaves.js). Each is made fresh rather than stored, so it never goes stale when the save format changes: a seed-7 campaign is played forward quietly (fights reckoned, settlers taken in, the governor running Ashford), taking a village every few minutes, then topped up and loaded through the normal save path.

- **Lord**: 2 places at minute 10, 800 gold, Ashford at 35 people. About 3 s to prepare.
- **Count**: 5 places at minute 24, 2,000+ gold, Ashford at 60 (the 60-person templates open). About 13 s. In the check, every house was Contending and Varn at war with you.
- **King** (?test=king): the Duke save, crowned at Kingsbridge and carried into Part 2 (decrees, every house a vassal, the wall fallen). checks(): 111 pass, 0 fail.
- **Duke**: 11 places at minute 42, 4,000+ gold (about 20,000 with the coin of the places taken), Ashford at 80 (every template open). About 40 s. Every house was at war with you, for testing peace, dowries and buying off a coalition.
- Ashford gets building stock for templates (250 wood, 200 stone, 80 planks, 30 iron) and finished houses to make room for the people.
- Test campaigns save to their own slot (`rts.campaign.test`, chosen by `options.test`), so the real campaign is never overwritten; **Continue test** on the title page picks the test one up.

- Every place you hold, not just Ashford, starts with half the building stock, 20 people and a settled mood (Orchestrator, 2026-11-21: the Lord test's Cranholm Castle had 11 people and 1 food, so templates there looked broken).

## The Realm screen (built 2026-11-20, deepened the same day)

The creator, on growing past a lord: "somewhere to manage the realm as a count / duke… where do i go for vassal management… maybe centralized econ panel too so i can see how my villages are performing." Then, after the first version: "The realm info could be better, look to crusader kings for this, vassal management and how to centralize this info", and "i should be able to send supplies from this menu." The **Realm** button on the top bar (or Tab, on the map and in a village) opens one screen over everything (realmscreen.js), redrawn once a second (never while a list is dropped down). Seven tabs; a red count on a tab says how many things there need you:

- **Realm** (the overview): tiles for places, people, soldiers (with the vassals' share), gold a minute and strength against the strongest house; **Needs you** (the alerts list, with Go, Map, Find or Deal); **Your council advises** (one line from each seat, with a button that acts on it: the steward's food run, the marshal's threatened place, the envoy's house); the **vassals** by mood with any faction, who is about to turn and what each wants; the least content and hungriest villages; the great houses and any coalition.
- **Villages**: every place one row, sortable by clicking a column (people, mood, food, men, tax, needs). People shows homes filled as a bar and newcomers a minute; food is **minutes** the stores feed everyone; goods as icons (wood, stone, iron, arms); tax with the tithe and steward included. A vassal's place shows its tally and the vassal's opinion of you. **Send** opens Supplies from that village.
- **Supplies**: pick from, to, what to carry (food and building goods, food only, or building goods only) and whether four families go; it says what the wagon would carry and how long it takes, and sends it. **Short of** lists villages low on food or wood with a one-click run from the village with the most to spare (and says when a wagon is already coming). **On the road** lists wagons with what they carry, time left and any guard. A table shows what each village can spare. The rule stays half of what is spare, one wagon out per village; a wagon now carries up to 120 food, 60 bread, 80 wood, 30 planks, 60 stone and 20 iron (was 40/20/40/20/30/10, which fed a village of sixty for under a minute).
- **Vassals**: a list (opinion, a ▲/▼ for where it is heading, seat and trouble chips) beside one vassal in full: temper and knack; opinion with **every reason shown**, and where it will be in five minutes with a warning when they are about to stop paying or join a faction; what they want and how to give it; their power; what they have paid and sent and any favours owed; and every dealing (see "Vassals, deeper" below). A faction banner across the top gives its members, their men against yours and when they will make their demand, or warns when two are close to banding together.
- **Council**: the three seats, who sits there, what each does now, and candidates with the right knack starred; the council's counsel.
- **Houses**: each great house, your tie, their feeling, places, strength and gold; Deal opens their diplomacy panel.
- **Treasury**: what comes in (taxes, with what the tithe and steward add; vassals' dues as paid over the last two minutes; tribute from vassal houses), what goes out (elite pay, sellsword wages, road wardens), the net as planned and as **seen in the purse** over the last two minutes, how long the purse lasts if the net is negative, the gold in your vassals' purses, and taxes village by village.

The vassal list on the map's realm panel opens the Vassals tab; a vassal's place panel keeps dues, levies, gift, honour and the feud, and has "Deal with them in the Realm screen" for the rest.

## Vassals, deeper (built 2026-11-20)

After Crusader Kings' ideas (one place to see each vassal's opinion and its reasons, what they want, their power, a council, interactions and clear warnings), made the RTS's own in [src/world/vassals.js](src/world/vassals.js):

- **Knacks and the council.** Each vassal has a knack: a head for figures, a soldier's eye or a smooth tongue. The council has three seats: **Steward** (+10% taxes from the villages you run), **Marshal** (vassals send 25% more men when called) and **Envoy** (every great house's opinion of you drifts 8 higher). Each works in full for a holder with its knack and by half otherwise; a councillor refusing you does nothing. A seat pleases (+15, twice for the proud), a seat that suits their knack +5 more, and being put off −10. The landless at your court can sit too. Old saves give each vassal a knack and their old seat a name.
- **Wants change.** Six wants: a second village, a council seat, lighter dues, peace with the great houses (only your own wars count now), a war to win glory in, and a gift of gold. Each says how to give it. Met for 15 minutes, a want is a debt paid: +8 for 40 minutes, and they come to want something else.
- **New reasons in their opinion**: the proud and the ambitious envy a peer who holds more villages (−6); a vassal whose men reach 40% of yours thinks themselves your equal (−8).
- **Looking ahead.** `outlook()` works their opinion out five minutes on (marks fading, unmet wants and feuds growing) and warns when they will stop paying (below −25) or be ripe for a faction (−10). The Realm screen shows the trend and the warning.
- **Favours.** A good turn earns a favour (at most two): granting them land, judging their feud for them, pardoning them, a gift when they want gold, help in a lean year. A favour is spent on a demand for gold or on raising their dues or levies, which then pass without bad blood.
- **Dealings**: gift (100 gold; worth half again to the greedy); **honour before your court** (free, once every ten minutes each; +8, twice for the proud, and the proud among the rest −3); dues and levies; seat, move or unseat on the council; **grant** any of your villages or **take one back** (asks twice); look round their village; **demand gold** (half their purse, at least 30; −15, half again for the greedy; refused at −10 or worse unless they owe you); **muster a host with their men** (the Muster sheet with only their share ticked: their levy share from every place they hold marches to a place of yours you pick; called again within ten minutes they grumble −6, unless they want glory); judge their feud for either side or reconcile; **arrest** (asks twice; one who still pays comes quietly; a defiant one, below −25, may flee to their men and rise, at their men against the men at your seat, 10–80%, and their villages go free; every other vassal −10 either way); and for prisoners, pardon or **banish** (gone for good, the rest −4).
- **Glory.** Vassals' men out under your banners march as an army that remembers whose they are (`army.vassal`); taking a rival's place while it is out wins that vassal glory (+6, and meets the want).
- **Petitions.** Every 10–15 minutes one of your vassals (not one refusing you, nor one given land in the last three minutes) comes to your seat: help in a lean year (60 gold: +12 and a favour, or −8), leave to build a chapel, market or well from their own purse (+6 or −6), to carry your banner (+10, the proud and ambitious among the rest −4, or −5), or, from a devoted and well-off vassal, a gift of gold (take it, +3; or send it back, +10). Its picture will be `assets/art/events/petition.png` once painted and named in events.js `PAINTED`.
- **Fixed**: the herald for a vassals' feud, a vassal rising and a faction rising had no house to show and threw, jamming every herald after it; a herald now takes a vassal's name and colour. Vassal text no longer assumes "he"; new vassals don't share a first name with a living one.
- **Look, don't act** (2026-11-21, QC): in a vassal's village none of their regiments can be selected, so none takes an order (controls.js `watchOnly`, from the page's readonly mark); the stock panel has no tax − / +, Muster or Stand down and there is no build bar; the tax reads "Fair taxes, set by Sir …". Kept to the creator's read-only call; to change how a vassal runs it, deal with them in the Realm screen. `checks()` fails a look-round with anything on screen to click. On the world map a vassal's place reads "Sir …'s · sworn to you", not "Your house".
- **QC fixes** (2026-11-21): a greyed button in the vassal view says why it is off instead of its usual tip; a petition choice you can't afford says so on its face ("Send 60 gold (you have 10)") and looks greyed even as the first choice; taking back a vassal's only village says afterwards, in the toast and the log, that they have left for good; the departed and imprisoned give up their council seat at once (`checks()`: none keeps one).
- **Review fixes** (2026-11-21, Manager): the Supplies form sends from and to what it shows (place ids stay strings), and "Send food", counsel and "Short of" all pick the sender the same way (`giver`: the village of yours with most of it to spare). The Realm screen updates only what changed each second, so hover, focus, tooltips and scroll stay put. Every refused dealing says why on screen and in the console (`world.vassalAct`), and so does a petition whose terms no longer hold when chosen: gold is checked again then, so no purse goes below nothing. Road times and wagon loads come from supply.js (`runTime`, `runLoad`, `RUN_GOODS`). Taking back a vassal's only village says plainly they leave your service. `checks()` gained a Vassals group: one holder per seat, no councillor without a seat, favours ≤ 2, no purse below nothing, and the supply form's ends are what it sends.
- **Titles** (2026-11-21, roadmap "titles as ambitions"): raise a vassal one step at a time, always below your own rank: Sir or Lady to **Baron or Baroness** once you are count, then to **Count or Countess** once you are duke. Free and for good: +10 (+20 for the proud); the proud and ambitious among the rest −4 for fifteen minutes. **A real trade** (orchestrator's ruling, 2026-11-21, after Mount & Blade's fiefs: you make someone powerful who can later turn on you): a titled vassal sends half again as many men when called (Fair levies 45% → 68%, at most 90% of a garrison) but pays a quarter less in dues (Fair 30% → 22%); in a faction against you their men count double, and if it rises their villages stand against you with twice the garrison; every vassal minds harm done to a titled one half again as much (taking their land −18 instead of −12, arresting them −15 instead of −10). The raise button's tooltip spells out the trade before you click; the Terms show the shares as they are. A new want, *a higher title*, comes up only when you could give it. The name changes everywhere (map label, heralds, chronicle). `checks()`: titles are real and match the name. Numbers in vassals.js `TITLED`.
- **Marriages** (2026-11-21, roadmap "marriages as ambitions"): a new want, *a marriage into a great house*, picked only while some house you have met, at peace with you and warm (10 or more), would take a match. Arrange it from the vassal's Favour area: *Wed into House X (N gold)*, N half that house's dowry (`matchCost`, to the nearest 25); the gold goes to the house. They get +6 for good and the want's +10, owe you a favour, and the proud and ambitious among the rest mind it (−3 for fifteen minutes). The house likes you 8 more at once and **6 more for as long as their kin is a content landed vassal of yours** (`kinWarmth`, at most two vassals, so +12; it enters the house's drift target in diplomacy.js). **The price** (sharpened by the orchestrator's ruling, 2026-11-21: a sharper bind, never a surprise): while you are at war with their spouse's house they mind it (−15, "At war with House X, their spouse's house"), **they won't march against it** (`kinWar`: left out of Call the banners and Call to arms, said in the preview "Sir X won't march against their spouse's kin, House Y" and on the greyed button), and **a vassal already sour with you rises with that house**: if their opinion *without* the war on their kin (`baseOpinion`) is −10 or worse, they take the house's side, and their villages go over to it at once (their men double if titled, the others who stood by you +8, a herald and the chronicle say so). The match alone never does this, and the Realm screen warns beforehand ("Will rise with House X while you are at war with it"). The match button asks twice, and the second prompt spells all of this out. If the house is broken they grieve (−6 for half an hour) and the match is spent. A vassal weds once. `checks()`: a wed vassal's house is a real great house, and prices are whole 25s. Numbers in vassals.js (`KIN_WARMTH`, `WAR_ON_KIN`, `MATCH_WARM`).
- **A faction demanding a different king** (2026-11-21, roadmap "a faction demanding a different king"): when a faction of two or more makes its demand, it may name a king instead of asking for dues or freedom (`claimant` in vassals.js). The king is **the great house one of its members is wed into** (so a match is a risk as well as a gift), or, once you are a duke and the faction's men are 30% of yours (titled lords count double), the strongest house they know; always a house you are at peace with that is not your vassal. The Realm screen's faction banner names the king they would pick before they ask. **Give way** (what it costs is the orchestrator's ruling, 2026-11-21): the faction keeps its villages and pays light dues and levies, that house becomes your ally (so you cannot war on it without betraying it), and you send it a one-time gift of about 15% of your purse (`kingGift`: at least 100, to the nearest 50, never more than you have). No place is ever lost by giving way. The prompt sets both choices side by side: what giving way costs, and what refusing risks (how many villages and men go over, and the war). **Refuse:** they rise and their villages go over to that house (not free folk), which goes to war on you; the others who stood by you are pleased (+8). `world.factionAnswer`; checks(): a faction's would-be king is a living house at peace with you.
- **Test campaigns**: Count has one vassal, Duke three (the furthest plain villages, the first as steward), so the Vassals and Council tabs have someone in them.

### Houses that thrive: how a house's stewards decide (2026-11-28, [specs/HOUSES.md](specs/HOUSES.md))

Why: in the creator's campaign at minute 77 every house held 0 to 16 gold and some had more soldiers than people. They earned what you would from the same places and lost it to their stewards' decisions: farms unmanned (3 to 4 jobs a worker), food bought for the want of it, newcomers refused because the forecast counted the garrison, men drafted and sent home every few seconds, wares and training emptying the purse. **No free gold, men or caps: only how a house decides.** ([holdings.js](src/world/holdings.js), [rivals.js](src/world/rivals.js))

- **The year is forecast for the people.** Men eat only what is over (`feedMen`), so they no longer make a place look short (`ahead`).
- **Farms and lodges first** when a place is hungry or its year is short as things stand, one hand kept on wood (`hands`), as your villages move hands to theirs.
- **No workplace without hands** (`nextBuild`): homes if wanted, a jobless building further down the plan, or nothing. No second well.
- **A purse with a reserve:** the price of one call of its ban (`banCost`) is kept back from wares, hall and barracks training and companies. The ban answers a host really coming, a war against a house, or (past Settling) an alert, and leaves a minute's wages.
- **Only men it can feed and pay** (`mayDraft`): wages under 80% of income (the unpaid home guard aside); nobody drafted or sent into a garrison that went unfed in the last five minutes or that its stores cannot feed; a man sent home hungry is held back five minutes. Only a foe newly come lifts that. Wages past income stand the dearest surplus men down; a poor purse leans to building.
- **Parity:** standing down returns armour and shields as your disband does, and never turns hired men into a house's people; a company is hired only if income covers every wage, the other companies' too.
- **Differs from the spec:** the hunger memory is five minutes, not two (in trial runs two gave about a quarter more drafts, and one seed in three had under 3.5 houses able to pay); a steward with homes to spare builds nothing rather than a home.
- **The seat (experiment, off):** world option `lordSeat` runs a house's seat at your village's output and mood.
- **Also changed:** free villages and vassals' places are run by the same steward, so the first three rules apply to them too; a muster against a free village or a camp no longer calls a house's ban.
- **Measuring:** `tools/housesim/` runs seeds or a save with the player passive and tables the houses (its README).

**Measured** (the five houses together, one run each, passive player; "before" is `main` at 35b1fb0, "after" ca6656d; seeds over minutes 60 to 80, the creator's save over minutes 87 to 97):

| run | people | soldiers | gold held | can pay ban (of 5) | house leagues | food bought | drafted | stood down |
|---|--:|--:|--:|--:|--:|--:|--:|--:|
| 377328 before → after | 680 → 1,292 | 1,161 → 1,105 | 862 → 4,166 | 0.1 → 4.7 | 0 → 2 | 23,105 → 1,411 | 13,528 → 3,683 | 12,338 → 2,894 |
| 7 | 585 → 1,101 | 1,235 → 1,176 | 245 → 3,324 | 0.0 → 4.2 | 1 → 2 | 18,275 → 1,573 | 12,808 → 3,498 | 11,358 → 2,655 |
| 21 | 825 → 946 | 1,070 → 802 | 1,245 → 2,369 | 0.9 → 3.4 | 0 → 2 | 18,176 → 2,619 | 16,443 → 3,119 | 15,512 → 2,671 |
| save | 573 → 907 | 656 → 1,073 | 996 → 3,100 | 0.9 → 3.6 | 0 → 2 | 7,594 → 561 | 2,655 → 841 | 2,527 → 855 |

Short of the spec's bar: drafts and stand-downs are a sixth to a third of before, not under a tenth; on seed 21 people rose 1.15× and gold 1.9×, with 3.4 houses of 5; the save's gold rose 3.1×. Soldiers fell on seed 21.

**The seat experiment** (after → with `lordSeat`): soldiers 1,105 / 1,176 / 802 / 1,073 → 1,594 / 1,285 / 1,371 / 1,254 (seeds 377328, 7, 21, save); people 1,292 / 1,101 / 946 / 907 → 1,055 / 1,096 / 931 / 978; gold 4,166 / 3,324 / 2,369 / 3,100 → 2,798 / 3,185 / 2,155 / 3,245; can pay ban 4.7 / 4.2 / 3.4 / 3.6 → 1.8 / 3.0 / 2.0 / 3.9; biggest field force 287 / 392 / 194 / 235 → 500 / 298 / 327 / 195. The passive player fell at minute 77 / never / never → 47 / 55 / 58.

**Under the fallow winter** (made the default after those runs; same two builds' lineage, `main` at a107c46 against 35b1fb0, seeds 377328 / 7 / 21 / save): people 923 / 702 / 670 / 529 → 1,326 / 1,121 / 1,106 / 943; gold 401 / 704 / 747 / 372 → 4,052 / 2,996 / 2,796 / 3,218; can pay ban 0.0 / 0.2 / 0.1 / 0.3 → 3.8 / 3.9 / 4.0 / 4.2; food bought falls only to 31% / 41% / 23% / 21% of before; drafts to 29% / 32% / 31% / 16%.

Not measured: an active player; each rule alone in the finished build.

### Great vassals and their claims (2026-11-21, the climb's King depth)

- **How a vassal becomes one.** A king raises a vassal to **Duke**, the fourth title in TITLES (`from: 'King'`), with the same raise button. Nobody is made a duke on their own.
- **The trade.** A great vassal sends twice the men and pays a quarter more in dues (vassals.js `GREATED`), the reverse of a lesser title, which pays a quarter less. The cost is a claim (world/claims.js).
- **The claim.** A great vassal claims the place nearest their lands that they say is theirs by right. It can be one you run yourself (not your seat, the crown city or a camp) or another vassal's, but never a vassal's last place, since a vassal with no land is gone.
  - The claim shows in the vassal panel as "Their claim", with a grant that asks twice.
  - Unanswered, it weighs like a want: up to −12 over 15 minutes (`claimWeight`, one line in opinion()).
- **Grant it.** The place is theirs (+18, fading over 50 minutes). A vassal who held it minds it (−20), and the proud and ambitious among the rest mind it a little (−3).
- **The press.** After 15 minutes unanswered, or sooner once they are angry (opinion −10 or lower), they press it with a give-way-or-refuse ask. Refused:
  - **A vassal's place:** they seize it. The holder minds that you let them (−15), and the two fall into a feud (the existing feud rules).
  - **One of yours:** they cannot take it, and they do not forget it (−30, fading over 50 minutes). On a content vassal that is enough to push them toward the faction rules (vassals.js tickFaction), which handle any rising.
- **After a claim ends** (granted, refused or lapsed), the next comes 30 minutes later.
- **Never the crown.** A vassal claiming another king is the factions' (`claimant`).
- **Measured on the King save:**
  - The biggest vassal, raised three times, became Duke of Elmmere. Their dues share went to 37.5%, their levy share to 90% (the cap), and they claimed Oakley.
  - Granted: their opinion rose from 70 to 100, the cap.
  - Refused at the press, for a place of yours: 70 to 40.
  - Refused for Hollwick, held by Lady Edith Stour: they seized it and the two feud.
- **checks():** King 116/0, Duke 116/0, Count 80/0, with a new check that every claim names a place of yours the claimant doesn't hold.

## An interface that grows with rank (UI session, 2026-11-21)

The north star asks for an interface that *enables* depth rather than suffering from it. The audit (group notes, `ui-audit-2026-11-21.md`, with screenshots) found the opposite at the start: a Reeve with one village sees 24 goods (all 12 arms at 0), the Cathedral, Knights' hall, stone walls, masons, mercenary companies, a great keep and a seven-tab Realm screen with empty council seats, while the panels cover about 45% of a 1280×800 village and all of a 527×549 one. The fix is the Mount & Blade climb applied to the screen: **you see what your rank can use, and each new tool arrives with a one-line introduction.**

### Rules

1. **Shown when usable.** A panel, tab, button or good appears when its mechanic arrives: by rank where the rules gate by rank (templates at Lord, the knights' hall and cathedral at Count, gathering armies at Duke, decrees at King), by event where they gate by event (the first house met, the first vassal, the first sellsword company seen, the first plank or weapon in store). One table, `src/ui/unlocks.js`, says what appears when and its introduction line; every screen asks it, so nothing is gated twice in two ways.
2. **Greyed means "not yet, and here is why".** Anything shown but not possible now (too few planks, too few people) is dimmed with the reason in its tooltip. Things your rank can't use yet aren't shown greyed; they aren't shown.
3. **New things say so, once.** When something unlocks it wears a small red "New" seal and a one-line callout beside it ("New: town templates lay out a whole quarter at once. Towns tab."); using it or clicking the callout dismisses it. The seen list is saved with the campaign (`world.uiSeen`), so a reload doesn't repeat them and a new campaign starts fresh. A rank-up herald lists what arrived; the callouts show where it is.
4. **The 3D view comes first.** Every docked panel folds to its header with one click (the fold is remembered); the stock panel folds to a single strip of the goods that matter. Panels never overlap each other: the left column (stock over build) shares its height, and the build bar keeps one height whatever the tab. Below 1100×720, panels start folded except the one you're using; below 800×600 the top bar shows icons with their names in tooltips.
5. **One visual language.** Parchment panels with a bronze rim, the dark leather top bar, parchment ribbon buttons (never wooden frames), house-blue cloth only for what is chosen or the one primary action, ink colours from the tokens in skin.css (good, bad and warn chosen to read on parchment). One tooltip, styled as a parchment slip with the hotkey shown, on every button, good and number. Type: 11/13/15/18 px; spacing 4/8/12/16. Hover darkens and warms; disabled is 45% with no blue.
6. **Hotkeys on the face.** Every button with a key shows it (Space, M, Tab, − / +, B then a letter, the order keys).

### What each rank sees

| Rank | Arrives (with its introduction) |
|---|---|
| Reeve (1 place) | The village: stock strip (raw goods; *made* and *arms* rows appear with the first of them), build bar (Village, Gather, Craft, Military, Walls), the keep, regiments. Map: goals, your realm, Needs you. No Realm button: one village is the whole realm. |
| Lord (2+) | **Realm screen** (Realm, Villages, Supplies, Treasury); **Towns tab**; grant to a vassal; muster a host; hire masons; raise a great keep; **drill veterans** at a barracks; the knights' hall shown greyed, "From the rank of Count". **Vassals** tab with the first vassal, **Houses** with the first house met. |
| Count (5+) | **Council** tab; knights' hall and cathedral; captains running armies. |
| Duke (11+) | Armies in the field on the Muster sheet; bigger regiments. |
| King | Royal decrees. |

### Batches (one screen finished before the next)

1. **Village HUD**: the unlocks table and New callouts; the stock strip that folds; one-height build bar with Defences as its Walls tab; the keep panel trimmed (prose behind "more"); styled tooltips; top-bar hotkeys; small-window layout; parchment-legible colours in these panels.
2. **World map**: goals that end, a message lane that never covers labels or panels, the realm panel by rank, Needs you only for what needs you, event cards whose greyed choice looks greyed, place labels told apart from UI.
3. **Battle**: cards with labelled bars and a clear selection, orders bar that fits, deploy bar and messages apart.
4. **Realm screen frame**: tabs by rank and event (contents stay the vassals session's). *Built 2026-11-22:* the Vassals tab arrives with the first vassal, Houses with the first house met, Council at Count (the overview's council and houses boxes with them); Treasury, Villages and Supplies come with the screen at Lord. Each new tab wears the "New" seal and gets its one-line slip inside the Realm screen (with the screen shut, the Realm button stands in). Duke's *Gather your armies here* and King's decrees are introduced the same way. The frame is sized in its own zoomed units, and the map's panels step aside while it is open (skin.css).
5. **Menus**: the title page and loading screen in the game's look, help per screen instead of one wall, the Muster in parchment.

## Game feel (fx.js, rts-feel session, 2026-11-21)

One effects module, `src/fx.js`, one Fx per scene (`fxFor`), fed by the views with one-line hooks: BattleView (every battle, village fight and storm), Controls (orders), TownView and WorldView. It reads state by diffing, so the simulation files stay untouched. Particles are pooled instanced meshes made only near the camera, on game time (they freeze while paused); markers and shake run on real time. `localStorage['rts.quality']` (low, medium, high; `setFxQuality`) scales counts, trails, chimneys, blood and shake.

- **Orders**: a ring where a move goes and arrowheads flowing along the path; a red ring on an attack's target; a ring on a charge. Selected regiments show a faint gold footprint. No order bark yet (no voice files).
- **Combat**: a man struck flashes pale; sparks off mail and horses, a cloth puff and a few small dark drops otherwise; dust where a man falls; short streaks behind arrows and dirt where they land; dust behind running men and horses, a cloud behind a rout; a morale bar of pips under every banner, and banners that dip when wavering and lean hard in a rout; stones and falling walls throw dust and debris and shake the camera a little; gold sparks from the winners' banners when a battle is won.
- **Village**: scaffolds round sites that rise with the work, dust while men build and a burst when done; smoke from damaged buildings and flames once badly hurt; a ruin collapses in dust and smoulders for 90 s; chimney smoke from homes and hearths.
- **World map**: a smoke column over places being stormed, raided or starved; dust where armies meet; a pale plume in the new owner's colour when a place changes hands; dust at a new battle cairn; a ring where you send an army. Nothing on the map glows or flickers, since it is read alongside panels (Manager, 2026-11-21).
- **Quality**: fx reads `quality()` and follows `onQuality()` from src/look.js (low, medium, high; the Picture row in the sound panel). Medium is the default, so its counts are tuned to still read well.

## Day and night (creator's rulings, 2026-11-21 and 2026-11-22)

On the campaign clock a day is 240 seconds (look.js `DAY`), and the same day lights the world map, villages and battles. The creator liked the first night (c79c14e) but ruled that **"night should not last as long as day"**, and then that **the day should be longer while night, dusk and dawn keep their length**. At 1x a day is **180 s of daylight, 12 s of dusk, 36 s of full dark and 12 s of dawn** (look.js `PARTS`: 75%, 5%, 15%, 5%), with dusk and dawn still clearly seen; at 4x a night lasts about 9 s. Noon falls 30 s into a new campaign. The year stays 1200 s (`YEAR`), so seasons pace as before, now five days to a year. Night is a dark moonlit blue with stars. Regiments read by a torch beside each banner, by their banners and by their rings, not by a bright world. Windows light in villages and on the map, and wall torches light, through dusk; they go out through dawn. The sun and moon dial by the clock, and the sounds of the hour (audio.js `hour`), follow the same parts.

## The journey, rank by rank (climb session, 2026-11-21)

Played by hand on 2026-11-21: a new campaign to Lord (33 min), then the Lord, Count and Duke test saves. Full notes are in the group notes, `climb-playtest-2026-11-21.md`, and `player-round1-summary.md` agrees with them. What the climb felt like:

- **Reeve:** nothing threatens you for twenty minutes. Minutes 2–11 are spent waiting for wood. Sending the retinue to work costs nothing, because nobody comes.
- **Lord:** gold piles up (1,700 by minute 30) with nothing to buy.
- **Count:**
  - Calling the banners from a village with no food starved 13 men to 3 between two of my own villages.
  - A blockade starved my own 88 men to nothing in three minutes, while the place I besieged still had food.
- **Duke:**
  - The banners took the shortest roads through enemy places and attacked them piecemeal: 108 of 296 men reached the muster.
  - Each free place's villagers cost a third of a 100-man army.
  - The treasury reached 40,000 gold with nothing to buy.
  - The crown is a count of places, not a moment.

The common fault: **each rank adds tools but doesn't take away the old chores.** Your own logistics punish you hardest, and both the very start and the very top are flat. The journey below fixes that, rank by rank. For each rank it gives a sharp struggle, the tools that relieve the rank before, new trouble, and a moment of spectacle.

| Rank | The struggle | Tools that relieve the old loop | New trouble | Spectacle |
|---|---|---|---|---|
| **Reeve** (1 place) | **Outlaws come for your stores** from about minute 5. The retinue is the only real defence, so sending it to work becomes a gamble. | The retinue, the militia, the first barracks. | Two outlaw bands in the first quarter hour, sized to your men and stores. | The first band seen off: the retinue comes back blooded. |
| **Lord** (2–4) | Two villages to feed and guard, the camps' raiders, the first house you meet. | **Your own lands feed your armies**: no deserting between your own villages. Supply runs and town templates. | Your first vassal's wants; tribute demands. | The herald and the Lord's fanfare. |
| **Count** (5–10) | The houses take notice; walled places to take. | **Treat with a free place**: gold buys its fealty without a storm (the treasury's first big use, and the village keeps its people). **The banners march only through friendly land.** **Besiegers forage**, so a blockade is a real choice. Captains, the knights' hall. | Factions and rebellions; relief hosts at your sieges. | The knights' hall milestone. |
| **Duke** (11+) | A coalition of every house; half the realm to hold for the crown. | The Muster takes armies in the field, 40-man regiments. Treating with free places is now worth its price. | The coalition raises one host that marches on your best place; break it and the league is broken. | **The coronation at Kingsbridge**: an event card with a choice (largesse, a tournament, pardons). |
| **King** | The north: Part 2, the wall falls. | Royal decrees. | Great vassals with claims; the host of Norrhold. | The wall falling (built). |

### Batch 1: the Reeve opening and the logistics traps (built 2026-11-21)

- **Outlaws on the roads** (rivals.js `outlawMind`). Twice in the first quarter hour, a band of outlaws comes for your home village:
  - **When:** the first at about minute 5–6, the second at about 12–14.
  - **Size:** 8 men, plus your strength under arms and a share of your stores, at most 18. A fat, well-guarded village draws a bigger band.
  - **Fighting them:** it is a normal raid on the village, so the attack prompt and the militia apply.
  - **If they get away**, they carry off 35% of the village's food, bread, wood, planks and iron, and up to 120 gold from the treasury (economy.js `rob`, world.js `OUTLAW_TAKE`).
  - **Played on seed 7:**
    - With the retinue at home, the first band (14 men) broke at once. One retinue man fell, and the retinue came out blooded.
    - With the retinue sent to work, the first band (10 men) burned two houses and got away with 82 food, 43 wood and 105 gold. The second (17 men, at minute 13) took 140 food, 43 wood and 120 gold.
  - **Gentle** (creator, 2026-11-28: "yes there should be a raider early"): the bands come too, at 0.7 of the size, and the second only if the first was beaten off.
  - **Exceptions:** none come while the outlaws are paid off or under the king's peace.
  - The opening message now warns of them.
  - **Why:** the creator's "brutal early". It makes the retinue a real choice: twenty swords or twenty more workers.
- **Your own lands feed your armies** (supply.js). An army within 220 paces of a place of yours (or a vassal's or ally's; `HOMELAND`, about 40 seconds' march) does not desert.
  - Its carts refill from the nearest village of yours that has food to spare.
  - If none has, the army lives off the farms round about: the nearest village loses a little mood ("soldiers quartered on the farms") instead of men.
  - Out beyond your lands, the old rules stand: carts, wagons, and desertion when the food runs out.
- **Besiegers forage.** An army blockading a place eats at a quarter of the usual rate, living off the fields round it.
  - The blockade message now gives the race: how long your carts last against the place's stores.
  - Starving a place out is now a choice you can win, not a trap.
- **The banners march through friendly land** (world.js `route(from, to, pass)`).
  - Each column called to a muster takes the shortest road through your own, your vassals', your allies' and peaceful places.
  - Columns with no such road to the muster gather instead at the place of yours that most of them can reach through friendly land, nearest the muster. You muster them there and march as one host. A column that can reach neither stays home, and the call names it.
  - Before, columns blundered into enemy places one at a time and were thrown back piecemeal.
  - **In the Duke test save:** Kingsbridge sits among enemy and free places. Before, nine columns set out for it and 108 of 296 men arrived. Now 176 men gather at Cranholm Castle as one host, and three villages cut off beyond enemy land are named.
- **Treat with a free place** (Count and above). The attack prompt on a free place offers *Treat with them* for gold. The price is 6 gold a villager and 10 a man of the garrison, half again for a market, abbey or castle.
  - Paid, the place swears to you whole: its people, stores and garrison stay.
  - It is the treasury's first real use, and the answer to "storming a village kills its people" from player round 1.
  - Rival houses' places can't be bought this way: their lords would never sell.
  - **In the Count test save:** prices run from 320 gold (Redgate, 4 men) to 1,710 (Ashley Castle), against a 3,800-gold treasury. Redgate swore for 320 and kept all 47 of its people. Before, a storm cost a free place half its people.
- **The blockade, played** (Count test save): Brackholm's 144 men sat down before Varn's Emberley, whose stores were to last 20 minutes against 14 minutes of carts.
  - One wagon kept the army fed.
  - Varn sent three relief columns, and each was fought off in the field.
  - Emberley starved into surrender at minute 49.
  - Before, the same blockade starved the besiegers in three minutes.

### Round 2 fixes on the climb (2026-11-21, from the playtester's seed-61 round)

- **Tribute buys what it says.** Before, the demands cost 500 gold in 22 minutes, and Varn declared war seven minutes after being paid.
  - A house's demand now says "Paying buys 20 minutes of peace with …".
  - Paid, the house keeps a 20-minute truce. Its war choice already respects truces, and no league against you takes it in while the truce lasts (`dip.paidUntil`).
  - No house demands within 10 minutes of another's demand (`w.tributeAt`).
  - One payment to an outlaw chief now buys peace from every band for 20 minutes, and no other chief asks while it holds.
  - Numbers in diplomacy.js `TRIBUTE`.
- **Goals never lag behind.** A goal is ticked quietly when a later one is already done. The Lord test save showed "Arm them" with 56 men and a castle; now it shows "Become a count". (`goals.js updateGoals`)
- **The attack prompt gives the odds**: "Your 36 against about 90. Auto-resolve: all but certain to fail."
  - `world.autoOdds` works out auto-resolve's real chance from the same power roll it uses (a 0.85–1.15 roll on each side), with the folk who turn out and the walls. It also gives what a win would cost.
  - Checked against a real auto-resolve on the Lord test save: 36 against 90, predicted certain to fail, and it failed.
- **The spy can be followed.** The target's map label reads "your spy · back in 2:14", the place panel shows the same countdown, and the send message gives the minutes to expect.
- **Worn-down companies are put to you.** When a hired company falls below a quarter of its size, its captain asks: fill the ranks (the hiring price for the missing men), let them go, or keep them. Before, the Black Lanterns sat at 10 men on full wages. A company that breaks up below 3 men takes its last stragglers with it, so no "Grey Company: 1" is left under a dead name. (companies.js `askWeak`, `refillPrice`)
- `checks()` Journey group adds four checks:
  - no company of yours stays worn down without being asked;
  - a broken or free company leaves nobody behind;
  - no house paid tribute is in a league;
  - no goal shown has already been passed.

### Round 3 fixes on the climb (2026-11-21, QC and the Manager)

- **Marching on a house at peace asks first.** Before, an army sent to Coldden sat silently ("Waiting at Coldden").
  - Ordering an army onto a place of a great house you are at peace with now opens "March on Coldden?". It says the place's owner, that you must declare war first, and what war costs (`diplomacy.js warCost`):
    - any truce or paid-for peace broken, and that every house will think less of you;
    - any marriage or alliance betrayed;
    - a sworn house lost, or a house's backing of your claim lost;
    - which of your allies and vassal houses will join you;
    - their men against yours.
  - The choices are "Declare war and march", "March there in peace" and "Stay".
  - An army already waiting outside gets "Attack Coldden?" with "Declare war and attack", which goes straight to the assault prompt. Ordering it onto the place again after war is declared some other way also attacks.
  - An army that does arrive at peace logs "Fourth host waits outside Coldden: you are at peace with House Dunmore. Declare war on them first to attack it."
  - The map hint reads "March on X: H is at peace with you, so you will be asked to declare war".
- **Each rank's test save carries what the rank opens** (`testsaves.js`):
  - Every rank gets a barracks in Ashford, with 24 spears and shields and 12 bows and 120 arrows in its racks.
  - Count and Duke also get a knights' hall at keep level 3, 12 veterans, and mail, plate, swords, lances and horses for a batch of men-at-arms or knights.
  - The test save starts on its rank's goal.
  - Checked results:
    - Count: the banners raise 24 levies, and the hall trained 6 knights in 7.5 minutes.
    - Duke: 48 levies raised and 163 men answering, with three vassals sending 16 each.
- **"0 levies" from the banners was right, not a bug.** Levies are raised only where an active barracks has kit in its racks, and the old test saves had none. Even now, the Lord save (one village besides the castle) sends no one: Ashford's 20-man guard keeps its 12 levies and the retinue home.

### Round 4 fixes on the climb (2026-11-21, QC and the Manager)

- **Goals never lag or repeat** (`goals.js updateGoals`):
  - The goal shown is always the first one not passed: past the furthest goal done.
  - Each tick announces at most one goal, the furthest one finished.
  - A world with no goals counted yet (a new or test campaign, an old save) is set quietly, without a toast for everything it already holds.
  - Before, the Count save toasted "Feed your people" twice, and the Lord save showed goal 0.
- **The retinue always answers the banners.** It is the lord's household, not the village's guard. The guard of 20 is made of the village's levies and garrison only. On the Lord save the 19-man retinue now marches and Ashford keeps its 12 levies.
  - The preview says who stays and why: "Ashford raises 12 fresh levies and sends 19 (your retinue); it keeps its 12 levies as its guard."
- **The bands are warned of and answered plainly:**
  - The help page, the opening message and the first goals' tips say a band will come and what to do: keep the retinue home, and right-click the outlaws with it.
  - Band sizes are exact ("18 men"), not "about 20".
  - A beaten band says "The outlaws are beaten off at Ashford: 13 dead, none of ours." A band that gets away says what it took, with the dead. Both lines go to the village if you are watching it, and to the map log otherwise.
  - The bandit chief's portrait (assets/art/portraits/bandits.png) is queued with Art for Codex.
- **A worn-down household guard is put to you.** Below a quarter of its 30 men in one of your villages, you choose: fill the ranks (5 gold a man), send them to work as villagers, or keep them. (`companies.js tickHousehold`; asked once, saved on the regiment.)
- **No wagon, in your own lands, is no alarm.** The army card says the farms round the nearest place will feed the men, instead of "No village has food to send".
- **The Count and Duke saves' hall kit sits in the hall**, where the banners cannot arm levies with it. After calling the banners on Count, the hall can still train both men-at-arms and knights.

### The Duke batch (built 2026-11-21)

- **One league host** (diplomacy.js `raiseHost`, `tickHost`). When a coalition forms, every member sends two men in five from each of its places to one host. It gathers at the leader's place nearest your best place (your seat, else your biggest village), with the engines its members have built (siege.js `leagueTrain`: each member keeps a train ready at its place nearest your seat while the league stands, if your seat is walled).
  - It waits there two minutes, which is your chance to strike it, then marches on that place. A herald names its size, muster and target.
  - While the host lives, no member musters a host of its own against you; their raids go on.
  - **The host beaten means the league is broken.** In an ordinary league war, a victory card names the former members. Each offers a separate white peace on the current borders. The player's wars and sieges continue until the player settles with a house. Accepting starts that house's ten-minute truce. That covers a host routed in the field and a host beaten off at your walls. A host that takes the place it went for (or one on its road) stands there as its garrison, and the league gathers another five minutes later.
  - Buying the league off, or the league ending in the old ways (members leave, you stop frightening them, forty minutes pass), sends its host home.
  - On the Duke test save, forcing a league: 156 men from five houses gather at Market Brambury against Ashford.
- **The coronation at Kingsbridge** (events.js `coronation`). Crowned by sword or by acclaim, you get an event card before the victory card. It offers three ways to mark the day, and each carries into the war in the north:
  - **Largesse:** a quarter of the treasury (at least 500). Every village gets +15 mood for twenty minutes and less grief; every great house +10.
  - **A crowning tournament:** an eighth of the treasury (at least 300). Each of your captains gains a level; every great house +5.
  - **Pardons:** free. Grief is wiped in every village (+8 mood), the outlaws keep off your roads for forty minutes, and the great lords grumble (−4).
  - The choice is written in the chronicle and on the victory card. The card plays 'fanfare' for now; the Audio session's 'crown' can replace it (`// audio: crown`). A seat changing hands plays 'horn' in place of its 'seatfalls'. The 'unlock' sound is already raised by ui/sounds.js.
- **Gold sinks for a duke.** The Duke test save holds 22,000 gold, and a house's peace cost 200.
  - A lord's price for peace now adds a twentieth of your purse beyond 2,000 (capped at 4,000). On the Duke save that is 1,200–1,250 a house, and 4,550 to buy off a five-house league.
  - A free place's fealty costs 1.6 times as much from a duke as from a count (TREAT.duke): Elmmere 1,280, Keldale Abbey 1,730.
  - The palace at Kingsbridge costs 4,000 instead of 900.
- **Goals for Count and Duke** (goals.js): "Become a duke: hold eleven places" (its tip names treating, the banners and siege engines), then "Take Kingsbridge" (its tip warns of the league's host), then the crown.

### The Muster: one sheet, one host (2026-11-28, [specs/MUSTER.md](specs/MUSTER.md))

Why: raising men was four buttons with four sets of rules, banners arrived as a dozen small columns that dissolved into garrisons, and no battle had 300 a side. The goal: **one decision (how large a host, from where, at what price) that makes one army that stays one army.** Rules in [src/world/muster.js](src/world/muster.js), screens in [src/mustersheet.js](src/mustersheet.js). Call the banners, Call the arrière-ban, Gather your armies and a vassal's Call to arms are gone; a Reeve keeps Muster the garrison.

- **The sheet** opens from **Muster a host** (from Lord): the realm panel, a place of yours (a vassal's too), an army of yours, and a vassal's page on the Realm screen (only their share ticked). Pick where; the arrière-ban's default (`musterPlace`) unless opened from a place. Rows with tick boxes: that place's garrison and levies; each village's spare men (and fresh levies raised at the muster itself); each vassal's share, with the reason when one refuses; each place's countryside, ready, out (with **Send home**) or resting; from Duke, each free army. Men, gold, food a minute and when each would arrive; Tick all and Clear per group. The foot: men against the army cap and who would stay, gold, food, when all are in. One button: **Muster**. Ticked at first: the garrison, the villages and the vassals, not the countryside or your armies.
- **One reckoning.** `musterPlan` is what the sheet shows and what `musterHost` carries out; a check holds them equal.
- **The host.** `w.hosts = [{ id, name, at, marched }]`, "The host of Ashford". Every man carries `hostId`, `src` (the place he was raised from) and, a vassal's, `vas`, through villages, garrisons, armies, fights and saves (economy.js `marks`); wounded and joins never merge men of different calls (`sameCall`). One log line and one notice a call. A second Muster at a place where a host stands adds to it.
- **Columns** march as before and say nothing. On arrival they go into the village keeping the mark; the place's card and Needs you say "412 of 740 here, the rest in about 2 min". If the host has marched, a latecomer follows it through your own or peaceful land and joins it, else waits at the muster. A column you order elsewhere is no longer a column.
- **March the host** on the card takes every marked regiment there out as one army, within the cap; it can be pressed before all are in.
- **A host stays a host.** Taking a place or coming home, its regiments keep the mark; the card offers **March the host on** and the garrison to leave: nobody, the guard (20, the default; bows and spears first, the retinue never, the arrière-ban only if nobody else can make it up), 50 or 100.
- **Disband the host** (asks twice): village men march home (levies become villagers there, others stay in the garrison), vassals' men to their lords' places, the ban goes home at once, armies you gathered stay armies. Refused while any of it is fighting.
- **Vassals' men** are told apart by their mark, not their army, so they stay theirs after joining yours: the vassal pays them. A vassal called twice within ten minutes grumbles (−6) unless they want a war, whichever way they were called.
- **Not done:** a house's host does not carry a mark (they have no sheet and nothing to disband); the rule they share is the ban per place. A host's men standing in a vassal's village are marched from its card, but the vassal's own call could draw on them.

### Army caps by rank (2026-11-21, ROADMAP "Caps that grow toward it")

- One army of yours holds at most **Reeve 150, Lord 300, Count 600, Duke 1,000, King 1,200** men (world.js `ARMY_CAP`). The battle bench holds 1,276 men at 11 ms on Medium (fidelity 2730ca4). A duke's 1,000 leaves room on the field for the host he meets, and a king fields it all.
- Mustering takes regiments in order until the next would pass the cap. The rest stay, and the log says how many and why.
- Joining two armies moves men up to the cap. The rest stay an army of their own, with their share of the food.
- The army card reads "240 of 600 men", with the reason in its tooltip. The muster button's tooltip says how many march and how many stay. The join buttons say how many fit. The March out button turns amber when the chosen regiments pass the cap.
- Not capped: two of your armies storming the same place, and your village's own defenders.
- **The economy can't fill the cap yet.** On the Duke test save (11 places, about 400 people in your villages), a duke can raise about 400 men at most:
  - the banners: 147, plus 22 already at the muster place;
  - three vassals: 48;
  - every sellsword company in the realm together: about 180.
  So the rank caps are headroom until a bigger source of men lands. That source is now the arrière-ban, below.

### The arrière-ban (built 2026-11-21, orchestrator's ruling)

- **What it is.** From the rank of Lord, every place you hold, a vassal's too, calls up men from its countryside, beyond its village people. No villager is taken. **Lord 30 a place, Count 45, Duke and King 60** (world/arriere.js `ARRIERE`).
- **Per place (2026-11-28, see "The Muster").** Each place keeps its own ban, `p.banState = { until, rest }`: call some and the others stay ready. A called man's term starts when his host marches (see "The north made fair to answer"; before that, `u.until` is `UNMARCHED` plus the time of the call). Sent home early, they go at once and the place's rest starts then (`sendBanHome`). The houses use the same rules (`houseBan`: their places nearest the muster first, as far as purse and room go, whole places only once any of their ban is out; `houseCall`; the league's levy).
- **The cost.**
  - Gold to call: 3 a man.
  - Food to keep: they eat like any army (supply.js), loading carts from their own place's stores. Inside a village they eat from its stores, since a village feeds only its own people. A village with no food to spare sends a regiment of them home hungry.
- **Mass, not quality.** They are militia spears: no armour, morale 45, weaker than spearmen.
- **Arm the ban** (creator, 2026-11-22, [src/world/ban.js](src/world/ban.js); the plan is in the Orchestrator's notes): "the arrière-ban is tied to the land, so if the enemy takes that village the arrière-ban keeps that equipment and experience". A place keeps a roster of armed men, `p.ban = { units: [{ key, count, name, armour, shield, xp, battles }] }`, not counted anywhere until a call.
  - **Arming is your choice, never automatic.** At a village's barracks (rank Lord up), the *Arm the ban* block arms a batch of ten as militia, spearmen, swordsmen, archers or crossbowmen, in no armour, leather, mail or plate: the same kit sum as a levy (`outfitKit`), taken off the racks (then the stores) for good, never returned. At most the rank's number (30, 45, 60 at Lord, Count, Duke and King) counting those armed and those out. Only at the village's own barracks; a place with no town stays plain. A call raises its roster first, the best kit first (`takeRoster`), and fills up to the rank's number with plain militia.
  - **They keep what they learn.** The armed men carry `home` (the place's id) and `until`. When the time is up, or they are sent home hungry, they go back into the roster (`returnToRoster`, from `tickArriere`) with their experience averaged by numbers and the most battles kept; the dead are gone, kit and all. `power()`, the fight and the saves already read `armour`, `shield`, `xp`, `battles`, so no battle code changed; `home` rides on `carry`, `gearFields`, the garrison merge, `packTown` and the loader.
  - **It belongs to the land.** `takePlace` leaves `p.ban` where it is, so whoever takes the place has it at its next call, and says so in the chronicle ("The armed ban of X now answers to Y"). Men still out serving when it falls serve out their time with their new lord and then go home to it.
  - **Houses and vassals arm by the same rule** (`aiArm`, from `tickEconomy`): a place with a barracks, a batch of ten a minute at most, the best of plate, mail and leather it has a full batch of kit for, out of its own `eco.stock`, never past its rank's number. `houseCall` takes the roster first too.
  - Hand-checked on the Count test campaign: Ashford armed ten spearmen in mail (10 spears, 10 shields, 10 mail off the racks) and ten in leather, called them (roster first: 10 mail, 10 leather, 25 militia in the village), fought a raid of 40 bandits (10 mail all alive, 4 of the 10 leather, xp 1.4 and 2 and one battle each), and at the end of the ten minutes 10 mail and 4 leather were back in the roster with that experience; by army the same; a capture passed the roster to House Varn with its xp and its call took it (`houseCall`); a save and reload kept the roster and the village regiments' `home`.
- **Time served.** `ARRIERE.serve` (800 s, about thirteen minutes) from arrival; then the place rests five minutes (`ARRIERE.rest`).
  - Each unit carries its own time home (`u.until`, `r.until` in a village). It survives joins, garrisons, field fights, wounds and saves, through `carry()` and `gearFields`.
  - Garrisons never merge levies with men who stay.
  - A village under attack keeps its levies until the fight ends.
- **The march.** The levies march by friendly roads. A place with no such road to the muster sends them to the stage, where the banners gather too (`muster.js stageFor`).
- **The league uses it too, on your rules** (Orchestrator, 2026-11-21: no free men). Each member calls its own arrière-ban (`houseBan`): its rank's levy from each of its places (rank by places held, `rankOf`, the same as yours), 3 gold a man from its purse, ten minutes of food taken from its stores, and not again until its countryside has rested. A house that cannot pay sends fewer. The whole host stays within one duke's army (1,000 with engines), as yours does. Their term starts when the league's host marches. Engaged-bot sims, league host at minute 62: seed 91, 741 paid levies against 767 under the old free rule; seed 7, 729 against 755. The purses pay for nearly all of it (1,300–5,200 gold left a house), so the duke cap, not the gold, is what binds.
- **Measured on the Duke save:**
  - 11 places, 660 levies, 1,980 gold.
  - With the banners, 494 men stood at Ashford and 244 at Kingsbridge, the staging place. That is 738 men, plus about 180 sellswords, so about 920 against the 1,000 cap.
  - The league host came to 1,226 before its cap: 168 from garrisons, 1,032 levies and 26 engine crew. It is now capped at 1,000.
- **Open:**
  - A duke's 1,000 against a league host of 1,000 puts about 2,000 men on one field. That is past the 1,276-man battle bench, so it is for fidelity and QC to measure.
  - If the league's strongest house has no road to your best place, `raiseHost` raises nothing. That rule is older than the arrière-ban.

### Hungry villages and the carpenter (round 4 fixes, 2026-11-21, playtest seed 105)

- **The carpenter's shields start switched off in your villages** (recipe flag `start: 'off'`, economy.js `place`). It makes planks only until you switch shields on in its panel; stewards' places keep the shields they always made (`off` would have stopped them too). The shields were eating planks, and so wood, with nothing saying so. Saves keep their own switches, so the creator's campaign is untouched.
- **A village says when building is held up** (`woodOutlook`). Two ticks of the meal clock (a minute) with a site "Waiting for wood/planks": one event in five minutes and a Needs-you line (level 3) naming the cause (no woodcutter, woodcutters with nobody at them, a workshop making something from it, or the cutters not keeping up) and the fix.
- **Why a taken village starved (found by capturing five rival places on seed 105 with few people and little food: two never recovered in thirty minutes).** Not a food-carrying problem. Villagers took the nearest open job, so a handful of people filled the keep's and storehouse's hauler places and the nearby workshops, and nobody was left for the farms. The haulers had nothing to haul, nothing grew, the stores stayed empty, so the village stayed hungry, and a hungry village takes no newcomers. A village never takes food from another and never moves people; only armies' carts do (supply.js).
- **The fix is job order, not aid.** A village with under three minutes of food in its stores (`foodShort`) fills farms and lodges first, then everything else nearest first; haulers only as many as the meals lying at the farms call for (one at least, more as the farms get hands: `foodHands`, `foodRank`). Every six seconds, with a farm or lodge going empty and nobody idle, a hand comes off the job the village misses least (haulers beyond the yard, idle workshops, the rest; never the last hauler, the last woodcutter or the priority) and goes to the food (`updateFoodHands`), said once: "Food is short: hands are taken off the storehouse to work the farms." Same five villages: all five fed within five minutes, the worst hungry for about a minute.
- **The governor builds no farm while food places stand empty** (a farm with nobody to work it feeds no one); it says so once ("building no more farms: N food places stand open").
- **No silent starving.** `foodCause()` names what is wrong in one place (nothing growing; nobody at the farms; meals piling at the farms; first crop coming; farms with no hands; too few farms) and the early warning, the hungry alert, the panel line and the Realm screen all use it. "Food has run out" in the panel no longer hides that meals lie at the farms.
- Not built, on purpose: food carts between your villages. It would loosen the economy's balancing act; see QUESTIONS.md.
- checks(): "a hungry village with few hands works its farms first and is fed within five minutes" (a throwaway village laid out so the nearest jobs are not the farms; hungry for ever before the fix), "a new carpenter makes planks only".

### Slower midgame gold, and troops you earn (2026-11-22, creator's feedback after about 80 minutes of play)

The creator: "midgame nothing for that much gold. it should be slower to get", and "at 160 people i wanted to make more soldiers that can take nearby settlements. i would want more and better troops. you gotta earn those in the game, but its fun." Ashford made about 100 gold a minute at 160 people; wages didn't pinch, because troops don't stay in the field long. Kept as they were: becoming Lord, town templates, growth speeding up, early raids, the barracks arriving in time, and the see-saw of shortages.

- **A flatter tax curve** (a keep's reach of 20, 40, 50, 55, 60 heads, a sixth beyond): replaced the same day by tax from development (see "Tax from what a place has built" below).
- **Drilled men, from Lord** (battle.js `serjeant`, `yeoman`; economy.js `DRILLED`, `DRILL`, `trainsAt`). Veterans drill at a barracks, in batches of up to 10, with 40 drilled men a barracks:
  - **Serjeants**: spearmen in mail who brace and hold (hp 15, atk 5, def 6, morale 80; levy spearmen are 12, 3, 5, 65). Each needs a spear, mail and a shield if there is one, 20 gold and 25 s of drill.
  - **Yeoman archers**: bowmen in leather who shoot further, faster and harder (range 100, reload 3.8, arrow 6, quiver 30; levy archers are 85, 4.5, 5, 24). Each needs a bow, 12 arrows, leather armour, 20 gold and 25 s.
  - Each draws 1.2 gold a minute (`DRILLED.pay`, world/treasury.js `payOf`), between mail (0.9) and a man-at-arms (1.5). Mail comes from the armourer and leather from the tanner, as now.
  - Drilled men are levies of their kind: they stand down, go home with their experience and rack their kit like any levy, and refit. They graduate with their best man's experience +1 (elites +2). Serjeants wear a cross-marked tabard over the spearman’s armour. Yeomen wear a house-coloured cape and shoulder mantle over the archer’s armour.
  - The rank gate is `town.drillRule` (World.makeTown). The barracks panel shows "Drill veterans" from Lord (ui/unlocks.js `drill`, with its introduction on the barracks button).
- **One path for the hall and the barracks.** `Town.trainCheck`, `train` and `updateHalls` serve both, by `trainsAt(building)`. Veterans already promised to a batch in training are no longer counted twice (`inTraining`). The houses use `World.trainAt(p, e, h, dt, 'hall' | 'barracks')`: a house drills once it holds two places, as you do from Lord. In the sims (all houses together, seeds 21 and 91), houses drilled 60–230 serjeants and 20–65 yeomen and trained 100–200 men-at-arms by minute 120, the first drill at minutes 12–15.
- **Knights' hall fees are real money**: a man-at-arms 60 gold (was 8) and a knight 150 (was 20). The hall still needs Count and a keep of level 3.
- **The next step in sight.** At Lord the knights' hall is shown greyed on the Military tab, labelled "From the rank of Count" (ui/unlocks.js `ahead`, `why`; townhud `soon`). It can't be clicked until Count.
- **Test saves**: every rank's barracks gets 10 veterans, 10 mail and 10 leather armour to try the drill.
- checks(): "training: drilled men and elites cost real gold, earn more pay, and wait for their rank" (fees, pay order, what each building trains, the greyed hall by rank, and each barracks of yours refusing to drill before Lord).

**Sims under the keep's reach** (seeds 7, 21, 91 to minute 120; your gold / tax a minute / wages a minute; for the sims under tax from development, see the next section):

| Run | Minute 60 | Minute 90 | Minute 120 | Notes |
|---|---|---|---|---|
| Passive 7 | fell at 40 | | | Varn's war at 14 |
| Passive 21 | 1,132 / 14 / 0 | fell at 76 | | Wyndham's war at 13 |
| Passive 91 | 1,349 / 45 / 5 | 2,624 / 47 / 5 | 3,842 / 52 / 5 | alive at 120: one place, 18 men, at war with Varn, nobody near at 110 |
| Engaged 7 | 373 / 98 / 139 | 0 / 117 / 227 | 2 / 132 / 261 | 45 companies stood down unpaid |
| Engaged 21 | 519 / 149 / 128 | 4,895 / 298 / 209 | 13,849 / 368 / 262 | two market towns |
| Engaged 91 | 23 / 96 / 149 | 0 / 98 / 266 | 0 / 124 / 375 | 96 stood down unpaid |
| Fighter 7 | as engaged | as engaged | 2 / 138 / 362 | war on Penhallow at 98 |
| Fighter 21 | as engaged | 4,891 / 315 / 245 | 15,057 / 423 / 333 | |
| Fighter 91 | as engaged | as engaged | 0 / 132 / 304 | |

- Before (fca1c77), the engaged bot banked 405 / 487 / 11 (seed 7), 858 / 4,371 / 10,061 (seed 21) and 175 / 1,235 / 1,574 (seed 91) at minutes 60 / 90 / 120. The bot adds free spearmen up to 30 a place (more at home), so where tax can't pay them, wages stand them down: gold sets the army's size. Seed 21's two market towns (gold ×1.5) pay for theirs and bank.
- The houses still pay their armies: in about 100 snapshots of house purses at minutes 60, 90 and 120, four were empty for a while.

### Tax from what a place has built (2026-11-22, the creator's second word on gold)

The creator: "i think early game gold needs to be nerfed more than anything. i think that early taxes are too lucrative. think like ck2 taxes... places like markets should allow you to get more taxes but not so much passively." Their starter village paid about 24 a minute, nearly enough for the household guard (30 a minute). This replaces the keep's reach above. Kept as they were: the time to Lord, the opening raids, the barracks in time, the see-saw of shortages, growth speeding up, and workshop sales at glut prices.

- **One rule for every place** (economy.js `devTax`): a tenth of a gold a head (`TAX_HEAD`), 7 for the manor's dues (`TAX_MANOR`), and what each building adds (`DEV_TAX`): gatherers and farms 0.25, a storehouse 0.3, workshops and mills 0.8, the weaponsmith and armourer 1.2, a stable or monastery 1, a market 2.5 and a cathedral 6. A second of a kind adds half as much again, and so does each further one; each upgrade level counts as half a building (`Town.devCounts`). Then the keep multiplies the whole (`KEEP_TAX` ×1, 1.05, 1.1, 1.2, 1.3 by level 1–5), and the tax rate and mood (`Town.taxRate`), the kind of place, the tithe and the steward as before. A captured place keeps its buildings, so a developed town is a prize.
- **Market dues ride on trade** (`MARKET_DUES` 15%, `noteTrade`, `settleTrade`, World.`duesOf`). A place with a market takes 15% of the trade done there as tax: its own sales at the market (Town.earned), caravans leaving and arriving (supply.js), and a house's workshop sales. The trade is a running rate over about four minutes. A market town is no longer ×1.5 gold (realm.js KINDS.market now ×1); a market that sells nothing adds only its 2.5.
- **The houses use the same rule**, from their places' building counts, at fair taxes and a middling mood (the merchant house ×1.5, a vassal ×0.9). Measured on seed 21 before dues, their places together paid 23% less than the old tax at minute 10 and 13% less at minute 30; market dues win some of it back.
- **Tribute is 120 gold** (diplomacy.js `TRIBUTE`, was 150). A house only demands it once your purse holds that much, and every war on a passive player in the sims began as refused tribute. With the slower purse, 150 came 5–20 minutes later and the passive player outlived two seeds. At 120 the demands come at the old minutes.
- **The tax tooltip** on the stores' gold line lists people, the manor's dues, the buildings, the keep, trade at the market, the tax rate and mood and the kind of place, then "Build workshops, a market and a greater keep to raise it." (townhud `taxWhy`).

| Gold a minute, fair taxes | Before (keep's reach) | Now |
|---|---|---|
| Starter village at minute 0 (12 people) | 9 | 9 |
| Starter village at minute 10, engaged bot (14 people) | 8 | 8 |
| Starter village at minute 20, engaged bot (23–25 people) | 16 | 13–14 |
| Starter village at minute 30, engaged bot (38–45 people) | 32–34 | 17–18 |
| Lord-stage home, 60 people, keep 3, built up (carpenter, smithy, mill, bakery, market and the rest), mood 70 | about 43 | 31 |
| The Lord test save's Ashford: 35 people, few buildings | | 14 |
| 160 people, keep 4 / 5, built up with a market, mood 70 | 61 / 64 | 57 / 62 |
| 160 people, keep 4, gatherers and farms only | 61 | 32 |
| The bot's home at 160 people (governor-built) | 57 | 33 |
| Market Wolcombe taken on the Count save (57 people as the house's, 29 after) | | 38–39 |

- **Time to Lord**, engaged bot: minutes 28 / 28 / 38 on seeds 7 / 21 / 91 (before: 28 / 38 / 38). The Lord step costs no gold of its own, so nothing needed lowering.
- **Sims** (seeds 7, 21, 91 to minute 120; your gold / tax a minute / wages a minute; the fighter bot plays as the engaged one until about minute 90):

  | Run | Minute 60 | Minute 90 | Minute 120 | Notes |
  |---|---|---|---|---|
  | Passive 7 | fell at 42 | | | before: fell at 40 |
  | Passive 21 | fell at 52 | | | before: fell at 76 |
  | Passive 91 | | | alive, no men, at war with Varn, nobody near at 110 | before: alive |
  | Engaged 7 | 178 / 73 / 136 | 59 / 94 / 179 | 3 / 130 / 292 | before 373 / 98 / 139, 0 / 117 / 227, 2 / 132 / 261 |
  | Engaged 21 | 340 / 81 / 129 | 1,402 / 181 / 228 | 3,944 / 246 / 281 | before 519 / 149, 4,895 / 298, 13,849 / 368 |
  | Engaged 91 | 131 / 93 / 147 | 13 / 150 / 257 | 0 / 181 / 361 | before 23 / 96, 0 / 98, 0 / 124 |
  | Fighter 7 | as engaged | as engaged | 3 / 176 / 318 | before 2 / 138 / 362; at war with Penhallow at 110 |
  | Fighter 21 | as engaged | as engaged | 3,697 / 252 / 231 | before 15,057 / 423 / 333 |
  | Fighter 91 | as engaged | as engaged | 225 / 246 / 414 | before 0 / 132 / 304 |

  The houses still pay their armies: across the nine runs, no house purse was empty at minutes 60, 90 or 120 (lowest 70; Penhallow, Varn and Wyndham banked 2–4.6k).
- checks(): "treasury: tax comes from what a place has built, more than from its people" (the starter village 8–10, a built-up Lord-stage home 25–35 and a built-up 160 town 55–65, a bare 160 town well under it, a second mill adding half, trade leaving a trace, and each village of yours paying what its buildings say).

### A governor that develops for tax (2026-11-22, Orchestrator's ruling)

A governed place used to stay bare: seed 7's governed Ashford paid about 33 a minute at 160 people. The ruling: a governor develops for tax, but slowly and plainly, so a place built by hand stays the better way (the creator loves placing templates).

- **Development** (governor.js `develop`): a building that raises the tax at most every 3 minutes (`DEVELOP_EVERY`), and only while its buildings bring in under 0.075 gold a head (`DEV_SHARE`, by economy.js `devOf`). It builds a workshop for what is gathered there (a carpenter by woodcutters, a smelter by a mine, a tannery by hunters, a ropewalk by flax), a mill on two farms, then a bakery, and a market only in a market town. After that it builds a second and third of the workshop with the most of its input in the stores. It never builds a military building and never spends gold. Food and homes come first. Once those stand, a building for the tax takes its turn ahead of the rest of the governor's list (well, market, chapel, mill, bakery, storehouses, barracks), then come more workplaces for idle hands (`spare`). Its own steps (market, chapel, mill, bakery) also count toward the share, so a place already built past it gets no more (the Count save's four places stand at 2–4 times their share).
- **A stall fixed**: the governor wanted a market from 25 people, and a market needs planks. With no carpenter it waited for ever, and seed 7's Ashford built nothing from minute 20 on. Now, when the building it wants can't go up, it takes the next step of its development (often the carpenter), then a workplace for idle hands. While the place is hungry and food places stand open, it still builds nothing.
- **The keep's governor button** says what it is doing: "Governor: building a tannery" while its site stands, else "Governor: on" or "off" (governor.js `govText`). A building for the tax also goes to the world log ("Ashford: The governor has set the villagers to build a tannery, to raise the tax.") through `Town.say`; its other buildings stay in the village's own log.
- **Measured**: a stand-in governed village of 160 (keep 3, fair taxes, mood 70, gatherers, storehouses, a market and a chapel) develops a carpenter, smelter, tannery, mill, bakery, a second mill, a second carpenter and a third mill, and pays 45 a minute, against 57–62 for one built by hand. On the engaged bot's governed Ashford (seed 7): 20 a minute at 52 people (minute 40), 41 at 105 (minute 70), 51 at 163 (minute 110), with mood in the low 70s and 5–6 of caravan dues.
- **Sims** (engaged bot, seeds 7 / 21 / 91, governed home at minute 90): 138 people 48 a minute, 174 people 60, 153 people 52, at mood 75–80 with caravan dues. Your gold / tax / wages at minute 120: 19 / 145 / 236, 5,155 / 156 / 240, 13 / 195 / 398. Time to Lord 28 / 38 / 38. Passive falls at 40 and 52. No house purse was empty at minutes 60, 90 or 120 (lowest 200).
- **Keep raises cost less gold** (economy.js `KEEP_RAISE`): a great keep 300 (was 500) and a castle keep 720 (was 1,200), with goods unchanged. Under the old tax each took about 8 and 17 minutes of a template-built seat's tax (59.6 a minute at 100 people, about 72 at 150). Under tax from development a seat with the usual quarters makes 32.6–40.3 at 100 people and about 47 at 150, so the raises now take 7.4–9.2 and about 15 minutes. The houses buy no keeps with gold, so they are unaffected.
- **Second workshops only where they can be fed**: a second or third needs 30 of its input in the stores for each one standing (`INPUT_EACH`), and nothing is developed while a house, farm, hunter or woodcutter it wants waits on materials (`ESSENTIAL`).
- **How often** (engaged bot, seed 7, governed Ashford to minute 110): 72 buildings, mostly houses and farms. 8 were for the tax: a carpenter's shop at minute 40, then a tannery, two mills, two carpenter's shops, a tannery and a bakery from minute 74 to 109. It paid 22 a minute at 57 people (minute 40), 44 at 94, 49 at 132 and 50 at 168.
- **The barracks** the governor raises from 40 people is an older rule (2414b23, kept): a call to the banners raises levies from each barracks' racks, so a governed village without one sends none.
- **The houses' places** already develop by their own plans (holdings.js `PLANS`, `GROW`): market towns run 5–7 markets, abbeys 8 mills and bakeries. They keep those.
- checks(): "governor: develops a place for tax, slowly, by what it gathers" (two hours of governor turns on a stand-in village and market town: no military building and nothing paid in gold, at least two minutes between developments, no market in a village, a market town gets one, 40–50 a minute at 160 people, nothing a minute after the last, and every keep's governor line reads as it should).


## Combat sandbox (rts-feel, 2026-11-22)

From the creator's plane playtest: melee is "mob enemy then enemy gone", it "collapsed into too much of a melee", and they want it slightly slower and more spread out, with units locked in more and the gaps between types wider (knights and men-at-arms tanky). Nothing is changed in the live game: `battle.js` has a `TUNING` table and `Battle.tuning` (A, the game as it plays, by default), and `sandbox.html` runs fights under each setting for the creator to pick by eye.

- **Settings** (pace only; sandbox-only until the creator picks): A as the game plays now. B armour counts for more (each point of defence 30% worth more, and mail turns 18% of a blow aside, plate 36%). C damage −20%. D is B and C with 12% more room between men. E, much slower and steadier: damage −50%, B's armour, 12% more room, no more than two men on one foe (three in the others), a regiment breaking shaking its neighbours half as hard, and the army breaking at 40% left (not 50%).
- **Movement fixes, live for every setting** (the creator asked for these before the pace settings, 2026-11-22): the breach (below); the ranks keeping up with the front, so no gap opens between the men fighting and the rest (the anchor follows the engaged men along the way the regiment faces, `updateRegiment`); no more than three men on one foe (`crowd`), so a big regiment sent at a small band closes round it and keeps its ranks instead of collapsing into a ball and popping out when it falls (120 spears at 30 swords: crowd 11 m wide at the start and not under 10 m after, where it had closed to 5.5 m; at most 88 engaged); and a wooden wall takes 60% of what men hacking at it deal (`WOOD_HACK`; the gate fell at 32 s of a storm, not 29). The two swarm checks in checks.js now ask for 50% and 60% (were 70% and 80%) for that reason.
- **What the numbers say** (unwatched runs, two or three each): with A, a line of 60-man foot regiments meets at about 8 s and one side is gone by 16 to 19 s. Every man in a three-rank regiment is on a foe at once (about 80% of 360 men engaged within a second of contact), so some 20 men a second fall at the climax, and then `checkBreak` sends the whole army out of the fight together (first rout and end within a second or two of each other). Damage and armour slow the first part but not the second, which is why E also touches nerve. Damage works in whole blows: a man of 12 hp falls to three blows of 5 and equally to three of 4, so a modest cut (C, −20%) changes nothing for swordsmen against levies, and even −40% bought only about a quarter more time (contact at 8 s, collapse at 16 s under A, 18 s with −40%); −50% is the first that clearly slows it. A regiment sent at a much smaller band (120 spears at 30 swords) puts every man on it within 11 s and its crowd closes from 11 m wide to 5 m; under E at most 65 are engaged and it stays in its ranks. A leash on how far a man leaves his place was tried and did nothing (the ranks are only about 5 m deep), so it was dropped.
- **The breach (plane-5), found in 'Storm a palisade' and fixed for every setting.** Foot sent at a wall run to their places at it, but the regiment's anchor (the front centre every rank is laid out from) only walks, and stops once the men are within 12 m: it was left 41 m behind them. When the gate fell every man was called back to places round that anchor, so the regiment walked backwards out of the breach, 36 m, then turned and went in again, and the men who had got in were pulled back out, "backed out, then trickled in". Now `Battle.gather(r)` brings the anchor to where the men stand when the wall they were hacking at falls (as `orderHalt` already does); the regiments go straight in (their centres move steadily 15 m through the gap, not out 35 m and back). Also a man whose foe has got behind a wall lets him go at the next look instead of standing pressing at the wall (the "bugged unit attacking through the wall"). Three runs: the gate falls at about 29 s, the fort at 73 to 76 s, nobody stuck pressing through a wall.
- **Pathing out of a settlement**: not reproduced. A held palisade fort emptied 140 men through its one gate in about 29 s, and the stone fort of 'Hold a fort' emptied 335 men in 65 s, both in an orderly pinch with no one stuck (4% to 9% of men walking backwards at a time while they queue and shuffle).
- **Sally from a walled place (creator, 2026-11-23: "they went straight towards them but couldn't get to them because of a wall. When they pathed out they got into a long string of dudes").** Reproduced in the sandbox's 'Sally from a walled place' (your spears and men-at-arms hold a wall while foot hack at its far side; select them and attack). The first half was already fixed by the through-the-wall rule above (a man lets go of a foe behind a wall; nobody pressed at the wall, and the regiments' via points lead to the gate from the first second). The second half: after a gate or breach the regiment's front used to walk on at a quarter pace along the wall while the men trickled out behind it. Now the front waits just outside, a block's depth from the gap, for its men (`pinchPace`), then, once all are through (`queuePinch`), it holds up to 12 s until the men have taken their places (lag under 2.5 m) and until any regiment sent with it (`band`, set by `orderAttack`) and within 25 m of the gap has come out too, unless the foe is within 30 m of the gap. In the sandbox the first contact comes 4 to 5 s later (36, 38, 45 s against 32, 35, 40); with a breach beside the foe nothing changes (16 s). A banded dest offset to make the regiments arrive abreast was tried and dropped (it sent the men-at-arms round the long way and the arrival spread did not shrink).

### F and G: the ranks held in contact (creator, 2026-11-23: "I think E looks best … time to see the tide turning"; "can we get soldiers to stay roughly in formation when they attack … combat is sped up because all units engage at once")

- **Passing obstacles (creator, 2026-12-02).** “The soldiers in slots 3, 4, and 5 start to move towards slots 2 and 6.” Each rank makes space ahead of a partial obstacle, holds it through the passage and returns to its original files. After trying the sliders, the creator chose 0.75 soldier-widths for reaction and 0.5 for reformation in both battles and the drill. The combat sandbox lets the creator vary each distance independently.
- **Attack frontage (creator, 2026-12-02).** “If I attack from the side, my unit will wrap around the enemy unit and make contact.” Once files reach an ordered opponent, the engaged men fight at that spot. The rest of the front keeps advancing along the enemy’s exposed face and round its ends. The following ranks support their files. A fresh move order lets the unit withdraw.
- **F** is E plus `rank: 2`: when lines meet, the front two ranks fight (the front one for men with a short reach: swords, men-at-arms), the rest keep their places in their files close behind (`heldBack`), step up into gaps, and never stand off; the end file of a line (`wrap: 1`) still goes for a foe, so a line that overlaps wraps the flank; a rout breaks all of it; horse, bowmen, engines and men on walls are not held; and a big regiment sent at a much smaller band is not held, so it still closes round it as a ring (three, in F two, to a foe). **G** is F with arrows at −50% like the blows.
- **Measured against E** (unwatched, seed 7): men engaged, mean over contact to first rout, 0.95–0.97 under E and 0.64–0.69 under F (peak 0.78–0.91 at the moment the lines meet); contact to first rout 12–18 s under E, 22–27 s under F in the foot fights; contact to end 12–41 s under E, 27–47 s under F; the men not fighting stand a mean 4 m (at most 7 m) behind the fighting front, about two ranks, where under E they were 1 m. A big band onto a small one: under F at most 101 of 120 engaged, 77 within 6 m, band gone 16 s after contact (E 13 s), crowd not under 8 m wide: it still closes, as a ring, not two at a time. Spears against swords under F now lose 115 to the swords' 99 rather than 118 to 15: the ranks held make it a fight.
- **Arrows are their own dial** (`arrow`), no longer tied to `dmg`. Under E the arrows were cut by half with the blows. In 'Archers behind a line', archers' kills across the fight: A 5, E with arrows −50% 9, −25% 18, full 24 (of 117 to 141 casualties: A 3.5%, E −50% 8%, E full 19%). The longer fight lets archers shoot longer without touching their rate, so at −50% they are already not weaker than today; at full they are about five times as deadly as today. F carries arrows at full (the creator wants archers not too weak; missile fire shouldn't be what slows down), G at −50%, so the two can be put side by side on that fight.

**F is the live setting (creator, 2026-11-23: "F it is!").** `Battle.tuning` now defaults to `TUNING.F`: blows at half damage, armour counting for more (mail turns 18% of a blow aside, plate 36%), twelve per cent more room between men, no more than two on a foe, the front two ranks fighting with the rest held close behind (the end file wrapping, a small band still ringed), a regiment breaking shaking its neighbours half as hard, the army breaking at 40% left, and arrows at full damage. A (renamed "Before F") and the others stay in the sandbox to compare against. checks.js: the one row written for the old pace (a regiment fighting a tougher small band) now asks that as many as may be on the band, up to 60%, are close or striking (24 of 60, 30 of 80); nothing else needed changing, and battle (field, siege), town and world (Lord, Count, Duke) pass with 0 fails. Played in the real game: a village raid (16 raiders on the retinue of 20 and 12 villagers: five left, the rest routed, the retinue lost one, nothing burned, 3 s of fighting after 100 s of walking in), and a field battle from the Lord test through `startField` (150 against 130 with spears, swords and bowmen: contact at 40 s, first rout at 60 s, over at 60 s with 38 and 73 lost). Archers: arrow damage is the same as before F, so what changes is that fights last longer and archers shoot through them: kills by archers in 'Archers behind a line' were 5 of 141 casualties before and are about 24 of 125 now (19%, from 3.5%); against 80 militia walking up unarmoured, arrows alone broke them before contact both before F and under F (52 and 47 dead). Recommendation left with the Orchestrator: watch it, and G (arrows −50%) or −25% is one line to change if archers over-perform.

## March pace by make-up (rts-feel, 2026-11-23; the creator: "marching should be slower from village to village … cavalry should march faster … a rapid response force … raiders would have some time to plunder")

- **The rule is in** (`src/world/march.js`): an army marches at its slowest unit's class: horse and war dogs fastest, foot slower, engines slowest, for every army (yours, the houses', Norrhold's, bandits'). `world.march` is the setting, `MARCH_LIVE` today A, which is the old pace for everything (6 a second), so the game marches as it did until the creator picks. B: foot 3.5, horse 7, engines 2.5. C: foot 2.4, horse 6, engines 1.6. `armyStep(w, a)` (pace, then the snow ×0.85, the king's roads ×1.2 for yours, a retreat ×1.1) is used by `moveArmy` and by the "n min away" alert, which had its own copy of the old 6.
- **March sandbox** (`march.html`): the three settings' march times for foot, horse, mixed, a raid band and a ram, for one place (about 200 units: the realm's roads run 174 to 314) and two; and, for each setting, how long a raid band has at a village before relief from one place away and two arrives (relief sets out after a reaction time of 15 s from when the band set out), with the raid and the relief played out side by side: the raiders break off and run when relief is on them, and horse that is faster than they runs them down on the road.
- **Timings that depend on march time, found by reading the code** (to keep consistent when one is chosen): `diplomacy.js` `HOST_GATHER` (the league's host marches after a fixed wait; the herald says "in two minutes"; partners' men march from up to `WING_REACH` 600 units, which is 100 s at 6 and 250 s at C's foot pace); `rivals.js` the meeting host's plan gives up after 600 s of waiting; `arriere.js` `ARRIERE.serve` (a call-out of the ban lasts 600 s, marching in and home included); `supply.js` armies set out with four minutes of food (at C foot a four-minute store is about 580 units, three places, so supply and desertion bite much sooner), and wagons and runs go at `WAGON_SPEED` 8 (and runs 6.4), their own, not scaled; the blockade and relief rules in `world.js` and the raid bands' break-off. The alerts' "min away" now follows the new pace.
- **The raid bands' break-off (Places, `relief.js` / `economy.js` `RELIEF`)** fires when a clearly stronger host is marching on the village within `RELIEF.eta` = 90 s of it, so it is a time, not a distance. `hostsFor` now takes the host's ETA from `armyStep` (its make-up's pace), not a copy of the old 6. In the march sandbox, under that rule raiders turn back at sight in almost every case, in A, B and C alike: relief from one place away is always inside 90 s when they arrive, and from two places away so is foot in A and B; only foot from two places away under C leaves them 19 s, and a 45 s rule leaves 8, 34 and 64 s (30 s: 23, 49, 79 s). So slower marches alone do not give the raiders "some time to plunder"; the break-off's 90 s has to shrink with them (the sandbox has the number as a box to try). Horse from one place away in B or C is at the village before the raiders (45 and 50 s against their 63 and 92 s) and runs them down on the road: the rapid-response force.

**The march is live on C, with the raid break-off at 30 s (creator, 2026-11-23: "i like C and 30 second rule").** `MARCH_LIVE` is C: foot 2.4, horse 6, engines 1.6 a second (was 6 for everything), and `RELIEF.eta` is 30 (was 90). Every timer that waits on marching is scaled by `SLOW` (march.js, 6 ÷ the foot pace, 2.5) so nothing that assumed 6 a second quietly breaks: the league host's gather `HOST_GATHER` 120 → 300 s, and the herald's words come from it ("in five minutes", not a hard "two"); a meeting host's wait `MEET_WAIT` 300 → 750 s (partners' men from 600 units take 250 s); an army's carts `CARRY` 2 → 5 food a man (ten minutes, so it reaches the 1440 units four minutes did); `WAGON_SPEED` 8 → 3.2, so carts still go a third faster than foot; a call-out of the arrière-ban `ARRIERE.serve` 600 → 800 s so about 300 s remain in the field after marching two places in and out; `relief.js` takes a host's ETA from its own pace. Left alone because they are not about marching: the rivals' muster waits (`plan.waited` 420 and 600 s wait for men to be raised), `HOST_AGAIN`, the blockade's food rules. Two rows in checks.js guard it ('marching: an army goes at its slowest unit…', 'marching: the timers that wait on it follow the pace'), and the relief-warning row's fixture host now stands 70% of `RELIEF.eta` seconds' march away rather than 300 units.
- **Sims** (headless, seeds 7, 21 and 91, an engaged and a passive player, to minute 100, against main before this change, 464fa7e): you reach Lord at minute 28, 38 and 38 before and 29, 39 and 39 after (engaged); nobody reaches Count or Duke in 100 minutes before or after, so Count is not pushed past 90 (engaged: 3, 2 and 3 places at minute 100 before, 3, 3 and 2 after). Passive: you hold your seat at minutes 62 to 65 on all three seeds before and after (32, none and 20 men before; 28, none and 15 after); seed 7 is lost at minute 66 before and 94 after, seed 21 at 38 before and 45 after, seed 91 held to 100 both times. Slower marches buy a passive player a few minutes to a half hour; they do not make the first raid later (first raid on Ashford, passive: minute 46, 26 and 94 before, 28, 28 and none by 100 after; one run each, so noisy).

## Winter army food (rts-feel, 2026-11-23; seasons plan part 2, creator approved seasons)
Outside its own lands, in winter, an army eats half again as much (`WINTER_EAT` = 1.5 in `src/world/supply.js`), for every army: yours, the houses', Norhold's. Inside its own lands (`homeland`, within 220 units of one of its own places) nothing changes, and out of winter nothing changes. One function carries it: `eatRate(w, a)` = `EAT` × (forage 0.25 when besieging) × (1.5 when `winterAbroad`), used by the burn in `supplyArmies` and by `foodLeft`, so the warnings and the food line tell the truth. The snow's ×0.85 on the march in `armyStep` stays on top of the foot, horse and engine paces. A winter ram march of two places (400 units at 1.6 × 0.85) takes about 294 s; the carts (ten minutes at home pace) last 400 s abroad in winter, so the train arrives with a third of its food left; a wagon extends it.
Readable: the army's food line in the campaign panel adds "winter: half again as much" when it applies; your march orders in winter log "Winter: your men eat half again as much outside your lands, so its food lasts about N min there."; the muster log and the muster button's tooltip give the winter reach. Check: "winter: an army abroad eats half again as much, one at home does not" (checks.js), which burns real armies through `supplyArmies` in summer and winter, at home and abroad, and a besieger, and checks `foodLeft` and the ram march's fit.

## The village panel, kept short (creator's playtest, 2026-11-28)
- **Newcomers and food are one short line each** (`newcomerLine`, `storesLine` in `townhud.js`): an icon, a number and a word or two of state, with the reasons in the tooltip. "No text walls": numbers on the line, why on hover.
- **The newcomers line names the real limit** (`Town.settlerLimit`): no room or an attack; otherwise whichever of food in store, mood and the village's name takes the most off the rate.
- **Veterans at home** are counted in the panel's second line and in the Realm screen's Villages tab, with a realm total.
- **Arms totals** (`armsCount`): a man's load of arrows or bolts (10) counts as one. Any new total of arms uses it.
- **A militiaman walks back to work at `PACE.back`** (3.75 m/s; the muster's run is faster).

## Late-game fixes (2026-11-28, from the late-game scout)

- **A village fight always ends.** A band that is leaving drops its siege orders and walks home (`Town.letGo`). A broken gate or stretch is a way through for both sides, towers or not (`nav.js throughway`). An attack whose men reach no new ground and harm nothing for 5 minutes ends itself, with a console warning and a log line (`STALL`).
- **Men walking out after a peace are no attack** (`Town.underAttack`): newcomers come and the campaign can be saved; the save keeps them, and on loading they are on the road home. A raid making off with its plunder is still an attack.
- **Autosave held off for 3 minutes past its time says so**, once, on a card ("Not saved since 14:32: a village is being fought over").
- **A league member's peace takes its own men home** (`leaveLeague`): its share of the host leaves, another lord leads if it led, and the league goes on. It breaks only by its own rules.
- **A sworn house reaches for no crown**: it climbs no further than "reaching beyond its lands", never plans on Kingsbridge and announces nothing.
- **A declined offer is not made again for 15 minutes** unless a battle or a place has been won or lost with that house since. Ransoms too.
- **One-sided fights settle themselves** (`ONE_SIDED`: 5 to 1 or better in the strength auto-resolve goes by, walls and turned-out folk counted): a card with *Take command* for 8 s of play, then auto-resolve and a log line. A hopeless storm of your own is still put to you, so you can pull back. A band your village garrison outweighs 5 to 1 is a card, not the alarm. Fights between houses and the north were already settled by numbers.
- **After the crowning** the goals panel and the village goal line show the war in the north (war camps, places, host), and the Realm screen measures you against Norrhold.

## The economy batch (2026-11-28, [specs/ECONOMY.md](specs/ECONOMY.md))

The creator's verdict to protect: "this is an example of the supply chain concept working very well… the fact that I have to put in this thought is good." Keep the thinking; cut the hunting and the clicking.

- **Levies are armed from the whole village's stores** (the creator: 35 horses in the keep raised no cavalry). One rule, `Town.kitPool`: this barracks' racks, then the keep and storehouses less what building sites still wait for, taken racks first and at once (`takeKit`). Not counted: workshops, yards, carriers' arms, another barracks' racks; the row says where those are ("Needs 5 spears: 8 are still at the weaponsmith", `kitShort`). The same pool serves `levyCheck`/`raise`, the armour pick, a refit, arming the ban (all barracks' racks together) and the Muster's reckoning (`bannerPlan`, whose barracks share one count of the stores). Haulers still carry arms to the barracks.

- **A village's recipe switches** (`Town.recipeDefault`, one set for each kind of workshop). A workshop's panel has "All tanners here: follow this", ticked by default: while ticked, a switch there changes every following workshop of the kind in that village, and a new one starts from it. Unticked it keeps its own ("Set by hand"); ticking it again takes the village's switches (it never pushes its own onto the others). Realm > Villages has a *Workshops* fold on each village you run. Rival and vassal places run as numbers and have none.
- **No second-step goods until asked.** Every recipe that uses up its own workshop's main product starts off (`derived`): the carpenter's **shields**, the tanner's **leather armour**, the armourer's **plate** (from its own mail). No others have that shape. They are marked `start: 'off'`, not `off`, so stewards' numbers are unchanged; a governor's new workshop follows the village's switches like any other. The first such workshop's panel wears the "New" introduction. **Old saves** (`Town.adoptRecipes`): the three are switched off everywhere, then each kind takes the switches most of its workshops have and one that differs is set by hand, so no choice is lost; the chronicle says what stopped.
- **One good, any amount** (creator: "If you can send as many of a good as you want, then you don't need to send multiple trips on a schedule"; no standing routes). Realm > Supplies > Send a wagon > *One good* (`sendOrder`, supply.js): from, to, the good and the amount (all spare by default; more may be asked than is held). One wagon takes a wagon-load a trip (`runCap`) there and back until the amount has arrived, loading at each visit from all the village holds less what building sites wait for (`orderSpare`); no half is held back. It holds one of the village's wagon places. A lost wagon loses its load and the next one loads after the time the news takes to get home; a village being fought over loads nothing until it is quiet. The order ends when delivered, when the sender has none left to give, when either end is lost, or when recalled (the current wagon returns its load and passengers to the sender, and no further trips depart), and the chronicle says which. Listed under *On the road*. Orders are saved (`w.orders`). The houses keep `houseRuns` only.
- **The fallow winter is the default** (creator: "that way i would feel it even if i was prepared"). A new campaign, and the village page alone, takes `WINTERS.hard`; `?winter=mild` on the address gives the mild one; a save keeps its own (one from before winters were chosen stays mild). Its **first winter is still the gentle one** (fields give 0.625), and the heralds and season ring say so; from the second year the fields rest, and the autumn and winter heralds, the ring and the Stores line say it. The title page says "Fields rest in winter: lay in food by autumn." The houses' economy takes the same winter (`holdings.js` already follows `fieldShare`).
- **The winter forecast goes by what came in** (`noteFood`, `seenIncome`). The old one assumed each farm and lodge brought what it could at its door; played on the Lord test it foresaw 1,086 meals where 112 were held, and "the stores last" where the village then went hungry. Now it uses the meals actually gathered in the last three minutes (fields rescaled to the season asked about); until 90 s have been watched (a new or loaded village, not saved) it takes 60% of what the places could bring. In winter the Stores tooltip says the minutes left and whether the stores last, and names meals still at the farms if carrying them in would save it. Before winter it can still read high by about what lies uncarried in the yards.

## Wars with a shape (2026-11-28, [specs/WARS.md](specs/WARS.md))

A war is a visible tug-of-war that every battle and town moves, and that either side spends on terms. Strength alone never ends a war. Houses and you play by one table and one rule; every number is `WAR_SCORE` ([src/world/warbook.js](src/world/warbook.js)).

**The war book.** `w.warBook` has one record for every pair at war (houses with houses too): who declared, when, the score (-100 to 100, `warScore(w, a, b) === -warScore(w, b, a)`), its last eight lines, men lost, the places each held and its seat when it began, and the places that have changed hands in it. Outlaws and Norrhold have no record and make no terms. It replaces the hidden `dip[h].score` (an old save's score seeds it).

| Event | For the side that did it |
|---|---|
| A place taken | +25 (a seat +40) |
| The enemy's great host beaten in the field (at least a third of its men under arms) | +25 |
| A lesser field fight won | +5 to +12 by the share beaten |
| An assault thrown back | +10 |
| A raid driven off before it plundered / a raid that plundered (to the raider) | +5 / +5 |
| A siege held on the enemy, each full minute | +2 |
| A captain taken / a lord taken | +5 / +15 |

Nothing fades. **Terms** ([src/world/peace.js](src/world/peace.js)) and the score the proposer needs: white peace -10; tribute 25 (60 + 4 × score, what the purse holds at once and the rest over ten minutes); a place returned to you 25; a place on your border, never a seat, 55; the knee 80 with their seat taken or besieged, or half the places they held lost. A side behind may offer a place back (worth 25, so a white peace reaches to -35) or buy peace (the house's price plus 10 gold a point against you). Every peace keeps a ten-minute truce, between houses too. A ceded place keeps its people, its garrison marches home, and it leaves no grudge and no score.

**When a side accepts** (`wouldAccept`, one function for your offers, houses' answers and peace between houses):
- A side behind takes whatever the proposer's score buys, never a term dearer than the score.
- A side ahead takes nothing worth less than its own score buys, less its weariness. Weariness: a point a minute past ten, up to 40 for men lost against men it began with, 10 for an empty purse, times its temper (hothead 0.6 … merchant 1.4), at most 60. It never moves the score.
- A house that lost a place in this war, at 0.7 to 1.4 of the other's strength, refuses white peace and tribute until its host or a raid on that place is beaten, eight minutes pass with nothing marching on it, the place is offered back, or the score against it reaches 55.
- The one who declared takes no white peace it is not losing into for five minutes.

**Houses propose.** To you, through the offer card (Accept, Refuse, Counter): ahead by 25, the best of a place, a place back or tribute; broken, their knee; far weaker (under 0.35) at 30 against, or weary, a peace they will pay for. A refusal rests as any offer does. Between houses the side ahead takes the best term the other accepts; a weary side not ahead by 25 asks for a white peace. The old 4% roll is gone. **Kneeling between houses is not in the game**: their top term is a place, and houses cannot take your knee.

**On screen** ([src/warpanel.js](src/warpanel.js)): the war bar with its last four lines, what they would settle for and the list of terms (each greyed one says why) on the house's panel; bars and "Make terms" on Realm > Houses; a chip for each war in the realm panel. The log and chronicle name the terms.

**Chosen where the spec was silent:** the five-minute rule for the declarer; an assault on a place counts 10 whatever its size (only meetings in the open can be a "great host beaten"); pulling back from your own storm scores nothing; a house camped before your village scores siege minutes while that attack stands, as your blockade does; offering a place back shows only when you are behind or they fight on for it; houses between themselves never buy peace or offer a place back.
- **The steward's word** (`stewardWord`, src/steward.js): one line naming the one thing holding a village back, under the Stores line and as Realm > Villages' column for villages you run (vassal places keep their trouble chips). Click it to be shown (the next building at each click). Worst first, only the top one: an attack; under two minutes of food or hunger, and why; cold hearths; people unhappy (mood under 30); no beds; a manned workshop stopped for an input that can't reach it (naming the second-step recipe eating it, else that nothing makes it, that its makers are off, spent or unmanned, who else is using it, or who it waits on); a building site waiting for a good there is none of; a yard or workshop full with no carrier coming; more than a fifth of hands idle; else "The village runs well". Attack, cold and mood are beyond the spec's list: it must not say all is well over them. Goods merely not yet carried over are no shortage; goods a workshop keeps back for its own recipe are not on offer to another. It never acts, and it replaces nothing in Needs you. Where it already says hunger or cold, the stock panel's warning doesn't say it twice.
- **The grant offer** (`World.offerRule`, `RULED` = 5). A place that becomes yours (stormed, yielded, sworn for gold or ceded in a peace) while you already rule five or more others in person (vassals' places don't count) puts up a card, *Rule it yourself* or *Grant it to…*, with a line on what each gives, and the same two sit near the top of its panel until chosen (`p.undecided`, saved). *Grant it to…* opens the existing grant buttons on the panel. A storm watched from elsewhere shows this card in place of its "is taken" card. Below five, nothing changes; ruling by hand has no limit.

## The first hour points outward (2026-11-28, [specs/FIRST_HOUR.md](specs/FIRST_HOUR.md))

- **Arming waits for itself** (`GOALS[].own`, `w.armed`, src/world/goals.js). A later goal never ticks "Arm them"; it ticks only when men have been raised or trained (a barracks standing is not enough, QC 2026-11-28), and stays the goal shown until then. Its tip names who makes spears and shields, from the recipe table.
- **The first neighbour** (`neighbourGoal`, `w.neighbour`). An optional line beside the main goal, on the map and the village screen: a free place and its strength, shown on the map with its scout words at a click. It comes once the village is fed, or at minute 7 (`NEIGHBOUR_BY`), and goes when the place is anyone's or you are a Lord. The place picked is the least held of those not much further (1.6×) than the nearest your men can reach.
- **The first envoy** (`tendEnvoy`, `ENVOY`, src/world/diplomacy.js). With no great house met, the one with the nearest seat sends an envoy in the first quiet stretch after minute 15, and by minute 19½ whatever is going on. None after minute 25. Gift of 50 gold or 40 food (opinion +10), nothing, or a cool answer (−10); the answer fades over an hour (`d.envoy`) and shows on the house's panel. Until it has come, a house you have never met sends no tribute demand (`awaitingEnvoy`): Varn's, at minute 11, was the first word from any house in both campaigns played.
- **The odds card** (`STORMED`, `autoOdds().led`, `stormLine`). Its figure is auto-resolve's. For an unwalled place it now says storming by hand does better, and does not put Pull back first. The dice are unchanged, for you and the houses.

**Measured** (free places in the real village, defenders and attackers both run by ai.js, six runs each; "ratio" is your strength over theirs with their defence bonus):

| Storm | Ratio | Auto-resolve said | Captain's AI won |
|---|---|---|---|
| retinue 20 v 22 | 1.26 | 0.97 (8 men) | 6/6 (about 2 dead) |
| retinue 20 v 29 | 0.95 | 0.35 (10) | 6/6 (about 3) |
| retinue + spears 40 v 43 | 1.15 | 0.86 (18) | 6/6 (about 5) |
| retinue 20 v 40 | 0.69 | 0 | 6/6 (about 9) |
| retinue 20 v 43 | 0.64 | 0 | 3/6 |
| retinue 20 v 51 | 0.54 | 0 | 6/6 (about 12) |
| walled: retinue + spears 40 v 44 | 1.10 | 0.77 (19) | 6/6 (about 10) |
| walled: retinue 20 v 22 | 0.90 | 0.20 | 0/6 |
| walled: retinue, spears, bows 60 v 87 | 0.54 | 0 | **6/6 (about 20)** |
| walled: ratios 0.21 to 0.48, five match-ups | | 0 | 0/6 each |

Not fixed: the large walled storm with bows, where auto-resolve is far too gloomy and the card says nothing of it. Not measured: houses' places, levies with shields or armour, horse.

## Delight: regiments that earn a name (2026-11-28, [specs/DELIGHT.md](specs/DELIGHT.md) 1)

A regiment of yours or of a house's that comes through its third battle is named for where it was raised and what it is: "The Rookdale Spears" (rules: `src/world/names.js`, one noun table by kind). The name *is* the regiment's `name`, so cards, panels, the log, the battle report and the chronicle show it with no second path; `called` (economy.js `MARKS`) travels with the men through armies, garrisons, hosts, the ban's roster and saves, and keeps them apart from other men. A gold star on the card and on the banner.

- Stood down in a village, the name stays there (`src/world/names-kept.js`): the next levy of that kind takes it up again if at least half the men who stood down with it are in it. Its old men answer the levy first.
- Split (a garrison sliced, an army at its cap, the ban part-called), the larger part keeps the name. No two regiments bear one name, ever.
- No names for the village militia of the people, hired companies, outlaws, engines or the north.
- A storm, and the fall of a village, now count as battles come through (a hand-fought storm counted for nothing before; auto-resolve already did). Your storming men learn from it as from a village fight.

## Delight: each rank takes the old chores away (2026-11-28, [specs/DELIGHT.md](specs/DELIGHT.md) 4)

One table, `src/world/chores.js` (`CHORES`), says what is small at which rank.

- From Count the steward answers a fever, a blight, a fair, a mine fall, war refugees and settlers away from your seat, when the dearest choice costs at most a fifth of your purse. It takes the sensible choice, pays it, and writes one line in the log and chronicle. No card. Pilgrims, the toll, the knight, the bandit chief, the tournament, treason, companies, charters and everything with a house, vassal or captain still come to you, as does anything at your seat. The council's steward seat need not be filled.
- One switch, "Ask me about village matters", at the keep (under the Governor) and in the menu's Controls; shown from Count; saved with the campaign.
- Needs you: from Count, idle hands and worked-out quarries and lodges are not listed for villages with a governor on; from Duke not at all, and neither are wood hold-ups, finished buildings, vassals' feuds or a vassal waiting for land. Your own armies' lines stay. The village's panel still says everything.

## A charter at each rank (2026-11-28, [specs/CHARTERS.md](specs/CHARTERS.md))

At Lord, Count and Duke you choose one of three ways of ruling; it lasts the campaign. One table (`CHARTERS` in `src/world/charters.js`), one lookup (`chartered(w, side, key)`); each effect sits where its formula lives and reads the table's number.

| Rank | Charter | What it does now | First setting |
|---|---|---|---|
| Lord | Marcher lord | +10 men a place at a muster, 3 minutes longer | the same |
| Lord | Steward of the roads | one more wagon out of every village; haulers and wagons a fifth faster | the same |
| Lord | Castellan | walls, towers, gates, keep levels 30% cheaper; masons free | the same |
| Count | Lord of the tourney | drill and hall fees halved; drilled and elite pay a third less | a third; a quarter |
| Count | Merchant prince | markets and caravans +30%; companies a quarter cheaper to hire | the same |
| Count | Warden of the roads | villages 8 happier, newcomers a third faster; (outlaw hideouts: hook only) | 5; a fifth |
| Duke | Kingmaker | opinion of you drifts 10 higher; vassals send 50% more men | 25% |
| Duke | Iron duke | army cap +300; siege engines half price | +200; 40% |
| Duke | Builder of cities | the seat's buildings work a level higher; its homes hold a quarter more | the same |

**Tuning, measured on the test worlds (a player who only waits, ten minutes).** Merchant prince: +775 gold from four markets. Warden at the first setting: +9 newcomers; now +18 and +111 gold. Tourney at the first setting saved nothing without elites and little with them, so both numbers went up. Kingmaker's first setting added 15 men to a Duke's banners; now 24. Iron duke gives nothing until a host passes 1,000 men or engines are built: judge it after a real Duke's war. These worlds flatter nothing about tension; play it.

**Choices where the spec was silent.**
- Steward of the roads adds one wagon to whatever your wagons allow (so two with carts, three with great wagons); it stays of use after great wagons.
- A builder of cities' homes gain the quarter only, not also a level's three places each. A level higher doubles a workplace's places as well as its speed, as an upgrade does, so the seat needs people to fill them.
- Merchant prince raises both lords' take on a caravan they hold the charter for; market dues on tax rise by themselves with the trade.
- Marcher lord's ten more men apply to vassals' places and to the armed ban's size.
- A house chooses by temper (`LEAN`): raider and hothead the martial one, merchant the trading one, builder and turtler the building one, schemer the diplomatic one; where a rank has no such charter, the nearest.
- The card waits six seconds after a rank's herald, and appears once the clock runs (a loaded or test campaign included).
- The realm panel shows the next three by name, their words on hover; the Realm screen writes them out.

**Open.**
- Warden of the roads' hideout part: `wardenWatches(w, side, spot)` returns false until outlaws land; the card already promises it. Its check skips.
- A kingmaker **house** (Wyndham, the schemer, at Duke) gains nothing: houses have no vassals, and their opinion is only of you. Either give the schemer another charter at Duke or give kingmaker a house-side meaning.
- A house's haulers are not walked, so a steward of the roads' house gains the wagons only; its castellan's free masons likewise do nothing (houses hire none).

## Delight: the winter page (2026-11-28, [specs/DELIGHT.md](specs/DELIGHT.md) 3)

As each winter begins the chronicle writes the year as one page (`src/world/yearpage.js`) and offers it as a card in the book's style: places won and lost, the battles and who led, people and gold then and now, your dead in the fighting, regiments named, and the steward's line on the stores. One button, Close; time stops while it is up; it waits while you command a fight. "Don't show the year each winter" stops the card, not the page; the same box shows at the foot of the book to bring it back.

- Read from the chronicle: its entries now carry tags (`won`, `lost`, `battle`, `fallen`, `named`). The one thing kept for it is a yearly count of people and gold (`w.yearStart`).
- New chronicle lines so the page can tell a year's fighting: your assaults and storms (won or thrown back) and your villages' defences.
- "The dead" counts yours who fell in battle, not those only wounded, nor those lost to fevers, falls or hunger. People: your villages (soldiers too) and the places you hold by their numbers.

## A realm too wide to be safe (2026-11-28, [specs/POUNCE.md](specs/POUNCE.md))

Strongest overall no longer means safe everywhere. All of it is `src/world/pounce.js` (the end of a look is `tendEye` in `rivals.js`), one rule for every side.

- **Reckoned strength** (`reckoned`): a place's defence (your village's finished walls ×1.4, as a besieger counts them) plus its lord's armies by march time: all within the relief time, falling to nothing at twice it, none while pinned. A column of men being moved, or a raiding party, relieves only where it is bound: passing by is no help.
- **Open**: a border place with a third or more of its lord's field strength out of reach of it. Neighbours that could act have their war and raid clocks cut, once, then rest.
- **The look**: before a war, raid or host at an open place, outriders count the men. The owner gets a Needs you line, a mark on the place and the marshal's answers. The riders turn for home if the place has grown stronger by `heart`, the odds no longer serve, the house cannot spare the men, you pay them, or peace holds.
- **Raids** go for the place least strongly held for what it is worth (they were picked at random).
- **Told**: a neighbour's thin, emptied border in your sight is said once.

| `POUNCE` | sharp (Normal, Fierce) | gentle (Gentle) |
|---|--:|--:|
| relief time (s of march; nothing at twice it) | 110 | 150 |
| share of field strength gone that opens a border | 1/3 | 1/2 |
| least strength gone | 40 | 60 |
| war and raid clocks cut to (s) | 60 | 120 |
| rest before the same opening counts again (s) | 600 | 900 |
| look: watched / garrisoned / empty (s) | 100 / 70 / 45 | 150 / 110 / 70 |
| turn for home if the place is stronger by | ×1.2 | ×1.15 |
| after a look, blows without another (s) | 240 | 240 |
| a neighbour's place "lies thin" under | 100 | 100 |
| pay the riders (gold) / truce it buys (s) | 150 / 600 | 150 / 600 |

**Choices where the spec was silent.**
- Two settings for three options: Normal takes sharp, as the creator asked for sharp; Fierce already moves its houses up their stages sooner.
- "A scout" watching a place is a mounted band of its lord's within 250. A garrison is 10 men or more.
- Besides the odds, a place grown stronger by a fifth sends the riders home whatever the odds: so answering in time always works.
- Paying is a button on the house's panel while its riders are at your border: 150 gold, and ten minutes' truce if you were at peace.
- A look at a cornered house's target only delays its call to arms; the league's one host (`diplomacy.js`) and Norrhold are not gated.
- A place already being fought over is not looked at or raided.
- A war that follows a look sends raiders (from up to 1200 by road) and gathers its host where its men are.

**Passive runs** (`tools/housesim/`, 80 minutes, Normal, seeds 377328, 7, 21; the same build with these rules switched off and on). Wars declared / places changing hands / of those, lord from lord; then, with the rules on, looks at a house that ended, and how many in a blow:

| seed | rules off | rules on | blows / looks |
|---|---|---|---|
| 377328 | 12 / 9 / 2 | 12 / 10 / 2 | 1 / 4 |
| 7 | 15 / 12 / 3 | 17 / 10 / 2 | 6 / 8 |
| 21 | 10 / 8 / 2 | 12 / 10 / 1 | 6 / 12 |
| all | 37 / 29 / 7 | 41 / 30 / 5 | 13 / 24 (54%) |

**Tuning pass (2026-11-28).** Houses followed through too rarely (2 of 12) and the realm grew calmer. Recording what each place held at both ends of a look showed one free way to close an opening: a house's columns and raiding parties walking past on another errand counted as relief, though nothing ever turns them round. With that put right the dial was not touched (`heart` 1.2). The others who turned home had paid for it (men drafted off the fields, or marching to the place). No house is wiped out in any of the six runs. The passive player, who never answers, fell at minute 46.6 and 56.7 on two seeds with the rules on; with them off, at 60.8 on one and not at all on the other two. `heart` cuts the other way from how it reads: lower turns riders home sooner.

**Not done or not seen.** The outriders are a mark on the place's label, not riders on the map. Not seen in play: a watchtower's or scouts' longer look, a wall finished during a look, a look at a vassal's place, Gentle's timings, the "lies thin" line on screen (it fired; checks read it).

## Delight: the homecoming (2026-11-28, [specs/DELIGHT.md](specs/DELIGHT.md) 2)

Men who have won a field battle or taken a place carry a mark (`glory`, with the men like their other marks) until they bring it home or are beaten (`src/world/homecoming.js`). When they march into a village of yours that was yours before the victory (not the place just taken), the village turns out as the head of the column nears (85 m): bells once, "<village> turns out: the men are home", the villagers who can be spared line both sides of the column's way and cheer for about fifteen seconds, and the mood is +6 for five minutes. Once a march; nothing to click.

- Nobody under arms or sheltering, carrying food, working a field or clearing a burnt building leaves it, nor anyone too far off to get there (in a 60-person village about 20 to 30 come). Nothing is released: their work waits. Under attack or in revolt there is no homecoming, and an attack ends one.
- Also for a host's parts going home after disbanding. A place held by numbers has nobody to turn out.

## Outlaws in three sizes (2026-11-28, [specs/OUTLAWS.md](specs/OUTLAWS.md))
One system, three sizes: the **bands** (the first winter's, a company's deserters; unchanged), **hideouts**, and the **outlaw king**. Code in [src/world/outlaws.js](src/world/outlaws.js); every number in `OUTLAWS_T` there.
- **A hideout is a camp that springs up** (kind `camp`, so it is marched on and stormed by the same code), in woods or hills, off the roads, where no garrison, watchtower or army watches, and out of your sight. Its bands are ordinary armies: they head off caravans and supply runs, or raid the weakest village in reach, anyone's. Plunder draws men; with none it goes hungry, shrinks and breaks up. Stormed (by you or a house) it is razed, not held: its plunder to the victor, the villages round about cheer, and the country stays quiet a while.
- **The king** rises when three hideouts stand together long enough, or enough outlaws live in them. The men march to the largest; their host is exactly those men and grows only by what it plunders. Before striking a lord's place they ask tribute (an ordinary offer card; houses are asked the same and decide for themselves). Beaten (a field battle lost, a raid thrown back, their lair stormed while they are home) or starved, they are gone, and none rises again for a long while. Beaten: hoard to the victor, every house thinks better of you, a cairn and an epithet.
- **Warden of the roads** now does its second half: no hideout in sight of the warden's places.

| `OUTLAWS_T` (normal) | |
|---|---|
| first hideout / chances | from 1200 s, a chance every 150-270 s, taken 0.7 of the time |
| most at once (small, normal, large) | 3, 3, 4 |
| men at start / most | 15-25 / 80 |
| watched by | 20 men under arms within 150; a watchtower within 250; an army within 150 |
| raids | every 140-240 s, reach 360, 0.6 of its men (at least 8, 6 stay) |
| plunder | 10 gold draws a man; a unit of goods counts 0.5 gold |
| hunger | after 480 s, 2.5 men a minute; under 8 it breaks up |
| clearing | +6 mood for 600 s within 280; quiet 720 s within 230 |
| houses | go for one they know of within 320 of their places, weighed as a camp is |
| king rises | from 1800 s: 3 hideouts for 900 s, or 180 outlaws; then 3600 s rest after the king falls |
| king | marches every 240-360 s, reach 700; 90 s to pay; tribute 60 + 0.6 a man; spared 900 s; host at most 600, under 40 melts; hungry after 900 s |

**Gentle:** first at 1500 s, chances every 220-360 s taken 0.6, at most 2, 2, 3; king from 2700 s, after 1200 s or at 150 men, rest 4800 s. The small first-winter band is unchanged.

**Chosen where the spec was silent** (for the orchestrator or the creator to overrule):
- "A real garrison" watches 150 units, less than your own sight (250): at full sight no corner of the map was unwatched. A hideout also never springs up where you can see.
- Robbing your wagon, or setting out to raid your place, shows you the hideout (your people follow the tracks), so the Needs you line has somewhere to go.
- An army marches to a hideout by road only through places that let it by, then over country. Bands and the king go straight over country.
- Houses know a hideout once something of theirs has seen it or been robbed by it.
- Paying a camp's bandit chief (or the coronation pardons) leaves hideout bands off your lands too, but not the king; the "king's peace" decree holds off both.
- Tribute counts as food and hoard, but draws no men. A free place gets no demand: there is no lord to ask.
- Tribute spares all the payer's places, not only the one named.
- Scattered men and hungry deserters join the nearest hideout, never the king's lair.
- If the lair is stormed while the king is away it is razed and pays nothing: the hoard travels with the king, who makes a new lair elsewhere.

**Seen so far.** Passive campaigns (two seeds normal, one gentle, player doing nothing): 7-9 hideouts each, houses razed 4-5, a king rose on one normal seed (minute 50, 184 men), none on gentle. Not tuned beyond that.

## The north as a host you can see (2026-11-28, [specs/NORTH.md](specs/NORTH.md))
Part 2 is a run of walls you can see coming. Code in [src/world/north.js](src/world/north.js); every number in `NORTH_WAVES` there. The north no longer makes war as a house does: no muster-chasing between its places, no hosts sized to your strength.
- **One wave, one named host** under a jarl (a captain's record), mustering at a war camp (the Gate when none stands), told with size, target and time (herald, Needs you, goal line, Realm screen, chronicle), its road drawn in red and its banner on the map from the day it musters. Over `hostMax` it comes as two hosts on two roads.
- **Targets:** the waves take the war camps' roads in turn, the camp nearest Kingsbridge by road first; each goes for the first place on its road that is not the north's, outlaws' or a free village. No place is sent two hosts while another is free. A target that falls first is changed, and said. A place that comes to stand in its way is taken with a few men left in it, and the host goes on (a place of yours in the way is a fight). A host that takes its target garrisons it and stops.
- **Size** is the wave number and the war camps standing, nothing else. A camp taken by anyone is gone for good, even if the north takes the place back.
- **The Gate** keeps `gateFloor` men, made good while no enemy stands at it. **The war ends** when every war camp has been broken and the Gate is out of the north's hands: what they still hold goes free.
- **Winter raiding bands** between waves come from a standing camp, sized by the table.
- **Sworn houses** are a row each on the Muster (and "Call their men to your host" on the house): half the men of each place, named for the house, in your host for a term (below); the same cooling. They no longer march off alone.
- **Before the crown:** from Count refugees name the northmen (and a news line says so, as the steward may answer the card); at Duke, once, a winter warband comes over the wall at the northernmost place; from Count a weak stretch can be mended (works, the same price as the Part 2 rebuild), which the north must batter down.

| `NORTH_WAVES` | |
|---|---|
| a wave is told | the first as the wall falls, then every 10 min (`gap`) |
| a wave sets out | 8 min after it is told (`muster`), later by as much as your seat's road to its target is the longer |
| waves that keep to your reach | 1 to 3 (`near`) |
| the Gate's stores in a siege | 20 min (`gateStores`), then the hunger every besieged place has |
| a relief | stands 3 min (`relief`); from a camp or the Gate within 6 min' march (`reliefReach`), else from beyond the place |
| wave 1, 2, 3 (three camps) | 100 + 3×100 = 400; 140 + 3×140 = 560; 200 + 3×190 = 770 |
| wave 4, 5, 6 on | 320 + 3×260 = 1,100; 450 + 3×350 = 1,500 (two hosts); 600 + 3×450 = 1,950 (two hosts) |
| with no camp standing | the Gate's alone: 100, 140, 200, 320, 450, 600 |
| one host at most | 1,200 |
| Gate's guard / each camp's guard | 450 / 240 |
| winter raiders | 30 to 60 men by wave number, every 100 to 160 s |
| Duke's warband | 150 to 250, told 90 s before it crosses |

**Why the first numbers** (King test world; the timing in them was replaced the same day, below). The far camps' roads are 8 to 9 minutes' march from Kingsbridge and a full muster takes about 8, so the spec's first setting (3 minutes) could not be answered. Against a real muster there (about 950, mostly countryside), by the auto-resolve reckoning: wave 1 and 2 are held anywhere; wave 3 is lost in the field and held at walls; wave 4 is beyond it unless camps are broken. A camp's seeded 335 behind its stockade gave 1,100 such men under an even chance; 240 falls to them losing a third. A player who does nothing loses: the last place fell about minute 166 (measured before the last two rules, a host going on past places in its way and no two hosts for one place).

### The north made fair to answer (2026-11-28, after QC; specs/NORTH.md rules 11 to 14)
QC found a full call of the host took 8 to 19 minutes against a wave every 7.5, waves 1 to 3 struck places it could not reach, called men's time ran out at the muster, and the Gate starved in under 7 minutes with nothing coming. Now:
- **Warning** (`warning`, `inReach`, `waveTarget` in north.js): yours is reckoned from your seat on foot in snow, theirs on clear roads. A target that falls while its wave still musters gives the new one a full warning.
- **Terms start at the march** (`tickTerms`, arriere.js): an army on the move starts them (not a column on its way to a muster or home, nor a house's column between its places), and the rest of that host follows. Men standing 20 minutes without a march start anyway, so a ban is not a free garrison. A place whose waiting men have all been killed goes to its rest.
- **Sworn men** serve the ban's length and go home (`tickSworn`, muster.js); the house then rests 5 minutes, and may not be called while its men are out.
- **Sieges** (`besieged`, `breakSiege`): the Gate first, then camps; one relief a wave for each. Nothing musters inside a siege, and a besieged camp's share is counted in at the muster. War camps' stores are unchanged (short), so a camp usually yields before any relief.
- **Seen on the King world** (clock stepped by script, fights settled by numbers): wave 1 met at Wolwick with 5 to 9 minutes of term left; wave 2 reached 6 minutes early at Kingsbridge but the ban's term ran out as the host got there; wave 3 held by a fresh muster at its target once the ban had rested; a Gate siege was broken by a relief 13 minutes in. **Not solved:** waves come every 10 minutes and one call of the ban covers 13 minutes of marching then rests 5, so one muster does not see off two far waves; far targets make a wave stand up to 17 minutes.

## The crown costs deeds (2026-11-28, [specs/CROWN.md](specs/CROWN.md))

The crown is won house by house, each by a deed in that house's own character or by beating it, and it ends in one fight for Kingsbridge whose size is the measure of how you won. Code in [src/world/crown.js](src/world/crown.js); every number in `CROWN_T` there. One function, `claimStand`, says how a house stands, for the confirm card, "The realm answers", the Claim box and the house's panel. State: `w.crownBid` once pressed, and `dip[h].claim = { stand, deed, done, broken }` for each house.

- **Press your claim** from Duke (the map's realm panel, or the Claim box), once, for good. **It is a real choice**: early means the whole realm at once; late means fewer enemies and a pretender drawn from the cold backers. Deeds count only if done before. Until it is pressed nobody is crowned.
- **No standing aside once pressed** (the creator, 2026-11-28: "a house should either be your vassal or your enemy at that point"): backs (sworn, knelt, or its deed done and you at peace with it) or against, and every house against is in the league at once. Only then does a backer or a broken house keep peace with you. Before pressing, a deed done shows as "Will back you" and protects nothing; war or a broken word loses it. After pressing a house comes over only by the league broken, the war term or the knee.
- **Deeds, never gifts:** Dunmore and Varn, a trial of arms (below); Stonemere, a walled place of theirs taken (handed back at the peace, +30 opinion for good); Carrow, a marriage and a cathedral; Penhallow, the great market and 20 minutes' unbroken peace since; Wyndham, two houses backing you by deed or war term. Where a deed cannot be done in this world, the house names the war term. Any house takes **Acknowledge my claim** at a war score of 55, or kneels.
- A deed done in a war counts when that war ends, if before the press. Backing never lapses on opinion, only if you declare war on that house.
- **Before walls** the league's host goes by the ordinary rule (engines if its houses have them; storm, or give up after six minutes with no way in). Its members' men already in the field march to it and fall in; a host still gathering at the press gathers afresh.
- **The league** against a pressed claim forms at once, one house or five, aims at Kingsbridge while you hold it, does not wear out, and buying it off buys ten minutes. Its host beaten, every house that raised it is **broken**. Three failed musters running end it, each house then fighting its own war.
- **The pretender:** with every house backing or broken and Kingsbridge yours, each backing house with an opinion under 30 sends (30 − opinion) / 100 of its garrisons, at most 0.4, as one host under a named captain, on the outlaws' side. Under 100 men nobody comes. Beaten or turned back, not at the city in twelve minutes, or camped before it eight minutes without storming (hunger), you are crowned. He takes the engines his houses have standing by.
- Removed: the crown by half the realm, by gifted backing and by the palace.

| `CROWN_T` | |
|---|---|
| war term | war score 55 |
| the merchant's peace | 20 minutes |
| warm hand-back | +30 opinion |
| die-hards | houses under 30 opinion send (30 − opinion)%, at most 40% |
| smallest pretender's host | 100 |
| his time to arrive | 12 minutes |
| failed musters that end a league | 3 |
| trial of arms: to the field / rest after refusing or losing | 6 min / 20 min |
| ... respect when won / opinion when you do not come | +20 (kept) / −10 |
| ... no trial under | 100 men in all |
| ... the host it tries for | 0.8 of your total force, counted at acceptance |
| ... of each garrison | at least half, at most 80% |
| ... truce of honour | 300 s |
| the pretender's camp before walls | 8 minutes |

**Choices where the spec was silent.**
- Taking a walled place that yields counts as taking it. A turtler's own walls only.
- The war term is offered from Duke. A house's panel shows its price from then.
- Betraying a marriage (declaring war on a house you are wed into) ends the marriage, and Carrow then names the war term for good.
- "A father killed" also closes Carrow's marriage.
- Opinion's warm +30 is a lasting term, so it still counts when die-hards are reckoned.
- A broken house that also did a deed counts as broken (so it sends no die-hards, and does not count for Wyndham).
- A trial's battle starts at the appointed time, or sooner by the marker's button once both are there. Your columns at the field fight as one army.
- The ban called for a trial includes places still resting ("always"), not places whose men are already out.
- Declaring war on a house with a field set counts as not coming. A host broken on the road by others calls it off with no penalty.
- Pressing your claim calls off a trial and ends your own truce of honour.
- A deed done during a war still on at the press does not count: the confirm card says to make peace first.
- Joining the league ends an alliance or a marriage with you.
- A house joining a league while its host still gathers sends its share to that host; one joining after it has marched is not broken with it and raises the next.
- The pretender musters at the furthest contributing place within nine minutes' march and sets out at once, over country. Their twelve minutes start again if Kingsbridge was not yours.
- "By deeds" on the coronation card: more houses won by their own deed than by war term, knee, breaking or destruction.


**The trial of arms** (the creator, 2026-11-28: "why would i do the beat in field instead of just taking all their land? like they should come with a big army if they are doing that"). Code in [src/world/trial.js](src/world/trial.js).

**Two deliberate exceptions to the player's rules, both cleared by the creator on 2026-11-28** (relayed by the orchestrator). No later session should "fix" them or copy them elsewhere:
1. **The ban for this battle only:** "it should always be able to call its ban for this battle... im certain on the buff for this specific battle." Every place not already out answers whatever the purse holds; it pays what it can and the rest is waived (`houseBan` `waived`).
2. **The truce of honour:** "maybe nobody new will attack them for like 5 minutes after the battle so they have time to get their units back. so a minor cheat, but also this is like an honor thing in the realm." Both who met get it.

**The test worlds are honest** (2026-11-28, `testsaves.js` `HOUSES_AT`): the short run is played, then the places live on by their own rules to minute 30 (Lord), 75 (Count) or 150 (Duke, King) and each house is set to what `tools/housesim` measures then (seeds 7, 21, 377328).

**The league** gathers at the member place nearest its target (it used to be the strongest member's nearest) and its members share their food so it does not starve (the creator, 2026-11-28: "lords in a league should be able to share food to avoid starvation when they march against me"). One pool of what their places can spare after their people's year, so a rich member covers a poor one: its carts are kept full while it musters, loaded for the length of its road as it marches, and followed by supply wagons by the ordinary rule when it runs short (they can be caught). Their own food moving, nothing made: with every member short it goes hungry.

**The league, measured** (Duke test world, pressed with no deeds, by script, 2026-11-28). Your muster 899; their host 977 at the press, **1,121 at the march and 1,121 at your walls** (125%), nothing lost to hunger.

**Known soft spot: pressing while an older league is already on the road.** Its host, raised by only some houses under the old rules, goes on as it is; the others reach it late or raise the next once it is done with. Measured before the carts and muster changes: about 180 at the march (22% of your muster) and 600 to 800 at your walls. Recalling a marching host is a rule change and was left (the orchestrator, 2026-11-28).

**The trial, measured** (Duke test world, your whole force about 900): Varn could bring about 220 and Dunmore 490 when asked at once, 265 when its ban was already out on its wars. Both fall short of 0.8 of your force: they run out of men first. Played once: 608 of yours against Dunmore's 265.

## The run log (2026-11-28, `src/world/runlog.js`)

The creator, before a long playthrough: "a test run save option that makes a snapshot of where the game is every like 5 minutes so you can see what i have built and the enemies have at the same time so we can comp and get real econ data over time". Rival houses had been found bankrupt and hollow in their last save and nobody had seen it happen.

- Every five minutes of game time (`RUNLOG.every`) a snapshot: the minute, season and campaign options; you and every great house in the same fields (`RUNLOG.side`); each of your places (`RUNLOG.place`); outlaws; the north; and the fights, captures, wars and falls since the last one. A house's figures are the true ones, not what your scouts have seen: this is a test tool.
- Figures come from where the game already reckons them. Shared for it: `rollOf` (warbook.js, under `menOf`), `houseFigures` (the house panel), `moneyOf` (the Treasury), `villageRow`, `idleHands` (the steward), `spareHands` (holdings.js).
- Kept in the browser beside the campaign: `rts.runlog.save` for the campaign, `rts.runlog.test` for the test slot. A new campaign's log replaces the old one once it is first saved or has two snapshots. Loading an earlier save drops the snapshots that came after it. At most 1.5 million characters; out of room, the oldest go and the first is kept.
- On by default. The game menu has **Keep a run log** and **Download run log** (`hearth-run-<date>-<minute>min.json`). Nothing is sent anywhere. A snapshot is about 9 KB and takes a few milliseconds at most.
- `node tools/runlog/report.mjs <file> [other file]` prints it as tables, flags a bankrupt house (25 gold or less twice running), more soldiers than people, and one that shrank (a place lost, or 5% of its people), and lists fights and captures.

**Choices where the brief was silent.**
- The first snapshot is 10 seconds after a campaign is opened (a village just loaded has not handed out its jobs), then on each fifth minute, so two runs line up.
- The tick box is a choice of this browser, not of the campaign.
- People without work: in a village you run, those with nothing to do; in any other place, hands beyond its jobs. The two are not the same measure.
- Trade is the trade done at a side's places, in gold a minute, not what reaches its lord. Your vassals' dues are a running total (`duesTotal`).
- Soldiers: hired; knights (hall men and your household); trained (drilled serjeants and yeomen); of the rest, veterans (blooded) and levy. The arrière-ban counts as levy and is also counted apart (`ban`): it draws no wage and is not part of a place's people.
- A fight's numbers are those who went in; a raid on a village of yours counts the soldiers there when it came, not the militia called out.


## Soldiers for life (2026-11-28)

The creator: soldiers who are not villagers under arms "can never return back to work... can't unknight a knight". `forLife` (economy.js) is the one test: the knights' hall's men-at-arms and knights (drafted by you or a house, or sworn to you by a card), the household guard and hired men. No path makes villagers or a place's people of them. They are dismissed ("Dismiss them"), leaving with their kit; the hall men leave the village's roll. A disbanded host leaves them under arms. Unpaid, they leave. A house short of pay or food dismisses them last; calm houses keep them. Levies, the ban and drilled veterans still go home to work, and so does the lord's starting retinue (home-grown: the creator's 2026-11-21 ruling).

## The early game after its first QC (2026-11-28)

- **Not your village, nothing of yours to run.** In a storm or a look-round no regiment can be stood down, refitted or dismissed (`Town.disband`, `standDown`, `refitCheck`, `TownHud.regHtml`).
- **A beaten band takes nothing** (`Town.weighBand`): once none of it stands (running, forming up after a run, or run off the field) it carries nothing home, even if the raid's clock has run out. A band that forms up and comes back to the fight before leaving is a threat again.
- **Markets** sell food only from what is carried in (stores, markets, crates on the way to one), never while meals are missed or the larder is under three minutes (`mayShipFood`).
- **Demands** come only from houses you know. A card you cannot pay greys Accept; paying it anyway is the ordinary refusal. The card says the real risk (`refusalOdds`): even odds of war at once; on Gentle a first refusal brings none, until paid or a war clears it.
- **Arming** ticks only when men are raised or trained.
- **A neighbour's strength** adds who would turn out against the force you would send (`turnOutWords`); who turns out is unchanged.
- **Names** are not earned from a battle lost or fled (`lostBattle`); several at once are one line of news.
- **`checks()`** holds the campaign still while it runs and puts back what it touched (`keepCampaign`); a second run is refused.
- **Looked at, not changed:** meals piling at the farms in the first minutes is not a hauling-order fault. In simulation the first crops land together, the walk is long and the keep's two haulers share with building; having farmers carry their own, or preferring fuller yards, moved the numbers too little to keep.

## People (2026-11-28, [specs/V2_1_CHARACTERS.md](specs/V2_1_CHARACTERS.md))

One kind of person, so that families, ties, succession and your lord's sheet have one thing to hang on. Nothing the player sees changed.

- **Where they live.** `w.people`, one list, made only by `addPerson` (`world/people.js`); `w.personId` is the next number.
- **`pid` and `kind`.** `pid` is the person, for good. `kind` is what they are now: `lord`, `captain`, `vassal` or `sellsword`. A captain's or vassal's record is the person and keeps its own `id` (captain or vassal number): armies, places and feuds still point at that. `w.captains` and `w.vassals` are views of the list (vassals in the order they became one).
- **Knighting** turns the captain's own record into the vassal's: same `pid`, alive.
- **Lords.** Every house but the bandits has `H.lordPid`. `H.lord`, the name every view reads, is a copy written only by `setHouseLord`. A fallen lord's person is dead and the heir is a new person.
- **Companies** keep `captainPid`.
- **Not moved yet:** a house lord's captivity (`H.captive`, `H.askedAt`), `H.lordAlive`, `H.mourning`, your lord's `w.lordHurt`, `w.lordCaptive`, `w.lordAskedAt`, and `a.lord` on armies. V2-5 (capture for anyone) and V2-6 (death and succession) move them onto the person.
- **No random draws** in making people, so a seed makes the world it made before (`tools/fixtures/seed-v1.json`).
- **Old saves** come up in `MIGRATIONS` (`world/saveslots.js`), one version for each change: 2 the one list, 3 the lords, 4 the sellswords.
- **The reading** (`peopleReading` in `checks.js`) lists every line the screens build about people from `tools/fixtures/save-v1-people.json`; it must match `people-reading-v1.json`. A change of words on those screens, on purpose, means writing that file again.

## Late-game QC fixes: sieges, wars and the Muster (2026-11-28)

- **A yield offer** lasts only while someone who could take the place is at its walls (`Battle.dropStaleTerms`, `holder.pressed`).
- **A host before walls** waits spread out, mines on toward the keep once an outer ring is down, and gives up after `SIEGE.patience` (360 s) with no way in; mines do not count, a gate brought down starts it again. The watchdog ends a no-progress attack at `STALL.quiet` (150 s) when no blow has landed in `STALL.blow` (90 s), else at 300 s.
- **Saving in a siege:** a walled village with nobody in contact (`Town.quietSiege`: no melee, no ladder up, nobody inside who can reach the keep, nobody leaving) can be saved. The besiegers are saved as armies camped there and sit down afresh on loading (mine progress and camp time are lost; those called out are villagers again).
- **Columns** (muster, going home, falling back) never ask to storm a place in their road: they go round, wait outside, or turn home (`columnBlocked`).
- **Plain attack order:** more than three regiments are spread along the enemy within 80 m of the one clicked, bows included, and go on to the next (`orderPlayerAttack`). Up to three, or round walls, all go for the one clicked.
- **Captain's offer:** a storm with no order for 20 s asks once; any order of yours takes the army back.

## Spells (2026-11-28 and 29, [specs/V3_3_SPELLS.md](specs/V3_3_SPELLS.md), Part A and Part B's battle half)

Mages and their six first spells, to try in the sandbox. **The creator has picked no setting yet.** (The campaign's mages are V3-2's, below; the whole trees are in the next section.)

- **Where it lives.** Every number: `src/spells.js` (`MAGE`, `SPELLS`, `AUTO`, `FORMS`, `SCHOOLS`, `MAGIC_SET`; read a spell through `spellNumbers` / `Battle.spellOf`, never `SPELLS` itself). Behaviour: `src/magic.js`, Battle's methods mixed in. `battle.js` has only the hooks (the `mage` type, mobbed, no nerve, a beaten army, Shield in `hurt`, `arrowChance`). With no mage on the field none of it runs; Combat mode gives the same 56 rows as before.
- **The mage** is a regiment of one, in his school's robe. His bolt is an archer's shot, aimed (5 every 4.5 s at 100 m, was 80 before the longer reach below; armour and shields turn it as they turn an arrow); each mage keeps to his own man till he falls. Dies to a charge, runs only when his army does. Stands 30 m behind his foot and steps back toward them; with no foot of his own he stands.
- **Left alone** (the creator: "they can cast big spells themselves but like not optimally"; rule 16 of [specs/V3_5_SPELL_TREES.md](specs/V3_5_SPELL_TREES.md) as shipped): mana let sit full (`AUTO.full` 0.9), then protect the most threatened ally with what he knows, else attack the nearest enemy regiment, taking his spells in turn (see Spell trees below). One Shield of his own at a time. Fear only at a regiment already in blows. Nothing at an enemy that has not come within 85 m of our line. Only quick spells when pressed. Onto his own men only where the odds are good (Friendly fire, below). No spell's morale goes below Terror's floor.
- **Friendly fire** (2026-11-30, for the player's mages and the computer's alike). The creator: "Obviously, we've said that my spell is going to hurt our own men." A harmful spell that lands on ground or spreads from its target harms whoever it reaches, the caster's side too. A spell aimed at one regiment strikes only that one (unless its Wide form), a helping spell helps only its own, and the Bolt is one man's wound. Then, after playing with the idea:
  - **Half to his own.** "The damage that's done to our units should be reduced... let's say 50% damage to our units." `OWN.share` 0.5 of everything the spell does to them: damage, morale, states, throwing about (`onOwn`, `spelltrees.js`). Walls and buildings are not his own men: unchanged. What can only happen or not (a charge stopped, the shove of an Ice wall) happens.
  - **More reach.** "Mages should have 25% more range than they currently do." `REACH` 1.25 on every spell's row, the Bolt too, for every caster.
  - **Aim.** On an enemy regiment a burst falls on its middle: "I think the automatic is towards the center of the unit, which I think is correct. I like that." With the caster's own men inside where it would fall it leans back, away from them: "it should try to aim towards the back of the formation instead of towards the front, but only slightly because we still want it to make sure its AoE is like full effect." It moves only as far as catches no fewer of that regiment, and never more than half its radius or `OWN.lean` 4 m (`leanAway`). A spot picked on open ground is not moved. The aim mark shows where it will fall, red with a count when yours are in it.
  - **Not impossible.** "You do want to avoid hitting our own units. We don't want to make it impossible." A mage left alone takes a target with none of his own first; failing that, one where the enemy's loss is at least `OWN.odds` 3 times his side's at half (by worth: the enemy caught at least one and a half times his own caught); otherwise he holds. A Rot, which goes on passing for 20 s, he puts on no regiment with one of his own within `AUTO.rotClear` 45 m. A player's own order is obeyed whatever it burns. A kind click (Strike, Break, Aid) goes by the same odds. A Wall of flame or ice left to himself is still never laid over his own.
- **Schools:** an unschooled Mage knows Firebolt, Mend and Wither; a schooled one keeps his school's basic (cleric Mend, wizard Firebolt, sorcerer Wither) and learns its tree. All have the bolt.
- **By hand:** the spell bar (Y I O P J K by position), aim circle, group cast with one click, Shift for one, walks up if out of range. **A group on one target takes it in parts** (`castParts`, `src/spelltrees.js`): each mage takes different men, or a burst beside the last one's; a curse, ward or circle that is already there is cast once; whoever would add nothing keeps his mana, and the line over the bar says how many cast. Fire at will (R) off: he keeps his mana, and drops a cast he began himself.
- **The sandbox's Magic mode** (`sandbox.html?mode=magic`): nine fights (the ninth, thirty mages with bolts alone), mages a side up to thirty, spells known, a school for each mage, presets A to D and each dial, a hand for red and for blue (a stand-in: one mage, one order, every 4 s; never in the live game), two lines saying what to try first, a "Left alone" right pane, and "Run all" with the share left alone.
- **Test option:** `battle.html?mages=2`, with `mode=siege` or `defend`.
- **The bars, measured.** Charge: 3 riders lost on 40 seeds of 40, dead 2 s after they reach him (4 s at worst); the spec's numbers needed no change. Bolt: ten mages on 80 spearmen for 60 s kill 23 without shields (bar 15 to 40), 11 with shields held to the front.
- **The share in a fight where both sides have mages** is measured with blue's mages out and red's kept. With every mage out, as the spec words it, mages left alone against mages left alone come to nothing by definition.
- **Share left alone** (preset A; the latest figures are under Spell trees below). What had held "About 300 a side" down was every mage burning the same spot (39% without own targets). The stand-in hand did the same until it was made to throw one burst an order.
- **Open:** `MAGE.worth` for auto-resolve; a bolt landing sound.
- **Follow-up, not from this work:** in the sandbox's Combat mode the left pane lies over the regiment cards, so they cannot be clicked. Fixed in Magic mode only, as Combat was to stay as it was.

## Spell trees (2026-11-29, [specs/V3_5_SPELL_TREES.md](specs/V3_5_SPELL_TREES.md), the battle half)

Every spell of the three trees, in the sandbox and in the campaign. Every number is a draft.

- **In the campaign** (`src/world/spellbook.js` the rules, `src/spellpage.js` the page; save version 18):
  - A schooled mage picks a spell at each of levels 2 to 5: the next of any branch of his school, a third only from level 4. A plain Mage learns nothing and keeps what is owed.
  - A spell cast 20, 12 or 6 times (by its tier) is ready for **Potent, Wide or Swift**, for good. The first form you choose for a spell is your realm's: every mage whose same spell is ready takes it. A mage may be given another ahead of time.
  - **Nothing stops the game.** A mage with a choice owed shows ✦ on their page, the People tab and the Muster; the first ever is one needs-you line. "Teach all" gives one spell to everyone waiting. The Academy has one toggle, **Choose by each school's path** (off): `PATHS` and `PATH_FORMS` in `spells.js`; every second wizard or sorcerer a side schools takes the alternative path, with Earthquake or Madness.
  - Houses always choose by the path. The north learns nothing.
  - One code path with the sandbox: the campaign's mages are the same regiment, `SPELLS` rows and `AUTO.order`; a mage's own form is `r.forms`, read by `spellOf`.
  - Auto-resolve adds `mageWorth(level)` for each free mage to a side's strength, in the odds, the result and the one-sided shortcut. `MAGE.worth` (40) is still not measured.
- **The trees** (`TREES` in `src/spells.js`, `placeOf(k)`). Cleric: Mend, Renew, Raise · Shield, Spell ward, Sanctuary · Vigour, Zeal, Hallowed ground. Wizard: Firebolt, Fireball, Wall of flame · Chill, Ice wall, Blizzard · Boulder, Tremor, Earthquake · Strike, Chain, Storm. Sorcerer: Wither, Rot, Doom · Dread, Terror · Snare, Blind, Madness. Despair is built and can be ticked in the sandbox, but is in no tree while `FEAR_THIRD` is false.
- **Where it lives.** Rows and tables in `src/spells.js` (each row says its `kind`, what a form scales, `fx`, and what Wide widens). The new effects, states, lines, circles, fire and earth on walls, the group click and the hand's tests are `src/spelltrees.js`, Battle's methods beside `magic.js`. With no spell cast none of the hooks does anything.
- **Left alone** (the orchestrator's ruling, 29 November: "take turns, dearest when the bar is full"): protect a threatened ally first, else attack the nearest enemy. In each, the spell he has gone longest without goes first, the dearest of those not cast yet, and he waits for its mana if need be (`AUTO.order = 'turns'`; `'cheap'` and `'dear'` are kept to measure against). Fear and control only at men already in blows; never a line over his own; a burst goes on the nearest that is clear of ours, else into the fight where the odds are good (Friendly fire, under Spells).
- **Lines** (Wall of flame, Ice wall) are aimed like a circle and laid square to the mage. Men walk round fire; ice blocks men and spells and is broken by blows (a fifth of a blow tells), fire or earth. Fire sets timber and engines alight; Earthquake and Boulder strike anything built, and a quake reaches men behind the wall it is cast on.
- **Many mages:** when a selection knows more than six spells the bar shows Strike, Break and Aid (Y I O), each mage casting his own best of that kind; "Spells ▸" unfolds the list. A kind click burns your own only where the odds are good, and never lays a line.
- **The sandbox:** a spell box per school, and five more magic fights: Raise and the grind, Terror before the clash, Madness in the press, Earthquake at the wall (what blue brings; stone or wood), mages against frost giants.
- **Changed from the spec while tuning:** `terror.floor` 0.3 → 0.55 (bar 2; it is also the floor no spell's morale goes below), `earthquake.wallDmg` 150 → 120 (two at once took a stone gate).
- **The four bars:** (1) Raise: within the bar only because nobody raised in that fight (the six dead it needs rarely lie within 15 m of a standing regiment): it tests nothing yet. (2) Terror: met after the floor change, first red rout 15 to 17 s after the lines meet, by a second at worst (20 to 32 s with no fear spells). (3) Madness: **missed as written**: it costs red at most 4 men by its own side (cap 12), but regiments it touched often break within 10 s, many of which break anyway (25 against 17 without it, of 48). (4) Earthquake: met for one quake (a third of the men inside; two at once kill them all); on stone two wizards open no breach, two trebuchets do in 124 s; on timber one quake opens it and takes about half inside.
- **Share left alone** (preset A, 6 runs; aim about half): "A mage behind a line" 53%, "About 300 a side" 68%. That fight with three of a school knowing their small default spells: cleric 40%, wizard 57%, sorcerer 71%; knowing five spells of a path: cleric **11%**, wizard **92%** (he opens with Storm), sorcerer 29%. Six runs: a figure can move ten points or more between them. In a five-minute fight a mage casts four to six times and every spell he knows gets its turn, bar those whose moment never comes (Earthquake and Ice wall in a locked melee).
- **Open:** by the numbers too strong: Blizzard (kills a whole standing regiment), Rot, Wither, Madness, Storm; too weak: Chain, Strike, Boulder, Tremor, Earthquake against men (under a spearman's 12 health), Raise, Wall of flame, and the fear and ward spells in a locked fight. A cleric's wards and blessings gain few men left alone.
- **Not built:** Sanctuary's "men stay in it"; a card mark for a spell's state (a ring on the ground only); a hand that uses the group click.
- **After the creator's first play (29 November):**
  - **Practice ground** (first in the sandbox's magic list): red stands and does not run, a stone wall with a gate and a timber one, endless mana by default, mages cast only when told. **Spell strength** (×0.5 to ×3) is one dial at the top of the panel. Under it **By spell**: one stepper a spell (×0.25 to ×3) on top of the master, with Copy my settings (plain text) and Reset; they hold for every magic fight until reset or the page is reloaded (`magic.each`, sandbox only). One row sets red: stand, march across or charge; its kind; how many (frost giants too). A **Last casts** list (eight) says what each cast caught, killed, hurt, did in damage, nerve and wall damage, counted as it happens (`src/sandbox-meter.js`, which watches the battle's methods and changes none).
  - **Fear decides.** Terror takes 75% of a regiment's full nerve at once (was: down to 55%, and no lower), so a shaken one breaks; the rest cower 5 s and fall back 4 m, and lose 2 a second more while they are fighting. Dread takes 10 and 4 a second while they fight (was 4 and 1.2, never below 55%), halves their pace and slows their blows. In a clash the middle regiment breaks 10 s (Terror) or 12 s (Dread) after contact, against 26 s without.
  - **Raise** costs 60 (was 100) and reaches dead within 30 m (was 15). A mage left alone lets mana build: a spell of 40 or less never takes the bar below what his dearest costs (at most 60), unless it saves a regiment about to break or die. For mages alone the Fire at will button reads **Casts on his own**.
  - **Aiming:** anything that lands on ground may be put on open ground, a unit, a wall, gate, tower or building; the thing lights up. On a unit or a building every cast of the click goes there (a unit's men are still dealt out); only on open ground does a group spread.

## Opinion and ties (2026-11-29, [specs/V2_3_RELATIONSHIPS.md](specs/V2_3_RELATIONSHIPS.md))

Everyone holds one opinion of everyone, summed from reasons and never stored. The houses decide by it exactly as they decided by their old number (measured on 10 seeds: the same wars and leagues).

- **Reading:** `opinionOf(w, a, b)` → `{ total, why }` (`world/opinion.js`); `houseOpinion(w, h)` is house h's lord about you; `opinion(w, v)` a vassal about you. Nothing else reads an opinion. Numbers and words: `world/opinion-table.js`.
- **Reasons:** *nature* (a house's temper, a vassal's), *standing* (the facts between two sides, worked out each time: war, treaties, borders, a broken word, strength, a common enemy…), and *marks* (what a person remembers of another, fading over its own time). A house's kin share its standing and half its grievances, not its lord's nature; children under ten have no view. Your family and captains have only what they remember.
- **Writing:** `sway(w, h, n, words)` (a house's lord remembers something of you), `mark` (a vassal), `grudge` (a grievance: a mark whose `kind` weighs on wars, leagues and the pounce), `markOn` (anyone about anyone). There is no drift: standing counts at once, and what was a jump of the number is a mark fading over 150 s.
- **A new lord** takes over the old lord's marks, and marks about the old lord are about the new (until V2-6).
- **Everyone's view:** the Realm screen's **People tab** (where the Vassals tab was) lists your family, vassals, captains and each house you know, with a page for each: reasons, ties of blood, what they think of others, memory. The Realm screen opens from the first minute for it.
- **Your kin on the council:** a grown kin at court takes a seat and never refuses; each has a knack from birth.
- **Old saves** (version 8): grudges, gifts and the envoy's answer become marks, and the gap between the saved number and the sum is one fading mark, "Of late".

**Ties** (`world/ties.js`). Spouse and kin come from families; friend and rival are saved in `w.ties`.

| Tie | In opinion | What it does |
|---|--:|---|
| Spouse / kin | +30 / +20 | **K1** nobody takes up arms against them (a vassal won't march on a spouse's or kin's house). **K2** your kin sit on your council and never refuse |
| Friend | +20 | **F1** no war, pounce or league against a friend's lord; a friend vassal never refuses, joins a faction or rises. **F2** a friend at a house's court tells you what it means to do, and warns once for each plan naming a place of yours |
| Rival | −25 | **R1** never in one league, faction, host (the Muster says why) or council seat; no offers, no calls answered. **R2** his places weigh 1.5, war at worse odds, no white peace unless behind, a challenge in battle, taunts from the rivalry |

- **F1a, the insult:** a house lord who wants a friend's side well beyond an ordinary war (2.5 times the want, odds he expects to win) insults instead of declaring. The friendship ends, the insulted one holds it, and he may not march for four minutes. You may end a friendship the same way ("Insult her" on their page). A gift during his wait is the apology: the insult is gone, and so is the wait; you are friends again at once if each still thinks well enough of the other.
- **F1b:** a pressed claim ends friendships with the houses against it, openly; rivals in that league stand together and hold it against each other.
- **Made by:** bonds (+5 for 40 minutes: fighting on one side and living, a league's victory, a favour owed, a ransom) → two each way and opinion 10 each way make friends; slights (a place taken or burned, a duel lost, judged against, arrested, put off your council, an insult, a broken word) that leave opinion at −30 make rivals; a lord who fell makes the heir your rival whatever they thought.
- **Ended by:** what they think (a friend below 0 without the tie's line; rivals both back to 0), an insult, a betrayal (war on a friend's side, arrest, banishment, judging against), a reconciliation, death.
- **Numbers:** `OPINION_T` in `world/opinion-table.js`. The spec's `friendAt` 30 is **5**: a bond is +5 and fades, so two live bonds between two with no other opinion of each other make between 5 and 10.

**The six cases a tie changes what you do:** the border you can leave bare (a friend's), whom you call (rival vassals), the league that cannot form (rival lords), the heir you court, the friend inside their court (F2), and the rival you must garrison against (R2).


## What you do with people (2026-11-29, [specs/V2_4_ACTIONS.md](specs/V2_4_ACTIONS.md), batch V2-4a)

The rules are in `world/court.js`; every number is in `COURT_T`. Each action is one decision with a cost, and the houses use them on one another by the same rules.

| Action | Who, to whom | Costs | Gives | What houses do |
|---|---|---|---|---|
| **Feast** (People tab) | your court, vassals and captains always; houses you tick, at peace, whose lord is not your rival | 50 gold + 8 a guest, 3 food a guest; once in 15 min | each guest +10 (+15 with you at home) for 30 min; rivals at one table halve it and mind each other | a house building, with houses that think no ill of it, once in 30 min, from beyond its reserve |
| **Gift** | any person you have met, from their page (a house's lord: the house card) | 100 gold | +15 for 15 min; to a lord who insulted you, the apology | none |
| **Free a captive** | one you hold | the ransom | a favour: a bond both ways | none |
| **Marriage** | now house to house too | the dowry | +40 both ways, no war or league between them (unless the lords are rivals), a rivalry ends | a house proposes to the unwed house it thinks best of (20+), accepted at 10+ (the spec's 45 and 25 left marriages all but unseen; at 20 and 10, one to three bind a realm at minute 90) |
| **Hostage** (a peace term, war score 40) | the eldest grown kin of the blood, else the heir | 30 minutes | the giver may not declare war; −15 with the hostage, −5 with their lord; send home early for a bond and +10 | houses ask it of each other and of you |

- A hostage is a `hold` of kind `hostage` (the shape every captive has). War by the giver makes them a captive for ransom; war by the holder sends them home; either way the one who declared has broken their word.
- Only a marriage made during the campaign binds two houses. Older ones are family history: "born of House Varn", and +5 each way.
- War on a house married to you is a betrayal, and every husband or wife at your court born of it holds it against you.

**Breaking free** (orchestrator's ruling, 2026-11-29, for the creator to confirm). Nothing makes a side safe for good: a house that wants war badly enough (the insult's measure) breaks every lock openly at once (friendship, fostering, surety, a marriage tie made in play, alliance, goodwill over 30), tells you in one herald, and waits four minutes before it may march; you can do the same from the house card. No broken word, but each lock costs a slight and the other lords' regard, and the house that broke off takes no new bond for half an hour. A gift or its lord at your feast mends it, and the mend holds ten minutes. Truces, a trial's honour, a knee, your claim's answers and born kin stand.

**V2-4b** (2026-11-29):

| Action | Who, to whom | Gives | What houses do |
|---|---|---|---|
| **Foster** (a child's page) | a child of 4 to 15 of another house whose lord thinks 25+ of you (40 for his heir) | fondness +2 a minute to +30, kept at +20 when grown (friends if they think well); their lord +10; their house may not march on you | a house with no ward asks the strongest neighbour for its youngest; yours by a card |
| **Back** (a person's page) | a friend or acquaintance against their rival | a favour with them, +15; their rival becomes yours | when a rivalry forms, friends of either take sides |
| **Events** (at your seat) | a brawl, a suitor, a fever, a friend's letter, a word by night, a challenge | each choice is an action above or a mark | none: they are yours alone |

- A ward who dies at your court is held for good (`harm`); war on their house sends them home and is held for an hour; a seat that falls sends them home free. A claim's league sends them home first, with no grievance.
- **A house's court does one thing a minute, by need:** a child back from a court it mistrusts, then a feast an hour overdue, then a match, then a child to raise (free, so it takes no feast's gold), then a feast.
- **Feasts are what honest houses can afford:** only while building, from beyond the reserve. Measured over 10 seeds of 120 minutes, a house feasted in 44 of every 100 house-hours; that is the bar now (ruled 2026-11-29), not every hour.


## Families (2026-11-28, [specs/V2_2_FAMILIES.md](specs/V2_2_FAMILIES.md))

Every great house, yours included, is a family of named people who are born, marry, grow up and die. The rules are in `world/people.js`; every number is in `PEOPLE_T` there.

| What | Value |
|---|---|
| Childhood; one adult year | 25 min; 10 min |
| A house at the start | 4 to 7 living; yours is your lord and one brother or sister, the heir |
| Wife's last fertile year | 46 |
| First child no sooner than; between due births; chance each falls | 8 min; 12 to 20 min; 0.75 |
| Children to a couple; births stop at this family size | 4; 11 |
| Age of death (rolled); nobody before | 64 to 82; minute 100 |
| A lesser match | 150 gold (a house also keeps the price of a call of its ban) |
| A kin vassal's "Of your blood" | +15 |

- **The line of succession:** the lord's living children, eldest first, son or daughter alike; then brothers and sisters; then their children; then any of the house's own blood. Married-in spouses never inherit. With nobody, a cousin comes from the cadet line, so a standing house always has an heir.
- **Who moves in a match:** the one who is neither lord nor heir; if neither is, the one of the house that was asked. Two lords or heirs cannot match. Nobody leaves a post to marry, and the one who moves must be of their own house's blood.
- **A tie between houses** is `married(w, h)`: a living couple joining your family and theirs, not betrayed by war since. A new match with them clears the betrayal.
- **Kin vassals** are loyal and never in a faction, a rising or a defection. They still will not march on their spouse's house.
- **Your lord** ages but does not die of age until V2-6.
- **Old saves:** families are rolled as a new campaign would roll them. A house whose lord had already fallen is the fallen lord's family, with the lord now as their eldest child.
- **Rolls** come from the seed and a person's `pid` (`roll`), never `w.rand`.
- **Measured** (20 seeds, passive, 180 minutes): first death from age at 101 to 138 minutes in all 20; houses 4 to 7 at the start, 92 of 98 between 5 and 12 at the end. The six misses are old-lord houses (Stonemere), which can dwindle to 2.
- **Portraits** are asked for only if listed in `FAMILY_PORTRAITS` (`world/realm.js`).

## The Muster picks regiments (2026-11-30)

Every regiment of every village of yours is listed under its place and ticked; unticked ones stay home. No guard of 20 is held back in a muster any more (the creator could not pull Ashford's men away); militia and routing men still cannot go. A host marching on still leaves its own garrison as before.

## Combining regiments (2026-11-30)

A regiment's card in a village has one button that joins the smallest other regiment of its kind into it; an army's card on the map has one that joins all its like units. Gear, experience and battles are averaged by the number of men (`economy.js` `combinable`, `blended`). Not militia, engines, giants, mages, hired companies or the household guard, nor men who go home by different roads.

## Land grants and favour (2026-11-30)

A place given to a vassal or a sworn house wins five to ten gifts' worth of opinion (`World.grantTimes`: more for a bigger place, a seat or a castle). A vassal keeps it for good; a house's fades like a granted claim.

## Wyrdstone and the Academy (2026-11-29, [specs/V3_1_WYRDSTONE_AND_ACADEMY.md](specs/V3_1_WYRDSTONE_AND_ACADEMY.md))

**Rules in a few lines.** A few places hold wyrdstone (3, 4 or 5 by map size), one in the middle band, the rest north. From Count a lode is dug by a Wyrdstone pit built beside its outcrop (creator, 2026-11-30: there was no way to mine it): one worker, about a stone every 3 minutes, carried to the village's store like any good, then counted into one store for the whole side. A house's or vassal's steward builds the same pit. The stone buys two things: the Academy's first stone (6) and each mage (1 and 500 gold, 150 s). The Academy is a great work: one to a realm, in the seat, once it is a city (castle keep), from Duke. No limit on how many mages a realm keeps: the price holds them down (creator, 2026-11-30). Yours trains only when you press "Train a mage" (creator, 2026-11-30); a house presses it the moment it can. A mage waiting in a village of yours stands there as a regiment of one, as knights do (banner, card, spell bar; `captains.js seatMages`), is counted on the map, shows among an army's figures, and marches with March out or a muster there. Houses do all of it by the same rules.

**Numbers:** `WYRD_T` in `src/world/wyrdmap.js` (every one a draft).

**Where it lives.**
- `src/world/wyrdmap.js`: the table and `placeLodes`, on its own seeded stream (`seed + 7177`), so no map changed. It imports only the dice: the front page loads `realm.js`.
- `src/world/wyrd.js`: digging, the Count herald, the card's words, `isCity`, `mageCount`, `academyRule`, `tickAcademies`, `firstMage`, and the houses' half (`houseWants`, `houseBuilt`, `lodeWorth`).
- `src/economy.js`: `BUILDINGS.academy`, the outcrop's spot (`wyrdSpot`). `src/townview.js`: outcrop, diggings, the mage walking out. `src/townhud.js`: build button and panel.

**Waiting for V3-2.** Nothing can make a mage yet: V3-2 sets `MAGE_MAKER.make(w, place, side)` in `wyrd.js`. Until then no training starts, no stone or gold is taken, and the Academy's panel says so.

**Choices that differ from the spec's letter.**
- The mark by a lode's name shows on unexplored places too, as their names do. With it tied to sight, no lode was in view at the start and on half of 12 seeds none had come into view at 11 places.
- A house's place never passes keep level 4, so by the spec's test no house could ever have a city. A duke's seat now buys the great keep and the castle keep at your price (`KEEP_RAISE`): people, gold from the purse, goods from the place. Its place keeps `eco.keepBought`.
- The Academy's radius is 11 (its model is wider than the cathedral). A house's Academy takes the same 300 s to stand before it teaches.
- The Academy has no hotkey: buildings now outnumber the letters.

## Riders (2026-11-29, [specs/V2_5_CHARACTERS_IN_ARMIES.md](specs/V2_5_CHARACTERS_IN_ARMIES.md), batch V2-5a; capture and fates are V2-5b)

Anyone can ride with a host by one tick, and makes the men near them better just by being there. The rules are in `world/captains.js`; the numbers in `RIDE_T` (`world/ridet.js`, which battle.js reads too).

**One list.** `a.riders` (people's pids) is who rides with an army: the commander first, then the lord, then the rest. `a.captain` and `a.lord` are copies, written only by `seatRiders(w, a)`; everything that read them still does. A person is in one army at most (`p.army`), or waits in a place (`p.riders`), or is held by a host that has not marched (`w.hosts[].riders`), or is in a village's fight (the storm's or the band's `riders`). Dead, taken, mending and child people are on no list (a child never takes the field). `free(w, p)` (people.js) is the one test for "can be sent".

**Where they go.** Armies that join pool their riders; the best captain commands. A muster column's own captain, given it for the road, goes home when it falls in with a host that has a commander. Men entering a place leave their riders waiting there; a removed army's riders are home. Storms and attacks carry them in and out. A commander gone leaves the army to the next pick.

**The Muster.** Its first group, "Who rides with this host": you, grown kin at court, idle captains, and vassals whose men are ticked. Only the commander is ticked to start. The host card's and an army card's "Who rides…" open the same rows alone. Your lord does not jump: ticked onto a host or army that is not where `lordAt()` is, they join when it stands there or passes (`lordWaits`).

**A house sends its own** by the same rows (`ridersFor`): its lord with any army of 120 or more (a hothead's with any but a raid), and with its great host or a league's, up to 2 grown kin who are neither heir nor holding a post when the host is 300 or more. A sworn house's lord comes with a share of 120 or more.

**Presence** (`presence(w, p)`): a list of named passive effects `{ key, name, n, reach }`. Command (captains; vassals in person at level 1 + title): their regiment, and half within 50 m. Blood (lords: the army, and more within 60 m; kin: within 40 m). Of one key only the best reaching a regiment counts; keys add. V2-7's skills and V3's upgrades add entries here.

**In the battle** `this.riders` holds any number a side (`captains` and `lords` are the first of each). Seats: the commander with the biggest foot regiment, the lord with the next, a vassal with their own men, the others on a regiment with no rider. A rider struck down shakes both armies by kind; a lord's fall shakes their own house in full and allies by half. The battle never writes a person's record. `tools/fieldbench.html` `riderBench()` holds six fights' numbers from before the change (`tools/fixtures/bench-riders-v1.json`).

**After a fight,** and capture, wounds and ransom, are V2-5b's (`fates`). Save version 9 is this batch's.

## Captives and fates (2026-11-29, [specs/V2_5_CHARACTERS_IN_ARMIES.md](specs/V2_5_CHARACTERS_IN_ARMIES.md), batch V2-5b)

**`fates`** (`world/captains.js`) is the one place that decides what became of riders, after every fight: yours in the field, a village's fight, and every fight settled by numbers (a rider is "down" there with their side's share of men lost × 0.3). The table is `RIDE_T.fate` (`ridet.js`); the dice are the person's own (`roll`), never the world's. One line of news a side.

| What happened | Their side | Sworn (captain, vassal, jarl) | Blood (lord, kin) |
|---|---|---|---|
| Struck down | held the field | killed 0.5, else hurt | killed 0.25, else hurt |
| Struck down | beaten | killed 0.5, else taken | killed 0.25, else taken |
| Hurt (under half hit points) | beaten | taken 0.8, else hurt | taken 0.9, else hurt |
| Hurt | held | hurt | hurt |
| Standing | beaten | taken 0.33 | taken 0.5 |

- A retreat is beaten. Your lord is never killed (V2-6 decides). A trial of arms only ever hurts. The outlaw king and a pretender are never taken. A raid that got its plunder, a peace that pulls you back and a village yielding on terms take nobody.
- **Held:** `p.hold = { by, at, since, askedAt, kind, movedAt, until? }`; mending: `p.hurtUntil`. The same for everyone.
- **Where:** the holder's walled place nearest the fight by its own roads, else its seat, else its nearest; outlaws at their king's lair, else the nearest camp; the north at the Gate. A child lord found in a seat that falls is held there.
- **Breaking out:** whenever a place changes hands, those held there of the new owner's side go free, and anyone else is the new owner's.
- **Moving:** once in 5 minutes, to a place the holder's own roads reach, never from a beset one. A house moves captives to its seat when an enemy marches on where they are.
- **Ransom:** one loop (`tickRansoms`), every 4 minutes a captive: lord 350, heir 250, other kin 150, vassal 100 + 50 a title, captain 60 + 45 a level. Between houses it is paid when the purse also covers a call of its ban.
- **Measured** (10 seeds, passive, 120 minutes): a house lord taken by another house in 5 of 10 (the bar asked for most); no captive stayed more than 8 minutes with a house that could pay.

## Villagers with names (2026-11-29, [specs/V2_8_NAMED_VILLAGERS.md](specs/V2_8_NAMED_VILLAGERS.md))

**The slot name.** Click a villager for a small card: a name and what he is doing. Nothing is saved for him: both come from the place and his slot (`Town.addVillager`, `folkName`). So after a save and reload an ordinary villager may answer to another name. Nothing in `folk.js` draws from the world's random stream or a village's.

**The remembered** are people of kind `'folk'` (`people.js`), made only at a deed. Not characters: no opinions, no list, no tab. At home in a village of yours one of its villagers is him (`v.pid`, rebuilt, never saved). The five ways in:

| Way | Who | Deed |
|---|---|---|
| A regiment earns its name | three of its men | `named` |
| It comes through later fights | kept at three, topped up | `fought`, or `fell` |
| A village beats off an attack | one man of those villagers who fought and lived | `held` |
| Refugees arrive | the first of each group from a lost place | `fled` |
| A captain is raised | him | `captain` |

**Caps** (`FOLK_T`): three living to a named regiment, six living to a home place, 150 in all. Forgotten first: the dead already on a winter page, then the long away, then other dead, then the living with fewest deeds. The man just given a deed is never the one forgotten.

**The ladder.**

| Rung | What moves him up | Where it shows |
|---|---|---|
| Villager | | click him |
| Remembered | a deed | his card, the line where the deed is told |
| Veteran | served in a named regiment, or Blooded | card, veterans hover, homecoming |
| Captain | a host needs a new captain and one of its named regiments has a remembered man | the Muster's commander line, log and chronicle |
| Knighted vassal | captain at level 3, given a village | the chronicle: "who came from the fields of …" |

A captain from the ranks is raised before any stranger, for every side. He leaves his regiment (one man the fewer; a regiment of one keeps him) and never comes home a villager. `makeCaptain` still draws the world's two rolls. Nobody steps back down.

**Where it lives.** `src/world/folk.js` (names, trades, records, deeds, caps, the lines). A village tells the world by one hook, `town.deed`, set in `World.makeTown`; the world sweeps once a second (`folkSweep`). Save version 6.

**Choices that differ from the spec's letter.**
- A named regiment a house stands down into a place it holds by numbers counts as come home, not lost (`eco.stood`, `holdings.js`). Measured, "lost" wrote most house deaths falsely and filled the save with the dead.
- The winter page reads the records themselves, not tags in the chronicle.
- Captains do not age until V2-6, so a raised man gets no birth date or span yet. V2-6 must give them in `makeCaptain` (check 8 demands them once `PEOPLE_T.captainAge` exists).
- A click also takes the villager whose body it passes through, not only one within 1.5 m of the ground point.

## The frost giant in battle (2026-11-29, [specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md](specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md) Part A)

A giant is a regiment of one (`TYPES.giant`), a unit and not a person: no name, never taken, never wounded. A unit of n giants seats as n regiments (`seated`, `addLone`) and comes home as one row (`gathered`). Nothing in the live game brings him yet: Part B puts him in the north's waves.

**What he does.** Every 4.7 s he sweeps the nearest in front of him (120°, 4 m): room for 3 men, a horse and rider taking all of it; 25 damage after armour, thrown 3 m, 1 s without a blow, their regiment loses 1 nerve a man. At a gate or a wall he strikes every 4 s as a ram's blow of 150: stone gate 8 blows (30 s), palisade stretch 4, stone curtain 64. He reaches men on a walkway. He cannot climb, man a wall, mine or take a formation.

**What kills him.** 340 health. His hide turns 0.28 of every blow and 0.82 of every arrow. Spears have their bonus against horse on him. At most 10 men reach him. An arrow, bolt or stone landing within 1.6 m hits him. Fire and boiling oil ×2, frost ×0.5 (no frost spell exists yet), a mage's bolt plain, a trebuchet stone 190 (two kill him).

**No nerve.** He runs only when his army breaks. A side with only giants and mages standing has lost.

**The AI.** Storming, he is given the gate as a ram is, else timber; with neither he waits for a breach. Defending, he stands behind the gate. In the field he goes for the enemy foot with the most men within 60 m that is not bracing spears at him, and never chases horse. Against him: spears and serjeants not in blows go for a giant within 80 m, engines shoot a giant in range first, horse left alone does not pick him.

**Tuned on the combat sandbox** (drafts in brackets), all of G1 to G5 met over three seeds: health 380 (360; now 340, the creator's word that he had a little too much), hide 0.28 (0.3), damage 25 (8), men's room a sweep 3 (4), swing 4.7 s (3.5), nerve a man struck 1 (2), stone share 0.56 (0.55), and one number added, `horseRoom` 3, without which a sweep killed either 2 or 20 riders in G3 (bar 4 to 8). At the draft numbers 80 spearmen broke with him at half health. Of these, swing, nerve and `horseRoom` are outside the spec's list of numbers to tune; the orchestrator accepted them (2026-11-29).

**Numbers and code:** `GIANT` in `src/spells.js`, behaviour in `src/giant.js`, sandbox fights in `src/sandbox-giants.js` (G1 to G5 and a mixed host), `battle.html?giants=n`. `HOMELAND.giants` and `giantsOrNot` in `src/world/north.js`.

**Against knights** (2026-11-29: they were a free answer, 24 killing him for 0 or 1 lost). On a horseman in plate a sweep does ×2.5 damage (`plateDmg`), takes two of them (`plateRoom`), and each one felled costs their regiment 7 nerve (`plateShake`). Charging him alone, three seeds each: 24 knights kill him losing 6 to 8; 20 and 16 kill him losing 8; 14 and 12 break with him standing. Heavy cavalry (mail) are as before.

**Against bows** (2026-11-29, after a ruling that one regiment must not fell him): his hide turns 0.82 of arrows, bolts and javelins (`GIANT.arrowHide`), 0.28 of blows. One giant walking 130 m onto one regiment of 80 arrives with about 145 of 340 against archers and 35 to 90 against crossbows, and breaks it (3 of 3 each, but one crossbow regiment still finishes him in the fight that follows in 1 of 3). Three regiments of 80 archers still kill him before he arrives. Five giants arrive on one regiment nearly untouched. Fire still does double. At 340 health, G1 and G2 each miss their lower time bar in one seed of three, by 1 to 3 s (he falls at 39 s and 32 s); G3 to G5 are met.

## Mages (2026-11-29, [specs/V3_2_THE_MAGE.md](specs/V3_2_THE_MAGE.md))

**What a mage is.** A person with a `p.magic` block (level, xp, spells, school, where made, casts). The block, not the kind, makes one: a mage raised to lord keeps it. `makeMage` (`src/world/mages.js`) is the only way one is made: one villager of the Academy's town (V2-8's remembered man keeps his record), named "… of <home>", waiting there. Made for good: no pay, never stood down.

**How they ride.** As any rider (`a.riders`, a place's `p.riders`, a host's list). Never a unit, never against the cap. The Muster ticks every free one; past three they are one line. One waiting elsewhere walks to the muster (`p.walking`) and rides on arrival, or waits there if the host has gone.

**In battle.** A regiment of one with their own health, mana and spells (`Battle.addRiderMage`), casting by themselves unless cast by hand. Left out of every place where regiments become men again, and never sent into blows by a village's own orders. Raised to lord, they ride as `magelord`. A house's free mages go with its hosts of 150 or more (`RIDE_T.mageFrom`).

**What becomes of them.** The captain's fates, capture and one ransom loop (200 + 60 × level). Xp from battles (kills, a won field, healing); a plain mage also studies at the Academy up to level 3. Nobody with magic is ever left nowhere (`tickMages`).

**Wither** joins the spells (the sorcerer's basic). The unschooled know the bolt, Mend, Firebolt and Wither.

**Where.** `src/world/mages.js` (the person, `MAGE_T`); `captains.js` (seating, names, ransom); `muster.js`, `mustersheet.js` (rows, the walk); `magic.js`, `battle.js`, `spells.js` (the battle). V3-1 gives the Academy and the cap. V3-4 gives schools; V3-5 new spells a level.

## Succession (2026-11-29, [specs/V2_6_DEATH_AND_SUCCESSION.md](specs/V2_6_DEATH_AND_SUCCESSION.md))

Your lord can die, though it takes a disaster, and the game goes on under an heir; every house's lord is a person whose leaning drives their house. Numbers: `SUCCESSION_T` in `world/people.js`.

**In battle** a lord is the last of their regiment to fall: while any of their guard lives they cannot drop below 1 hit point (not in a duel). Under a quarter of the guard the battle says so once. A guard cut down to the last man where it stood (not run off the field) takes the lord with it. The regiment's card carries the crown.

**After a fight** a lord has their own column of the fate table (`lordFate`). In a fight settled by numbers they are down only when their side lost half or more, and then seldom.

**One path for every lord's death:** `succeed` (`world/succession.js`, through `World.lordDies`), yours and every house's, by arms or age. The realm is the house's: nothing of it changes. The house's grievances pass whole (`setHouseLord`); every other mark stays about the dead, and a quarter of what each felt (less grievances) carries to the heir as a fading mark, never more than 10. A cousin from the cadet line is a stranger to everyone instead. Friendships pass to the heir. A hostage or ward who inherits goes home free.

**What is held of the house is owed to the house** (orchestrator's ruling, 2026-11-29, for the creator to confirm): a vassal's or sworn house's marks for a place granted, a title or a knighting pass to the heir whole, reworded ("Holds Redgate of your house"), and count while held (`kind: 'holds'`). Found by QC: with personal and holding marks alike lost, a death alone brought a faction by minute 12; with this, two copies of the Duke test world stepped 25 minutes, one with a death, formed none and ended within 2 points of each other.

**Nobody rises because of a death.** Carried marks never count toward refusal, a faction or a rising, and each vassal's fall in opinion is forgiven in three steps: all of it for 10 minutes, half for 5, a quarter for 5 (`graceNow`; their hover says how much and for how long).

**Leanings.** Everyone of a great family but yours has one; `H.trait` is a copy of the lord's, written only by `setHouseLord`, so every reader of a house's temper follows the new lord. Taunts and blurbs go with the leaning (`TAUNTS`, `BLURB` in realm.js). A deed done stays done. The family line names the heir's leaning.

**Captains and vassals age** (never the outlaws' king, a jarl or a pretender). A vassal who dies is followed by their eldest grown child at their court, or their husband or wife, with the same places, title, dues and levy; with neither, the places are yours to give again. Your lord can die of age. Save version 15.

## The homeland (2026-11-29, [specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md](specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md) Part C)

**V1's end is now the opening.** Every war camp broken and the Gate taken frees the realm's side of the wall and joins Norrhold's land past the Gate to the map (`openHomeland`). The war is won when the Winter Throne is out of the north's hands.

**The map** is made with the world on its own stream (`generateHomeland`, `seed + 4333`), so no realm or beyond place moved: three jarldoms (four on large maps) on an arc past the Gate, a steading each, the Throne beyond, every hold to Throne within 450.

**The holds, each a different wall.** The Fell (timber, 3 giants; its jarl leads the guard out to meet a host marching on it), the Rime-tower (stone and towers), the Long Hall (stone, gate half as strong again, 30 minutes of stores), the Howe (timber, large maps only, a third war dogs). A jarl and one heir each. Guards are made good while the jarl is free; a held jarl's hold sends nothing. A steading taken costs its hold a third of its stores.

**The Throne.** Two stone walls, 900 men and 150 for each hold standing, two giants, the King. Nothing grows round it (a host before it eats in full and sends for its own wagons, three at most on the road). While you blockade it the King sallies at your engines every 5 minutes, told 90 s before, until his giants are dead.

**One wave machine.** `north.js` reads `waveTable(w)`: the realm's rows, now with giants from the Gate's share in place of their worth in men, or the homeland's, mustering at the standing holds and then the Throne and coming for the Gate first.

**The one bargain.** A jarl you hold is offered back for 600 + 100 a level from the King's hoard of 3,000. Taken, he swears vengeance and his hold's next host marches on where you held him.

**Walls in a storm settled by numbers** (2026-11-29, `World.stormBonus`). One sum for every walled place, for your auto-resolve and its odds card and for storms between houses. Thrown stones (trebuchets, mangonels) break any wall; rams and giants break timber; ladders break nothing. Broken open, the walls count for nothing, honours and all; otherwise the defenders count ×`defenceBonus` (the extra ×1.4 for bare walls is gone from the sum). It was matched to some 150 unwatched storms of a stone castle (200 men), a palisaded town (150) and the Winter Throne: the mean gap between the card's chance and the share of storms won fell from 0.25 to 0.11. Still optimistic with ladders alone, whose unwatched storms often stall. The houses' own reckoning before they march (`defence`, `siege.js`, `pounce.js`) still counts walls ×1.4, so they attack as before.

**The bar for a Gate left alone** (2026-11-29): it holds for about an hour, then falls. Measured on `?test=homeland` with nothing ordered: minutes 54, 64 and 65.

**The end.** However the Winter Throne falls (stormed, yielded on terms, starved, or won while you look at the map), the war ends there: no card asks whether to rule it or grant it, and the end card tells the King's fate, with the chronicle and a way to the title page for a new campaign.

**The north's mages** (Part B; `north.js` `makeNorthMage`, `NORTH_SPELLS` in `homelandt.js`). Frost wizards and shamans are persons like any mage, with `magic.north`. Each knows a fixed list by kind and level (a frost wizard: bolt, Chill, Ice wall, Blizzard from 5, Strike from 7; a shaman: bolt, Mend, Shield, Vigour from 3, Renew from 5), gains no xp, takes no picks, and casts by themselves as any mage left alone does. Their numbers come from the tables only.
- **Where they are:** the Gate (1 and 1), each hold by its character, the Throne (3 wizards, 2 shamans, and a wizard more for each hold standing), each wave by its row, the Duke's warband (one shaman). A place's own stay and defend it and are not made good. A hold fallen or its jarl held frees its Throne wizard for the next host.
- **Waves** take free northern mages first (the muster place, then the nearest), and make the rest, so a host always has its row's count. A house-style host does not pick them up on its own.
- **In the realm stage** a row's wizards, shamans and giants take the place of their worth in the Gate's men (`mageWorth`, `GIANT.worth`), so each wave is as strong as V1 made it.
- **Fates:** a frost wizard can be taken and is never ransomed. A shaman cannot be captured: where another would be taken they walk into the snow and mend at the north's nearest place.
- Shamans with no level in a table are level 1.

**Numbers:** `src/world/homelandt.js`. **Behaviour:** `src/world/homeland.js`, `north.js`. **Test worlds:** `?test=homeland`, `?test=throne`.

## Your lord (2026-11-29, [specs/V2_7_YOUR_LORD.md](specs/V2_7_YOUR_LORD.md))

Your lord is a person with a name, a face and a sheet, made on the new-campaign form (one row, filled in: name, look, best at; Begin works untouched). A lady uses `player-f.png` and the lady model. `H.lord` stays `'You'`; `lordName(w, 0)` is the person's name. Every great house's lord has the same sheet. No upgrades in V2: `upgrades: []` is saved on every lord and captain for V3 and nothing reads it.

Code: numbers and traits in `world/lordt.js` (no world imports: battle.js and saveslots.js read it), everything else in `world/lordsheet.js`. Every formula asks `skill()`; points change only by `addSkill()`. **Level 0 is V1's game.**

| Skill | Grows by | Changes |
|---|---|---|
| Command | a battle ridden in (2), won (+2), a place taken (+2); counted in `captains.js fates`, where every fight ends | his steadying (blood presence) ×(1 + 0.25 a level); auto-resolve power +3% a level, on the odds shown and rolled alike |
| Stewardship | any building but homes, tents and towers finished in a village you run (1), a keep level (2); never a vassal's | where he is: "the lord is here" 8 + 2 a level; taxes +4% a level |
| Diplomacy | peace, alliance, marriage (4), a vassal raised or given land, an honour, a feast (2); one per other person per 10 min | "A way with people" +1 a level in everyone's opinion of him; at your seat, honouring +2 a level, a hosted feast ×(1 + 0.1 a level) |
| Prowess | fighting hand to hand (1), a duel (2, +1 won), a joust (1, +1 won) | duel level 3 + level; taken 8% less often a level (never changes death); joust 0.45 + 0.05 a level, at most 0.7 |

Levels at 0, 3, 8, 15, 28, 50 points (untried, fair, good, skilled, renowned, great).

**Where he is** is V1's `lordAt()` and nothing else: no "stays here", no travel, nothing requires him.

| Where | What he adds |
|---|---|
| Your seat, or a place of yours where his army waits | stewardship's mood and tax |
| With a host | command; prowess if it goes badly |
| Your seat (at court) | diplomacy's bigger honour and feast |
| Anywhere | diplomacy in every opinion of him |

**Houses' seats get nothing from their lord** (`LORD_T.housesSeat: false`). The rule is built behind that switch and off because every help to the AI is the creator's to give (HOW_WE_BUILD 8).

**Traits** (five, once each): Wounded at X, Oathbreaker (shown as the name of the broken-word reason; no second penalty), Breaker of the league, Conqueror (5 places), Peacemaker (peace with 3 houses). A house's lord earns them the same way.

**An heir** of yours takes the dead lord's bent and a quarter of what they gained; a house's heir starts by their own leaning.

**Rule from the creator: a skill which changes nothing is cut.** As measured (10 seeds, 120 min): stewardship and diplomacy move for everyone; command moves for whoever fights; prowess moves only for a lord who fights in view (yours): the houses' lords almost never gain it, since fights settled by numbers have no melee.

## Magic in the campaign (specs/V3_3_SPELLS.md rules 42 to 44)

- Every campaign fight seats mages through one function, `captains.js fieldRiders`: field battles, storms (the host's and the place's), village attacks (those waiting there and the attackers') and relief columns. Each is a regiment of one behind the foot, Fire at will on, casting by `AUTO.order` or by the player's hand.
- The player's mages do not follow the foot by themselves: they move when ordered, like bows (select all and right-click). A house's general keeps its own behind its foot (`ai.js keepMagesBack`).
- Auto-resolve and the odds add `magePower` for both sides. A mage struck down meets V3-2's fate table.
- `?test=magic` is the world for trying it: the four great works, mages of every school with their spells, a host, an open enemy village with mages, a raid on its way.

## The three schools (specs/V3_4_THE_THREE_SCHOOLS.md; world/schools.js)

A plain Mage is schooled once, for good, into a cleric (Cathedral), a wizard (Observatory) or a sorcerer (Conclave). He keeps the bolt and his school's own basic and forgets the other two.

- **The buildings.** The Observatory and the Conclave are great works: from Duke, once the realm has an Academy, one each, in a village of 100. The Cathedral is as it was, and schools once the realm has an Academy. The Observatory's holder's Craft workshops work 8% faster (yours and a house's). The Conclave halves your spies' risk, brings them back sooner, names who waits at a place, guards its holder's places, and weighs the turncoat captain. (Its weight on accusations waits for V2-4c, not built.)
- **Schooling.** 1,000 gold and two minutes, one at a time per building. The building's panel has one button and one toggle ("Take new mages"); a plain mage's page has the three buttons. A building's record is on its place (`p.school`), as the Academy's is; a mage in training has `p.magic.training`. Losing the town or the building loses the fee.
- **Study** is at his school's building only (the Academy for a plain mage), up to level 3. **Home:** a host of yours into garrison or disbanded sends each mage to his school at once. The Muster leaves those waiting at schools elsewhere unticked, with one tick a building and "Take all".
- **The look.** Each school's robe (the plain mage still wears the wizard's: there is no undyed bake yet), its glyph on its field on the banner (a sun, a star, an eye) and before the name on the card.
- **Houses** build the schools by their lord's leaning (schemer the Conclave; merchant, raider, hothead the Observatory; builder, turtler the Cathedral), a second and third once they have eight mages, and always take new mages. The same fee, time and rank; no help.
- Numbers: `SCHOOL_T` (world/schooltable.js).

## Honours (2026-11-29, [specs/V3_7_UPGRADES.md](specs/V3_7_UPGRADES.md))

Everyone who leads earns at most four honours over a campaign, each a passive bonus. Tables in `world/honourst.js` (battle.js reads them), the rest in `world/honours.js`. A person's honours are `p.upgrades` in the order taken, with `honourPath` and `honourNext` for choices by hand. Nothing is rolled, nothing pauses, nothing is pressed in battle.

**Standing** (1 to 5; honours owed = standing − 1): a lord, 1 + the sum of the four skill levels ÷ 3; a vassal, the larger of captain level and title + 1; a captain, their level; King Askar 5 (cleared by the creator); plain mages, other kin and children, 1. `tickHonours` (the world's 5 s tick) gives whoever is owed, at once.

**Two trees, 21 honours.** The Field (foot, bows, horse, march) works while the holder rides with a host, as `presence` entries with `only` (the kinds of regiment). The Hall (stores, walls, muster) works where they are while not riding and not held: your lord at `lordAt()`, a house's lord at court, a vassal in every place held, a captain where they wait, a jarl in their hold. One of a key counts once.

**Paths** (four in order) come from the person: your lord's bent, a leaning, a vassal's temper, a captain's first trait. The Honours sheet (`honoursheet.js`) sets a path or the next honour; never needed. An heir inherits none.

**Where each is read:** `strike`, `updateMorale`, `updateArchers`, `rangeOf`, `updateEngine`, `hitStructure`, `pourOil`, `moraleTop` (battle.js); `armyStep` through `World.marchBoost`; `eatRate`, cart capacity and healing (supply.js); `storesFor`/the blockade clock and your village's siege meals; farm food (yours and `runEconomy`); drill (yours and houses'); gates and oil; the levy, a house's draft and the arrière-ban (Blooded). In settled fights `honourPower` (3/4/5% of the power a honour reaches) and `hallDefence`, in `resolve` and `autoOdds` alike.

**Notice bar** (fieldbench-style fights, 6 seeds, with a rider either way): nine of ten battle honours move their number by 10% or more. **Stand fast does not** (units break from the per-man morale cost within seconds of falling below half; the delayed drain is tiny): for the creator to cut or change. Galling fire was raised from ×1.5 to ×2 to meet the bar.

## Spells: aim, reach and how damage lands (creator's practice-ground play, 2026-11-29)
**Aim.** A spell put **on a unit** leads it: it is thrown where that unit will be when it arrives, from its pace and heading, and the mark under the cursor is drawn there before the click. A spell put on **open ground** lands on that ground: the lead is the player's own. A lasting circle put on a unit starts where the unit is then, and **Storm drifts with it** at a march (3.2 m/s), so marching men stay under it and running men get out. A mage casting by himself aims by the same rule.

**Reach.** A mage sent to cast out of reach walks only until the target, wherever it now is, is in reach, then casts. He never walks into blows for it: with a foe within 20 m he goes no nearer and waits (the card says why).

**Damage.** Area damage is not spread evenly (spells.js `ROLL`): the same on average, but each man either is taken outright (half the damage, as a chance of dying) or is hurt by 0.3 to 1.9 times the rest, so a hit on tough men kills some instead of wounding all. A blow that would kill anyway is not rolled, and giants and lone figures (mages, champions) are never rolled. Lasting spells bite in beats, each rolled afresh (Earthquake's four shocks, Blizzard's five gusts). Blizzard's bite went from 1.5 to 2.2 a second to keep its old deaths: uneven damage leaves some men alive where a steady bite took them all.

## Walls, wall spells, giants (same play, 2026-11-29)
**Walls.** A Boulder does a trebuchet stone's 340 to anything built; Earthquake 205 a shock (820). A stone stretch falls to 3 Earthquakes or 7 to 8 Boulders, timber to 1 Earthquake or 2 Boulders. A hurt stretch or tower shows a health bar while being hit or under the cursor, and cracks, shed stone and (below a quarter) a slump.

**Wall of flame** sears whoever stands in it the moment it lands, and anyone who crosses (spells.js `FLAME`). A regiment on its way somewhere goes through if its nerve is at least 0.6 of full (a charge always does), else halts short until it burns out. Nobody walks round its end. A fireball's burning patch is still walked out of.

**Ice wall** is 44 m (was 20): a barrier gone round at a real cost in time, or hacked through.

**Giants** carry a health bar, always shown. A Fireball put on a walking giant now lands on him, but takes 20 of his 340.

## No defenders from nowhere (creator, 2026-11-30)

From the one page (`ONE_PAGE.md`): power is built, and relief must march.

- **The household guard is raised only at your seat.** The creator had been calling one up inside a threatened town as an instant shield: "which actually cheapens the game a bit... household guard only should be callable in your seat."
- **The guard wears your own kit.** "i like the household guard still needing to be armed... mirror arming the ban so it is easy to do. that way you get strong veterans but still need econ loop to get troops that strong." Raising one takes 300 gold and, for its 30 men, a sword and a shield each and the armour picked (none, leather, mail or plate), out of the barracks' racks and the stores, as arming the ban does. It refits later like a levy (leather now, mail when the armoury runs; the old kit goes back on the racks). Filling a worn-down guard takes kit for the missing men in what it wears. A guard from an old save keeps its mail.
- **A hired company marches to you from where it waits.** "i like the mercenary units marching out to you." It is hired at its market and comes by roads its employer may pass, or over country by back ways if there is none; its pay runs from the hire. The keep's list says where each waits and about how long it would take. One already where you are is taken on at once. The houses hire by the same rule.

## The opening: nobody under arms (creator's idea, built 2026-11-30 to be tried by play)

"It feels kind of cheap that like all you do is rush barracks and then you can suddenly spawn in the 20 swordsmen... instead... hopefully you have some swords that you can put on some guys, and it's really the ones that you all produced yourself... push that second raid back by a few minutes so you have some time to complete that loop." And: "we don't want the game to be too punishing early."

- A new campaign's village begins with **25 villagers** and no soldiers (`world.js` OPENING; first built at 32, then cut to 25 at the creator's word the same day, with the bands cut to match: base 5 and 9). No weapons in store. At 25: the first band of 6 or 7 costs about 3 people; the second, about 13, costs about 8 with no weapons and 1 or 2 with ten spears (20 seeds each, open ground).
- The first outlaw band comes at five to six minutes as before, a little smaller (base 6, was 8): 7 or 8 men. The second comes at sixteen to eighteen minutes (was twelve to fourteen): about 15 to 17 (`rivals.js` OUTLAWS).
- Measured on open ground, 20 seeds each (`tools/headless`): 32 villagers called out beat 8 or 9 outlaws every time and lose about 3. Against 16 or 17 with no weapons they win 14 of 20 and lose about 13; with ten spears or swords among them they win every time and lose 2 or 3. So the second band asks whether weapons were made.
- With nobody at the controls, six fresh campaigns: in four the first band walked off with about 75 gold and nobody fell; in two the village fought on its own and lost 5 and 8 people. A player who musters everyone at once should do nearer the open-ground figure; not yet played by a person.
- The opening words, the herald and How to play say to muster the militia for the first band and to make weapons before the second. The test worlds keep men at home as a levy raised the game's own way. Saves from before keep their retinue.
- Not changed: the stand-alone practice village (`town.html`), which keeps its retinue and its own timed raids.

## The court tidied, two plots, and two rulings (creator, 2026-11-30)

This section replaces what earlier sections say of hostages, of holdings passing to the heir, and of every lock having an open way out.

**No two ways of doing the same thing** (`world/court.js`, `world/vassals.js`).
- One gift for anyone: a house's lord takes it for the house (and it mends an insult), a vassal keeps the gold, anyone else thinks the better of you for a while.
- A hostage is a ward a beaten house is made to give: the youngest child under 10 of its blood, or a young cousin of 6 if it has none. A ward stays until grown (about 9 to 16 minutes).
- A stick for a vassal: demand a ward. While the child is yours they pay, send men and stand in no faction. They mind it (−15, fading 30 min), the others too (−3).
- Arrest takes the vassal, not their places. A grant is taken back only from a vassal you hold prisoner.
- Other lords' friendships and rivalries stand on their cards and never reach your log.

**Two plots** (`world/plots.js`), one at a time. Accuse a vassal (6 min, 60% evenly matched) or have a lord killed (9 min, 40%); each level your lord's diplomacy is above the target's guard (diplomacy against an accusation, prowess against a knife; a vassal's is 1 plus their title) moves it 8 points, within 10% and 85%. A plot that fails is found out: every lord −15 for an hour, the target −30 more, and half the time the target rises (a vassal) or goes to war (a house). The houses plot killings only (they have no vassals to accuse), none before minute 25, rarely, against a rival.

**Succession.** Asked whether vassals still owe the heir for what the house gave them, the creator: "it fades, but there is the loyalty to your father buff that helps. you will have to handle succession." Goodwill for places, titles, knightings and council seats becomes one mark, loyalty to the old lord, fading to nothing over 20 minutes (`SUCCESSION_T.loyaltyFade`). A seat warms its holder again once the new lord confirms it. The older grace (no faction or rising straight after a death) stays, and is worded "Slow to rise".

**Marriage and wards.** The creator: "mariage makes war impossible, unless marriage tie dies. ward can declare war, but if i have your ward, then others will think im dishonorable and have a negative opinion of me. if you attack me while i have your ward, i will have the option of killing the ward without a penalty. so you can attack the person who holds your child, but they wil then kill your child so it would be a great csot".
- Two houses joined by a marriage made in play cannot war while the couple live, whatever would force it (`people.js joined`). Friendship pacts, alliances and goodwill keep their open way out.
- A ward holds nobody off. If the child's family declares war on the keeper, the keeper may put the child to death with no mark from anyone: you get a card, a house goes by its lord's nature (hothead, raider and schemer kill; builder, merchant and turtler send the child home). A keeper who declares war on the child's family is dishonoured: every other lord −15 for an hour, the family −20 and betrayed, and the child goes home.
- A house whose child you keep does not risk it unless its lord is a hothead or a raider.
- Choices made while building, for the creator to confirm: once the claim to the crown is pressed, a house already married to you stands aside and counts as backing you (it could never be beaten), and a house standing against you will not marry into yours. A vassal whose child you keep still cannot rise (the stick as it was agreed): the ruling spoke of houses.

## The Stand at Ashford (2026-12-01)

The creator asked to “spend that, level them up” before a larger army arrives and to try making “one or both of them a lord ... or a vassal.” In this quest alone the lord, captain and wizard begin together with unspent training. Spend their honours by hand. Both companions can receive land independently under the campaign’s usual knighting rules and stay to defend Ashford.

The December 2 playtest set the lord to moderate command (3) and high prowess (4). From the opening the lord can spend three General honours and one Steward honour, the captain three honours and the wizard two spell choices. Their training reserves are separate.

## Asset selections for integration (2026-12-01)

The creator approved the reviewed Quaternius props and Anker weapons. The fitted modular Ranger and Peasant outfits were accepted on the existing Male Adventurer body and rig. The four RPG clothing trials were rejected. Their separate Warrior sword, Rogue dagger, Cleric staff and Wizard staff remain selected. The earlier exclusions cover KayKit candidates, the chicken and the proposed road textures.

The source of record for collection decisions is `assets/scout/candidates/creator-selections.json` on `codex/asset-variety`. The catalog, download hashes and fitting tool are in the same checkout. The fitted Ranger and Peasant models and the full source downloads are local there. The clothes still need seam cleanup, lighter game models and checks in motion and in crowds before they appear in play.

The authored mail hauberk is a liked preview for the existing Male Adventurer. Keep the split skirt over the knees, sleeves to the elbows, tapered shoulders, textured rings and visible leather belt. The self-contained model is `assets/scout/authored/Mail_Hauberk.glb`, and `tools/make-mail-hauberk.py` rebuilds the garment at `4126ead` on `codex/asset-variety`. The preview contains 28,416 garment triangles on the existing rig. The scouting team sampled walking and a sword slash. Check the fit across the remaining animations and measure crowd performance before choosing it for gameplay.

The full wardrobe review is on `codex/asset-variety` at `a5748ca`. It includes the 54 authored looks and a preview of equipped units using the game renderer. The three new plate studies are Almain, Burgundian and Lombard harnesses. The creator likes the new plate direction, favors open helmets and the leather-colored kettle with nasal, and declined the enclosed Gate knight. Individual outfits are still being selected.

For a rollout, use the exact standalone or equipped IDs in the creator’s exported `armory-picks.json`. The review feed at `tools/review-feed.html` stores **Keep** selections in that browser on that origin. **Liked → Save list** exports them. The preview branch includes wider roster and rendering changes, so bring each selected variant across against the current gameplay build.



### Roadside outfit issue, 2026-12-01

The creator wants unarmored levies to look like “villagers with swords and shields”. Foot and bow levies use the village palette. Experienced spearmen and swordsmen share a wardrobe because “they've just fought”. Drilled serjeants favor Red Gate and company kit, men-at-arms wear heavier field harness, and the household keeps its own visored sets.

In the roadside review, levy foot leather is half Roadwarden’s braced jack. Mail favors the Watch byrnie, then the Household billman, with a few Vanguard mantles. Plate mixes Gate knight, Field harness and fur-free Fellroad at 50/30/20. The game keeps the original unit keys. Hired companies and Norrhold have fixed outfit mixes. “Free companions should just be in plate.” Mixed northern leathers and mail describe what individual soldiers wear on screen. The campaign still tracks protection by regiment.

## Wall pricing and compact wards, 2026-12-02

Creator ruling: “ai walls should be 25% cheaper for wood and 50% cheaper for stone and stone's gold fee should be one quarter for everyone.” This explicitly authorizes the AI discount. Apply the universal gold reduction first, then the rival material discount (all goods and gold belonging to that wall material), multiplied by any castellan discount. Round purchases up to whole goods/gold using the existing purchase convention. Thus AI stone gold is one eighth of its old nominal rate before charter savings. Timber prices for the player, build time, crews, upkeep, keep upgrades, and hired masons are unchanged. Already-paid building jobs are not repriced or refunded.

The creator likes the compact outer ward: buildings inside the castle, in a town ward, and outside both walls. Additional city/town layouts are requested as previews using real AI building tallies and legal placement. Integration into live growth still requires reserving the wall route and preserving the paid plan as a town develops.

### Organic AI defences, 2026-12-02

Creator: “can we build multiple, can we connect them together, can we upgrade portions of a wall at a time, do we always include our keep ... turn this from a cool generator into a rules list the ai can follow.” Approved for implementation, followed by accelerated real campaigns and a viewer of the resulting walls.

- Preserve existing streets, buildings and paid wall geometry. An enclosure is a saved project, not a regenerated replacement when its work finishes.
- Enclose the keep before buying independent districts. Repair damage first; then protect valuable exposed buildings using attached wards, shared stretches, surrounding enclosures or separate districts. Repeat when further growth justifies it; no fixed number of wards or campaign timetable.
- Keep road and lane crossings open through real gates. Every new protected district also needs a usable gate route to the outside, even if no existing road crosses it. Nested and shared wards connect through the same gate network; native movement checks must pass and all added gates are paid for. Intersections split into actual shared nodes; reused walls are not billed twice.
- Pay for coherent additions from available stores after ordinary building reserves. Hunger/cold pause optional building; urgent houses, food and fuel keep their required materials. Existing personality differences and one active project per house remain.
- Strengthen affordable individual sections and towers rather than waiting for an entire stone circuit. Existing timber stays until its replacement is ready; charge full stone construction at the approved discount. New width must fit and preserve native movement through every existing district, including currently empty walkable ground. Skip an obstructive section and try another affordable one.
- Paid construction and exact invoices survive saves and capture. New AI owners can finish already-funded sites; player-owned live towns use their ordinary wall-building code.
- A completed circuit around the keep gives the managed AI settlement wall protection. A mixed circuit requires stone-breaking equipment only when a complete stone curtain protects the keep. A distant ward or unfinished core alone grants no enclosure bonus.

Previously approved prices remain: AI timber 25% cheaper and stone 50% cheaper, stacked multiplicatively with charters; stone gold fees one quarter for everybody. Population, housing accounting and levy policy are outside this wall-growth implementation.

## Working village yards, 2 December 2026

The creator chose Forester’s lodge, Joiner’s yard, Bank quarry, Furnace yard, Open forge, Remount yard, Cloth fair and Loading gallery. These are the village and campaign models at every upgrade. The keep should “expand out than just straight up and add heft and wealth at higher levels.” Its five levels add household wings, a stone court and a gatehouse around the original hall.

The court should look “more fortified still.” A ring of timber encloses the first two halls. The third level introduces stone curtains, and the last two enclose the residence with flanking towers and a guarded passage. These are keep model upgrades seen in every view.

The five keep levels are the Mayor’s Hall, Lord’s Seat, Count’s Castle, Duke’s Keep and King’s Palace. The last three need different plans and skylines. The count has a gabled masonry hall with a round stair tower, the duke a square battlemented donjon, and the king a formal slate-roofed palace with state apartments, pavilions and a planted court. These names describe the residence at its existing upgrade level.

## Battle selection, 2 December 2026

“Remove the thick selection border and turn the color back to gold.” After trying the borderless footprint, the creator asked for a thin border. A fine gold line traces the formation over the faint ground tint, matching the edge of its banner. The line and tint follow the terrain surface. Soldiers and scenery occlude both. Order destinations retain their outlined footprints.


## Coherent wall expansion and free AI dismantling — 2026-12-02

The creator likes organic layers but rejected cramped duplicate curtains, isolated single-building rings and inaccessible wards (Northorpe Abbey, seed 73, minutes 30 and 120). “All sections of wall have to be accessible” and free AI dismantling is approved for “rightsizing and cleanup,” without constant tearing down and rebuilding.

A funded expansion may retire the non-core curtain it makes redundant after all new construction is complete. Dismantling has no charge and no refund. The innermost keep circuit remains; surviving structures retain their exact positions, damage and paid invoices. Retirement must preserve protected ground and gate/movement access through every district, including empty pockets. Interrupted or captured work can finish its paid sites but does not inherit a stale demolition instruction. Nearby wards must join the existing curtain, and new perimeter must be justified by the buildings it protects. No new cooldown, ward-count cap or extra economic subsidy was added.

The original three campaigns remain an independent economy study. Ordinary steward towns use base mood 52, while chapel-derived mood belongs to the disabled lord-seat experiment; effective charter/cheer mood was not recorded in those runs. Investigate food, drafts, building/land limits and house-wide wall attention before changing prices again.


## Free staged settlement growth, 2 December 2026
The creator: “once they have filled their land allowance just give them more”; “they can keep expanding, but in stages. like fill up at first, then expand out”; “why are they paying for expansion? i dont do that as the player?”
An abstract holding's building allowance is a development stage, not a permanent ceiling or land purchase. Fill it before opening the next stage. Retain the existing stage increment of two building spaces and six population capacity; remove the wood/stone charge, food prerequisite and final twice-starting-room limit. Unlocking capacity gives no goods, buildings, housing or people. The shared holdings path applies to all abstract stewards. Old saves' land0 values no longer restrict growth.
Resource gatherers should follow resources, with houses and workshops filling the town before spreading out. The creator likes the current early generation. The numerical allowance must not be confused with a physical placement radius; mine reach and smelting capacity need their own checks.


## Industrial reserves and house deliveries, 2 December 2026
“fix conflicts between prod targets adn costs”; “we will need the ai to share resources between its towns.” Production targets must cover the project being saved for plus normal working stock. Iron is not limited to 20 per town regardless of its industrial size. Several smelters must be possible when demand and ore supply justify them, subject to ordinary material and staffing costs.
Internal materials use the same priced buildings, resource costs and physical carts as the existing game. Retain the sender's construction, workshop-input and hearth needs, respect wagon load/outgoing limits, and count goods only on arrival. A hungry town with no possible food donor must not block an unrelated useful delivery.

## Objective-sized local forces, 2 December 2026
The creator: “just bc ai is planning attack, does not mean they need full mobilization”; with 500 potential troops against a nearby 50-man settlement, “take like 100-150 from my northern towns, muster them at my nearest location, then send them in.” This is contextual force sizing, not a new fixed headcount cap. Investigate actual enemy strength, walls and relief; draw nearby reachable sources, count incoming help once, and leave uncommitted towns working. The current implementation is an isolated lab experiment, not adopted into this checkout.


## Demand-led lance production, 2026-12-02

Creator: "lances should only be made if they will be given to a knight or another unit who will use it. so lances shouldnt go meaningully above projected number of knights."

Keep the recommended growth and local-force package. Tie lance manufacture to feasible training orders, count stores and deliveries, and avoid a second outfit for troops whose training already consumed it. This is being tested in the isolated economy lab; the played build remains unchanged.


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

Knight follow-up: no conservation failure or training deadlock was reproduced. Local candidates, exclusion of temporary ban, equipment reserved for existing elites and the native fee/wage gates all reduce training opportunities. Late hall observations most often lacked the ban reserve plus the 450-gold minimum knight fee; these overlapping observations do not isolate causation. Market spending was higher and training spending lower. Do not undo real-kit accounting or add free training to inflate the endpoint count.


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

## Outlaw pursuit, 2026-12-03

“Keep both sides on roads.” A visible raiding party can be attacked directly on the campaign map, including on the way home with stolen goods. Both sides can use a hideout’s marked tracks.


## Campaign playtest, 3 December 2026

The creator wants a retreating army catchable by other armies while civilians and settlements are safe from it. A house’s starting settlements are its core territory. Losing another holding becomes a personal slight after a full campaign year of continuous ownership. Recovering a fresh conquest is an ordinary wartime loss.
