# Spec: your lord (V2-7)

Opus, 2026-11-28, for a Sonnet builder. Source: `V2_V3_DESIGN.md` (V2 section 2, "Your lord"; "More decisions": "You make your lord at the start, very lightly: a name, a look, one starting leaning. One small screen"), `V2_V3_BUILD_PLAN.md` V2-7. Reviewed by a second designer on 2026-11-28 (`v2-critique`, rewrites R6, R7, R9, R11, R15 taken here); not yet reviewed by the creator.

**Built last of all V2:** after V2-5, V2-6 and V2-3, which it reads (V2-5's `presence`, `fates` and riders; V2-6's `succeed`, `leaning` and lord fate column; V2-3's opinion rows). Do not start it before all three are on `main`.

**Needs built first:** V2-1 (`specs/V2_1_CHARACTERS.md`: your lord is a person in `w.people`, `FACTIONS[0].lordPid`, `lordOf(w, h)`, `setHouseLord`), V2-2 (`specs/V2_2_FAMILIES.md`: `PEOPLE_T`, the names table, `roll(w, pid, k)`, ages, `faceOf` taking a person). What it assumes of V2-3 to V2-6 is listed at the end ("What this spec assumes of V2-3 to V2-6"). V2-4 may or may not be built; the parts that name it are skipped if not, and said so.

## Why

- The creator: character "adds depth to the game, especially later in the game as you manage vassals … like in Bannerlord / Warband where that matters more"; the realm stays the weight; "I should be able to manage relationships without feeling like I am doing a mini game of moving my lord around constantly."
- The design: "A light sheet, not an RPG. Four skills that grow by doing: command, stewardship, diplomacy and prowess. No equipment, no inventory, no perk trees"; traits "earned from what happens, as captains already earn them: 'Wounded at Rookdale', 'Breaker of the league', 'Oathbreaker'. Other characters react to them"; "your lord is always in one place, and being there helps: the town he is in runs better, the army he rides with fights better, the people there warm to him."
- What the game has today (read on `main`, 2026-11-28):
  - **Where he is:** `World.lordAt()` (`world.js`): with the army he rides with if it waits at one of your places, at your seat if he rides with none, nowhere on the road or as a captive. You set it with "Ride with this army" / "Ride home" (`ride` in `world/captains.js`, the `ride` button in `campaign.js`). There is no way to stay at a village other than the seat without an army.
  - **What being there does now:** at a village, `LORD_HERE = 8` mood, "the lord is here" (`world.js`, the town's `moodHooks`). With an army, in a fought battle, `battle.js` `lordBonus(r)`: 1 for his whole army, 2 within 60 m of him, worth +1% to hit and +4 morale per point (`strike` and `updateMorale` in `battle.js`). In **auto-resolve he counts for nothing** (`World.resolve` reads only `power(units)`). In a duel he is level 3 (`duelLevel`). At a tournament your odds are 0.45 (`events.js`, the joust). He has 70 hit points in battle and is wounded below 35 (`lordReport`).
  - **Who he is:** nobody. `FACTIONS[0].lord` is `'You'`; `lordName(w, 0)` is "The Lord of Ashford"; the portrait is always `player.png`. V2-1 makes him a person named `'You'` and says V2-7 decides his name and sex.
  - **Captains already grow by doing** (`battle.js` `captainReport`: xp, `captainLevel`, `CAPTAIN_TRAITS` earned from how the regiment fared, a memory). The lord's sheet is the same idea in four directions.
  - **Charters** (`world/charters.js`, `specs/CHARTERS.md`) are the realm's chosen ways of ruling, one a rank. The council (`vassals.js` `SEATS`) gives taxes, vassals' men and houses' opinion. Neither is about the man himself. This sheet must not repeat either (see "The bloat test").

**The goal: your lord is a man (or a woman) with a name, a face and four skills earned by what he has done, and where he is (at your seat, or with the host he rides with) is a little better for it, while nothing ever requires him to be anywhere and nothing asks you to move him about.**

## The rules

All numbers are in `LORD_T` (below). New code goes in `src/world/lordsheet.js` unless a rule names another file. **Level 0 of every skill is exactly today's game:** every effect below is added on top of V1's numbers and is zero at level 0, so a lord who has done nothing plays as V1 does.

### 1. The sheet on the person

Every person who is or becomes a house's lord, yours included, has these fields (added to the V2-1 person; other people do not get them until they become a lord):

| Field | Meaning |
|---|---|
| `skills` | `{ command, stewardship, diplomacy, prowess }`: **points**, whole numbers, never falling. |
| `bent` | One of the four skill keys: what he started good at (the design's "one starting leaning"). Never changes. Called `bent`, not `leaning`, because V2-6 gives every person of a great family a `leaning` that is a house's temper (raider, builder …). |
| `look` | The portrait key his face uses (rule 6), or `null` for V2-2's family picture. |
| `traits` | V2-1's `traits` list (captains' battle traits stay there); lords' traits (rule 4) are added to the **same list**, with keys from `LORD_TRAITS`. |
| `tally` | Counters the traits need: `{ storms, peace: [house indexes] }`. |
| `upgrades` | `[]`, always empty in V2, on every lord **and every captain**. It is where V3's chosen upgrades will be kept (see "Rules that stay"), so V3 needs no save break. Saved, never read in V2. |

- `levelOf(points)`: the highest level whose `LORD_T.levels[level]` is ≤ points. Levels run 0 to 5; `LORD_T.levels` is `[0, 3, 8, 15, 25, 40]`. Points keep counting past 40; the level stays 5 (the cap).
- `skill(w, side, key)`: the level of `key` of side `side`'s lord, or 0 if the side has no lord person, the lord is a captive, or he has no `skills` (an old record). Every formula below asks this one function, never the points.
- `addSkill(w, person, key, n, why)`: adds `n` points (rule 3 says when), and if the level rose: for your lord, a log line and a chronicle line (rule 9); for a house's lord whose house you know, a log line at priority 2. The only way points change.
- Words for levels, used everywhere: 0 untried, 1 fair, 2 good, 3 skilled, 4 renowned, 5 great (`LORD_T.words`).

### 2. Starting sheets: the same rule for everyone

`startSheet(w, person, bent)` gives a new lord his sheet: every skill 0 points except `bent`, which starts at `LORD_T.levels[LORD_T.startLean]` points (level 2), or `LORD_T.levels[LORD_T.startLean + 1]` (level 3) if the person is aged `LORD_T.seasoned` (40) or more (V2-2's `age`). Nothing is rolled except a house lord's leaning (below), and that roll uses V2-2's `roll(w, pid, k)`, never `w.rand()`.

- **Your lord:** from the lord creator (rule 5). He is 30 (V2-2), so his bent starts at level 2.
- **A house's lord** at the start of a campaign (after V2-2's `rollFamilies`): bent by the lord's V2-6 `leaning` (his temper; before V2-6, the house's `H.trait`), `LORD_T.bentByLeaning`: raider → command, hothead → prowess, merchant → stewardship, builder → stewardship, turtler → command, schemer → diplomacy. Varn's Edric (40) starts with command at 3; Dunmore's Ewan (22) with prowess at 2.
- **A new lord by succession** (V2-6's heir, V2-2's `heirOf`, `lordFell`, a death from age): if the heir has no `skills` yet, `startSheet` with the bent of his own V2-6 `leaning` (`bentByLeaning`). **Your house has no leaning** (V2-6 as amended by the review's R9: `FACTIONS[0].trait` stays `'player'` and your kin get no `leaning`), so **an heir of yours takes the dead lord's `bent` as their own**. If he already has a sheet (a lord's heir who was lord before, which cannot happen in V2, or V2-6 gave heirs sheets), he keeps it. **What the heir inherits is V2-6's rule** (`specs/V2_6_DEATH_AND_SUCCESSION.md` rule 4.2: his own sheet plus `taught`, a quarter, of what the dead lord had gained above his start in each skill, rounded down; no traits carry). `startSheet` runs first, then V2-6's share is added through `addSkill` with the why "raised at his side". Your heir follows the same rule.
- Norrhold's king and the outlaw king get no sheet in V2 (V3 gives the north its own).

### 3. Skills grow by doing

The four skills, what grows each, what each changes and where it shows. Only these events give points. Each is written once in `lordsheet.js` and called from the place named.

**Command: the host he rides with.**
- **Grows:** each battle in which the lord rides with one of the armies (`a.lord === side` on an army in the fight): `LORD_T.cmd.battle` (1), plus `LORD_T.cmd.won` (1) if his side won, plus `LORD_T.cmd.storm` (1) if the fight took a place. Fought battles: in `afterBattle` (`world/captains.js`), for each side whose army has a lord. Auto-resolved fights: one helper, `foughtWith(w, armies, won, took)`, called from `World.settle` (your auto-resolved fights) and from **every** other `this.resolve(` call in `world.js` that settles a fight between armies or at a place (on 2026-11-28: in `attackTown`, `tookBy` and the field fight between houses' armies; grep `this.resolve(` and cover each one; say in the report which you found). A house's lord therefore grows exactly as yours does, by the same calls.
- **Changes:**
  - A lord's command enters V2-5's `presence(w, p)` as his **blood** entry, scaled: `n × (1 + LORD_T.cmd.steady × level)` (0.25 a level: at command 5, 2.25 times today's), same key and reach, **for a rider of kind `'lord'` only**; kin keep V2-5's numbers. `presence` reads the level by `skill(w, side, 'command')`. `lordBonus` reads presence only, never skills, so the battle and the Muster hover read one list. Note the words: V2-5 calls a captain's presence "command" in code (`kind: 'command'`); this skill is a different thing with the same English word. Keep the code names apart (`skills.command` is the skill; `kind === 'command'` is a captain rider).
  - In auto-resolve, the side's `power` is multiplied by `1 + LORD_T.cmd.power * level` (0.03 a level: +15% at 5) when one of its armies carries its lord: one function, `ledBy(w, armies)`, returning the best command among the lords riding with those armies, used in `World.resolve`'s callers (pass it in as part of `bonus`, so `resolve` itself stays one sum) **and in `autoOdds`**, so the odds you are shown are the odds that are rolled. V2-5 left riders out of settled fights on purpose and said that, if they should count, it is "one factor in `resolve` and `autoOdds` together": this is that factor, for a lord's command only (captains and kin still count for nothing in a settled fight).
- **Seen:** V2-5's Muster row for your lord, "You · steadies the whole host (+4 morale), more near you (+8)", shows the numbers with command in them (+6 and +12 at command 2). The auto-resolve line on the fight card ("Auto-resolve: likely to win (about 7 in 10)") shows the odds, which are higher with your lord riding. The army panel's line "You ride with this army" becomes "You ride with this army · command skilled", the hover giving the numbers. In battle, the morale bars of his army hold longer.
- **Cap:** level 5.

**Stewardship: the place he is in.**
- **Grows:** each building finished (a site becoming `active`; not a house, tent, road, wall piece, tower or gate) in **any village you run yourself** (not a vassal's), wherever he is: `LORD_T.stw.building` (1). A keep level raised in one: `LORD_T.stw.keep` (2). So nothing pays you to move him to where a building is about to finish. For a house, only when `LORD_T.housesSeat` is on (rule 7): each building its steward finishes at its seat (`holdings.js` `build`), the same points; while it is off, a house's lord gains no stewardship points.
- **Changes:** in the village where `lordAt()` is (your seat, or the place of yours where the army he rides with waits),
  - the mood hook "the lord is here" (`world.js` `moodHooks`) is `LORD_HERE + LORD_T.stw.mood * level` (2 a level: 8 at level 0, 18 at level 5), and
  - its taxes: `World.taxMultipliers(p)` gains `lord: 1 + LORD_T.stw.tax * level` (0.04 a level, +20% at 5) when `lordAt() === p`, multiplied in with the others. Search for every reader of `taxMultipliers` and check each multiplies all its keys (the Treasury tab shows them one by one: add the lord's as its own line, "your lord is here: +12%").
  - For a house: **nothing, until the creator clears it** (`LORD_T.housesSeat`, `false`; HOW_WE_BUILD §8, "For the creator" item 1). The rule is built ready behind that one switch: when it is `true`, a house's lord at his seat adds the same mood to what `runEconomy` is given for that seat (`mood` option) and the same factor to the seat's tax income. While it is `false`, those two lines are never reached.
- **Seen:** the village's mood hover ("+14 the lord is here (stewardship skilled)"), the village panel's "taxes N/min", the Treasury tab's lines.
- **Cap:** level 5.

**Diplomacy: everyone who deals with him; more at court.**
- **Grows:** `LORD_T.dip.peace` (2) for a peace made with a house (`World.makePeace(i, j)` with your side or his among `i`, `j`); `LORD_T.dip.ally` (2) an alliance made; `LORD_T.dip.marry` (2) a marriage made with a great house (V2-2's match, either side proposing); `LORD_T.dip.vassal` (1) a vassal raised to a title or given a place; `LORD_T.dip.honour` (1) a vassal honoured before your court (`vassals.js` `interact 'honour'`, which already rests 10 minutes between); `LORD_T.dip.feast` (1) a feast held (V2-4). Each action that gives diplomacy points does so at most once per other person per `LORD_T.dip.rest` (600 s), so one vassal honoured over and over is not a ladder. Houses' lords: peace, alliances and marriages they make (with you or, after V2-3, with each other), by the same calls.
- **Changes:**
  - **Everywhere:** every character's opinion of the lord gains a reason "+N a way with people" (`LORD_T.dip.opinion`, 1 a level). This is one reason added to V2-3's opinion model, so it reaches houses' opinion of you, your vassals' opinion of you, and (for a house's lord) everyone's opinion of him, by one rule.
  - **At court** (`lordAt()` is your seat, rule 7): honouring a vassal gives `LORD_T.dip.court` (2) a level more than it does today, and V2-4's "more if your lord hosts in person" for a feast is multiplied by `1 + LORD_T.dip.feastIn * level` (0.1 a level). For a house's lord at his seat, the same for his feasts (V2-4 says whether houses feast; if they do not, this part is yours only, and say so).
- **Seen:** the opinion number of every house and vassal, and its hover, which lists the reason (V2-3 shows every reason). The honour button's hover says what it gives ("+14 with Sir Odo, more for the proud; your lord is at court").
- **Cap:** level 5.

**Prowess: the man himself.**
- **Grows:** `LORD_T.pro.melee` (1) for each fought battle in which his own regiment fought hand to hand (`battle.js`: the lord's rider entry, `this.lords[side]` (V2-5's getter), gets a flag `melee` set in `hurt` when a man of his regiment is struck in melee; V2-5's `riderReport` returns it); `LORD_T.pro.duel` (2) for a duel he fights, and `LORD_T.pro.duelWon` (1) more if he wins (`battle.js` `duelTick`; report it through `riderReport`); `LORD_T.pro.joust` (1) for a tournament ridden, `LORD_T.pro.joustWon` (1) more for winning it (`events.js`, "Ride yourself").
- **Changes:**
  - **His fate when beaten.** V2-6 gives lords their own column in V2-5's `fates` (`SUCCESSION_T.lordFate`): what becomes of a lord who is down (taken, hurt, killed) and, for a settled fight, the chance he is down at all. Prowess moves him out of it: the chance he is **taken** is multiplied by `1 − LORD_T.pro.free * level` (0.08 a level: 40% less at 5), and what is taken off goes to "gets away" (comes home unhurt), never to "killed". The chance he is killed is not changed by prowess (V2-6's bar for deaths stands). The fight card's line from V2-6 ("Beaten, you are likely taken (about 1 in 2)") reads this number, so it falls as prowess rises.
  - In a duel he fights at `3 + level` (`duelLevel`: today a lord is 3). This decides Dunmore's challenge and V2-4's duel.
  - At a tournament your odds are `min(LORD_T.pro.joustMax, 0.45 + LORD_T.pro.joustStep * level)` (0.05 a level, at most 0.7), and the button says them: "Ride yourself (50 gold, about 6 in 10)". A captain's line gets his odds the same way, from his own level as today.
  - Nothing here changes V2-5's or V2-6's rules; prowess changes one share in their table. His hit points stay V1's 70 (cut by the bloat test: with V2-6's guard rule a player would not notice them).
- **Seen:** V2-6's fight-card line ("likely taken, about 1 in 2" becoming "may be taken, about 1 in 3"); the joust button; duels; how often he comes home from a lost battle.
- **Cap:** level 5.

**Check each skill against this before building it:** a player must notice it within a campaign. Command shows on the odds line and in battle; stewardship on the mood and tax numbers where he is; diplomacy on every opinion; prowess on the fight card's odds of being taken, duels and jousts. If the measured run (Done means) shows one changing nothing a player sees (for example, a lord who never fights hand to hand, so prowess never grows), report it with the numbers: the creator's rule is that a skill which changes nothing is cut.

### 4. Traits earned from what happened

`LORD_TRAITS` (in `lordsheet.js`, beside `LORD_T`), one row each: key, the name shown, when it is earned (always from something the game recorded at that moment), and who reacts (a reason in V2-3's opinion model, held by the people named, about the lord who bears it). Earned once each, except where the key carries a place; so a person holds at most five lord traits.

| Key | Shown as | Earned when | Reaction (opinion of him) |
|---|---|---|---|
| `wounded:<place>` | Wounded at Rookdale | The lord is wounded or struck down in a fought battle (`afterBattle`: `L.wounded` or `L.died`). Only the first such battle. | Loyal and proud vassals: +5 "bled for the realm" |
| `oathbreaker` | Oathbreaker | He declares war on a house while a truce, an alliance or a marriage with it stands (`diplomacy.js`, where the "Declare war (betrays them)" and "(breaks the truce)" lines are acted on). | **None new.** V1 already makes every house think less of you for a betrayal (`d.broken`, `crown.js`): the trait is the name that reason is shown under, "an oathbreaker", in every house's reasons. Do not add a second penalty. Loyal vassals: −5 |
| `leaguebreaker` | Breaker of the league | A host he rides with wins a field battle against a host of a league (`w.leagues`) at war with his house, or takes a place from one of its members during that war. | Houses in any league: −5 "broke the league"; ambitious and proud vassals: +5 |
| `conqueror` | Conqueror | `tally.storms` reaches `LORD_T.conqueror` (5): places stormed or taken by a host he rode with. | Raider and hothead lords: +5; turtler and builder lords: −5 "a taker of towns"; content vassals: −3 |
| `peacemaker` | Peacemaker | `tally.peace` holds `LORD_T.peacemaker` (3) different houses he has made peace with. | Merchant, builder and schemer lords: +5; ambitious vassals: −3 |

**Five, not eight (the bloat test, after the review).** Kept: the three the design names ("Wounded at Rookdale", "Breaker of the league", "Oathbreaker"), and Conqueror and Peacemaker, because each tells the player that a way of playing has a price with some houses and a reward with others, which is a reason to storm or to treat. Cut: "Once a prisoner" (±3, nobody would notice), "Champion of the lists" (prowess already shows in duels and jousts) and "Holder of the Gate" (+5 from everyone for something the player does anyway, so it changes nothing).

- A trait is shown by `traitName` (`battle.js`), which reads `LORD_TRAITS` as well as `CAPTAIN_TRAITS`, so there is one name function. A lord trait never changes a battle (`hasTrait` reads captains only).
- Houses' lords earn the same traits by the same calls: a house's lord wounded at your hands earns "Wounded at Rookdale"; a house that betrays a marriage (V2-2: `betrayed`) earns "Oathbreaker".
- Temper words: "loyal, proud, ambitious, content" are vassal tempers (`vassals.js` `TEMPERS`); "raider, hothead, merchant, builder, turtler, schemer" are a house lord's temper (`H.trait`, or the lord's after V2-6). A row names whose reaction it is; nobody else reacts.
- The chronicle writes each of your lord's traits when earned ("You were wounded at Rookdale"; most already are, as the event; add the line only where the event has none).

### 5. The lord creator: on the new-campaign form, no extra step

The new-campaign form on the front page (`index.html`, `#new-campaign`) gets one more row in its `.opts`, **filled in by default**, so a new player presses Begin exactly as today:

- **Name:** a text field, `maxlength` 20, filled with a first name rolled for the look's sex from V2-2's names table (`Math.random()` is fine here: it is before any world exists, and the name is passed in, so it does not touch the world's random stream). A small "↻" beside it rolls another. Letters, spaces, apostrophes and hyphens only; anything else is dropped as typed; empty means the rolled one.
- **Look:** two portraits side by side, 40×50, `player.png` and `player-f.png` (both exist), as two radio buttons; the first is chosen. The look sets the lord's sex (`'m'` for `player`, `'f'` for `player-f`). Changing the look re-rolls the name only if the player has not typed one.
- **Best at** (the design's "one starting leaning", stored as `bent`): a select with four choices, each with its one-line hover: "A steward: stewardship" (**default**, since a reeve's lord sits in his one village and it pays there from minute one), "A soldier: command", "A courtier: diplomacy", "A fighter: prowess".
- The three values go to `world.html` as URL parameters with the others (`lord`, `look`, `lean`) and are remembered in `rts.newgame` with the size and the rivals, as those are. `world.html` reads them where it reads `size`; anything missing or malformed falls back to the default with a `console.warn` (HOW_WE_BUILD 3).
- **The name as it is shown:** the person's `name` is `<first> of <home village>` ("Aldric of Ashford"), fixed at the start, as V2-2 names your kin. Your lord is not titled by the name; the rank says what he is.
- Test campaigns (`?test=`) take the defaults with a rolled name.
- No second screen, no modal, no confirm. The bloat test: one row on a form that exists. **"Best at" is kept** although the review found it changes no later decision: it is the one choice the creator's design asks for at the start ("a name, a look, one starting leaning"), it costs one select with a default, and it is felt from minute one (a steward's +4 mood and +8% taxes at home, a soldier's steadier first raids).

### 6. Your lord's face, name and sex everywhere

- The person's `portrait` (V2-1) is the chosen look; `faceOf` (V2-2) shows it. `sex` is the look's.
- **`FACTIONS[0].lord` stays `'You'`.** Seventy-seven readers use `H.lord` as words in sentences ("You", "You ride with…"); for your house they must keep reading "You". `setHouseLord(w, 0, person)` writes `'You'`, not the person's name. Change V2-1's check 3 to: for house 0, `H.lord === 'You'`; for every other house, as before.
- `lordName(w, 0)` (`world/captains.js`) returns the person's name ("Aldric of Ashford") instead of "The Lord of Ashford". It is used for the battle's "takes the field" line and the generals' names: those now read "Aldric of Ashford takes the field." Grep its callers and check each reads right. This wins over V2-6 §4.5's "The Lady of <seat>": for house 0, `lordName` is always the person's name.
- `battle.setLord` gets `lady: person.sex === 'f'`, so a lady lord rides the lady model (V2-1 already passes `lady`).
- Lines that say "he" of your lord: grep `your lord` and ` he ` in `captains.js`, `events.js`, `campaign.js`, `realmscreen.js`, `vassals.js`; where a line uses a pronoun for your lord, take it from the person's sex (`heOf(p)`: "he"/"she", `hisOf(p)`: "his"/"her"). Most lines say "you" and need nothing.
- V2-2's family pictures for your house were briefed as kin of `player.png`. A lady lord uses `player-f.png`; your kin keep V2-2's set (they look like her family either way, since both portraits share the house look). Nothing else changes for families.

### 7. Where he is: one place, never required

- **`lordAt()` keeps its V1 meaning:** your seat, or the place of yours where the army he rides with stands; `null` while that army is on the road or he is a captive. There is no other way to be somewhere: no "stays here" button, no travel of his own, no second record of where he is. V2-5's `whereIs` reads `lordAt()` for your lord. (The review's R7: a lord to be walked from village to village is the mini-game the creator ruled out.)
- **Your lord rides only when you send him** (ticked on V2-5's Muster row, or "Ride with this army"); nothing sends him on its own. A child lord never takes the field (decided 2026-11-28). "Ride with this army" and "Ride home" work as today.
- **At court** means `lordAt()` is your seat. A house's lord is at court whenever he is not riding with a host (`a.lord === side` on none of its armies) and the house is not mourning a dead lord.
- **The bonus at each place, and only a bonus:**

| Where | What he adds (every number from `LORD_T`, every one zero at level 0 except today's +8 mood) |
|---|---|
| Your seat, or a place of yours where his army waits | "the lord is here" mood 8 + 2 a stewardship level; taxes there +4% a stewardship level |
| With a host | his steadying (V2-5's blood presence) ×(1 + 0.25 a command level); auto-resolve power +3% a command level; his duel level and his chance of getting away when beaten, by prowess |
| At court (your seat) | the village bonus above; honouring a vassal +2 a diplomacy level more; feasts hosted in person more (V2-4) |
| Anywhere, always | diplomacy's "a way with people" in everyone's opinion of him |

- **Nothing requires him.** No action in the game is refused because the lord is elsewhere, except the ones that are about his body: riding with an army, a joust in person, a duel. Every relationship action (V2-4) can be taken from the Realm screen wherever he is; being at court makes some of them a little better, as the table says. If V2-4 made an action need the lord present, that is V2-4's to justify; this spec adds none.
- **Houses' lords:** the table read for their side, except the first row. **Their seat gets nothing from them until the creator clears it** (`LORD_T.housesSeat: false`, rule 3, "For the creator" item 1); with the switch on, a house's lord at his seat gives it the first row through `holdings.js` (`runEconomy`'s `mood` and the seat's tax). Their command, diplomacy and prowess count as yours do. He goes where the house's AI already sends him (with its great hosts, `assignCaptain`; else at his seat). The AI does not move him around for any bonus, so no new decision is added to the rivals.

### 8. How the player sees where he is, without hunting

- **The Your realm panel** (`campaign.js`, the panel with `data-f="rank"`) gets one line, under the rank: his face (24×30), his name, and where he is: "Aldric of Ashford · at Ashford", "· riding with the Marcher host", "· a prisoner of House Varn", "· mending at Ashford (4 min)". **Click it** and the map centres on him. Hover: the four skills by word and what each is doing now, and his traits.
- **On the map**, the army carrying him already shows his banner (`worldview.js`). No other marker.
- The village's own panel, when he is there, says so in its mood hover (rule 3). Nothing else.

### 9. What the player sees at each rank

The character side grows as the player rises, mostly because there is more to use it on (vassals, houses, hosts), and a little because the interface shows more. One key per row in `src/ui/unlocks.js` `UNLOCKS`, so nothing is gated two ways.

| Rank | What they see of the sheet | What matters most |
|---|---|---|
| Reeve | The lord creator's row on the form. The one line in the Your realm panel and its hover. "You ride with this army · command fair" on the army card. The mood hover's "the lord is here". The joust odds. Skill rises as log lines. Nothing else. | Stewardship (he sits in your one village) and command (raids). |
| Lord | The Realm screen arrives (as today), and its Realm tab's **Charters box becomes "Your lord"** (rule 10): his sheet above the charters. Traits earned show there. (`UNLOCKS.lordsheet: rank('Lord')`, introduced once: "New: your lord's sheet, on the Realm screen beside the charters.") | Stewardship, command; diplomacy starts with the first vassal. |
| Count | Other lords' sheets: a house's card on the map and its Houses tab row show one line, "Command renowned · Wounded at Rookdale", for a house you know (`UNLOCKS.lordsheets: rank('Count')`). The scout's report on a house's place names its lord's best skill ("Lord Edric Varn, a renowned commander"). | Diplomacy (vassals, the council, houses' opinion); command (hosts). |
| Duke | Heirs' sheets: V2-2's family lines (yours and each house's) show a grown heir's best skill on hover, so a succession can be weighed before it happens (`UNLOCKS.heirsheets: rank('Duke')`). V2-5's Muster row shows each rider's command. | All four: hosts, the court, the crown, succession. |

What stops reaching a Duke: skill rises below level 3 are not logged once you are a Count (they are still in the chronicle).

### 10. The Your lord box (Realm screen, Realm tab)

It **replaces** today's Charters box (`realmscreen.js` `tab_realm`, the `cbox` built from `charterAhead(w, true)`), in the same place, so no box is added:

```
[face 56×70]  Aldric of Ashford · Lord of Ashford · at Ashford
              Command      ●●○○○ good
              Stewardship  ●●●○○ skilled
              Diplomacy    ●○○○○ fair
              Prowess      ○○○○○ untried
              Wounded at Rookdale · Conqueror
Your charters: Marcher lord · Lord of the tourney
At Duke, one of: Kingmaker … Iron duke … Builder of cities …
```

- Each skill row's hover: what it does at this level, in numbers, and how it grows: "Command 2 (good): the host he rides with is steadied half again as much as a lord who has never led; auto-resolve +6%. Grows with every battle he rides in: 3 more points to skilled."
- Each trait's hover: when it was earned and who thinks what of it ("Your proud and loyal vassals: +5").
- The charters' lines are `charterAhead(w, true)` exactly as today, under the sheet.
- No buttons in the box.

## What the player sees (all of it)

- The new-campaign form's "Your lord" row (rule 5).
- The Your realm panel's lord line, clickable (rule 8).
- The Your lord box (rule 10).
- Changed lines: "You ride with this army · command good"; the mood reason "+12 the lord is here (stewardship good)"; the Treasury tab's "your lord is here: +8%"; "Ride yourself (50 gold, about 6 in 10)"; the battle's "Aldric of Ashford takes the field"; each opinion's "+2 a way with people"; traits among opinion reasons.
- Log lines, said once each: "Your lord's command is now skilled: the hosts he rides with fight harder." "Your lord has earned a name: Wounded at Rookdale." For a known house: "Lord Edric Varn is a renowned commander now."
- Other lords' sheet lines at Count, heirs' at Duke (rule 9).

## The bloat test

| New thing the player must learn | Could it be a line on something that exists? |
|---|---|
| The lord creator | It is one row on the form that exists, filled in, with a default. Zero extra steps. |
| Four skills | They live in one box that replaces the Charters box, and in one hover. No skill has a button. Each shows its effect on a number the player already reads (odds, mood, taxes, opinion, the joust). Prowess kept, but cut to what shows: the fight card's "likely taken" odds (read when deciding whether to ride him) and the joust button's odds; its hit points were cut. Its duel level stays, since a duel is a fight he chose. |
| Traits | Words in the same box and among opinion reasons, which already exist. Five, not eight: the three that changed nothing a player would notice were cut (rule 4). |
| Where he is | Nothing new: V1's `lordAt()`. No new control (the review cut "Your lord stays here" and the travel). |
| The lord line in the Your realm panel | A line on a panel that exists, answering "where is he?" without hunting. |
| Other lords' and heirs' sheets | One line on cards and hovers that exist. |

Not repeated from a charter or a seat, checked one by one: the charters give men, wagons, walls, fees, markets, hideouts and settling, house opinion drift and vassals' men, the army cap and engines, the seat's buildings; the council gives taxes everywhere, vassals' men and house opinion. Stewardship gives mood and tax **only where he is** (the seat, or with his army at a place of yours); command gives the host he rides with, not a cap; diplomacy gives a reason in everyone's opinion **of him** (the envoy and the kingmaker charter move houses only, and are chosen, not earned). Prowess has no charter or seat like it.

## Rules that stay

- At level 0 every number is V1's: `LORD_HERE` 8, `lordBonus` 1 and 2, no lord in auto-resolve, a lord's duel level 3, the joust at 0.45. A lord's 70 hit points at every level.
- Houses' seats get nothing from their lord (V1's rule) while `housesSeat` is off.
- `lordAt()` exactly as V1 has it.
- "Ride with this army" and "Ride home" as they work today, the wound (`HURT`), capture and ransom (until V2-5 and V2-6 change them).
- `FACTIONS[0].lord === 'You'` and every line built from it.
- The charters, their table and their cards (`charters.js`); the council and its seats.
- Captains' levels, traits and memory (`battle.js`, `captains.js`).
- Rivals' decisions: no house AI decision is added or changed. A house's lord rides where it rides today.
- The world a seed makes (V2-1 rule 10): nothing here calls `w.rand()`.
- **No upgrades in V2, for lords or captains** (the creator, 2026-11-28: "no upgrades for lords until v3 … i think probably as a tree"). Nothing is picked at a level-up. Upgrades for those who lead come in V3 as their own spec, probably a tree of passive buffs to the men they lead and to what they govern, never active abilities, and kept apart from spells so that a lord who is also a mage has both. V2's part is only the empty `upgrades` field (rule 1).

## Numbers (`LORD_T` and `LORD_TRAITS`, exported from `lordsheet.js`; every value a draft)

| Key | Draft | What it does |
|---|---|---|
| `levels` | 0, 3, 8, 15, 25, 40 | Points for levels 0 to 5; 5 is the cap |
| `words` | untried, fair, good, skilled, renowned, great | The word for each level |
| `startLean`, `seasoned` | 2, 40 | A new lord's bent starts at level 2, or 3 if he is 40 or older |
| `bentByLeaning` | raider: command, hothead: prowess, merchant: stewardship, builder: stewardship, turtler: command, schemer: diplomacy | A house's lord's bent, from his V2-6 leaning |
| `cmd.battle`, `cmd.won`, `cmd.storm` | 1, 1, 1 | Command points for a battle ridden in, a win, a place taken |
| `cmd.steady` | 0.25 | His blood entry in `presence` multiplied by 1 + this a level |
| `cmd.power` | 0.03 | Auto-resolve power +3% a level when the lord rides |
| `stw.building`, `stw.keep` | 1, 2 | Stewardship points for a building finished in any village you run, a keep level raised |
| `stw.mood` | 2 | "The lord is here" mood a level (on top of 8) |
| `stw.tax` | 0.04 | Taxes where he is, a level |
| `dip.peace`, `dip.ally`, `dip.marry`, `dip.vassal`, `dip.honour`, `dip.feast` | 2, 2, 2, 1, 1, 1 | Diplomacy points |
| `dip.rest` | 600 s | One person gives diplomacy points at most this often |
| `dip.opinion` | 1 | "A way with people" in everyone's opinion of him, a level |
| `dip.court`, `dip.feastIn` | 2, 0.1 | At court: more from honouring, a level; feasts hosted in person, a level |
| `pro.melee`, `pro.duel`, `pro.duelWon`, `pro.joust`, `pro.joustWon` | 1, 2, 1, 1, 1 | Prowess points |
| `pro.free` | 0.08 | A lord's chance of being taken when down, less this share a level (the rest gets away) |
| `pro.joustStep`, `pro.joustMax` | 0.05, 0.7 | Joust odds a level on 0.45, and their ceiling |
| `housesSeat` | `false` | **A switch, off.** On: a house's lord gives his seat the "lord is here" mood and stewardship's tax, and gains stewardship points from its buildings. Off until the creator clears it (HOW_WE_BUILD §8) |
| `conqueror`, `peacemaker` | 5, 3 | Storms for Conqueror; houses made peace with for Peacemaker |
| (in `LORD_TRAITS`) | +5, +3, −3, −5 | Each trait's reactions, as the table in rule 4 |

**The bar** (set before measuring), on a passive-bot campaign or `tools/housesim/`, 10 seeds to 120 minutes, and the creator's own save when one is to hand: your lord (default bent) reaches stewardship 3 by about minute 40 (from buildings in every village you run); a lord who rides in most of his house's battles reaches command 3 by about minute 60 and 5 by 120; no skill of any lord reaches 5 before minute 60; diplomacy reaches 2 by the time the first vassal is honoured twice and a peace is made; at least one house's lord earns a trait by minute 90 on most seeds. Tune `levels` and the point values to meet it; change nothing else for it.

## Checks (a "Your lord" group in `src/checks.js`)

1. Every living house's lord person, yours included, has `skills` with four whole numbers ≥ 0, a `bent` among the four keys, and `levelOf` of each ≤ 5; every lord and every captain has `upgrades`, an empty list.
2. `skill(w, side, key)` equals `levelOf(lordOf(w, side).skills[key])`, and is 0 for a captive lord, for the bandits, the north and the outlaws.
3. Points never fall: a save and reload gives the same `skills`, `traits` and `tally` for every lord; across a 60-second run no lord's points drop.
4. At level 0 the numbers are V1's: with a lord set to 0 everywhere (a throwaway copy), `lordBonus` is 1 or 2, `autoOdds` equals the same fight without a lord, the joust is 0.45, the mood hook gives 8.
5. With command 3 (set on a copy), `autoOdds(enc).chance` for an army carrying the lord is at least the same fight without him; `resolve` and `autoOdds` use the same factor (compute both on one fight).
6. With stewardship 3 (set on a copy) and the lord at the seat, the seat's "the lord is here" reason reads 14 and its tax multiplier includes 1.12; another village's does not. A building finished at a village you run other than the one he is at gives your lord a stewardship point; one finished at a vassal's village gives none.
7. `lordAt()` is your seat, the place of yours where the army he rides with stands, or null; there is no `w.lordStay` or `w.lordRoad`. With `housesSeat` off, every house seat's mood and tax are the same with its lord at home as with its lord's skills set to 0 (on a copy), and no house's lord has gained a stewardship point.
8. Every lord trait key on any person is in `LORD_TRAITS` (allowing the `:<place>` and `:<house>` suffixes); no person holds more than five of them; `traitName` names each.
9. `FACTIONS[0].lord === 'You'`; your lord person's name ends in " of " and a place name; its `sex` matches its `portrait` (`player` → m, `player-f` → f).
10. A house's lord's starting bent matches `bentByLeaning` of his leaning; your house's `trait` is `'player'`, and an heir of yours who succeeded (by script on a copy) has the dead lord's bent; no starting sheet called `w.rand()` (V2-1's check 10 numbers are unchanged on a fixed seed with the default lord).
11. Every skill point given in the run log has its reason (keep `w.sheetLog`, the last 50 `addSkill` calls, `{ at, who, key, n, why }`, not saved): none without a reason from rule 3.
12. An old save loads (the V1 fixtures and every V2 fixture before this one, `tools/fixtures/save-v2-*.json`), every lord gets a sheet by rule 2 (yours with the default bent and a name rolled by `roll`), and plays.

## Done means

- `checks()` 0 fails on a fresh campaign and the Lord, Count, Duke and King test worlds; the Your lord group passes; V2-1's People and V2-2's Families groups still pass.
- **The measured run** meets the bar, with a table in the report: minute each skill reached each level for your lord and every house's lord, by seed, and the traits earned and when.
- **Played by hand,** in your own clone on your own port, screenshots of each:
  - The front page: the lord row filled in by default; Begin pressed with nothing touched; a second campaign with a typed name, the lady's look and "A fighter".
  - In the lady's campaign: her face and name in the Your realm panel, "takes the field" in a battle with her name and the lady model.
  - A Reeve's first 20 minutes: the panel line and its hover; the mood hover at the home village with stewardship rising (say at what minute it rose); a battle with the lord riding and the army line "command fair".
  - On the Lord test world: the Your lord box beside the charters; a building finished at a second village you run and the stewardship point it gave (the skill hover); the seat's mood and taxes with him home, and falling back when he rides with an army that leaves your places.
  - An encounter card's auto-resolve odds with the lord riding and without (the same fight, by save and reload), and the numbers.
  - A tournament: the odds on the button.
  - On the Count test world: a house card's lord line; on the Duke test world: an heir's best skill on a family hover.
  - A trait earned in play, or by script if none came (say which), and its reason among a vassal's opinion reasons.
- A V1 save and every V2 fixture before this one load by the menu and play five minutes with no console error.
- **A fixture save.** After the checking pass, export `tools/fixtures/save-v2-7.json` from the Duke test world with at least one of each new state this spec adds: your lord with every skill above 0 and a typed name, a lady lord's sheet (from a second test campaign, or by script on a copy), a house's lord with a sheet, an heir of yours who has succeeded with the dead lord's bent, and each of the five traits on someone (by script where play gave none, said so). List them in the report. Every later spec's "an old save loads" check loads it.
- `DESIGN_NOTES.md`: "Your lord", with the four skills, what grows and what changes each, the place table, the `housesSeat` switch and why it is off, and the creator's rule that a skill which changes nothing is cut.
- The report says plainly what was played by hand, what was set up by script, and what was not seen.

## Build order

Build the whole spec, then check it once, then revise (`HOW_WE_BUILD.md` section 9). Commit and push after each step, `git pull --rebase origin main` first, so a stop loses nothing; a commit needs no browser. **Do not load the game, run `checks()` or play between steps,** except the one mid-way check named in step 1.

1. **The sheet and the lord creator.** `lordsheet.js`: `LORD_T`, `LORD_TRAITS`, `levelOf`, `skill`, `addSkill`, `startSheet` for every lord at the start and on succession (with V2-6's `taught`; your heir takes the dead lord's bent); `upgrades: []` on every lord and captain; the save migration (one save version: every lord person gets `skills`, `bent`, `tally`, `upgrades` by rule 2; your lord a name by `roll` and look `player` if he has none). The form row, the URL parameters, `rts.newgame`, the person's name, look and sex; `FACTIONS[0].lord` kept `'You'` (V2-1's check 3 changed); `lordName(w, 0)`; the lady model; pronouns. Checks 1, 2, 3, 9, 10, 12 written. **The one mid-way check:** everything after stands on the migration, so load the V1 fixtures and the last V2 fixture once here and run `checks()`; fix what fails before going on.
2. **The four skills.** Command and prowess (points from fought and auto-resolved fights, `afterBattle`, `foughtWith` at every `resolve` call, `ledBy` in `resolve`'s callers and `autoOdds`, the fate share, duel level, the joust odds and their line); command as the blood entry in `presence`; stewardship (the mood hook, the tax and its Treasury line, points from buildings and the keep in every village you run, houses' lords at their seat through `holdings.js` behind `housesSeat`, off); diplomacy (points with their rest, "a way with people" in V2-3's reasons, the court bonuses). Checks 4 to 7 and 11 written.
3. **Traits and what the player sees.** `LORD_TRAITS`, earning each, its reactions, `traitName`; the Your realm line and its click, the Your lord box replacing the Charters box, the army line, the house and heir lines, `UNLOCKS` rows, the log lines. Check 8 written.
4. **Check the batch, then revise.** One pass over everything: the measured run against the bar, every page with no console error, `checks()` on a fresh campaign and every test world, the play by hand in "Done means" with its screenshots. Then fix what the pass found, re-check only what you changed, write `DESIGN_NOTES.md` and the report.

## Art needed

None required. The look uses the two portraits that exist (`player.png`, `player-f.png`). If the creator wants more looks (item 2 below), each is one 768×960 portrait framed as BRIEFS section 1, plus V2-2's six kin pictures to match it, so a look costs seven pictures.

## What this spec assumes of V2-3 to V2-6

V2-3, V2-5 and V2-6 were pushed while this was written (V2-4 was not yet): what follows is read from them. Where what was built differs, do the simplest thing that keeps this spec's goal and list it.

- **V2-3** (`specs/V2_3_RELATIONSHIPS.md`): `opinionOf(w, a, b)` in `src/world/opinion.js` returns `{ total, why }` from a table of standing reasons (section 1.2). This spec adds rows to that table: "a way with people" (diplomacy, `LORD_T.dip.opinion` a level, held by anyone about a lord) and one row per lord trait reaction (rule 4). The houses' opinion of you is `houseOpinion(w, h)`, their lord's opinion of yours, so diplomacy and traits reach houses by the same rows. The existing "You broke your word" row is the oathbreaker's penalty; the trait adds none.
- **V2-4** (actions): not yet written. Assumed: a feast with an in-person bonus at court, and a duel decided by `duelLevel`. If either is missing, the part of rule 3 that names it is skipped and said so.
- **V2-5** (`specs/V2_5_CHARACTERS_IN_ARMIES.md`): `a.riders` is who rides with an army, `a.lord` a copy of the lord rider's side; `ledBy` reads `a.riders` for a rider of kind `'lord'`. A lord's steadying is his **blood** entry in `presence(w, p)`; command scales a lord's entry, not kin's, and `lordBonus` reads presence only. `whereIs` reads `lordAt()` for your lord. `fates` decides what becomes of a rider after every kind of fight; prowess changes one share of the lord's column. Wounds are `person.hurtUntil`; the Your realm line reads it for "mending". The Muster row's words are where command's numbers show.
- **V2-6** (`specs/V2_6_DEATH_AND_SUCCESSION.md`): `succeed(w, h, how, where)` is the one death path; `startSheet` and the `taught` share run there. A house's temper is its lord's `leaning` (raider, builder …), which is why this spec's field is `bent`. Your house has no `leaning` (V2-6 §6.6 as rewritten by the review's R9: `setHouseLord` leaves `FACTIONS[0].trait` as `'player'`), and this spec gives it none: your heir takes the dead lord's bent. V2-6 §4.5's "The Lady of <seat>" gives way to rule 6 for house 0.

## For the creator

1. **Houses' lords help their own seat as yours does** (the +8 mood "the lord is here" and the stewardship bonus). Today only you get the +8; houses have nothing like it. It is the player's rule given to the houses, not a help sized to them, but it does make houses a little richer, so under the rule that every change that helps the AI is cleared by you, it is put to you. Recommendation: **yes**, as the same rule for everyone. *Not built until the creator clears it (HOW_WE_BUILD §8).* Until then, a house's lord gives his seat nothing; the "lord is here" bonus and stewardship's mood and tax are your lord's only. Houses' lords still grow and use command, diplomacy and prowess. The rule is built ready behind one switch, `LORD_T.housesSeat`, `false`; a yes turns it on and changes nothing else.
2. **How many looks?** Recommendation: the **two** portraits that exist (a man and a woman) for V2. More looks cost seven pictures each (the lord and six kin), so add them later if you miss them. *No answer; the recommendation stands (2026-11-28).*
3. **The default bent** ("Best at") for a new player: recommendation **a steward**, because a reeve's lord sits in his one village, so it helps from the first minute. "A soldier" is the other natural default. *No answer; the recommendation stands (2026-11-28).*
4. **A lady lord.** **Decided by the creator, 2026-11-28: yes.** The lord creator lets you play a woman, which settles V2-1's open point (the lord was a man until now).

## Where the spec is silent

Choose the simplest thing that keeps the goal (a light sheet that colours the realm game; being somewhere is a bonus, never a requirement), and list every such choice in the report. Choices already made here, for the reviewer:

- Skills never fall, even with age or wounds.
- Level 0 is V1's game: every effect is on top, so no current balance number moves for a lord who has done nothing.
- A captive lord's skills count for nothing while he is held (`skill` returns 0).
- Your lord is only ever where V1 puts him: at the seat, or with the army he rides with.
- Stewardship grows from every building you finish in a village you run, wherever he is, so he is never moved to earn it.
- Lord traits share the `traits` list and `traitName` with captains' traits.
- The lord's name is fixed at the start with the home village's name, as V2-2 names your kin.
- Points that come from fights count auto-resolved fights the same as fought ones, so houses' lords, who rarely fight in your sight, grow by the same rule.
