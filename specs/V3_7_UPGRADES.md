# Spec: upgrades for those who lead (V3-7)

Opus, 2026-11-28, for a Sonnet builder. Sources: `V2_V3_DESIGN.md` ("Decided on 2026-11-28, after the specs began": upgrades for those who lead), `V2_V3_BUILD_PLAN.md` V3-7, `specs/V2_5_CHARACTERS_IN_ARMIES.md` (the `presence` list), `specs/V2_6_DEATH_AND_SUCCESSION.md` (rule 4.2 leaves the heir's share to this spec), `specs/V2_7_YOUR_LORD.md` (skills, traits, the empty `upgrades` field), `specs/V3_2_THE_MAGE.md` (a mage raised to lord), `specs/CHARTERS.md`, and the code on `main` (`battle.js` `strike`, `kill`, `updateMorale`, `CAPTAIN_TRAITS`, `captainLevel`; `charters.js`). Not yet reviewed by the creator or a second designer.

## Why

- **The creator, 2026-11-28:** first, passive upgrades for lords and captains, "more like earlier total wars where it is buffs to units and governance, not like active abilities bc those are not actually that fun to me". Then, the same evening: "no upgrades for lords until v3 and yeah i guess it should be distinct from spells because wizard-lords should be possible. i think probably as a tree." And "like in tw warhammer" for the shape.
- **What the shape takes from each:**
  - From Total War: Warhammer, a tree a lord climbs by levels, a branch for each kind of men and one for the campaign map.
  - From the earlier Total Wars, that everything in it is passive: a bonus to the men led and the land governed, never a button.
- **For lords and captains, the houses' included, by the same rules** (`HOW_WE_BUILD.md` section 8). A house's captain earns and takes honours exactly as yours does.
- **The creator fears bloat** (`HOW_WE_DECIDE.md` section 1), and a realm late in the game has about thirty people who lead. So, as the build plan says, the default comes first and the single case second:
  - every person climbs a default path by his own leaning, with no stop and no prompt;
  - the game must play well if the screen is never opened;
  - one screen at most, reached from the person.
- **What already exists, so an honour must not repeat it:**
  - **Charters** (`charters.js`): more men a place and longer service (marcher); wagons and haul speed (roads); cheaper walls (castellan); cheaper drill and pay (tourney); markets and hire (merchant); no hideouts, mood and newcomers (warden); house opinion and vassals' men (kingmaker); army cap and cheaper engines (iron duke); seat buildings and homes (builder of cities).
  - **A lord's four skills** (V2-7): command (a lord's steadying, auto-resolve power); stewardship (mood and taxes where he is); diplomacy (everyone's opinion of him); prowess (his fate when beaten, his health, duels, jousts).
  - **A captain's presence** (V2-5): hit chance, morale ceiling, and less morale lost per man killed, by his level.
  - **Captains' traits** (`CAPTAIN_TRAITS`): arrows' sting on his regiment (steady), its morale ceiling (stubborn, skittish), its charge (reckless), its hit chance (killer).
  - **The great works** (V3-4): crafting speed (the Observatory), spies (the Conclave), mood (the Cathedral).

  The bloat test below checks every honour against these, one by one.

**The goal: everyone who leads earns a few honours over a campaign, each a passive bonus to the men he leads or the place he holds that shows as a number on a card you already read; they pick themselves by each person's nature, so the game plays well if you never look, and when you do look, one screen lets you shape a captain into the man you need.**

## The rules

All numbers are in `HONOUR_T` and `HONOURS`, in a new file `src/world/honours.js`. The player-facing word is **honours**. The code keeps V2-7's field name: a person's honours are the keys in `p.upgrades`, in the order taken.

### 1. Who earns honours, and how many

1. **`standing(w, p)`**, one function, from 1 to 5:
   - **a lord with a sheet** (V2-7: yours, every house's, a lord by succession): `1 + floor(sum of his four skill levels / HONOUR_T.perSkills)`, at most 5. With `perSkills` 3, the sum 3 gives standing 2, 6 gives 3, 9 gives 4, and 12 gives 5;
   - **a vassal** (knighted captains, kin given a place, a mage raised to lord): the larger of his captain level, if he has one, and `v.title + 1` (V2-5's rule 4: Sir 1, Baron 2, Count 3, Duke 4);
   - **a captain** (yours, a house's, the outlaw king's, the north's jarls): his level, `captainLevel(xp)` (`battle.js` 245), at most 5;
   - **anyone else** (kin with no place, plain mages, sellswords' captains): 1;
   - **a child, even a child lord** (V2-6): 1, whatever his sheet says. **A child's tree waits until he is grown:** he takes no honour as a child, since a child lord never takes the field (V2-6 rule 4.4). On the tick he is grown, his standing is worked out by the lines above, and he takes everything he is owed at once, by his path (rule 12).
2. **`owed(w, p) = min(HONOUR_T.most, standing − 1)`**: at most `HONOUR_T.most` (4) in a life. A captain earns his first at level 2 and his fourth at level 5. A lord earns his first when his skills add up to 3.
   - A house's lord starts with what his sheet gives: Varn's Edric, command 3, starts with one.
   - Your lord starts with none (stewardship 2), and earns his first about minute 40 (V2-7's bar has stewardship 3 by then).
   - A busy captain earns about one honour per great battle won (`captainReport`: about 190 xp for a win that kills 300).
3. **Plain mages have no honours.** Their spells are their tree (V3-5). A mage raised to lord is a vassal, and earns honours as one (rule 1), beside his spells (section 6).
4. **King Askar of Norrhold** (V3-6) has standing 5 and the `hold` path: Stout gates, Oil and pitch, To the last and Full granary, all four taken when the homeland opens. They work at the Winter Throne, where he waits (rule 6). **The north's jarls** are captains and earn by their level, like anyone. A jarl's level is set by his jarldom's row of V3-6's table, and his honours follow from it by rule 1 and no other way. **Cleared by the creator on 2026-11-28** ("north king and mages get upgrades thats fine"; `HOW_WE_BUILD.md` section 8, item 3): do not take this out as a help for the AI. It is fixed by the table and never sized to the player.

### 2. Two trees, seven branches, three tiers

5. **The Field** works while the person rides with a host (V2-5 `a.riders`). Each of its honours is one entry in his `presence(w, p)` list (V2-5 rule 4), with reach `'army'` and a new field `only`, the kinds of regiment it reaches:
   - `foot`: foot that fight hand to hand (`!mounted && !range && !engine && !lone`);
   - `brace`: foot that brace (`T.braces`);
   - `bows`: men who shoot (`T.range && !lone && !engine`);
   - `horse`: men who are mounted (`T.mounted && !lone`);
   - `engine`: siege engines.

   No honour reaches a mage, a giant or a mounted mage (`lone`). V2-5's `presence` reader gains one test: an entry with `only` reaches a regiment only of those kinds.
6. **The Hall** works at the place where the person is, while he is not riding with a host and not held (V2-5 `hold`):
   - **your lord:** `lordAt()`;
   - **a house's lord:** his seat while he is at court (V2-7 rule 7);
   - **a vassal:** every place he holds;
   - **a captain:** the place whose garrison he waits in (V2-5 `p.riders`);
   - **a jarl:** his jarldom;
   - **King Askar:** the Winter Throne.

   Each of its honours is an entry in the place's reckoning: `hallOf(w, p)` returns `[{ key, n, by: pid }]`, read where each number is worked out (rule 9).
7. **Same key, best counts** (V2-5's rule). Two captains with Shield-wall in one host give its 10% once, not twice. Two people at one place with Stout gates give it once. Different honours add.
8. **The tree** (21 honours). Tier 2 needs tier 1 of the same branch; tier 3 needs tier 2. Anyone may take from both trees.

**The Field**

| Branch | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| **Foot** | **Shield-wall:** blows from the front on his `foot` do ×0.9 | **Set for horse:** a charge into his braced `brace` foot hurts each rider 8, not 4, and their `vsMounted` is +0.1 | **Stand fast:** his `foot` do not begin to lose heart from their losses until a third of their men are left, not half |
| **Bows** | **Loose together:** his `bows` reload ×0.85 | **Long shafts:** his `bows` reach ×1.1 | **Galling fire:** an arrow, bolt or javelin from his `bows` that strikes costs the regiment it strikes ×1.5 morale (0.375, not 0.25) |
| **Horse** | **Knee to knee:** his `horse`'s charge strikes harder: the charge's gain over a plain blow ×1.25 | **Ride them down:** his `horse` strike routing men at +0.5, not +0.35 | **Thunder of hooves:** a charging blow from his `horse` shakes the regiment struck ×1.5 (1.2 morale, not 0.8) |
| **March** | **Forced march:** his host marches ×1.1 on the map | **Lean rations:** his host eats ×0.8 outside its own lands | **Siege-master:** his host's `engine`s reload ×0.8, and a place his host blockades eats its stores ×1.25 as fast |

**The Hall**

| Branch | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| **Stores** | **Full granary:** farms and fishers there yield ×1.15 food | **Laid up for siege:** a siege of the place lasts ×1.5 as long (its `siegeFood`) | **Feeds the host:** an army of his side that fills its carts there carries ×1.33 (13 minutes, not 10) |
| **Walls** | **Stout gates:** its gates have ×1.5 hit points | **Oil and pitch:** its gates and towers pour oil every 12 s, not 20 | **To the last:** its garrison's morale ceiling is +10 while on its own walls, and its defence in a settled fight ×1.1 |
| **Muster** | **Drillmaster:** drilling men there (barracks and knights' hall) takes ×0.75 as long | **Physicians:** the wounded of any army of his side resting there are back on their feet twice as fast | **Blooded at home:** men called up there (the levy, the ban, the arrière-ban) come Blooded (xp 1) |

9. **Where each is read.** One line of code each, through `honour(w, who, key)`, which returns the best `n` of that key reaching that regiment, army or place (or the neutral value when none does):
   - Shield-wall: `strike`, the damage line, when the struck man's regiment is reached and the blow is from the front (`flank === 0`).
   - Set for horse: `strike`, the `braced` branch (`this.hurt(s, 4)` becomes the honour's 8) and the `vsMounted` line.
   - Stand fast: `updateMorale`, the line `r.alive < r.initial * 0.5`.
   - Loose together and Long shafts: `updateArchers` (reload, and `T.range` where the bow's reach is read).
   - Galling fire: where an arrow's morale cost is taken (`battle.js` ~3187, the `0.25`, or `0.12` under a steady captain, both ×1.5).
   - Knee to knee, Ride them down, Thunder of hooves: `strike`'s charge branch, its `if (tr.routing) chance += 0.35`, and `tr.morale -= 0.8 …`.
   - Forced march: `armyStep` (`march.js`), for an army with a rider who has it.
   - Lean rations: `eatRate` (`supply.js`), outside its own lands.
   - Siege-master: `updateEngine`'s `E.reload` for `engine` regiments; and the blockade's stores clock (`world.js`, where `siegeFood` falls for a besieged place).
   - Full granary: the village's food yield (`economy.js`, where a farm and a fisher make food), for your places; `runEconomy`'s food for a house's.
   - Laid up for siege: where a besieged place's `siegeFood` is set (`world.js` ~1099).
   - Feeds the host: `provision` and the cart refill (`supply.js`), when the army fills at that place.
   - Stout gates: where a place's walls are laid for a battle (`walls.js`), `gateHp × n`.
   - Oil and pitch: `pourOil`, `p.oilAt = this.time + 20`.
   - To the last: `updateMorale`'s `top`, for regiments posted on their own walls; and `World.defenceBonus(p)`.
   - Drillmaster: the drill's time at a barracks and knights' hall (`economy.js` `DRILLED`).
   - Physicians: `heal` (`supply.js` `REST`) for an army resting at that place.
   - Blooded at home: the levy and ban paths that make new soldiers from a place's people (`muster.js`, `arriere.js`, `ban.js`): their units start at `xp: 1`.

   Search each function for its second code path before saying it is covered (`HOW_WE_DECIDE.md` section 4). List what you found in the report.
10. **In fights settled by numbers.** A Field honour counts there through one factor, `honourPower(w, armies)`, beside V2-7's `ledBy`, used in `World.resolve`'s callers and in `autoOdds` alike. For each honour in effect, the share of the side's power in the kinds it reaches is multiplied by `HONOUR_T.auto[tier]` (0.03, 0.04 and 0.05), then summed; March honours count 0. The Walls honours count in `defenceBonus(p)` through `hallDefence(w, p)`, at the same rates. So a house's honours matter in the fights you never watch, and the odds you are shown are the odds that are rolled.

### 3. Picking: by nature, ahead of time, never stopping the game

11. **A person's path** is four honours in order, from `HONOUR_PATHS`, chosen by `pathOf(w, p)`:
    - **your lord:** by his `bent` (V2-7): command → `foot`, stewardship → `stores`, diplomacy → `muster`, prowess → `horse`;
    - **anyone with a leaning** (V2-6: a house's family, a jarl): raider → `horse`, hothead → `horse`, turtler → `hold`, builder → `stores`, merchant → `march`, schemer → `bows`;
    - **a vassal** with no leaning, by temper (`vassals.js` `TEMPERS`): loyal → `hold`, proud → `horse`, ambitious → `march`, content → `stores`;
    - **a captain,** by his first trait: reckless → `horse`, steady → `bows`, stubborn → `foot`, killer → `foot`, skittish → `march`; with no trait, `foot`;
    - King Askar: `hold` (rule 4).

    | Path | Its four, in order |
    |---|---|
    | `foot` | Shield-wall, Set for horse, Stand fast, Forced march |
    | `bows` | Loose together, Long shafts, Galling fire, Shield-wall |
    | `horse` | Knee to knee, Ride them down, Thunder of hooves, Forced march |
    | `march` | Forced march, Lean rations, Siege-master, Shield-wall |
    | `hold` | Stout gates, Oil and pitch, To the last, Full granary |
    | `stores` | Full granary, Laid up for siege, Feeds the host, Physicians |
    | `muster` | Drillmaster, Physicians, Blooded at home, Stout gates |

12. **Taking one.** `tickHonours(w)`, in the world's 5-second tick: for every living person, of every side, with `owed > p.upgrades.length`, take one honour now:
    - his `p.honourNext` if it is open (set by hand, rule 14);
    - else the first open honour on his path (`p.honourPath`, or `pathOf`);
    - else the first open honour in a branch he has begun;
    - else the first tier-1 honour of his path's tree, in table order.

    Nothing is rolled; nothing calls `w.rand()`. No game pause, no card, no Needs you line.
13. **What is said:**
    - **yours:** one log line at priority 2: "Captain Aldric Hale has earned an honour: Shield-wall (your foot take a tenth less from blows in front while he rides)." Your lord's honours also go in the chronicle;
    - **a house's lord,** if you know the house: one log line at priority 2;
    - **anyone else:** nothing.
14. **Choosing by hand is choosing ahead.** On the Honours sheet (section 4) the player may:
    - set a person's path (one select);
    - click any open honour to make it his next: "Next: Set for horse". Click it again to clear it.

    There is no unpicking and no respec: an honour taken is for life.
15. **Houses choose by the same rules** and never set `honourNext`: their people climb their paths.

### 4. The one screen

16. **The Honours sheet**, one panel (`src/honoursheet.js`), opened from the person:
    - his row on the Realm screen's People tab (V2-3);
    - the Your lord box (V2-7 rule 10), which gains one line: "Honours 1 of 4: Full granary ▸";
    - a rider's line in the host card's hover (V2-5), by clicking the name;
    - a jarl's or house lord's card. For anyone not yours it is read-only.
17. **What it shows:**

    ```
    [face] Captain Aldric Hale · level 3 · Honours 2 of 4 · the next at level 4
           Path: [The foot ▾]   Next: Stand fast
    THE FIELD (while he rides)                         THE HALL (where he is)
      Foot         Bows          Horse        March      Stores       Walls        Muster
    [Shield-wall] [Loose…]     [Knee…]      [Forced…]  [Full gr…]  [Stout…]    [Drill…]
    [Set for h.]  [Long…]      [Ride…]      [Lean…]    [Laid up…]  [Oil…]      [Physic…]
    [Stand fast]  [Galling…]   [Thunder…]   [Siege-m.] [Feeds…]    [To the…]   [Blooded…]
    ```

    - Each tile shows a name and one line in numbers ("Foot: blows from the front −10%"). Its hover gives where it shows: "on the host card's hover, and in the losses of your foot".
    - States: taken (filled, his colour); next (gold outline); open; locked (grey; the hover says "Needs Shield-wall").
    - Under the tiles, one line: "Field honours work while he rides with a host; Hall honours where he is, when he is not riding."
    - Nothing else: no button but the select and the tiles.

### 5. Where honours show in play (no new number to learn)

18. **On the host card,** V2-5's riders hover gains one line for each Field honour in effect, after the presence lines: "Shield-wall (Captain Hale): your foot −10% from blows in front". The march time and the food lines already shown move with Forced march and Lean rations, and their hovers say why: "about 6 min (Forced march, Captain Hale)".
19. **On the Muster sheet,** each rider's row (V2-5 rule 2.3) ends with his honours in short words: "· honours: Shield-wall, Set for horse".
20. **On a place card,** one line names who brings Hall honours there: "Here: Sir Odo (Stout gates, Laid up for siege)". The numbers they change already show and say why in their hover:
    - the besieged line: "its stores last about 18 min (Laid up for siege)";
    - the walls line, with the gate's strength;
    - the village's food;
    - the barracks' drill time;
    - the army card's wounded.
21. **In battle,** nothing new is drawn. The men fight as the honours say.

### 6. A lord who is also a mage

22. **Spells and honours never touch each other.** No honour reaches a mage's regiment or changes a spell, mana or cooldown (rule 5's `only` leaves out every `lone` regiment). No spell reads an honour.
23. **Where each shows,** so they are not confused:

    | | Spells (V3-3, V3-5) | Honours (this spec) |
    |---|---|---|
    | In battle | The spell bar, his card's mana and state line | Nothing on his card: his men fight better |
    | Before battle | His Muster row's list after "mage, level 4 ·" | His Muster row's list after "· honours:" |
    | His sheet | V3-5's spell sheet ("Spells…") | The Honours sheet ("Honours…") |
    | Grows by | Mage levels, and casting a spell enough | Standing (rule 1) |

    His People row has both buttons, side by side, with those two words. The Honours sheet's last line for a mage reads: "Her spells are on her spell sheet. Honours never change a spell."

### 7. What an heir inherits

24. **Honours are the person's, and die with him,** as V2-6 rule 4.2 says of skills and traits:
    - **The heir** has his own honours, by his own standing. His sheet already holds V2-6's taught quarter of his father's skill gains, so a lord's heir often owes one honour on the day he succeeds, and takes it at once by his own path.
    - **A child heir** has standing 1 and no honours until he is grown (rule 1). His seat has no Hall honours until then, and the place card's line is empty.
    - **An heir who already led** (a captain or vassal who becomes lord) keeps what he had. His standing is now the larger of his old one and his new sheet's.
    - **Nothing of the father's honours carries:** not to the heir, the house or the place. The Hall honours at a dead lord's seat stop that day, and the place card's line says who is there now.
    - This is the same rule for you and for the houses. Removing a captain who held a frontier fort with To the last is a strategic act: his successor at the fort starts bare.

### 8. Saves

25. `p.upgrades` exists on every lord and captain since V2-7 (always empty there). This spec adds `p.honourPath` (null, or a path key) and `p.honourNext` (null, or an honour key), both saved. One save version more:
    - every person gets `upgrades ?? []`, `honourPath: null` and `honourNext: null`;
    - on the first tick after loading, `tickHonours` gives every person what he is owed by his path, so a V2 save loads with everyone's honours already taken.

## What the player sees (all of it)

- The Honours sheet (section 4), from the People tab, the Your lord box, a host card's rider, and house and jarl cards.
- One line in the Your lord box: "Honours 1 of 4: Full granary ▸".
- The host card's hover lines and the "why" in its march and food hovers (rule 18).
- The Muster row's "· honours: …" (rule 19).
- The place card's "Here: … (…)" line and its "why" hovers (rule 20).
- Log lines, once each (rule 13).

## The bloat test

| New thing | Could it be a line on something that exists? |
|---|---|
| Honours | Each is a number on a card that exists, with its reason in the hover. None has a button. |
| The Honours sheet | The one new screen, opened from a person. Never needed: the paths pick. |
| The path and "next" | One select and one click on that screen. |
| A host card's honour lines | Hover only, beside V2-5's presence lines. |
| The place card's "Here:" line | One line, only where someone brings a Hall honour. |

**No repeats,** checked one by one:
- **Against the charters.** Drillmaster cuts drill time, where the lord of the tourney cuts its fees and pay. Siege-master quickens engines' reload, where the iron duke cuts their cost and raises the cap. Stout gates and Oil and pitch strengthen walls already built, where the castellan makes them cheaper. Feeds the host and Lean rations are food, where the steward of the roads gives wagons. Nothing gives men a place (marcher), mood or newcomers (warden), house opinion or vassals' men (kingmaker), or seat buildings (builder of cities).
- **Against the lord's skills.** No honour touches mood, taxes, opinion, a lord's own steadying, his fate when beaten, his health, duels or jousts.
- **Against a captain's presence and traits.** No honour touches hit chance, the morale ceiling in the field, or morale lost per man killed. "To the last" raises the morale ceiling only for men on their own walls, which no presence or trait reaches. Galling fire is the arrows' sting on the enemy; "steady under arrows" is the sting on his own. Knee to knee is every horse regiment's charge, where "reckless" is his own regiment's; the two multiply. Shield-wall is damage taken, which nothing else touches.
- **Against the great works.** Full granary is food, not crafting.

**Would the player notice each?** Every honour changes a number on a card or a fight's losses. The Done means measures each Field honour in its own bench fight, with a bar of a tenth. One that misses is raised to meet it, or cut by the creator. The creator's rule: an upgrade the player would not notice is cut.

## Rules that stay

- **V2-5's presence list and its rules** (same key best, different keys add; command and blood as they are). Honours are more entries in it; nothing in it changes but the `only` test.
- **V2-7's skills and traits, and its rule that level 0 is V1's game.** A person with no honours plays exactly as in V2 (check 7).
- **The charters,** their table and their cards.
- **Spells** (V3-3, V3-5): untouched by honours.
- **No active ability** for any lord or captain. Honours have no button.
- **No help for the AI:** houses, outlaws and the north earn and take honours by these rules and no other.

## Numbers (`HONOUR_T`, `HONOURS` and `HONOUR_PATHS`, exported from `src/world/honours.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `most` | 4 | Honours in a life |
| `perSkills` | 3 | A lord's standing: 1 + his four skill levels' sum ÷ this |
| `auto` | 0.03, 0.04, 0.05 | Tiers 1 to 3: a Field or Walls honour's share in a settled fight, on the power it reaches |
| `HONOURS` | the tables in rule 8 | Each honour: `key`, `tree`, `branch`, `tier`, `name`, `line`, `only` (Field), and its number `n` |
| `HONOUR_PATHS` | the table in rule 11 | Seven paths of four |

Each honour's number lives on its row as `n`: Shield-wall 0.9; Set for horse 8 and 0.1; Stand fast 1/3; Loose together 0.85; Long shafts 1.1; Galling fire 1.5; Knee to knee 1.25; Ride them down 0.5; Thunder of hooves 1.5; Forced march 1.1; Lean rations 0.8; Siege-master 0.8 and 1.25; Full granary 1.15; Laid up for siege 1.5; Feeds the host 1.33; Stout gates 1.5; Oil and pitch 12; To the last 10 and 1.1; Drillmaster 0.75; Physicians 2; Blooded at home 1.

**The bar** (set before measuring), on 10 passive seeds to 120 minutes (`tools/housesim/` or a passive campaign) and the creator's save when one is to hand:
- your lord's first honour by about minute 40;
- a captain who rides in most of his house's battles has two by minute 60;
- nobody has four before minute 90;
- every house's lord has at least one by minute 60.

Tune `perSkills` and V2-7's points only through this bar; change no honour for it.

## Checks (an "Honours" group in `src/checks.js`)

1. Every person's `upgrades` holds only keys of `HONOURS`, no key twice, no more than `owed`, and each honour's tier before it in its branch is taken earlier in the list.
2. Nobody of any side sits for more than one tick owing an honour.
3. Same key, best counts: on a throwaway battle, two captains with Shield-wall in one host give blows ×0.9, not ×0.81.
4. A Field honour reaches only its kinds, and never a `lone` regiment (mage, mounted mage, giant).
5. A Hall honour works only at the places rule 6 names, and never while its holder rides or is held.
6. `resolve` and `autoOdds` use the same `honourPower` and `hallDefence` (compute both on one fight).
7. **Honours at nothing are V2's numbers:** with every person's `upgrades` empty, V2-5's bench fixture (`tools/fixtures/bench-riders-v1.json`) gives the same numbers, and `autoOdds` is the same as before this spec.
8. Every house person's honours equal what `pathOf` would take in order; `w.rand()`'s stream is the same before and after `tickHonours` runs.
9. A dead or held person's honours reach nothing. A child holds no honour, and on the tick he is grown he holds all he is owed.
10. A save and reload gives back every `upgrades`, `honourPath` and `honourNext`. A V2 save loads, and after one tick everyone holds what they are owed.

## Done means

- **The notice bar, measured.** In `tools/fieldbench.html` (V2-5's rider option), one fight for each Field honour, built to show it (spears braced against a charge for Set for horse; bows against foot for Galling fire; and so on), 6 seeds with and without the honour. Each must move its fight's measured number by at least a tenth: the losses of the kinds it reaches, the losses it inflicts, or the time to the first rout. Report every one. One that misses is raised until it meets the bar, or listed for the creator to cut.
- **The Hall honours, seen.** On the Count test world, put a captain who has Laid up for siege, Stout gates and Physicians in a place's garrison (by console, said so). See:
  - the besieged line's minutes;
  - the walls line's gate;
  - an army's wounded healing there;
  - the place card's "Here:" line.
- **Played by hand,** in your own clone on your own port:
  - the Honours sheet from each of its four doors;
  - a path changed and a "next" set, then the honour taken at the next level;
  - the host card's hover lines;
  - the Muster row's words;
  - a mage raised to lord, with both her sheets and the Muster row showing spells and honours apart;
  - an heir succeeding (by V2-6's console path, said so) and taking his own first honour at once.

  Screenshots of each.
- **The measured run** against the bar, with a table: the minute each person of each house took each honour, by seed.
- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; V2-5's Riders and V2-7's Your lord groups still pass.
- `DESIGN_NOTES.md`: "Honours": standing, the two trees, paths, where each is read, the notice bar's results, and what an heir inherits.
- The report says what was played by hand, what was set up by script, and what was not seen.

## Build order

Build the batch, then check the batch, then revise (`HOW_WE_BUILD.md` section 9). Commit and push after each step (`git pull --rebase origin main` first). Do not load the game, run `checks()` or play between steps. No mid-way check: every step stands on V2-5's list and V2-7's sheet, already checked.

Needs V2-5 and V2-7 built; V3-2 for section 6 (build that part last if it is not).

1. **The honours and who has them.** `honours.js`: `HONOUR_T`, `HONOURS`, `HONOUR_PATHS`, `standing`, `owed`, `pathOf`, `tickHonours`, `honour(w, who, key)`, `hallOf`; the save version; the log and chronicle lines.
2. **Every effect where it is read.** The Field honours in `battle.js`, `march.js`, `supply.js` and the siege clock, through V2-5's `presence` with `only`; the Hall honours in `economy.js`, `walls.js`, `supply.js`, `world.js` and the levy paths; `honourPower` and `hallDefence` in settled fights. Search for second code paths as you go.
3. **What the player sees.** The Honours sheet and its four doors; the host card, Muster row and place card lines and hovers; section 6's split for mage lords; checks 1 to 10 written.
4. **The checking pass, once, then revise.** Everything in Done means. Revise what it found and re-check only what changed. `DESIGN_NOTES.md` and the report.

## Art

Seven small branch icons for the sheet's column heads (foot, bows, horse, march, stores, walls, muster). The game's `ico()` set has most of them already (`spears`, `bow`, `horse`, `caravan`, `granary`, `keep`, `barracks`); use those, and brief only what is missing. No portraits are new.

## What this spec assumes of the other specs

- **V2-5:** `presence(w, p)` returns `[{ key, name, n, reach }]`, read by key, best of a key counting; `a.riders`; `p.riders` for a place's waiting people; `hold`; the bench fixture.
- **V2-6:** `succeed` is the one death path, and an heir's sheet carries the taught quarter.
- **V2-7:** `skills`, `bent`, `levelOf`, `upgrades: []` on every lord and captain; `lordAt()`; at court; the Your lord box.
- **V3-2:** a mage raised to lord is a vassal with `p.magic` kept; mages are `lone` regiments.
- **V3-5:** a spell sheet reached from the person ("Spells…"), which this spec only stands beside.
- **V3-6:** jarls are captains with a `leaning`; King Askar is a lord person with no sheet.

## For the creator

1. **Two trees, 21 honours, at most four a person.** The Field (foot, bows, horse, the march) works while he rides; the Hall (stores, walls, the muster) where he stays. Anyone may take from both. **Recommended: as written.** Four picks in a life is few enough that each one is a choice about what this man is for.
2. **The word "honours".** **Recommended: yes.** "Skills" is taken by your lord's four, and "perks" is not this game's voice.
3. **You choose ahead, the game never stops.** Each person climbs his own path, and you may set his next honour at any time; nothing waits for you. **Recommended: yes.** With thirty people a pause would be a nag.
4. **An heir inherits no honours,** only his own (and his sheet's taught quarter of skills, which often brings one at once). **Recommended: yes.** It keeps a death a real loss, and the same for the houses.
5. **A captain waiting in a garrison gives it his Hall honours.** So a captain can be a fort's warden instead of riding. **Recommended: yes.** It is the real choice between the man who rides and the man who holds.
6. **Plain mages earn no honours;** their spells are their tree. **Recommended: yes.**

## Where the spec is silent

Choose the simplest thing that keeps the goal, and list every such choice in the report. Choices already made here, for the reviewer:

- Standing is capped at 5, so honours stop at four even when a captain passes level 5.
- A vassal's Hall honours reach every place he holds, not only his first.
- Honours are taken in the world's 5-second tick, so one may come up to 5 s after a level.
- The outlaw king and a sellsword company's captain: the king earns by level like any captain; companies' captains are people (V2-1) of standing 1 and earn none.
- No honour can be lost, swapped or bought.
- The north's jarls earn honours by these rules from their table level (V3-6), and King Askar has his four by rule 4, both cleared by the creator on 2026-11-28.
